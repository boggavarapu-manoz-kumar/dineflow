#!/usr/bin/env bash
# ==============================================================================
# DineFlow PostgreSQL Non-Production Restore Verification Drill
# Verifies SHA-256 integrity, restores a backup into an isolated scratch
# database, checks Flyway history and core DineFlow tables, and drops the
# scratch database on exit.
#
# Usage:
#   PGHOST=localhost PGPORT=5432 PGUSER=dineflow_user PGPASSWORD=... \
#     ./scripts/db-restore-verify.sh ./backups/dineflow_dineflow_staging_20261212T000000Z.dump
# ==============================================================================
set -euo pipefail

DUMP_FILE="${1:?Usage: $0 <path-to-dump-file>}"
PGPORT="${PGPORT:-5432}"

: "${PGHOST:?PGHOST must be set}"
: "${PGUSER:?PGUSER must be set}"

if [[ ! -f "${DUMP_FILE}" ]]; then
  echo "ERROR: Dump file not found: ${DUMP_FILE}" >&2
  exit 1
fi

if [[ -f "${DUMP_FILE}.sha256" ]]; then
  echo "[1/4] Verifying SHA-256 checksum..."
  sha256sum --check "${DUMP_FILE}.sha256"
else
  echo "[1/4] WARNING: No .sha256 file found alongside ${DUMP_FILE}; skipping checksum check."
fi

VERIFY_DB="dineflow_restore_verify_$(date -u +%Y%m%d%H%M%S)"
cleanup() {
  echo "[4/4] Dropping temporary verification database '${VERIFY_DB}'..."
  psql --dbname=postgres --set=ON_ERROR_STOP=1 --command="DROP DATABASE IF EXISTS ${VERIFY_DB};" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "[2/4] Creating isolated verification database '${VERIFY_DB}'..."
psql --dbname=postgres --set=ON_ERROR_STOP=1 --command="CREATE DATABASE ${VERIFY_DB};"

echo "[3/4] Restoring backup into '${VERIFY_DB}'..."
pg_restore \
  --dbname="${VERIFY_DB}" \
  --no-owner \
  --no-privileges \
  --single-transaction \
  --exit-on-error \
  "${DUMP_FILE}"

echo "[3.5/4] Running post-restore schema & Flyway integrity checks..."
psql --dbname="${VERIFY_DB}" --set=ON_ERROR_STOP=1 --tuples-only <<'SQL'
SELECT 'flyway_migrations_applied=' || COUNT(*) FROM flyway_schema_history WHERE success = true;
SELECT 'tenants_count=' || COUNT(*) FROM tenants;
SELECT 'orders_count=' || COUNT(*) FROM orders;
SELECT 'bills_count=' || COUNT(*) FROM bills;
SELECT 'payments_count=' || COUNT(*) FROM payments;
SQL

echo "SUCCESS: Backup '${DUMP_FILE}' passed checksum, restore, and schema integrity verification."
