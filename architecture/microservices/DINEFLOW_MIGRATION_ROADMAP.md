# DineFlow — Strangler Fig Microservices Migration Roadmap

**Strategy**: Incremental **Strangler Fig** extraction with zero big-bang rewrites, zero frontend breaking changes, and mandatory rollback gates at every wave.

---

## 1. Pre-Migration Foundation (Phase 0 — Mandatory Prerequisites)

Before extracting a single microservice, execute these 5 low-risk preparations inside the monolith + infrastructure:

1. **Introduce `dineflow-gateway` (Spring Cloud Gateway)** in front of the existing monolith:
   - Route `100%` of `/api/v1/**` and `/ws` to the monolith initially.
   - Preserve exact frontend API base URL (`VITE_API_BASE_URL`) and WebSocket URL (`VITE_WS_BASE_URL`) — **zero changes required in the 14 React API clients**.
2. **Upgrade JWT Signing from Symmetric `HS256` to Asymmetric `RS256` + `/.well-known/jwks.json`**:
   - Dual-verify `HS256` + `RS256` during a 24-hour rolling window so active sessions do not drop.
3. **Provision Shared Platform Infrastructure in Staging**:
   - PostgreSQL 16 (with isolated schemas/roles per future service), Redis/Valkey HA, RabbitMQ cluster, OpenTelemetry Collector + Prometheus/Grafana/Loki.
4. **Break Monolith Cycles In-Place First**:
   - Decouple `realtime -> order` (`WebSocketAuthChannelInterceptor`) using Redis `order:owner:{orderId}` cache populated on `OrderPlaced`.
   - Move `CorrelationIdFilter.MDC_KEY` to `com.dineflow.common.observability` to break `config <-> payment`.
5. **Add Consumer-Driven Contract Tests** (Spring Cloud Contract / OpenAPI schema verification) for internal APIs and event envelopes (`eventVersion: "1.0"`).

---

## 2. Wave-by-Wave Strangler Fig Extraction Order

| Wave | Target Service | Why This Order? | Routing & Cutover | Data Migration | Rollback Plan |
|---|---|---|---|---|---|
| **Wave 1** *(RECOMMENDED FIRST)* | **`media-service`** (`storage` + `financial_document_records` + `/api/v1/public/images/**`) | Zero outbound business-domain dependencies (`storage -> common(3)` only); stateless S3/GCS proxy; lowest blast radius. | Gateway routes `/api/v1/public/images/**` to `media-service`; monolith's `LocalImageStorageService` & `DocumentStorageService` switch to HTTP client calling `media-service`. | Copy `financial_document_records` to `media` schema; S3 bucket keys remain identical (zero binary re-upload needed!). | Flip Gateway route + monolith `storage.mode=local-adapter` back to monolith in <60s. |
| **Wave 2** | **`organization-service`** (`tenant` + `branch`) | Pure reference data (`tenant -> common(2)`, `branch -> common(1)`); unblocks all downstream services from referencing monolith `tenants`/`branches` tables. | Gateway routes `/api/v1/tenants/**` & `/api/v1/branches/**` to `organization-service`; monolith reads via cached HTTP client. | Logical dump/sync of `tenants`, `hotel_profiles`, `branches` into `org` schema; drop cross-module FKs in monolith. | Repoint Gateway + monolith feature flag to local repositories. |
| **Wave 3** | **`identity-service`** (`identity` + `security` auth/QR) | Centralizes RS256 JWKS issuer & guest QR session creation so all future services become lightweight OAuth2 Resource Servers. | Gateway routes `/api/v1/auth/**`, `/api/v1/customer-sessions/**`, `/.well-known/jwks.json` to `identity-service`. | Migrate `users`, `roles`, `permissions`, `user_memberships`, `refresh_sessions`, `customer_sessions` to `identity` schema during brief maintenance window or dual-write. | Keep `HS256`/`RS256` dual-validation active; revert Gateway auth routes to monolith. |
| **Wave 4** | **`menu-service`** (`menu`) | High read traffic (public menu browsing) benefits immediately from independent horizontal autoscaling. | Gateway routes `/api/v1/customer/menu/**` & `/api/v1/menu/**` to `menu-service`; shares Redis O(1) versioned cache pattern. | Migrate `menu_*` tables to `menu` schema; monolith `order` switches to `/internal/v1/menu/pricing-snapshot` client. | Revert Gateway `/menu` routes and monolith menu adapter flag. |
| **Wave 5** | **`realtime-service`** (`realtime`) | Isolates long-lived WebSocket memory/FD footprint from REST API pools; already decoupled from `order` in Phase 0. | Gateway routes `/ws` upgrade to `realtime-service`; monolith outbox publishes to RabbitMQ consumed by `realtime-service`. | Stateless (no DB tables to migrate). | Route `/ws` back to monolith; React clients auto-reconnect with REST reconciliation. |
| **Wave 6** | **`reporting-service`** (`reporting`) | Removes heavy analytical queries from OLTP DBs; zero write risk to live restaurant operations. | Shadow-deploy `reporting-service` consuming RabbitMQ events -> reconcile totals against monolith `FinancialReportingService` for 7 days -> cut over `/api/v1/reports/**`. | Backfill historical `daily_sales_summary` projections from monolith PG read replica. | Flip Gateway `/api/v1/reports/**` back to monolith instantaneously. |
| **Wave 7** | **`order-service`** (`cart` + `pricing` + `order` + Waiter + KDS) | Core operational engine; extracted only after `identity`, `organization`, `menu`, and `realtime` are stable. | Gateway routes `/api/v1/customer/cart/**`, `/api/v1/customer/orders/**`, `/api/v1/orders/**`, `/api/v1/waiter/**`, `/api/v1/kitchen/**` to `order-service`. | Migrate `customer_cart*` and `restaurant_order*` tables to `orders` schema during low-traffic window (03:00 local). | Blue/green canary per pilot tenant (`X-Tenant-ID` routing rule in Gateway); rollback tenant route immediately on anomaly. |
| **Wave 8** | **`billing-service`** (`billing` + `invoice` + `promotion`) | Keeps frozen bills, promotions, and fiscal invoices atomic inside one financial boundary. | Gateway routes `/api/v1/*/bills/**`, `/api/v1/*/invoices/**`, `/api/v1/promotions/**` to `billing-service`. | Migrate `restaurant_bill*`, `restaurant_invoices`, `promotion*` tables to `billing` schema. | Tenant-level canary routing in Gateway; dual-verify invoice sequence continuity. |
| **Wave 9** *(FINAL)* | **`payment-service`** (`payment` + refunds + webhooks + ShedLock) | Highest financial risk; extracted last after `billing-service` supports idempotent event-driven `PaymentSettled` / `RefundSucceeded` ledger updates. | Gateway routes `/api/v1/payments/**` to `payment-service`; Razorpay webhook URL remains identical (`/api/v1/payments/webhook/razorpay`) behind Gateway! | Migrate `restaurant_payments`, `payment_*`, `restaurant_refunds`, `shedlock` to `payment` schema; pause ShedLock during cutover so zero duplicate polls run. | Pause ShedLock, revert Gateway `/api/v1/payments/**` to monolith; idempotency keys & webhook dedup prevent duplicate charges. |

---

## 3. Duplicate Processing Prevention & Old Monolith Retirement

- **Preventing Duplicate Processing During Transition**:
  - **ShedLock Cutover Guard**: Never run the same `@SchedulerLock` job in both monolith and extracted service simultaneously — disable via `dineflow.reconciliation.enabled=false` in the retiring binary before enabling in the extracted service.
  - **Consumer Idempotency Table**: Every RabbitMQ consumer (`billing-service`, `reporting-service`, `realtime-service`) records `processed_events(event_id PRIMARY KEY)` inside the same DB transaction as its state update.
  - **Idempotency Keys**: Preserve `Idempotency-Key` + SHA-256 request-hash validation across Gateway -> `order-service` and `payment-service`.
- **Monolith Retirement Criteria (After Wave 9)**:
  1. Zero production traffic hitting monolith routes for 14 consecutive days (verified via Gateway & Prometheus metrics).
  2. Financial ledger reconciliation between `payment-service`, `billing-service`, and `reporting-service` shows `0` unexplained discrepancies.
  3. Monolith repository archived cleanly; all 9 services run independent CI/CD pipelines.
