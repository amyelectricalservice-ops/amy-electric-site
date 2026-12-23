#!/usr/bin/env python3
"""Audit programmatic HTML page families for uniqueness, thin content, and sitemap parity.

Measures city-name-masked 5-gram containment against each page's nearest sibling
(excluding header, nav, footer, script, style, noscript, and svg). Report-only
by default; pass --strict to exit non-zero on hard-stop violations (<30% unique,
noindex pages in sitemap.xml, or indexable pages under 300 words).
"""

import argparse
import csv
import glob
import json
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

WARN_UNIQUE_PCT = 40.0
HARD_STOP_UNIQUE_PCT = 30.0
MIN_WORD_COUNT = 300

NON_LADWP_CITIES = {
    "agoura-hills",
    "alhambra",
    "arcadia",
    "bellflower",
    "beverly-hills",
    "burbank",
    "calabasas",
    "carson",
    "covina",
    "culver-city",
    "downey",
    "el-monte",
    "el-segundo",
    "gardena",
    "glendale",
    "hawthorne",
    "inglewood",
    "la-crescenta",
    "long-beach",
    "malibu",
    "manhattan-beach",
    "monrovia",
    "oak-park",
    "pasadena",
    "redondo-beach",
    "san-fernando",
    "santa-clarita",
    "santa-monica",
    "simi-valley",
    "thousand-oaks",
    "torrance",
    "vernon",
    "west-covina",
    "west-hollywood",
    "westlake-village",
}


class BodyTextExtractor(HTMLParser):
    SKIP_TAGS = {"script", "style", "noscript", "svg", "header", "footer", "nav"}

    def __init__(self):
        super().__init__()
        self._skip = []
        self.tokens = []
        self.robots = ""
        self.canonical = ""

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "meta" and d.get("name", "").lower() == "robots":
            self.robots = d.get("content", "")
        elif tag == "link" and "canonical" in d.get("rel", "").lower():
            self.canonical = d.get("href", "")
        if tag in self.SKIP_TAGS:
            self._skip.append(tag)

    def handle_endtag(self, tag):
        if self._skip and self._skip[-1] == tag:
            self._skip.pop()

    def handle_data(self, data):
        if not self._skip:
            text = data.strip()
            if text:
                self.tokens.extend(re.findall(r"[a-z0-9']+", text.lower()))


def shingles(words, k=5):
    if len(words) < k:
        return set()
    return {tuple(words[i : i + k]) for i in range(len(words) - k + 1)}


def load_gsc(path):
    if not path:
        return {}
    data = {}
    with open(path, encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        url_col = reader.fieldnames[0]
        for row in reader:
            url = row[url_col].strip()
            slug = re.sub(r"^https?://[^/]+/", "", url).replace(".html", "").rstrip("/")
            clicks = int(row.get("Clicks", 0) or 0)
            impr = int(row.get("Impressions", 0) or 0)
            pos = float(row.get("Position", 0) or 0)
            if slug in data:
                oc, oi, op = data[slug]
                ti = oi + impr
                data[slug] = (oc + clicks, ti, (op * oi + pos * impr) / ti if ti else pos)
            else:
                data[slug] = (clicks, impr, pos)
    return data


def load_sitemap_urls(path="sitemap.xml"):
    tree = ET.parse(path)
    ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    return {el.text.strip() for el in tree.getroot().findall("sm:url/sm:loc", ns) if el.text}


def family_files(prefix, excludes):
    return [f for f in sorted(glob.glob(f"{prefix}*.html")) if f not in excludes]


def analyze_family(name, files, prefix, sitemap_urls, gsc):
    items = []
    noindexed = []
    sitemap_leaks = []
    ladwp_flags = []

    for f in files:
        html = Path(f).read_text(encoding="utf-8", errors="replace")
        parser = BodyTextExtractor()
        parser.feed(html)
        slug = f[:-5]
        url = f"https://amyelectric.com/{slug}"
        if "noindex" in parser.robots.lower():
            noindexed.append(f)
            if url in sitemap_urls:
                sitemap_leaks.append(f)
            continue

        city_slug = slug.removeprefix(prefix)
        city_tokens = {w for w in city_slug.split("-") if len(w) > 2}
        masked = ["__CITY__" if w in city_tokens else w for w in parser.tokens]
        if prefix == "city-" and city_slug in NON_LADWP_CITIES:
            body_joined = " ".join(parser.tokens)
            # Only flag affirmative LADWP coordination/rebate claims, not negations ("not LADWP").
            if re.search(
                r"(participates in ladwp|full ladwp coordination|ladwp rebate programs)",
                body_joined,
            ):
                ladwp_flags.append(f)

        clicks, impr, pos = gsc.get(slug, (0, 0, 0.0))
        items.append(
            {
                "file": f,
                "slug": slug,
                "word_count": len(parser.tokens),
                "shingles": shingles(masked, 5),
                "clicks": clicks,
                "impressions": impr,
                "position": round(pos, 1),
            }
        )

    results = []
    for i, item in enumerate(items):
        si = item["shingles"]
        best_overlap = 0.0
        best_peer = ""
        for j, other in enumerate(items):
            if i == j:
                continue
            ov = (len(si & other["shingles"]) / len(si) * 100.0) if si else 0.0
            if ov > best_overlap:
                best_overlap = ov
                best_peer = other["file"]
        unique_pct = round(100.0 - best_overlap, 1)
        results.append(
            {
                "file": item["file"],
                "word_count": item["word_count"],
                "max_overlap_pct": round(best_overlap, 1),
                "unique_pct": unique_pct,
                "nearest_sibling": best_peer,
                "clicks": item["clicks"],
                "impressions": item["impressions"],
                "position": item["position"],
            }
        )

    avg_overlap = sum(r["max_overlap_pct"] for r in results) / len(results) if results else 0.0
    warn_count = sum(1 for r in results if r["unique_pct"] < WARN_UNIQUE_PCT)
    hard_stop_count = sum(1 for r in results if r["unique_pct"] < HARD_STOP_UNIQUE_PCT)
    thin_wc_count = sum(1 for r in results if r["word_count"] < MIN_WORD_COUNT)
    return {
        "family": name,
        "indexable": len(results),
        "noindex": len(noindexed),
        "avg_max_overlap_pct": round(avg_overlap, 1),
        "warn_lt_40": warn_count,
        "hard_stop_lt_30": hard_stop_count,
        "thin_wc_lt_300": thin_wc_count,
        "sitemap_leaks": sitemap_leaks,
        "ladwp_flags": ladwp_flags,
        "pages": sorted(results, key=lambda r: r["unique_pct"]),
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--gsc", help="Optional GSC Pages.csv export path")
    ap.add_argument("--json-out", help="Write full JSON report to this path")
    ap.add_argument("--strict", action="store_true", help="Exit 1 on hard-stop violations")
    args = ap.parse_args()

    sitemap_urls = load_sitemap_urls()
    gsc = load_gsc(args.gsc)

    families = [
        ("city", family_files("city-", set()), "city-"),
        (
            "ev-charger",
            family_files(
                "ev-charger-installation-",
                {
                    "ev-charger-installation-los-angeles.html",
                    "ev-charger-installation-cost-los-angeles.html",
                },
            ),
            "ev-charger-installation-",
        ),
        (
            "panel-upgrade",
            family_files(
                "panel-upgrade-",
                {
                    "panel-upgrade-los-angeles.html",
                    "panel-upgrade-cost-los-angeles.html",
                },
            ),
            "panel-upgrade-",
        ),
        (
            "whole-home-rewiring",
            family_files(
                "whole-home-rewiring-",
                {"whole-home-rewiring-los-angeles.html"},
            ),
            "whole-home-rewiring-",
        ),
    ]

    reports = [
        analyze_family(name, files, prefix, sitemap_urls, gsc) for name, files, prefix in families
    ]

    print("Family               Idx  NoIdx  AvgOv%  <40%  <30%  <300w  Leaks  LADWP")
    print("-" * 74)
    violations = 0
    for r in reports:
        print(
            f"{r['family']:20s} {r['indexable']:3d}  {r['noindex']:5d}  "
            f"{r['avg_max_overlap_pct']:6.1f}  {r['warn_lt_40']:4d}  "
            f"{r['hard_stop_lt_30']:4d}  {r['thin_wc_lt_300']:5d}  "
            f"{len(r['sitemap_leaks']):5d}  {len(r['ladwp_flags']):5d}"
        )
        if r["sitemap_leaks"]:
            print(f"  SITEMAP LEAKS: {r['sitemap_leaks']}")
            violations += len(r["sitemap_leaks"])
        if r["ladwp_flags"]:
            print(f"  LADWP FLAGS: {r['ladwp_flags']}")
            violations += len(r["ladwp_flags"])
        if r["hard_stop_lt_30"]:
            violations += r["hard_stop_lt_30"]
        if r["thin_wc_lt_300"]:
            violations += r["thin_wc_lt_300"]

    if args.json_out:
        Path(args.json_out).write_text(json.dumps(reports, indent=2) + "\n", encoding="utf-8")
        print(f"\nWrote JSON report to {args.json_out}")

    if args.strict and violations > 0:
        print(f"\nSTRICT FAIL: {violations} violation(s) found.", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
