#!/usr/bin/env bash
# Move Stage 1 root state into envs/prod and rewrite addresses under module.stack.
# Local state only — does not call Cloudflare APIs beyond what init/plan need later.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PROD="${ROOT}/envs/prod"
STATE_SRC="${ROOT}/terraform.tfstate"

if [[ ! -f "${STATE_SRC}" ]]; then
  echo "No ${STATE_SRC} found. If you already migrated, skip this script."
  exit 0
fi

mkdir -p "${PROD}"
cp -n "${STATE_SRC}" "${PROD}/terraform.tfstate"
if [[ -f "${ROOT}/.terraform.lock.hcl" && ! -f "${PROD}/.terraform.lock.hcl" ]]; then
  cp "${ROOT}/.terraform.lock.hcl" "${PROD}/.terraform.lock.hcl"
fi

cd "${PROD}"
terraform init -input=false

terraform state mv 'cloudflare_pages_project.getfreshy' 'module.stack.cloudflare_pages_project.this'
terraform state mv 'cloudflare_d1_database.freshy_db' 'module.stack.cloudflare_d1_database.this'
terraform state mv 'cloudflare_r2_bucket.freshy_assets' 'module.stack.cloudflare_r2_bucket.this'

echo "Migrated. Next: terraform plan in envs/prod (expect No changes)."
echo "After a clean plan you may remove ${STATE_SRC} and ${ROOT}/.terraform/"
