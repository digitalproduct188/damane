#!/usr/bin/env bash
# ============================================================
#  ضمانة — نشر على Netlify (بدون CLI)
#  الاستعمال:
#    NETLIFY_SITE_ID=... NETLIFY_AUTH_TOKEN=... bash tools/deploy-netlify.sh
#  أو ضع الرمز في  ~/.netlify_token  والمُعرّف في ~/.netlify_site
#  الموقع: https://damane.netlify.app
# ============================================================
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
SITE="${NETLIFY_SITE_ID:-$(cat "$HOME/.netlify_site" 2>/dev/null || echo '737708bf-cfd5-4099-a801-5379e55af3e4')}"
TOKEN="${NETLIFY_AUTH_TOKEN:-$(cat "$HOME/.netlify_token" 2>/dev/null || true)}"
TMP="/data/data/com.opencode.android/cache/tmp"
ZIP="$TMP/damane-netlify.zip"

[ -n "$TOKEN" ] || { echo "لا يوجد رمز Netlify (NETLIFY_AUTH_TOKEN أو ~/.netlify_token)"; exit 1; }

mkdir -p "$TMP"
cd "$SRC"
SRC="$SRC" ZIP="$ZIP" python3 - <<'PY'
import os, zipfile
src, out = os.environ['SRC'], os.environ['ZIP']
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for b, ds, fs in os.walk(src):
        ds[:] = [d for d in ds if d not in ('.git', 'node_modules') and not d.startswith('.')]
        for f in fs:
            if f.endswith('.zip'):
                continue
            p = os.path.join(b, f)
            z.write(p, os.path.relpath(p, src))
print('zip KB:', round(os.path.getsize(out) / 1024))
PY

RESP=$(curl -s -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/zip" \
  --data-binary "@$ZIP" \
  "https://api.netlify.com/api/v1/sites/$SITE/deploys")

DEPLOY=$(printf '%s' "$RESP" | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('id') or ''); print(d.get('error_message') or '', file=sys.stderr)")
[ -n "$DEPLOY" ] || { echo "فشل النشر"; exit 1; }

for i in $(seq 1 30); do
  ST=$(curl -s -H "Authorization: Bearer $TOKEN" "https://api.netlify.com/api/v1/deploys/$DEPLOY" | python3 -c "import json,sys; print(json.load(sys.stdin).get('state'))")
  [ "$ST" = "ready" ] && { echo "✓ نُشر: https://damane.netlify.app/"; exit 0; }
  [ "$ST" = "error" ] && { echo "✕ فشل النشر"; exit 1; }
  sleep 5
done

echo "… النشر ما زال قيد المعالجة — تحقق من لوحة Netlify"
