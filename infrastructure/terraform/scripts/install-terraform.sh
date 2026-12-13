#!/usr/bin/env bash
set -euo pipefail

TF_VERSION="${TF_VERSION:-1.10.5}"
BIN_DIR="${HOME}/.local/bin"
mkdir -p "${BIN_DIR}"

TMP_DIR="$(mktemp -d)"
cleanup() { rm -rf "${TMP_DIR}"; }
trap cleanup EXIT

cd "${TMP_DIR}"
curl -fsSL "https://releases.hashicorp.com/terraform/${TF_VERSION}/terraform_${TF_VERSION}_linux_amd64.zip" -o tf.zip

if command -v unzip >/dev/null 2>&1; then
  unzip -o tf.zip terraform
else
  python3 - <<'PY'
import zipfile
zipfile.ZipFile("tf.zip").extract("terraform", ".")
PY
fi

mv -f terraform "${BIN_DIR}/terraform"
chmod +x "${BIN_DIR}/terraform"

export PATH="${BIN_DIR}:${PATH}"
command -v terraform
terraform version
