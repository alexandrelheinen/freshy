# Freshy | Terraform lab

Hands-on lab: manage Cloudflare **Pages + D1 + R2** shells with Terraform.
Worker deploys and D1 schema stay on **wrangler** and **Drizzle**.

## Layout

```text
infrastructure/terraform/
├── bootstrap/                  # one-time local state: create freshy-terraform-state
├── modules/cloudflare-stack/   # reusable module (Pages + D1 + R2)
├── envs/prod/                  # production (import / plan only in this lab)
├── envs/staging/               # ephemeral stack (plan / apply / destroy)
└── scripts/
```

### Concepts

| Term                       | Meaning                                                                   |
| -------------------------- | ------------------------------------------------------------------------- |
| **Module**                 | Reusable HCL package. Envs call `module "stack"`.                         |
| **Environment root**       | Own state per dir (`prod` vs `staging`).                                  |
| **Remote backend**         | State stored in R2 (S3 API) instead of a laptop file.                     |
| **State lock**             | `use_lockfile = true` — R2 conditional write so two applies cannot clash. |
| **Plan / Apply / Destroy** | Diff / mutate / delete. Prod: plan only in this lab.                      |

## What Terraform owns

| Env           | Pages               | D1                  | R2                                           |
| ------------- | ------------------- | ------------------- | -------------------------------------------- |
| **prod**      | `getfreshy`         | `freshy-db`         | `freshy-assets`                              |
| **staging**   | `getfreshy-staging` | `freshy-db-staging` | `freshy-assets-staging`                      |
| **bootstrap** | —                   | —                   | `freshy-terraform-state` (state bucket only) |

**Not managed in env stacks:** Worker `freshy-api`, D1 migrations, Pages build/env, object contents.

## Auth

```bash
export PATH="$HOME/.local/bin:$PATH"
export CLOUDFLARE_API_TOKEN="..."
export CLOUDFLARE_ACCOUNT_ID="..."
export TF_VAR_account_id="$CLOUDFLARE_ACCOUNT_ID"
```

For remote state (Stage 3), also export R2 API token keys (Object Read & Write on
`freshy-terraform-state` only):

```bash
export AWS_ACCESS_KEY_ID="..."
export AWS_SECRET_ACCESS_KEY="..."
```

## Stage 1–2 (done)

Import prod into `envs/prod`, module + staging create/destroy. See git history on
`feat/terraform-lab` / PR discussion. D1 `ignore_changes` warnings are provider noise.

## Stage 3 | remote state on R2 + CI plan

### 1. Create the state bucket (bootstrap, local state)

```bash
cd infrastructure/terraform/bootstrap
terraform init
terraform plan    # 1 to add: freshy-terraform-state
terraform apply   # one-time
```

Keep bootstrap state **local** (chicken-and-egg). Prefer a private bucket — do not reuse
`freshy-assets`.

Or: `wrangler r2 bucket create freshy-terraform-state`.

### 2. Create a scoped R2 API token

Dashboard → R2 → Manage R2 API Tokens → Object Read & Write on `freshy-terraform-state`.
Save Access Key ID + Secret Access Key.

Or automate (needs `CLOUDFLARE_API_TOKEN` with **Account API Tokens Write**):

```bash
export CLOUDFLARE_API_TOKEN="..."
export CLOUDFLARE_ACCOUNT_ID="..."
bash scripts/create-tf-state-r2-credentials.sh
```

This creates bucket-scoped R2 S3 credentials and sets `TF_STATE_AWS_*` on
`alexandrelheinen/freshy` when `gh` is installed (`SET_GH_SECRETS=0` to skip).

### 3. Migrate env state to R2

```bash
# in each env:
cp backend.hcl.example backend.hcl
# edit endpoints s3 URL with your account id

export AWS_ACCESS_KEY_ID="..."
export AWS_SECRET_ACCESS_KEY="..."

bash ../../scripts/migrate-local-state-to-r2.sh .
# or: terraform init -backend-config=backend.hcl -migrate-state

terraform plan   # prod: No changes
```

### 4. GitHub Actions

Workflow: [`.github/workflows/terraform.yml`](../../.github/workflows/terraform.yml)

On PRs touching `infrastructure/terraform/**`:

- `terraform fmt -check -recursive`
- `terraform validate` (prod, staging, bootstrap; `-backend=false`)
- `terraform plan` for **prod** when `TF_STATE_*` secrets are set

Repository secrets:

| Secret                           | Purpose                                   |
| -------------------------------- | ----------------------------------------- |
| `CLOUDFLARE_API_TOKEN`           | Provider (existing)                       |
| `CLOUDFLARE_ACCOUNT_ID`          | Account + R2 endpoint (existing)          |
| `TF_STATE_AWS_ACCESS_KEY_ID`     | R2 key scoped to `freshy-terraform-state` |
| `TF_STATE_AWS_SECRET_ACCESS_KEY` | R2 secret for that token                  |

Without `TF_STATE_*`, CI still runs `fmt` + `validate` and skips `plan` with a
warning. Do not reuse `R2_*` if they only cover `freshy-assets` (HTTP 403).

## Safety

- **prod:** never `apply` / `destroy` in this lab.
- **staging:** apply/destroy OK; names are isolated.
- Never commit `*.tfstate`, `*.tfvars`, or `backend.hcl`.

## Related docs

- [docs/platforms.md](../../docs/platforms.md)
- [docs/infrastructure.md](../../docs/infrastructure.md)
- [infrastructure/cloudflare/README.md](../cloudflare/README.md)
- [Cloudflare: Remote R2 backend](https://developers.cloudflare.com/terraform/advanced-topics/remote-backend/)
