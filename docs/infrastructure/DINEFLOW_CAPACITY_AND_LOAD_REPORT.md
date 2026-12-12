# DineFlow Performance Engineering, Load Testing & Capacity Report

**Document Version**: 1.0 (Sprint 6 — Prompt 12)  
**Test Scripts**: `load-tests/k6-dineflow-staging.js`, `load-tests/k6-rate-limit-and-failure.js`, `load-tests/lib/config.js`, `load-tests/local-baseline-benchmark.mjs`.

> [!IMPORTANT]
> **Capacity Honesty & Scope Disclosure**:
> - **Executed Locally**: A controlled 10-concurrency HTTP baseline benchmark (`load-tests/local-baseline-benchmark.mjs`) was executed against a single local JVM instance (`local,dev` profile, H2 file DB, in-memory rate limit, localhost) to establish a traceable local baseline.
> - **Pending Isolated Staging Execution**: `k6`, Docker, managed PostgreSQL 16, and Redis/Valkey 7 are not installed on this developer workstation. Therefore, **no staging or production peak/stress/soak capacity is claimed here**. Final production capacity sign-off requires running the k6 suite below against an isolated staging cluster with realistic PostgreSQL + Redis infrastructure.

---

## 1. Local Controlled Baseline Measurements (Actual Execution)

- **Environment**: Windows 11 workstation, Java `25.0.1`, Spring Boot `4.1.3`, 1 JVM instance (`local,dev`), H2 file database, localhost loopback, seeded demo dataset (`LocalDemoDataSeeder`), `CONCURRENCY=10`, `4.0s` per endpoint (`12,441` total requests).
- **Command**: `ALLOW_LOAD_TEST=true CONCURRENCY=10 DURATION_MS=4000 STAFF_EMAIL=admin@grandpalace.com STAFF_PASSWORD=*** node load-tests/local-baseline-benchmark.mjs`

| Endpoint | Concurrency | Total Reqs | Measured RPS | Error Rate | p50 (ms) | p90 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `GET /api/v1/health` (Public) | 10 | 2,518 | 625.6 | `0.00%` | 14.1 | 23.0 | 29.7 | 58.4 |
| `GET /api/v1/kitchen/queue` (Staff) | 10 | 2,236 | 558.2 | `0.00%` | 14.5 | 25.6 | 32.7 | 69.0 |
| `GET /api/v1/waiter/dispatch-queue` (Staff) | 10 | 2,113 | 527.6 | `0.00%` | 16.1 | 30.6 | 37.0 | 54.4 |
| `GET /api/v1/staff/bills` (Staff) | 10 | 3,031 | 757.0 | `0.00%` | 11.7 | 16.1 | 19.2 | 33.0 |
| `GET /api/v1/reports/financial?period=DAILY` | 10 | 2,543 | 634.5 | `0.00%` | 13.9 | 21.1 | 26.7 | 47.9 |

*Local baseline confirms clean JWT filter overhead, low serialization cost, and zero 5xx errors under 10 concurrent workers. Local H2 numbers do **not** predict multi-tenant PostgreSQL lock contention or network TLS latency.*

---

## 2. Repeatable k6 Staging Suite & Load Profiles

All 8 profiles are configured in `load-tests/lib/config.js` with mandatory safety guards (`ALLOW_LOAD_TEST=true` + production hostname block):

| Profile (`-e PROFILE=...`) | VUs / Shape | Duration | Primary Validation Goal |
|---|---|---|---|
| `smoke` | 2 VUs | 30s | Sanity check all customer, staff, financial, and WS journeys |
| `baseline` | 5 VUs | 1m 15s | Clean p50/p90/p95/p99 reference latency |
| `normal` | 25 VUs | 7m | Expected lunch/dinner multi-tenant traffic |
| `peak` | Ramp 50 → 100 VUs | 10m | Peak Friday dinner rush + KDS/Waiter live updates |
| `stress` | Ramp 50 → 120 → 200 VUs | 6m | Identify first saturation point (HikariCP, Tomcat, CPU, or Redis) |
| `spike` / `burst` | 10 → 150 → 10 VUs | 1m 50s | Sudden QR scan burst & rate-limit 429 enforcement |
| `soak` / `sustained` | 60 VUs | 34m | Detect HikariCP leaks, JVM heap creep, GC pauses, Redis memory growth |
| `recovery` | 40 VUs | 10m | Steady traffic during chaos/failure injection drills |

---

## 3. Architectural Bottleneck Analysis & Proactive Mitigations

| Potential Bottleneck | Current Mitigation in Codebase | Staging Validation Check |
|---|---|---|
| **DB Connection Pool Exhaustion** | HikariCP `max=25`, `connection-timeout=15s`, `open-in-view=false`; external Razorpay HTTP calls run strictly outside DB TX (Prompt 05). | Watch `hikaricp_connections_pending` > 0 under `peak`/`stress`. |
| **Menu Read Amplification** | `MenuProjectionCacheService` (Redis `120s` TTL + O(1) version invalidation + single-flight stampede lock). | Confirm `dineflow_cache_requests_total{outcome="hit"}` > 85%. |
| **Webhook / Report Full-Table Scans** | `PaymentProcessingService.getWebhookMetrics` currently filters `webhookEventRepository.findAll()` in memory; **recommended optimization** if webhook volume exceeds 50k rows: add indexed `tenant_id` column + SQL `GROUP BY` query. | Measure `EXPLAIN ANALYZE` on `pg_stat_statements` top-10 queries. |
| **Tomcat Thread Saturation** | `server.tomcat.threads.max=200`, `accept-count=100`, `connection-timeout=10s`. | Monitor active threads and p99 latency under `stress` (200 VUs). |
| **KDS Frontend Rendering** | Isolated `ElapsedTimerBadge` + `React.memo` `KitchenTicketCard` eliminates 5-second full-page timer re-renders. | Verify 60fps on tablet viewport with 40+ active tickets. |

---

## 4. Failure Recovery Verification Matrix

| Failure Scenario | Automated Test Coverage | Staging Chaos Drill |
|---|---|---|
| **Redis Outage** | `DistributedRateLimitingAndCacheTests` (`LOCAL_FALLBACK` on sensitive, `FAIL_OPEN` on menu/webhook, automatic recovery) | Stop staging Redis 60s during `recovery` profile |
| **Payment Provider Timeout** | `PaymentTransactionBoundaryAndReliabilityTests` (`PENDING_CONFIRMATION` → ShedLock reconciliation recovery) | Inject 12s delay on staging Razorpay mock |
| **Duplicate Order / Payment / Webhook** | `PaymentTransactionBoundaryAndReliabilityTests` (concurrent idempotency + duplicate webhook + double refund) | Run `k6-rate-limit-and-failure.js` |
| **Storage Outage** | `CloudObjectStorageSecurityTests` (`504 STORAGE_TIMEOUT` / `503 CLOUD_STORAGE_ERROR`, migration retries) | Revoke staging S3 endpoint temporarily |
| **WebSocket Disconnect / Pod Restart** | `RealtimeOutboxAndWebSocketTests` + `useRealtimeTopic.ts` (outbox retry + jittered reconnect + REST refetch) | Rolling restart 1 of 2 staging pods |

---

## 5. Recommended Initial Production Infrastructure & Cost Envelope (Pre-Staging Estimate)

*(Provisional sizing for initial commercial launch of ~10–50 active restaurants; finalize after staging `peak`/`soak` runs.)*
- **Compute**: 2× backend replicas (`2 vCPU / 1.5 GB RAM` each) + 2× frontend static containers (`0.25 vCPU / 256 MB` each) behind managed TLS Load Balancer / Nginx.
- **Database**: Managed PostgreSQL 16 Multi-AZ (`2 vCPU / 4–8 GB RAM`, `max_connections=150`, automated daily snapshots + 14-day PITR).
- **Cache/Rate-Limit**: Managed Redis/Valkey 7 (`1 GB` RAM, TLS + AUTH, `allkeys-lru`).
- **Storage & CDN**: Private S3 / Cloudflare R2 bucket + CDN edge caching for `/api/v1/public/images/*`.
