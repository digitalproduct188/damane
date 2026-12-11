#!/usr/bin/env python3
# ============================================================
#  نشر ضمانة إلى GitHub عبر Git Data API (بدون git/HTTPS helper)
#  الاستعمال:  GH_TOKEN=... python3 tools/publish.py "رسالة"
#  يرفع كل الملفات في commit واحد إلى الفرع main.
# ============================================================
import base64
import concurrent.futures as cf
import json
import os
import sys
import time
import urllib.error
import urllib.request

REPO = os.environ.get('DAMANE_REPO', 'digitalproduct188/damane')
BRANCH = os.environ.get('DAMANE_BRANCH', 'main')
TOKEN = os.environ.get('GH_TOKEN') or os.environ.get('GITHUB_TOKEN') or ''
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MSG = sys.argv[1] if len(sys.argv) > 1 else 'تحديث الموقع'
API = 'https://api.github.com'


def call(method, path, body=None, tries=3):
    url = API + path
    data = json.dumps(body).encode() if body is not None else None
    for i in range(tries):
        req = urllib.request.Request(url, data=data, method=method)
        req.add_header('Authorization', 'Bearer ' + TOKEN)
        req.add_header('Accept', 'application/vnd.github+json')
        req.add_header('X-GitHub-Api-Version', '2022-11-28')
        if data:
            req.add_header('Content-Type', 'application/json')
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                txt = r.read().decode()
                return json.loads(txt) if txt else {}
        except urllib.error.HTTPError as e:
            detail = e.read().decode()[:300]
            if e.code in (502, 503, 504) and i < tries - 1:
                time.sleep(1.5)
                continue
            raise SystemExit(f'GitHub API {e.code} {method} {path}: {detail}')
        except urllib.error.URLError as e:
            if i < tries - 1:
                time.sleep(1.5)
                continue
            raise SystemExit(f'GitHub API فشل {method} {path}: {e}')


def local_files():
    files = {}
    for base, dirs, names in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in ('.git', 'node_modules')]
        for n in names:
            if n.endswith('.zip'):
                continue
            p = os.path.join(base, n)
            rel = os.path.relpath(p, ROOT).replace(os.sep, '/')
            with open(p, 'rb') as f:
                files[rel] = f.read()
    files['.nojekyll'] = b''  # يمنع Jekyll من تجاهل ملفات مثل _headers
    return files


def main():
    if not TOKEN:
        raise SystemExit('GH_TOKEN غير موجود')
    files = local_files()

    ref = call('GET', f'/repos/{REPO}/git/ref/heads/{BRANCH}')
    head = ref['object']['sha']
    commit = call('GET', f'/repos/{REPO}/git/commits/{head}')
    base_tree = commit['tree']['sha']

    remote = call('GET', f'/repos/{REPO}/git/trees/{base_tree}?recursive=1')
    remote_paths = {t['path'] for t in remote.get('tree', []) if t['type'] == 'blob'}

    def blob(item):
        path, data = item
        r = call('POST', f'/repos/{REPO}/git/blobs',
                 {'content': base64.b64encode(data).decode(), 'encoding': 'base64'})
        return path, r['sha'], len(data)

    entries = []
    with cf.ThreadPoolExecutor(8) as ex:
        for path, sha, size in ex.map(blob, sorted(files.items())):
            entries.append({'path': path, 'mode': '100644', 'type': 'blob', 'sha': sha})
            print(f'  ↑ {path} ({size} B)')

    for p in sorted(remote_paths - set(files)):
        entries.append({'path': p, 'mode': '100644', 'type': 'blob', 'sha': None})
        print(f'  ✕ {p}')

    tree = call('POST', f'/repos/{REPO}/git/trees', {'base_tree': base_tree, 'tree': entries})
    if tree['sha'] == base_tree:
        print('لا تغييرات جديدة.')
        return

    new_commit = call('POST', f'/repos/{REPO}/git/commits',
                      {'message': MSG, 'tree': tree['sha'], 'parents': [head]})
    call('PATCH', f'/repos/{REPO}/git/refs/heads/{BRANCH}',
         {'sha': new_commit['sha'], 'force': False})

    print(f"✓ commit {new_commit['sha'][:7]} — {len(files)} ملف")
    print('✓ نُشر: https://digitalproduct188.github.io/damane/')
    print('  (GitHub Pages يستغرق ~30 ثانية لظهور التحديث)')


if __name__ == '__main__':
    main()
