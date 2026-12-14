# Context Status — AMY Electric SEO Workspace

**Date:** 2026-12-14 · **Baseline:** `origin/main` `ebd5def4` · **Workflow:** `seo-project-setup` (refreshed from 2026-10-24 baseline)  
**Summary:** Workspace structure, durable [project-context.md](../project-context.md), fresh Dec 14 GSC export (`211` clicks / `40,011` impressions, `+170.5%` clicks vs. Sept), comparison report ([gsc-comparison-2026-12-14.md](gsc-comparison-2026-12-14.md)), and keyword-clustering map ([gsc-clusters-2026-12-14.md](../keywords/gsc-clusters-2026-12-14.md)) are all current. Remaining owner-only action: publish the 4 staged directory profiles in [outreach/citations.md](../outreach/citations.md).

---

## 1. `seo-project-setup` Status Checklist

| Step | Status | Notes | Next action |
| :--- | :--- | :--- | :--- |
| 1. Working folder | ✅ Done | `seo-workspace/` active with 7 subfolders, upgraded [README.md](../README.md), and durable [project-context.md](../project-context.md) | None |
| 2. Website scope | ✅ Done | `https://amyelectric.com`, Greater LA, `en-US`, Cloudflare Workers + Assets, `376` live HTML pages, `333` `sitemap.xml` URLs | None |
| 3. Goals | ✅ Done | Q1 2027 default locked: grow qualified LA residential calls/quotes by moving page-2 emergency, EV, and 200A panel queries onto page 1; secondary B2B GC track | None |
| 4. Positioning | ✅ Done | C-10 `#981578`, EVITP `#4051604`, `4.9★` (`87` reviews), upfront canonical pricing, strict utility boundaries, exclusions logged (solar PV, out-of-county, handyman-only, expired 30C) | None |
| 5. OpenSEO MCP check | ⚠️ Not connected | OpenSEO and DataForSEO MCPs are not exposed in this runtime; `cloudflare` MCP is connected. Local-only degradation order (`[gsc: file]` -> `[directional: web]` -> `[repo: path]`) active | Keep local-only mode by default; optionally connect OpenSEO/DataForSEO later |
| 6. GSC export | ✅ Done | Fresh Last-3-month export (`2026-09-13` to `2026-12-12`) unpacked in [gsc/amyelectric.com-Performance-on-Search-2026-12-14/](../gsc/amyelectric.com-Performance-on-Search-2026-12-14/): `211` clicks (`+170.5%`), `40,011` impr (`+95.2%`), `0.53%` CTR, `320` pages | Optional: add Last-16-month export later per [gsc/INSTRUCTIONS.md](../gsc/INSTRUCTIONS.md) |
| 7. Asset inventory | ✅ Done | Refreshed to `origin/main` (`ebd5def4`) baseline below | None |
| 8. Next workflow | ✅ Ready | `keyword-clustering` completed ([gsc-clusters-2026-12-14.md](../keywords/gsc-clusters-2026-12-14.md)). Next: 1) Ship Dec 14 working-tree PR + separate `/blog/commercial-electrical-la` vs. `/commercial-electrical` + lift `/blog/gfci-afci-protection-la` CTR; 2) Owner publishes 4 core citations | Ship PR & address commercial split + GFCI CTR |

---

## 2. MCP & Data-Source Reality Check

- **Available in current runtime:** Local repository files & built-in auditors (`audit-site.py`, `schema-tool.py`, `audit-price-drift.py`, `audit-skills.py`), live HTTP checks on `https://amyelectric.com`, web search, and `cloudflare` MCP.
- **Not connected in current runtime:** OpenSEO MCP (`whoami`, `list_projects`, `get_project_context`, `run_site_audit`, `get_backlinks_overview`, `get_domain_overview`, `research_keywords`) and DataForSEO MCP.
- **Degradation Policy (per [skills-usage.md](../skills-usage.md)):**
  1. First-party GSC CSVs in `seo-workspace/gsc/` (`[gsc: <file>]`)
  2. Live site / web search verification (`[directional: web]`)
  3. Repo facts & built-in scripts (`[repo: <path>]`)
  - Never fabricate search volume, keyword difficulty, CPC, or backlink counts.

---

## 3. Verified Asset Inventory (`origin/main` `ebd5def4`, 2026-12-14)

| Asset | Count | Details & Evidence |
| :--- | ---: | :--- |
| Production HTML pages | 376 | Tracked HTML files on `origin/main` excluding internal/template dirs |
| `sitemap.xml` URLs | 333 | Live at `https://amyelectric.com/sitemap.xml` (`lastmod` through `2026-12-09`) |
| `city-*.html` hubs | 112 | `109` indexable + `3` deliberate `noindex` (`city-edith-norman`, `city-el-sobrante`, `city-health-campadre`) |
| Geo service pages (`ev-*`, `panel-*`, `rewiring-*`, `lighting-*`) | 74 | **63 indexable** (`23` EV charger, `24` panel upgrade, `16` whole-home rewiring) + **11 `noindex`** (`3` `-los-angeles` aliases + `8` `lighting-installation-*`) |
| Blog posts (`blog/*.html`, excl. index) | 91 | **83 indexable** + `8` `noindex`; `21` indexable posts currently have `<= 1` inbound link (from `/blog/`) |
| Case studies (`case-studies/*.html`, excl. index) | 8 | Plus `/case-studies/` index (`older-home-safety-correction`, `sherman-oaks-panel-upgrade`, `glendale-ev-charger`, `winnetka-service-release`, `residential-ev-ready-garage`, `service-panel-capacity-plan`, `multi-unit-ev-subpanel`, `small-commercial-lighting-refresh`) |
| City gallery pages (`gallery-*.html`) | 11 | Plus `/gallery`; `545` redacted gallery photos × 4 variants in `scripts/photo-manifest.csv` |
| Canonical review count | 87 | `4.9★` (`scripts/site_data.py`) |
| Commercial & interactive tools | 5 | `contractors-commercial.html`, `capability-sheet.html`, `ladwp-electrical-guide.html`, `/get-quote` wizard, `/book` scheduler |
| Explicit `_redirects` rules | 84 | Non-wildcard `301` rules (plus `http://`, `www.`, and `*.html` normalization) |

> **Note on older workspace files:** [competitor-landscape.txt](competitor-landscape.txt) (dated `2026-06-03`) and [improvement-plan-2026-10-13.md](improvement-plan-2026-10-13.md) reflect much earlier site states. Use [project-context.md](../project-context.md) and this file for current AMY Electric counts and shipped status.

---

## 4. Recommended Next Workflow

1. **Owner action (off-site authority):**
   - Publish the 4 staged core citations (Yelp, Apple Business Connect, Bing Places, BuildZoom) using [outreach/citations.md](../outreach/citations.md).
2. **Next SEO & site optimization pass (driven by [gsc-comparison-2026-12-14.md](gsc-comparison-2026-12-14.md) and [gsc-clusters-2026-12-14.md](../keywords/gsc-clusters-2026-12-14.md)):**
   - **Commercial electrical split:** Separate `/blog/commercial-electrical-la` (`1,516` impr, pos `16.97`) from `/commercial-electrical` (`266` impr, pos `53.62`) just like we separated the LA emergency pages.
   - **Page-1 CTR quick wins:** Optimize `<title>` and meta description on `/blog/gfci-afci-protection-la` (`868` impr, pos `8.19`, `1` click) and `/generator-transfer-switch` (`454` impr, pos `12.04`, `6` clicks).
   - **Deploy & verify:** Open a branch/PR for the December 14 working-tree fixes (`seo-audit-2026-12-14.html` action items) and measure post-deploy clicks in the next GSC window.
