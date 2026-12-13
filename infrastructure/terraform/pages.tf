# Pages project: static web app hosting (Git-connected deploys stay on Cloudflare/GitHub).
# Stage 1 only tracks identity + production branch. Build/source/env stay outside Terraform
# so we do not fight Git integration or Pages env vars while learning import + state.
resource "cloudflare_pages_project" "getfreshy" {
  account_id        = var.account_id
  name              = var.pages_project_name
  production_branch = var.pages_production_branch

  lifecycle {
    ignore_changes = [
      build_config,
      deployment_configs,
      source,
    ]
  }
}
