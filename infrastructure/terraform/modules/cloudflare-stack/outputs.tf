output "pages_project_name" {
  description = "Pages project name."
  value       = cloudflare_pages_project.this.name
}

output "d1_database_id" {
  description = "D1 database UUID."
  value       = cloudflare_d1_database.this.id
}

output "d1_database_name" {
  description = "D1 database name."
  value       = cloudflare_d1_database.this.name
}

output "r2_bucket_name" {
  description = "R2 bucket name."
  value       = cloudflare_r2_bucket.this.name
}
