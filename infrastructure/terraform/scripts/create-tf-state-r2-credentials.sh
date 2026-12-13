#!/usr/bin/env bash
# Create a scoped R2 S3 credential for freshy-terraform-state and optionally set GitHub secrets.
set -euo pipefail

ACCOUNT_ID="${CLOUDFLARE_ACCOUNT_ID:?Set CLOUDFLARE_ACCOUNT_ID}"
ADMIN_TOKEN="${CLOUDFLARE_API_TOKEN:?Set CLOUDFLARE_API_TOKEN}"
BUCKET="freshy-terraform-state"
TOKEN_NAME="${TF_STATE_TOKEN_NAME:-freshy-terraform-state-github-actions}"
SET_GH_SECRETS="${SET_GH_SECRETS:-1}"
GH_REPO="${GH_REPO:-alexandrelheinen/freshy}"
WRITE_GROUP="2efd5506f9c8494dacb1fa10a3e7d5b6"

export ACCOUNT_ID BUCKET TOKEN_NAME WRITE_GROUP

json_response="$(python3 <<'PY'
import hashlib
import json
import os
import urllib.request

account = os.environ["ACCOUNT_ID"]
bucket = os.environ["BUCKET"]
token_name = os.environ["TOKEN_NAME"]
write_group = os.environ["WRITE_GROUP"]
admin = os.environ["CLOUDFLARE_API_TOKEN"]

resource = f"com.cloudflare.edge.r2.bucket.{account}_default_{bucket}"
body = {
    "name": token_name,
    "policies": [
        {
            "effect": "allow",
            "permission_groups": [{"id": write_group}],
            "resources": {resource: "*"},
        }
    ],
}
req = urllib.request.Request(
    f"https://api.cloudflare.com/client/v4/accounts/{account}/tokens",
    data=json.dumps(body).encode("utf-8"),
    headers={
        "Authorization": f"Bearer {admin}",
        "Content-Type": "application/json",
    },
    method="POST",
)
with urllib.request.urlopen(req) as resp:
    payload = json.loads(resp.read().decode("utf-8"))

if not payload.get("success"):
    raise SystemExit("Cloudflare token create failed: " + json.dumps(payload.get("errors", payload)))

result = payload["result"]
access_key_id = result["id"]
secret = hashlib.sha256(result["value"].encode("utf-8")).hexdigest()

endpoint = f"https://{account}.r2.cloudflarestorage.com"
verify_error = None
try:
    import boto3

    client = boto3.client(
        "s3",
        endpoint_url=endpoint,
        aws_access_key_id=access_key_id,
        aws_secret_access_key=secret,
        region_name="auto",
    )
    client.list_objects_v2(Bucket=bucket, MaxKeys=1)
except Exception as exc:  # pragma: no cover - optional boto3
    verify_error = str(exc)

out = {
    "access_key_id": access_key_id,
    "secret_access_key": secret,
    "verify_error": verify_error,
}
print(json.dumps(out))
PY
)"

ACCESS_KEY_ID="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["access_key_id"])' <<<"${json_response}")"
SECRET_ACCESS_KEY="$(python3 -c 'import json,sys; print(json.load(sys.stdin)["secret_access_key"])' <<<"${json_response}")"
VERIFY_ERROR="$(python3 -c 'import json,sys; print(json.load(sys.stdin).get("verify_error") or "")' <<<"${json_response}")"

if [ -n "${VERIFY_ERROR}" ]; then
  echo "Warning: could not verify with boto3 (${VERIFY_ERROR}). Credentials were still created."
else
  echo "R2 list OK on ${BUCKET} (Access Key ID ${ACCESS_KEY_ID:0:8}…)."
fi

if [ "${SET_GH_SECRETS}" = "1" ]; then
  if ! command -v gh >/dev/null 2>&1; then
    echo "gh CLI not found. Set GitHub secrets manually: TF_STATE_AWS_ACCESS_KEY_ID, TF_STATE_AWS_SECRET_ACCESS_KEY"
    exit 0
  fi
  printf '%s' "${ACCESS_KEY_ID}" | gh secret set TF_STATE_AWS_ACCESS_KEY_ID --repo "${GH_REPO}"
  printf '%s' "${SECRET_ACCESS_KEY}" | gh secret set TF_STATE_AWS_SECRET_ACCESS_KEY --repo "${GH_REPO}"
  echo "GitHub secrets TF_STATE_AWS_* updated for ${GH_REPO}."
fi