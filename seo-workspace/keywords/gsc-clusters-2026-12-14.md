# GSC Keyword Clustering & Page Map (`amyelectric.com`)

**Date:** 2026-12-14 · **Skill:** `keyword-clustering`  
**Primary Source:** `[gsc: amyelectric.com-Performance-on-Search-2026-12-14/Queries.csv]` & `Pages.csv` (`2026-09-13` to `2026-12-12`; `1,000` top queries, `320` pages)  
**Note on Volume:** OpenSEO / DataForSEO MCP tools are not connected, so monthly search volume and keyword difficulty are marked `unknown`; real 90-day GSC impressions and average positions are reported instead.

---

## Mapping Summary

- **Number of clusters:** `9` active intent clusters
- **Pages to create:** `0` (all 9 winning clusters map cleanly to existing live pages across the 376-page site)
- **Existing pages to update:** `10` priority pages (CTR/meta tweaks, internal links, and hub alignment)
- **Cannibalization / consolidation issues:** `2` active splits:
  1. **Commercial electrical (new):** `/blog/commercial-electrical-la` (`1,516` impr, pos `16.97`) outranking `/commercial-electrical` (`266` impr, pos `53.62`) + `/commercial-electrical-los-angeles` (`124` impr).
  2. **LA emergency (addressed in Dec 14 working tree):** `/blog/emergency-electrician-los-angeles` (`728` impr, pos `14.67`) vs. `/emergency-electrician-los-angeles` (`333` impr, pos `21.73`) + `/emergency-electrician` (`183` impr).

---

## Cluster Mapping Table

| Cluster | Primary keyword | Secondary keywords | Intent | Target page | Priority | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1. LA Emergency & Same-Day Electrical Repair | `emergency electrician los angeles` (`239` impr, pos `14.7`) | `emergency electrician los angeles ca` (`73` impr, pos `14.8`), `same day electrician los angeles` (`66` impr, pos `19.4`), `same day electrical repair los angeles` (`50` impr, pos `11.3`), `urgent electrical service in los angeles` (`45` impr, pos `10.6`), `24 hour emergency electrician la` (`32` impr, pos `18.9`), `emergency electricians in my area los angeles ca` (`58` impr, pos `15.2`) | Transactional / Local Urgent | `/emergency-electrician-los-angeles` & `/same-day-electrical-repair` | **P0** | Blog split fixed in Dec 14 working tree (`/blog/emergency-electrician-los-angeles` narrowed to safety/cost guide); monitor post-deploy |
| 2. Commercial Electrical Installations (LA) | `commercial electrical installations` (`186` impr, pos `10.8`) | `electrical installation for commercial buildings` (`161` impr, pos `14.6`), `commercial electrician faq` (`51` impr, pos `12.6`), `electrical installations for businesses` (`34` impr, pos `10.7`), `licensed electrical contractor` (`96` impr, pos `16.5`) | Commercial / B2B | `/commercial-electrical` (with `/contractors-commercial` for GCs) | **P0** | Cannibalized by `/blog/commercial-electrical-la` (`1,516` impr, pos `16.97`); separate blog into commercial planning guide linking to `/commercial-electrical` |
| 3. 2026 CA/LA Electrical Code, Permits & GFCI/AFCI | `california electrical code 2026` (`45` impr, pos `5.7`) | Page-level demand: `/blog/california-electrical-code-changes-2026` (`3,147` impr, `61` clicks, pos `7.2`), `/blog/la-electrical-code-requirements` (`1,157` impr, `13` clicks, pos `12.7`), `/blog/electrical-permit-los-angeles` (`936` impr, `6` clicks, pos `12.0`), `/blog/gfci-afci-protection-la` (`868` impr, `1` click, pos `8.2`) | Informational -> Lead Nurture | `/blog/california-electrical-code-changes-2026` & `/blog/gfci-afci-protection-la` | **P0** | Top traffic engine (`61` clicks); improve `/blog/gfci-afci-protection-la` CTR (`0.12%` at pos `8.2`) and route readers to `/panel-upgrade` & `/get-quote` |
| 4. 200A Panel Upgrades & Legacy Panels | `electrical panel upgrade near me` (`27` impr, pos `7.1`) | Page-level demand: `/blog/panel-upgrade-cost-los-angeles` (`1,493` impr, `15` clicks, pos `13.2`), `/blog/zinsco-panel-replacement-cost-los-angeles` (`631` impr, pos `27.7`), `/blog/panel-upgrade-timeline` (`106` impr, `4` clicks, pos `5.8`) | Commercial Investigation / Transactional | `/panel-upgrade` + `/blog/panel-upgrade-cost-los-angeles` | **P0** | `electrical panel upgrade near me` jumped `18.05 -> 7.07`; keep `/panel-upgrade` linked from code/cost guides |
| 5. EV Charger Installation & LADWP Rebates | `ev charger installation 2026` (`58` impr, pos `6.4`) | `ladwp ev charger rebate` (`105` impr, pos `35.8`), `/blog/ladwp-ev-charger-rebate-guide-2026` (`997` impr, `5` clicks, pos `14.7`), `/ev-charger-installation` (`356` impr, `3` clicks, pos `23.6`), `/tesla-charger-installation` (`719` impr, `1` click, pos `47.1`) | Commercial Investigation / Transactional | `/ev-charger-installation` + `/blog/ladwp-ev-charger-rebate-guide-2026` | **P1** | Tap Charge Up LA demand (`105` impr, up from `4`) and ensure `/blog/ev-charger-installation-cost-la` completes 301 consolidation into `-los-angeles` |
| 6. Whole-Home & Historic Rewiring | `electrical rewiring for historic santa monica homes` (`58` impr, pos `9.8`) | `which licensed electricians near encino and van nuys specialize in full home rewiring?` (`30` impr, pos `5.2`), `which contractors handle whole-house electrical rewiring, including permits and inspections, in los angeles?` (`37` impr, pos `6.2`), `/blog/whole-home-rewiring-guide` (`1,957` impr, pos `30.9`) | Commercial Investigation / AI Search | `/whole-home-rewiring` & `/whole-home-rewiring-santa-monica` | **P1** | Santa Monica historic rewiring sits at pos `9.8`; conversational Valley/LA queries already page 1 |
| 7. Generator Transfer Switch & Backup Power | `generator installation cost` (`226` impr, pos `16.4`) | `/generator-transfer-switch` (`454` impr, `6` clicks, pos `12.0`), `/blog/generator-installation-cost-la` (`966` impr, pos `21.8`), 30kW La Canada Generac query (`32` impr, pos `10.3`) | Transactional / Cost Research | `/generator-transfer-switch` + `/blog/generator-installation-cost-la` | **P1** | `generator installation cost` surged `82.3 -> 16.4`; tighten title/CTR on `/generator-transfer-switch` |
| 8. Valley & Westside Local Hubs | `electrician encino` (`76` impr, pos `19.5`) | `electrical services calabasas` (`71` impr, pos `19.0`), `electrician studio city` (`98` impr, pos `23.9`), `electrician beverly hills` (`110` impr, pos `31.0`), `electrician near me` (`58` impr, pos `11.3`) | Local Service | `/city-encino`, `/city-calabasas`, `/city-studio-city`, `/city-beverly-hills` | **P1** | Encino (`55.2 -> 19.5`) and Calabasas (`31.9 -> 19.0`) broke onto page 2; support with 4 core citations |
| 9. Lighting, Ceiling Fans & Smoke/CO Detectors | `ceiling fan installation renovation cost` (`228` impr, pos `15.7`) | `smoke detector installation` (`71` impr, pos `13.8`), `price to install recessed lights near me` (`50` impr, pos `17.4`), `/blog/ceiling-fan-installation-cost-la` (`3,454` impr, pos `50.9`), `/lighting-installation` (`450` impr, `5` clicks, pos `25.2`) | Secondary / Selective Service | `/recessed-lighting-installation`, `/smoke-co-detector-installation`, `/ceiling-fan-installation` | **P2** | Secondary per `project-context.md` (prioritize higher-ticket panel/EV/rewiring/emergency jobs; use lighting/fan traffic to cross-sell panel checks) |

---

## Per-Cluster Briefs

### Cluster 1 — LA Emergency & Same-Day Electrical Repair
- **Page type:** Local emergency service hub (`/emergency-electrician-los-angeles`) + same-day repair hub (`/same-day-electrical-repair`)
- **Searcher problem:** Active breaker tripping, burning smells, dead circuits, or overheating fuse boxes needing a licensed C-10 electrician in 1–3 hours.
- **Required sections:** 1–3 hr arrival guarantee, safety triage checklist, upfront daytime/after-hours diagnostic range (`$95–$195` / `$195–$395`, credited to repair), fuse box / FPE / Zinsco emergency note, tap-to-call & text-photo CTAs.
- **Internal-link opportunities:** Top callout from `/blog/emergency-electrician-los-angeles` (shipped in working tree), city hubs, and troubleshooting blog posts (`/blog/breaker-keeps-tripping-causes`, `/blog/power-outage-what-to-do`).
- **Save/tag suggestion:** `cluster:la-emergency`

### Cluster 2 — Commercial Electrical Installations (LA)
- **Page type:** Commercial service hub (`/commercial-electrical`) + B2B contractor page (`/contractors-commercial`)
- **Searcher problem:** Tenant improvements, commercial panel/switchgear, retail/office lighting, and code-compliant business installations with COI and C-10 credentials.
- **Required sections:** Commercial scope overview, LADBS commercial permitting & inspection workflow, FAQ block matching commercial installation queries, COI / CSLB `#981578` / EVITP `#4051604` credentials, direct quote form.
- **Internal-link opportunities:** Narrow `/blog/commercial-electrical-la` into a planning/code guide with a prominent top callout pointing to `/commercial-electrical` and `/capability-sheet`.
- **Save/tag suggestion:** `cluster:commercial-la`

### Cluster 3 — 2026 CA/LA Electrical Code, Permits & GFCI/AFCI
- **Page type:** Evergreen authority blog guides (`/blog/california-electrical-code-changes-2026`, `/blog/gfci-afci-protection-la`, `/blog/la-electrical-code-requirements`, `/blog/electrical-permit-los-angeles`)
- **Searcher problem:** Homeowners, remodelers, and buyers checking 2026 code mandates (surge protection, exterior disconnects, GFCI/AFCI) and LADBS permit steps.
- **Required sections:** Quick Answer summary, 2026 code change table, GFCI vs. AFCI location matrix, LADBS inspection checklist, inline quote widget.
- **Internal-link opportunities:** Prominent contextual links inside the top 25% of each code post pointing to `/panel-upgrade`, `/surge-protection`, and `/electrical-safety-inspections`.
- **Save/tag suggestion:** `cluster:code-permits-2026`

### Cluster 4 — 200A Panel Upgrades & Legacy Panels
- **Page type:** Core service hub (`/panel-upgrade`) + cost/timeline guides (`/blog/panel-upgrade-cost-los-angeles`, `/blog/zinsco-panel-replacement-cost-los-angeles`)
- **Searcher problem:** Outgrowing 100A panels for EV/HVAC/remodels or facing insurer non-renewal over Zinsco/Federal Pacific boxes.
- **Required sections:** Canonical `$2,500–$4,500` breakdown (permits + utility coordination included), 1-day install timeline, LADWP/BWP/GWP/PWP/SCE permit differences, real 200A project photos.
- **Internal-link opportunities:** Cross-link from `/blog/panel-upgrade-cost-los-angeles` (`1,493` impr) and `/blog/california-electrical-code-changes-2026` (`3,147` impr) to `/panel-upgrade` and `/get-quote`.
- **Save/tag suggestion:** `cluster:panel-upgrades`

### Cluster 5 — EV Charger Installation & LADWP Rebates
- **Page type:** Core service hub (`/ev-charger-installation`) + rebate guide (`/blog/ladwp-ev-charger-rebate-guide-2026`)
- **Searcher problem:** Selecting NEMA 14-50 vs. hardwired Level 2, verifying whether a 100A panel needs an upgrade, and qualifying for LADWP Charge Up LA rebates.
- **Required sections:** Canonical pricing (`$350–$600` NEMA 14-50, `$500–$1,200` Tesla/hardwired), EVITP `#4051604` requirement, Charge Up LA residential rebate details (`$1,000` + `$500` income-qualified) and Section 30C June 30, 2026 expiration note.
- **Internal-link opportunities:** Link from `/blog/ladwp-ev-charger-rebate-guide-2026` (`997` impr) and `/blog/ev-charger-installation-cost-los-angeles` straight to `/ev-charger-installation` and `/get-quote`.
- **Save/tag suggestion:** `cluster:ev-chargers`

### Cluster 6 — Whole-Home & Historic Rewiring
- **Page type:** Service hub (`/whole-home-rewiring`) + geo-specific historic hub (`/whole-home-rewiring-santa-monica`)
- **Searcher problem:** Replacing knob-and-tube, cloth, or aluminum wiring in pre-1960 LA and Santa Monica homes cleanly with permits and minimal wall disruption.
- **Required sections:** Wiring type identification, `$8,000–$18,000` cost factors, permit & inspection timeline, plaster-wall fishing methods, Santa Monica vs. LADBS permit notes.
- **Internal-link opportunities:** Link `/city-santa-monica`, `/city-encino`, `/city-van-nuys`, and `/blog/whole-home-rewiring-guide` (`1,957` impr) to `/whole-home-rewiring` and `/whole-home-rewiring-santa-monica`.
- **Save/tag suggestion:** `cluster:rewiring-historic`

### Cluster 7 — Generator Transfer Switch & Backup Power
- **Page type:** Service page (`/generator-transfer-switch`) + cost guide (`/blog/generator-installation-cost-la`)
- **Searcher problem:** Safe backup power hookups (manual transfer switches, interlock kits, standby prep) during PSPS shutoffs and grid outages.
- **Required sections:** Portable transfer switch vs. interlock vs. standby overview, clear pricing scope, code-compliant inlet placement, estimator CTA.
- **Internal-link opportunities:** Link `/blog/generator-installation-cost-la` (`966` impr) directly into `/generator-transfer-switch` (`454` impr, pos `12.0`).
- **Save/tag suggestion:** `cluster:generators`

### Cluster 8 — Valley & Westside Local Hubs
- **Page type:** City service hubs (`/city-encino`, `/city-calabasas`, `/city-studio-city`, `/city-beverly-hills`)
- **Searcher problem:** Finding a nearby licensed electrician familiar with local housing stock and city utility/permit offices.
- **Required sections:** Neighborhood landmarks/housing notes, strict utility accuracy (LADWP/LADBS for Encino & Studio City; SCE + City of Calabasas / Beverly Hills permitting), local job photos, links to EV/panel/rewiring city pages.
- **Internal-link opportunities:** Strengthen links from `/service-areas`, homepage geo sections, and matching neighborhood EV/panel/rewiring pages.
- **Save/tag suggestion:** `cluster:local-hubs`

### Cluster 9 — Lighting, Ceiling Fans & Smoke/CO Detectors (Secondary)
- **Page type:** Service & cost guides (`/recessed-lighting-installation`, `/smoke-co-detector-installation`, `/ceiling-fan-installation`, `/blog/ceiling-fan-installation-cost-la`)
- **Searcher problem:** Pricing recessed lighting, ceiling fans, or hardwired interconnected smoke/CO alarms to meet California code.
- **Required sections:** Transparent per-fixture / bundle expectations, California Title 24 / smoke-CO hardwiring rules, panel/circuit capacity cross-sell note.
- **Internal-link opportunities:** Cross-link to `/panel-upgrade` and `/electrical-safety-inspections` for homes adding multiple circuits.
- **Save/tag suggestion:** `cluster:lighting-safety-secondary`
