#!/usr/bin/env python3
"""Enrich whole-home-rewiring-*.html geo pages from scripts/data/rewiring-geo.json.

Idempotent: replaces the visible FAQ items inside the Frequently Asked Questions
section and updates the FAQPage JSON-LD block to match verbatim.
"""

import html
import json
import re
import sys
from pathlib import Path

DATA_PATH = Path("scripts/data/rewiring-geo.json")


def render_faq_details(faqs):
    items = []
    for f in faqs:
        q = html.escape(f["q"])
        a = html.escape(f["a"]).replace(
            "(818) 302-5614", '<a href="tel:18183025614">(818) 302-5614</a>'
        )
        items.append(
            '      <details style="background:var(--navy2);border:1px solid var(--mid);'
            'border-radius:var(--radius);padding:16px 20px">\n'
            '        <summary style="font-family:var(--cond);font-size:18px;font-weight:700;'
            'cursor:pointer;list-style:none;display:flex;justify-content:space-between;'
            f'align-items:center">{q} <span style="color:var(--gold)">+</span></summary>\n'
            '        <p style="margin-top:12px;color:rgba(244,241,235,.8);font-size:15px;'
            f'line-height:1.7">{a}</p>\n'
            "      </details>"
        )
    return "\n".join(items)


def render_faq_jsonld(faqs):
    payload = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": [
            {
                "@type": "Question",
                "name": f["q"],
                "acceptedAnswer": {"@type": "Answer", "text": f["a"]},
            }
            for f in faqs
        ],
    }
    return (
        '<script type="application/ld+json">\n'
        + json.dumps(payload, indent=2, ensure_ascii=False)
        + "\n</script>"
    )


def enrich_page(slug, rec):
    path = Path(f"whole-home-rewiring-{slug}.html")
    text = path.read_text(encoding="utf-8")

    # Replace the FAQ list block inside the Frequently Asked Questions section.
    sec_pat = re.compile(
        r'(<div class="section-label">Frequently Asked Questions</div>.*?'
        r'<div style="margin-top:24px;display:flex;flex-direction:column;gap:12px">)'
        r'.*?'
        r'(</div>\s*</div>\s*</section>)',
        re.S,
    )
    inner = "\n" + render_faq_details(rec["faqs"]) + "\n    "
    text, n_sec = sec_pat.subn(lambda m: m.group(1) + inner + m.group(2), text, count=1)
    if n_sec != 1:
        raise RuntimeError(f"{path}: expected 1 FAQ section, matched {n_sec}")

    # Replace FAQPage JSON-LD block.
    ld_pat = re.compile(
        r'<script type="application/ld\+json">\s*\{[^{}]*"@type"\s*:\s*"FAQPage".*?</script>',
        re.S,
    )
    new_ld = render_faq_jsonld(rec["faqs"])
    text, n_ld = ld_pat.subn(lambda _m: new_ld, text, count=1)
    if n_ld != 1:
        raise RuntimeError(f"{path}: expected 1 FAQPage JSON-LD block, matched {n_ld}")

    path.write_text(text, encoding="utf-8")
    return path


def main():
    data_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DATA_PATH
    data = json.loads(data_path.read_text(encoding="utf-8"))
    for slug, rec in data.items():
        print(f"Enriched {enrich_page(slug, rec)}")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
