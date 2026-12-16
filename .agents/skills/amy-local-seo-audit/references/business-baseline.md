# AMY Electric — Canonical NAP, Credentials & Service Baseline

Single sources of truth in this repository:
- Business identity, hours, address, `reviewCount`, and cities: `scripts/site_data.py`
- Canonical pricing ranges: `js/src/05-estimate-data.js` (mirrored 1:1 in `scripts/estimate-schema.sql`)
- Full SEO workspace context: `seo-workspace/project-context.md`

## Canonical Business Identity (NAP)

- **Business Name:** AMY Electric
- **Owner:** Amram Edry
- **Founded:** 2012
- **Address:** 20628 Londelius St, Winnetka, CA 91306
- **Geo Coordinates:** `34.22281, -118.58241` (`geoRadius`: `40233.6` m / ~25-mile GeoCircle + Greater LA & SFV)
- **Phone:** `(818) 302-5614` (`+1-818-302-5614`; page links use `tel:18183025614`)
- **Public Email:** `info@amyelectric.com`
- **Website:** `https://amyelectric.com` (edge check origin: `https://amy-electric-site.a-m-y-electricalservice.workers.dev`)
- **Google Business Profile ID:** `6089608194615523929`
- **Canonical Google Rating:** `4.9` (`reviewCount`: `87` — update only via `scripts/site_data.py`)
- **Office Hours:** Mon–Fri `07:00–17:00` | Saturday `08:00–14:00` (24/7 emergency dispatch available)

## Credentials (Must appear in footer, schema `hasCredential`, and service pages)

- **California C-10 Electrical Contractor:** `C-10 #981578` (Licensed, Bonded, Insured)
- **EVITP Certification:** `EVITP #4051604` (CALeVIP qualified)

## Service Area & Utility Boundaries

Never promise LADWP rebates or LADWP meter-spot workflows to non-LADWP cities:

- **LADWP (City of LA):** Los Angeles, Winnetka, Woodland Hills, Tarzana, Encino, Sherman Oaks, Studio City, North Hollywood, Valley Village, Van Nuys, Reseda, Canoga Park, Northridge, Hollywood, West Los Angeles
- **Burbank Water and Power (BWP):** Burbank
- **Glendale Water & Power (GWP):** Glendale
- **Pasadena Water and Power (PWP):** Pasadena
- **Southern California Edison (SCE):** Santa Monica, Culver City, Beverly Hills, Alhambra, Bellflower, Carson, Santa Clarita

## Core High-Margin Services & Canonical Price Ranges

Always keep pricing aligned with `js/src/05-estimate-data.js`:
- **NEMA 14-50 EV Outlet Installation:** $350–$600
- **Tesla Wall Connector / Hardwired Level 2 EV Charger:** $500–$1,200
- **200A Main Panel Upgrades:** $2,500–$4,500 (main page range; `site_data.py` schema starting offer `$1,500.00`)
- **ADU Electrical Systems, Whole-Home Rewiring, Commercial Electrical, LADBS / LADWP / SCE Permits & Meter Spot Coordination**
- **Tax Credit Rule:** 26 U.S.C. §30C expired for property placed in service after 2026-06-30 — never claim it as active.
