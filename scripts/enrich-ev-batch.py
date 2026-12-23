#!/usr/bin/env python3
"""Enrich ev-charger-installation-*.html geo pages from a JSON dataset.

Idempotent: replaces the visible FAQ list items and updates the FAQPage JSON-LD
block verbatim. Supports both compact (`faq-list`) and long (`faq-list text-left`)
EV page templates.
"""

import html
import json
import re
import sys
from pathlib import Path

DATA_PATH = Path("scripts/data/ev-batch1.json")


def render_faq_details(faqs, chevron=False):
    out = []
    for f in faqs:
        q = html.escape(f["q"])
        a = html.escape(f["a"]).replace(
            "(818) 302-5614", '<a href="tel:18183025614">(818) 302-5614</a>'
        )
        chev = ' <span class="faq-chevron">▾</span>' if chevron else ""
        out.append(
            f'    <details class="faq-item"><summary class="faq-q">{q}{chev}</summary>'
            f'<div class="faq-a">{a}</div></details>'
        )
    return "\n".join(out)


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
    path = Path(f"ev-charger-installation-{slug}.html")
    text = path.read_text(encoding="utf-8")

    # Compact template: <div class="faq-list">...</div></div></section>
    pat_compact = re.compile(
        r'(<div class="faq-list">).*?(</div>\s*</div>\s*</section>)',
        re.S,
    )
    # Long template: <div class="faq-list text-left">...</div> before <div style="margin-top:40px;"> or nearby-cities.
    pat_long = re.compile(
        r'(<div class="faq-list text-left">).*?(</div>\s*(?:<div style="margin-top:40px;">|<p class="nearby-cities">|</div>\s*</section>))',
        re.S,
    )

    text, n = pat_compact.subn(
        lambda m: m.group(1) + "\n" + render_faq_details(rec["faqs"], False) + "\n  " + m.group(2),
        text,
        count=1,
    )
    if n == 0:
        text, n = pat_long.subn(
            lambda m: m.group(1) + "\n" + render_faq_details(rec["faqs"], True) + "\n  " + m.group(2),
            text,
            count=1,
        )
    if n != 1:
        raise RuntimeError(f"{path}: expected 1 FAQ list block, matched {n}")

    ld_pat = re.compile(
        r'<script type="application/ld\+json">\s*\{[^{}]*"@type"\s*:\s*"FAQPage".*?</script>',
        re.S,
    )
    text, n_ld = ld_pat.subn(lambda _m: render_faq_jsonld(rec["faqs"]), text, count=1)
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
