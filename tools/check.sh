#!/usr/bin/env bash
# فحص صياغة كل وحدات JS والسكربتات المدمجة في صفحات HTML
cd "$(dirname "$0")/.." || exit 1
TMP="${TMPDIR:-/data/data/com.opencode.android/cache/tmp}/damane-check"
rm -rf "$TMP"; mkdir -p "$TMP"

python3 - "$TMP" <<'PY'
import re, os, glob, sys
out = sys.argv[1]
n = 0
for f in glob.glob('assets/js/**/*.js', recursive=True):
    open(os.path.join(out, re.sub(r'\W', '_', f) + '.mjs'), 'w', encoding='utf-8').write(open(f, encoding='utf-8').read())
    n += 1
for h in glob.glob('*.html') + glob.glob('admin/*.html'):
    src = open(h, encoding='utf-8').read()
    for i, m in enumerate(re.finditer(r'<script type="module">(.*?)</script>', src, re.S)):
        open(os.path.join(out, re.sub(r'\W', '_', h) + f'_{i}.mjs'), 'w', encoding='utf-8').write(m.group(1))
        n += 1
print(f'استُخرج {n} ملفًا')
PY

fail=0
for f in "$TMP"/*.mjs; do
  out=$(node --check "$f" 2>&1)
  if [ -n "$out" ]; then
    echo "✗ ${f##*/}"
    echo "$out" | head -6
    fail=$((fail + 1))
  fi
done

if [ "$fail" -eq 0 ]; then echo "✓ لا أخطاء صياغة"; else echo "✗ $fail ملفًا فيه خطأ"; fi
exit "$fail"
