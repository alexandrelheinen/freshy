# R2 bucket shell only. Object contents (places/, avatars/, ci/) stay outside Terraform.
resource "cloudflare_r2_bucket" "freshy_assets" {
  account_id   = var.account_id
  name         = var.r2_bucket_name
  jurisdiction = var.r2_jurisdiction

  lifecycle {
    prevent_destroy = true
  }
}
