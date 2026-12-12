# DineFlow Deployment & Rollback Runbook

**Document Version**: 1.0 (Sprint 6 — Prompt 02)  
**CI Pipeline Reference**: `.github/workflows/ci.yml`

---

## 1. Release Architecture & Downtime Honesty

> [!IMPORTANT]
> **Availability & Downtime Disclosure**: Do **not** claim guaranteed zero-downtime deployments until multi-replica rolling orchestration (Kubernetes / ECS with load-balancer drain) and expand-and-contract schema discipline are actively verified in staging.
> - On a **single-host Docker Compose** deployment, recreating `dineflow-backend` causes a brief **15–45 second API interruption** while the new container starts and passes `/actuator/health/readiness`. Schedule releases during off-peak restaurant hours (e.g., 03:00–05:00 local time) or deploy behind a multi-replica load balancer.
> - On a **multi-replica orchestrator** (ECS / Kubernetes with `maxUnavailable: 0, maxSurge: 1` + `preStop` drain + `server.shutdown: graceful`), rolling updates avoid dropped requests provided all Flyway migrations are **backward-compatible (expand-and-contract)**.

---

## 2. Standard Release Pipeline (Build → Test → Staging → Production)

### Stage 1 — Build & Automated Verification (CI)
Triggered on pull request and merge to `main` (`.github/workflows/ci.yml`):
1. `platform/dineflow-parent` & `contracts/dineflow-contracts` build, unit tests, and JSON schema validation.
2. `services/dineflow-gateway` test suite.
3. `backend` full Maven test suite (`./backend/mvnw -B -f backend/pom.xml test`) — includes `ProductionConfigurationTests`, security/tenant isolation tests, payment/refund integrity tests, and health endpoint tests.
4. `frontend` verification (`npm ci`, `npx tsc --noEmit`, `npx vitest run`, `npm run build`).

### Stage 2 — Immutable Artifact Packaging
1. Tag release with Git SHA and semantic version (`vX.Y.Z-<short-sha>`).
2. Build container images from verified commit:
   - `dineflow-backend:<tag>` (`backend/Dockerfile`)
   - `dineflow-frontend:<tag>` (`frontend/Dockerfile` with environment `VITE_API_BASE_URL`)
   - `dineflow-gateway:<tag>` (`services/dineflow-gateway/Dockerfile`, if gateway routing is enabled)
3. Push signed/tagged images to private container registry (ECR / GAR / GHCR). Never deploy `:latest` to staging or production.

### Stage 3 — Staging Deployment & Automated Gate
1. Take pre-deploy staging DB snapshot (`scripts/db-backup.sh`).
2. Deploy immutable `<tag>` to staging using staging secrets (`SPRING_PROFILES_ACTIVE=staging`).
3. Verify health & smoke gates:
   - `GET /actuator/health/liveness` → `200 {"status":"UP"}`
   - `GET /actuator/health/readiness` → `200 {"status":"UP"}` (includes `db` check)
   - `GET /api/v1/health` → `200`
   - Public request to `GET /actuator/prometheus` → `403` at Nginx edge (or `401` internally)
   - Frontend loads `/` with `200` and zero console errors.
   - Smoke-test staff login, QR customer session, order placement, KDS live view, and Razorpay sandbox payment initiation.

### Stage 4 — Controlled Production Release
1. **Pre-Flight Approval**: Confirm staging gate passed, change ticket approved, and on-call SRE notified.
2. **Pre-Release Production Backup**: Execute `scripts/db-backup.sh` (or trigger Managed DB manual snapshot) and verify completion before touching containers.
3. **Database Migration Compatibility Check**: Confirm any new Flyway migration (`V22+`) is strictly additive (no destructive `DROP COLUMN` / `RENAME COLUMN` in the same release as code changes).
4. **Deploy Release Tag**: Update production image tag from `<previous-tag>` to `<new-tag>` via orchestrator / deployment controller.
5. **Post-Deploy Verification (15-minute observation window)**:
   - Confirm all replicas pass `/actuator/health/readiness`.
   - Confirm `ProductionConfigurationValidator` logged startup success (zero startup errors).
   - Monitor Prometheus/Grafana (`deploy/monitoring/grafana-dineflow-overview.json`): 5xx rate, p95 latency, HikariCP pool usage, Redis rate-limit errors, Razorpay webhook processing, ShedLock reconciliation executions.

---

## 3. Rollback Procedure

Trigger rollback immediately if:
- Readiness probe fails after startup grace period (`45s`).
- Elevated HTTP 5xx rate (> 1% over 3 minutes) or authentication/session regression.
- Payment initiation, webhook signature verification, or order creation failures.

### Case A — Application-Only Rollback (No New Migration or Additive-Only Migration)
Because DineFlow follows expand-and-contract Flyway migrations, rolling back the application image is safe without touching the database:
1. Pin deployment image tag back to `<previous-tag>` for `dineflow-backend` and `dineflow-frontend`.
2. Restart / roll out `<previous-tag>`.
3. Verify `/actuator/health/readiness` returns `200 UP` and smoke-test login + customer menu + order status.
4. Leave additive database tables/columns in place (Flyway does not downgrade forward-only migrations).

### Case B — Destructive Schema / Data Corruption Rollback (Emergency Only)
1. Halt incoming traffic at Nginx edge (`503` maintenance response) and stop backend replicas.
2. Restore the pre-release PostgreSQL snapshot taken in Stage 4 Step 2 (or use PITR to pre-deploy timestamp) following `docs/infrastructure/DINEFLOW_BACKUP_AND_RESTORE_RUNBOOK.md`.
3. Redeploy `<previous-tag>` pointing to the restored database.
4. Run payment reconciliation to capture any Razorpay webhooks/captures that landed during the rollback window.
5. Re-open edge traffic and file a blameless post-incident review.
