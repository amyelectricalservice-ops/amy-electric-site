# AI-SEO (GEO) & JSON-LD Schema Audit — AMY Electric

> **Stack clarification:** This repository is **NOT Astro**. It is a vanilla static HTML/CSS/JS site (no framework, no site build step) served by Cloudflare **Workers + Assets** (`amy-electric-site` in `wrangler.jsonc`). All findings below were measured directly against the repository's flat HTML files and Python audit scripts on the current working tree.

> **Read-only audit:** No HTML, CSS, JS, or script files were modified to produce this report.

---

## 1. Executive Summary

Technical SEO and baseline JSON-LD validity are **green**: `schema-tool.py validate` reports all pages passing with zero parse errors, `audit-site.py` reports **0 issues across 379 production HTML pages**, `robots.txt` explicitly permits AI search crawlers, and `llms.txt` / `llms-full.txt` are live and current.

The main gaps are **not** broken markup — they are **coverage gaps for direct AI answer extraction (GEO)** and **missing `Service` / pricing schema** across high-intent money pages:

| Area | Status | Key Finding |
| --- | --- | --- |
| Baseline validation (`schema-tool.py` / `audit-site.py`) | Pass | 0 validation errors, 0 broken links/images, 0 title/meta issues across 379 production pages |
| AI crawler access (`robots.txt` + `llms.txt`) | Strong | Allows `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`; blocks `CCBot`, `Bytespider`, `cohere-ai` |
| `Electrician` & `BreadcrumbList` JSON-LD | Complete | 380 / 380 HTML files (incl. `templates/city-page-template.html`) |
| `FAQPage` JSON-LD | Strong | 357 / 380 files (**112/112** `city-*.html`, **65/65** geo-service); missing on `contractors-commercial.html` and `services.html` |
| `Service` JSON-LD | **Gap** | **175 / 380** files; **205 pages** have business schema without `Service`. Missing on **49/81 indexable `city-*.html`** (60%) and **16/63 indexable geo-service** pages |
| `.quick-answer` direct-answer blocks | **Gap** | **130 / 380** files. Missing on `index.html`, **17/17 `whole-home-rewiring-*.html`**, **36/81 indexable `city-*.html`**, **13 core service/hub pages**, and **72/86 indexable `blog/*.html`** |
| Question-style `<h2>`/`<h3>` headings | **Mixed** | Strong on `blog/` (93/94 pages) and geo-service (65/65 have 1 question H2); weak on indexable `city-*.html` (**32/81** = 40%) and several core guides |
| Section 30C compliance | Pass | **0** HTML pages mention `30C` without `expir` or `ended` |

---

## 2. Repo Tool Results (Live Working Tree)

### `python3 scripts/schema-tool.py validate`
```text
All pages pass validation.
```
- **JSON-LD parse errors:** `0`
- **Pages with no JSON-LD:** `0`

### `python3 scripts/audit-site.py`
```text
Total production HTML pages: 379
Pages missing from sitemap: 0
Sitemap URLs not self-canonical: 0
Pages missing site.min.js: 0
Pages missing sticky mobile bar: 0
Pages with meta description issues: 0
Pages with title tag issues: 0
Pages missing </head>: 0
Pages with picture/source markup issues: 0
Pages with honeypot aria-hidden issues: 0
Broken internal links: 0
Broken image references: 0

AUDIT OK — 0 issues.
```

### Crawl & AI Surface Files
- `sitemap.xml`: **307 `<loc>` URLs** (100,072 bytes).
- `robots.txt`: Allows `GPTBot`, `OAI-SearchBot`, `ChatGPT-User`, `ClaudeBot`, `PerplexityBot`, `anthropic-ai`, `Google-Extended`, `Applebot-Extended`, `Meta-ExternalAgent`, `Meta-ExternalFetcher`; disallows `CCBot`, `Bytespider`, `cohere-ai`; declares `Content-Signal: ai-train=no, search=yes, ai-input=yes` and `Sitemap: https://amyelectric.com/sitemap.xml`.
- `llms.txt`: Present (10,278 bytes, dated `2026-12-07`).
- `llms-full.txt`: Present (13,011 bytes).
- Edge fallback (`worker.js`, `injectSchema()`): Injects `DEFAULT_ELECTRICIAN_SCHEMA` only if HTML lacks `"@type": "Electrician|LocalBusiness|HomeAndConstructionBusiness|GeneralContractor"`. It does **not** inject `Service`, `Offer`, or `FAQPage` schema.

> **Doc drift observed (verify before relying on older notes):**
> - `llms.txt` line 48 says *"109 city and neighborhood pages"*; the working tree has **112** `city-*.html` files (**81 indexable**, **31 `noindex`**).
> - `AGENTS.md` still notes **333** sitemap URLs and 3 `noindex` cities; the current working tree has **307** sitemap URLs and **72 total `noindex` HTML files** (31 `city-*.html`, 8 `commercial-electrical-*`, 8 `lighting-installation-*`, 7 `electrician-*` aliases, 8 `blog/*`, 2 geo-service, and 8 misc/utility pages).

---

## 3. JSON-LD Schema Coverage

All counts below come from parsing every `<script type="application/ld+json">` block across **380 HTML files** (the 379 production pages plus `templates/city-page-template.html`).

### Site-Wide `@type` Counts
| `@type` | Pages | Notes |
| --- | ---: | --- |
| `Electrician` | 380 | 100% coverage |
| `BreadcrumbList` | 380 | 100% coverage |
| `SpeakableSpecification` | 369 | 97% coverage |
| `FAQPage` | 357 | 94% coverage |
| `WebPage` | 345 | 91% coverage |
| `AggregateRating` | 257 | 68% coverage |
| `Service` | **175** | **46% coverage** (`offers`/`hasOfferCatalog`: **109**, `areaServed`: **114**, `provider`: **114**) |
| `Offer` | 169 | 44% coverage |
| `LocalBusiness` | 116 | 31% coverage |
| `OfferCatalog` | 97 | 26% coverage |
| `BlogPosting` | 93 | 93 / 94 blog files |
| `WebSite` | 19 | Homepage + select hubs |
| `PriceSpecification` | 19 | Used on a small subset of pricing offers |
| `Article` | 10 | 8 case studies + 2 blog posts |
| `ElectricalContractor` | 5 | 4 city pages + 1 blog post |
| `HowTo` | 4 | `ev-charger-installation.html`, `panel-upgrade.html`, `whole-home-rewiring.html`, 1 blog post |

### Breakdown by Page Category
| Category | Files | `Electrician` | `LocalBusiness` | `Service` | `FAQPage` | `.quick-answer` | Pages w/ Q `<h2>` | Total `<h2>` (Q) | Total `<h3>` (Q) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `homepage` (`index.html`) | 1 | 1 | 0 | 1* | 1 | **0** | 1 | 8 (1) | 25 (1) |
| `core-service` (`ev-charger-installation-los-angeles.html`, `noindex`) | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 7 (1) | 7 (0) |
| `core-or-other` (hubs, services, galleries, utility pages) | 91 | 91 | 67 | 61 | 74 | 30 | 77 | 683 (126) | 800 (8) |
| `city` (`city-*.html`) | 112 | 112 | 0 | **63** | 112 | **45** | **63** | 672 (64) | 1,151 (2) |
| `geo-service` (`ev-charger-installation-*`, `panel-upgrade-*`, `whole-home-rewiring-*`) | 65 | 65 | 48 | **49** | 65 | **32** | 65 | 458 (65) | 329 (1) |
| `blog` (`blog/*.html`) | 94 | 94 | 0 | 0 | 93 | **14** | 93 | 880 (289) | 777 (22) |
| `case-study` (`case-studies/*.html`) | 9 | 9 | 0 | 0 | 8 | 8 | 9 | 73 (22) | 0 (0) |
| `alias` (`electrician-*.html`, `noindex`) | 7 | 7 | 0 | 0 | 3 | 0 | 7 | 45 (10) | 17 (0) |

\* On `index.html`, `Service` appears inside `Electrician.hasOfferCatalog.itemListElement` (14 `Service` items), without nested `Offer`/`priceSpecification` objects.

### Indexable vs. `noindex` Split (Key Templates)
| Group | Total | Indexable | Indexable w/ `Service` | Indexable w/ `FAQPage` | Indexable w/ `.quick-answer` | Indexable w/ Q `<h2>` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `city-*.html` | 112 | **81** | **32 / 81** (40%) | 81 / 81 (100%) | **45 / 81** (56%) | **32 / 81** (40%) |
| `geo-service` | 65 | **63** | **47 / 63** (75%) | 63 / 63 (100%) | **31 / 63** (49%) | 63 / 63 (100%) |
| `blog/*.html` | 94 | **86** | 0 / 86 (informational) | 85–86 | **14 / 86** (16%) | ~85 / 86 |

---

## 4. Direct AI Answer Extraction (GEO) Gaps

### Gap A: Missing `Service` JSON-LD on Indexable Money Pages
1. **49 of 81 indexable `city-*.html` pages (60%) lack `Service` JSON-LD:**
   `city-agoura-hills.html`, `city-alhambra.html`, `city-arcadia.html`, `city-bellflower.html`, `city-beverly-hills.html`, `city-calabasas.html`, `city-canoga-park.html`, `city-carson.html`, `city-century-city.html`, `city-chatsworth.html`, `city-covina.html`, `city-culver-city.html`, `city-downey.html`, `city-el-monte.html`, `city-encino.html`, `city-gardena.html`, `city-granada-hills.html`, `city-hawthorne.html`, `city-hollywood.html`, `city-inglewood.html`, `city-la-crescenta.html`, `city-long-beach.html`, `city-los-angeles.html`, `city-manhattan-beach.html`, `city-monrovia.html`, `city-north-hills.html`, `city-north-hollywood.html`, `city-northridge.html`, `city-oak-park.html`, `city-pacific-palisades.html`, `city-pasadena.html`, `city-porter-ranch.html`, `city-redondo-beach.html`, `city-reseda.html`, `city-san-fernando.html`, `city-santa-clarita.html`, `city-santa-monica.html`, `city-simi-valley.html`, `city-tarzana.html`, `city-thousand-oaks.html`, `city-torrance.html`, `city-van-nuys.html`, `city-west-covina.html`, `city-west-hills.html`, `city-west-hollywood.html`, `city-west-la.html`, `city-westlake-village.html`, `city-winnetka.html`, `city-woodland-hills.html`.
   *(Ironically, all 31 `noindex` city pages already carry `Service` schema.)*
2. **16 of 63 indexable `geo-service` pages lack `Service` JSON-LD** (the 8 non-LADWP/South Bay expansion cities for both EV and panel):
   - `ev-charger-installation-{alhambra,bellflower,downey,inglewood,long-beach,redondo-beach,santa-clarita,torrance}.html`
   - `panel-upgrade-{alhambra,bellflower,downey,inglewood,long-beach,redondo-beach,santa-clarita,torrance}.html`
3. **High-intent core pages missing `Service` JSON-LD:**
   - `multi-unit-hoa-ev-charging-los-angeles.html`
   - `commercial-ev-fleet-charging.html`
   - `ev-charger-vs-panel-upgrade.html`
   - `services.html`
   - `san-fernando-valley-electrician.html`
4. **Incomplete `Service` properties:** Of the 175 pages that *do* have `Service`, **66 lack `offers`/`hasOfferCatalog`** and **61 lack `areaServed`/`provider`**.

### Gap B: Missing `.quick-answer` Extractable Summary Blocks
Only **130 of 380** HTML files include a `.quick-answer` block for concise 40–60 word AI citations:
- **Homepage:** `index.html` has **0** `.quick-answer` blocks.
- **Core service & commercial pages missing `.quick-answer`:**
  - `tesla-charger-installation.html`
  - `whole-home-rewiring.html`
  - `electrical-repair.html`
  - `electrical-troubleshooting.html`
  - `lighting-installation.html`
  - `recessed-lighting-installation.html`
  - `surge-protection.html`
  - `generator-installation.html`
  - `commercial-ev-fleet-charging.html`
  - `ev-charger-vs-panel-upgrade.html`
  - `get-quote.html`, `services.html`, `san-fernando-valley-electrician.html`
- **All 17 `whole-home-rewiring-*.html` pages (0/17)** lack `.quick-answer`.
- **16 indexable EV/panel geo-service pages** (same 8 cities listed in Gap A #2) lack `.quick-answer`.
- **36 of 81 indexable `city-*.html` pages (44%)** lack `.quick-answer` (including `city-alhambra.html`, `city-bel-air.html`, `city-brentwood.html`, `city-downtown-la.html`, `city-echo-park.html`, `city-el-segundo.html`, `city-highland-park.html`, `city-koreatown.html`, `city-long-beach.html`, `city-los-feliz.html`, `city-malibu.html`, `city-redondo-beach.html`, `city-santa-clarita.html`, `city-silver-lake.html`, `city-torrance.html`, `city-westwood.html`, and 20 others).
- **72 of 86 indexable `blog/*.html` pages (84%)** lack `.quick-answer`.

### Gap C: Declarative Headings vs. Question-Style Headings
AI answer engines preferentially extract passage-level answers directly under question-phrased `<h2>`/`<h3>` headings:
- **Indexable `city-*.html`:** Only **32 of 81 (40%)** contain even one question-style `<h2>`, and only **2 question-style `<h3>`s** exist across all 1,151 `<h3>` tags in `city-*.html`.
  - Example contrast: `city-encino.html` uses *"Encino Neighborhoods, Permitting & Electrical Notes"* and *"Encino Estate Remodels, Valley Ranches & LADBS Permitting"* instead of *"How do electrical permits and panel upgrades work in Encino?"*.
  - `city-alhambra.html` uses *"Electrical Help for Alhambra Homes and Businesses"* and *"Electrical Work That Fits Alhambra"*.
- **Core guides with 0 question-style `<h2>`s:** `ladwp-electrical-guide.html`, `multi-unit-hoa-ev-charging-los-angeles.html`, `contact.html`, `get-quote.html`.
- **`index.html`:** Only **1 of 8 `<h2>`s** is question-phrased (the main service/pricing/trust headings are declarative).

### Gap D: Missing `FAQPage` JSON-LD on Conversion Hubs
- `contractors-commercial.html` (B2B lander) has **no `FAQPage`** JSON-LD.
- `services.html` has **no `FAQPage`** JSON-LD.

### Gap E: Utility-Accuracy Spot-Check Note
- All four `SCE_CITIES` (`city-alhambra.html`, `city-bellflower.html`, `city-carson.html`, `city-santa-clarita.html`) reference **SCE**, and all four also contain the string `LADWP` (confirm those mentions are comparative/navigational rather than claiming LADWP rebates apply there).

---

## 5. Prioritized Action Plan

| Priority | Action | Exact Target Files | Effort |
| --- | --- | --- | --- |
| **P0** | Add `Service` JSON-LD (with canonical `Offer` price ranges, `areaServed`, `provider`) to the **16 indexable geo-service pages** missing it | `ev-charger-installation-{alhambra,bellflower,downey,inglewood,long-beach,redondo-beach,santa-clarita,torrance}.html`, `panel-upgrade-{alhambra,bellflower,downey,inglewood,long-beach,redondo-beach,santa-clarita,torrance}.html` | Low (batch script) |
| **P0** | Add `Service` + `Offer` JSON-LD to the **5 missing core service/hub pages** and `FAQPage` JSON-LD to `contractors-commercial.html` & `services.html` | `multi-unit-hoa-ev-charging-los-angeles.html`, `commercial-ev-fleet-charging.html`, `ev-charger-vs-panel-upgrade.html`, `services.html`, `san-fernando-valley-electrician.html`, `contractors-commercial.html` | Low |
| **P1** | Add `.quick-answer` blocks (40–60 words with canonical pricing, C-10 #981578, EVITP #4051604, utility note) to **core service pages** missing them | `tesla-charger-installation.html`, `whole-home-rewiring.html`, `electrical-repair.html`, `electrical-troubleshooting.html`, `lighting-installation.html`, `recessed-lighting-installation.html`, `surge-protection.html`, `generator-installation.html`, `commercial-ev-fleet-charging.html`, `ev-charger-vs-panel-upgrade.html` | Low–Med |
| **P1** | Add `.quick-answer` blocks to all **17 `whole-home-rewiring-*.html`** and the **16 South Bay/SCE EV+panel geo-service pages** | `whole-home-rewiring-*.html` (17 files) + the 16 files from P0 | Med (generator/script) |
| **P1** | Backfill `Service` JSON-LD + `.quick-answer` + 1–2 question-style `<h2>`s on the **49 indexable `city-*.html` pages** missing `Service` (especially top SFV/Westside cities) | `scripts/generate-city-pages.py` → regenerate target `city-*.html` (e.g., `city-encino.html`, `city-los-angeles.html`, `city-santa-monica.html`, `city-beverly-hills.html`, `city-pasadena.html`, `city-woodland-hills.html`, `city-culver-city.html`) | Med |
| **P2** | Add concise `priceSpecification` / `Offer` pricing inside `index.html` `Electrician.hasOfferCatalog.itemListElement` (14 services) and evaluate adding a compact `.quick-answer` summary or question-style `<h2>` above/near the FAQ | `index.html` | Low |
| **P2** | Add `.quick-answer` summary callouts to the top-traffic **indexable `blog/*.html` pages** (72 / 86 currently lack one) | `blog/*.html` (prioritize cost/rebate/permit guides) | Med |
| **P3** | Reconcile stale doc counts and spot-check `LADWP` mentions on the 4 SCE city pages | `llms.txt` (line 48: 109 → 112 city files / 81 indexable), `AGENTS.md` (sitemap URL count 333 → 307), `city-{alhambra,bellflower,carson,santa-clarita}.html` | Low |

---

## 6. Verification Gate After Future Edits

Whenever any of the P0–P3 HTML or generator changes above are implemented, run the repo's pre-push gate:
```bash
python3 scripts/schema-tool.py validate
python3 scripts/audit-site.py
python3 scripts/audit-skills.py
python3 scripts/sync-nav.py --check
node --test scripts/test-*.mjs
bash scripts/lint.sh
```
Never run `scripts/sync-faq-schema.py --apply` (per `AGENTS.md`, it rewrites answer text).
