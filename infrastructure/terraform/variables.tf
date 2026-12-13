variable "account_id" {
  type        = string
  description = "Cloudflare account ID that owns Freshy production resources."
}

variable "pages_project_name" {
  type        = string
  description = "Cloudflare Pages project name."
  default     = "getfreshy"
}

variable "pages_production_branch" {
  type        = string
  description = "Git branch that Pages treats as production."
  default     = "main"
}

variable "d1_database_name" {
  type        = string
  description = "Cloudflare D1 database name (schema stays managed by Drizzle/wrangler)."
  default     = "freshy-db"
}

variable "r2_bucket_name" {
  type        = string
  description = "Cloudflare R2 bucket name (object contents stay outside Terraform)."
  default     = "freshy-assets"
}

variable "r2_jurisdiction" {
  type        = string
  description = "R2 jurisdiction used for import IDs. Use default unless the bucket is jurisdiction-restricted."
  default     = "default"
}
