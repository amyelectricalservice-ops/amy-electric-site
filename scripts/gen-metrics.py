#!/usr/bin/env python3
"""Generate weekly lead acquisition monitoring report."""

import json
import re
import subprocess
from datetime import datetime
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
REPORT = ROOT_DIR / "docs" / "ops" / f"monitoring-week-{datetime.now().strftime('%G-W%V')}.md"

def extract_count(cmd):
    """Run wrangler d1 execute and extract COUNT(*) from JSON output."""
    result = subprocess.run(
        ["npx", "wrangler", "d1", "execute", "--remote", "amy-electric-crm", "--command", cmd],
        capture_output=True, text=True
    )
    output = result.stdout
    # Find the line with COUNT and extract the number
    for line in output.split("\n"):
        if "COUNT" in line:
            # Extract number from line like: "COUNT(*)": 3
            match = re.search(r'"COUNT\(\*\)":\s*(\d+)', line)
            if match:
                return match.group(1)
    return "0"

def write_report(total, new, unscored):
    """Write the weekly markdown report."""
    with open(REPORT, "w") as f:
        f.write("# AMY Electric — Lead Acquisition Automation Monitoring\n")
        f.write("\n")
        f.write(f"## Week of {datetime.now().strftime('%B %d, %Y')}\n")
        f.write("\n")
        f.write("| Metric | Value | Notes |\n")
        f.write("|---|---|---||\n")
        f.write(f"| Total leads | `{total}` | |\n")
        f.write(f"| New leads this week | `{new}` | |\n")
        f.write(f"| Unscored leads | `{unscored}` | | Should be ~0 after cron runs |\n")
        f.write("\n")
        f.write("### Score Distribution\n")
        f.write("\n")
        f.write("| Score | Count |\n")
        f.write("|---|---|\n")
        # Get score distribution from D1
        result = subprocess.run(
            ["npx", "wrangler", "d1", "execute", "--remote", "amy-electric-crm", "--command",
             "SELECT score, COUNT(*) FROM leads GROUP BY score ORDER BY score DESC"],
            capture_output=True, text=True
        )
        score_output = result.stdout
        # Parse the JSON results block
        json_match = re.search(r'\[(.*?)\]', score_output, re.DOTALL)
        if json_match:
            json_str = "[" + json_match.group(1) + "]"
            try:
                scores = json.loads(json_str)
                for item in scores:
                    if isinstance(item, dict):
                        for key, value in item.items():
                            if isinstance(value, (int, float)):
                                f.write(f"| {key} | {value} |\n")
                            break
            except json.JSONDecodeError:
                f.write("| — | — |\n")
        else:
            f.write("| — | — |\n")
        f.write("\n")
        f.write("### Urgency Distribution\n")
        f.write("\n")
        f.write("| Urgency | Count |\n")
        f.write("|---|---|\n")
        result = subprocess.run(
            ["npx", "wrangler", "d1", "execute", "--remote", "amy-electric-crm", "--command",
             "SELECT urgency, COUNT(*) FROM leads GROUP BY urgency"],
            capture_output=True, text=True
        )
        urg_output = result.stdout
        json_match = re.search(r'\[(.*?)\]', urg_output, re.DOTALL)
        if json_match:
            json_str = "[" + json_match.group(1) + "]"
            try:
                urg_data = json.loads(json_str)
                for item in urg_data:
                    if isinstance(item, dict):
                        for key, value in item.items():
                            if isinstance(value, (int, float)):
                                f.write(f"| {key} | {value} |\n")
                            break
            except json.JSONDecodeError:
                f.write("| — | — |\n")
        else:
            f.write("| — | — |\n")
        f.write("\n")
        f.write("### Top Services This Week\n")
        f.write("\n")
        f.write("| Service | Count |\n")
        f.write("|---|---|\n")
        result = subprocess.run(
            ["npx", "wrangler", "d1", "execute", "--remote", "amy-electric-crm", "--command",
             "SELECT service, COUNT(*) FROM leads GROUP BY service ORDER BY COUNT(*) DESC LIMIT 3"],
            capture_output=True, text=True
        )
        svc_output = result.stdout
        json_match = re.search(r'\[(.*?)\]', svc_output, re.DOTALL)
        if json_match:
            json_str = "[" + json_match.group(1) + "]"
            try:
                svc_data = json.loads(json_str)
                for item in svc_data:
                    if isinstance(item, dict):
                        for key, value in item.items():
                            if isinstance(value, (int, float)):
                                f.write(f"| {key} | {value} |\n")
                            break
            except json.JSONDecodeError:
                f.write("| — | — |\n")
        else:
            f.write("| — | — |\n")

if __name__ == "__main__":
    total = extract_count("SELECT COUNT(*) FROM leads")
    new = extract_count("SELECT COUNT(*) FROM leads WHERE created_at >= date('now', '-7 days')")
    unscored = extract_count("SELECT COUNT(*) FROM leads WHERE score IS NULL OR score = 0")
    write_report(total, new, unscored)
    print(f"Report generated: {REPORT}")