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
  if ! git clone -q "https://x-access-token:$TOK0@github.com/$REPO.git" "$STAGE" 2>/dev/null; then
    mkdir -p "$STAGE"; cd "$STAGE"
    git init -q -b main
    git remote add origin "https://github.com/$REPO.git"
  fi
fi

cd "$STAGE"
git config user.name "Damane"
git config user.email "digitalproduct188@users.noreply.github.com"
git config maintenance.auto false
git config gc.auto 0

# نسخ الملفات (عملية python واحدة: أسرع وأخف من مئات عمليات cp)
SRC="$SRC" STAGE="$STAGE" python3 - <<'PY'
import os, shutil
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

# ------------------------------------------------------------
#  شيم لـ git-remote-https:
#  أندرويد يمنع تنفيذ الملفات داخل بيانات التطبيق مباشرة، لذا
#  git يفشل في تشغيل helper الـHTTPS. نصنع نسخًا تمرّ بـlinker64.
# ------------------------------------------------------------
REAL="$(git --exec-path)"
SHIM="$(dirname "$STAGE")/damane-git-shim"
LIBDIR="${LD_LIBRARY_PATH:-/data/user/0/com.opencode.android/files/usr/lib}"
mkdir -p "$SHIM"
for f in "$REAL"/*; do ln -sf "$f" "$SHIM/$(basename "$f")" 2>/dev/null || true; done
shim_wrap() { # $1 = اسم الملف في الشيم، $2 = الملف الحقيقي
  rm -f "$SHIM/$1"
  cat > "$SHIM/$1" <<SH
#!/system/bin/sh
export LD_LIBRARY_PATH="$LIBDIR"
exec /system/bin/linker64 "$2" "\$@"
SH
  chmod 755 "$SHIM/$1"
}
shim_wrap git "$REAL/git"
shim_wrap git-remote-http "$REAL/git-remote-http"
shim_wrap git-remote-https "$REAL/git-remote-http"

TOK="$(gh auth token)"
GIT_EXEC_PATH="$SHIM" git -c credential.helper= push -q \
  "https://x-access-token:$TOK@github.com/$REPO.git" main </dev/null
echo "✓ نُشر: https://digitalproduct188.github.io/damane/"
echo "  (GitHub Pages يستغرق ~30 ثانية لظهور التحديث)"
