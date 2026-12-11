#!/usr/bin/env bash
# ============================================================
#  ضمانة — نشر تحديثات الموقع على GitHub Pages بأمر واحد
#  الاستعمال:  bash tools/deploy.sh "رسالة التغيير"
#  المتطلبات: gh مسجّل الدخول + python3
#
#  لا يستعمل git محليًا: بعض بيئات أندرويد تمنع git من تشغيل
#  helper الـHTTPS. النشر يتم عبر GitHub Git Data API مباشرة.
# ============================================================
set -euo pipefail

SRC="$(cd "$(dirname "$0")/.." && pwd)"
MSG="${1:-تحديث الموقع}"

command -v gh >/dev/null || { echo "gh غير مثبّت"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "gh غير مسجّل: gh auth login"; exit 1; }

cd "$SRC"
GH_TOKEN="$(gh auth token)" python3 tools/publish.py "$MSG"
