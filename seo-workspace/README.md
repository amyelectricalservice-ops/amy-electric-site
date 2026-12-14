# SEO Workspace — AMY Electric (`amyelectric.com`)

Local SEO workspace for planning, Search Console analysis, competitor intel, outreach, content briefs, and site audits. Everything in this directory is `.assetsignore`d and is never published to `amyelectric.com`.

## Start Here (Every New SEO Session)

1. Read [project-context.md](project-context.md) for business identity, Q1 2027 goals, best-fit vs. excluded work, key pages, and standing preferences.
2. Check [reports/context-status.md](reports/context-status.md) for current MCP/GSC readiness, verified asset counts, and the recommended next workflow.
3. Follow [skills-usage.md](skills-usage.md) and [AGENTS.md](../AGENTS.md) for data-source degradation (`[gsc: file]` -> `[directional: web]` -> `[repo: path]`) when OpenSEO / DataForSEO MCP tools are unavailable.

## Key Documents

| Document | Purpose |
|---|---|
| [project-context.md](project-context.md) | Durable project memory (NAP, scope, Q1 2027 goals, positioning, exclusions, key pages, research log) |
| [reports/context-status.md](reports/context-status.md) | Current `seo-project-setup` checklist, MCP reality check, verified asset inventory, next workflow |
| [reports/seo-audit-2026-12-14.html](reports/seo-audit-2026-12-14.html) | Latest one-page plain-language SEO audit report for `amyelectric.com` |
| [gsc/INSTRUCTIONS.md](gsc/INSTRUCTIONS.md) | Step-by-step guide for exporting and naming fresh Google Search Console CSVs |
| [outreach/citations.md](outreach/citations.md) | Ready-to-submit NAP & copy drafts for Yelp, Apple Business Connect, Bing Places, and BuildZoom |
| [IMPLEMENTATION-ROADMAP.md](IMPLEMENTATION-ROADMAP.md) | Phased SEO roadmap and owner-blocked vs. agent-shipped milestones |
| [skills-usage.md](skills-usage.md) | Vendored SEO/Cloudflare skill inventory and MCP degradation rules |

## Folder Structure

```text
seo-workspace/
  README.md                 # Workspace handbook (this file)
  project-context.md        # Durable business, scope, goal, positioning, and research log context
  IMPLEMENTATION-ROADMAP.md # Multi-phase SEO execution tracker
  skills-usage.md           # Skill catalog and degradation rules
  ads/                      # Google Ads & Local Services Ads notes
  competitors/              # LA competitor profiles and comparison README
  content/                  # Content briefs and drafts
  gsc/                      # Google Search Console CSV exports and intake instructions
  keywords/                 # Keyword opportunity tables and topic clusters
  outreach/                 # Citation drafts, GBP action plan, outreach prospects/templates
  reports/                  # Site audits, Lighthouse/Playwright comparisons, and context status
```

## Standing Preferences

- **Never invent metrics:** Use real GSC export counts, live page checks, or repo auditor outputs; write `unknown` when external volume/KD/backlink tools are disconnected.
- **Preserve strict compliance:** Keep canonical pricing aligned with `js/src/05-estimate-data.js`, enforce LADWP vs. BWP/GWP/PWP/SCE boundaries, and never claim active federal Section 30C tax credits (expired after June 30, 2026).
- **Keep site edits out of `seo-workspace/` PRs unless requested:** Only modify production HTML/CSS/JS via a dedicated branch + PR passing the full `AGENTS.md` gate.
