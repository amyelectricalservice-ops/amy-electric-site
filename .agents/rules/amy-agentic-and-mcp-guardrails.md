---
description: Guardrails for AMY Electric MCP endpoints, agent-skills digest parity, strict-CSP geo injection, Cloudflare Bot Fight Mode, and is-agentic verification.
---

# AMY Electric — Agentic, MCP & Bot-Traffic Guardrails

- **Cloudflare Bot Fight Mode (Free plan):** Do **not** re-enable domain-wide **Bot Fight Mode** on `amyelectric.com` unless upgrading to a plan with verified-bot allowlists. On the Free plan it challenges verified AI crawlers (e.g., `PerplexityBot`) even when AI Crawl Control is set to *Allow* and Custom WAF rules are empty. Rely on HTTP DDoS attack protection, Cloudflare managed ruleset, Browser Integrity Check, Hotlink Protection, and the `POST /api/contact` rate-limiting rule instead.
- **`SKILL.md` SHA-256 parity:** Whenever `.well-known/agent-skills/SKILL.md` changes, recompute `sha256sum .well-known/agent-skills/SKILL.md` and update the `digest` field in **both** `.well-known/agent-skills/index.json` and the dynamic handler in `worker.js`.
- **MCP & WebMCP tool naming:** Keep tool names unified in `snake_case` across `worker.js` (`/mcp`), `.well-known/mcp/server-card.json`, `.well-known/agent-skills/SKILL.md`, and `js/webmcp.js`.
- **Strict-CSP `injectGeoCity()`:** Keep `<script type="application/json" id="amy-geo-city">` (never inline executable JS) **and** keep `.replace(/</g, '\\u003c')` inside `JSON.stringify(city)`.
- **Agent-friendly 404s & discovery:** Preserve `Content-Type: text/markdown; charset=utf-8` + `Vary: Accept` on 404s when `Accept: text/markdown` is sent, `item` links in `/.well-known/api-catalog`, `operationId` + JSON response schemas in `/openapi.json`, `nbf`/`exp` in `/.well-known/http-message-signatures-directory`, and the JSON response on `/?mode=agent`. Guarded by `scripts/test-worker-mcp.mjs`.
- **`is-agentic` verification:** `npx is-agentic amyelectric.com --json` returns the **cached** report when one already exists. After deploying agent-surface changes, trigger a fresh re-scan at `https://is-agentic.com/scan/amyelectric.com`.
