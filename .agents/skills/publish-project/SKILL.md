---
name: publish-project
description: "Publish a completed AMY Electric project with optimized WebP photos, homepage Electrical Project Profiles card, permit/inspection disclosure, gallery integration, and sitemap updates."
---

# Publish AMY Electric Project

Use this skill whenever `/publish-project` is invoked with job photos and notes (city, service type, amperage, utility).

## Required Inputs

Collect or confirm from the user's job notes before writing files:
- **Job photos** (raw `.jpg`, `.jpeg`, `.png`, `.heic`, or `.webp` paths)
- **City / neighborhood** (e.g., Sherman Oaks, Burbank, Glendale, Pasadena, Santa Monica, Winnetka)
- **Service type & amperage** (e.g., 200A Panel Upgrade, 60A Hardwired Level 2 EV Charger, Whole-Home Rewiring)
- **Utility** (LADWP for City of LA; Burbank Water & Power, Glendale Water & Power, Pasadena Water & Power, or SCE outside City of LA)
- **Permit / inspection authority** (LADBS for City of LA, or local city Building & Safety)

## Step 1: Privacy Redaction & WebP Optimization (`img/projects/`)

1. **Inspect and redact PII first:** Check all photos for house/street numbers, customer names, faces (unless consenting AMY Electric team), LADWP/utility account numbers, and readable stickers/labels on panels or meters. Redact/blur sensitive regions before publishing (matching `scripts/redact-photos.py`).
2. **Convert and optimize to `.webp`:**
   - Fix EXIF orientation (`PIL.ImageOps.exif_transpose`) and strip all EXIF metadata.
   - Crop to a 4:3 landscape aspect ratio and resize to `800x600` (primary card image) and `400x300` (`-400w.webp` responsive variant).
   - Save inside `/img/projects/` with SEO-friendly kebab-case filenames including the scope and city, e.g.:
     - `img/projects/200a-panel-upgrade-burbank.webp` (`800x600`)
     - `img/projects/200a-panel-upgrade-burbank-400w.webp` (`400x300`)
3. **Write descriptive local `alt` text** (10–125 characters) describing the electrical work and city (e.g., `"200A main electrical panel upgrade with EV-ready circuits in Burbank, CA"`).

## Step 2: Add Homepage "Electrical Project Profiles" Card (`index.html`)

Insert a new project card inside the grid container under `<h2>Electrical Project Profiles</h2>` in `index.html` matching the exact markup and inline styling of the existing cards:

```html
      <!-- Card N: {City} -->
      <div style="background:rgba(255,255,255,.05); border:1px solid rgba(255,255,255,.1); border-radius:6px; overflow:hidden;">
        <div style="aspect-ratio:4/3; overflow:hidden;"><img width="800" height="600" src="img/projects/{slug}.webp" srcset="img/projects/{slug}-400w.webp 400w, img/projects/{slug}.webp 800w" sizes="(max-width: 768px) calc(100vw - 48px), 340px" alt="{Descriptive local alt text}" loading="lazy" decoding="async" style="width:100%; height:100%; object-fit:cover;"></div>
        <div style="padding:20px;">
          <h3 style="font-family:var(--cond); font-weight:800; font-size:18px; margin:0 0 8px;"><a href="{case-study-or-service-link}" style="color:inherit;">{Project Headline in City}</a></h3>
          <p style="font-size:14px; color:var(--gray); margin:0 0 12px;">{Concise technical summary of scope, amperage, and permit/inspection completion.}</p>
          <p style="font-size:13px; color:var(--gray); margin:0;"><strong>{City} • {Service Type} • {Utility / Certification}</strong></p>
          <div style="margin-top:8px; display:flex; align-items:center; gap:4px;">
            <span style="width:12px; height:12px; border:2px solid var(--gold); border-radius:50%; display:inline-block; flex-shrink:0;"></span>
            <span style="font-size:12px; color:var(--gray)">Permitted &amp; Inspected</span>
          </div>
        </div>
      </div>
```

**Utility & Rebate Accuracy Rule:**
- Tag `LADWP Compliant` (or mention LADWP rebates) **only** for City of LA neighborhoods (e.g., Sherman Oaks, Van Nuys, Winnetka, Studio City, North Hollywood, Valley Village, Encino, Woodland Hills, West LA).
- For non-LADWP cities, state the actual utility (`Burbank Water & Power`, `Glendale Water & Power`, `Pasadena Water & Power`, or `SCE` for Santa Monica / Culver City / Alhambra / etc.) and **never** promise LADWP rebates.

## Step 3: Explicitly Note Permits & Inspection

Every published project card, gallery caption, and case study must explicitly state that permits were pulled and passed final inspection:
- **City of LA:** Permitted and inspected through **LADBS** (Los Angeles Department of Building and Safety) and coordinated with **LADWP** when service/meter release is involved.
- **Independent municipalities:** Permitted and inspected through the local city Building & Safety department (e.g., Burbank Building & Safety, Glendale Building & Safety, Pasadena Planning & Community Development, Santa Monica Building & Safety).
- Always retain the gold-dot `Permitted & Inspected` badge on the homepage project card.

## Step 4: Add to Main Gallery & Update `sitemap.xml`

1. Append the new photo entry to `scripts/photo-manifest.csv` (`source_file,slug,category,caption,city,year`).
2. Run `python3 scripts/process-photos.py` (and `python3 scripts/redact-photos.py` if redactions are registered in `scripts/photo-redactions.json`) to produce the 4 responsive variants (`-400w.webp`, `-800w.webp`, `-1200w.webp`, `-1200w.jpg`) in `img/gallery/`.
3. Run `python3 scripts/update-gallery.py` to regenerate `gallery.html` (first 36 cards + `galleryData` JSON + `ItemList` JSON-LD) and automatically update the `<image:image>` entries under `https://amyelectric.com/gallery` in `sitemap.xml`. Never hand-edit the generated grid or `ItemList` JSON-LD in `gallery.html`.
4. **If adding a new dedicated `case-studies/<slug>.html` page:**
   - Include valid `Electrician` / `LocalBusiness` and `FAQPage` JSON-LD schema.
   - Run `python3 scripts/sync-nav.py` to keep the canonical navigation header in sync.
   - Add the new page `<url>` to `sitemap.xml` (no `<priority>` or `<changefreq>`) and run `python3 scripts/refresh-sitemap-lastmod.py`.

## Step 5: Verify Before Finishing

Run the full site validation suite and verify mobile responsiveness at `390px` viewport width:

```bash
python3 scripts/schema-tool.py validate
python3 scripts/audit-site.py
python3 scripts/audit-skills.py
python3 scripts/sync-nav.py --check
node --test scripts/test-*.mjs
```
