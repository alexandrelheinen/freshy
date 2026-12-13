variable "account_id" {
  type        = string
  description = "Cloudflare account ID."
}

variable "pages_project_name" {
  type        = string
  description = "Cloudflare Pages project name."
}

variable "pages_production_branch" {
  type        = string
  description = "Git branch Pages treats as production."
  default     = "main"
}

variable "d1_database_name" {
  type        = string
  description = "D1 database name (schema stays outside Terraform)."
}

variable "r2_bucket_name" {
  type        = string
  description = "R2 bucket name (object contents stay outside Terraform)."
}

variable "r2_jurisdiction" {
  type        = string
  description = "R2 jurisdiction (default unless the bucket is restricted)."
  default     = "default"
}

variable "r2_force_destroy" {
  type        = bool
  description = "If true, Terraform empties the bucket before destroy (staging only)."
  default     = false
}
