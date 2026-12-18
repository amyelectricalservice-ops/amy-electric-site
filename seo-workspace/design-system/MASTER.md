# AMY Electric — Design System (`MASTER.md`)

**Aesthetic Direction:** Navy & Gold *Trust & Authority / Circuital Cartography*  
**Generated With:** `/ui-ux-pro-max` adapted to AMY Electric's existing production tokens (`css/src/00-design-tokens.css`–`12-gallery.css`), `seo-workspace/reports/design_philosophy.md`, and `AGENTS.md`.  
**Storage Location:** `seo-workspace/design-system/MASTER.md` (`.assetsignore`d; never place under the repo root where Cloudflare Assets would serve it publicly).

---

## 1. Color Palette & Surface Tokens

| Token | Value | Role |
| :--- | :--- | :--- |
| `--navy` / `--color-bg` | `#0b1628` | Primary deep-slate canvas |
| `--navy2` / `--color-bg-light` | `#122040` | Elevated section / card surface |
| `--navy3` | `#22406e` | Raised disc / interactive badge surface |
| `--mid` | `#1e3055` | Divider borders and tile hover state |
| `--gold` / `--color-primary` | `#f5a623` | Primary brand accent & CTA fill (high contrast with `#0b1628`) |
| `--gold2` | `#e8951a` | Gold gradient tail / hover accent |
| `--white` / `--color-text` | `#f4f1eb` | Warm off-white primary text |
| `--gray` / `--color-text-muted` | `#98a6b8` | Muted metadata & secondary copy |
| `--surface-card` | `linear-gradient(180deg, rgba(255,255,255,.045) 0%, rgba(255,255,255,.018) 100%)` | Subtle architectural depth on cards |
| `--border-subtle` | `rgba(255,255,255,.1)` | Default hairline card border |
| `--border-gold` | `rgba(245,166,35,.32)` | Active / featured / credential border |

- Always preserve WCAG 4.5:1+ contrast (`#0b1628` on `#f5a623` gold CTAs; `#f4f1eb` / `rgba(244,241,235,.85)` on `#0b1628` / `#122040`).

---

## 2. Typography

- **Display / UI:** `'Barlow Condensed'` (self-hosted woff2, weights `600/700/800`) with metric-matched `'Barlow Condensed Fallback'`.
- **Body / Editorial:** `'Source Serif 4'` (self-hosted woff2, weights `400/600`) with metric-matched Georgia/Times fallbacks.
- **Numeric Precision:** Apply `font-variant-numeric: tabular-nums` on price cells (`.price-table .price`) and ratings.
- **Section Labels:** `.section-label` carries a `20px × 2px` leading gold architectural bar (`::before`) echoing bus-bar schematic markers.

---

## 3. Iconography & Imagery Rules

- **No UI emojis:** Use consistent Lucide-style inline stroke SVGs (`viewBox="0 0 24 24"`, `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `aria-hidden="true"`).
- **Consistent sizing:** `14px` in pill badges, `18px` in buttons & trust bars, `20px` in sticky mobile bar, `24px` inside `48×48px` `.tile-icon` badges.
- **Photography over placeholders:** Replace decorative icon placeholders with real redacted WebP/JPEG project photography (`<picture>` with `400w/800w/1200w`, explicit `width`/`height`, `loading="lazy"`, `decoding="async"`, descriptive LA alt text).

---

## 4. Interaction, Accessibility & Performance Invariants

- **Stable hover states:** Never use layout-shifting hover transforms on cards, buttons, or badges. Use border-color, background-color, opacity (`::before` gold bar), and box-shadow transitions (`180–250ms`). Contained `overflow: hidden` image zooms inside `.project-media` / `.gallery-item` are permitted.
- **Keyboard & touch:** Visible `2px solid var(--gold)` `:focus-visible` outline with `2px` offset; `cursor: pointer` on clickable cards/controls; `48px × 48px` minimum mobile touch target on real controls (`css/src/10-responsive.css`, prose links exempt per WCAG 2.5.8).
- **Reduced motion:** Honor `@media (prefers-reduced-motion: reduce)` globally (`css/src/01-base.css`).
- **Zero-CLS geometry:** Never alter `.topbar`, `.nav-book`, or `.btn` outer padding/height without syncing inline critical CSS and `scripts/sync-nav.py`.
- **Mobile overflow:** `0px` horizontal overflow at `390px` and `1440px`. Always rebuild via `python3 scripts/build-css.py` — never hand-edit `.min.` files.
