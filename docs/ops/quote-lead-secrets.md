# Cloudflare Worker Secrets for `/api/quote-lead`

Configure these secrets in production before deploying or activating instant SMS + email dispatch on `amyelectric.com/api/quote-lead`.

## Required Secrets (`wrangler secret put`)

Run from the repository root (`/home/amram/WEBSITE`):

```bash
# Cloudflare Turnstile verification (already active in production; rotate if needed)
npx wrangler secret put TURNSTILE_SECRET_KEY --config wrangler.jsonc

# Twilio SMS instant dispatch -> (818) 302-5614
npx wrangler secret put TWILIO_ACCOUNT_SID --config wrangler.jsonc
npx wrangler secret put TWILIO_AUTH_TOKEN --config wrangler.jsonc
npx wrangler secret put TWILIO_FROM_NUMBER --config wrangler.jsonc      # e.g. +18185550199
npx wrangler secret put AMRAM_ALERT_PHONE --config wrangler.jsonc       # +18183025614

# Resend email notifications (contractor job sheet + homeowner confirmation)
npx wrangler secret put RESEND_API_KEY --config wrangler.jsonc
npx wrangler secret put RESEND_FROM_EMAIL --config wrangler.jsonc       # e.g. AMY Electric Quotes <quotes@amyelectric.com>
npx wrangler secret put ALERT_EMAIL --config wrangler.jsonc             # e.g. a.m.y.electricalservice@gmail.com
```

## Backup Lead Storage

- **D1 (`CRM_DB` / `DB`):** `/api/quote-lead` automatically persists every accepted quote lead and full estimator payload into D1 `CRM_DB` (`leads` and `lead_events` tables in `scripts/lead-schema.sql`).
- **Optional KV (`QUOTE_LEADS_KV`):** If you want an additional 90-day KV backup mirror, create a namespace (`npx wrangler kv namespace create QUOTE_LEADS_KV`) and add its `kv_namespaces` entry to `wrangler.jsonc`.

## Local Development (`.dev.vars`)

For local `wrangler dev` or automated tests without Turnstile challenge tokens, place `TURNSTILE_DEV_BYPASS=1` in `.dev.vars` (never set `TURNSTILE_DEV_BYPASS` in production).
