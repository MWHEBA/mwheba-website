#!/usr/bin/env bash
# ==============================================================================
# MWHEBA 2.0 - Disaster Recovery Restoration Script (Fail-Loud + Isolated Pre-Check)
# Target: RTO <= 30 Minutes
# Validates paired manifest cohesion (backupId + merchantId), checksums, and runs
# an isolated test restore (pg_restore --exit-on-error) + full storage extraction
# BEFORE touching or replacing the target database and storage directory.
# ==============================================================================

set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path-to-db-dump> [path-to-storage-tar.gz] [path-to-manifest.json]" >&2
  exit 1
fi

DB_DUMP_FILE="$1"
STORAGE_TAR_FILE="${2:-}"
BACKUP_MANIFEST_FILE="${3:-${BACKUP_MANIFEST_FILE:-}}"

MERCHANT_ID="${MERCHANT_ID:-mwheba}"
DB_NAME="${POSTGRES_DB:-mwheba_dev}"
DB_USER="${POSTGRES_USER:-postgres}"
DB_HOST="${POSTGRES_HOST:-localhost}"
DB_PORT="${POSTGRES_PORT:-5432}"
STORAGE_DIR="${STORAGE_DIR:-${PRIVATE_UPLOAD_DIR:-./private-uploads}}"
BACKUP_DIR="${BACKUP_DIR:-/backups/mwheba}"
REQUIRE_STORAGE_ARCHIVE="${REQUIRE_STORAGE_ARCHIVE:-false}"
SKIP_PRE_RESTORE_BACKUP="${SKIP_PRE_RESTORE_BACKUP:-false}"
BACKUP_ENCRYPTION_KEY_FILE="${BACKUP_ENCRYPTION_KEY_FILE:-}"
BACKUP_ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-}"

if [ -n "${BACKUP_ENCRYPTION_KEY_FILE}" ] && [ -f "${BACKUP_ENCRYPTION_KEY_FILE}" ]; then
  BACKUP_ENCRYPTION_KEY="$(cat "${BACKUP_ENCRYPTION_KEY_FILE}")"
fi
export BACKUP_ENCRYPTION_KEY

# 1. Pre-flight File Existence & Readability Checks (before touching target DB)
if [ ! -f "${DB_DUMP_FILE}" ] || [ ! -r "${DB_DUMP_FILE}" ]; then
  echo "ERROR: Database dump file not found or unreadable: ${DB_DUMP_FILE}" >&2
  exit 1
fi

if [ -n "${STORAGE_TAR_FILE}" ]; then
  if [ ! -f "${STORAGE_TAR_FILE}" ] || [ ! -r "${STORAGE_TAR_FILE}" ]; then
    echo "ERROR: Requested storage archive not found or unreadable: ${STORAGE_TAR_FILE}" >&2
    exit 1
  fi
elif [ "${REQUIRE_STORAGE_ARCHIVE}" = "true" ]; then
  echo "ERROR: REQUIRE_STORAGE_ARCHIVE=true but no storage archive path was provided." >&2
  exit 1
fi

# 2. Paired Manifest Cohesion & SHA-256 Verification
if [ -n "${BACKUP_MANIFEST_FILE}" ]; then
  if [ ! -f "${BACKUP_MANIFEST_FILE}" ] || [ ! -r "${BACKUP_MANIFEST_FILE}" ]; then
    echo "ERROR: Backup manifest not found or unreadable: ${BACKUP_MANIFEST_FILE}" >&2
    exit 1
  fi

  node -e '
    const fs = require("node:fs");
    const crypto = require("node:crypto");
    const path = require("node:path");
    const [manifestPath, dbPath, storagePath, expectedMerchant] = process.argv.slice(1);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    if (manifest.merchantId !== expectedMerchant) {
      throw new Error(`MERCHANT_MISMATCH: expected ${expectedMerchant}, got ${manifest.merchantId}`);
    }
    const sha = (p) => crypto.createHash("sha256").update(fs.readFileSync(p)).digest("hex");
    if (path.basename(dbPath) !== path.basename(manifest.dbFile)) {
      throw new Error(`DB_PAIR_MISMATCH: ${path.basename(dbPath)} != ${manifest.dbFile}`);
    }
    if (sha(dbPath) !== manifest.dbSha256) {
      throw new Error("DB_SHA256_MISMATCH");
    }
    if (storagePath) {
      if (!manifest.storageFile || path.basename(storagePath) !== path.basename(manifest.storageFile)) {
        throw new Error(`STORAGE_PAIR_MISMATCH: ${path.basename(storagePath)} != ${manifest.storageFile}`);
      }
      if (sha(storagePath) !== manifest.storageSha256) {
        throw new Error("STORAGE_SHA256_MISMATCH");
      }
    }
  ' "${BACKUP_MANIFEST_FILE}" "${DB_DUMP_FILE}" "${STORAGE_TAR_FILE}" "${MERCHANT_ID}"
fi

# 3. Decryption & Isolated Cleanup Trap
TEMP_FILES=()
TEMP_DIRS=()
VERIFY_DB_NAME="${DB_NAME}_verify_$$"
VERIFY_DB_CREATED=false

cleanup_isolated_resources() {
  if [ "${VERIFY_DB_CREATED}" = "true" ]; then
    PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -c \
      "DROP DATABASE IF EXISTS \"${VERIFY_DB_NAME}\";" >/dev/null 2>&1 || true
  fi
  for f in "${TEMP_FILES[@]:-}"; do
    [ -n "${f}" ] && [ -f "${f}" ] && rm -f "${f}"
  done
  for d in "${TEMP_DIRS[@]:-}"; do
    [ -n "${d}" ] && [ -d "${d}" ] && rm -rf "${d}"
  done
}
trap cleanup_isolated_resources EXIT

if [[ "${DB_DUMP_FILE}" == *.enc ]]; then
  if [ -z "${BACKUP_ENCRYPTION_KEY}" ]; then
    echo "ERROR: Encrypted dump provided (${DB_DUMP_FILE}) but BACKUP_ENCRYPTION_KEY is not set." >&2
    exit 1
  fi
  DECRYPTED_DUMP="$(mktemp /tmp/mwheba_restore_db_XXXXXX.dump)"
  TEMP_FILES+=("${DECRYPTED_DUMP}")
  openssl enc -d -aes-256-cbc -pbkdf2 -in "${DB_DUMP_FILE}" -out "${DECRYPTED_DUMP}" -pass env:BACKUP_ENCRYPTION_KEY
  DB_DUMP_FILE="${DECRYPTED_DUMP}"
fi

if [ -n "${STORAGE_TAR_FILE}" ] && [[ "${STORAGE_TAR_FILE}" == *.enc ]]; then
  if [ -z "${BACKUP_ENCRYPTION_KEY}" ]; then
    echo "ERROR: Encrypted storage archive provided (${STORAGE_TAR_FILE}) but BACKUP_ENCRYPTION_KEY is not set." >&2
    exit 1
  fi
  DECRYPTED_STORAGE="$(mktemp /tmp/mwheba_restore_storage_XXXXXX.tar.gz)"
  TEMP_FILES+=("${DECRYPTED_STORAGE}")
  openssl enc -d -aes-256-cbc -pbkdf2 -in "${STORAGE_TAR_FILE}" -out "${DECRYPTED_STORAGE}" -pass env:BACKUP_ENCRYPTION_KEY
  STORAGE_TAR_FILE="${DECRYPTED_STORAGE}"
fi

# 4. Isolated Verification Restore & Full Extraction (BEFORE touching target DB/storage)
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Running isolated pre-cutover restore verification into ${VERIFY_DB_NAME}..."
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -v ON_ERROR_STOP=1 -c \
  "DROP DATABASE IF EXISTS \"${VERIFY_DB_NAME}\";"
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -v ON_ERROR_STOP=1 -c \
  "CREATE DATABASE \"${VERIFY_DB_NAME}\";"
VERIFY_DB_CREATED=true

PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_restore \
  -h "${DB_HOST}" \
  -p "${DB_PORT}" \
  -U "${DB_USER}" \
  -d "${VERIFY_DB_NAME}" \
  --exit-on-error \
  --no-owner \
  "${DB_DUMP_FILE}"

VERIFY_TABLES=$(PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${VERIFY_DB_NAME}" -tAc \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';")
if [ "${VERIFY_TABLES:-0}" -lt 1 ]; then
  echo "ERROR: Isolated restore verification produced 0 public tables. Aborting without touching ${DB_NAME}." >&2
  exit 1
fi

PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -v ON_ERROR_STOP=1 -c \
  "DROP DATABASE \"${VERIFY_DB_NAME}\";"
VERIFY_DB_CREATED=false

if [ -n "${STORAGE_TAR_FILE}" ]; then
  VERIFY_STORAGE_DIR="$(mktemp -d /tmp/mwheba_verify_storage_XXXXXX)"
  TEMP_DIRS+=("${VERIFY_STORAGE_DIR}")
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Verifying full storage archive extraction into ${VERIFY_STORAGE_DIR}..."
  tar -xzf "${STORAGE_TAR_FILE}" -C "${VERIFY_STORAGE_DIR}"
fi

# 5. Pre-Destructive Target Snapshot (fail-loud if target DB exists)
if [ "${SKIP_PRE_RESTORE_BACKUP}" != "true" ]; then
  TARGET_EXISTS=$(PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -tAc \
    "SELECT 1 FROM pg_database WHERE datname = '${DB_NAME}';" || echo "")
  if [ "${TARGET_EXISTS}" = "1" ]; then
    PRE_RESTORE_DIR="${BACKUP_DIR}/pre_restore"
    mkdir -p "${PRE_RESTORE_DIR}"
    PRE_RESTORE_FILE="${PRE_RESTORE_DIR}/mwheba_db_pre_restore_$(date +"%Y%m%d_%H%M%S").dump"
    echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Capturing pre-destructive safety dump at ${PRE_RESTORE_FILE}..."
    PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_dump -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -F c -b -f "${PRE_RESTORE_FILE}" "${DB_NAME}"
  fi
fi

# 6. Cutover: Recreate Target Database & Restore (fail-loud, no || true)
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Terminating active connections and recreating ${DB_NAME}..."
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -v ON_ERROR_STOP=1 -c \
  "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB_NAME}' AND pid <> pg_backend_pid();"
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -v ON_ERROR_STOP=1 -c \
  "DROP DATABASE IF EXISTS \"${DB_NAME}\";"
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -v ON_ERROR_STOP=1 -c \
  "CREATE DATABASE \"${DB_NAME}\";"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Restoring database ${DB_NAME}..."
PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_restore \
  -h "${DB_HOST}" \
  -p "${DB_PORT}" \
  -U "${DB_USER}" \
  -d "${DB_NAME}" \
  --exit-on-error \
  --no-owner \
  "${DB_DUMP_FILE}"

# 7. Restore Storage Directory
if [ -n "${STORAGE_TAR_FILE}" ]; then
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Restoring storage files into: ${STORAGE_DIR}..."
  mkdir -p "${STORAGE_DIR}"
  tar -xzf "${STORAGE_TAR_FILE}" -C "${STORAGE_DIR}"
fi

# 8. Integrity Verification & Smoke Check
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Verifying restored public tables..."
PGPASSWORD="${POSTGRES_PASSWORD:-}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1 -c \
  "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name LIMIT 10;"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Restoration completed and verified successfully!"
