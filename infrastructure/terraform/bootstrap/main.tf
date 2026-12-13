# One-time bootstrap: private R2 bucket for remote Terraform state.
# Keep this state LOCAL. Do not point this root at the remote backend.
resource "cloudflare_r2_bucket" "terraform_state" {
  account_id   = var.account_id
  name         = var.state_bucket_name
  jurisdiction = "default"
}

output "state_bucket_name" {
  value = cloudflare_r2_bucket.terraform_state.name
}
