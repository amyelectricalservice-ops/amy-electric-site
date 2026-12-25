---
description: Guardrails for HTML/CSS bulk edits, CSP async stylesheets, mobile CLS, Gmail CLI, and linked worktrees in amy-electric-site.
---

# AMY Electric — Web, CSP & Worktree Guardrails

- **Bulk HTML / `data-async-css` edits:** After rebasing or running scripts that rewrite `<link>` tags across HTML files, verify zero literal escaped quotes remain (`grep -rl 'rel=\\"stylesheet\\"' *.html blog/*.html case-studies/*.html` must return empty) and confirm in headless Chromium (`/usr/bin/chromium`) that `document.styleSheets` loads and `securitypolicyviolation` count is `0` on `workers.dev`.
- **Inline critical CSS & mobile CLS:** When adding async `css/style.min.css` loading, keep the `@media(max-width:680px)` `.page-hero` padding/flex-column `order` rules (and above-the-fold `.ctas` / `.trust-bar` layout rules) mirrored inside each page's inline `<style>` block so first paint matches `css/src/10-responsive.css` without shifting after CSS arrives.
- **Gmail CLI namespaces:** Use the nested subcommand form (`gmail mutate send`, `gmail readonly ...`) rather than deprecated flat commands (`gmail send`). Keep `AGY_ACCOUNT=a.m.y.electricalservice@gmail.com` for AMY Electric emails.
- **Linked worktrees & PR merges:** Before running `gh pr merge --delete-branch`, remember it cannot delete a branch checked out in the current worktree, may remove another worktree tied to that branch, and `git checkout main` fails while `main` is checked out in `/home/amram/WEBSITE`.
