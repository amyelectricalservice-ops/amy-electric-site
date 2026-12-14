#!/usr/bin/env python3
"""
Unified Schema Tool — validate, generate, and fix JSON-LD across all pages.

Usage:
  python3 scripts/schema-tool.py validate    # Check all pages for schema issues
  python3 scripts/schema-tool.py generate    # Inject/regenerate schemas from templates
  python3 scripts/schema-tool.py fix         # Fix common schema issues
  python3 scripts/schema-tool.py audit       # Full report
"""

import html as htmlmod
import json
import os
import re
import sys

from site_data import (
    SITE_DIR, BUSINESS, CITY_LOOKUP, SERVICE_PAGES, CITY_PAGES,
    json_ld, make_electrician, make_faqpage, make_website,
)

# ─── FAQ templates ────────────────────────────────────────────────────

FAQ_LICENSING = [
    {"q": "Are you licensed and insured?", "a": f"Yes — {BUSINESS['name']} is a licensed California C-10 electrical contractor ({BUSINESS['license']}) and EVITP-certified ({BUSINESS['evitp']}). We carry full general liability insurance and workers' compensation insurance. Our license is active and in good standing with the CSLB, and we pull all required permits for every job. You can verify our license anytime at the California Contractors State License Board website."},
    {"q": "Do you offer free estimates?", "a": f"Yes — we provide free, no-obligation estimates for all electrical work. Whether you need a panel upgrade, EV charger installation, home rewiring, or commercial electrical service, we'll come out, assess the job, and provide a detailed written estimate. Call {BUSINESS['telephone_display']} or use our online form to schedule yours."},
]

FAQ_HOMEPAGE = [
    {"q": "Do you offer emergency electrical services?", "a": f"Call {BUSINESS['telephone_display']} to discuss current emergency dispatch availability throughout Los Angeles. For active fire, severe shock, or downed power lines, call 911 first."},
    {"q": "How much does a panel upgrade cost in Los Angeles?", "a": "Panel upgrade costs in Los Angeles typically range from $1,500 to $3,500 for a 100A to 200A upgrade, depending on your home's wiring, the distance from the meter to the panel, and LADWP requirements. We provide free, detailed estimates after an on-site assessment."},
    {"q": "Do you install EV chargers?", "a": "Yes — we specialize in Level 2 EV charger installations for Tesla, Rivian, ChargePoint, and all EV brands. We handle all LADBS permitting, utility coordination, and final inspection. Our EVITP-certified electricians ensure your charger is installed safely and to code. Most installations are completed in one day."},
    {"q": "What areas do you serve?", "a": "We serve the greater Los Angeles area including Sherman Oaks, Burbank, Glendale, Pasadena, Studio City, North Hollywood, Hollywood, Beverly Hills, West LA, Encino, Santa Monica, Van Nuys, Woodland Hills, Calabasas, and Culver City."},
    {"q": "How long does a typical installation take?", "a": "Most residential electrical installations take 1–2 days. EV charger installations are typically completed in 4–6 hours. Panel upgrades take 6–8 hours with a planned power outage. Commercial projects vary based on scope. We provide precise timelines during the estimate process."},
    {"q": "Do you handle permits and inspections?", "a": "Yes — we handle all permitting and inspections as part of every installation. We manage the entire process: permit applications, plan review submissions, scheduling inspections, and obtaining the final Certificate of Completion. Permitting ensures code compliance and protects your insurance."},
    {"q": "What payment methods do you accept?", "a": "We accept all major credit cards, debit cards, and electronic transfers. Financing options are available for larger projects including panel upgrades and EV charger installations. We provide detailed invoices for all work."},
    {"q": "Are you available on weekends?", "a": "Our office hours are Monday–Friday 7 AM–5 PM and Saturday 8 AM–2 PM. Call to discuss current availability for urgent electrical issues."},
    {"q": "Do you offer warranties on your work?", "a": "Yes — all work performed by AMY Electric is backed by a workmanship warranty. We stand behind our installations and are always available to address any issues that arise. Manufacturer warranties also apply to parts and equipment we install."},
    {"q": "Can you match existing fixture styles?", "a": "Yes — we can match existing fixture styles, finishes, and brands for additions and replacements. We carry access to a wide range of electrical fixtures and can source matching parts for older installations."},
    {"q": "What is the C-10 license?", "a": "A C-10 Electrical Contractor license is issued by the California Contractors State License Board (CSLB). It authorizes us to perform electrical work of any type in California. Our license number #981578 is active and in good standing. You can verify it at cslb.ca.gov."},
    {"q": "Do you work with property managers?", "a": "Yes — we work extensively with property managers, HOAs, and commercial property owners. We offer preferred pricing for ongoing maintenance contracts, bulk installations, and multi-unit properties. We understand the scheduling and notification requirements of managed properties."},
    {"q": "How do I schedule an appointment?", "a": f"Call us at {BUSINESS['telephone_display']}, use the estimate form on this page, or email {BUSINESS['email']}. We will confirm availability and the next available appointment."},
    {"q": "Do you install smart home devices?", "a": "Yes — we install smart switches, dimmers, thermostats, lighting controls, and home automation systems. We ensure proper neutral wire connections, which older homes may lack, and configure WiFi-enabled devices for seamless integration."},
    {"q": "What should I do in an electrical emergency?", "a": "If you smell burning, see sparks, or have a power outage affecting only your home: (1) Turn off the affected circuit at the main panel if safe, (2) Call 911 if there is active fire or smoke, (3) Call us at (818) 302-5614 to discuss current emergency availability."},
]

FAQ_CITY_EXTRA = [
    {"q": "Are you licensed and insured to work in __CITY__?", "a": f"Yes — {BUSINESS['name']} is a licensed California C-10 electrical contractor ({BUSINESS['license']}) and EVITP-certified ({BUSINESS['evitp']}). We carry full general liability insurance and workers' compensation insurance. Our license is active and in good standing with the CSLB, and we pull all required permits for every job in __CITY__. You can verify our license anytime at the California Contractors State License Board website."},
    {"q": "Do you offer free estimates for electrical work in __CITY__?", "a": f"Yes — we provide free, no-obligation estimates for all electrical work in __CITY__. Whether you need a panel upgrade, EV charger installation, home rewiring, or commercial electrical service, we'll come out, assess the job, and provide a detailed written estimate. Call {BUSINESS['telephone_display']} or use our online form to schedule yours."},
]

FAQ_TESTIMONIALS = [
    {"q": "How can I leave a review for AMY Electric?", "a": "You can leave a review on Google, Yelp, or Nextdoor. The fastest way is to use our direct Google review link: https://g.page/r/CVdK9ZAvNBrZEAI/review. We appreciate detailed feedback about your experience with our electrical services."},
    {"q": "How does AMY Electric handle customer feedback?", "a": "Customer feedback helps us understand what went well and where communication or service can improve. If you have a concern about an electrical service, contact AMY Electric directly so the team can review the details."},
    {"q": "Where can I read customer reviews?", "a": "Customer reviews may be available through the linked Google and Yelp profiles. Review counts and ratings can change over time, so check those profiles for the current information."},
]

FAQ_GALLERY = [
    {"q": "What types of electrical projects are shown in the gallery?", "a": "Our gallery features real projects completed by AMY Electric across Los Angeles, including panel upgrades, EV charger installations, new construction wiring, commercial electrical work, lighting installations, and service upgrades. Each photo includes a description of the work performed."},
    {"q": "How are the gallery photos selected?", "a": "We select photos that showcase our best work and represent the range of electrical services we offer. All photos are of actual projects we've completed for real clients in Los Angeles, Sherman Oaks, Burbank, Glendale, Pasadena, and surrounding areas."},
    {"q": "Can I request photos of work similar to my project?", "a": f"Yes — if you're considering a specific type of electrical work and want to see examples, call us at {BUSINESS['telephone_display']}. We can share photos of similar projects we've completed and arrange a free on-site estimate to discuss your specific needs."},
]

# ─── Breadcrumb typo fixes ────────────────────────────────────────────
BREADCRUMB_FIXES = {
    "Costin": "Cost in",
    "Tipsfor": "Tips for",
    "Chargerin": "Charger in",
    "InstallationMakes": "Installation Makes",
    "Upgradesfor": "Upgrades for",
    "Upgradein": "Upgrade in",
    "Codefor": "Code for",
}


def get_html(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def put_html(path, html):
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)


def _matches_type(obj, type_name):
    """Return True if JSON-LD object has @type equal to or containing type_name."""
    if not isinstance(obj, dict):
        return False
    t = obj.get("@type")
    if t == type_name:
        return True
    return isinstance(t, list) and type_name in t


def find_jsonld(html, type_name):
    """Find all JSON-LD script blocks matching a @type."""
    results = []
    for m in re.finditer(r'<script type="application/ld\+json">(.*?)</script>', html, re.DOTALL):
        block = m.group(1).strip()
        try:
            data = json.loads(block)
            if _matches_type(data, type_name):
                results.append((m.start(), m.end(), data, block))
            if isinstance(data, dict) and '@graph' in data:
                for item in data['@graph']:
                    if _matches_type(item, type_name):
                        results.append((m.start(), m.end(), data, block))
        except json.JSONDecodeError:
            pass
    return results


def jsonld_in_html(html, type_name):
    return len(find_jsonld(html, type_name)) > 0


def page_path(stem):
    return stem if stem != "index" else ""


def _normalize_q(s):
    """Entity-aware question normalization for schema<->visible comparison.

    MUST unescape HTML entities before comparing: the 2026-09-25 phantom
    count came from comparing "&#8217;" against "'". Strip accordion glyphs
    (+▾▶…), curly apostrophes → straight, collapse whitespace, lowercase.
    Compare on the first 50 chars (same as scripts/audit-faq-sync.py).
    """
    s = htmlmod.unescape(s)
    s = re.sub(r"[+▾▶…]", "", s)
    s = s.replace("\u2019", "'").replace("\u2018", "'")
    return re.sub(r"\s+", " ", s).strip().lower()


def _visible_faq_questions(html):
    """Normalized visible <summary> questions from <details> FAQ disclosures.

    Chunks by <details> first so a bare summary regex can't span block
    boundaries (seen on 60 city pages + index with the estimate form).
    Skips the estimate-form <details> (no faq-a answer div).
    """
    out = []
    for chunk in re.findall(r"<details[^>]*>(.*?)</details>", html, re.DOTALL):
        m = re.search(
            r'<summary[^>]*>(.*?)</summary>\s*<div class="faq-a">',
            chunk, re.DOTALL)
        if not m:
            continue
        q = _normalize_q(re.sub(r"<[^>]+>", "", m.group(1)))
        if len(q) > 10 and "?" in q:
            out.append(q)
    return out


# ═══════════════════════════════════════════════════════════════════════
#  VALIDATE
# ═══════════════════════════════════════════════════════════════════════

def _walk_html():
    """Yield (relative_path, absolute_path) for all HTML files."""
    # Root pages
    for fname in sorted(os.listdir(SITE_DIR)):
        if fname.endswith(".html") and not fname.startswith(".") and "amyelectric-site" not in fname:
            yield fname, os.path.join(SITE_DIR, fname)
    # Blog pages
    blog_dir = os.path.join(SITE_DIR, "blog")
    if os.path.isdir(blog_dir):
        for fname in sorted(os.listdir(blog_dir)):
            if fname.endswith(".html"):
                yield f"blog/{fname}", os.path.join(blog_dir, fname)
    # Case-study pages
    cs_dir = os.path.join(SITE_DIR, "case-studies")
    if os.path.isdir(cs_dir):
        for fname in sorted(os.listdir(cs_dir)):
            if fname.endswith(".html"):
                yield f"case-studies/{fname}", os.path.join(cs_dir, fname)


def cmd_validate():
    issues = []
    for rel_path, abs_path in _walk_html():
        fname = rel_path
        html = get_html(abs_path)

        base_stem = os.path.splitext(os.path.basename(fname))[0]
        is_redirect = 'noindex' in html and 'http-equiv="refresh"' in html

        # ── Unparseable JSON-LD ──
        # find_jsonld() silently skips blocks that fail json.loads, so a
        # malformed FAQPage used to vanish from every other check and still
        # pass validation. Parse every block explicitly first.
        for m in re.finditer(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', html, re.DOTALL):
            try:
                json.loads(m.group(1))
            except json.JSONDecodeError as e:
                issues.append(f"INVALID JSON-LD ({e}): {fname}")

        # ── Electrician / Service check ──
        # Applies to root + blog pages. case-studies/ are portfolio stubs
        # that never carried business schema (pre-existing, out of scope).
        if is_redirect:
            pass
        else:
            elecs = find_jsonld(html, "Electrician") or find_jsonld(html, "ElectricalContractor")
            services = find_jsonld(html, "Service")
            if not elecs and not services:
                issues.append(f"MISSING Electrician/Service schema: {fname}")
            elif elecs:
                _, _, data, _ = elecs[0]
                if isinstance(data, dict) and '@graph' in data:
                    for item in data['@graph']:
                        if _matches_type(item, 'Electrician') or _matches_type(item, 'ElectricalContractor'):
                            data = item
                if 'openingHoursSpecification' not in data:
                    issues.append(f"INCOMPLETE Electrician (no hours): {fname}")
                if 'hasCredential' not in data:
                    issues.append(f"INCOMPLETE Electrician (no credentials): {fname}")
                if data.get('@id') != 'https://amyelectric.com/#electrician':
                    issues.append(f"ELECTRICIAN_ID_DRIFT in {fname}: '{data.get('@id')}' != 'https://amyelectric.com/#electrician'")
                if data.get('url') != 'https://amyelectric.com':
                    issues.append(f"ELECTRICIAN_URL_DRIFT in {fname}: '{data.get('url')}' != 'https://amyelectric.com'")
                geo = data.get('geo', {})
                if geo.get('latitude') != 34.22281 or geo.get('longitude') != -118.58241:
                    issues.append(f"ELECTRICIAN_GEO_DRIFT in {fname}: {geo.get('latitude')},{geo.get('longitude')} != 34.22281,-118.58241")
                if 'aggregateRating' not in data:
                    issues.append(f"INCOMPLETE Electrician (no aggregateRating): {fname}")
                asv = data.get('areaServed')
                geo_ok = (isinstance(asv, dict) and asv.get('@type') == 'GeoCircle'
                          and asv.get('geoRadius') == '40233.6')
                list_ok = (isinstance(asv, list) and bool(asv)
                           and isinstance(asv[0], dict)
                           and asv[0].get('@type') == 'GeoCircle'
                           and asv[0].get('geoRadius') == '40233.6'
                           and any(isinstance(x, dict) and x.get('@type') == 'City' for x in asv))
                if not (geo_ok or list_ok):
                    issues.append(f"AREASERVED_DRIFT in {fname}: expected the 25mi GeoCircle (40233.6m) first, optionally followed by named cities")

        # ── reviewCount canonical check ──
        # BUSINESS["aggregateRating"]["reviewCount"] in site_data.py is the
        # single source of truth. Any page disagreeing fails validation so
        # a stale Google count can never silently ship on 300+ pages.
        canonical_rc = str(BUSINESS["aggregateRating"]["reviewCount"])
        for m in re.finditer(r'"reviewCount"\s*:\s*"(\d+)"?', html):
            if m.group(1) != canonical_rc:
                issues.append(
                    f"REVIEWCOUNT_DRIFT in {fname}: '{m.group(1)}' "
                    f"!= canonical '{canonical_rc}' (site_data.py)")

        # Check FAQPage
        if fname in ["testimonials.html", "gallery.html"]:
            if not jsonld_in_html(html, "FAQPage"):
                issues.append(f"MISSING FAQPage schema: {fname}")

        # Skip BreadcrumbList check for redirect pages
        if is_redirect:
            pass
        elif base_stem not in ("index", "privacy-policy") and fname != "blog/index.html":
            if not jsonld_in_html(html, "BreadcrumbList"):
                issues.append(f"MISSING BreadcrumbList: {fname}")

        if os.path.basename(fname) in CITY_PAGES:
            if not jsonld_in_html(html, "WebSite"):
                issues.append(f"MISSING WebSite schema: {fname}")

        # ── FAQ sync checks (mirror scripts/audit-faq-sync.py) ──
        # (a) junk glyph suffix on FAQPage names
        for m in re.finditer(
                r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>',
                html, re.DOTALL):
            try:
                data = json.loads(m.group(1))
            except json.JSONDecodeError:
                continue  # already reported as INVALID JSON-LD above
            if isinstance(data, dict) and data.get("@type") == "FAQPage":
                for q in data.get("mainEntity", []):
                    if re.search(r"[+▾▶]\s*$", q.get("name", "")):
                        issues.append(
                            f"JUNK_FAQ_NAME in {fname}: "
                            f"'{q.get('name', '')}'")
                    ans = q.get("acceptedAnswer")
                    if not isinstance(ans, dict) or ans.get("@type") != "Answer":
                        issues.append(
                            f"MISSING_FAQ_ANSWER_TYPE in {fname}: "
                            f"'{q.get('name', '')[:60]}'")
                declared = {_normalize_q(q.get("name", ""))[:50]
                            for q in data.get("mainEntity", [])}
                for vis in _visible_faq_questions(html):
                    if vis[:50] not in declared:
                        issues.append(
                            f"UNMARKED_FAQ in {fname}: '{vis[:80]}'")
                break

        # (c) missing </head> before <body>
        if re.search(r"<body", html) and "</head>" not in html:
            issues.append(f"MISSING_HEAD_CLOSE: {fname}")

        # (d) duplicate/conflicting <meta name="robots"> tags
        robots_tags = re.findall(r'<meta[^>]+name=["\']robots["\'][^>]*>', html, re.I)
        if len(robots_tags) > 1:
            issues.append(f"DUPLICATE_ROBOTS_META in {fname}: {len(robots_tags)} tags")

        # Check blog breadcrumb text
        if fname.startswith("blog/"):
            for m in re.finditer(r'"name"\s*:\s*"([^"]+)"', html):
                name = m.group(1)
                for typo in BREADCRUMB_FIXES:
                    if typo in name:
                        issues.append(f"BREADCRUMB_TYPO '{typo}' in {fname}: '{name}'")

    if issues:
        print(f"Found {len(issues)} issue(s):\n")
        for i in issues:
            print(f"  • {i}")
        return 1
    print("All pages pass validation.")
    return 0


# ═══════════════════════════════════════════════════════════════════════
#  GENERATE
# ═══════════════════════════════════════════════════════════════════════

def _inject_or_replace(html, type_name, new_block, insert_before=None):
    """Replace existing JSON-LD of a type, or inject before insert_before (or </head>)."""
    blocks = find_jsonld(html, type_name)
    if blocks:
        start, end = blocks[0][0], blocks[0][1]
        return html[:start] + "\n" + new_block + "\n" + html[end:]

    if insert_before:
        pattern = re.compile(re.escape(insert_before))
        m = pattern.search(html)
        if m:
            pos = m.start()
            return html[:pos] + "\n" + new_block + "\n" + html[pos:]

    return html.replace("</head>", new_block + "\n</head>", 1)


def cmd_generate():
    changed = []
    for rel_path, abs_path in _walk_html():
        fname = rel_path
        _, fname_only = os.path.split(fname)
        if not fname_only:
            fname_only = fname.split("/")[-1]
        path = abs_path
        html = get_html(path)
        stem = os.path.splitext(os.path.basename(fname))[0]
        orig = html

        # ── Detect City Name from Stem ──
        city_name = None
        for prefix in ("city-", "electrician-", "ev-charger-installation-", "panel-upgrade-", "whole-home-rewiring-"):
            if stem.startswith(prefix) and len(stem) > len(prefix):
                city_slug = stem[len(prefix):]
                if city_slug in CITY_LOOKUP:
                    city_name = CITY_LOOKUP[city_slug]["name"]
                else:
                    city_name = city_slug.replace("-", " ").title()
                break

        # ── Electrician ──
        elec_block = json_ld(make_electrician(page_path(stem), city_name=city_name))
        if jsonld_in_html(html, "Electrician"):
            start, end, data, raw = find_jsonld(html, "Electrician")[0]
            html = html[:start] + "\n" + elec_block + "\n" + html[end:]
        else:
            html = _inject_or_replace(html, "Electrician", elec_block)

        # ── WebSite schema on city pages and homepage ──
        base = os.path.basename(fname)
        if base in CITY_PAGES or base == "index.html":
            ws_block = json_ld(make_website())
            if jsonld_in_html(html, "WebSite"):
                start, end = find_jsonld(html, "WebSite")[0][:2]
                html = html[:start] + "\n" + ws_block + "\n" + html[end:]
            else:
                html = _inject_or_replace(html, "WebSite", ws_block)

        # ── FAQPage for testimonials/gallery ──
        if base == "testimonials.html" and not jsonld_in_html(html, "FAQPage"):
            html = _inject_or_replace(html, "FAQPage", json_ld(make_faqpage(FAQ_TESTIMONIALS)), insert_before='"BreadcrumbList"')
        if base == "gallery.html" and not jsonld_in_html(html, "FAQPage"):
            html = _inject_or_replace(html, "FAQPage", json_ld(make_faqpage(FAQ_GALLERY)), insert_before='"BreadcrumbList"')

        if html != orig:
            put_html(path, html)
            changed.append(fname)
            print(f"  ~ {fname}")

    print(f"\n{len(changed)} file(s) updated.")
    return 0


# ═══════════════════════════════════════════════════════════════════════
#  FIX
# ═══════════════════════════════════════════════════════════════════════

def cmd_fix():
    fixed = []

    # 1. Fix breadcrumb text in blog files
    blog_dir = os.path.join(SITE_DIR, "blog")
    if os.path.isdir(blog_dir):
        for fname in sorted(os.listdir(blog_dir)):
            if not fname.endswith(".html") or fname == "index.html":
                continue
            path = os.path.join(blog_dir, fname)
            html = get_html(path)
            orig = html
            for typo, repl in BREADCRUMB_FIXES.items():
                html = html.replace(typo, repl)
            # Fix colon run-on in name values
            def fix_colon(m):
                val = re.sub(r':([A-Za-z0-9])', r': \1', m.group(1))
                return f'"name": "{val}"'
            html = re.sub(r'"name"\s*:\s*"([^"]+)"', fix_colon, html)
            if html != orig:
                put_html(path, html)
                fixed.append(f"blog/{fname}")

    # 2. Remove datePublished/dateModified from Service schemas
    service_page_files = SERVICE_PAGES + ["panel-100a-vs-200a.html", "ev-charger-hardwired-vs-plug-in.html"]
    for fname in service_page_files:
        path = os.path.join(SITE_DIR, fname)
        if not os.path.exists(path):
            continue
        html = get_html(path)
        orig = html
        html = re.sub(r'\s*"datePublished":\s*"[^"]*",?\s*', "", html)
        html = re.sub(r'\s*"dateModified":\s*"[^"]*",?\s*', "", html)
        if html != orig:
            put_html(path, html)
            fixed.append(fname)

    if fixed:
        print(f"Fixed {len(fixed)} file(s):")
        for f in fixed:
            print(f"  • {f}")
    else:
        print("No fixes needed.")
    return 0


# ═══════════════════════════════════════════════════════════════════════
#  AUDIT
# ═══════════════════════════════════════════════════════════════════════

def cmd_audit():
    print("=" * 60)
    print("Schema Audit Report")
    print("=" * 60)

    total = 0
    with_elec = 0
    with_faq = 0
    with_breadcrumb = 0
    with_website = 0

    for rel_path, abs_path in _walk_html():
        html = get_html(abs_path)
        total += 1

        if jsonld_in_html(html, "Electrician"):
            with_elec += 1
        if jsonld_in_html(html, "FAQPage"):
            with_faq += 1
        if jsonld_in_html(html, "BreadcrumbList"):
            with_breadcrumb += 1
        if jsonld_in_html(html, "WebSite"):
            with_website += 1

    print(f"\nPages scanned: {total}")
    print(f"  Electrician:     {with_elec}/{total}")
    print(f"  FAQPage:         {with_faq}/{total}")
    print(f"  BreadcrumbList:  {with_breadcrumb}/{total}")
    print(f"  WebSite:         {with_website}/{total}")

    print("\nRun 'validate' for detailed issue list.")
    return 0


# ═══════════════════════════════════════════════════════════════════════
#  CLI
# ═══════════════════════════════════════════════════════════════════════

def main():
    if len(sys.argv) < 2:
        print(__doc__)
        return 1

    cmd = sys.argv[1]
    cmds = {
        "validate": cmd_validate,
        "generate": cmd_generate,
        "fix": cmd_fix,
        "audit": cmd_audit,
    }

    fn = cmds.get(cmd)
    if not fn:
        print(f"Unknown command: {cmd}")
        print(__doc__)
        return 1

    # Ensure we're in the site root
    os.chdir(SITE_DIR)
    return fn()


if __name__ == "__main__":
    sys.exit(main())
