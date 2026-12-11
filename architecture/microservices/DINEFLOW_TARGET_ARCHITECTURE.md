# DineFlow — Target Microservices Architecture Blueprint

**Status**: `READY WITH CONDITIONS`  
**Repository Baseline**: Branch `main`, commit `bec6e59` (clean working tree, Java 25, Spring Boot 4.1.3, PostgreSQL 16 + Flyway `V1`–`V21`, Redis/Valkey, React 19 + TypeScript + Vite 8)  
**Scope**: Architecture discovery and target design only — zero monolith code was split in this phase.

---

## 1. Monolith Baseline Assessment (Evidence-Based)

Direct inspection of `backend/src/main/java/com/dineflow` (`263` Java files across `19` packages), `frontend/src/lib/` (`14` TypeScript API clients), and `backend/src/main/resources/db/migration` (`21` Flyway migrations, `39` tables) confirms:

- **Feature Verification**: All reported Sprint 1–6 features exist in the repository except email-backed self-service password reset (intentionally disabled with `501 NOT_IMPLEMENTED` until SMTP/SES is provisioned).
- **Verified Dependency Cycles**:
  1. `order` <-> `realtime`: `OrderLifecycleService` publishes `RealtimeEvent` while `WebSocketAuthChannelInterceptor` directly queries `RestaurantOrderRepository` to verify guest order ownership on `STOMP SUBSCRIBE`.
  2. `config` <-> `payment`: `ProductionConfigurationValidator` validates `RazorpayProperties` while `ScheduledReconciliationJob` imports `CorrelationIdFilter.MDC_KEY`.
- **Cleanest Leaf Modules**: `storage` (`-> common(3)` only), `branch` (`-> common(1)`), and `tenant` (`-> common(2)`) have zero business-domain outbound dependencies.
- **Tightly Coupled Financial/Operational Clusters**:
  - `payment -> billing(11)`: `RestaurantPayment` holds `@ManyToOne RestaurantBill` and mutates `bill.paidAmount` / `outstandingBalance` in the same DB transaction.
  - `promotion -> billing(5)` & `invoice -> billing(6)`: Direct transactional mutations and foreign keys into `restaurant_bills`.
  - `order -> cart(3), pricing(2), menu(2), identity(8)`: Kitchen (`KitchenDisplayService`) and Waiter (`WaiterAssignmentService`) operate directly on the `RestaurantOrder` aggregate.
  - `reporting -> billing(2), payment(5), order(1), branch(2), tenant(4)`: Direct cross-module repository queries across 5 domains.

---

## 2. Target Architecture Summary (9 Cohesive Services + API Gateway)

Rather than splitting into 14+ nano-services that introduce distributed ACID transactions across every table, DineFlow's target architecture consolidates into **9 domain-aligned microservices** behind a single **API Gateway**:

1. **`dineflow-gateway`** (Spring Cloud Gateway): Single public entry point preserving `/api/v1/**` and `/ws` contracts, TLS/CORS, edge JWT verification, Redis distributed rate limiting, and Strangler Fig route weights.
2. **`media-service`** *(Wave 1 — First Extraction)*: Object storage (`S3`/`GCS`/`R2`), presigned URLs, SHA-256 verification, magic-byte validation, `financial_document_records`.
3. **`organization-service`** *(Wave 2)*: `tenants`, `hotel_profiles`, `branches` (currency, tax %, service charge %).
4. **`identity-service`** *(Wave 3)*: Staff JWT/refresh-token rotation, RBAC roles/permissions, HMAC QR verification, and customer guest sessions.
5. **`menu-service`** *(Wave 4)*: Categories, items, variants, option groups, branch overrides, O(1) versioned Redis menu cache.
6. **`realtime-service`** *(Wave 5)*: STOMP WebSockets (`/ws`), connection limits, channel RBAC (via JWT claims / lightweight ownership cache), Redis/Broker fan-out, and future SMS/Email notifications.
7. **`reporting-service`** *(Wave 6)*: CQRS event-driven analytics read store replacing cross-module repository joins.
8. **`order-service`** *(Wave 7)*: Cart, authoritative pricing snapshots, Order lifecycle, Waiter dispatch/assignment, and Kitchen Display System (KDS).
9. **`billing-service`** *(Wave 8)*: Frozen bills, promotions/coupons, and immutable PDF tax invoices (delegating binary storage to `media-service`).
10. **`payment-service`** *(Wave 9 — Highest Financial Rigor)*: Online Razorpay gateway, cash collection, 3-phase transactions, webhooks, refunds, and ShedLock reconciliation.

---

## 3. Technology Stack Evaluation & Justification

| Technology | Decision | Justification |
|---|---|---|
| **Java 25 + Spring Boot 4.1.3** | **Adopt (Uniform)** | Matches existing verified monolith; avoids polyglot operational overhead and preserves Spring Security/Data/WebSocket expertise. |
| **Spring Cloud Gateway (WebFlux/MVC)** | **Adopt** | Required for Strangler Fig path-based routing (`/api/v1/**` -> monolith vs extracted service), centralized CORS, and edge rate limiting. |
| **RestClient / WebClient** (over OpenFeign) | **Adopt `RestClient` / `WebClient`** | Spring Framework 7's native HTTP Interface Clients (`@HttpExchange`) + `RestClient` eliminate OpenFeign's extra dependency footprint and work natively with Virtual Threads (Java 25). |
| **Spring Security JWT (RS256/JWKS upgrade)** | **Upgrade HS256 -> RS256 JWKS** | Today's symmetric `HS256` secret would have to be shared with every microservice. Upgrading `identity-service` to sign with asymmetric **RS256** and expose `/.well-known/jwks.json` lets every other service validate JWTs via Spring Security OAuth2 Resource Server **without sharing private signing keys**. |
| **PostgreSQL 16 (Schema-per-Service -> DB-per-Service)** | **Adopt** | Phase 1 uses isolated PostgreSQL schemas & dedicated DB roles (least-privilege) on managed PG 16; high-write services (`order`, `payment`) graduate to dedicated PG instances as load grows. |
| **Redis / Valkey** | **Adopt** | Already proven in Sprint 6 for distributed rate limiting, O(1) versioned menu caching, and WebSocket Pub/Sub fan-out. |
| **RabbitMQ (or Kafka)** | **Adopt RabbitMQ (AMQP) initially** | DineFlow's event volume (orders, bills, payments, refunds, menu invalidations) needs reliable durable queues, dead-letter exchanges (DLX), routing keys, and lower operational overhead than Kafka. Kafka is only justified if multi-year event replay / stream processing at >50k events/sec is required. |
| **Transactional Outbox (`V21` pattern)** | **Retain & Standardize** | Already implemented in `realtime_outbox_events`. Standardize per service so DB commits + broker publishes are atomically durable without 2PC. |
| **Flyway** | **Retain (Per-Service)** | Each extracted service owns its own independent `flyway_schema_history` table inside its owned schema/DB. |
| **Docker + Compose (Dev/Staging)** | **Adopt** | Standardized multi-stage non-root images (`backend/Dockerfile`, `frontend/Dockerfile`). |
| **Kubernetes** | **Conditional (Scale Gate)** | Justified once >=4 microservices run across >=2 replicas with rolling deployments, native DNS service discovery, ConfigMaps/Secrets, and HPA. **Eliminates need for Eureka & Spring Cloud Config Server.** |
| **Eureka / Spring Cloud Config Server** | **Reject (Not Justified)** | Redundant on Kubernetes / managed container platforms (ECS, Cloud Run, AKS/EKS) which natively provide DNS discovery and Secret Manager integration. |
| **OpenTelemetry + Prometheus + Grafana + Loki** | **Adopt** | Extends Sprint 6's `CorrelationIdFilter` + Micrometer Prometheus into W3C `traceparent` distributed tracing across service hops and centralized JSON log aggregation. |

---

## 4. Architecture & Workflow Diagrams (12 Required Mermaid Diagrams)

### 4.1 Current Monolithic Architecture
```mermaid
flowchart TD
    Clients["Web & Mobile Clients (Customer QR, Waiter, KDS, Cashier, Admin)"] --> Nginx["Nginx Reverse Proxy (TLS/HSTS)"]
    Nginx --> Mono["DineFlow Spring Boot Monolith (19 Packages, 263 Java Files)"]
    Mono --> PG["Single PostgreSQL Database (39 Tables, Cross-Module FKs)"]
    Mono --> Redis["Redis / Valkey (Rate Limit, Menu Cache, Pub/Sub)"]
    Mono --> S3["S3 / GCS Object Storage (Images & Invoice PDFs)"]
    Mono --> RZP["Razorpay Payment Gateway"]
```

### 4.2 Proposed Target Microservices Architecture
```mermaid
flowchart TD
    Clients["React 19 Frontend (Customer, Waiter, KDS, Admin)"] --> GW["API Gateway (Spring Cloud Gateway)"]
    GW --> ID["Identity & Guest Session Service"]
    GW --> ORG["Organization & Tenant Service"]
    GW --> MENU["Menu Catalog Service"]
    GW --> ORD["Order & Floor Operations Service (Cart, Order, Waiter, KDS)"]
    GW --> BILL["Billing, Invoice & Promotion Service"]
    GW --> PAY["Payment & Refund Service"]
    GW --> MEDIA["Media & Document Service"]
    GW --> REP["Reporting & Analytics Service (CQRS)"]
    GW --> RT["Realtime & Notification Service (STOMP /ws)"]

    ORD --> MQ["Message Broker (RabbitMQ / Outbox)"]
    BILL --> MQ
    PAY --> MQ
    MENU --> MQ
    ORG --> MQ
    MQ --> RT
    MQ --> REP
    MQ --> BILL
    MQ --> ORD

    MEDIA --> S3["S3 / GCS Private Buckets"]
    PAY --> RZP["Razorpay Gateway"]
    GW --> Redis["Redis / Valkey (Rate Limit & Cache)"]
```

### 4.3 Bounded-Context Map (DDD)
```mermaid
flowchart LR
    ORG["Organization Context (Upstream / Published Language)"] -->|"Tenant/Branch Metadata"| ID["Identity & QR Context (Conformist)"]
    ORG -->|"Currency & Tax Policy"| MENU["Menu Context (Upstream)"]
    ORG -->|"Tax/Service Rules"| BILL["Billing & Promotion Context"]
    ID -->|"JWKS / Signed Claims"| ORD["Order & Floor Ops Context (Core)"]
    MENU -->|"Menu Item Snapshots (ACL)"| ORD
    ORD -->|"OrderPlaced / Served Events"| BILL
    BILL -->|"BillIssued / Amount Due"| PAY["Payment & Refund Context (Core Financial)"]
    PAY -->|"PaymentSettled / Refunded Events"| BILL
    BILL -->|"Store PDF Command"| MEDIA["Media & Document Context (Generic)"]
    MENU -->|"Store Image Command"| MEDIA
    ORD -->|"Order Lifecycle Events"| RT["Realtime & Notification Context (Supporting)"]
    PAY -->|"Payment/Refund Events"| RT
    ORD -->|"Order Events"| REP["Reporting & Analytics Context (CQRS Downstream)"]
    BILL -->|"Bill Events"| REP
    PAY -->|"Payment Events"| REP
```

### 4.4 Service Dependency Map (Sync vs Async)
```mermaid
flowchart TD
    GW["API Gateway"] -->|"Sync HTTP"| ID["Identity Service"]
    GW -->|"Sync HTTP"| ORG["Organization Service"]
    GW -->|"Sync HTTP"| MENU["Menu Service"]
    GW -->|"Sync HTTP"| ORD["Order Service"]
    GW -->|"Sync HTTP"| BILL["Billing Service"]
    GW -->|"Sync HTTP"| PAY["Payment Service"]
    GW -->|"Sync HTTP"| MEDIA["Media Service"]
    GW -->|"Sync HTTP"| REP["Reporting Service"]
    GW -->|"WS Upgrade"| RT["Realtime Service"]

    ORD -.->|"Sync Read (Cached)"| MENU
    ORD -.->|"Sync Read (Cached)"| ORG
    BILL -.->|"Sync Snapshot Read"| ORD
    BILL -.->|"Sync Binary Store"| MEDIA
    MENU -.->|"Sync Binary Store"| MEDIA
    PAY -.->|"Sync Read Bill Balance"| BILL

    PAY ==>|"Async Event (Outbox)"| BILL
    ORD ==>|"Async Event (Outbox)"| RT
    PAY ==>|"Async Event (Outbox)"| RT
    ORD ==>|"Async Event (Outbox)"| REP
    BILL ==>|"Async Event (Outbox)"| REP
    PAY ==>|"Async Event (Outbox)"| REP
```

### 4.5 Authentication & JWKS Verification Flow
```mermaid
sequenceDiagram
    participant Client as Staff / Guest Client
    participant GW as API Gateway
    participant ID as Identity Service
    participant SVC as Downstream Service

    Client->>GW: POST /api/v1/auth/login (or /customer-sessions)
    GW->>ID: Forward Auth Request
    ID->>ID: Verify Credentials / HMAC QR Token
    ID-->>Client: RS256 Access JWT + HttpOnly Refresh Cookie
    Client->>GW: GET /api/v1/orders (Bearer RS256 JWT)
    GW->>ID: Fetch / Cache Public Keys (/.well-known/jwks.json)
    GW->>GW: Verify Signature, Expiry, Rate Limit
    GW->>SVC: Forward Request + Verified JWT + X-Correlation-ID
    SVC->>SVC: Local RS256 Verify + RBAC + Tenant Isolation
    SVC-->>Client: 200 OK
```

### 4.6 Tenant & Branch Resolution Flow
```mermaid
flowchart LR
    Req["Incoming Request"] --> GW["API Gateway"]
    GW --> JWT["Parse Verified JWT Claims (tenantId, branchId, role, type)"]
    JWT --> Check{"X-Tenant-ID Header Present?"}
    Check -->|"Yes & Mismatch"| Deny["403 Cross-Tenant Replay Blocked"]
    Check -->|"Yes & Match / Absent"| Ctx["Set TenantContext + BranchContext + MDC"]
    Ctx --> DB["Tenant-Scoped Query (WHERE tenant_id = :tenantId)"]
```

### 4.7 Customer QR Ordering Workflow
```mermaid
sequenceDiagram
    participant Guest as Customer Mobile
    participant GW as API Gateway
    participant ID as Identity Service
    participant MENU as Menu Service
    participant ORD as Order Service
    participant RT as Realtime Service

    Guest->>GW: POST /api/v1/customer-sessions (Signed QR Token)
    GW->>ID: Validate HMAC + Active Branch
    ID-->>Guest: Guest JWT (tenantId, branchId, sessionId)
    Guest->>GW: GET /api/v1/customer/menu
    GW->>MENU: Read Cached Branch Menu Projection
    MENU-->>Guest: Menu Categories & Effective Prices
    Guest->>GW: POST /api/v1/customer/orders (Idempotency-Key)
    GW->>ORD: Validate Cart + Authoritative Prices + Persist Order + Outbox
    ORD-->>Guest: 201 Created (ORD-xxx, PLACED)
    ORD--)RT: Outbox -> Broker -> ORDER_PLACED Event
    RT-->>Guest: Live WS Update on /topic/tenant/{t}/orders/{o}
```

### 4.8 Order-to-Kitchen & Waiter Workflow
```mermaid
sequenceDiagram
    participant Waiter as Waiter Tablet
    participant KDS as Kitchen Display
    participant ORD as Order Service
    participant MQ as RabbitMQ
    participant RT as Realtime Service

    Waiter->>ORD: POST /api/v1/orders/{id}/transition (ACCEPTED)
    ORD->>ORD: Update Order + Insert Outbox (ACID)
    ORD--)MQ: ORDER_ACCEPTED
    MQ--)RT: Fan-out to /branch/{b}/kitchen & /orders/{id}
    RT-->>KDS: Live Ticket Appears
    KDS->>ORD: POST /api/v1/kitchen/orders/{id}/prepare
    ORD--)RT: ORDER_PREPARING
    KDS->>ORD: POST /api/v1/kitchen/orders/{id}/ready
    ORD--)RT: ORDER_READY Alert to Waiter
    Waiter->>ORD: POST /api/v1/orders/{id}/transition (SERVED)
    ORD--)RT: ORDER_SERVED
```

### 4.9 Order-to-Billing & Invoice Workflow
```mermaid
sequenceDiagram
    participant Cashier as Cashier / Guest
    participant BILL as Billing Service
    participant ORD as Order Service
    participant MEDIA as Media Service

    Cashier->>BILL: POST /api/v1/staff/bills/generate (orderIds)
    BILL->>ORD: Fetch Authoritative Order Snapshots
    BILL->>BILL: Compute Discounts, Tax, Service Charge & Freeze Bill
    BILL-->>Cashier: 201 Created (BILL-xxx, ISSUED)
    Cashier->>BILL: POST /api/v1/staff/invoices/generate (billId)
    BILL->>BILL: Allocate Unique Invoice Number & Render PDF
    BILL->>MEDIA: PUT /internal/v1/objects (Tenant-Isolated PDF + SHA-256)
    MEDIA-->>BILL: Storage Key + Checksum Confirmed
    BILL-->>Cashier: 201 Created (INV-xxx)
```

### 4.10 Payment & Refund Workflow (3-Phase Safe)
```mermaid
sequenceDiagram
    participant Client as Customer / Cashier
    participant PAY as Payment Service
    participant RZP as Razorpay Gateway
    participant MQ as RabbitMQ
    participant BILL as Billing Service
    participant RT as Realtime Service

    Client->>PAY: POST /api/v1/payments/initiate (Idempotency-Key)
    PAY->>PAY: Phase A (Short DB TX): Persist INITIATED + Request Hash
    PAY->>RZP: Phase B (No DB TX): Create Provider Order
    PAY->>PAY: Phase C (Short DB TX): Persist Provider Order ID / PENDING_CONFIRMATION
    PAY-->>Client: Payment Order & Checkout Metadata
    RZP->>PAY: POST /api/v1/payments/webhook/razorpay (HMAC Verified)
    PAY->>PAY: Lock Payment -> SUCCEEDED + Outbox Event
    PAY--)MQ: PAYMENT_SETTLED
    MQ--)BILL: Apply Settlement to Bill Ledger (Idempotent by paymentId)
    MQ--)RT: Notify Customer Session & Cashier Dashboard
```

### 4.11 Event-Driven Communication & Transactional Outbox Pattern
```mermaid
flowchart LR
    Svc["Domain Service (Order / Billing / Payment)"] -->|"Same ACID TX"| DB[("Service DB: Domain Table + Outbox Table")]
    Relay["Outbox Relay Worker (ShedLock + Backoff)"] -->|"Poll PENDING"| DB
    Relay -->|"Publish (eventId, version, tenantId)"| MQ["RabbitMQ Exchange"]
    MQ --> Q1["Queue: realtime-service"]
    MQ --> Q2["Queue: reporting-service"]
    MQ --> Q3["Queue: billing-service (Dedup Table)"]
    MQ --> DLQ["Dead-Letter Queue (Manual Ops Review)"]
```

### 4.12 Target Production Deployment Topology
```mermaid
flowchart TD
    Edge["CDN / WAF / TLS Load Balancer"] --> GW["API Gateway Cluster (2+ Replicas)"]
    GW --> Core["Microservices Cluster (K8s / ECS — 2+ Replicas Each)"]
    Core --> PG["Managed PostgreSQL 16 (Primary + Read Replica + PITR)"]
    Core --> Redis["Managed Redis / Valkey Cluster (HA)"]
    Core --> MQ["Managed RabbitMQ Cluster (Mirrored Queues)"]
    Core --> S3["Cloud Object Storage (S3 / GCS / R2 — Private + SSE)"]
    Core --> Obs["Observability Stack (OpenTelemetry + Prometheus + Grafana + Loki)"]
```
