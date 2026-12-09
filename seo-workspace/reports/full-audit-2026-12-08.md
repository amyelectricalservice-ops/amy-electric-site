# Full-Site Audit Report — amyelectric.com

**Date:** 2026-12-08  
**Live Targets:** `https://amyelectric.com` (Playwright desktop & mobile) and `https://amy-electric-site.a-m-y-electricalservice.workers.dev` (Lighthouse mobile lab audits to avoid apex Bot Fight Mode 403s)  
**Repository Baseline:** Commit `422f8453` (`fix/turnstile-fail-closed-and-preview-stubs`) plus uncommitted local SEO fixes and Turnstile/preview-binding changes  
**Skills & Tools Applied:** `web-perf` (Lighthouse CLI), `webapp-testing` (Playwright Chromium 390×844 & 1440×900), `a11y-debugging`, `seo-technical`, `seo-content`, `seo-geo`, `seo-images`, `seo-local`, `seo-programmatic`, `seo-schema`, `workers-best-practices`, `turnstile-spin`, plus all repository validation scripts.

---

## 1. Lighthouse Mobile Scorecard (7 Pages on `workers.dev`)

| Page | Perf | A11y | BP | SEO* | FCP | LCP | TBT | CLS | Speed Index |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `/` | 87 | 96 | 96 | 69* | 1.4 s | 1.7 s | **470 ms** | 0.043 | 2.1 s |
| `/ev-charger-installation` | 93 | 96 | 96 | 69* | 2.1 s | **2.6 s** | 150 ms | 0 | 2.1 s |
| `/panel-upgrade` | 93 | 96 | 96 | 69* | 1.9 s | 2.2 s | 250 ms | 0 | 1.9 s |
| `/emergency-electrician-los-angeles` | **66** | 100 | 96 | 69* | 1.9 s | 1.9 s | **1,020 ms** | **0.205** | 1.9 s |
| `/gallery` | 88 | 100 | 96 | 69* | 2.0 s | **2.8 s** | **290 ms** | 0 | 2.1 s |
| `/book` | **61** | 100 | 96 | 66* | 1.9 s | 2.2 s | **650 ms** | **0.448** | 1.9 s |
| `/get-quote` | **66** | 100 | 96 | 66* | 1.9 s | **3.6 s** | **1,030 ms** | 0.002 | 1.9 s |

> **\*Notes on `workers.dev` artifacts (not production bugs):**
> - **SEO 66/69:** Every audited page failed only `is-crawlable` because `workers.dev` intentionally sends `x-robots-tag: noindex` (preventing duplicate indexing of the staging/workers subdomain).
> - **BP 96 & `errors-in-console`:** Every page logged one 404 for `/cdn-cgi/rum` because the Cloudflare Web Analytics RUM pipeline does not run on `workers.dev`. Playwright on apex `https://amyelectric.com` confirmed **0 console errors** and **0 failed network requests (4xx/5xx)**.

---

## 2. Playwright Live Browser Audit (`https://amyelectric.com`)

Tested 10 pages on both **Mobile (`390×844`)** and **Desktop (`1440×900`)**: `/`, `/ev-charger-installation`, `/panel-upgrade`, `/emergency-electrician-los-angeles`, `/gallery`, `/book`, `/get-quote`, `/contact`, `/city-sherman-oaks`, and `/case-studies/`, plus a **16-page mobile horizontal overflow sweep**.

### Passing Checks (10/10 Pages, Mobile & Desktop)
- **HTTP & Runtime:** All 10 pages returned `200`, **0 console errors**, **0 uncaught page errors**, **0 failed network requests (4xx/5xx)**.
- **DOM & Semantics:** **0 broken images**, **0 duplicate IDs**, **0 heading hierarchy skips**, **0 orphaned form inputs**, **0 `<div onclick>` / `<span onclick>` widgets**, all semantic landmarks (`header`, `nav`, `main`, `footer`) present.
- **Interactive Flows (Mobile 390px):**
  - `/` hamburger menu visible and opens `nav.main-nav.open`; mobile `.sticky-bar` visible.
  - `/get-quote` wizard renders 5 service option cards with geo-personalization active.
  - `/book` renders 10 visible form controls.
  - `/gallery` renders 9 filter chips and 37 initial gallery images cleanly.
- **Desktop 1440px:** 0px horizontal overflow across all 10 pages; 0 small tap targets.

### Failures Caught by Playwright & Lighthouse
1. **`/panel-upgrade` — 73px Mobile Horizontal Overflow (390px viewport):**
   - `div.prose` (and children `.section-label`, `h2`, `p`, `.expert-quote`) measured `415px` wide with right edge at `463px` on a `390px` viewport.
   - Lighthouse also flagged `target-size` on `/panel-upgrade`: `section#estimate > div.wrap > form#quick-form > button.btn` (`"partially obscured"`).
   - All other 15 pages in the 16-page mobile overflow sweep (`/whole-home-rewiring`, `/tesla-charger-installation`, `/residential-electrician`, `/commercial-electrical`, `/contractors-commercial`, `/lighting-installation`, `/electrical-repair`, `/same-day-electrical-repair`, `/adu-electrical`, `/ladwp-electrical-guide`, `/ladwp-meter-spot-service-release`, `/reviews`, `/blog/`, `/blog/whole-home-rewiring-guide`, `/blog/california-electrical-code-changes-2026`, plus 9 of the 10 core pages) measured **0px overflow**.
2. **`/ev-charger-installation` — Severe Color Contrast Failure (`1.22:1`):**
   - Lighthouse `color-contrast` failed (`A11y: 96`) on `div.wrap > div > a.related-card > span` (`<span style="font-size:12px;color:var(--gray);">`, lines 825–848): `#98a6b8` gray text on `#f5a623` gold background yields **1.22:1** (minimum required is **4.5:1**).
3. **`/book` (CLS `0.448`) & `/emergency-electrician-los-angeles` (CLS `0.205`):**
   - `/book` recorded 4 shifts: `body > main#main-content` (`0.4085`) + `body > main#main-content > div.sticky-bar` (`0.0389`, web font `SourceSerif4-400.woff2`) + hamburger `<span>` font shifts (`BarlowCondensed-600.woff2`). Note that `.sticky-bar` is nested inside `<main id="main-content">` on `/book`!
   - `/emergency-electrician-los-angeles` recorded 3 shifts led by `body > main#main-content` (`0.2050`).
4. **Mobile Tap Targets Under 44px (`a11y-debugging` / Lighthouse `target-size`):**
   - `/` (Lighthouse `target-size` fail, A11y 96): `div.trust-band-grid > div > p > a` (`<a href="tel:18183025614">`, `85.4px × 17px`).
   - `/case-studies/`: 15 links under 44px height on mobile (`READ CASE STUDY →` at `262×28px`, card title links at `257×26px`).
   - `/emergency-electrician-los-angeles`: mobile phone CTA link `(818) 302-5614` at `153×34px`.
   - `/book`: Flatpickr month `<select>` (`118×28px`) and year `<input>` (`60×26px`).
5. **Turnstile Widget Absence (`ts=0`):**
   - Zero `.cf-turnstile` or `[data-sitekey]` elements rendered on all 10 live pages, while the uncommitted `contact-handler.js` change enforces fail-closed Turnstile verification whenever `env.TURNSTILE_SECRET_KEY` is configured.

---

## 3. All-Skills Codebase & Architecture Audit

### A. `turnstile-spin` & `workers-best-practices`
- **P0 Deployment Blocker (`contact-handler.js`):** Uncommitted diff on `fix/turnstile-fail-closed-and-preview-stubs` returns `400 CAPTCHA verification required. Please try again.` if `env.TURNSTILE_SECRET_KEY` is set and `cf-turnstile-response` is missing. Because no HTML page currently includes the Turnstile client widget (`https://challenges.cloudflare.com/turnstile/v0/api.js` + `.cf-turnstile`), setting `TURNSTILE_SECRET_KEY` in production would reject 100% of form leads until Turnstile is rendered in client forms (or left unset until wired).
- **`wrangler.jsonc` & Worker runtime:**
  - `observability.enabled: true` and `observability.traces.enabled: true` (`head_sampling_rate: 0.1`) are properly configured.
  - `send_email` binding `EMAIL` and preview stubs (`d1_databases`, `r2_buckets`, `ai`, `images`) are wired.
  - `compatibility_date` is `2026-10-14` (recent; optional bump to `2026-12-08` after verifying compatibility flags).
  - `Math.random()` appears in `worker.js:176`, `contact-handler.js:112`, and `js/src/03-forms.js:18` only as a fallback when `crypto.randomUUID()` is unavailable; safe in Cloudflare Workers.

### B. `web-perf` & `seo-images`
- **Third-Party Main-Thread Blocking (`gtag.js`):**
  - `https://www.googletagmanager.com/gtag/js?id=G-QVSNBR7PTS` accounted for **1,042 ms scripting / 1,148 ms total** on `/emergency-electrician-los-angeles` and **75–78 KiB unused JS** across all 7 audited pages, driving mobile TBT to **470 ms** (`/`), **650 ms** (`/book`), **1,020 ms** (`/emergency-electrician-los-angeles`), and **1,030 ms** (`/get-quote`). Deferring `gtag.js` script injection until `load` / idle / first user interaction (while keeping `window.dataLayer` buffered in `<head>`) cuts mobile TBT across all 376 pages without losing events.
- **Render-Blocking CSS on `/get-quote` (LCP `3.6 s`):**
  - `css/lead-form.min.css` (`3,357` bytes) added **579 ms** critical-path render-blocking latency (`render-blocking-insight`), pushing `/get-quote` LCP to `3.6 s`. Inlining those 3.3 KiB directly into `get-quote.html` (or loading async like `style.min.css`) removes the block.
  - Note: `/get-quote` also fails `bf-cache` (3 reasons) due to `Cache-Control: private, no-store` from edge city personalization.
- **Responsive Image Sizing (`seo-images`):**
  - On `/gallery`, `/ev-charger-installation`, and `/panel-upgrade`, `.inline-project-photo > picture > img` and gallery cards downloaded `800w` WebP files (~`82–84 KiB`) on a mobile viewport instead of `400w` variants, costing **177 KiB** on `/gallery` (LCP `2.8 s`), **114 KiB** on `/panel-upgrade`, and **82 KiB** on `/ev-charger-installation`.
  - Repository-wide image hygiene is strong: `2,227` files in `img/`, **0 > 500 KB** (`188` files > 200 KB, max `365.3 KB` JPEG / `327.4 KB` WebP), **0** hero images with `loading="lazy"`, **0** `<img>` missing `width`/`height`, and **0** alt-text length violations (`<10` or `>125` chars).

### C. `seo-content` (E-E-A-T & Factual / CSLB Compliance)
- **P0 Factual / CSLB Compliance Gap:** Per CSLB #981578 public records (`AGENTS.md`), AMY Electric is **workers' compensation exempt** (no employees). Yet three live indexable pages still state AMY Electric carries Workers' Compensation:
  1. `index.html` line 1047: `<p>General Liability &amp; Workers' Comp</p>` inside `.trust-band-grid`
  2. `capability-sheet.html`: `<li>General Liability &amp; Workers' Compensation — COI issued on request</li>`
  3. `case-studies/small-commercial-lighting-refresh.html`: body copy and FAQ/JSON-LD claiming AMY Electric carries workers' compensation coverage
  *(Plus 8 `noindex` `lighting-installation-*.html` pages with `"carries general liability plus workers compensation insurance"`.)*
- **Content Depth & Structure:**
  - **0** blog posts under 800 words; **0** heading skips inside `<main>`; **0** FAQ sync defects (`scripts/audit-faq-sync.py`).
  - 10 city gallery pages (`gallery-*.html`) have 378–488 main words and `capability-sheet.html` has 315 main words (functional/reference pages).

### D. `seo-programmatic` & `seo-local`
Measured 5-gram unique content across `<main>` (excluding nav, footer, and forms):

| Page Group | Indexable Count | Min Unique % | Median Unique % | Avg Unique % | `<40%` Warning | `<30%` Hard Stop |
|---|---:|---:|---:|---:|---:|---:|
| `city-*.html` | 109 | 17.4% | **27.0%** | 28.6% | **106 / 109** | **74 / 109** |
| `ev-charger-installation-*.html` | 23 | 19.8% | **24.2%** | 28.8% | **20 / 23** | **15 / 23** |
| `panel-upgrade-*.html` | 24 | 19.6% | **23.7%** | 31.0% | **19 / 24** | **15 / 24** |
| `whole-home-rewiring-*.html` | 16 | 21.2% | **27.0%** | 26.2% | **16 / 16** | **15 / 16** |

- Lowest-uniqueness city pages (`city-west-hills.html` 17.4%, `city-west-covina.html` 17.7%, `city-north-hills.html` 19.1%, `city-sawtelle.html` 19.6%, `city-granada-hills.html` 21.3%) share heavy boilerplate across outer areas.
- Off-site citations: 4 core listings (Yelp, Apple Business Connect, Bing Places, BuildZoom) remain staged in `seo-workspace/outreach/citations.md`.

### E. `seo-technical`, `seo-geo`, & `seo-schema` (Passing Baseline)
- `audit-site.py`: **376** production HTML pages, **0 issues**.
- `schema-tool.py validate`: **All pages pass validation**.
- `audit-price-drift.py --strict`: **0 flagged** EV or 200A panel price discrepancies.
- `audit-faq-sync.py`: **0 defects**.
- `sync-nav.py --check`: **NAV OK** across all 382 pages.
- AI / GEO infrastructure intact: `rsl.json` (233 B), `llms.txt` (10.4 KB), `llms-full.txt` (13.0 KB), `.well-known/mcp/server-card.json` (1.0 KB), and `robots.txt` explicitly permits AI search crawlers.

---

## 4. Prioritized Improvement Roadmap

### P0 — Fix Immediately (Safety, Compliance, Broken Layout / Contrast / CLS)
1. **Resolve Turnstile Fail-Closed Mismatch:** Before deploying `contact-handler.js`, either add client-side Turnstile widgets to all forms (per `turnstile-spin`) or confirm `TURNSTILE_SECRET_KEY` is unset in Cloudflare Secrets until client widgets ship.
2. **Remove Remaining Workers' Comp Claims:** Update `index.html:L1047`, `capability-sheet.html`, `case-studies/small-commercial-lighting-refresh.html` (and the 8 `noindex` `lighting-installation-*.html` pages) to reflect CSLB #981578's active $25k contractor bond, general liability coverage, and CSLB workers' comp exempt status.
3. **Fix `/panel-upgrade` 73px Mobile Overflow & Obscured Submit Button:** Constrain `div.prose` / wide elements on mobile (`max-width: 100%; overflow-wrap: break-word`) and fix the element overlapping `#quick-form > button.btn`.
4. **Fix `/ev-charger-installation` Contrast (`1.22:1`):** Change `.related-card > span` (lines 825–848 and any matching CSS/pages) so gray text never sits directly on `#f5a623` gold; use high-contrast text (`>= 4.5:1`).
5. **Fix `/book` CLS (`0.448`) & `/emergency-electrician-los-angeles` CLS (`0.205`):** Move `.sticky-bar` outside `<main>` on `book.html` (and check other pages), reserve vertical space for the booking/calendar container before Flatpickr initializes, and align emergency hero/font fallback dimensions.

### P1 — High-Impact Performance & Mobile UX (1 Week)
6. **Defer `gtag.js` Injection in `worker.js`:** Buffer `dataLayer` immediately in `<head>` and load `googletagmanager.com/gtag/js` on `load` / `requestIdleCallback` / first pointer/key interaction to recover ~500–900 ms mobile TBT across all 376 pages.
7. **Eliminate `/get-quote` Render-Blocking CSS (`579 ms` / LCP `3.6 s`):** Inline `css/lead-form.min.css` (`3.3 KiB`) or load it non-blocking with inline step-1 critical rules.
8. **Tune `sizes`/`srcset` on `.inline-project-photo` & `/gallery` Cards:** Ensure 390–412px mobile viewports pick `400w` WebP variants instead of `800w` (saves 82–177 KiB on `/ev-charger-installation`, `/panel-upgrade`, and `/gallery`).
9. **Fix Mobile Tap Targets (`>= 44×44` / `48×48`):** Increase clickable hit area on `/` `.trust-band-grid` link (`85×17px`), `/case-studies/` CTA links (`262×28px`), and `/emergency-electrician-los-angeles` phone link (`153×34px`).

### P2 — Strategic SEO & Programmatic Quality (2–4 Weeks)
10. **Programmatic Uniqueness Cleanup (`city-*.html` & Geo-Service Pages):** De-index/consolidate low-uniqueness (<25%) outer city pages that have zero Search Console impressions, and deepen the top 16 core LA/Valley pages past 45–60% unique content with city-specific photos, permit office rules, and housing stock notes.
11. **Off-Site Local & GEO Authority:** Publish the 4 staged directory profiles in `seo-workspace/outreach/citations.md`, maintain steady Google review cadence (<18 days between reviews), and export fresh 90-day Search Console CSVs.
