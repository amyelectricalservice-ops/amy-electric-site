# AMY Electric — 5-Minute Owner Citation Launch Checklist

*Audited 2026-12-14 against `scripts/site_data.py` (`BUSINESS`), `seo-workspace/outreach/citations.md`, `img/gallery/`, and live public HTTP responses. Owner-only actions — do not automate logins or form submissions.*

---

## Audit Summary (Pre-Flight Verified)

1. **Canonical NAP, Hours, Licenses & `sameAs` (`scripts/site_data.py` ↔ `seo-workspace/outreach/citations.md`):**
   - **Match:** Business/legal name (`AMY Electric`), street (`20628 Londelius St`), city/state/ZIP (`Winnetka, CA 91306`, `US`), phone (`(818) 302-5614` / `+1-818-302-5614`), email (`info@amyelectric.com`), website (`https://amyelectric.com`), map URL (`https://maps.app.goo.gl/nzyuaFkAMGZdbbuj6`), geo (`34.22281, -118.58241`), hours (`Mon–Fri 07:00–17:00`, `Sat 08:00–14:00`, `Sun Closed`), `C-10 #981578`, `EVITP #4051604`, founded `2012`, price range `$$`, and `reviewCount` (`87`).
   - **Match on `sameAs` (4 URLs):** `https://www.yelp.com/biz/amy-electric-los-angeles`, `https://g.page/r/CVdK9ZAvNBrZEAI/review`, `https://maps.app.goo.gl/WTNSkHRUgULPBHpc9`, `https://maps.app.goo.gl/nzyuaFkAMGZdbbuj6`.
   - **Minor formatting notes:**
     - `citations.md` Short Description starts verbatim with `BUSINESS["description"]` and appends `C-10 #981578 · EVITP #4051604 — serving Greater Los Angeles from Winnetka since 2012.`
     - `citations.md` Bing service area writes `West LA`; `site_data.py` `SERVICE_AREA_CITIES` uses `West Los Angeles`. Use `West Los Angeles` (or add both if accepted).
     - `book.html` (`/book`), `ev-charger-installation.html` (`/ev-charger-installation`), `img/og-home.jpg`, and `img/hero-electrician.jpg` all exist on disk.
2. **Recommended 1200w Gallery Photos (all 3 present in WebP + JPEG):**
   - `img/gallery/gallery-commercial-garage-ev-charger-1200w.webp` | `img/gallery/gallery-commercial-garage-ev-charger-1200w.jpg`
   - `img/gallery/gallery-panel-subpanel-labeled-1200w.webp` | `img/gallery/gallery-panel-subpanel-labeled-1200w.jpg`
   - `img/gallery/gallery-panel-siemens-stucco-1200w.webp` | `img/gallery/gallery-panel-siemens-stucco-1200w.jpg`
   *(Prefer `.webp` where accepted; use the matching `-1200w.jpg` if a directory upload form rejects WebP.)*
3. **Directional URL Discoverability Check:**
   - **Yelp (`https://www.yelp.com/biz/amy-electric-los-angeles`):** Returns **HTTP 403** (`DataDome` anti-bot protection) to automated clients/crawlers. Owner must open `https://biz.yelp.com` in a normal browser to confirm this slug resolves to AMY Electric before claiming.
   - **BuildZoom (`https://www.buildzoom.com/contractor/a-m-y-electric`):** Returns **HTTP 200 OK** (live, canonical matches, mapped to `winnetka-ca` / `electricians`). Currently shows CSLB spaced name `A M Y Electric`, `20628 Londelius St, Winnetka`, `(818) 302-5614`, and `C-10 #981578`, with **no `amyelectric.com` link** and **no `EVITP #4051604`**.

---

## Copy-Paste Block (Use Verbatim Everywhere)

```text
Business Name:   AMY Electric
Address:         20628 Londelius St, Winnetka, CA 91306
Phone:           (818) 302-5614  (machine: +1-818-302-5614)
Email:           info@amyelectric.com
Website:         https://amyelectric.com
Hours:           Mon–Fri 07:00–17:00 | Sat 08:00–14:00 | Sun Closed
Licenses:        CA CSLB C-10 #981578 | EVITP #4051604
Categories:      Electrician (primary); EV Charging Station Contractor (secondary)
```

**Short Description (Yelp / BuildZoom):**
> Licensed C-10 electrical contractor in Los Angeles specializing in EV charger installation, panel upgrades, electrical repairs, and commercial electrical work. C-10 #981578 · EVITP #4051604 — serving Greater Los Angeles from Winnetka since 2012.

**Long Description (Apple Business Connect / Bing Places):**
> AMY Electric is a licensed C-10 electrical contractor (CSLB #981578) and EVITP-certified (EVITP #4051604) serving Greater Los Angeles from Winnetka. We install Level 2 EV chargers (Tesla, NEMA, hardwired), perform 200A panel upgrades, whole-home rewiring, lighting, and commercial electrical — including permit coordination and utility paperwork. Licensed & insured. Free estimates at https://amyelectric.com/book.

**Photos (upload these 3 from `/home/amram/WEBSITE/img/gallery/`):**
- `gallery-commercial-garage-ev-charger-1200w.webp` (or `.jpg`)
- `gallery-panel-subpanel-labeled-1200w.webp` (or `.jpg`)
- `gallery-panel-siemens-stucco-1200w.webp` (or `.jpg`)

---

## 4-Platform Action Checklist (~5 Minutes)

- [ ] **1. Yelp** (`https://biz.yelp.com` — owner login required; public URL `https://www.yelp.com/biz/amy-electric-los-angeles` returned HTTP 403 DataDome bot-block)
  - Search `"AMY Electric, Winnetka, CA"` and **claim** `amy-electric-los-angeles` if it belongs to you (do not create a duplicate).
  - Set NAP, hours (`7:00 AM – 5:00 PM` Mon–Fri, `8:00 AM – 2:00 PM` Sat, Closed Sun), categories (`Electricians`, `EV Charging Station Contractors`), Licenses (`C-10 #981578 · EVITP #4051604`), Short Description, Attributes (`Licensed, Insured, Free Estimates, EVITP Certified, Commercial + Residential`), 25–30 mi service radius, and upload the 3 gallery photos.

- [ ] **2. Apple Business Connect** (`https://businessconnect.apple.com` — Apple ID login required)
  - Add/claim `AMY Electric` at `20628 Londelius St, Winnetka, CA 91306`. Have CSLB `#981578` PDF + EVITP `#4051604` cert ready for phone or document verification.
  - Paste NAP, structured hours (`07:00–17:00` Mon–Fri, `08:00–14:00` Sat, Closed Sun), Long Description, Logo (`https://amyelectric.com/img/og-home.jpg`), and the 3 `-1200w` gallery photos.
  - Add 1 Showcase: `"EV Charger Installation — Tesla & NEMA"` → `https://amyelectric.com/ev-charger-installation`.

- [ ] **3. Bing Places** (`https://www.bingplaces.com` — Microsoft account login required)
  - Fast path: **Import from Google Business Profile** (or Add New Business), then verify before publishing.
  - Confirm NAP, hours, secondary category (`Electric Vehicle Charging Station Contractor`), Long Description, 3 gallery photos, `sameAs` links, and all 16 `SERVICE_AREA_CITIES`: `Los Angeles, Sherman Oaks, Burbank, Glendale, Pasadena, Studio City, North Hollywood, Santa Monica, Encino, Beverly Hills, West Los Angeles, Hollywood, Van Nuys, Woodland Hills, Calabasas, Culver City`.

- [ ] **4. BuildZoom** (`https://www.buildzoom.com/contractor/a-m-y-electric` — live HTTP 200; **claim existing profile**, do not create a new one)
  - Click *Claim this business* / *Are you this contractor?* and verify via `(818) 302-5614` or license `#981578`.
  - Fix the 3 live gaps detected on the page: update display name `A M Y Electric` → `AMY Electric`, add website `https://amyelectric.com`, and add `EVITP #4051604` + Short Description + the 3 gallery photos.

---

## Post-Claim `sameAs` Follow-Up (Repo Update)

Once all 4 profiles are verified and public URLs are confirmed:
1. Check `BUSINESS["sameAs"]` in `scripts/site_data.py`:
   - `https://www.yelp.com/biz/amy-electric-los-angeles` is already listed — update it only if Yelp assigns a different canonical slug.
   - Add `https://www.buildzoom.com/contractor/a-m-y-electric` (now live and public) plus any public, indexable Apple Maps / Bing Places share URLs if issued.
2. Keep `BUSINESS["aggregateRating"]["reviewCount"]` at `"87"` (canonical GBP count — do not mix Yelp/BuildZoom review counts into `site_data.py`).
3. Propagate any `sameAs` change to page JSON-LD and run `python3 scripts/schema-tool.py validate` and `python3 scripts/audit-site.py` before opening a PR.
