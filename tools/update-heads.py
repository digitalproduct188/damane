#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يحدّث وسوم <head> في كل صفحات ضمانة (أيقونة، manifest، OG)."""
import glob, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

FILES = sorted(glob.glob('*.html')) + sorted(glob.glob('admin/*.html'))
BRAND = 'ضمانة'
DESC = 'اشتراكاتك الرقمية… بضمانة — تسليم فوري وضمان كامل في الجزائر.'

changed = 0
for f in FILES:
    src = open(f, encoding='utf-8').read()
    admin = f.startswith('admin/')
    base = '../' if admin else ''

    title = re.search(r'<title>(.*?)</title>', src, re.S)
    title = re.sub(r'\s+', ' ', title.group(1)).strip() if title else BRAND

    # احذف أي وسوم أيقونة/og قديمة (سطرًا سطرًا لتفادي أقواس data-URI)
    src = re.sub(r'^[ \t]*<link rel="icon".*$\n?', '', src, flags=re.M)
    src = re.sub(r'^[ \t]*<link rel="apple-touch-icon".*$\n?', '', src, flags=re.M)
    src = re.sub(r'^[ \t]*<link rel="manifest".*$\n?', '', src, flags=re.M)
    src = re.sub(r'^[ \t]*<meta (?:name="robots"|name="theme-color"|property="og:[^"]*"|name="twitter:[^"]*").*$\n?', '', src, flags=re.M)

    tags = [
        f'<link rel="icon" href="{base}assets/img/favicon-32.png" sizes="32x32">',
        f'<link rel="apple-touch-icon" href="{base}assets/img/apple-touch-icon.png">',
        f'<link rel="manifest" href="{base}manifest.webmanifest">',
        '<meta name="theme-color" content="#0b1220">',
    ]
    if admin or f == '404.html':
        tags.append('<meta name="robots" content="noindex">')
    else:
        tags += [
            '<meta property="og:type" content="website">',
            f'<meta property="og:site_name" content="{BRAND}">',
            f'<meta property="og:locale" content="ar_DZ">',
            f'<meta property="og:title" content="{title}">',
            f'<meta property="og:description" content="{DESC}">',
            f'<meta property="og:image" content="https://damane.store/assets/img/og.png">',
            '<meta name="twitter:card" content="summary_large_image">',
            f'<meta name="twitter:title" content="{title}">',
            f'<meta name="twitter:image" content="https://damane.store/assets/img/og.png">',
        ]

    block = '\n'.join('  ' + t for t in tags) + '\n'
    # أدخل قبل </head>
    if '</head>' in src:
        src = src.replace('</head>', block + '</head>', 1)
    else:
        continue
    open(f, 'w', encoding='utf-8').write(src)
    changed += 1

print(f'✓ حُدّثت {changed} صفحة')
