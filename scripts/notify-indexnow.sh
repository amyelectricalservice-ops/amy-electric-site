#!/usr/bin/env bash
# Submit all URLs in sitemap.xml to IndexNow (Bing, Yandex, Seznam, Naver).
# Usage:
#   bash scripts/notify-indexnow.sh
#   bash scripts/notify-indexnow.sh --dry-run
set -euo pipefail

KEY="16076f14-4d06-4581-b281-38a7a89804ca"
HOST="amyelectric.com"
KEY_LOCATION="https://amyelectric.com/${KEY}.txt"
SITEMAP="sitemap.xml"
DRY_RUN=0

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 2
      ;;
  esac
done

if [ ! -f "$SITEMAP" ]; then
  echo "ERROR: $SITEMAP not found in $(pwd)" >&2
  exit 1
fi

PAYLOAD="$(python3 - "$HOST" "$KEY" "$KEY_LOCATION" "$SITEMAP" <<'PYEOF'
import json
import sys
import xml.etree.ElementTree as ET

host, key, key_location, sitemap_path = sys.argv[1:5]
tree = ET.parse(sitemap_path)
root = tree.getroot()
ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
urls = [loc.text.strip() for loc in root.findall(".//sm:loc", ns) if loc.text and loc.text.strip()]
if not urls:
    urls = [el.text.strip() for el in root.iter() if el.tag.endswith("loc") and el.text and el.text.strip()]
if not urls:
    raise SystemExit("ERROR: no <loc> URLs found in sitemap.xml")

payload = {
    "host": host,
    "key": key,
    "keyLocation": key_location,
    "urlList": urls,
}
print(json.dumps(payload, indent=2))
PYEOF
)"

URL_COUNT="$(printf '%s' "$PAYLOAD" | python3 -c "import json,sys; print(len(json.load(sys.stdin)['urlList']))")"

if [ "$DRY_RUN" -eq 1 ]; then
  echo "[dry-run] IndexNow payload ready for ${URL_COUNT} URLs from ${SITEMAP}"
  exit 0
fi

echo "Submitting ${URL_COUNT} URLs from ${SITEMAP} to IndexNow..."
HTTP_CODE="$(curl -sS -o /tmp/indexnow_resp.txt -w "%{http_code}" -X POST \
  "https://api.indexnow.org/indexnow" \
  -H "Content-Type: application/json; charset=utf-8" \
  -d "$PAYLOAD")"
cat /tmp/indexnow_resp.txt
echo ""
if [ "$HTTP_CODE" -lt 200 ] || [ "$HTTP_CODE" -ge 300 ]; then
  echo "ERROR: IndexNow returned HTTP $HTTP_CODE" >&2
  exit 1
fi
echo "IndexNow accepted ${URL_COUNT} URLs (HTTP $HTTP_CODE)"
