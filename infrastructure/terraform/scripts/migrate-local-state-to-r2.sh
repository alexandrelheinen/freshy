#!/usr/bin/env bash
# Migrate one env's local terraform.tfstate to the R2 S3 backend.
# Prerequisites: state bucket exists, R2 API keys exported, backend.hcl present.
set -euo pipefail

ENV_DIR="${1:-}"
if [[ -z "${ENV_DIR}" || ! -d "${ENV_DIR}" ]]; then
  echo "Usage: $0 infrastructure/terraform/envs/prod|staging"
  exit 1
fi

ENV_DIR="$(cd "${ENV_DIR}" && pwd)"
cd "${ENV_DIR}"

if [[ ! -f backend.hcl ]]; then
  echo "Missing ${ENV_DIR}/backend.hcl — copy backend.hcl.example and set the R2 endpoint."
  exit 1
fi

: "${AWS_ACCESS_KEY_ID:?Set AWS_ACCESS_KEY_ID from the R2 API token Access Key ID}"
: "${AWS_SECRET_ACCESS_KEY:?Set AWS_SECRET_ACCESS_KEY from the R2 API token Secret Access Key}"

echo "Migrating local state in ${ENV_DIR} to R2 (terraform init -migrate-state)..."
terraform init -backend-config=backend.hcl -migrate-state -input=false

echo "Done. Verify with: terraform plan"
