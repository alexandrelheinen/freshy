# Ephemeral staging stack — safe to plan / apply / destroy.
# Names are isolated from production (getfreshy, freshy-db, freshy-assets).
module "stack" {
  source = "../../modules/cloudflare-stack"

  account_id              = var.account_id
  pages_project_name      = "getfreshy-staging"
  pages_production_branch = "main"
  d1_database_name        = "freshy-db-staging"
  r2_bucket_name          = "freshy-assets-staging"
  r2_jurisdiction         = "default"
  r2_force_destroy        = true
}
