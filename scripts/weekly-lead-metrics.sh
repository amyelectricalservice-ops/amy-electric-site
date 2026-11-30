#!/bin/bash
# weekly-lead-metrics.sh — gather D1 lead metrics for monitoring
# Delegates report generation to Python for robust JSON handling

SDIR="$(cd "$(dirname "$0")" && pwd)"

# Call Python to generate the report (much more robust JSON handling)
python3 "$SDIR/gen-metrics.py"
