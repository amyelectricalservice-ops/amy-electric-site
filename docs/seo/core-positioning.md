# AMY Electric — Core Product-Marketing Positioning (Greater Los Angeles)

> **Purpose:** Single source of truth for AMY Electric's positioning, audience segments, verified credentials, utility-accurate value propositions, canonical pricing, and reusable copy pillars across SEO metadata, AI-answer (`#quick-answer` / GEO) blocks, and mobile-first CRO CTAs.
>
> **Grounded in repo sources:** `AGENTS.md`, `scripts/site_data.py`, `js/src/05-estimate-data.js`, `scripts/generate-city-pages.py`, `index.html`, `about.html`, `ev-charger-installation.html`, `panel-upgrade.html`, `contractors-commercial.html`, `federal-pacific-zinsco-panel-replacement.html`, `whole-home-rewiring.html`, `tesla-charger-installation.html`, and `blog/ladwp-vs-bwp-vs-gwp-ev-charger-rebate-cost-guide.html`.
>
> **Stack note:** `amyelectric.com` is a static HTML/CSS/JS site served by Cloudflare Workers + Assets (`amy-electric-site`), not Astro or a JS framework.

---

## 1. Core Positioning Statement

**For Greater Los Angeles homeowners, EV drivers, owners of older homes, and commercial/property managers** who need safe, code-compliant electrical work without franchise markups or call-center runarounds, **AMY Electric** is the independent, owner-operated **C-10 (#981578) and EVITP-certified (#4051604)** electrical contractor based in Winnetka, CA. **Unlike LA franchises, call centers, or unpermitted handymen**, AMY Electric puts you directly on the phone with a licensed electrician, quotes written upfront pricing before work starts, pulls the right local city permit and utility coordination (**LADWP** vs **BWP / GWP / PWP / SCE**), and backs every job with a **4.9★ rating across 87 Google reviews**.

**One-line value prop:**
> Licensed C-10 (#981578) and EVITP-certified (#4051604) Los Angeles electrician since 2012 — upfront written pricing, permits and utility coordination handled, no call center.

---

## 2. Verified Business Identity & Credentials

Use only these verified facts across pages, schema, titles, and AI-answer blocks:

| Attribute | Canonical Value | Source |
|---|---|---|
| Business Name | AMY Electric | `scripts/site_data.py` |
| Founded | 2012 | `scripts/site_data.py`, `index.html` |
| Owner / Founder | Amram (Master Electrician) | `AGENTS.md`, `index.html` |
| CSLB License | California **C-10 #981578** ([Verify on CSLB](https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=981578)) | `scripts/site_data.py`, `index.html` |
| EV Certification | **EVITP #4051604** (EV Infrastructure Training Program) | `scripts/site_data.py`, `ev-charger-installation.html` |
| Bond & Insurance | CSLB-filed $25,000 contractor's bond; general liability; COI & W-9 on request | `index.html`, `contractors-commercial.html` |
| Google Rating | **4.9★ / 87 Google reviews** (`reviewCount` canonical in `scripts/site_data.py`) | `scripts/site_data.py` |
| Phone | **(818) 302-5614** (`tel:18183025614`) | `scripts/site_data.py` |
| Email | `info@amyelectric.com` | `scripts/site_data.py` |
| Base Address | 20628 Londelius St, Winnetka, CA 91306 (34.22281, -118.58241) | `scripts/site_data.py` |
| Service Area | Greater Los Angeles — San Fernando Valley, Westside, Hollywood Hills, Burbank, Glendale, Pasadena (62+ ZIPs) | `AGENTS.md`, `index.html` |
| Office Hours | Mon–Fri 7:00 AM–5:00 PM; Sat 8:00 AM–2:00 PM (24/7 emergency dispatch noted on homepage schema) | `scripts/site_data.py`, `index.html` |
| Labor Warranty | 1-year labor warranty; manufacturer warranties on materials | `index.html` FAQ |
| Commercial Docs | Printable capability sheet (`capability-sheet.html`) + downloadable PDF (`capability-sheet.pdf`) | `contractors-commercial.html` |

> **Canonical rule:** Never change `87` reviews unless `BUSINESS["aggregateRating"]["reviewCount"]` in `scripts/site_data.py` is updated first (`schema-tool.py validate` enforces parity). Do not publish fabricated client lists or unverified project counts.

---

## 3. Ideal Customer Profile (ICP) Segments

| Segment | Primary Jobs | Core Pains & Objections | Buying Triggers | Primary Proof Points | Key Landing Pages |
|---|---|---|---|---|---|
| **1. LA Homeowners (General Residential)** | Electrical repairs, diagnostics, flickering lights, tripping breakers, recessed/LED lighting, ceiling fans, dedicated 240V circuits, surge protection, smoke/CO detectors, generator transfer switches, ADU electrical | Fear of hidden fees, unpermitted work hurting home resale, no-shows, or getting routed through a sales call center | Sparking outlet, partial outage, kitchen/HVAC remodel, ADU build, home-sale inspection punch list | 4.9★ (87 reviews), direct-dispatch C-10 electrician, same-day dispatch when available, 1-year labor warranty, clean/labeled close-out | `index.html`, `electrical-repair.html`, `lighting-installation.html`, `dedicated-circuits.html`, `adu-electrical.html`, `generator-transfer-switch.html`, `surge-protection.html` |
| **2. EV Buyers & Owners** | Level 2 home charging (Tesla Wall Connector, Rivian, ChargePoint, universal hardwired EVSE, EV-rated NEMA 14-50), load management, permit + rebate paperwork | Confusion between plug-in vs hardwired, worry their 100A panel can't handle 40A–48A, rebate eligibility confusion (LADWP vs non-LADWP; expired federal 30C credit) | New EV delivery, tired of Level 1/public charging, utility rebate application deadline | EVITP #4051604 (required for LADWP rebate), canonical upfront ranges ($350–$1,200), NEC 625 compliance, itemized invoice + signed permit for rebate filing | `ev-charger-installation.html`, `tesla-charger-installation.html`, `ev-charger-hardwired-vs-plug-in.html`, 24 `ev-charger-installation-*.html` geo pages |
| **3. Older-Home Panel Upgrades & Rewiring** | 100A → 200A panel upgrades, main service upgrades, subpanels, Federal Pacific (FPE) & Zinsco panel replacements, knob-and-tube / cloth / aluminum whole-home rewiring | Insurance non-renewal or underwriting deadline, fear of multi-day power loss, sticker shock from utility meter-spot / trenching / mast requirements | Homeowner insurance notice requiring Zinsco/FPE swap, adding EV/heat pump/ADU/electric water heater, pre-1970s/pre-1990 panel overloaded | 1-day panel swap (typically 4–8 hrs), LADBS inspection + utility coordination handled, $2,500–$4,500 200A canonical range (permits included), explicit adders for mast/grounding/meter socket/trenching | `panel-upgrade.html`, `200-amp-panel-upgrade.html`, `panel-100a-vs-200a.html`, `federal-pacific-zinsco-panel-replacement.html`, `whole-home-rewiring.html`, 24 `panel-upgrade-*.html` + 17 rewiring geo pages |
| **4. Commercial, Property Managers & Trade Partners** | Tenant improvements (TIs), 400A & 3-phase service upgrades, panel derates/load calculations, dedicated equipment circuits, LED/high-bay retrofits, multi-unit HOA & fleet EV charging | Subcontractors missing schedules, verbal change orders, missing COI/W-9, unclear permit ownership, utility-territory surprises delaying inspections | Lease build-out, tenant complaint, solar/battery/EV/ADU installer needing a C-10 partner, HOA EV request, LADWP Charge Up LA commercial rebate | Active C-10 #981578 + EVITP #4051604, bond/COI/W-9 on request, printable/PDF capability sheet, written scope with exclusions & change orders before work, Charge Up LA commercial awareness (up to $4,000/port for LADWP sites) | `contractors-commercial.html`, `commercial-electrical.html`, `commercial-ev-charger-installation.html`, `commercial-ev-fleet-charging.html`, `commercial-panel-upgrade.html`, `multi-unit-hoa-ev-charging-los-angeles.html`, `capability-sheet.html` |

---

## 4. Utility-Accurate Value Propositions

Greater LA rebates, permits, and meter-spot workflows are **strictly tied to the electric utility billing the meter**. Never promise LADWP rebates or LADBS permits to non-LADWP cities.

| Utility Territory | Repo Cities Covered | Building Permit / AHJ | Utility Coordination & EV Rebate Framing | Do NOT Claim |
|---|---|---|---|---|
| **LADWP** (City of LA) | Los Angeles, Sherman Oaks, Studio City, Van Nuys, Winnetka, North Hollywood, Hollywood, Encino, Woodland Hills, West Los Angeles *(note: `scripts/site_data.py` also lists Calabasas as LADWP — confirm by meter address before quoting rebates)* | **LADBS** e-permits & inspection | LADWP meter spot / service release coordination. Residential EV charger rebate **up to $1,000** (+$500 income-qualified, +$250 dedicated EV meter); EVITP #4051604 required on qualifying submissions. Commercial/multi-unit: **LADWP Charge Up LA** rebates (up to $4,000/port noted on `contractors-commercial.html`). | Do not promise federal Section 30C (expired after 2026-06-30). Do not promise LADWP rebates to non-City-of-LA meters. |
| **Burbank Water and Power (BWP)** | Burbank | City of Burbank Building & Safety | Separate BWP utility coordination and BWP residential EV rebate programs. Emphasize local permit pull, itemized invoice, and final sign-off required by BWP. | Never reference LADWP Charge Up LA or LADBS e-permits as applying to Burbank. |
| **Glendale Water & Power (GWP)** | Glendale | City of Glendale Building & Safety | Separate GWP utility coordination and GWP EV incentives. Emphasize local permit pull, EVITP-certified install, and inspection sign-off. | Never reference LADWP rebates or LADBS e-permits as applying to Glendale. |
| **Pasadena Water and Power (PWP)** | Pasadena | City of Pasadena Building & Safety | Separate PWP utility coordination and Pasadena municipal utility requirements for panels, meters, and EV charging. | Never reference LADWP rebates or LADBS e-permits as applying to Pasadena. |
| **Southern California Edison (SCE)** | Beverly Hills, Santa Monica, Culver City (`scripts/site_data.py`), plus Alhambra, Bellflower, Carson, Santa Clarita (`SCE_CITIES` in `scripts/generate-city-pages.py`) | Local city Building & Safety (per city) | Coordinate service upgrades and meter work with **SCE**; highlight SCE EV/time-of-use programs and local building-department permits. | Never claim LADWP rebates for SCE addresses; keep `"coordinate with SCE"` scoped to true SCE territories. |

> **Repo audit note:** `scripts/generate-city-pages.py` currently only checks `SCE_CITIES = {"alhambra", "bellflower", "carson", "santa-clarita"}` for its generated utility string. Always confirm utility by address/meter bill before promising a specific rebate.

---

## 5. Canonical Pricing & Permit Handling

Source of truth: `js/src/05-estimate-data.js` (mirrored 1:1 in `scripts/estimate-schema.sql` and asserted by `scripts/test-estimator.mjs`).

### Flagship Services (Primary Positioning Numbers)

| Service | Canonical Range | Permit Handling | Key Positioning Note |
|---|---|---|---|
| **NEMA 14-50 Outlet Install** | **$350–$600** | Separate (`permit-ev`: $150–$400) | Plug-in Level 2 option (up to 40A continuous); quote EV permit separately so pricing stays honest. |
| **Tesla Wall Connector Install** | **$500–$1,200** | Included (60A circuit, mounting, permit) | Charger hardware ($475 from Tesla) is separate unless supplied; supports up to 48A charging. |
| **Hardwired EVSE Install** | **$500–$1,200** | Separate (`permit-ev`: $150–$400) | Direct-wire Level 2 charger (universal: ChargePoint, Rivian, Wallbox, etc.) up to 60A breaker / 48A output. |
| **200A Panel Replacement** | **$2,500–$4,500** | Included (permits & inspection) | Core upgrade for older 100A LA homes adding EVs, heat pumps, ADUs, or replacing Zinsco/FPE panels. |

### Supporting Canonical Ranges (`js/src/05-estimate-data.js`)

| Service | Canonical Range | Unit | Permit Handling |
|---|---|---|---|
| Main Service Upgrade | $3,000–$6,000 | job | Unpublished (priced on walkthrough) |
| Sub-Panel Add | $1,200–$2,500 | job | Unpublished |
| 100A Panel Replacement (like-for-like) | $1,500–$2,500 | job | Unpublished |
| Commercial EV Fleet Station | $1,500–$6,000 | station | Unpublished |
| Whole-Home Rewiring | $8,000–$18,000 *(tiers: $3K–$7K small, $6K–$12K med, $10K–$15K large)* | job | Unpublished |
| Partial Rewiring / Remediation | $800–$3,000 | job | Unpublished |
| Rewire (per circuit) | $300–$600 | circuit | Unpublished |
| Automatic Transfer Switch Install | $800–$1,500 | job | Unpublished |
| Manual Transfer Switch Install | $400–$800 | job | Unpublished |
| Recessed Lighting | $125–$250 | light | Unpublished |

### Common Scope Adders (Call Out Upfront)
- Panel upgrade with EV install: **+$2,500–$4,500**
- Trenching for underground service: **+$800–$2,500**
- Service mast / weatherhead replacement: **+$200–$600**
- Grounding electrodes (code-required): **+$200–$500**
- Meter socket replacement: **+$300–$700**
- EV wire run distance: **+$100–$150** (25–50 ft) / **+$200–$300** (50 ft+)

### Tax Credit & Incentive Accuracy
- **26 U.S.C. §30C (Federal Section 30C Alternative Fuel Vehicle Refueling Property Credit): EXPIRED** for property placed in service after **June 30, 2026**. Never advertise 30C as an active discount or subtract it from estimates.
- **Active incentives** are local utility programs (LADWP Charge Up LA residential/commercial, BWP, GWP, PWP, SCE) and CALeVIP where applicable. Always frame rebates as *informational / subject to utility eligibility* — never guaranteed.

> **Known repo drift to align later (do not replicate in new copy):**
> - `scripts/site_data.py` `hasOfferCatalog` still lists legacy starting prices (`$750.00` EV / `$1500.00` panel).
> - `index.html` FAQ still says `$350-$900` for Level 2 EV installs instead of `$350–$600` (NEMA 14-50) / `$500–$1,200` (hardwired/Tesla).
> - `js/src/05-estimate-data.js` `CREDITS` (`credit-fed-30c`) note does not yet mention the June 30, 2026 expiration.

---

## 6. Key Differentiators vs. LA Franchises & Call Centers

| Dimension | Typical LA Franchise / Call Center | Unpermitted Handyman | **AMY Electric** |
|---|---|---|---|
| **Who answers the phone** | Scripted dispatch / lead-gen call center | Intermittent / no office | Direct line to a licensed **C-10 electrician** (no call center) |
| **Ownership & accountability** | Franchise territory / PE-backed brand | Individual, no recourse | Locally owned & independent since **2012** (Owner: Amram) |
| **Pricing model** | Dispatch fee + commission-based upsell menus | Verbal quote, surprise extras | **Upfront written scope & pricing** before work starts; change orders in writing |
| **Credentials** | Generic "licensed tech" claims | Unlicensed / unbonded | Verifiable **CSLB C-10 #981578** + **EVITP #4051604** + $25K bond + COI/W-9 |
| **Permits & inspections** | Often upsold or skipped | Skipped (resale & insurance liability) | **Handled end-to-end** with the right AHJ; Certificate of Completion & labeled panels |
| **LA utility fluency** | One-size-fits-all scripts (wrong rebate claims) | None | Territory-specific (**LADWP / LADBS** vs **BWP / GWP / PWP / SCE**) |
| **EV rebate readiness** | Missing EVITP or incomplete permit docs | Ineligible (no permit / no EVITP) | **EVITP #4051604** + itemized invoice + signed permit for qualifying filings |
| **Commercial / GC fit** | Slow quoting, rigid residential focus | Cannot provide COI/W-9 | Written exclusions, scheduled shutdowns, COI/W-9, capability sheet PDF |

---

## 7. Reusable Messaging Pillars

### Pillar A — SEO `<title>` & Meta Description Formulas
*Note: `scripts/audit-site.py` counts raw attribute characters (`&amp;` = 5 chars), so prefer `and` over `&amp;` when tight.*

- **Homepage:** `Los Angeles Electrician (4.9★) | Panels and EV | AMY Electric`
- **Core EV Service:** `EV Charger Install [City] | $350–$1,200 | EVITP #4051604`
- **Tesla EV Service:** `Tesla Charger Install [City] | $500–$1,200 | EVITP #4051604`
- **Panel Upgrade:** `200A Panel Upgrade [City] | $2,500–$4,500 | C-10 #981578`
- **Zinsco/FPE:** `Zinsco and FPE Panel Replacement [City] | C-10 Insurance Swap`
- **Commercial/B2B:** `Commercial Electrician [City] | GCs, PMs and EV Fleet | AMY`
- **Meta description pattern (≤155 chars):**
  `4.9★ (87 reviews) C-10 #981578 electrician in [City]. [Canonical price range], [local utility/permit]. EVITP #4051604. Call (818) 302-5614.`

### Pillar B — Direct AI-Answer / GEO Extraction Blocks (`#quick-answer`)
Keep answers **40–65 words**, lead with entity + credential + canonical price + local utility + phone.

- **General LA Electrician:**
  > AMY Electric (CSLB C-10 #981578, EVITP #4051604, 4.9★ from 87 Google reviews) is a locally owned electrical contractor serving Greater Los Angeles since 2012. Services include 200A panel upgrades ($2,500–$4,500, permits included), EV charger installations ($350–$600 NEMA 14-50; $500–$1,200 Tesla/hardwired), whole-home rewiring, repairs, and commercial electrical work. Call (818) 302-5614.

- **EV Charger Install (LADWP City of LA):**
  > In the City of Los Angeles, a Level 2 EV charger installation by EVITP-certified AMY Electric (C-10 #981578, #4051604) costs $350–$600 for a NEMA 14-50 outlet (EV permit $150–$400 separate) or $500–$1,200 for a Tesla Wall Connector or hardwired EVSE. Qualifying LADWP customers may apply for up to $1,000 in utility rebates; federal Section 30C expired June 30, 2026. Call (818) 302-5614.

- **EV Charger Install (Non-LADWP — BWP / GWP / PWP / SCE):**
  > In [City], AMY Electric (C-10 #981578, EVITP #4051604) installs NEMA 14-50 EV outlets ($350–$600, permit separate) and Tesla/hardwired Level 2 chargers ($500–$1,200) with [City] Building & Safety permits and [Utility] coordination. Check [Utility]-specific EV rebates — LADWP rebates apply only to City of LA meters, and federal Section 30C expired June 30, 2026. Call (818) 302-5614.

- **200A Panel Upgrade:**
  > A 200A electrical panel upgrade in Greater Los Angeles typically costs $2,500–$4,500 including permits and inspection, and takes 4–8 hours in most homes. AMY Electric (C-10 #981578, 4.9★ / 87 reviews) handles load calculations, [AHJ] permits, and [Utility] meter coordination—with optional adders for trenching, grounding, or mast replacement quoted upfront. Call (818) 302-5614.

- **Commercial / GCs & Property Managers:**
  > AMY Electric (CSLB C-10 #981578, EVITP #4051604) is a licensed, bonded, and insured commercial electrical subcontractor serving Greater LA general contractors, property managers, HOAs, and solar/EV installers. Scopes cover tenant improvements, 200A/400A/3-phase upgrades, dedicated circuits, LED retrofits, and EV fleet charging. Written scope, COI, and W-9 available: (818) 302-5614.

### Pillar C — CRO CTAs & Zero-Friction Form Rules
All CTAs must be thumb-friendly (**≥48px touch target**, zero horizontal overflow at `390px`), and forms must ask only for Name, Phone/Email, and optional project notes (no visible "Website" or junk fields).

| Intent / Segment | Primary CTA | Secondary CTA | Micro-copy Reassurance |
|---|---|---|---|
| **High-intent / Emergency** | `Call (818) 302-5614` | `Text Panel Photo` | Speak directly with a licensed C-10 electrician · No call center |
| **EV Buyer / Price-shopping** | `See My Price in 60s →` | `Call (818) 302-5614` | EVITP #4051604 · Written pricing before work starts |
| **Panel Upgrade / Zinsco-FPE** | `Get Written Quote` | `Book a Time` | Permits & inspection handled · 1-day install in most homes |
| **Commercial / GC / PM** | `Request a Scope Review` | `Download Capability Sheet (PDF)` | COI & W-9 on request · Written change orders |

---

## 8. Messaging Guardrails (Never Say)

- Never claim **26 U.S.C. §30C** is active (expired for property placed in service after June 30, 2026).
- Never promise **LADWP** rebates or **LADBS** permits on **BWP**, **GWP**, **PWP**, or **SCE** city pages.
- Never quote stale prices (`$750` / `$1,500` starting prices or rounded backlog ranges) — use canonical `js/src/05-estimate-data.js` ranges.
- Never state a review count other than **87** unless `scripts/site_data.py` is updated first.
- Never imply guarantees on utility rebate approvals, same-day availability ("when available"), or unverified client lists/project counts.
- Never hide permit fees on NEMA 14-50 or hardwired EVSE quotes without stating EV permit fees are separate ($150–$400).
