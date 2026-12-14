#!/usr/bin/env python3
"""Weekly SEO, Schema, Image & Municipal Utility Accuracy Audit.

Checks indexable HTML routes (or specific --paths) for:
  - Unique <title> (strict 50-60 chars with --strict-meta, <=70 default)
  - Unique <meta name="description"> (strict 140-160 chars with --strict-meta, 50-165 default)
  - Single <h1>
  - Valid JSON-LD syntax; ElectricalContractor/Electrician, Service, and FAQPage on city/service pages
  - Zero broken internal links (resolving HTML files and _redirects)
  - Images inside <main> use .webp (or <picture> with .webp <source>) and non-empty alt
  - Municipal utility accuracy: Burbank & Glendale pages must not mention LADWP outside <header>
  - Optional minimum <main> word count (--min-words)

Usage:
  python3 scripts/weekly-seo-audit.py
  python3 scripts/weekly-seo-audit.py --strict-meta --min-words 600 --paths city-sherman-oaks.html ...
  python3 scripts/weekly-seo-audit.py --report seo-workspace/weekly-audit.md
"""
import argparse
import glob
import html as htmlmod
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent
IGNORE_PREFIXES = (
    "reports/", "seo-workspace/", ".", "amyelectric-site/", "templates/",
    "partials/", "open-seo/", "accessibility-audit/", "admin/", "audit/",
    "estimator-app/", "builder/", "node_modules/", ".cloudflare/", ".wrangler/",
)
NON_LADWP_CITIES = ("burbank", "glendale")


def discover_html_files():
    out = []
    for f in sorted(glob.glob("**/*.html", recursive=True, root_dir=ROOT)):
        if any(f.startswith(p) for p in IGNORE_PREFIXES):
            continue
        if f in ("404.html", "seo-audit-report.html"):
            continue
        out.append(f)
    return out


def load_redirects():
    redirects = set()
    rpath = ROOT / "_redirects"
    if not rpath.exists():
        return redirects
    for line in rpath.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split()
        if len(parts) >= 2:
            redirects.add(parts[0].strip("/").split("?")[0])
    return redirects


def target_exists(raw_href, base_dir, redirects):
    path = unquote(raw_href.split("#", 1)[0].split("?", 1)[0].strip())
    if not path:
        return True
    if path.startswith("/"):
        rel = path.lstrip("/")
    else:
        rel = os.path.normpath(os.path.join(base_dir, path)).lstrip("./")
    if rel in redirects or rel.rstrip("/") in redirects:
        return True
    candidates = [rel, f"{rel}.html", os.path.join(rel, "index.html")]
    return any((ROOT / c).exists() for c in candidates if c)


def strip_tags(text):
    clean = re.sub(r"<(script|style)\b[^>]*>.*?</\1>", " ", text, flags=re.S | re.I)
    clean = re.sub(r"<[^>]+>", " ", clean)
    return re.sub(r"\s+", " ", htmlmod.unescape(clean)).strip()


def extract_jsonld_types(html_text):
    types = set()
    syntax_errors = []
    for idx, m in enumerate(
        re.finditer(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', html_text, re.S | re.I),
        start=1,
    ):
        raw = m.group(1).strip()
        try:
            data = json.loads(raw)
        except json.JSONDecodeError as exc:
            syntax_errors.append(f"block #{idx}: {exc}")
            continue
        objs = [data] if isinstance(data, dict) else (data if isinstance(data, list) else [])
        for obj in list(objs):
            if isinstance(obj, dict) and isinstance(obj.get("@graph"), list):
                objs.extend(obj["@graph"])
        for obj in objs:
            if not isinstance(obj, dict):
                continue
            t = obj.get("@type")
            if isinstance(t, str):
                types.add(t)
            elif isinstance(t, list):
                types.update(x for x in t if isinstance(x, str))
    return types, syntax_errors


def is_city_or_service(rel_path):
    if rel_path.startswith(("blog/", "case-studies/")):
        return False
    name = os.path.basename(rel_path)
    return name.startswith(("city-", "ev-charger-", "panel-upgrade-", "whole-home-rewiring-"))


def is_non_ladwp_city_page(rel_path):
    stem = Path(rel_path).stem
    return any(stem == f"city-{c}" or stem.endswith(f"-{c}") for c in NON_LADWP_CITIES)


def audit_pages(target_paths=None, strict_meta=False, min_words=0):
    all_files = discover_html_files()
    redirects = load_redirects()

    title_map = {}
    desc_map = {}
    for rel in all_files:
        text = (ROOT / rel).read_text(encoding="utf-8", errors="replace")
        if re.search(r'<meta[^>]+name=["\']robots["\'][^>]*noindex', text, re.I):
            continue
        tm = re.search(r"<title>(.*?)</title>", text, re.S | re.I)
        if tm:
            tval = htmlmod.unescape(tm.group(1)).strip()
            title_map.setdefault(tval, []).append(rel)
        dm = re.search(
            r'<meta\s+name=["\']description["\']\s+content=(["\'])(.*?)\1',
            text,
            re.S | re.I,
        ) or re.search(
            r'<meta\s+content=(["\'])(.*?)\1\s+name=["\']description["\']',
            text,
            re.S | re.I,
        )
        if dm:
            dval = htmlmod.unescape(dm.group(2)).strip()
            desc_map.setdefault(dval, []).append(rel)

    selected = target_paths if target_paths else all_files
    errors = []
    warnings = []
    summaries = []

    for rel in selected:
        fpath = ROOT / rel
        if not fpath.exists():
            errors.append(f"{rel}: file not found")
            continue
        text = fpath.read_text(encoding="utf-8", errors="replace")
        is_noindex = bool(re.search(r'<meta[^>]+name=["\']robots["\'][^>]*noindex', text, re.I))
        if is_noindex and not target_paths:
            continue

        # 1. Title check
        tm = re.search(r"<title>(.*?)</title>", text, re.S | re.I)
        title_str = htmlmod.unescape(tm.group(1)).strip() if tm else ""
        tlen = len(title_str)
        if not title_str:
            errors.append(f"{rel}: missing or empty <title>")
        else:
            if len(title_map.get(title_str, [])) > 1:
                errors.append(f"{rel}: duplicate <title> shared with {[p for p in title_map[title_str] if p != rel]}")
            if strict_meta and not (50 <= tlen <= 60):
                errors.append(f"{rel}: <title> length {tlen} outside 50-60 chars")
            elif not strict_meta and not (50 <= tlen <= 60):
                if tlen > 70 or tlen < 20:
                    errors.append(f"{rel}: <title> length {tlen} out of bounds")
                else:
                    warnings.append(f"{rel}: <title> length {tlen} (target 50-60 chars)")

        # 2. Meta description check
        dm = re.search(
            r'<meta\s+name=["\']description["\']\s+content=(["\'])(.*?)\1',
            text,
            re.S | re.I,
        ) or re.search(
            r'<meta\s+content=(["\'])(.*?)\1\s+name=["\']description["\']',
            text,
            re.S | re.I,
        )
        desc_str = htmlmod.unescape(dm.group(2)).strip() if dm else ""
        dlen = len(desc_str)
        if not desc_str:
            errors.append(f"{rel}: missing meta description")
        else:
            if len(desc_map.get(desc_str, [])) > 1:
                errors.append(f"{rel}: duplicate meta description shared with {[p for p in desc_map[desc_str] if p != rel]}")
            if strict_meta and not (140 <= dlen <= 160):
                errors.append(f"{rel}: meta description length {dlen} outside 140-160 chars")
            elif not strict_meta and not (140 <= dlen <= 160):
                if dlen > 165 or dlen < 50:
                    errors.append(f"{rel}: meta description length {dlen} out of bounds")
                else:
                    warnings.append(f"{rel}: meta description length {dlen} (target 140-160 chars)")

        # 3. Single H1 check
        h1_count = len(re.findall(r"<h1\b", text, re.I))
        if h1_count != 1:
            errors.append(f"{rel}: expected 1 <h1>, found {h1_count}")

        # 4. JSON-LD syntax + schema types
        types, syntax_errors = extract_jsonld_types(text)
        for se in syntax_errors:
            errors.append(f"{rel}: invalid JSON-LD ({se})")
        if target_paths or is_city_or_service(rel):
            if "ElectricalContractor" not in types and "Electrician" not in types:
                errors.append(f"{rel}: missing Electrician/ElectricalContractor JSON-LD")
            if target_paths:
                req_types = ("Article", "ElectricalContractor", "FAQPage") if rel.startswith("blog/") else ("ElectricalContractor", "Service", "FAQPage")
                for req in req_types:
                    if req not in types:
                        errors.append(f"{rel}: missing {req} JSON-LD")

        # 5. Broken internal links
        base_dir = os.path.dirname(rel)
        for hm in re.finditer(r'href="([^"]+)"', text):
            href = hm.group(1)
            if href.startswith(("http://", "https://", "mailto:", "tel:", "sms:", "#", "javascript:")):
                continue
            if not target_exists(href, base_dir, redirects):
                errors.append(f"{rel}: broken internal link -> {href}")

        # 6. Main content checks: word count, .webp images, alt text
        main_m = re.search(r"<main\b[^>]*>(.*?)</main>", text, re.S | re.I)
        main_html = main_m.group(1) if main_m else text
        words = len(re.findall(r"\b[\w'-]+\b", strip_tags(main_html)))
        if min_words and words < min_words:
            errors.append(f"{rel}: <main> has {words} words (< {min_words})")

        # Images inside <main>
        img_region = main_html
        # Strip <picture> blocks that carry a webp <source> before checking standalone <img>
        for pic in re.findall(r"<picture\b.*?</picture>", img_region, re.S | re.I):
            has_webp_src = bool(re.search(r'<source[^>]+srcset="[^"]*\.webp', pic, re.I))
            for im in re.finditer(r"<img\b([^>]*)>", pic, re.I):
                attrs = im.group(1)
                alt_m = re.search(r'\balt="([^"]*)"', attrs, re.I)
                if not alt_m or not alt_m.group(1).strip():
                    errors.append(f"{rel}: image inside <picture> missing non-empty alt")
                src_m = re.search(r'\bsrc="([^"]+)"', attrs, re.I)
                if not has_webp_src and src_m and not src_m.group(1).lower().endswith(".webp"):
                    errors.append(f"{rel}: <picture> missing .webp source ({src_m.group(1)})")
        standalone = re.sub(r"<picture\b.*?</picture>", "", img_region, flags=re.S | re.I)
        for im in re.finditer(r"<img\b([^>]*)>", standalone, re.I):
            attrs = im.group(1)
            src_m = re.search(r'\bsrc="([^"]+)"', attrs, re.I)
            src_val = src_m.group(1) if src_m else ""
            if src_val.startswith("data:image/svg+xml"):
                continue
            alt_m = re.search(r'\balt="([^"]*)"', attrs, re.I)
            if not alt_m or not alt_m.group(1).strip():
                errors.append(f"{rel}: <img> missing non-empty alt")
            if src_val and not src_val.lower().endswith(".webp"):
                errors.append(f"{rel}: non-WebP <img> in <main>: {src_val}")

        # 7. Municipal utility accuracy (never promise LADWP rebates on Burbank/Glendale pages)
        if is_non_ladwp_city_page(rel):
            body_no_header = re.sub(r"<header\b.*?</header>", "", text, flags=re.S | re.I)
            if rel in ("city-burbank.html", "city-glendale.html"):
                if re.search(r"\bLADWP\b", body_no_header, re.I):
                    errors.append(f"{rel}: non-LADWP city page references LADWP outside shared <header>")
            else:
                # Allow explicit negative contrasts ("not LADWP", "rather than LADWP") on legacy pages,
                # while catching any LADWP rebate/program claims.
                cleaned = re.sub(
                    r"(?:rather than|instead of|not|vs\.?)\s+LADWP(?:\s+or\s+SCE)?",
                    "",
                    body_no_header,
                    flags=re.I,
                )
                if re.search(r"\bLADWP\b", cleaned, re.I):
                    errors.append(f"{rel}: non-LADWP municipal page references LADWP outside negative contrast")

        summaries.append({
            "page": rel,
            "title_len": tlen,
            "desc_len": dlen,
            "h1": h1_count,
            "words": words,
            "schemas": sorted(types),
        })

    return summaries, warnings, errors


def write_report(report_path, summaries, warnings, errors):
    lines = [
        "# Weekly SEO & Schema Audit Report",
        "",
        f"- Pages scanned: **{len(summaries)}**",
        f"- Errors: **{len(errors)}**",
        f"- Advisories: **{len(warnings)}**",
        "",
    ]
    if errors:
        lines.append("## Errors")
        for e in errors:
            lines.append(f"- {e}")
        lines.append("")
    if warnings:
        lines.append("## Advisories (Meta Length Targets)")
        for w in warnings[:50]:
            lines.append(f"- {w}")
        if len(warnings) > 50:
            lines.append(f"- ... and {len(warnings) - 50} more")
        lines.append("")
    lines.append("## Sample / Targeted Page Metrics")
    lines.append("| Page | Title Len | Desc Len | H1 | Main Words | JSON-LD Types |")
    lines.append("|---|---:|---:|---:|---:|---|")
    for s in summaries[:30]:
        lines.append(
            f"| `{s['page']}` | {s['title_len']} | {s['desc_len']} | {s['h1']} | {s['words']} | {', '.join(s['schemas'])} |"
        )
    out = Path(report_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description="AMY Electric Weekly SEO & Schema Audit")
    parser.add_argument("--paths", nargs="*", help="Specific relative HTML paths to audit")
    parser.add_argument("--strict-meta", action="store_true", help="Enforce 50-60 title and 140-160 description lengths as errors")
    parser.add_argument("--min-words", type=int, default=0, help="Require at least N words in <main>")
    parser.add_argument("--report", help="Write Markdown summary report to path")
    args = parser.parse_args()

    os.chdir(ROOT)
    summaries, warnings, errors = audit_pages(
        target_paths=args.paths,
        strict_meta=args.strict_meta,
        min_words=args.min_words,
    )
    if args.report:
        write_report(args.report, summaries, warnings, errors)

    print(f"WEEKLY SEO AUDIT: {len(summaries)} page(s) scanned, {len(errors)} error(s), {len(warnings)} advisory(ies)")
    if args.paths:
        for s in summaries:
            print(f"  {s['page']}: title={s['title_len']} desc={s['desc_len']} h1={s['h1']} words={s['words']} schemas={s['schemas']}")
    if errors:
        print("\nErrors:")
        for e in errors:
            print(f"  - {e}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
