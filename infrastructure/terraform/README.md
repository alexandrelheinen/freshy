# Freshy | Terraform lab (Stage 1)

Hands-on local lab: import existing Cloudflare production resources into Terraform
**state** without changing them. Worker code deploys and D1 schema migrations stay
on **wrangler** and **Drizzle**.

## What Terraform owns here

| Resource | Name | Terraform role |
| -------- | ---- | -------------- |
| Pages project | `getfreshy` | Track existence + production branch |
| D1 database | `freshy-db` | Track the database shell (`prevent_destroy`) |
| R2 bucket | `freshy-assets` | Track the bucket shell (`prevent_destroy`) |

**Not managed here:** Worker script (`freshy-api`), D1 migrations, Pages build/env,
R2 object contents.

## Concepts

| Term | Meaning |
| ---- | ------- |
| **Provider** | Plugin for an API (Cloudflare). Auth via `CLOUDFLARE_API_TOKEN`. |
| **Resource** | One cloud object declared in HCL. |
| **State** | Terraform's inventory of managed objects (local `*.tfstate` in Stage 1). |
| **Import** | Attach an existing object to state without creating it. |
| **Drift** | Difference between HCL + state and the live API. |
| **Plan** | Read-only diff. **Apply** would mutate; Stage 1 never applies or destroys. |

## Prerequisites

1. Terraform CLI (`>= 1.5`). Install helper:

   ```bash
   bash infrastructure/terraform/scripts/install-terraform.sh
   export PATH="$HOME/.local/bin:$PATH"
   ```

2. Cloudflare API token with read (and import-safe) permissions for Pages, D1, and R2.
3. Account ID from the Cloudflare dashboard sidebar.

## Auth (environment variables only)

```bash
export CLOUDFLARE_API_TOKEN="..."          # never commit
export CLOUDFLARE_ACCOUNT_ID="..."         # never commit
export TF_VAR_account_id="$CLOUDFLARE_ACCOUNT_ID"
```

Optional: copy `terraform.tfvars.example` → `terraform.tfvars` (gitignored).

## Stage 1 safety

- **Never** run `terraform apply` or `terraform destroy` against production in Stage 1.
- Success = `terraform plan` reports **no changes** after import (ignore harmless
`Redundant ignore_changes` / deprecated `num_tables` warnings on D1).

Cloudflare provider v5 often plans a phantom in-place update on D1 read-only stats
(`file_size`, `num_tables`, `version`). `d1.tf` uses `ignore_changes` for those
attributes so Stage 1 stays apply-free. Do not apply to “fix” the phantom diff.

## Import IDs (after `terraform init`)

D1 UUID matches `packages/api/wrangler.toml` (`database_id`).

```bash
cd infrastructure/terraform

terraform import cloudflare_pages_project.getfreshy \
  "${CLOUDFLARE_ACCOUNT_ID}/getfreshy"

terraform import cloudflare_d1_database.freshy_db \
  "${CLOUDFLARE_ACCOUNT_ID}/dc892bf1-22c9-47b8-bf8d-289ffb2421cc"

terraform import cloudflare_r2_bucket.freshy_assets \
  "${CLOUDFLARE_ACCOUNT_ID}/freshy-assets/default"
```

**Pages note:** Cloudflare cannot import a Pages project that has **secret**
environment variables. Plain `NEXT_PUBLIC_*` vars are fine; if import fails,
check Dashboard → Pages → `getfreshy` → Settings → Environment variables for
secrets, temporarily remove them, import, then restore outside Terraform.

## Related docs

- [docs/platforms.md](../../docs/platforms.md)
- [docs/infrastructure.md](../../docs/infrastructure.md)
- [infrastructure/cloudflare/README.md](../cloudflare/README.md)
