#!/usr/bin/env bash
# ============================================================
#  ضمانة — نشر تحديثات الموقع على GitHub Pages بأمر واحد
#  الاستعمال:  bash tools/deploy.sh "رسالة التغيير"
#  المتطلبات: gh مسجّل الدخول + git + python3
# ============================================================
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="${DAMANE_STAGE:-/data/data/com.opencode.android/cache/tmp/damane-deploy}"
REPO="${DAMANE_REPO:-digitalproduct188/damane}"
MSG="${1:-تحديث الموقع}"

command -v gh >/dev/null || { echo "gh غير مثبّت"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "gh غير مسجّل: gh auth login"; exit 1; }

if [ ! -d "$STAGE/.git" ]; then
  TOK0="$(gh auth token)"
  rm -rf "$STAGE"
  git clone -q "https://x-access-token:$TOK0@github.com/$REPO.git" "$STAGE" || {
    mkdir -p "$STAGE"; cd "$STAGE"; git init -q -b main; git remote add origin "https://github.com/$REPO.git";
  }
fi

cd "$STAGE"
git config user.name "Damane"
git config user.email "digitalproduct188@users.noreply.github.com"
git config maintenance.auto false
git config gc.auto 0

# نسخ الملفات (عملية python واحدة: أسرع وأخف من مئات عمليات cp)
SRC="$SRC" STAGE="$STAGE" python3 - <<'PY'
import os, shutil, sys
src, dst = os.environ['SRC'], os.environ['STAGE']
skip = {'.git', 'node_modules'}
for name in os.listdir(src):
    if name in skip or name.endswith('.zip'):
        continue
    s, d = os.path.join(src, name), os.path.join(dst, name)
    if os.path.isdir(s) and not os.path.islink(s):
        shutil.copytree(s, d, dirs_exist_ok=True, ignore=shutil.ignore_patterns('*.zip'))
    else:
        shutil.copy2(s, d)
open(os.path.join(dst, '.nojekyll'), 'a').close()
print('copied', len(os.listdir(src)), 'entries')
PY

git add -A
if git diff --cached --quiet; then
  echo "لا تغييرات جديدة."
  exit 0
fi
git commit -q -m "$MSG"

TOK="$(gh auth token)"
# الدفع من سكربت فرعي: بعض البيئات (Android/sandbox) تمنع git من تشغيل
# git-remote-https مباشرة داخل سكربت طويل، بينما تعمل من سكربت مستقل.
cat > "$STAGE/.push.sh" <<PUSH
cd "$STAGE"
git -c credential.helper= push -q "https://x-access-token:$TOK@github.com/$REPO.git" main
PUSH
bash "$STAGE/.push.sh" </dev/null
rm -f "$STAGE/.push.sh"
echo "✓ نُشر: https://digitalproduct188.github.io/damane/"
echo "  (GitHub Pages يستغرق ~30 ثانية لظهور التحديث)"
echo "  (GitHub Pages يستغرق ~30 ثانية لظهور التحديث)"
