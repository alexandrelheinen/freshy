# Remote state on Cloudflare R2 (S3-compatible).
# Credentials: AWS_ACCESS_KEY_ID + AWS_SECRET_ACCESS_KEY (R2 API token).
# Endpoint: copy backend.hcl.example → backend.hcl (gitignored), then:
#   terraform init -backend-config=backend.hcl
#
# Concept — remote backend: state lives in object storage so laptops/CI share one
# inventory. use_lockfile uses R2 conditional writes (no DynamoDB).
terraform {
  backend "s3" {
    bucket = "freshy-terraform-state"
    key    = "envs/prod/terraform.tfstate"
    region = "auto"

    use_lockfile = true

    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
    use_path_style              = true
  }
}
