#!/usr/bin/env bash
# ==============================================================================
# DineFlow PostgreSQL Logical Backup Script
# Creates a compressed custom-format dump (`pg_dump -Fc`) with SHA-256 checksum
# and optional GPG/KMS encryption. Never passes passwords on the command line.
#
# Required env vars (inject via secrets manager / ~/.pgpass):
#   PGHOST, PGPORT (default 5432), PGDATABASE, PGUSER, PGPASSWORD (or .pgpass)
# Optional env vars:
#   BACKUP_DIR (default ./backups), RETENTION_DAYS (default 30),
#   GPG_RECIPIENT (if set, encrypts dump to .dump.gpg and removes plaintext)
# ==============================================================================
set -euo pipefail
umask 077

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
PGPORT="${PGPORT:-5432}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"

: "${PGHOST:?PGHOST must be set}"
: "${PGDATABASE:?PGDATABASE must be set}"
: "${PGUSER:?PGUSER must be set}"

mkdir -p "${BACKUP_DIR}"

BASE_NAME="dineflow_${PGDATABASE}_${TIMESTAMP}.dump"
DUMP_PATH="${BACKUP_DIR}/${BASE_NAME}"

echo "[$(date -u +%FT%TZ)] Starting logical backup of database '${PGDATABASE}' on ${PGHOST}:${PGPORT}"

pg_dump \
  --format=custom \
  --compress=6 \
  --no-owner \
  --no-privileges \
  --verbose \
  --file="${DUMP_PATH}" \
  "${PGDATABASE}"

sha256sum "${DUMP_PATH}" > "${DUMP_PATH}.sha256"

if [[ -n "${GPG_RECIPIENT:-}" ]]; then
  echo "[$(date -u +%FT%TZ)] Encrypting backup for recipient '${GPG_RECIPIENT}'"
  gpg --batch --yes --encrypt --recipient "${GPG_RECIPIENT}" --output "${DUMP_PATH}.gpg" "${DUMP_PATH}"
  sha256sum "${DUMP_PATH}.gpg" > "${DUMP_PATH}.gpg.sha256"
  rm -f "${DUMP_PATH}" "${DUMP_PATH}.sha256"
  FINAL_FILE="${DUMP_PATH}.gpg"
else
  FINAL_FILE="${DUMP_PATH}"
fi

echo "[$(date -u +%FT%TZ)] Backup complete: ${FINAL_FILE} ($(du -h "${FINAL_FILE}" | cut -f1))"

# Prune local backups older than RETENTION_DAYS
find "${BACKUP_DIR}" -type f \( -name "dineflow_*.dump*" \) -mtime "+${RETENTION_DAYS}" -delete
echo "[$(date -u +%FT%TZ)] Retention cleanup complete (kept last ${RETENTION_DAYS} days)"
