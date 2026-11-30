#!/usr/bin/env bash
# ==============================================================================
# MWHEBA 2.0 - Automated Disaster Recovery Backup Script
# Current Baseline: Daily Logical Dump (RPO <= 24 Hours)
# Emits paired backup manifest (backupId + merchantId + SHA-256) and supports
# AES-256-CBC (PBKDF2) server-side encryption.
# ==============================================================================

set -euo pipefail

# Configuration
BACKUP_DIR="${BACKUP_DIR:-/backups/mwheba}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_ID="${TIMESTAMP}"
MERCHANT_ID="${MERCHANT_ID:-mwheba}"
DB_NAME="${POSTGRES_DB:-mwheba_dev}"
DB_USER="${POSTGRES_USER:-postgres}"
DB_HOST="${POSTGRES_HOST:-localhost}"
DB_PORT="${POSTGRES_PORT:-5432}"
STORAGE_DIR="${STORAGE_DIR:-${PRIVATE_UPLOAD_DIR:-./private-uploads}}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
REQUIRE_BACKUP_ENCRYPTION="${REQUIRE_BACKUP_ENCRYPTION:-false}"
BACKUP_ENCRYPTION_KEY_FILE="${BACKUP_ENCRYPTION_KEY_FILE:-}"
BACKUP_ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-}"

if [ -n "${BACKUP_ENCRYPTION_KEY_FILE}" ] && [ -f "${BACKUP_ENCRYPTION_KEY_FILE}" ]; then
  BACKUP_ENCRYPTION_KEY="$(cat "${BACKUP_ENCRYPTION_KEY_FILE}")"
fi
export BACKUP_ENCRYPTION_KEY

if [ "${REQUIRE_BACKUP_ENCRYPTION}" = "true" ] && [ -z "${BACKUP_ENCRYPTION_KEY}" ]; then
  echo "ERROR: REQUIRE_BACKUP_ENCRYPTION=true but no BACKUP_ENCRYPTION_KEY or BACKUP_ENCRYPTION_KEY_FILE is set." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}/db"
mkdir -p "${BACKUP_DIR}/storage"

DB_BACKUP_FILE="${BACKUP_DIR}/db/mwheba_db_${TIMESTAMP}.dump"
STORAGE_BACKUP_FILE="${BACKUP_DIR}/storage/mwheba_storage_${TIMESTAMP}.tar.gz"
CHECKSUM_FILE="${BACKUP_DIR}/mwheba_backup_${TIMESTAMP}.sha256"
MANIFEST_FILE="${BACKUP_DIR}/mwheba_backup_${TIMESTAMP}.manifest.json"

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Starting automated backup (${BACKUP_ID}) for merchant=${MERCHANT_ID}..."

# 1. Database Logical Dump (Custom Format with Compression)
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Dumping database: ${DB_NAME}..."
PGPASSWORD="${POSTGRES_PASSWORD:-}" pg_dump \
  -h "${DB_HOST}" \
  -p "${DB_PORT}" \
  -U "${DB_USER}" \
  -F c \
  -b \
  -v \
  -f "${DB_BACKUP_FILE}" \
  "${DB_NAME}"

# 2. Private Storage Archive (Artwork, Proofs, Receipts)
HAS_STORAGE=false
if [ -d "${STORAGE_DIR}" ]; then
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Archiving private storage: ${STORAGE_DIR}..."
  tar -czf "${STORAGE_BACKUP_FILE}" -C "${STORAGE_DIR}" .
  HAS_STORAGE=true
else
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Warning: Storage directory ${STORAGE_DIR} does not exist, skipping file archive."
fi

# 3. Server-Side Encryption (AES-256-CBC + PBKDF2 when key is configured)
FINAL_DB_REL="db/mwheba_db_${TIMESTAMP}.dump"
FINAL_STORAGE_REL="storage/mwheba_storage_${TIMESTAMP}.tar.gz"
ENCRYPTED=false

if [ -n "${BACKUP_ENCRYPTION_KEY}" ]; then
  echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Encrypting backup artifacts with AES-256-CBC (PBKDF2)..."
  openssl enc -aes-256-cbc -pbkdf2 -salt -in "${DB_BACKUP_FILE}" -out "${DB_BACKUP_FILE}.enc" -pass env:BACKUP_ENCRYPTION_KEY
  rm -f "${DB_BACKUP_FILE}"
  DB_BACKUP_FILE="${DB_BACKUP_FILE}.enc"
  FINAL_DB_REL="${FINAL_DB_REL}.enc"

  if [ "${HAS_STORAGE}" = "true" ] && [ -f "${STORAGE_BACKUP_FILE}" ]; then
    openssl enc -aes-256-cbc -pbkdf2 -salt -in "${STORAGE_BACKUP_FILE}" -out "${STORAGE_BACKUP_FILE}.enc" -pass env:BACKUP_ENCRYPTION_KEY
    rm -f "${STORAGE_BACKUP_FILE}"
    STORAGE_BACKUP_FILE="${STORAGE_BACKUP_FILE}.enc"
    FINAL_STORAGE_REL="${FINAL_STORAGE_REL}.enc"
  fi
  ENCRYPTED=true
fi

# 4. Cryptographic Checksums & Paired Backup Manifest
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Generating SHA-256 checksums and paired manifest..."
cd "${BACKUP_DIR}"
DB_SHA256=$(sha256sum "${FINAL_DB_REL}" | awk '{print $1}')
sha256sum "${FINAL_DB_REL}" > "${CHECKSUM_FILE}"

STORAGE_SHA256=""
if [ "${HAS_STORAGE}" = "true" ] && [ -f "${FINAL_STORAGE_REL}" ]; then
  STORAGE_SHA256=$(sha256sum "${FINAL_STORAGE_REL}" | awk '{print $1}')
  sha256sum "${FINAL_STORAGE_REL}" >> "${CHECKSUM_FILE}"
fi

cat > "${MANIFEST_FILE}" <<EOF
{
  "backupId": "${BACKUP_ID}",
  "merchantId": "${MERCHANT_ID}",
  "dbName": "${DB_NAME}",
  "dbFile": "${FINAL_DB_REL}",
  "dbSha256": "${DB_SHA256}",
  "storageFile": $([ "${HAS_STORAGE}" = "true" ] && echo "\"${FINAL_STORAGE_REL}\"" || echo "null"),
  "storageSha256": $([ -n "${STORAGE_SHA256}" ] && echo "\"${STORAGE_SHA256}\"" || echo "null"),
  "encrypted": ${ENCRYPTED},
  "createdAt": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
}
EOF

# 5. Retention Pruning (Delete backups older than RETENTION_DAYS)
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Cleaning up backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}/db" -type f \( -name "mwheba_db_*.dump" -o -name "mwheba_db_*.dump.enc" \) -mtime +"${RETENTION_DAYS}" -delete || true
find "${BACKUP_DIR}/storage" -type f \( -name "mwheba_storage_*.tar.gz" -o -name "mwheba_storage_*.tar.gz.enc" \) -mtime +"${RETENTION_DAYS}" -delete || true
find "${BACKUP_DIR}" -type f \( -name "mwheba_backup_*.sha256" -o -name "mwheba_backup_*.manifest.json" \) -mtime +"${RETENTION_DAYS}" -delete || true

echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] Backup completed successfully!"
echo "Database dump: ${DB_BACKUP_FILE}"
echo "Storage archive: ${STORAGE_BACKUP_FILE}"
echo "Checksum: ${CHECKSUM_FILE}"
echo "Manifest: ${MANIFEST_FILE}"
