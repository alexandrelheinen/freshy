variable "account_id" {
  type        = string
  description = "Cloudflare account ID."
}

variable "state_bucket_name" {
  type        = string
  description = "Private R2 bucket used only for Terraform state (not freshy-assets)."
  default     = "freshy-terraform-state"
}
