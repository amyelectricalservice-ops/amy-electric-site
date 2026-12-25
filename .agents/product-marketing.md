# Product Marketing Context — AMY Electric

> Canonical positioning & messaging reference for `amyelectric.com`. Every marketing skill (`copywriting`, `cro`, `ai-seo`, `seo-audit`) should read this file first and **never invent stats, credentials, rebates, or prices not grounded here or in `scripts/site_data.py` / `js/src/05-estimate-data.js`.**

## Business Identity (Verified)
- **Brand:** AMY Electric (founded 2012, owner: Amram Edry)
- **Base shop:** 20628 Londelius St, Winnetka, CA 91306
- **Phone / SMS:** (818) 302-5614 (`tel:18183025614` / `sms:+18183025614`)
- **Email:** info@amyelectric.com
- **License & certifications:** California CSLB C-10 #981578 · EVITP Certification #4051604
- **Social proof:** 4.9★ on Google · **87 reviews** (canonical in `scripts/site_data.py`)
- **Track record:** 2,000+ completed residential & commercial electrical projects; 545+ real project photos in `/gallery`
- **Service area:** Greater Los Angeles (25-mile Winnetka radius — San Fernando Valley, Westside, Hollywood Hills, Burbank, Glendale, Pasadena)

## Ideal Customer Profiles (ICPs)
1. **LA Homeowners (EV & Panel Upgrades):** Own an older 100A home or new EV; want an honest range *before* calling, permits pulled cleanly, and zero surprises at inspection.
2. **Urgent / Emergency Callers (Mobile-First):** Tripping breakers, burning smells, partial outages; convert almost exclusively via tap-to-call (`(818) 302-5614`) or SMS panel photo.
3. **Commercial, Multifamily/HOA & General Contractors (B2B):** Tenant improvements, 200A–400A commercial panels, EV fleet charging, Title 24 compliance; need COI, W-9, and bid packets (`/contractors-commercial`, `/capability-sheet.pdf`).

## Positioning & Differentiators
- **Credentials competitors can't self-grant:** Active C-10 #981578 + EVITP #4051604 (required for LADWP/CALeVIP incentive-funded EV installs).
- **Transparent, upfront pricing:** Live instant estimator (`#estimator` / `/get-quote`) shows real ranges *before* asking for contact info.
- **Permits & utility coordination handled end-to-end:** LADBS e-permits, meter spots, and utility-accurate guidance (LADWP for City of LA; BWP/GWP/PWP/SCE for non-LADWP cities — never promise LADWP rebates outside LADWP territory).
- **Real proof, not stock photos:** 545+ categorized project photos in `/gallery`.
- **Direct local contractor, not a franchise or call center:** Owner-led communication and written quotes before work starts.

## Canonical Price Ranges (`js/src/05-estimate-data.js`)
- **NEMA 14-50 EV outlet:** $350–$600 *(permit separate)*
- **Tesla Wall Connector / hardwired EVSE:** $500–$1,200 *(Tesla: permit included; hardwired: permit separate)*
- **200A panel upgrade / replacement:** $2,500–$4,500 *(permit included)*
- **Incentives rule:** Note that federal 26 U.S.C. §30C expired for property placed in service after June 30, 2026. Only promise LADWP residential EV rebates (up to $1,000) to LADWP customers.

## Voice & Copy Guardrails
- Plain, specific, declarative contractor voice — no hype, no AI clichés.
- Always pair claims with the verifiable fact (license number, review count, permit body, or canonical price range).
- Zero-friction forms: never ask residential users for unnecessary fields (like "Website"). Always offer tap-to-call and "Text Panel Photo" as low-friction alternatives.
- Primary CTAs must state the concrete outcome (e.g., `Get My Price in 60 Seconds`, `Get My Written Estimate →`, `Call (818) 302-5614`, `Text Panel Photo`).

## Active Conversion Learnings
- Top blog guides (`california-electrical-code-changes-2026`, `gfci-afci-protection-la`, `panel-upgrade-cost-los-angeles`, `la-electrical-code-requirements`) drive the bulk of organic clicks; pair them with direct `/get-quote`, service-page, and SMS links.
- Keep `AGENTS.md` lean (<24 KB); store new scoped guardrails in `.agents/rules/`.
