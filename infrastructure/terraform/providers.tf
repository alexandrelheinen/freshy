# Provider: plugin that talks to the Cloudflare API.
# Auth prefers env vars (never commit tokens):
#   CLOUDFLARE_API_TOKEN
#   CLOUDFLARE_ACCOUNT_ID  (optional for the provider; we also pass account_id explicitly)
provider "cloudflare" {
  # api_token is read from CLOUDFLARE_API_TOKEN when omitted
}
