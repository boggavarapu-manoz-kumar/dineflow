# DineFlow PostgreSQL Backup, Point-in-Time Recovery (PITR) & Disaster Recovery Runbook

**Document Version**: 1.0 (Sprint 6 — Prompt 02)  
**Target Database**: PostgreSQL 16 (`dineflow_prod` / `dineflow_staging`)  
**Scripts**: `scripts/db-backup.sh`, `scripts/db-restore-verify.sh`

---

## 1. Recovery Objectives (RPO / RTO)

| Tier | Target | Mechanism |
|---|---|---|
| **RPO (Recovery Point Objective)** | **≤ 5 minutes** | Continuous PostgreSQL WAL archiving (managed RDS/Cloud SQL PITR) + daily logical `pg_dump` snapshots |
| **RTO (Recovery Time Objective)** | **≤ 30 minutes** (AZ failure) / **≤ 60 minutes** (full region/corruption restore) | Multi-AZ automatic standby failover (AZ failure) or PITR / `pg_restore` into fresh instance + DNS/secret cutover |

---

## 2. Backup Policy

| Parameter | Staging | Production |
|---|---|---|
| **Automated Physical Snapshots** | Daily (02:00 UTC) | Daily (02:00 UTC) via Managed DB service |
| **Continuous WAL Archiving (PITR)** | Optional (7-day window) | **Mandatory** (continuous WAL archive, 14-day PITR window) |
| **Logical Backup (`scripts/db-backup.sh`)** | Daily before staging deploys | Daily (`pg_dump --format=custom --compress=6`) + pre-migration snapshot before every production release |
| **Retention** | 7 days | 35 days hot (encrypted S3/GCS), 12 months monthly financial compliance archive (WORM / Object Lock) |
| **Encryption at Rest** | AES-256 / KMS | Mandatory KMS encryption (`SSE-KMS` on backup bucket + optional GPG envelope via `GPG_RECIPIENT`) |
| **Encryption in Transit** | TLS (`sslmode=require`) | TLS (`sslmode=verify-full`) |
| **Access Controls** | Staging ops role only | Strict IAM separation: backup writer has `s3:PutObject` only (no delete/overwrite); restore requires privileged DR role with MFA + audit log |

---

## 3. Running a Logical Backup

Never pass database passwords as command-line arguments. Inject `PGPASSWORD` via environment/secrets manager or `~/.pgpass` (`chmod 0600`).

```bash
export PGHOST="staging-db.internal.dineflow.example.com"
export PGPORT="5432"
export PGDATABASE="dineflow_staging"
export PGUSER="dineflow_backup_ro"
export BACKUP_DIR="/var/backups/dineflow"
export RETENTION_DAYS="30"
# Optional: encrypt dump before upload
# export GPG_RECIPIENT="ops-dr@dineflow.example.com"

./scripts/db-backup.sh
```

Output artifacts:
- `dineflow_<db>_<timestamp>.dump` (or `.dump.gpg`)
- `dineflow_<db>_<timestamp>.dump.sha256`

Upload to immutable private object storage immediately after creation (e.g., `aws s3 cp --sse aws:kms ...`).

---

## 4. Restore Verification Drill Procedure (Non-Production)

Backups are **unverified** until restored into a clean database and validated. Run `scripts/db-restore-verify.sh` weekly in staging/CI and before every major release:

```bash
export PGHOST="staging-db.internal.dineflow.example.com"
export PGPORT="5432"
export PGUSER="dineflow_restore_tester"
# PGPASSWORD injected via secrets manager / .pgpass

./scripts/db-restore-verify.sh /var/backups/dineflow/dineflow_dineflow_staging_20261212T020000Z.dump
```

What the verification script asserts:
1. Validates SHA-256 checksum against `.sha256` manifest.
2. Creates a fresh isolated database (`dineflow_restore_verify_<timestamp>`).
3. Executes `pg_restore --single-transaction --exit-on-error --no-owner --no-privileges`.
4. Queries `flyway_schema_history` (`success = true`) and row counts for core financial/operational tables (`tenants`, `orders`, `bills`, `payments`).
5. Drops the temporary verification database cleanly via `trap cleanup EXIT`.

### Local Environment Execution Status (Transparent Verification Note)
- During Sprint 6 Prompt 02 execution on this Windows workstation, neither `docker` nor PostgreSQL CLI tools (`psql`, `pg_dump`, `pg_restore`) are installed locally (`Get-Command docker, psql, pg_dump, pg_restore` returned no binaries).
- Therefore, **no live PostgreSQL restore drill was executed on this local machine**.
- **Required Staging Gate**: Execute `./scripts/db-backup.sh` followed by `./scripts/db-restore-verify.sh` against the staging PostgreSQL 16 instance (or CI PostgreSQL 16 service container) and archive the stdout verification log before production go-live.

---

## 5. Production Disaster Recovery Procedure

1. **Declare Incident & Freeze Writes**: Put edge Nginx into maintenance mode (`503` with `Retry-After`) or scale backend replicas to `0` to halt concurrent writes and payment reconciliation jobs.
2. **Determine Recovery Point**:
   - For accidental data corruption/deletion: use Managed DB **Point-in-Time Recovery (PITR)** to timestamp `T - 1 minute` before the incident into a **new** DB instance (never overwrite the corrupted instance in place until verified).
   - For full region loss: provision new PostgreSQL 16 instance in DR region and restore the latest checksum-verified backup from cross-region encrypted object storage.
3. **Verify Restored Instance**:
   - Confirm `flyway_schema_history` matches the deployed application version.
   - Verify financial ledger consistency (`bills`, `payments`, `refunds`, `payment_webhook_events`).
4. **Cutover**:
   - Update `DB_HOST` in Secrets Manager.
   - Start backend replicas and verify `/actuator/health/readiness` returns `UP` (`db` component `UP`).
   - Run Payment Reconciliation (`ShedLock`-protected) to sync any Razorpay payments/webhooks that occurred during the outage window.
5. **Re-enable Edge Traffic** and monitor error rates, HikariCP pool health, and reconciliation backlog for 60 minutes.
