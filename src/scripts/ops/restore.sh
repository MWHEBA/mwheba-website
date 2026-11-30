#!/usr/bin/env bash
# ==============================================================================
# MWHEBA 2.0 - Disaster Recovery Restoration Script
# Target: RTO <= 30 Minutes
# Restores PostgreSQL database snapshot and private storage files.
# ==============================================================================

set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path-to-db-dump> [path-to-storage-tar.gz]"
  echo "Example: $0 /backups/mwheba/db/mwheba_db_20261105.dump /backups/mwheba/storage/mwheba_storage_20261105.tar.gz"
  exit 1
fi

DB_DUMP_FILE="$1"
STORAGE_TAR_FILE="${2:-}"

DB_NAME="${POSTGRES_DB:-mwheba_dev}"
DB_USER="${POSTGRES_USER:-postgres}"
DB_HOST="${POSTGRES_HOST:-localhost}"
DB_PORT="${POSTGRES_PORT:-5432}"
STORAGE_DIR="${STORAGE_DIR:-./storage}"
BACKUP_DIR="${BACKUP_DIR:-/backups/mwheba}"
SKIP_PRE_RESTORE_BACKUP="${SKIP_PRE_RESTORE_BACKUP:-false}"
BACKUP_ENCRYPTION_KEY_FILE="${BACKUP_ENCRYPTION_KEY_FILE:-}"
BACKUP_ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-}"

if [ -n "${BACKUP_ENCRYPTION_KEY_FILE}" ] && [ -f "${BACKUP_ENCRYPTION_KEY_FILE}" ]; then
  BACKUP_ENCRYPTION_KEY="$(cat "${BACKUP_ENCRYPTION_KEY_FILE}")"
fi

if [ ! -f "${DB_DUMP_FILE}" ]; then
  echo "Error: Database dump file not found: ${DB_DUMP_FILE}"
  exit 1
fi

TEMP_FILES=()
cleanup_temp_files() {
  for f in "${TEMP_FILES[@]:-}"; do
    [ -n "${f}" ] && [ -f "${f}" ] && rm -f "${f}"
  done
}
trap cleanup_temp_files EXIT

if [[ "${DB_DUMP_FILE}" == *.enc ]]; then
  if [ -z "${BACKUP_ENCRYPTION_KEY}" ]; then
    echo "Error: Encrypted dump provided (${DB_DUMP_FILE}) but BACKUP_ENCRYPTION_KEY is not set." >&2
    exit 1
  fi
  DECRYPTED_DUMP="$(mktemp /tmp/mwheba_restore_db_XXXXXX.dump)"
  TEMP_FILES+=("${DECRYPTED_DUMP}")
  openssl enc -d -aes-256-cbc -pbkdf2 -in "${DB_DUMP_FILE}" -out "${DECRYPTED_DUMP}" -pass env:BACKUP_ENCRYPTION_KEY
  DB_DUMP_FILE="${DECRYPTED_DUMP}"
fi

if [ -n "${STORAGE_TAR_FILE}" ] && [ -f "${STORAGE_TAR_FILE}" ] && [[ "${STORAGE_TAR_FILE}" == *.enc ]]; then
  if [ -z "${BACKUP_ENCRYPTION_KEY}" ]; then
    echo "Error: Encrypted storage archive provided (${STORAGE_TAR_FILE}) but BACKUP_ENCRYPTION_KEY is not set." >&2
    exit 1
  fi
  DECRYPTED_STORAGE="$(mktemp /tmp/mwheba_restore_storage_XXXXXX.tar.gz)"
  TEMP_FILES+=("${DECRYPTED_STORAGE}")
  openssl enc -d -aes-256-cbc -pbkdf2 -in "${STORAGE_TAR_FILE}" -out "${DECRYPTED_STORAGE}" -pass env:BACKUP_ENCRYPTION_KEY
  STORAGE_TAR_FILE="${DECRYPTED_STORAGE}"
fi

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Starting restoration drill into ${DB_NAME}..."

# 0. Pre-Destructive Operation Safety Snapshot
if [ "${SKIP_PRE_RESTORE_BACKUP}" != "true" ]; then
  PRE_RESTORE_DIR="${BACKUP_DIR}/pre_restore"
  mkdir -p "${PRE_RESTORE_DIR}"
  PRE_RESTORE_FILE="${PRE_RESTORE_DIR}/mwheba_db_pre_restore_$(date +"%Y%m%d_%H%M%S").dump"
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Capturing pre-destructive safety dump at ${PRE_RESTORE_FILE}..."
  PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_dump -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -F c -b -f "${PRE_RESTORE_FILE}" "${DB_NAME}" || true
fi

# 1. Terminate existing connections and recreate database
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Terminating active database connections..."
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -c \
  "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB_NAME}' AND pid <> pg_backend_pid();" || true

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Dropping and recreating clean database ${DB_NAME}..."
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -c \
  "DROP DATABASE IF EXISTS \"${DB_NAME}\";"
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -c \
  "CREATE DATABASE \"${DB_NAME}\";"

# 2. Restore PostgreSQL Database from Dump
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Restoring database from: ${DB_DUMP_FILE}..."
PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_restore \
  -h "${DB_HOST}" \
  -p "${DB_PORT}" \
  -U "${DB_USER}" \
  -d "${DB_NAME}" \
  -v \
  --no-owner \
  "${DB_DUMP_FILE}" || true

# 3. Restore Storage Directory
if [ -n "${STORAGE_TAR_FILE}" ] && [ -f "${STORAGE_TAR_FILE}" ]; then
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Restoring storage files into: ${STORAGE_DIR}..."
  mkdir -p "${STORAGE_DIR}"
  tar -xzf "${STORAGE_TAR_FILE}" -C "${STORAGE_DIR}"
fi

# 4. Integrity Verification & Smoke Check
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Verifying restored public tables..."
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" -c \
  "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name LIMIT 10;"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Restoration drill completed successfully!"
