# DineFlow Production Infrastructure, Environment Management & Security Architecture

**Document Version**: 1.0 (Sprint 6 — Prompt 02)  
**Scope**: Multi-tenant DineFlow SaaS Backend (Java 25 / Spring Boot 4.1.3), React 19 SPA Frontend, API Gateway, PostgreSQL 16, Redis/Valkey 7, S3-Compatible Object Storage, Edge Reverse Proxy (Nginx).

---

## 1. Environment Separation Matrix

DineFlow enforces strict separation across four environments. Secrets are **never** committed to Git (`.env`, `.env.*`, `*.pem`, `*.key`, `*.dump`, and `backups/` are git-ignored; only zero-secret `.example` templates in `infrastructure/env/` are tracked).

| Dimension | Local Development | Automated Testing (CI) | Staging (Pre-Production) | Production |
|---|---|---|---|---|
| **Spring Profile** | `local,dev` | `test` | `staging` | `prod` |
| **Env Template** | `infrastructure/env/.env.local.example` | `infrastructure/env/.env.test.example` | `infrastructure/env/.env.staging.example` | `infrastructure/env/.env.prod.example` |
| **Database** | H2 file (`local`) or local Docker PG 16 (`dev`) | Ephemeral H2 PG-mode / Testcontainers | Isolated Managed/Container PG 16 (`sslmode=require`) | Managed Cloud PG 16 Multi-AZ (`sslmode=verify-full`) |
| **Schema / Flyway** | `ddl-auto: update` (`local`) / Flyway (`dev`) | `ddl-auto: create-drop` | Flyway `enabled: true`, `baseline-on-migrate: false`, `ddl-auto: validate` | Flyway `enabled: true`, `baseline-on-migrate: false`, `ddl-auto: validate` |
| **Redis / Valkey** | Optional local Docker or `memory` fallback | `memory` (deterministic) | Dedicated Staging Redis (`TLS`, `RATE_LIMIT_STORE=redis`) | Managed TLS Redis/Valkey Cluster (`RATE_LIMIT_STORE=redis`, `REALTIME_FANOUT=redis`) |
| **Object Storage** | Local filesystem / local MinIO | Temp test dir | Private S3/R2 Staging Bucket | Private S3/GCS Production Bucket (IAM Role, SSE-KMS) |
| **Payment Provider** | `MockPaymentGatewayProvider` | `MockPaymentGatewayProvider` | Razorpay **Test/Sandbox** (`rzp_test_*`) | Razorpay **Live** (`rzp_live_*`, validated at startup) |
| **Cookies** | `Secure=false` (HTTP localhost) | `Secure=true`, `SameSite=Strict` | `__Host-DineFlow-RT`, `HttpOnly`, `Secure=true`, `SameSite=Strict` | `__Host-DineFlow-RT`, `HttpOnly`, `Secure=true`, `SameSite=Strict` |
| **CORS Origins** | `http://localhost:5173,http://localhost:3000` | `http://localhost:5173` | `https://staging.dineflow.example.com` | `https://app.dineflow.example.com` (wildcard `*` fails fast) |
| **Logging** | `DEBUG` (`com.dineflow`), console | `INFO`, console | `INFO`, ISO-8601 + `corr` & `tenant` MDC | `INFO`, ISO-8601 + `corr` & `tenant` MDC, SQL `WARN` |
| **Startup Guard** | Relaxed for local dev | Unit-tested in `ProductionConfigurationTests` | Validated | `ProductionConfigurationValidator` fails fast on default secrets, `*` CORS, mock provider, or insecure cookies |

---

## 2. Containerization Architecture

### 2.1 Hardened Images

| Service | Dockerfile | Build Stage | Runtime Image | Non-Root User | Health Check | Graceful Shutdown |
|---|---|---|---|---|---|---|
| **Backend** | `backend/Dockerfile` | `eclipse-temurin:25-jdk-alpine` | `eclipse-temurin:25-jre-alpine` | `dineflow` | `GET /actuator/health/liveness` (30s, start 45s) | `STOPSIGNAL SIGTERM` + Spring `server.shutdown: graceful` (30s phase timeout) |
| **Frontend** | `frontend/Dockerfile` | `node:22-alpine` (`npm ci`) | `nginxinc/nginx-unprivileged:1.27-alpine` | UID `101` (port `8080`) | `GET /healthz` (30s) | `STOPSIGNAL SIGQUIT` |
| **API Gateway** | `services/dineflow-gateway/Dockerfile` | `eclipse-temurin:25-jdk-alpine` | `eclipse-temurin:25-jre-alpine` | `dineflow` | `GET /actuator/health` (30s) | `STOPSIGNAL SIGTERM` |

### 2.2 What Should NOT Be Self-Containerized in Production
In staging/local compose (`docker-compose.yml`, `infrastructure/docker/docker-compose.staging.yml`), PostgreSQL, Redis, and MinIO are containerized for reproducibility. In **production**, do **not** run stateful databases or caches as single-node Docker containers:
- **PostgreSQL 16**: Use a managed database (AWS RDS PostgreSQL, GCP Cloud SQL, or Azure Flexible Server) with Multi-AZ failover, automated snapshots, and WAL archiving (PITR).
- **Redis / Valkey 7**: Use a managed cluster (ElastiCache / Memorystore) with TLS in transit and AUTH enabled.
- **Object Storage**: Use native S3 / GCS / Cloudflare R2 with private-by-default buckets, server-side encryption, and IAM role credentials.

---

## 3. PostgreSQL Infrastructure & Capacity Analysis

### 3.1 Connection Pooling & Concurrency Math
- **HikariCP Production Defaults** (`backend/src/main/resources/application-prod.yml`):
  - `maximum-pool-size: 25` (`DB_POOL_MAX`)
  - `minimum-idle: 5` (`DB_POOL_MIN`)
  - `connection-timeout: 15000` (15s — fails fast under saturation instead of hanging Tomcat worker threads)
  - `idle-timeout: 300000` (5m)
  - `max-lifetime: 1200000` (20m — safely below cloud NAT/LB 30m idle cutoffs)
  - `leak-detection-threshold: 30000` (30s — logs stack traces for unclosed connections)
- **Replica Scaling Formula**:
  $$\text{Required PG } \texttt{max\_connections} \ge (N_{\text{replicas}} \times \texttt{DB\_POOL\_MAX}) + 20_{\text{admin/migrations/monitoring}}$$
  - Example: 3 backend replicas × 25 connections = 75 app connections + 20 reserved = **≥ 95** (`max_connections=150` gives ~35% headroom). If scaling beyond 5 replicas, introduce **PgBouncer** in transaction-pooling mode or right-size `DB_POOL_MAX` after load testing.

### 3.2 Timeouts & Protection Against Runaway Queries
- **Spring Transaction Timeout**: `spring.transaction.default-timeout: 30` (30 seconds).
- **JPA Query Timeout**: `jakarta.persistence.query.timeout: 15000` (15 seconds).
- **PostgreSQL Server-Side Guards** (configured in `docker-compose.staging.yml` and recommended as RDS Parameter Group settings):
  - `statement_timeout = 30000` (30s hard cap on any SQL statement).
  - `idle_in_transaction_session_timeout = 60000` (60s cap prevents leaked transactions holding row locks).
  - `log_min_duration_statement = 500` (logs slow queries ≥ 500ms for index tuning).
- **Open-In-View Disabled**: `spring.jpa.open-in-view: false` across all profiles so DB connections are never held during JSON serialization or HTTP streaming.

### 3.3 Migration Execution Policy
- Flyway migrations (`V1`–`V21` in `backend/src/main/resources/db/migration/`) are strictly **append-only**. Never modify an already-applied migration.
- Production enforces `flyway.baseline-on-migrate: false` and `hibernate.ddl-auto: validate`.
- Multi-replica startup is serialized by PostgreSQL's Flyway advisory lock (`flyway_schema_history`).

### 3.4 Monitoring Metrics
- HikariCP pool saturation (`hikaricp_connections_active`, `hikaricp_connections_pending`, `hikaricp_connections_timeout_total`) exposed to internal Prometheus via `/actuator/prometheus` and alerted via `deploy/monitoring/prometheus-alerts.yml`.

---

## 4. Network, TLS & Security Boundaries

Configured in `deploy/nginx/dineflow.conf` and `infrastructure/docker/docker-compose.staging.yml`:

1. **Network Segmentation**:
   - `dineflow-edge`: Publicly reachable ports `80` (redirect-only) and `443` (TLS edge proxy).
   - `dineflow-internal` (`internal: true`): Hosts `backend:8080`, `frontend:8080`, `postgres:5432`, `redis:6379`. Zero direct internet exposure.
2. **TLS Termination & HSTS**:
   - TLS 1.2 & TLS 1.3 only, AEAD ciphers (`AES-GCM`, `CHACHA20-POLY1305`), `ssl_session_tickets off`, `server_tokens off`.
   - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`.
3. **Trusted Proxy Boundary**:
   - Edge proxy sets `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host`.
   - Spring Boot uses `server.forward-headers-strategy: native` and only accepts traffic from the private network boundary so clients cannot spoof `X-Forwarded-For` to bypass rate limiting.
4. **Administrative & Actuator Restrictions**:
   - `/actuator/prometheus`, `/actuator/metrics`, `/actuator/info`, `/actuator/health/liveness`, `/actuator/health/readiness` are restricted at Nginx to private RFC 1918 CIDRs (`127.0.0.1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`) and additionally protected by Spring Security (`401` for unauthenticated callers on `/actuator/prometheus`).
   - All other `/actuator/*` paths (`env`, `beans`, `heapdump`, `threaddump`) return unconditional `403` at the edge.
5. **WebSocket Security**:
   - `/ws` upgrades via HTTP/1.1 with `proxy_buffering off` and `3600s` idle timeout; STOMP connection & topic subscriptions are authenticated and tenant/branch-scoped in `WebSocketAuthChannelInterceptor`.

---

## 5. Production Infrastructure Security Checklist

- [ ] Secrets injected exclusively from Cloud Secrets Manager / Vault (no `.env.prod` on developer laptops or in Git).
- [ ] `JWT_SECRET` and `QR_SIGNING_SALT` are cryptographically random ≥ 256-bit values, distinct between staging and production.
- [ ] `CORS_ALLOWED_ORIGINS` contains exact HTTPS production origin(s) — zero wildcards (`*`).
- [ ] `COOKIE_SECURE=true` and `SameSite=Strict` verified for `__Host-DineFlow-RT`.
- [ ] Razorpay live keys (`rzp_live_*`) and webhook secret configured in production; staging uses `rzp_test_*` only.
- [ ] S3/GCS bucket has **Block Public Access** enabled, server-side encryption (SSE-KMS/SSE-S3) enabled, and least-privilege IAM policy.
- [ ] PostgreSQL enforces TLS (`sslmode=verify-full`) and is placed in private database subnets with security group ingress restricted to backend instances.
- [ ] Redis/Valkey enforces TLS + AUTH password and is unreachable from public subnets.
- [ ] `/actuator/prometheus` and `/actuator/metrics` return `403` from public internet and `401` without credentials.
- [ ] Containers run as non-root (`dineflow` / UID `101`) with explicit CPU/memory limits.
