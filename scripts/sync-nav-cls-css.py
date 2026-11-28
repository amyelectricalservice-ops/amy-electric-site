#!/usr/bin/env python3
"""Sync inline critical nav CLS rules into production HTML files.

Prevents header layout shift (CLS) before css/style.min.css finishes loading by
matching desktop nav nowrap, weight 700 (preloaded), and .nav-more summary
layout in the inline <style> block. Idempotent.

Usage:
    python3 scripts/sync-nav-cls-css.py            # apply
    python3 scripts/sync-nav-cls-css.py --dry-run  # report only
"""
import glob
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IGNORE_PREFIXES = (
    'reports/', '.', 'amyelectric-site/', 'templates/', 'partials/', 'open-seo/',
    'accessibility-audit/', 'admin/', 'audit/', 'estimator-app/',
    'builder/', 'node_modules/', '.cloudflare/', '.wrangler/',
)
MARKER = '/*nav-cls-fix*/'
ANCHOR = '/*nav-book*/'
BLOCK = (
    MARKER
    + "nav a,.badge,.trust-item{font-weight:700}"
    + "nav a{white-space:nowrap}"
    + ".nav-more{position:relative}"
    + ".nav-more>summary{display:flex;align-items:center;gap:6px;list-style:none;"
    + "cursor:pointer;font-family:var(--cond);font-weight:700;font-size:15px;"
    + "letter-spacing:.04em;text-transform:uppercase;color:var(--gray);"
    + "padding:8px 12px;border-radius:var(--radius);white-space:nowrap}"
    + ".nav-more>summary::-webkit-details-marker{display:none}"
    + ".nav-more>summary::after{content:'\\25BE';font-size:10px;line-height:1;margin-top:2px}"
    + ".nav-more-panel{position:absolute;top:calc(100% + 10px);right:0;z-index:130}"
    + "@media(max-width:1024px)and(min-width:681px){nav a,.nav-more>summary{font-size:14px;padding:7px 9px}}"
    + "@media(min-width:681px){nav{flex-wrap:nowrap}}"
)
EXISTING_RE = re.compile(re.escape(MARKER) + r'.*?(?=/\*nav-book\*/|</style>)', re.S)


def production_files():
    files = sorted(glob.glob(os.path.join(ROOT, '**', '*.html'), recursive=True))
    out = []
    for path in files:
        rel = os.path.relpath(path, ROOT)
        if not any(rel.startswith(p) for p in IGNORE_PREFIXES):
            out.append((rel, path))
    return out


def sync_file(path):
    with open(path, encoding='utf-8') as fh:
        html = fh.read()
    if '<style>' not in html:
        return False, 'no-style'
    if MARKER in html:
        new_html = EXISTING_RE.sub(lambda _: BLOCK, html, count=1)
    elif ANCHOR in html:
        new_html = html.replace(ANCHOR, BLOCK + ANCHOR, 1)
    else:
        new_html = html.replace('</style>', BLOCK + '</style>', 1)
    if new_html == html:
        return False, 'unchanged'
    return new_html, 'updated'


def main():
    dry = '--dry-run' in sys.argv
    changed = 0
    for rel, path in production_files():
        res, status = sync_file(path)
        if status == 'updated':
            changed += 1
            if not dry:
                with open(path, 'w', encoding='utf-8') as fh:
                    fh.write(res)
    verb = 'would update' if dry else 'updated'
    print(f'{verb} {changed} page(s)')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
