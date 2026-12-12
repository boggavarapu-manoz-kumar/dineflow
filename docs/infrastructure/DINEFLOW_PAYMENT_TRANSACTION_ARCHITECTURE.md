# DineFlow Payment Transaction Boundaries, Provider Resilience & Financial Consistency

**Document Version**: 1.0 (Sprint 6 — Prompt 05)  
**Scope**: `PaymentProcessingService`, `RefundManagementService`, `PaymentStateMachine`, `RazorpayPaymentGatewayProvider`, `PaymentController`.  
**Disclaimer**: This document verifies internal architectural and code-level financial integrity controls. It does **not** constitute PCI-DSS certification, Razorpay partner certification, or an independent financial compliance audit.

---

## 1. Transaction-Boundary Audit Report

Every external provider HTTP call in DineFlow is audited to guarantee **zero HikariCP database connections are held open during network I/O**:

| Workflow | Phase A (Short DB TX) | Phase B (NO DB TX — External I/O) | Phase C (Short DB TX) | Failure & Recovery Behavior |
|---|---|---|---|---|
| **Payment Initiation** (`PaymentProcessingService.initiatePayment`) | Lock bill (`FOR UPDATE`), validate tenant/branch/guest/balance/idempotency + SHA-256 payload hash, persist `INITIATED` payment + attempt + audit, **commit**. | Call `gateway.createPaymentOrder()` with `X-Idempotency-Key` and explicit connect/read timeouts. | Lock payment (`FOR UPDATE`), preserve more-advanced concurrent webhook state if already settled, store `providerOrderId` / `PENDING_CONFIRMATION` (on timeout/5xx/malformed) / `FAILED` (on definite 4xx). | Ambiguous timeout/5xx → `PENDING_CONFIRMATION` (never falsely `FAILED`); Phase C DB failure logs `CRITICAL_RECONCILIATION_ALERT` while Phase A `INITIATED` row remains intact for reconciliation. |
| **Webhook Processing** (`PaymentProcessingService.processProviderWebhook`) | *Pre-TX*: Verify provider type & constant-time HMAC-SHA256 on exact raw body **strictly outside any DB TX**. | None (pure local verification). | Deduplicate `(provider_name, provider_event_id)` + catch `DataIntegrityViolationException` on concurrent duplicates as idempotent HTTP 200; lock payment & bill (`FOR UPDATE`), enforce monotonic state machine, amount/currency match, and overpayment guard. | Forged webhooks waste zero DB connections; duplicate deliveries are idempotent; out-of-order failure events never downgrade `SUCCEEDED`. |
| **Payment Reconciliation** (`PaymentProcessingService.reconcilePendingPayments`) | Fetch bounded batch (`PageRequest.of(0, 50)`) of `INITIATED` / `PENDING_CONFIRMATION` payments; **commit**. | Poll `gateway.fetchOrderStatus(providerOrderId)` strictly outside DB TX. | Lock single payment + bill (`FOR UPDATE`), apply `SUCCEEDED` or exponential backoff retry or `CANCELLED` (only after expiry + provider confirms not captured). | Retries exhaust to `manualReviewRequired=true` dead-letter; transient provider 5xx keeps `PENDING_CONFIRMATION`. |
| **Refund Execution** (`RefundManagementService.executeRefund`) | Lock refund (`FOR UPDATE`), validate `APPROVED`, reserve by moving to `INITIATED`, **commit**. | Call `gateway.processRefund()` strictly outside DB TX (`try/catch` converts unexpected exceptions to ambiguous). | Lock refund + payment + bill (`FOR UPDATE`), apply `SUCCEEDED` / `FAILED` / remain `INITIATED` (ambiguous). Logs `CRITICAL_REFUND_RECONCILIATION_ALERT` if Phase C DB write fails after provider refund success. | Double-execution prevented by `APPROVED → INITIATED` row lock; ambiguous outcomes recovered by `reconcileInitiatedRefunds()`. |
| **Refund Reconciliation** (`RefundManagementService.reconcileInitiatedRefunds`) | Fetch bounded batch (`50`) of `INITIATED` refunds; **commit**. | Poll `gateway.fetchRefundStatus()` strictly outside DB TX. | Lock refund + payment + bill (`FOR UPDATE`), apply `SUCCEEDED` / `FAILED` / backoff retry. | Never double-refunds; updates bill paid/outstanding balances atomically. |

---

## 2. Payment Initiation & Recovery Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    participant Client as Customer / Cashier UI
    participant API as PaymentProcessingService
    participant DB as PostgreSQL (HikariCP)
    participant RZP as Razorpay Orders API

    Client->>API: POST /api/v1/payments/initiate (Idempotency-Key)
    rect rgb(235, 245, 255)
        Note over API,DB: Phase A — Short DB Transaction
        API->>DB: SELECT bill FOR UPDATE + check idempotencyKey + payloadHash
        API->>DB: INSERT RestaurantPayment(INITIATED) + PaymentAttempt + Audit
        DB-->>API: COMMIT
    end

    rect rgb(255, 245, 235)
        Note over API,RZP: Phase B — External HTTP I/O (NO DB Transaction Open)
        API->>RZP: POST /v1/orders (X-Idempotency-Key, connect/read timeouts)
        alt 2xx with order_id
            RZP-->>API: order_id
        else Timeout / 5xx / 429 / Malformed JSON
            RZP-->>API: ambiguous = true
        else Definite 4xx rejection
            RZP-->>API: isSuccess = false, ambiguous = false
        end
    end

    rect rgb(235, 245, 255)
        Note over API,DB: Phase C — Short DB Transaction
        API->>DB: SELECT payment FOR UPDATE
        alt Already SUCCEEDED via concurrent webhook
            API->>DB: Preserve SUCCEEDED + attach providerOrderId + Audit
        else Provider 2xx
            API->>DB: Save providerOrderId + PROVIDER_ORDER_CREATED audit
        else Ambiguous timeout/5xx
            API->>DB: Transition INITIATED -> PENDING_CONFIRMATION (queued for ShedLock reconciler)
        else Definite 4xx
            API->>DB: Transition INITIATED -> FAILED
        end
        DB-->>API: COMMIT
    end
    API-->>Client: PaymentResponse
```

---

## 3. Authoritative State Machines & Lifecycle Separation

DineFlow strictly separates four independent lifecycles:
1. **Order Lifecycle**: `PLACED → ACCEPTED → PREPARING → READY → SERVED` (or `CANCELLED`). Serving an order **never** marks it paid; paying a bill **never** marks an order served.
2. **Bill Lifecycle**: `DRAFT → ISSUED → PARTIALLY_PAID → PAID` (or `VOIDED`). Refunds adjust `paidAmount` / `outstandingBalance` back to `PARTIALLY_PAID` or `ISSUED` without deleting historical bills.
3. **Payment Lifecycle** (`PaymentStateMachine`):
   ```mermaid
   stateDiagram-v2
       [*] --> INITIATED
       INITIATED --> PENDING_CONFIRMATION : Ambiguous timeout / 5xx
       INITIATED --> FAILED : Definite 4xx / bad signature
       INITIATED --> CANCELLED : Expired & provider uncaptured
       INITIATED --> SUCCEEDED : Verified webhook / settle / reconciler
       PENDING_CONFIRMATION --> SUCCEEDED : Verified webhook / reconciler
       PENDING_CONFIRMATION --> FAILED : Provider confirmed failed
       PENDING_CONFIRMATION --> CANCELLED : Expired & provider uncaptured
       FAILED --> SUCCEEDED : Late verified capture recovery
       CANCELLED --> SUCCEEDED : Late verified capture recovery
       SUCCEEDED --> PARTIALLY_REFUNDED : Partial refund succeeded
       SUCCEEDED --> REFUNDED : Full refund / staff reversal
       PARTIALLY_REFUNDED --> PARTIALLY_REFUNDED : Additional partial refund
       PARTIALLY_REFUNDED --> REFUNDED : Remaining balance refunded
       REFUNDED --> [*]
   ```
   - **Monotonic Guard**: Once `SUCCEEDED`, `PARTIALLY_REFUNDED`, or `REFUNDED`, a payment can **never** be downgraded by a delayed `payment.failed` webhook, timeout, or retry.
4. **Refund Lifecycle**: `PENDING_APPROVAL → APPROVED → INITIATED → SUCCEEDED` (or `FAILED`). High-value refunds (`> 1000.00`) enforce separation of duties (`SELF_APPROVAL_PROHIBITED`).

---

## 4. Financial Invariants & Persistence Controls

- **Monetary Precision**: All monetary fields use `BigDecimal` with `RoundingMode.HALF_UP` (scale `2`) and PostgreSQL `NUMERIC(12,2)`. Subunit conversion (`× 100`) uses exact `BigDecimal` arithmetic.
- **No Overpayment**: Enforced under `SELECT ... FOR UPDATE` on `RestaurantBill` in `recordStaffCashPayment`, `initiatePayment`, `settlePayment`, `processProviderWebhook` (flags `OVERPAYMENT_MANUAL_REVIEW_REQUIRED` if a race occurs at the provider), and `reconcilePendingPayments`.
- **No Over-Refund / No Double Refund**: `requestRefund` locks the payment row (`FOR UPDATE`) and subtracts all `SUCCEEDED + APPROVED + PENDING_APPROVAL + INITIATED` refunds before accepting a new request. `executeRefund` locks the refund row (`FOR UPDATE`) and atomically transitions `APPROVED → INITIATED` before Phase B.
- **Append-Only Audit Trail**: Payments and bills are never deleted; corrections occur via audited `reversePayment` or `RestaurantRefund` records with `PaymentAuditRecord` entries.
- **Persistence-Level Idempotency**:
  - `PaymentAttempt`: unique `(tenant_id, idempotency_key)` + SHA-256 `request_hash` mismatch detection (`409 IDEMPOTENCY_KEY_PAYLOAD_MISMATCH`).
  - `PaymentWebhookEvent`: unique `(provider_name, provider_event_id)` + concurrent `DataIntegrityViolationException` idempotent handling.
