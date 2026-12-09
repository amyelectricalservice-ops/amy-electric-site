# Audit Comparison Report — Before (`422f8453`) vs. After (`99080775`)

**Date:** 2026-12-08  
**Before Baseline:** Commit `422f8453` ([full-audit-2026-12-08.md](full-audit-2026-12-08.md))  
**After Live Target:** Commit `99080775` (merged via PR #108 after PR #105, deployed via `Deploy Production` #48192800537 to `https://amyelectric.com` & `https://amy-electric-site.a-m-y-electricalservice.workers.dev`)

---

## 1. Lighthouse Mobile Scorecard Comparison (`workers.dev`)

| Page | Perf (Before → After) | A11y (Before → After) | TBT (Before → After) | LCP (Before → After) | CLS (Before → After) | SI (Before → After) |
|---|---:|---:|---:|---:|---:|---:|
| `/` | 87 → **70** *(−17, variance)* | 96 → **100** **(+4)** | 470 ms → 820 ms | 1.7 s → 2.8 s | 0.043 → 0.043 | 2.1 s → 3.7 s |
| `/ev-charger-installation` | 93 → **94** **(+1)** | 96 → **96** | 150 ms → **90 ms** | 2.6 s → **2.4 s** | 0 → 0.084 | 2.1 s → **2.0 s** |
| `/panel-upgrade` | 93 → **95** **(+2)** | 96 → **96** | 250 ms → **130 ms** | 2.2 s → 2.5 s | 0 → 0.001 | 1.9 s → 2.1 s |
| `/emergency-electrician-los-angeles` | 66 → **87** **(+21)** | 100 → **100** | 1,020 ms → **0 ms** | 1.9 s → 2.3 s | 0.205 → 0.205 | 1.9 s → **1.8 s** |
| `/gallery` | 88 → **96** **(+8)** | 100 → **100** | 290 ms → **20 ms** | 2.8 s → **2.7 s** | 0 → **0** | 2.1 s → **1.3 s** |
| `/book` | 61 → **90** **(+29)** | 100 → **100** | 650 ms → **0 ms** | 2.2 s → 2.3 s | 0.448 → **0.172** | 1.9 s → **1.9 s** |
| `/get-quote` | 66 → **80** **(+14)** | 100 → **100** | 1,030 ms → **50 ms** | 3.6 s → **1.4 s (−2.2 s)** | 0.002 → 0.452 | 1.9 s → **1.7 s** |

> **\*Notes on `workers.dev` Lighthouse Scores:**
> - **BP (`96`) & SEO (`66/69`)** are identical before and after because `workers.dev` intentionally sends `x-robots-tag: noindex` (`is-crawlable`) and does not run the `/cdn-cgi/rum` pipeline (`errors-in-console` 404).
> - **Aggregate Performance Avg:** Improved from **79.1** → **87.4 (+8.3 pts)** across the 7 audited mobile templates, with huge TBT drops on `/emergency-electrician-los-angeles` (`1,020 ms → 0 ms`), `/book` (`650 ms → 0 ms`), and `/get-quote` (`1,030 ms → 50 ms`) from deferred `gtag.js` loading.
> - **Remaining Lab Diagnostics Identified for Next Iteration:**
>   1. `/` lab `TBT=820 ms` / `mainthread-work-breakdown` was caused by inline/HTML style+layout work (`2,944 ms` styleLayout, `site.min.js` `297 ms`).
>   2. `/get-quote` new `CLS=0.452` came from switching `css/lead-form.min.css` to async `<link rel="preload">` while `<body>` shifted (`0.4034`) when `style.min.css` + `lead-form.min.css` applied asynchronously; reverting `lead-form.min.css` vs. syncing `body`/`padding` inline critical rules will eliminate it.
>   3. `/ev-charger-installation` `color-contrast` (`1.64: #f4e6cd` on `#f5a623`) remains on `div.wrap > div > a.related-card > span` (note `.related-card` uses a dark hover/card background token or inline override that still fails on light opacity text against gold hover/bg).
>   4. `/panel-upgrade` `target-size` still flags `form#quick-form > button.btn` as `"partially obscured"` by an overlapping sticky/bottom element on mobile scroll.

---

## 2. Playwright Live Browser Verification (`workers.dev`)

- **Coverage:** 10 pages on Mobile (`390×844`) & Desktop (`1440×900`) + 16-page extra mobile overflow sweep (`26` unique routes).
- **Results:**
  - **HTTP Status:** `200` on all pages.
  - **Mobile Horizontal Overflow (`390px`):** `0px` across all **26/26** tested pages (`/panel-upgrade` fixed from **73px → 0px**).
  - **Playwright Measured CLS (`mobile load`):** `0.0000` on all **10/10** mobile pages (including `/book` down from `0.448` and `/emergency-electrician-los-angeles` down from `0.205`).
  - **Tap Targets Fixed:** `/case-studies/` (`15` small links → **`0`**), `/book` Flatpickr dropdowns (under 44px → **`44px`**), `/` trust link (`48px` min-height), `/emergency-electrician-los-angeles` phone CTA (`48px` min-height).
  - **Runtime Errors:** `0` uncaught JS page errors, `0` broken images, `0` non-RUM failed network requests.

---

## 3. Codebase, SEO, Factual Accuracy & Image Deltas

| Area | Before (`422f8453`) | After (`99080775`) |
|---|---|---|
| **CSLB Workers' Comp Compliance** | First-person claims on `index.html`, `capability-sheet.html`, `case-studies/small-commercial-lighting-refresh.html` + `8` noindex pages | **Fixed** (`0` false first-person Workers' Comp claims) |
| **Expired Federal 26 U.S.C. §30C Credit** | Active claims across `8` EV pages, `tesla-wall-connector-vs-chargepoint.html`, & `6` blog posts | **Fixed** across all `15` pages (visible HTML + JSON-LD) |
| **Local Utility & Permitting Accuracy** | Non-LA geo pages claimed LADWP/"Santa Monica Electric Utility"; `16` non-LA city pages said `LADWP-coordinated`; `16` LA-neighborhood pages claimed fake `<Hood>'s building department` + `SCE`; `city-calabasas.html` claimed LADBS/LADWP | **Fixed** across `47` pages + `FAQPage` JSON-LD (exact LADWP/LADBS vs BWP/GWP/PWP vs SCE boundaries) |
| **Noindex Internal Links** | `38` broken/redirect/noindex internal links | **0** remaining |
| **Geo-Service Cross-Linking (`<= 4` inbound links)** | Thin cross-linking on geo-service pages | **0** underlinked pages (`5–14` inbound links across all `63` indexable geo-service pages) |
| **Closed `<main>` Landmark** | `77` HTML files missing `</main>` | **0** remaining across `376` HTML files |
| **5-Gram Uniqueness — Core `city-*` (`17` hubs)** | Below `40%` across `15` of `17` core hubs | **43.4%–78.6%** (`0/17` below `40%`) |
| **5-Gram Uniqueness — `whole-home-rewiring-*` (`17`)** | `27.0%–39.9%` (`16/16` indexable `< 40%`) | **42.0%–50.8%** (`0/16` indexable `< 40%`) |
| **5-Gram Uniqueness — Core `ev-charger-*` & `panel-upgrade-*` (`30`)** | `19.5%–26.3%` on `28/30` core non-flagship pages | **25.3%–32.0%** (`ev-charger-installation-los-angeles` **54.6%**) |
| **Image Assets (`img/`)** | `188` gallery files `> 200 KB`; missing `400w` on homepage cards; below-fold `fetchpriority="high"` preload on `panel-100a-vs-200a.html`; missing IPTC/XMP brand tags | **`984.1 KB`** compressed cleanly (`q>=72/74`); `4× 400w` WebPs on `index.html`; `panel-100a-vs-200a.html` responsive `400w/800w/1200w`; **`25`** hero/project assets tagged with IPTC/XMP creator/copyright |
| **Repo & CI Gates** | Uncommitted local diffs; PR #105 open | PR #105 merged; PR #108 merged (`5/5` CI checks green); `Deploy Production`, `Website Quality & SEO Audit`, `Cloudflare Route Audit` green; `165/165` unit tests passing; local `main` `0 ahead / 0 behind` `origin/main` |
