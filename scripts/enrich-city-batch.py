#!/usr/bin/env python3
"""Enrich Batch 1 city-*.html pages from scripts/data/cities-batch1.json.

Idempotent: replaces the Local Knowledge section, adds a structured Utility /
Permitting / Housing Electrical Profile section, swaps the boilerplate 5-item
FAQ list with 5 city-specific FAQs, and updates the FAQPage JSON-LD block to
match verbatim.
"""

import html
import json
import re
import sys
from pathlib import Path

DATA_PATH = Path("scripts/data/cities-batch1.json")


def render_profile_section(city):
    name = html.escape(city["name"])
    rows = "\n".join(
        f'    <div class="card"><h3>{html.escape(k)}</h3><p style="font-size:15px;">{html.escape(v)}</p></div>'
        for k, v in city["profile_items"]
    )
    return (
        '<section class="section-pad"><div class="wrap">\n'
        f'<div class="section-label">{name} Electrical Profile</div>\n'
        f"  <h2>{name} Utility, Permitting &amp; Housing Snapshot</h2>\n"
        f'  <p style="max-width:740px;">{html.escape(city["local_intro"])}</p>\n'
        f'  <p style="max-width:740px;margin-top:12px;"><strong>ZIP Codes:</strong> {html.escape(city["zip_codes"])} · '
        f'<strong>Key Corridors:</strong> {html.escape(city["corridors"])} · '
        f'<strong>Housing Stock:</strong> {html.escape(city["housing_era"])}.</p>\n'
        '  <div class="card-grid mt-lg">\n'
        f"{rows}\n"
        "  </div>\n"
        f'  <p style="max-width:740px;margin-top:20px;"><strong>EV Charging in {name}:</strong> {html.escape(city["ev_local_note"])}</p>\n'
        f'  <p style="max-width:740px;margin-top:10px;"><strong>Permitting Note:</strong> {html.escape(city["permit_note"])}</p>\n'
        "</div></section>"
    )


def render_faq_details(faqs):
    out = []
    for f in faqs:
        q = html.escape(f["q"])
        a = html.escape(f["a"]).replace(
            "(818) 302-5614", '<a href="tel:18183025614">(818) 302-5614</a>'
        )
        out.append(
            f'    <details class="faq-item"><summary class="faq-q">{q} '
            f'<span class="faq-chevron">▾</span></summary><div class="faq-a">{a}</div></details>'
        )
    return "\n".join(out)


def render_faq_jsonld(faqs):
    entities = [
        {
            "@type": "Question",
            "name": f["q"],
            "acceptedAnswer": {"@type": "Answer", "text": f["a"]},
        }
        for f in faqs
    ]
    payload = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": entities,
    }
    return '<script type="application/ld+json">\n' + json.dumps(payload, indent=2, ensure_ascii=False) + "\n</script>"


def enrich_page(slug, city):
    path = Path(f"city-{slug}.html")
    text = path.read_text(encoding="utf-8")
    name = city["name"]

    # 1. Replace Local Knowledge (Template A) or Local Service (Template B) section.
    profile_html = render_profile_section(city)
    lk_pat_a = re.compile(
        r'<section class="section-pad"><div class="wrap">\s*<div class="section-label">(?:Local Knowledge|[^>]*Electrical Profile)</div>.*?</section>',
        re.S,
    )
    lk_pat_b = re.compile(
        r'<section class="section section-alt">\s*<div class="wrap">\s*<span class="section-label">Local Service</span>.*?</section>',
        re.S,
    )
    lk_pat_c = re.compile(
        r'<section class="section-navy">\s*<div class="wrap">\s*<div class="section-label">Neighborhood-aware planning</div>.*?</section>',
        re.S,
    )
    text, n_lk = lk_pat_a.subn(lambda _m: profile_html, text, count=1)
    if n_lk == 0:
        text, n_lk = lk_pat_b.subn(lambda _m: profile_html, text, count=1)
    if n_lk == 0:
        text, n_lk = lk_pat_c.subn(lambda _m: profile_html, text, count=1)
    if n_lk != 1:
        raise RuntimeError(f"{path}: expected 1 Local Knowledge/Service section, matched {n_lk}")

    # 2. Replace visible FAQ list items (Template A: faq-list text-left, Template B: faq-list).
    faq_pat_a = re.compile(
        r'(<div class="faq-list text-left">).*?(</div>\s*(?:<p class="nearby-cities">|</div>\s*</section>))',
        re.S,
    )
    faq_pat_b = re.compile(
        r'(<div class="faq-list">).*?(</div>\s*</div>\s*</section>)',
        re.S,
    )
    faq_inner = "\n" + render_faq_details(city["faqs"]) + "\n  "
    text, n_faq = faq_pat_a.subn(lambda m: m.group(1) + faq_inner + m.group(2), text, count=1)
    if n_faq == 0:
        text, n_faq = faq_pat_b.subn(lambda m: m.group(1) + faq_inner + m.group(2), text, count=1)
    if n_faq != 1:
        raise RuntimeError(f"{path}: expected 1 FAQ list block, matched {n_faq}")

    # 3. Replace FAQPage JSON-LD block.
    ld_pat = re.compile(
        r'<script type="application/ld\+json">\s*\{[^{}]*"@type"\s*:\s*"FAQPage".*?</script>',
        re.S,
    )
    new_ld = render_faq_jsonld(city["faqs"])
    text, n_ld = ld_pat.subn(lambda _m: new_ld, text, count=1)
    if n_ld != 1:
        raise RuntimeError(f"{path}: expected 1 FAQPage JSON-LD block, matched {n_ld}")

    # 4. Also tighten any duplicated "Gardena Gardena" style typos if present.
    text = re.sub(rf"\b{re.escape(name)}\s+{re.escape(name)}\b", name, text)

    path.write_text(text, encoding="utf-8")
    return path


def main():
    data_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DATA_PATH
    data = json.loads(data_path.read_text(encoding="utf-8"))
    for slug, city in data.items():
        p = enrich_page(slug, city)
        print(f"Enriched {p}")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
