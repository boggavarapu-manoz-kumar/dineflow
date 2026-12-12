# DineFlow Redis / Valkey Distributed Infrastructure & State Management Architecture

**Document Version**: 1.0 (Sprint 6 — Prompt 03)  
**Scope**: Multi-replica DineFlow SaaS Backend (Java 25 / Spring Boot 4.1.3 / Lettuce Redis Client / Valkey 7+ or Redis 7+)

---

## 1. Use Case Inventory (Adopted vs. Explicitly Rejected)

PostgreSQL remains the **sole authoritative system of record** for all persistent business and financial state. Redis/Valkey is introduced **strictly** where multi-replica coordination or high-read ephemeral caching is genuinely required.

| Use Case | Decision | Rationale | Implementation |
|---|---|---|---|
| **Distributed Rate Limiting** | **ADOPTED** | In-memory buckets break across multiple replicas (an attacker hitting 3 pods gets 3× allowance). Atomic Lua `INCR + PEXPIRE` ensures consistent global limits. | `RedisRateLimiterService`, `RateLimitingFilter`, `RateLimiterService` |
| **Authentication Abuse Protection** | **ADOPTED** | Brute-force login, refresh-token stuffing, and password-reset flooding must be throttled globally across pods with conservative `LOCAL_FALLBACK` (or `FAIL_CLOSED`) on Redis outage. | `RateLimitCategory.AUTH_LOGIN` |
| **Public Menu Catalog Cache** | **ADOPTED** | Customer QR menu loads are the highest-volume read path (many diners scanning tables concurrently). Tenant/branch catalog projections tolerate brief staleness and use O(1) version-key invalidation. | `MenuProjectionCacheService` |
| **WebSocket Multi-Replica Fan-Out** | **ADOPTED** | When Replica A accepts a kitchen/payment update and a waiter/customer is connected to Replica B, Redis Pub/Sub fans out the already-committed transactional outbox event to all replicas. | `RealtimeEventDistributor`, `RedisRealtimeSubscriber` |
| **Guest Session Storage** | **REJECTED (Keep in PostgreSQL)** | Guest sessions are tied to orders, bills, table context, audit trails, and foreign-key ownership checks. Moving them to volatile Redis would break referential integrity on eviction/restart. | PostgreSQL `customer_sessions` table |
| **Idempotency Coordination** | **REJECTED (Keep in PostgreSQL)** | Order submission and payment initiation idempotency keys require **ACID durability** in the exact same transaction as order/payment row insertion. Redis eviction could permit duplicate charges/orders. | PostgreSQL unique constraints (`idempotency_key`) |
| **Scheduled Job Locking** | **REJECTED (Keep in PostgreSQL)** | Payment reconciliation and outbox relay already use **ShedLock JDBC** (`shedlock` table) on PostgreSQL, avoiding split-brain lock loss during Redis failover or eviction. | PostgreSQL `shedlock` table |
| **Financial Balances / Payment Confirmations / RBAC Decisions** | **STRICTLY REJECTED** | Never cache bills, payable totals, payment status, refund caps, or staff permissions in Redis; stale reads risk financial loss or revoked-staff authorization bypass. | Always authoritative PostgreSQL queries |

---

## 2. Redis Key Design & Expiration Specification

All Redis keys follow a strict versioned namespace (`dineflow:<domain>:v1:...`). **Zero PII** (no raw IP addresses, emails, phone numbers, JWTs, or refresh tokens) is stored in any key or value.

| Domain | Key Pattern | Data Type | TTL | Cardinality Bound |
|---|---|---|---|---|
| **Rate Limit Bucket** | `dineflow:rl:v1:<category>:<sha256_16(tenant\|branch\|actor)>` | Integer counter | `60s` (`PEXPIRE` set atomically inside Lua) | Bounded by active callers within 60s window |
| **Menu Cache Version** | `dineflow:cache:v1:menu:ver:<tenantId>` | Integer counter | `30d` sliding TTL on increment | `O(active_tenants)` |
| **Menu Catalog Projection** | `dineflow:cache:v1:menu:data:<tenantId>:<branchId>:v<ver>` | JSON (`CachedMenuProjection`) | `120s` (configurable via `dineflow.cache.menu-ttl-seconds`) | `O(active_branches)` |
| **Realtime Fan-Out Channel** | `dineflow:realtime:events` | Pub/Sub channel (non-persisted) | Ephemeral (in-flight only) | 1 channel |

### Trusted Proxy & Anti-Spoofing Key Rule
`RateLimitingFilter.resolveClientIp()` inspects `X-Forwarded-For` **only** when `request.getRemoteAddr()` matches `dineflow.rate-limit.trusted-proxies` (RFC 1918 private reverse-proxy CIDRs). It walks `X-Forwarded-For` from **right to left**, skipping trusted proxy hops so an external attacker cannot spoof the leftmost IP to bypass rate limits.

---

## 3. Distributed Rate-Limiting Policy & Threat-Model Failure Matrix

Implemented via an atomic Lua script (`INCR` + `PEXPIRE` + `PTTL` self-heal if TTL is missing) in `RedisRateLimiterService.java`.

| Category | Endpoint Pattern | Default Limit (/min) | Failure Policy on Redis Outage | Threat-Model Rationale |
|---|---|---|---|---|
| `AUTH_LOGIN` | `/api/v1/auth/login`, `/refresh`, `/password*` | `15` (legacy controller: `10` login / `30` refresh) | **`LOCAL_FALLBACK`** (½ limit) or **`FAIL_CLOSED`** (`strictFailClosedOnSensitive=true`) | Prevents brute-force credential stuffing even if Redis fails |
| `GUEST_SESSION` | `/api/v1/customer-sessions*` | `40` | **`LOCAL_FALLBACK`** / `FAIL_CLOSED` | Prevents session-creation table flooding |
| `QR_VALIDATION` | `/api/v1/public/qr*`, `/api/v1/tables/entry*` | `60` | **`LOCAL_FALLBACK`** / `FAIL_CLOSED` | Prevents table token enumeration |
| `ORDER_SUBMISSION` | `POST /api/v1/customer/orders`, `POST /api/v1/orders` | `30` | **`LOCAL_FALLBACK`** / `FAIL_CLOSED` | Prevents kitchen spam / order flooding while leaving `GET` tracking unthrottled |
| `PAYMENT_INITIATE` | `/api/v1/payments/initiate*` | `20` | **`LOCAL_FALLBACK`** / `FAIL_CLOSED` | Prevents Razorpay API quota exhaustion & payment-attempt spam |
| `COUPON_REDEEM` | `*/promotions/bills/*`, `*/promotions/validate*` | `25` | **`LOCAL_FALLBACK`** / `FAIL_CLOSED` | Prevents promo-code guessing |
| `REFUND_REQUEST` | `/api/v1/payments/refunds*`, `/api/v1/refunds*` | `15` | **`LOCAL_FALLBACK`** / `FAIL_CLOSED` | Protects sensitive financial reversal endpoints |
| `ADMIN_SENSITIVE` | `POST/PUT/PATCH/DELETE /api/v1/platform/**`, `/api/v1/staff/**` | `30` | **`LOCAL_FALLBACK`** / `FAIL_CLOSED` | Protects privileged administrative mutations |
| `PUBLIC_MENU` | `/api/v1/customer/menu*` | `120` | **`FAIL_OPEN`** | Read-only catalog; availability prioritized during brief Redis failover |
| `MEDIA_DOCUMENT` | `/api/v1/public/images/*`, `*/invoices/*/pdf` | `120` | **`FAIL_OPEN`** | Static/authorized document reads |
| `WEBHOOK` | `/api/v1/payments/webhook/*` | `300` | **`FAIL_OPEN`** | Never drop legitimate Razorpay webhook retries during Redis blip |

> [!NOTE]
> **Production Guard**: `ProductionConfigurationValidator.validateRateLimit()` fails application startup if `dineflow.rate-limit.store != redis` or `enabled != true` under the `prod` profile.

---

## 4. Cache Policy (`MenuProjectionCacheService`)

| Attribute | Specification |
|---|---|
| **Data Owner** | `MenuService` / `MenuCategoryService` / `MenuItemService` (PostgreSQL `menu_categories`, `menu_items`, `branch_menu_overrides`) |
| **Cache Key** | `dineflow:cache:v1:menu:data:<tenantId>:<branchId>:v<version>` |
| **TTL** | `120s` (`dineflow.cache.menu-ttl-seconds`, minimum enforced `10s`) |
| **Invalidation Strategy** | **O(1) Version-Key Bump**: Any menu category, item, variant, add-on, or branch price/availability mutation calls `evictTenantMenu(tenantId)` → `INCR dineflow:cache:v1:menu:ver:<tenantId>` + `EXPIRE 30d`. Zero `KEYS`/`SCAN` calls. |
| **Stampede Protection** | Per-key single-flight lock (`stampedeLocks`) serializes concurrent misses on the same `(tenant, branch, version)` inside each replica. |
| **Staleness Tolerance** | Effectively `0s` for normal writes (immediate version bump); maximum `120s` bounded staleness if a Redis invalidation call fails during an outage. |
| **Serialization Failure** | On `JsonProcessingException`, increments `dineflow.cache.requests{outcome="serialization_error"}`, deletes the corrupted key, and loads fresh data from PostgreSQL. |
| **Redis Outage Behavior** | Logs warning, increments `dineflow.cache.requests{outcome="error"}`, and transparently falls through to PostgreSQL. |

---

## 5. Resilience, Security & Operational Monitoring

### 5.1 Resilience Controls
- **Client Timeout**: `spring.data.redis.timeout: 2s` in `application-staging.yml` and `application-prod.yml` so Redis stalls never exhaust Tomcat worker threads.
- **Bounded Emergency Fallback**: `InMemoryRateLimiterService` caps its map at `min(10_000, maxInMemoryBuckets)` to prevent JVM OOM during a prolonged Redis outage under key-flood attacks.
- **Outbox Safety for Realtime**: `RealtimeEventDistributor` throws on Redis Pub/Sub failure so `OutboxRelayService` retains the outbox row in PostgreSQL and retries with exponential backoff once Redis reconnects.
- **Memory Eviction Policy**: Staging/production Redis configured with `--maxmemory-policy allkeys-lru` so rate-limit & cache keys never cause OOM errors.

### 5.2 Security Controls
- **Transport Encryption**: `REDIS_SSL_ENABLED=true` in staging and production.
- **Authentication & ACLs**: Inject `REDIS_PASSWORD` from Cloud Secrets Manager; restrict the DineFlow application Redis user via ACL to `~dineflow:*` key patterns and required commands (`+eval`, `+evalsha`, `+get`, `+set`, `+incr`, `+expire`, `+del`, `+publish`, `+subscribe`, `-flushall`, `-flushdb`, `-config`).
- **Network Isolation**: Redis resides strictly on `dineflow-internal` (private VPC subnet, zero public IP).

### 5.3 Operational Monitoring (Micrometer / Prometheus)
Exposed internally via `/actuator/prometheus`:
- `dineflow_ratelimit_requests_total{category, outcome, store}` — track `allowed`, `rejected`, `fail_open`, `fail_closed`, `fallback_allowed`, `fallback_rejected`.
- `dineflow_ratelimit_redis_failures_total{category}` — alert if `rate > 0` for 1m.
- `dineflow_ratelimit_redis_latency_seconds{category}` — alert if p95 > `50ms`.
- `dineflow_cache_requests_total{cache="public_menu", outcome}` — monitor hit ratio (`hit / (hit + miss)`) and `error` / `serialization_error` spikes.
- `dineflow_cache_invalidations_total{cache="public_menu"}` — monitor menu mutation invalidation rate.
