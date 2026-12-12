# DineFlow Distributed Scheduler, ShedLock & Financial Reconciliation Runbook

**Document Version**: 1.0 (Sprint 6 — Prompt 06)  
**Scope**: All `@Scheduled` / `@SchedulerLock` jobs, `SchedulingConfig` (JDBC ShedLock with DB time), `PaymentProcessingService.reconcilePendingPayments`, `RefundManagementService.reconcileInitiatedRefunds`, `OutboxRelayService`, and `ReconciliationOperationsService`.

---

## 1. Complete Scheduled Job Inventory

Only **4** production scheduled jobs exist in DineFlow (no unnecessary background jobs):

| Job Name (`@SchedulerLock`) | Class & Method | Frequency (Default) | `lockAtLeastFor` | `lockAtMostFor` | Expected Duration | Data Affected | Failure & Retry Policy |
|---|---|---|---|---|---|---|---|
| `paymentReconciliationJob` | `ScheduledReconciliationJob.runPeriodicReconciliation()` | Every 5 min (`0 */5 * * * *`) | `PT30S` | `PT4M` | `1–15s` (bounded batch of 50) | `restaurant_payments`, `payment_attempts`, `restaurant_bills`, `payment_reconciliation_logs` | Per-payment exponential backoff (`60s → 1800s`, ±15% jitter, max 5 retries) → `manual_review_required=true` dead-letter. Lock auto-releases on crash. |
| `refundReconciliationJob` | `ScheduledReconciliationJob.runPeriodicRefundReconciliation()` | Every 5 min, offset +30s (`30 */5 * * * *`) | `PT30S` | `PT4M` | `1–10s` (bounded batch of 50) | `restaurant_refunds`, `restaurant_payments`, `restaurant_bills`, `payment_reconciliation_logs` | Per-refund exponential backoff (max 5 retries) → `manual_review_required=true`. Never double-refunds. |
| `realtimeOutboxRelayJob` | `OutboxRelayService.relayDueEvents()` | Fixed delay `15s` (`dineflow.realtime.outbox-relay-ms`) | `PT5S` | `PT2M` | `< 2s` (batch of 50) | `realtime_outbox_events` | Exponential backoff (`10s → 300s`, max 5 retries) → `DEAD_LETTER`. |
| `realtimeOutboxPruneJob` | `OutboxRelayService.pruneOldPublishedEvents()` | Daily 03:15 (`0 15 3 * * *`) | `PT30S` | `PT5M` | `< 5s` | `realtime_outbox_events` (`PUBLISHED` > 7 days) | Safe re-run on next nightly trigger. |

### Explicitly Not Scheduled (Handled Inline / On-Demand)
- **Expired Guest Session Cleanup**: Guest session expiration is enforced authoritatively on every request via `expiresAt` validation; no destructive background deletion job is needed (preserving historical order/bill foreign-key audit trails).

---

## 2. ShedLock Configuration & Multi-Replica Guarantees

Configured in `backend/src/main/java/com/dineflow/config/SchedulingConfig.java` backed by PostgreSQL table `shedlock` (Flyway migration):
- **Provider**: `JdbcTemplateLockProvider` using `.usingDbTime()`.
- **Database Time Consistency**: `.usingDbTime()` evaluates `lock_until` and `locked_at` strictly against PostgreSQL's `CURRENT_TIMESTAMP`, preventing concurrent execution caused by NTP clock drift between pods.
- **Lock Bounding**:
  - `lockAtMostFor`: Bounds maximum lock duration (`PT4M` for reconciliation, `PT2M` for outbox relay) so an OOM-killed or crashed pod never permanently blocks future executions.
  - `lockAtLeastFor`: Prevents rapid duplicate execution by a second replica when a job completes in milliseconds (`PT30S` for 5-min crons, `PT5S` for 15s relay).
- **At-Least-Once Safety (Not Assuming Exactly-Once)**: ShedLock prevents normal concurrent overlap, **not** every edge case (e.g., GC pause > `lockAtMostFor`). Therefore every job is **strictly idempotent** using row-level `SELECT ... FOR UPDATE` locks and monotonic state transitions (`PaymentStateMachine`).

---

## 3. Reconciliation Architecture & Failure Handling

1. **Non-Transactional Provider Polling**: Fetches bounded batches (`PageRequest.of(0, 50)`) in a short read TX, polls Razorpay (`GET /v1/orders/{id}/payments` or `GET /v1/payments/{pid}/refunds/{rid}`) **strictly outside any DB TX**, and applies each outcome in an isolated per-record `FOR UPDATE` TX.
2. **Never Misclassify Ambiguity**:
   - Provider `5xx`, `408`, `429`, or timeout → stays `PENDING_CONFIRMATION` (payment) or `INITIATED` (refund) with exponential backoff.
   - Provider explicitly confirms `not captured` **and** payment is older than 15 minutes → transitions to `CANCELLED`.
   - Provider confirms `captured` → verifies remaining bill balance (guards against overpayment), settles payment & bill, and publishes outbox event.
   - Confirmed payments (`SUCCEEDED`, `PARTIALLY_REFUNDED`, `REFUNDED`) are **never** downgraded.

---

## 4. Authorized Operational Controls & Audit Model

All operational endpoints require authenticated staff/platform authorities (never public):

| Endpoint | Required Authority | Purpose |
|---|---|---|
| `POST /api/v1/payments/reconciliation/run` | `REPORT_FINANCIAL_VIEW` or `PAYMENT_PROCESS` | Authorized manual payment reconciliation for caller's tenant (`MANUAL_STAFF:<userId>`) |
| `POST /api/v1/payments/reconciliation/refunds/run` | `REPORT_FINANCIAL_VIEW` or `REFUND_APPROVE` | Authorized manual refund reconciliation for caller's tenant |
| `GET /api/v1/payments/reconciliation/history` | `REPORT_FINANCIAL_VIEW` or `PAYMENT_VIEW` | Last 20 tenant-scoped `PaymentReconciliationLog` runs (duration, scanned, reconciled, mismatches, retries, triggeredBy) |
| `GET /api/v1/payments/reconciliation/summary` | `REPORT_FINANCIAL_VIEW` or `PAYMENT_VIEW` | Aggregate operational health (`totalRecentRuns`, `completedRuns`, `failedRuns`, `lastSuccessfulExecutionAt`, `averageDurationMs`, `activeLockCount`) |
| `GET /api/v1/payments/reconciliation/locks` | `PLATFORM_MANAGE` (Super-Admin only) | Live inspection of `shedlock` table (`name`, `lockUntil`, `lockedAt`, `lockedBy`, `currentlyLocked`) |

### Structured Observability (Zero PII / Zero Secrets)
- MDC correlation IDs (`job-pay-recon-*`, `job-ref-recon-*`) attached for full log traceability.
- Micrometer metrics: `dineflow_reconciliation_runs_total{type, status}`, `dineflow_reconciliation_duration_seconds{type, status}`, `dineflow_reconciliation_items_total{type, outcome}`.

---

## 5. Incident Recovery Runbook

1. **Reconciliation Stuck / Lock Held Past Expected Window**:
   - Inspect `GET /api/v1/payments/reconciliation/locks`.
   - Confirm `lockUntil` will auto-expire within `≤ 4 minutes`. Never manually delete active locks unless the owning pod (`lockedBy`) is confirmed dead.
2. **Dead-Lettered Payments / Refunds (`manual_review_required = true`)**:
   - Triggered after `5` failed backoff retries (`ReconciliationRetryPolicy.DEFAULT_MAX_RETRIES`).
   - Verify authoritative status in Razorpay Dashboard by `provider_order_id` / `provider_payment_id`, resolve discrepancy, and clear `manual_review_required` only after confirming ledger parity.
3. **Prolonged Razorpay Outage**:
   - Jobs safely record `DISCREPANCY` and back off up to 30 minutes without hammering Razorpay or holding DB connections. Once Razorpay recovers, the next scheduled cycle (or authorized manual trigger) reconciles pending records automatically.
