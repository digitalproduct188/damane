#!/usr/bin/env bash
# ============================================================
#  ضمانة — نشر تحديثات الموقع على GitHub Pages بأمر واحد
#  الاستعمال:  bash tools/deploy.sh "رسالة التغيير"
#  المتطلبات: gh مسجّل الدخول + git
# ============================================================
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="${DAMANE_STAGE:-/data/data/com.opencode.android/cache/tmp/damane-deploy}"
REPO="${DAMANE_REPO:-digitalproduct188/damane}"
MSG="${1:-تحديث الموقع}"

command -v gh >/dev/null || { echo "gh غير مثبّت"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "gh غير مسجّل: gh auth login"; exit 1; }

mkdir -p "$STAGE"
cd "$STAGE"
if [ ! -d .git ]; then
  git init -q -b main
  git remote add origin "https://github.com/$REPO.git"
  git config user.name "Damane"
  git config user.email "digitalproduct188@users.noreply.github.com"
fi
git config maintenance.auto false
git config gc.auto 0

# نسخ الملفات (مع الحفاظ على .git)
find . -maxdepth 1 -mindepth 1 ! -name .git -exec rm -rf {} +
cd "$SRC"
for f in *; do
  case "$f" in
    *.zip|.git) ;;
    *) cp -a "$f" "$STAGE"/ ;;
  esac
done
touch "$STAGE/.nojekyll"

cd "$STAGE"
git add -A
if git diff --cached --quiet; then
  echo "لا تغييرات جديدة."
  exit 0
fi
git commit -q -m "$MSG" || true

TOK="$(gh auth token)"
OK=0
for i in 1 2 3; do
  if git -c credential.helper= -c maintenance.auto=false push -q "https://x-access-token:$TOK@github.com/$REPO.git" main 2>/dev/null; then OK=1; break; fi
  sleep 2
done
[ "$OK" = 1 ] || { echo "تعذّر الدفع — أعد المحاولة"; exit 1; }
echo "✓ نُشر: https://digitalproduct188.github.io/damane/"
echo "  (GitHub Pages يستغرق ~30 ثانية لظهور التحديث)"
