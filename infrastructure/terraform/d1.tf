# D1 database shell only. Table schema and migrations stay with Drizzle + wrangler
# (see packages/db/migrations and packages/api/wrangler.toml). Do not replace D1
# via Terraform — replacement destroys data.
resource "cloudflare_d1_database" "freshy_db" {
  account_id = var.account_id
  name       = var.d1_database_name

  lifecycle {
    prevent_destroy = true
  }
}
