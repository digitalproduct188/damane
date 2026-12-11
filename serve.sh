#!/usr/bin/env bash
# تشغيل متجر ضمانة محليًا على الهاتف
cd "$(dirname "$0")" || exit 1
PORT="${1:-8080}"
echo "ضمانة يعمل على: http://127.0.0.1:$PORT"
echo "لوحة التحكم:   http://127.0.0.1:$PORT/admin/login.html"
echo "للدخول: admin@damane.dz / damane123"
echo "—— للإيقاف: Ctrl+C ——"
python3 -m http.server "$PORT"
