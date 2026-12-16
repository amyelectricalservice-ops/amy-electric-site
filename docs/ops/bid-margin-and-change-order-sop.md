# AMY Electric — Bid Margin, Utility Guidance & Change-Order SOP

**Owner:** Amram Edry · **Credentials:** CA C-10 #981578 · EVITP #4051604 · **Base:** Winnetka, CA 91306  
**Purpose:** Standardize high-margin estimating, non-billable field-time capture, utility/rebate advisory copy, and change-order/milestone billing across residential, ADU, and B2B electrical scopes.

---

## 1. Permit-Signal Priority Weighting (SFV & Westside)

When triaging leads from `sync_ladbs_permits` (`ev_solar`, `high_value`, `commercial`), rank outreach in this order:

| Priority | Trigger Signal | Why It Wins Margin |
| :---: | :--- | :--- |
| **P0** | 100A → 200A / 400A panel upgrades, FPE Stab-Lok / Zinsco insurance notices, "Notice to Comply" | Urgent timeline, high ticket (`$2,500–$4,500+`), low price-shopping when permit/utility coordination is bundled. |
| **P0** | ADU electrical / subpanels + solar/battery/EV load additions in SFV & Westside | Requires NEC/CEC load calculations, EVITP `#4051604`, and LADWP/SCE service coordination. |
| **P1** | `$50k+` commercial TIs, multifamily EV-ready retrofits, retail/office buildouts | Repeat GC / property-manager relationship potential; COI + C-10 sub-bid advantage. |
| **P2** | Standalone EV charger outlets / general lighting / minor repairs | Fast turnaround (`$350–$1,200`); qualify for panel-upgrade or surge-protection upsell. |

---

## 2. Mandatory Non-Billable Field Time in Every Bid

Never absorb utility or city wait times out of job margin. Explicitly include these hours in `calculate_bid` (`journeyman_hours` + `include_permit: true`) before sending a written quote:

- **NEC / CEC Load Calculation & Panel Schedule Audit:** `1.0–1.5 hrs` (panel upgrades, EV chargers on 100A panels, ADUs)
- **LADBS / Municipal Permit Filing & Plan-Check Coordination:** `1.5–2.5 hrs` (plus actual permit fee pass-through)
- **Utility Meter-Spot / Service-Release Meeting (LADWP / SCE / BWP / GWP):** `2.0–3.0 hrs` (on-site wait + paperwork)
- **City Rough-In & Final Inspection Attendance:** `1.5–2.5 hrs`
- **Schedule-Shift & Re-Inspection Contingency:** `10%` labor buffer on underground services, stucco/plaster trenching, or multi-meter upgrades

---

## 3. Copy-Paste Utility & Post-§30C Advisory Blocks for Proposals

Include the matching block directly in your written estimate so homeowners see AMY Electric as a code & utility advisor—never promise LADWP rebates to non-LADWP addresses:

### City of LA (LADWP — Winnetka, Sherman Oaks, Woodland Hills, Encino, Tarzana, Van Nuys, Northridge, Studio City, etc.)
> **LADWP Utility & Rebate Note:** This address is served by **LADWP**. Main panel upgrades require an LADWP meter spot (typically scheduled in 5–15 business days) plus an LADBS permit; AMY Electric files the permit, meets the LADWP spotter and city inspector on-site, and schedules power shutoff to a single day. Qualifying Level 2 EV charger installations performed by an EVITP-certified C-10 contractor (`EVITP #4051604`) may be eligible for **LADWP Charge Up LA!** residential rebates (up to `$1,000`, plus `$500` income-qualified). *Note: The federal 26 U.S.C. §30C EV charger tax credit expired for property placed in service after June 30, 2026, making LADWP's rebate the primary incentive.*

### Southern California Edison (SCE — Santa Monica, Culver City, Beverly Hills, Calabasas/Alhambra/Santa Clarita where SCE-served)
> **SCE Utility & Rebate Note:** This address is served by **Southern California Edison (SCE)** under local municipal building permits (not LADWP/LADBS). Service upgrades require SCE service planning coordination; eligible residential customers may check **SCE Charge Ready Home** panel/EV incentives where applicable. *Note: The federal 26 U.S.C. §30C credit expired June 30, 2026.*

### Burbank (BWP), Glendale (GWP), Pasadena (PWP)
> **Municipal Utility Note:** This address is served by its local municipal utility (**BWP / GWP / PWP**), not LADWP. Permits, service releases, and EV charger rebates follow that city's specific building department and utility program rules, which AMY Electric coordinates directly.

---

## 4. Standardized Scope, Change-Order & Milestone Billing Clauses

Attach these terms to every written proposal over `$1,500`:

### Included Scope vs. Explicit Exclusions
- **Included:** Listed materials, C-10 licensed labor, NEC/CEC load calculation, listed electrical permit filing, inspection scheduling, breaker labeling, and job-site cleanup.
- **Excluded (Billed via Written Change Order Only):** Hidden knob-and-tube/ungrounded branch circuits discovered after opening walls; utility-mandated trenching, concrete cutting, or stucco/drywall/paint restoration unless explicitly itemized; utility service-drop/transformer upgrade fees charged directly by LADWP/SCE/BWP/GWP; third-party engineering stamps.

### Written Change-Order Rule
> Any scope change, unforeseen concealed condition, or utility-mandated modification requires a **written Change Order** stating the exact fixed price or T&M rate and schedule impact, signed/approved via email or text by the owner before extra work proceeds.

### Milestone Billing Schedule (California CSLB Compliant)
- **Deposit (Contract Signing):** `10%` of contract price or `$1,000`, whichever is **less** *(CA B&P Code §7159 home improvement limit)*.
- **Milestone 1 (Materials Delivered / Rough-In Start):** `40%` upon panel/equipment delivery and start of rough-in work.
- **Milestone 2 (Power Restored / Rough Inspection Passed):** `35%` upon panel energization or rough inspection sign-off.
- **Final Balance (Final Inspection Sign-Off):** Remaining `15%` due upon LADBS / city final electrical inspection sign-off and delivery of permit card + rebate-ready itemized invoice.
