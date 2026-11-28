#!/usr/bin/env python3
"""Mirror the mobile touch-target rules into each page's inline critical CSS.

Above-the-fold elements (topbar phone, breadcrumb) only change height under
these rules, so the inlined critical block has to carry them too — otherwise a
phone would paint at the old size and then shift when css/style.min.css
applies (CLS).  The rules live in css/src/10-responsive.css; this script copies
that one block into the inline critical <style> block of every production HTML
page that has one, updating existing /*touch-targets*/ blocks idempotently.

    python3 scripts/sync-mobile-touch-css.py            # apply
    python3 scripts/sync-mobile-touch-css.py --dry-run  # report only
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(ROOT, "css", "src", "10-responsive.css")
MARKER = "/*touch-targets*/"
ANCHOR = "/*nav-book*/"
START = "/* ── MOBILE TOUCH TARGETS"
EXISTING_RE = re.compile(
    re.escape(MARKER) + r".*?(?=/\*nav-cls-fix\*/|/\*nav-book\*/|</style>)",
    re.S,
)
IGNORE_PREFIXES = (
    "reports/",
    ".",
    "amyelectric-site/",
    "templates/",
    "partials/",
    "open-seo/",
    "accessibility-audit/",
    "admin/",
    "audit/",
    "estimator-app/",
    "builder/",
    "node_modules/",
    ".cloudflare/",
    ".wrangler/",
)


def minify(css: str) -> str:
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.DOTALL)
    css = re.sub(r"\s+", " ", css)
    css = re.sub(r"\s*{\s*", "{", css)
    css = re.sub(r"\s*}\s*", "}", css)
    css = re.sub(r"\s*;\s*", ";", css)
    css = re.sub(r"\s*:\s*", ":", css)
    return css.strip()


def touch_block() -> str:
    with open(SOURCE, encoding="utf-8") as fh:
        css = fh.read()
    idx = css.find(START)
    if idx == -1:
        raise SystemExit(f"ERROR: touch-target block not found in {SOURCE}")
    return MARKER + minify(css[idx:])


def production_pages() -> list[str]:
    candidates = sorted(
        set(
            glob.glob(os.path.join(ROOT, "*.html"))
            + glob.glob(os.path.join(ROOT, "blog", "*.html"))
            + glob.glob(os.path.join(ROOT, "case-studies", "*.html"))
        )
    )
    out = []
    for path in candidates:
        rel = os.path.relpath(path, ROOT).replace(os.sep, "/")
        if any(rel.startswith(p) for p in IGNORE_PREFIXES):
            continue
        out.append(path)
    return out


def main() -> int:
    dry = "--dry-run" in sys.argv
    block = touch_block()
    pages = production_pages()
    added, updated, current, absent = [], [], [], []

    for path in pages:
        rel = os.path.relpath(path, ROOT)
        with open(path, encoding="utf-8") as fh:
            html = fh.read()
        if MARKER in html:
            new = EXISTING_RE.sub(lambda _: block, html, count=1)
            if new == html:
                current.append(rel)
                continue
            updated.append(rel)
        elif "/*nav-cls-fix*/" in html:
            new = html.replace("/*nav-cls-fix*/", block + "/*nav-cls-fix*/", 1)
            added.append(rel)
        elif ANCHOR in html:
            new = html.replace(ANCHOR, block + ANCHOR, 1)
            added.append(rel)
        else:
            absent.append(rel)
            continue

        if not dry:
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(new)

    verb_add = "would add" if dry else "added"
    verb_upd = "would update" if dry else "updated"
    print(f"{verb_add} inline touch-target CSS to {len(added)} pages; {verb_upd} {len(updated)} pages")
    if current:
        print(f"already current: {len(current)}")
    if absent:
        print(f"no inline critical block (skipped): {len(absent)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
