# DineFlow Production Observability, Tracing, Metrics & Incident Response Runbook

**Document Version**: 1.0 (Sprint 6 — Prompt 11)  
**Stack**: Spring Boot Actuator + Micrometer + Prometheus + Grafana + SLF4J MDC (`X-Correlation-ID`, `X-Request-ID`, W3C `traceparent`).

---

## 1. Structured Logging Architecture

- **Production Pattern** (`application-prod.yml`): ISO-8601 UTC timestamp, thread, level, logger, `[corr:<correlationId>]`, `[tenant:<tenantId>]`, and sanitized message.
- **MDC Fields Populated** (`CorrelationIdFilter` + `TenantFilter` + `ScheduledReconciliationJob`):
  - `correlationId` (`X-Correlation-ID`, regex-validated `^[a-zA-Z0-9_-]{4,64}$` to block CRLF log forging).
  - `requestId` (`X-Request-ID` fallback to `correlationId`).
  - `traceId` (extracted from valid W3C `traceparent` header `00-<32hex>-<16hex>-<2hex>`).
  - `tenantId` (UUID or `SYSTEM`).
- **Strict PII & Secret Redaction Rule**: Never log passwords, JWTs, `__Host-DineFlow-RT` refresh cookies, Razorpay secrets/signatures, CVV/UPI PINs, or full customer phone numbers.

---

## 2. Distributed Tracing Strategy (OpenTelemetry Evaluation)

- **Recommended Minimal Production Approach**:
  - Propagate W3C `traceparent` + `X-Correlation-ID` across Edge Nginx → Spring Boot → async ShedLock jobs (`job-pay-recon-*`, `job-ref-recon-*`) → Outbox relay.
  - Because DineFlow is currently a modular monolith + optional gateway, attach the **OpenTelemetry Java Agent (`-javaagent:opentelemetry-javaagent.jar`)** at the JVM entrypoint in staging/prod only when shipping spans to an OTLP collector (Tempo / Jaeger / Cloud Trace) — zero extra compile-time Spring dependencies required.
- **Key Traced Flows**: Customer QR session, menu retrieval, cart calculation, order submission, waiter assignment, kitchen transition, bill generation, payment initiation, webhook processing, refund execution, and financial reconciliation.

---

## 3. Low-Cardinality Metrics Catalog (`/actuator/prometheus`)

All custom metrics (`DineFlowMetricsService`, `RedisRateLimiterService`, `MenuProjectionCacheService`, `ScheduledReconciliationJob`, `WebSocketConnectionTracker`, `OutboxRelayService`) strictly avoid high-cardinality tags (zero `tenantId`, `userId`, or `orderId` labels):

| Metric | Type | Labels | Purpose |
|---|---|---|---|
| `http_server_requests_seconds` | Timer | `uri`, `method`, `status` | Request rate, 5xx ratio, P50/P95/P99 latency |
| `hikaricp_connections_*` | Gauge/Counter | `pool` | Active, idle, pending, acquisition timeouts |
| `dineflow_payments_initiations_total` | Counter | `provider`, `method`, `outcome` | Payment initiation success/ambiguous/rejected |
| `dineflow_payments_settlements_total` | Counter | `method`, `source` | Confirmed settlements (webhook/settle/cash/reconciler) |
| `dineflow_payments_webhooks_total` | Counter | `provider`, `outcome` | Webhook processed/ignored/failed/invalid_signature |
| `dineflow_refunds_executions_total` | Counter | `method`, `outcome` | Refund succeeded/failed/ambiguous |
| `dineflow_reconciliation_runs_total` | Counter | `type`, `status` | Scheduled payment & refund reconciliation runs |
| `dineflow_reconciliation_pending_confirmation` | Gauge | — | Ambiguous payment backlog awaiting reconciliation |
| `dineflow_outbox_backlog` | Gauge | `status` (`pending`/`dead_letter`) | Realtime outbox queue depth |
| `dineflow_kitchen_active_queue` | Gauge | — | Active KDS orders (`ACCEPTED` + `PREPARING`) |
| `dineflow_ratelimit_redis_failures_total` | Counter | `category` | Redis/Valkey rate-limit failures |
| `dineflow_ratelimit_redis_latency_seconds` | Timer | `category` | Redis Lua script latency |
| `dineflow_cache_requests_total` | Counter | `cache`, `outcome` | Menu cache hits, misses, errors, serialization errors |
| `dineflow_storage_operations_total` | Counter | `backend`, `operation`, `outcome` | S3/local upload/download failures & timeouts |
| `dineflow_realtime_ws_connections_total` | Counter | `event` (`connect`/`disconnect`) | WebSocket churn monitoring |

---

## 4. Dashboards, Alerts & Health Endpoints

- **Grafana Dashboard**: `deploy/monitoring/grafana-dineflow-overview.json` (6 core panels: HTTP rate/5xx, P50/P95 latency, HikariCP pool, payment initiations/settlements, operational backlogs, Redis failures/429s).
- **Prometheus Alerts**: `deploy/monitoring/prometheus-alerts.yml` (14 provisional actionable alerts covering payments, webhooks, reconciliation, DB pool/timeouts, Redis, S3 storage, outbox, HTTP 5xx, P95 latency, WebSocket disconnects, and JVM heap).
- **Health Endpoints**:
  - `GET /actuator/health/liveness` (`livenessState` — container restart probe).
  - `GET /actuator/health/readiness` (`readinessState,db` — load-balancer traffic probe).
  - `GET /api/v1/health` (public lightweight service status + `X-Correlation-ID` echo).
  - `GET /actuator/prometheus` (restricted to internal RFC 1918 CIDRs at Nginx + `REPORT_FINANCIAL_VIEW` authority in Spring Security).

---

## 5. Incident Response Runbooks

### 5.1 Database Outage
1. Confirm `readiness` probe `db` component status and `hikaricp_connections_timeout_total`.
2. Check Managed PostgreSQL Multi-AZ failover status, active locks (`pg_stat_activity`), and disk IOPS.
3. Never restart pods in a loop while DB is down; wait for DB failover or execute `DINEFLOW_BACKUP_AND_RESTORE_RUNBOOK.md`.

### 5.2 Redis / Valkey Outage
1. Confirm `dineflow_ratelimit_redis_failures_total` spike.
2. Verify sensitive endpoints (`AUTH_LOGIN`, `PAYMENT_INITIATE`, `ORDER_SUBMISSION`) automatically degraded to conservative `LOCAL_FALLBACK` (half limit) and `PUBLIC_MENU` fell through to PostgreSQL.
3. Restore managed Redis/Valkey cluster; `OutboxRelayService` will automatically drain queued realtime events once Pub/Sub reconnects.

### 5.3 Payment Provider (Razorpay) Outage
1. Confirm `DineFlowPaymentProviderFailureSpike` and inspect `PENDING_CONFIRMATION` gauge.
2. Do **not** manually mark `PENDING_CONFIRMATION` payments as `FAILED` or `SUCCEEDED`.
3. Communicate temporary online-payment degradation; cash/pay-at-counter continues normally. Once Razorpay recovers, ShedLock `paymentReconciliationJob` settles confirmed captures automatically.

### 5.4 WebSocket Outage
1. Check `DineFlowWebSocketDisconnectStorm`, Nginx `/ws` logs, and Redis Pub/Sub status.
2. Verify KDS (`10s` polling) and Waiter Dashboard (`15s` polling) continue operating in degraded Auto-Sync mode with zero lost orders.

### 5.5 Cloud Object Storage (S3/R2) Outage
1. Check `DineFlowObjectStorageErrors` (`STORAGE_TIMEOUT` / `CLOUD_STORAGE_ERROR`), IAM role credentials, and bucket policy.
2. Public menu browsing continues via CDN cache and frontend placeholder fallback; invoice PDF generation retries safely once S3 recovers.

### 5.6 Reconciliation Failure
1. Inspect `GET /api/v1/payments/reconciliation/history`, `/summary`, and `/locks` (`PLATFORM_MANAGE`).
2. Check for `manual_review_required = true` dead-lettered payments/refunds after 5 failed retries; cross-check Razorpay Dashboard before manual resolution.

### 5.7 Application Deployment Failure
1. Halt rollout immediately if `/actuator/health/readiness` fails or HTTP 5xx > 1%.
2. Execute Case A (image tag rollback) or Case B (DB snapshot restore) from `docs/infrastructure/DINEFLOW_DEPLOYMENT_AND_ROLLBACK_RUNBOOK.md`.
