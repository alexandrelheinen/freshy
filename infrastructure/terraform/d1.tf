# D1 database shell only. Table schema and migrations stay with Drizzle + wrangler
# (see packages/db/migrations and packages/api/wrangler.toml). Do not replace D1
# via Terraform — replacement destroys data.
resource "cloudflare_d1_database" "freshy_db" {
  account_id = var.account_id
  name       = var.d1_database_name

  lifecycle {
    prevent_destroy = true
    # Cloudflare provider v5 can plan phantom in-place updates on read-only D1
    # stats (file_size / num_tables / version). ignore_changes suppresses that
    # diff. Terraform may warn these entries are "redundant"; keep them anyway
    # until the provider stops emitting the phantom plan.
    ignore_changes = [
      file_size,
      num_tables,
      version,
    ]
  }
}
