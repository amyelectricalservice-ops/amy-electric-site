#!/usr/bin/env python3
"""Deterministic local SEO, schema, and AI-bot checker for AMY Electric and competitor pages."""

from __future__ import annotations

import argparse
import datetime
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import urlparse

AI_BOTS = ("GPTBot", "OAI-SearchBot", "PerplexityBot", "Google-Extended")
REPO_ROOT = Path(__file__).resolve().parents[4]
DEFAULT_HISTORY_PATH = REPO_ROOT / "seo-workspace/reports/local-seo-audit-history.jsonl"


def load_canonical_review_count() -> str:
    """Read canonical reviewCount from scripts/site_data.py when available."""
    site_data = REPO_ROOT / "scripts/site_data.py"
    if site_data.exists():
        text = site_data.read_text(encoding="utf-8", errors="replace")
        m = re.search(r'"reviewCount"\s*:\s*"(\d+)"', text)
        if m:
            return m.group(1)
    return "87"


def fetch_text(url: str) -> tuple[int, str]:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (compatible; AMYLocalSEOAudit/1.0)"},
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, resp.read().decode("utf-8", errors="replace")
    except urllib.error.HTTPError as exc:
        return exc.code, ""
    except Exception as exc:
        return 0, str(exc)


def extract_meta_description(html: str) -> str:
    for tag in re.findall(r"<meta\b[^>]*>", html, re.I):
        if re.search(r'name\s*=\s*["\']description["\']', tag, re.I):
            m = re.search(r'content\s*=\s*(["\'])(.*?)\1', tag, re.I | re.S)
            if m:
                return re.sub(r"\s+", " ", m.group(2)).strip()
    return ""


def extract_canonical(html: str) -> str | None:
    for tag in re.findall(r"<link\b[^>]*>", html, re.I):
        if re.search(r'rel\s*=\s*["\']canonical["\']', tag, re.I):
            m = re.search(r'href\s*=\s*(["\'])(.*?)\1', tag, re.I)
            if m:
                return m.group(2).strip()
    return None


def walk_jsonld(node: object, types: list[str], review_counts: list[str]) -> None:
    if isinstance(node, list):
        for item in node:
            walk_jsonld(item, types, review_counts)
    elif isinstance(node, dict):
        t = node.get("@type")
        if isinstance(t, str):
            types.append(t)
        elif isinstance(t, list):
            types.extend(str(x) for x in t)
        if "reviewCount" in node and node["reviewCount"] is not None:
            review_counts.append(str(node["reviewCount"]))
        for value in node.values():
            if isinstance(value, (dict, list)):
                walk_jsonld(value, types, review_counts)


def find_blocked_ai_bots(robots_txt: str) -> list[str]:
    blocked: list[str] = []
    if not robots_txt:
        return blocked
    # Split into user-agent stanzas separated by blank lines or next User-agent group
    lines = [line.split("#", 1)[0].strip() for line in robots_txt.splitlines()]
    current_agents: list[str] = []
    disallows: dict[str, list[str]] = {}
    in_rules = False
    for line in lines:
        if not line:
            current_agents = []
            in_rules = False
            continue
        if ":" not in line:
            continue
        key, val = (part.strip() for part in line.split(":", 1))
        low_key = key.lower()
        if low_key == "user-agent":
            if in_rules:
                current_agents = []
                in_rules = False
            current_agents.append(val)
            disallows.setdefault(val.lower(), [])
        elif low_key == "disallow" and current_agents:
            in_rules = True
            for agent in current_agents:
                disallows.setdefault(agent.lower(), []).append(val)
    for bot in AI_BOTS:
        rules = disallows.get(bot.lower(), [])
        if "/" in rules:
            blocked.append(bot)
    return blocked


def has_unexpired_30c_claim(html: str) -> bool:
    text = re.sub(r"<script\b.*?</script>", " ", html, flags=re.I | re.S)
    text = re.sub(r"<style\b.*?</style>", " ", text, flags=re.I | re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    for match in re.finditer(r"\b30[cC]\b|Alternative Fuel Vehicle Refueling", text):
        window = text[max(0, match.start() - 120) : min(len(text), match.end() + 120)]
        if not re.search(r"\b(expired|ended|sunset|no longer|terminated)\b", window, re.I):
            return True
    return False


def audit_html(
    target: str,
    html: str,
    http_status: int | None,
    robots_status: int | None,
    robots_txt: str,
    is_amy_target: bool,
) -> dict:
    canonical_reviews = load_canonical_review_count()

    title_match = re.search(r"<title[^>]*>(.*?)</title>", html, re.I | re.S)
    title = re.sub(r"\s+", " ", title_match.group(1)).strip() if title_match else ""
    meta_desc = extract_meta_description(html)
    canonical = extract_canonical(html)
    h1_matches = re.findall(r"<h1\b[^>]*>(.*?)</h1>", html, re.I | re.S)

    jsonld_blocks = re.findall(
        r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>',
        html,
        re.I | re.S,
    )
    schema_types: list[str] = []
    review_counts: list[str] = []
    invalid_jsonld = 0
    for block in jsonld_blocks:
        try:
            data = json.loads(block.strip())
            walk_jsonld(data, schema_types, review_counts)
        except json.JSONDecodeError:
            invalid_jsonld += 1

    blocked_bots = find_blocked_ai_bots(robots_txt)
    has_cslb = "981578" in html
    has_evitp = "4051604" in html
    has_phone = bool(re.search(r"818[\s\-\.\)]*302[\s\-\.]*5614", html))
    has_tel_link = bool(re.search(r'href=["\']tel:\+?1?8183025614["\']', html, re.I))
    has_local_geo = bool(
        re.search(r"\b(Winnetka|San Fernando Valley|Los Angeles|Sherman Oaks|Burbank|Glendale)\b", html, re.I)
    )
    stale_30c = has_unexpired_30c_claim(html)

    has_local_schema = any(t in ("Electrician", "LocalBusiness", "ElectricalContractor") for t in schema_types)
    reviews_match = (
        "PASS"
        if (review_counts and all(rc == canonical_reviews for rc in review_counts))
        else ("NOT_MEASURED" if not review_counts else "FAIL")
    )

    checks = {
        "fetch": (
            "PASS"
            if (http_status is None or http_status == 200)
            else ("WARN" if http_status == 403 else "FAIL")
        ),
        "title": "PASS" if 20 <= len(title) <= 70 else ("WARN" if title else "FAIL"),
        "meta_description": "PASS" if 80 <= len(meta_desc) <= 170 else ("WARN" if meta_desc else "FAIL"),
        "h1_single": "PASS" if len(h1_matches) == 1 else "FAIL",
        "canonical": "PASS" if canonical else "WARN",
        "jsonld_valid": "PASS" if (jsonld_blocks and invalid_jsonld == 0) else "FAIL",
        "local_business_schema": "PASS" if has_local_schema else "WARN",
        "ai_bots_allowed": (
            "NOT_MEASURED"
            if robots_status not in (None, 200)
            else ("PASS" if not blocked_bots else "FAIL")
        ),
        "local_geo_signal": "PASS" if has_local_geo else "WARN",
    }

    if is_amy_target:
        checks.update(
            {
                "cslb_981578": "PASS" if has_cslb else "FAIL",
                "evitp_4051604": "PASS" if has_evitp else "WARN",
                "phone_818_302_5614": "PASS" if (has_phone and has_tel_link) else ("WARN" if has_phone else "FAIL"),
                "review_count_parity": reviews_match,
                "section_30c_compliance": "FAIL" if stale_30c else "PASS",
            }
        )

    return {
        "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "target": target,
        "mode": "local" if http_status is None else "remote",
        "http_status": http_status,
        "title": title or None,
        "title_len": len(title),
        "meta_description_len": len(meta_desc),
        "h1_count": len(h1_matches),
        "canonical": canonical,
        "schema_types": sorted(set(schema_types)),
        "invalid_jsonld_blocks": invalid_jsonld,
        "review_counts": sorted(set(review_counts)),
        "canonical_review_count": canonical_reviews,
        "robots_status": robots_status,
        "blocked_ai_bots": blocked_bots,
        "checks": checks,
    }


def audit_target(target: str, force_local: bool = False) -> dict:
    path = Path(target)
    if force_local or (not target.startswith(("http://", "https://")) and path.exists()):
        if not path.is_absolute():
            candidate = REPO_ROOT / path
            if candidate.exists():
                path = candidate
        if not path.exists():
            raise FileNotFoundError(f"Local HTML file not found: {target}")
        html = path.read_text(encoding="utf-8", errors="replace")
        robots_path = REPO_ROOT / "robots.txt"
        robots_txt = robots_path.read_text(encoding="utf-8", errors="replace") if robots_path.exists() else ""
        return audit_html(
            target=str(path.relative_to(REPO_ROOT)) if path.is_relative_to(REPO_ROOT) else str(path),
            html=html,
            http_status=None,
            robots_status=200 if robots_path.exists() else None,
            robots_txt=robots_txt,
            is_amy_target=True,
        )

    status, html = fetch_text(target)
    parsed = urlparse(target)
    base_url = f"{parsed.scheme}://{parsed.netloc}"
    robots_status, robots_txt = fetch_text(f"{base_url}/robots.txt")
    is_amy = any(host in parsed.netloc.lower() for host in ("amyelectric.com", "amy-electric-site"))
    return audit_html(
        target=target,
        html=html,
        http_status=status,
        robots_status=robots_status,
        robots_txt=robots_txt,
        is_amy_target=is_amy,
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Deterministic local SEO, schema, and AI-bot page checker.")
    parser.add_argument("target", help="URL (https://...) or repo-relative HTML file path.")
    parser.add_argument("--local", action="store_true", help="Treat target as a local HTML file path.")
    parser.add_argument(
        "--append-history",
        action="store_true",
        help=f"Append a 1-line JSON summary to {DEFAULT_HISTORY_PATH.relative_to(REPO_ROOT)}.",
    )
    args = parser.parse_args()

    result = audit_target(args.target, force_local=args.local)
    print(json.dumps(result, indent=2))

    if args.append_history:
        DEFAULT_HISTORY_PATH.parent.mkdir(parents=True, exist_ok=True)
        summary = {
            "timestamp": result["timestamp"],
            "target": result["target"],
            "mode": result["mode"],
            "checks": result["checks"],
        }
        with DEFAULT_HISTORY_PATH.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(summary) + "\n")

    return 0


if __name__ == "__main__":
    sys.exit(main())
