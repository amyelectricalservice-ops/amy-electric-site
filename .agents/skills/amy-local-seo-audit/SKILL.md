---
name: amy-local-seo-audit
description: Run a deterministic local SEO, Google Business Profile (GBP), AI search visibility (GEO), and LA competitor gap audit for AMY Electric (amyelectric.com). Triggers on local ranking checks, competitor comparisons, city landing page audits, GBP optimization, or AI search citation checks.
---

# AMY Electric Local SEO & Competitor Audit

Execute the deterministic local search, GEO, and competitive intelligence workflow for **AMY Electric**. Never use arbitrary `/100` scores; every check must return `PASS`, `WARN`, `FAIL`, or `NOT_MEASURED` backed by fetched HTML, local repo files, JSON-LD, GSC CSVs (`[gsc: file]`), or direct web fetches (`[directional: web]`).

## Step 1: Load Baseline Context

Before auditing or drafting recommendations, read:
- `references/business-baseline.md` (canonical NAP, CSLB `#981578`, EVITP `#4051604`, utility boundaries, and canonical pricing aligned with `scripts/site_data.py` and `js/src/05-estimate-data.js`)
- `references/competitor-matrix.md` (tracked LA/SFV competitors plus links to existing dossiers in `seo-workspace/competitors/`)

## Step 2: Route by Audit Scope

Load or execute only what the current request needs:

1. **On-Page, Schema & AI-Bot Audit (local HTML, `workers.dev`, or competitor URLs):**
   - For AMY Electric repo pages (preferred — avoids Cloudflare Bot Fight Mode `403` on apex):
     ```bash
     python3 .agents/skills/amy-local-seo-audit/scripts/audit_local_page.py --local index.html
     python3 .agents/skills/amy-local-seo-audit/scripts/audit_local_page.py --local city-sherman-oaks.html
     ```
   - For live AMY Electric edge checks (including `robots.txt` and AI crawlers):
     ```bash
     python3 .agents/skills/amy-local-seo-audit/scripts/audit_local_page.py https://amy-electric-site.a-m-y-electricalservice.workers.dev/
     ```
   - For external competitor URLs:
     ```bash
     python3 .agents/skills/amy-local-seo-audit/scripts/audit_local_page.py https://theelectricconnection.com/
     ```
   - Verifies `<title>`, meta description, `<h1>` count, canonical URL, `Electrician`/`LocalBusiness`/`FAQPage` JSON-LD (including `@graph`), `reviewCount` parity against `scripts/site_data.py`, CSLB `#981578`, EVITP `#4051604`, click-to-call phone link (`tel:18183025614` / `tel:+18183025614`), SFV/LA local signals, AI-crawler access (`GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `Google-Extended`), and expired 26 U.S.C. §30C claims.

2. **Competitor Gap & Map Pack Audit:**
   - Benchmark AMY Electric against the tracked LA/SFV competitors in `references/competitor-matrix.md` and existing studies in `seo-workspace/competitors/` across high-margin service+city queries (e.g., `200A panel upgrade Winnetka`, `Level 2 EV charger installation Sherman Oaks`, `emergency electrician San Fernando Valley`).
   - Focus on real bottlenecks identified in `seo-workspace/competitors/README.md`: authority, internal linking, CTR, review velocity, rebate/permit coverage, and schema depth.

3. **GBP & AI Search Visibility (GEO) Check:**
   - Verify alignment with GBP ID `6089608194615523929`, canonical hours (`Mon–Fri 07:00–17:00`, `Sat 08:00–14:00`), and canonical Google `reviewCount` (`87` in `scripts/site_data.py`).
   - Check `/llms.txt`, `/llms-full.txt`, and `robots.txt` AI-bot rules; record AI citation checks (ChatGPT, Gemini, Perplexity) as `NOT_MEASURED` if not directly tested in the session.

4. **Site-Wide Link Graph, Pricing & Report QA Checks (use `python3 - <<'PY' ... PY` heredocs, never inline `-c` with escaped quotes):**
   - **Link graph & redirects:** Flag indexable pages with `<= 1` inbound link and check exact `_redirects` matches while preserving trailing slashes — inspect both visible `<a href>` links and `BreadcrumbList` JSON-LD `"item"` URLs (e.g., `/blog` → `/blog/`).
   - **Geo service page quality:** Check `<picture>` coverage inside `<main>` and 5-gram similarity across `ev-charger-installation-*.html` and `panel-upgrade-*.html` (excluding `noindex` LA alias pages). Scope duplicate `<h1>` checks to indexable pages so `noindex` redirect aliases are not misreported.
   - **Raw attribute lengths & JSON-LD pricing:** Verify raw HTML lengths for `<title>` (`50–60`) and `<meta name="description">` (`140–160`), preferring `and` over `&amp;` (`5` raw chars). Sweep prose and `Offer.priceSpecification` JSON-LD blocks for stale EV/panel ranges that `audit-price-drift.py` does not scan (e.g., `$350 to $900` vs. canonical `$350–$1,200`).
   - **One-page HTML report QA (`seo-workspace/reports/seo-audit-YYYY-MM-DD.html`):** Run an automated check confirming exact `.agents/skills/seo-audit/template.html` CSS match, `!` only at byte 0 (`<!doctype html>`), zero em dashes, zero leftover placeholders, zero drama words, and balanced HTML tags. Follow with an adversarial review pass (e.g., `research` subagent) checking claims beyond verified facts, exact line citations, indexable vs. all-file counts, and plain-English glossing of technical terms.
   - **Post-merge deploy check:** After merging a PR to `main`, confirm `Deploy Production` succeeds (`Refresh sitemap lastmod [skip ci]` and `Notify IndexNow`), run `git pull --ff-only origin main` to pick up the `[skip ci]` lastmod commit, and spot-check live HTML via `https://amy-electric-site.a-m-y-electricalservice.workers.dev`.

## Step 3: Output Format

Produce a concise Markdown report with:
1. **Audit Status Table:** `Check | Status (PASS/WARN/FAIL/NOT_MEASURED) | Evidence | Exact Fix`
2. **Competitor Gap Breakdown:** Where tracked competitors outrank or out-cite AMY Electric (internal linking, review velocity, dedicated neighborhood URLs, utility/permit guides, or schema depth).
3. **Prioritized Action Queue (Max 5 Items):** Ranked by revenue proximity (`200A panel upgrades` and `Level 2 EV chargers` first), specifying exact repo file paths or GBP fields to update.
4. **State Log:** Append a 1-line JSON summary to `seo-workspace/reports/local-seo-audit-history.jsonl` (never inside `.agents/skills/`) so future runs can track regressions.

## Guardrails

- **Human-in-the-Loop:** Never push commits to `main`, edit live Cloudflare/DNS settings, or publish GBP updates without explicit user approval.
- **No Fabricated Metrics:** If Search Console CSVs, live Map Pack ranks, or competitor review counts are unavailable in the current session, mark them `NOT_MEASURED` rather than estimating.
- **Utility & Rebate Accuracy:** Only City-of-LA pages may claim LADWP rebates. Never promise LADWP rebates on Burbank (BWP), Glendale (GWP), Pasadena (PWP), or SCE city pages (Santa Monica, Culver City, Beverly Hills, Alhambra, Bellflower, Carson, Santa Clarita).
- **26 U.S.C. §30C Expired:** Never recommend or add active §30C federal EV tax credit claims (expired for property placed in service after 2026-06-30).
- **Canonical Pricing Only:** Never rewrite pricing copy away from `js/src/05-estimate-data.js` / `scripts/estimate-schema.sql`.
