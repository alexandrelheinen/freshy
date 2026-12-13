# Freshy | Terraform lab

Hands-on lab: manage Cloudflare **Pages + D1 + R2** shells with Terraform.
Worker deploys and D1 schema stay on **wrangler** and **Drizzle**.

## Layout

```text
infrastructure/terraform/
├── modules/cloudflare-stack/   # reusable module (Pages + D1 + R2)
├── envs/prod/                  # production (import / plan only in this lab)
├── envs/staging/               # ephemeral stack (plan / apply / destroy)
└── scripts/
```

### Concepts (Stage 2)

| Term | Meaning |
| ---- | ------- |
| **Module** | Reusable HCL package with inputs (`variables`) and outputs. Envs call `module "stack"`. |
| **Environment root** | A directory with its own state (`envs/prod` vs `envs/staging`). Separate state = isolation. |
| **Plan** | Read-only diff. |
| **Apply** | Create/update real resources (staging only in this lab). |
| **Destroy** | Delete resources tracked in that env’s state (staging only). |

## What Terraform owns

| Env | Pages | D1 | R2 |
| --- | ----- | -- | -- |
| **prod** | `getfreshy` | `freshy-db` | `freshy-assets` |
| **staging** | `getfreshy-staging` | `freshy-db-staging` | `freshy-assets-staging` |

**Not managed:** Worker `freshy-api`, D1 migrations, Pages build/env secrets, R2 object contents.

## Auth

```bash
export PATH="$HOME/.local/bin:$PATH"
export CLOUDFLARE_API_TOKEN="..."
export CLOUDFLARE_ACCOUNT_ID="..."
export TF_VAR_account_id="$CLOUDFLARE_ACCOUNT_ID"
```

## Stage 1 (done) | import production

Historical root-level HCL was replaced by `envs/prod` + the module. If you still have
Stage 1 state at `infrastructure/terraform/terraform.tfstate`:

```bash
bash infrastructure/terraform/scripts/migrate-stage1-state-to-prod.sh
cd infrastructure/terraform/envs/prod
terraform plan   # expect No changes — never apply/destroy prod
```

D1 may warn about `ignore_changes` / deprecated `num_tables`; that is provider noise.
R2 `force_destroy` is Terraform-only: prod omits it (`null`); staging sets `true`
so destroy can empty the bucket. Never apply that flag onto production.

## Stage 2 | staging create and destroy

```bash
cd infrastructure/terraform/envs/staging
terraform init
terraform plan     # expect 3 to add
terraform apply    # creates getfreshy-staging, freshy-db-staging, freshy-assets-staging
terraform output
terraform destroy  # tears the staging stack down
```

Safety:

- **prod:** never `apply` / `destroy` in this lab.
- **staging:** apply/destroy are intentional; names are isolated from production.
- Never commit `*.tfstate` or `*.tfvars`.

## Related docs

- [docs/platforms.md](../../docs/platforms.md)
- [docs/infrastructure.md](../../docs/infrastructure.md)
- [infrastructure/cloudflare/README.md](../cloudflare/README.md)
