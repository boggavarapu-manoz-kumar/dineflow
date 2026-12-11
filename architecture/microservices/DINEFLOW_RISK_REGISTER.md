# DineFlow — Microservices Migration Risk Register & Readiness Gate

**Migration Readiness Verdict**: **`READY WITH CONDITIONS`**

---

## 1. Risk Register

| Risk ID | Category | Description | Likelihood | Impact | Mitigation & Control |
|---|---|---|---|---|---|
| `MIG-RISK-001` | **Financial Integrity** | Splitting `payment-service` from `billing-service` replaces an ACID `payment + bill` commit with eventual consistency (`PaymentSettled` event). A delayed or lost event could leave a paid bill showing an outstanding balance, risking duplicate customer charges. | Medium | **Critical** | Use Transactional Outbox in `payment-service` + idempotent `processed_events` table in `billing-service` + automated bill-vs-payment drift reconciliation alert (`> 60s` lag pages SRE). Extract `payment-service` **last (Wave 9)** only after outbox/broker reliability is battle-tested. |
| `MIG-RISK-002` | **Security / Auth** | Sharing the current symmetric `HS256` JWT secret across 9 microservices creates a wide blast radius (compromise of any minor service allows forging `SUPER_ADMIN` JWTs). | High | **Critical** | **Mandatory Phase 0 Gate**: Upgrade `identity-service` to asymmetric **RS256** signing with `/.well-known/jwks.json`; downstream services hold public keys only. |
| `MIG-RISK-003` | **Data Integrity** | Dropping `39` tables' cross-module PostgreSQL foreign keys removes DB-level referential integrity across services. | Medium | **High** | Enforce immutable snapshot fields (already present in `restaurant_order_items` and `restaurant_bill_items`), contract tests, and periodic cross-service orphan/drift audits. |
| `MIG-RISK-004` | **Distributed Coupling** | Existing `order <-> realtime` cycle (`WebSocketAuthChannelInterceptor` querying `RestaurantOrderRepository`) would force synchronous HTTP calls on every guest WebSocket `SUBSCRIBE`. | High | **High** | Break cycle in Phase 0 by caching `order:owner:{orderId} -> customerSessionId` in Redis on `OrderPlaced` (or issuing signed guest order-topic grants). |
| `MIG-RISK-005` | **Duplicate Financial Execution** | Running ShedLock reconciliation or Razorpay webhooks simultaneously in both monolith and `payment-service` during Wave 9 cutover could trigger duplicate provider polls or race conditions. | Medium | **Critical** | Strict cutover runbook: disable monolith scheduled jobs (`reconciliation.enabled=false`) before enabling in `payment-service`; keep single Razorpay webhook URL routed atomically by Gateway. |
| `MIG-RISK-006` | **Latency Amplification** | Synchronous HTTP chains (e.g., `order-service -> menu-service -> organization-service`) during dinner rush could amplify p99 latency and cause cascading timeouts. | Medium | **High** | Cache `organization-service` & `menu-service` projections in Redis with event-driven invalidation; enforce strict 1–2s timeouts, Resilience4j circuit breakers, and zero synchronous chains > 2 hops. |
| `MIG-RISK-007` | **Operational Overhead** | Moving from 1 Spring Boot deployable to 9 services + Gateway + RabbitMQ multiplies CI/CD, observability, and on-call complexity. | High | **Medium** | Consolidate from 15 proposed services down to 9 cohesive services; reject Eureka/Config Server in favor of Kubernetes/managed container native discovery; standardize a shared Spring Boot observability starter (OpenTelemetry + Micrometer + JSON logs). |
| `MIG-RISK-008` | **Unverified Staging Baseline** | Sprint 6 monolith has not yet been executed against live PostgreSQL 16, live Redis, live S3, live Razorpay sandbox, or k6 staging load tests. Migrating an unbaselined monolith risks carrying hidden DB/performance issues into distributed services. | High | **High** | **Hard Gate**: Complete Sprint 6 staging verification (PG 16 Flyway `V1`–`V21`, live Redis/S3, k6 baseline) **before** starting Wave 1 extraction. |

---

## 2. Recommended First Extraction

**Wave 1: `media-service` (Media & Document Service)** behind **`dineflow-gateway` (Phase 0)**.

- **Why**: Empirically verified `storage -> common(3)` ONLY (zero coupling to any business domain), zero transactional ledger risk, immediate validation of the Strangler Fig Gateway, RS256 JWKS, Docker/CI pipeline, OpenTelemetry tracing, and rollback mechanics with minimal blast radius.

---

## 3. Final Readiness Status: `READY WITH CONDITIONS`

The DineFlow monolith is cleanly modularized and architecturally **READY** for incremental Strangler Fig decomposition **conditioned on completing the following gates before writing Phase 1 extraction code**:

1. **Staging Baseline Gate**: Verify Sprint 6 monolith on live PostgreSQL 16 (`V1`–`V21`), live Redis/Valkey, live S3/R2, and record k6 staging latency baselines.
2. **Phase 0 Security Gate**: Upgrade JWT signing to asymmetric `RS256` + `/.well-known/jwks.json`.
3. **Phase 0 Cycle-Break Gate**: Decouple `realtime -> order` (`WebSocketAuthChannelInterceptor`) and `payment -> config` (`CorrelationIdFilter.MDC_KEY`).
4. **Platform Provisioning Gate**: Provision `dineflow-gateway`, RabbitMQ, OpenTelemetry Collector, and per-service PostgreSQL schemas/roles in staging.
5. **Approval Gate**: Explicit architectural sign-off from project owner before starting **Master Prompt 02 (Phase 0 & Wave 1 Implementation)**.
