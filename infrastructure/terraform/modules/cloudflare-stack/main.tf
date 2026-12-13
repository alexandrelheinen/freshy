# Reusable Cloudflare stack shell: Pages + D1 + R2.
# Worker code deploys and D1 migrations stay on wrangler / Drizzle.

resource "cloudflare_pages_project" "this" {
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

resource "cloudflare_d1_database" "this" {
  account_id = var.account_id
  name       = var.d1_database_name

  lifecycle {
    # Cloudflare provider v5 can plan phantom updates on read-only D1 stats.
    ignore_changes = [
      file_size,
      num_tables,
      version,
    ]
  }
}

resource "cloudflare_r2_bucket" "this" {
  account_id   = var.account_id
  name         = var.r2_bucket_name
  jurisdiction = var.r2_jurisdiction
  # Terraform-only flag. Omit (null) for prod imports so plan stays clean;
  # set true for staging so destroy can empty the bucket.
  force_destroy = var.r2_force_destroy ? true : null
}
