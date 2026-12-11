# DineFlow — Domain-Driven Design (DDD) & Bounded Context Boundaries

**Baseline**: Verified against `backend/src/main/java/com/dineflow` (`19` packages, `39` database tables).

---

## 1. Strategic Domain Classification

| Classification | Domains | Business Rationale |
|---|---|---|
| **Core Domains** *(Competitive Differentiators)* | **Order & Floor Operations** (QR Ordering, Cart, Authoritative Pricing, Waiter Dispatch, KDS), **Billing, Invoice & Promotions**, **Payment & Refund Ledger** | Directly govern restaurant revenue, table turnover speed, zero-leakage financial accuracy, and guest dining experience. |
| **Supporting Domains** *(Essential SaaS Enablers)* | **Organization & Tenant Management**, **Menu Catalog & Branch Overrides**, **Realtime & Notifications**, **Reporting & Analytics** | Required to operate a multi-tenant hospitality SaaS, but follow standard hospitality catalog, messaging, and BI patterns. |
| **Generic Domains** *(Commodity Capabilities)* | **Identity, RBAC & Guest Session Auth**, **Media & Document Object Storage** | Standard security/JWT and binary cloud-storage problems that should use standard protocols (JWKS/OAuth2, S3 API). |

---

## 2. Evaluation of the 15 Proposed Service Boundaries

A Principal Architect must avoid both a **distributed monolith** and **nano-service over-fragmentation**. Below is the evidence-based decision for each of the 15 proposed services:

| # | Proposed Service | Architectural Decision | Rationale from Monolith Evidence |
|---|---|---|---|
| 1 | Identity Service | **MERGE with #4 -> `identity-service`** | `AuthService`, `JwtTokenService`, and `HmacEntryTokenVerifier` share the same JWT issuer, signing keys, and security context. Splitting Staff Auth from Guest QR Auth duplicates signing keys and auth filters with zero scaling benefit. |
| 2 | Tenant & Organization Service | **KEEP -> `organization-service`** | `tenant` (`-> common(2)`) and `branch` (`-> common(1)`) are clean reference data domains with almost zero outbound dependencies. |
| 3 | Menu Service | **KEEP -> `menu-service`** | `menu` (`40` Java files) is a large, read-heavy catalog bounded context with its own O(1) versioned Redis cache (`MenuProjectionCacheService`). |
| 4 | Customer Session & QR Service | **MERGED into `identity-service`** | See #1. `customer_sessions` is an authentication/session issuance concern. |
| 5 | Ordering Service | **MERGE with #6 & #7 -> `order-service`** | `KitchenDisplayService` and `WaiterAssignmentService` directly mutate `RestaurantOrder` state (`PLACED -> ACCEPTED -> PREPARING -> READY -> SERVED`) inside one ACID aggregate. Splitting them on Day 1 would either share `restaurant_orders` (anti-pattern) or require distributed sagas for every KDS button click. |
| 6 | Kitchen Service | **MERGED into `order-service`** *(Future CQRS read-model candidate if needed)* | Directly reads/transitions `RestaurantOrder`. Internal module `com.dineflow.order.kitchen` keeps clean separation without distributed lock overhead. |
| 7 | Staff Operations Service | **MERGED into `order-service`** | `WaiterAssignmentService` mutates `RestaurantOrder.assignedWaiterId` and `restaurant_order_assignments` atomically with order state. |
| 8 | Billing & Invoice Service | **MERGE with #10 -> `billing-service`** | `InvoiceService` creates immutable fiscal PDFs directly from frozen `RestaurantBill` snapshots. |
| 9 | Payment & Refund Service | **KEEP -> `payment-service`** | Strict PCI/financial isolation boundary (`39` Java files, Razorpay HTTP integration, webhooks, 3-phase transactions, ShedLock reconciliation). Must be independently deployable and auditable. |
| 10 | Promotion Service | **MERGED into `billing-service`** | `PromotionEngineService` mutates `RestaurantBill` (`discountAmount`, `taxAmount`, `grandTotal`) inside a single ACID billing transaction (`promotion_redemptions.bill_id`). Keeping it inside `billing-service` protects financial invariants without distributed 2PC. |
| 11 | Notification Service | **KEEP -> `realtime-service`** | Owns STOMP WebSockets (`/ws`), connection limits, Redis/Broker fan-out, and future SMS/Email/Push channels. |
| 12 | Media & Document Service | **KEEP -> `media-service`** *(Wave 1 First Extraction)* | `storage` has ZERO outbound business-domain dependencies (`-> common(3)` only). Ideal first Strangler Fig extraction. |
| 13 | Reporting & Analytics Service | **KEEP -> `reporting-service`** | Currently couples 5 domain repositories (`billing`, `payment`, `order`, `branch`, `tenant`). Extracting into an event-driven CQRS read store removes all cross-module analytical joins. |
| 14 | API Gateway | **KEEP -> `dineflow-gateway`** | Essential for Strangler Fig routing, edge rate limiting, CORS, and zero-downtime frontend compatibility. |
| 15 | Config & Discovery (Eureka / Config Server) | **REJECT (Defer to Platform)** | Unnecessary operational complexity when deploying on Kubernetes or managed container platforms (which provide native DNS service discovery, ConfigMaps, and Secret Manager). |

---

## 3. Tactical DDD Model by Bounded Context

### 3.1 `identity-service` (Identity, RBAC & Guest Sessions)
- **Aggregates & Roots**: `User` (root) -> `StaffCredentials`, `UserMembership`; `Role` (root) -> `Permission`; `RefreshSession` (root); `CustomerSession` (root).
- **Value Objects**: `EmailAddress`, `MobileNumber`, `VerifiedEntryContext` (`tenantId`, `branchId`, `tableNumber`), `JwtClaims`.
- **Domain Events**: `StaffUserCreated`, `StaffRoleChanged`, `SessionRevoked`, `GuestSessionStarted`, `GuestSessionExpired`.
- **Adapters**: `HmacEntryTokenVerifier`, `JwtTokenService` (RS256/JWKS), `AuditLogService`.

### 3.2 `organization-service` (Tenants, Hotel Profiles & Branches)
- **Aggregates & Roots**: `Tenant` (root) -> `HotelProfile`; `Branch` (root).
- **Value Objects**: `CurrencyCode`, `TaxPolicy` (`taxPercentage`, `serviceChargePercentage`), `BranchCode`.
- **Domain Events**: `TenantCreated`, `TenantSuspended`, `HotelProfileUpdated`, `BranchActivated`, `BranchDeactivated`.

### 3.3 `menu-service` (Catalog & Branch Pricing)
- **Aggregates & Roots**: `MenuCategory` (root); `MenuItem` (root) -> `MenuVariant`, `MenuItemImage`, `MenuItemBranchConfiguration`; `MenuOptionGroup` (root) -> `MenuOption`.
- **Value Objects**: `Money`, `DietaryClassification`, `NormalizedName`.
- **Domain Events**: `MenuCatalogUpdated` (triggers O(1) cache version bump), `MenuItemAvailabilityChanged`.

### 3.4 `order-service` (Cart, Pricing, Orders, Waiter & KDS)
- **Aggregates & Roots**: `CustomerCart` (root) -> `CustomerCartItem`; `RestaurantOrder` (root) -> `RestaurantOrderItem`, `RestaurantOrderItemOption`, `RestaurantOrderStatusHistory`, `RestaurantOrderAssignment`; `OrderIdempotencyRecord` (root).
- **Value Objects**: `OrderNumber`, `OrderStatus` (state machine), `PricingBreakdown`, `TableIdentifier`.
- **Domain Events**: `OrderPlaced`, `OrderAccepted`, `OrderPreparing`, `OrderReady`, `OrderServed`, `OrderCancelled`, `WaiterAssigned`.
- **Integration Contracts**: Calls `menu-service` (cached read) during cart/order placement to snapshot authoritative prices; never joins `menu_*` tables directly.

### 3.5 `billing-service` (Bills, Invoices & Promotions)
- **Aggregates & Roots**: `RestaurantBill` (root) -> `BillOrderMapping`, `RestaurantBillItem`, `RestaurantBillItemOption`, `RestaurantBillStatusHistory`; `RestaurantInvoice` (root); `Promotion` (root) -> `PromotionRedemption`.
- **Value Objects**: `BillNumber`, `InvoiceNumber`, `DiscountRule`, `FrozenTaxSnapshot`.
- **Domain Events**: `BillGenerated`, `BillVoided`, `PromotionRedeemed`, `InvoiceIssued`, `InvoiceCancelled`, `BillFullyPaid`.
- **Integration Contracts**: Reads immutable order snapshots from `order-service`; uploads generated PDFs to `media-service`; consumes `PaymentSettled` & `RefundSucceeded` events from `payment-service` to update bill balances idempotently.

### 3.6 `payment-service` (Payments, Webhooks, Refunds & Reconciliation)
- **Aggregates & Roots**: `RestaurantPayment` (root) -> `PaymentAttempt`, `PaymentAuditRecord`; `RestaurantRefund` (root); `PaymentWebhookEvent` (root); `PaymentReconciliationLog` (root).
- **Value Objects**: `PaymentReference`, `IdempotencyKey`, `RequestPayloadHash`, `PaymentStateMachine`.
- **Domain Events**: `PaymentInitiated`, `PaymentSettled`, `PaymentFailed`, `PaymentReversed`, `RefundRequested`, `RefundApproved`, `RefundSucceeded`, `RefundFailed`.
- **Adapters**: `RazorpayPaymentGatewayProvider`, `ScheduledReconciliationJob` (ShedLock).

### 3.7 `media-service` (Object Storage & Documents)
- **Aggregates & Roots**: `FinancialDocumentRecord` (root).
- **Value Objects**: `StorageObjectKey` (`{category}/{tenantId}/{entityId}/{uuid}.{ext}`), `Sha256Checksum`, `SignedUrlResult` (max 15m TTL).
- **Adapters**: `S3BinaryObjectStorage` (SSE-AES256), `LocalBinaryObjectStorage`, `StorageMigrationService`.

### 3.8 `realtime-service` (WebSockets & Notifications)
- **Aggregates & Roots**: None (stateless real-time delivery + connection registry; optional future `NotificationLog`).
- **Integration Contracts**: Consumes `Order*`, `Payment*`, and `Refund*` events from RabbitMQ; validates `STOMP CONNECT` via JWKS and `STOMP SUBSCRIBE` via JWT claims + short-lived guest-order ownership token/cache (breaking the current `realtime -> order` repository cycle!).

### 3.9 `reporting-service` (CQRS Financial & Operational Analytics)
- **Aggregates & Roots**: Denormalized read projections (`daily_revenue_summary`, `branch_sales_projection`, `payment_method_breakdown`, `item_sales_projection`).
- **Integration Contracts**: Strictly read-only consumer of `OrderPlaced`, `BillGenerated`, `PaymentSettled`, `PaymentReversed`, and `RefundSucceeded` events. Zero synchronous queries to transactional service DBs.
