---
description: "Weekly Monday 8:00 AM PT automated SEO, schema, image, and municipal utility audit for amyelectric.com"
schedule: "0 8 * * 1"
timezone: "America/Los_Angeles"
---

# Weekly Automated SEO & Schema Audit (`/automation`)

Run this workflow every **Monday at 8:00 AM PT** to verify technical SEO, JSON-LD schema integrity, image compliance, and utility/rebate accuracy across `amyelectric.com`.

## Step 1: Rebuild & Start Local Preview

1. Ensure production CSS and JS bundles match their source files:
   ```bash
   python3 scripts/build-css.py
   python3 scripts/build-js.py
   python3 scripts/build-estimator.py
   python3 scripts/build-leadform.py
   ```
2. Start a temporary local static HTTP preview (`python3 -m http.server 8787 --bind 127.0.0.1`) when running browser verification.

## Step 2: Run Full SEO, Schema & Utility Checks

Run the following checks from the repository root:

```bash
python3 scripts/schema-tool.py validate
python3 scripts/audit-site.py
python3 scripts/audit-skills.py
python3 scripts/sync-nav.py --check
python3 scripts/weekly-seo-audit.py --report seo-workspace/weekly-seo-audit-report.md
python3 scripts/weekly-seo-audit.py --strict-meta --min-words 600 --paths \
  city-sherman-oaks.html city-studio-city.html city-burbank.html city-glendale.html
node --test scripts/test-*.mjs
```

Verify every indexable HTML route satisfies:
1. **Unique `<title>`** (`50–60` characters target; strictly enforced on hyper-local landing pages).
2. **Unique `<meta name="description">`** (`140–160` characters target; strictly enforced on hyper-local landing pages).
3. **Single `<h1>`** per page.
4. **Valid JSON-LD syntax** on every `<script type="application/ld+json">` block, with `ElectricalContractor` / `Electrician`, `Service`, and `FAQPage` verified across city/service pages.
5. **Zero broken internal links** across pages and `_redirects`.
6. **`.webp` images with non-empty `alt` attributes** inside `<main>`.
7. **Utility & Rebate Accuracy:** `Burbank` and `Glendale` pages never reference `LADWP` rebates or LADWP coordination anywhere outside the shared header navigation.

## Step 3: Report Artifact & Auto-Fix PR

1. Save the generated summary report (`seo-workspace/weekly-seo-audit-report.md` and/or an Artifact) summarizing pages scanned, errors, advisories, and schema coverage.
2. If any errors are found:
   - Create a dedicated branch (`git checkout -b fix/weekly-seo-audit-YYYY-MM-DD`). Never push directly to `main`.
   - Fix the failing metadata, schema, broken link, image attribute, or utility reference, re-run all checks until green, and open a pull request via `gh pr create`.
