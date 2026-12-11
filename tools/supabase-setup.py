#!/usr/bin/env python3
# ============================================================
#  ضمانة — إعداد Supabase بأمر واحد (عبر Management API)
#
#  يحتاج: SUPABASE_ACCESS_TOKEN = رمز حساب Supabase (PAT)
#         من https://supabase.com/dashboard/account/tokens
#
#  الاستعمال:
#    SUPABASE_ACCESS_TOKEN=sbp_xxx \
#    python3 tools/supabase-setup.py --ref abcdwxyz \
#        --email you@example.com --password 'strong-pass' --write-config
#
#  ماذا يفعل:
#    1) ينفّذ sql/schema.sql على المشروع
#    2) ينشئ مستخدم Auth (إن لم يكن موجودًا) ويؤكّد بريده
#    3) يضيفه في public.profiles بدور owner
#    4) يطبع Project URL و anon key
#    5) مع --write-config يضعهما في assets/js/config.js
# ============================================================
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

API = 'https://api.supabase.com/v1'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOKEN = os.environ.get('SUPABASE_ACCESS_TOKEN', '').strip()


def call(method, url, body=None, key=None, tries=3):
    data = json.dumps(body).encode() if body is not None else None
    for attempt in range(tries):
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header('Authorization', 'Bearer ' + (key or TOKEN))
        req.add_header('Content-Type', 'application/json')
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                raw = r.read().decode()
                return json.loads(raw) if raw.strip() else {}
        except urllib.error.HTTPError as e:
            detail = e.read().decode()[:500]
            if e.code in (429, 500, 502, 503, 504) and attempt < tries - 1:
                time.sleep(2 + attempt * 2)
                continue
            raise RuntimeError(f'{e.code} {method} {url}\n{detail}')
        except urllib.error.URLError as e:
            if attempt < tries - 1:
                time.sleep(2 + attempt * 2)
                continue
            raise RuntimeError(f'network error {method} {url}: {e}')


def run_sql(ref, sql):
    return call('POST', f'{API}/projects/{ref}/database/query', {'query': sql})


def get_keys(ref):
    keys = call('GET', f'{API}/projects/{ref}/api-keys?reveal=true')
    out = {}
    for k in keys:
        out[k.get('name') or k.get('id')] = k.get('api_key')
    return out


def ensure_user(ref, service_key, email, password, full_name):
    base = f'https://{ref}.supabase.co/auth/v1'
    try:
        user = call('POST', base + '/admin/users', {
            'email': email,
            'password': password,
            'email_confirm': True,
            'user_metadata': {'full_name': full_name},
        }, key=service_key)
        print(f'  ✓ مستخدم Auth جديد: {email}')
        return user
    except RuntimeError as e:
        if '422' not in str(e) and 'already' not in str(e).lower():
            raise
        print(f'  • المستخدم موجود مسبقًا: {email}')
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ref', required=True, help='Project ref (من Project Settings)')
    ap.add_argument('--email', help='بريد مدير المتجر (لإنشاء مستخدم Auth)')
    ap.add_argument('--password', help='كلمة سر المستخدم')
    ap.add_argument('--name', default='المدير العام', help='الاسم الظاهر')
    ap.add_argument('--sql', default=os.path.join(ROOT, 'sql', 'schema.sql'))
    ap.add_argument('--write-config', action='store_true', help='تحديث assets/js/config.js')
    ap.add_argument('--skip-sql', action='store_true')
    args = ap.parse_args()

    if not TOKEN:
        sys.exit('SUPABASE_ACCESS_TOKEN غير موجود.\n'
                 'أنشئه من: https://supabase.com/dashboard/account/tokens')

    ref = args.ref
    print(f'• المشروع: {ref}')

    project = call('GET', f'{API}/projects/{ref}')
    print(f"  الحالة: {project.get('status')} — {project.get('name')}")

    if not args.skip_sql:
        sql = open(args.sql, encoding='utf-8').read()
        print(f'• تنفيذ المخطط ({len(sql.splitlines())} سطرًا)…')
        run_sql(ref, sql)
        print('  ✓ تم تنفيذ sql/schema.sql')

    keys = get_keys(ref)
    service_key = keys.get('service_role') or keys.get('secret')
    anon_key = keys.get('anon') or keys.get('publishable')
    if not anon_key:
        sys.exit('لم أجد anon key في المشروع')

    if args.email and args.password:
        print('• إنشاء مستخدم Auth…')
        ensure_user(ref, service_key, args.email, args.password, args.name)
        safe_email = args.email.replace("'", "''")
        safe_name = args.name.replace("'", "''")
        run_sql(ref, f"""
          insert into public.profiles (id, full_name, role, active)
          select id, '{safe_name}', 'owner', true
          from auth.users where email = '{safe_email}'
          on conflict (id) do update
            set role = 'owner', active = true, full_name = excluded.full_name;
        """)
        print('  ✓ الدور owner مضبوط في public.profiles')

    url = f'https://{ref}.supabase.co'
    print('\n=== النتيجة ===')
    print('URL     :', url)
    print('anonKey :', anon_key)

    if args.write_config:
        path = os.path.join(ROOT, 'assets', 'js', 'config.js')
        src = open(path, encoding='utf-8').read()
        src = re.sub(r"url:\s*'[^']*'", f"url: '{url}'", src, count=1)
        src = re.sub(r"anonKey:\s*'[^']*'", f"anonKey: '{anon_key}'", src, count=1)
        open(path, 'w', encoding='utf-8').write(src)
        print(f'  ✓ تم تحديث {os.path.relpath(path, ROOT)}')
        print('\nالخطوة التالية:')
        print('  bash tools/deploy-netlify.sh && bash tools/deploy.sh "ربط Supabase"')


if __name__ == '__main__':
    main()
