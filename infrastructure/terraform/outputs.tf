output "pages_project_name" {
  description = "Imported Cloudflare Pages project name."
  value       = cloudflare_pages_project.getfreshy.name
}

output "d1_database_id" {
  description = "D1 database UUID (matches packages/api/wrangler.toml database_id after import)."
  value       = cloudflare_d1_database.freshy_db.id
}

output "d1_database_name" {
  description = "D1 database name."
  value       = cloudflare_d1_database.freshy_db.name
}

output "r2_bucket_name" {
  description = "R2 bucket name."
  value       = cloudflare_r2_bucket.freshy_assets.name
}
