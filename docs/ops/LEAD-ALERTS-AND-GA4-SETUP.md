# Speed-to-Lead Alerts & Conversion Tracking Setup

All Worker hooks for GA4, Google Ads, Google Search Console, instant webhook/SMS alerts, and Cloudflare Email Routing are already wired in `worker.js` and `contact-handler.js`. Only the owner-controlled Cloudflare bindings/secrets remain.

---

## 1. Turn On GA4, Google Ads & GSC Verification (2 minutes)

Run from `/home/amram/WEBSITE`:

```bash
npx wrangler secret put GA4_ID --config wrangler.jsonc
# Paste your GA4 Measurement ID, e.g. G-XXXXXXXXXX

npx wrangler secret put GADS_ID --config wrangler.jsonc
# Paste your Google Ads ID, e.g. AW-XXXXXXXXXX (optional)

npx wrangler secret put GADS_CONVERSION_LABEL --config wrangler.jsonc
# Paste your Google Ads conversion label (optional)

npx wrangler secret put GSC_VERIFICATION --config wrangler.jsonc
# Paste your Google Search Console verification token (optional)
```

Once `GA4_ID` is set, `worker.js` automatically injects the gtag snippet and every event in `js/src/02-analytics.js` starts firing immediately (`phone_click`, `cta_click` including `sms:` panel-photo clicks, `form_submit`, `form_submit_emergency`, `form_submit_b2b`, `form_submit_residential`, `quote_start`, `generate_lead`).

---

## 2. Turn On Instant Lead Alerts (Under-5-Minute Speed-to-Lead)

Right now leads save to D1 (`CRM_DB`) and drain into EspoCRM every 5 minutes, while email notifications are skipped because no `EMAIL` binding is declared.

### Option A — Instant SMS / Push / Slack / Zapier Webhook (fastest)
`contact-handler.js` posts every accepted lead JSON directly to `env.GHL_WEBHOOK_URL` (works with any webhook receiver: Make, Zapier, n8n, Twilio Studio, Pushover, or Slack):

```bash
npx wrangler secret put GHL_WEBHOOK_URL --config wrangler.jsonc
# Paste your webhook URL (e.g. Make/Zapier -> instant SMS to (818) 302-5614)
```

### Option B — Native Cloudflare Email Routing (`EMAIL` binding)
1. In Cloudflare Dashboard → `amyelectric.com` → **Email → Email Routing**, verify your destination inbox (`info@amyelectric.com`).
2. Add a `send_email` binding to `wrangler.jsonc`:
   ```jsonc
   "send_email": [
     { "name": "EMAIL", "destination_address": "info@amyelectric.com" }
   ]
   ```
3. Deploy via PR (`wrangler deploy --config wrangler.jsonc`). `contact-handler.js` will immediately start sending formatted lead emails through `env.EMAIL.send(...)`.

---

## 3. Enable Automated Weekly Google Business Profile Posts (Optional)
Once your GBP OAuth secrets (`GBP_CLIENT_ID`, `GBP_CLIENT_SECRET`, `GBP_REFRESH_TOKEN`, `GBP_ACCOUNT_ID`, `GBP_LOCATION_ID`) are provisioned, remove or set `GBP_DRY_RUN=0` so the daily `0 16 * * *` cron publishes scheduled local posts automatically.
