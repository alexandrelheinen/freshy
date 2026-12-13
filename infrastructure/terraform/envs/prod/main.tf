# Production stack — import-only in the lab. Do NOT terraform apply/destroy here.
module "stack" {
  source = "../../modules/cloudflare-stack"

  account_id              = var.account_id
  pages_project_name      = "getfreshy"
  pages_production_branch = "main"
  d1_database_name        = "freshy-db"
  r2_bucket_name          = "freshy-assets"
  r2_jurisdiction         = "default"
  r2_force_destroy        = false
}
