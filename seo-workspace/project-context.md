# Project Context — `amyelectric.com`

**Last Updated:** 2026-12-18  
**Baseline Commit:** `origin/main` `6b9d604c`  
**Mode:** Local-only durable project memory (mirrors OpenSEO `project_context` while OpenSEO / DataForSEO MCP is disconnected)

---

## 1. Business Overview (`business_overview`)

- **Business Name:** AMY Electric (Founded 2012, Owner: Amram)
- **Canonical Address:** 20628 Londelius St, Winnetka, CA 91306 (`34.22281, -118.58241`)
- **Phone:** `(818) 302-5614` (`+1-818-302-5614`)
- **Email:** `info@amyelectric.com`
- **Website:** `https://amyelectric.com`
- **Credentials:** California C-10 Electrical Contractor `#981578` (CSLB) · EVITP Certified `#4051604`
- **Hours:** Mon–Fri 7:00 AM–5:00 PM · Sat 8:00 AM–2:00 PM · Sun Closed
- **Rating (Canonical):** `4.9★` across `87` reviews (`scripts/site_data.py` `BUSINESS["aggregateRating"]["reviewCount"]`)
- **Summary:** Licensed C-10 and EVITP-certified electrical contractor serving residential and commercial clients across Greater Los Angeles from Winnetka, specializing in Level 2 EV charger installations, 200A panel upgrades (including Zinsco and Federal Pacific replacements), whole-home rewiring, 24/7 emergency and same-day electrical repairs, ADU electrical, and commercial tenant improvements.

---

## 2. Website Scope (`website_scope`)

- **Primary Domain:** `https://amyelectric.com` (`http://`, `www.`, and `*.html` 301-redirect cleanly to canonical extensionless apex URLs)
- **Stack & Hosting:** Vanilla HTML/CSS/JS (no framework, no JS/site build framework; Python minifiers only for CSS/JS/estimator bundles) hosted on Cloudflare **Workers + Assets** (`amy-electric-site` Worker, `wrangler.jsonc`), deployed via PR to `main` -> GitHub Actions.
- **Target Market & Language:** Greater Los Angeles (San Fernando Valley, Westside, Hollywood Hills, Burbank, Glendale, Pasadena), `en-US` (US market `2840`).
- **Site Maturity:** Established (`379` production HTML pages, `335` URLs in `sitemap.xml` last modified `2026-12-14` to `2026-12-16`).
- **Utility & Permitting Boundaries (Strict):**
  - **LADWP / LADBS (City of LA):** Los Angeles proper and LA neighborhoods (e.g., Sherman Oaks, Van Nuys, Winnetka, Studio City, Encino, North Hollywood, Woodland Hills, Hollywood, West LA).
  - **Municipal Utilities:** Burbank Water & Power (BWP), Glendale Water & Power (GWP), Pasadena Water & Power (PWP).
  - **SCE Cities:** Alhambra, Bellflower, Carson, Santa Clarita (plus SCE territory cities like Santa Monica, Culver City, Beverly Hills, Calabasas, Downey, Inglewood, Long Beach, Redondo Beach, Torrance). Never promise LADWP rebates to non-LADWP cities.

---

## 3. Goals & KPIs (`goals`)

- **Primary Q1 2027 Goal:** Grow qualified Greater Los Angeles residential leads (phone calls, text inquiries, `/get-quote` wizard submissions, and `/book` appointments).
- **Primary SEO Lever:** Move high-intent emergency/same-day electrical repair, EV charger installation, and 200A panel upgrade terms currently sitting on page 2 (positions 11–20) onto page 1, and convert existing Search Console impressions into clicks and calls.
- **Secondary Track:** Grow B2B and general-contractor inquiries via `/contractors-commercial` and `/capability-sheet`.
- **Success Metrics:**
  - Google Search Console: higher CTR, non-branded clicks, and top-10 query count across core service and geo-service hubs (tracked via fresh 3-month CSV exports).
  - GA4 Conversion Events (`js/src/02-analytics.js`): `phone_click`, `sms_click`, `book_click`, `form_submit`, `quote_submit`, `estimate_sent`.
  - Off-site Authority: All 4 staged core business citations published with matching NAP (`outreach/citations.md`).

---

## 4. Positioning, Best-Fit Work & Exclusions (`positioning`)

- **Core Value Proposition:**
  - Verified licensing & specialization (`C-10 #981578`, `EVITP #4051604`).
  - Upfront canonical pricing ranges:
    - NEMA 14-50 EV outlet: `$350–$600`
    - Tesla Wall Connector / hardwired EV charger: `$500–$1,200`
    - 200A panel upgrade: `$2,500–$4,500` (LADBS permits & utility coordination included)
  - Real local proof: `8` photo-documented Los Angeles case studies (`case-studies/`) and `545` redacted gallery photos across `img/gallery/`.
  - Instant self-serve tools: `/get-quote` interactive estimate wizard and `/book` appointment scheduler.
- **Prioritize (Best-Fit Work):**
  - Level 2 EV charger installations (Tesla, ChargePoint, Rivian, NEMA 14-50) and multi-unit/HOA EV charging
  - 200A electrical panel upgrades and recalled Zinsco / Federal Pacific / Pushmatic replacements
  - Whole-home rewiring (knob-and-tube, cloth, aluminum)
  - 24/7 emergency and same-day electrical troubleshooting/repair
  - ADU electrical and commercial tenant improvements across Greater Los Angeles
- **Exclude (Do Not Target):**
  - Solar panel installations (AMY Electric prepares solar-ready 200A panels, not full solar PV installs)
  - Service areas outside Greater Los Angeles / LA County
  - Low-ticket handyman-only fixture swaps
  - Active federal Section 30C EV charger tax-credit claims (26 U.S.C. §30C expired for installations placed in service after June 30, 2026)

---

## 5. Competitors (`competitors`)

Profiled in `seo-workspace/competitors/` (see [competitors/README.md](competitors/README.md)):
1. [electric-connection-la.md](competitors/electric-connection-la.md) — The Electric Connection
2. [911electrics.com.md](competitors/911electrics.com.md) — 911 Electrics
3. [branovercontractors.com.md](competitors/branovercontractors.com.md) — Branover Contractors
4. [brydenelectrical.com.md](competitors/brydenelectrical.com.md) — Bryden Electrical
5. [dpgcontractors.com.md](competitors/dpgcontractors.com.md) — DPG Contractors

---

## 6. Key Pages (`key_pages`)

- **Core Revenue & Conversion Hubs:** `/`, `/ev-charger-installation`, `/panel-upgrade`, `/emergency-electrician-los-angeles`, `/same-day-electrical-repair`, `/whole-home-rewiring`, `/contractors-commercial`, `/capability-sheet`, `/get-quote`, `/book`
- **High-Intent Authority Guides:** `/ladwp-electrical-guide`, `/adu-electrical`, `/federal-pacific-zinsco-panel-replacement`, `/blog/california-electrical-code-changes-2026`, `/blog/whole-home-rewiring-guide`, `/blog/la-electrical-code-requirements`
- **Case Studies:** `/case-studies/` (notably `/case-studies/older-home-safety-correction`, `/case-studies/sherman-oaks-panel-upgrade`, `/case-studies/glendale-ev-charger`, `/case-studies/winnetka-service-release`)

---

## 7. MCP & Data Sources (`mcp_and_data_sources`)

- **Standing Mode:** Local-only degradation order (per `AGENTS.md` and [skills-usage.md](skills-usage.md)) until OpenSEO / DataForSEO MCP is reconnected:
  1. **First-party GSC CSVs** in `gsc/` (`[gsc: <file>]`)
  2. **Live site & web search checks** (`[directional: web]`)
  3. **Built-in repo auditors** (`audit-site.py`, `schema-tool.py`, `audit-price-drift.py`, `audit-skills.py`) (`[repo: <path>]`)
- **Rule:** Never invent or estimate search volume, keyword difficulty, CPC, or backlink counts without a live data tool; report `unknown` or use observed GSC impressions instead.
- **Current GSC Export:** [gsc/amyelectric.com-Performance-on-Search-2026-12-14/](gsc/amyelectric.com-Performance-on-Search-2026-12-14/) covering `2026-09-13` to `2026-12-12` (`211` clicks, `40,011` impressions, `0.53%` CTR, `320` pages; `+170.5%` clicks and `+95.2%` impressions vs. the prior `2026-06-04` to `2026-09-03` export). Last-16-month export optional per [gsc/INSTRUCTIONS.md](gsc/INSTRUCTIONS.md).
- **Connected MCP Server:** `cloudflare` only (OpenSEO and DataForSEO MCPs are not exposed in this session).

---

## 8. Standing SEO & Repo Preferences (`preferences`)

- **Public Surface Safety:** `seo-workspace/` is `.assetsignore`d; keep all SEO working notes, CSVs, and reports inside `seo-workspace/`.
- **No Unapproved Production Edits:** Site code changes require branch + PR against `origin/main` and passing the full pre-push gate in `AGENTS.md`.
- **Canonical Guardrails:** Keep `reviewCount` at `87`, keep canonical prices synced with `js/src/05-estimate-data.js` and `scripts/estimate-schema.sql`, preserve `scripts/sync-nav.py` as single nav source, and never re-introduce active Section 30C credit claims.

---

## 9. Research Log (`research_log`)

- **2026-12-08:** Performance & live verification audit ([reports/audit-comparison-2026-12-08.md](reports/audit-comparison-2026-12-08.md)) — Mobile Lighthouse perf avg improved `79.1 -> 87.4`; `0px` mobile horizontal overflow across `26/26` pages; flagged `/get-quote` mobile CLS `0.452` from async CSS loading.
- **2026-12-14:** Full site SEO audit ([reports/seo-audit-2026-12-14.html](reports/seo-audit-2026-12-14.html)) — Verdict: clean `376`-page technical foundation (`0` broken links/images, `0` duplicate titles, valid schema, 30C expired wording fixed on all 40 pages). Top weekly action: claim and publish the 4 staged core citations in [outreach/citations.md](outreach/citations.md).
- **2026-12-14:** `seo-project-setup` refreshed to `origin/main` (`ebd5def4`) baseline with confirmed Q1 2027 goals, exclusions, and local-only data workflow.
- **2026-12-14:** Applied all 5 code-actionable fixes from [reports/seo-audit-2026-12-14.html](reports/seo-audit-2026-12-14.html) in working tree (pending commit/PR): narrowed `/blog/emergency-electrician-los-angeles` to safety/cost guide linking to `/emergency-electrician-los-angeles` (+ fuse box cost link on hub), enriched 12 EV/panel city pages (Burbank, Van Nuys, Encino, Sherman Oaks, Studio City, Hollywood) with unique local walkthroughs and responsive gallery `<picture>` blocks, linked all 21 isolated blog posts from matching service pages, switched `/get-quote` CSS to synchronous `<link rel="stylesheet">` to remove async CLS, and updated the 3 redirecting links on `/city-los-angeles` and `/blog/los-angeles-home-electrical-safety-guide`.
- **2026-12-14:** Unpacked fresh GSC export ([gsc/amyelectric.com-Performance-on-Search-2026-12-14/](gsc/amyelectric.com-Performance-on-Search-2026-12-14/)) and generated Sept-vs-Dec comparison ([reports/gsc-comparison-2026-12-14.md](reports/gsc-comparison-2026-12-14.md)) plus 9-cluster `keyword-clustering` map ([keywords/gsc-clusters-2026-12-14.md](keywords/gsc-clusters-2026-12-14.md)) — clicks grew `78 -> 211` (`+170.5%`), impressions `20,497 -> 40,011` (`+95.2%`), and flagged `/blog/commercial-electrical-la` (`1,516` impr) vs. `/commercial-electrical` (`266` impr) cannibalization plus `/blog/gfci-afci-protection-la` (`868` impr, pos `8.19`, `1` click) CTR opportunity.
- **2026-12-14:** Applied GSC-driven optimizations in working tree (pending commit/PR): separated `/blog/commercial-electrical-la` (narrowed to LA permits/Title 24/costs guide linking to `/commercial-electrical`, `/contractors-commercial`, `/capability-sheet`), fixed truncated title/meta on `/blog/gfci-afci-protection-la` and tightened `/generator-transfer-switch` CTR (+ top link from `/blog/generator-installation-cost-la`), and eliminated all 10 remaining `/ev-charger-cost` and `/panel-upgrade-cost` short-alias links across `city-burbank`, `city-glendale`, `city-sherman-oaks`, and `city-studio-city` (`0` redirecting internal links remaining site-wide).
- **2026-12-18:** Full site SEO audit ([reports/seo-audit-2026-12-18.html](reports/seo-audit-2026-12-18.html)) at `origin/main` `6b9d604c` — Verdict: healthy `379`-page site (`335` sitemap URLs, `0` broken links/images, `0` duplicate titles, `0` isolated blog posts, `182/182` tests passing, `audit_local_page.py` 14/14 PASS, 3 new regional guides already indexed in Google). Top weekly action remains claiming the 4 owner-only directory listings (BuildZoom live but missing website + EVITP; Yelp HTTP 403 bot block; Apple Business Connect; Bing Places). Surfaced 6 small cleanups: link `/licensed-electrician-los-angeles` (1 inbound, 367 impr), clarify `/200-amp-panel-upgrade` vs `/panel-upgrade`, enrich remaining 17/23 EV and 18/24 panel city pages, align `$350 to $900` summary on `ev-charger-installation.html` (lines 383/797/864) to `$350–$1,200`, tighten `san-fernando-valley-electrician.html` title (65 rendered / 69 raw chars) plus 14 short rewiring titles (8 short metas), and link 4 isolated city pages + fix `blog/adu-electrical-panel-requirements-la.html` breadcrumb trailing slash (lines 79 & 256).
