#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يولّد شعار ضمانة وأيقونات التطبيق وصورة المشاركة.
   الاستعمال:  python3 tools/make-assets.py
"""
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'img')
os.makedirs(OUT, exist_ok=True)

AR_BOLD = '/system/fonts/NotoNaskhArabic-Bold.ttf'
AR_REG = '/system/fonts/NotoNaskhArabic-Regular.ttf'

GREEN = (14, 159, 110)
GREEN_L = (52, 211, 153)
GOLD = (231, 181, 74)
NAVY = (11, 18, 32)
NAVY2 = (7, 16, 25)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(size, top, bottom):
    w, h = size
    img = Image.new('RGB', (w, h), bottom)
    d = ImageDraw.Draw(img)
    for y in range(h):
        d.line([(0, y), (w, y)], fill=lerp(top, bottom, y / max(1, h - 1)))
    return img


def glow(img, center, radius, color, alpha=90):
    w, h = img.size
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse([center[0] - radius, center[1] - radius, center[0] + radius, center[1] + radius], fill=color + (alpha,))
    layer = layer.filter(ImageFilter.GaussianBlur(radius * 0.55))
    img.alpha_composite(layer)


def shield_points(cx, top, w, h, shoulder=0.52, steps=48):
    """مضلّع على شكل درع: أعلى مستقيم ثم ينحدر لقاع مدبّب."""
    left, right = cx - w / 2, cx + w / 2
    bottom = top + h
    pts = [(left, top), (right, top), (right, top + h * shoulder)]
    # منحنى يمين → قاع
    for i in range(steps + 1):
        t = i / steps
        x = right + (cx - right) * (t ** 0.75)
        y = top + h * shoulder + (bottom - (top + h * shoulder)) * (t ** 1.5)
        pts.append((x, y))
    for i in range(steps + 1):
        t = i / steps
        x = cx + (left - cx) * (t ** 0.75)
        y = bottom - (bottom - (top + h * shoulder)) * (t ** 1.5)
        pts.append((x, y))
    pts.append((left, top + h * shoulder))
    return pts


def draw_mark(img, cx, top, w, h, check_w=None, shadow=True):
    """يرسم الدرع + علامة صح على صورة RGBA."""
    d = ImageDraw.Draw(img)
    pts = shield_points(cx, top, w, h)
    if shadow:
        sh = Image.new('RGBA', img.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).polygon([(x, y + h * 0.035) for x, y in pts], fill=(0, 0, 0, 120))
        sh = sh.filter(ImageFilter.GaussianBlur(w * 0.06))
        img.alpha_composite(sh)
    # جسم الدرع
    body = Image.new('RGBA', img.size, (0, 0, 0, 0))
    ImageDraw.Draw(body).polygon(pts, fill=GREEN + (255,))
    # تدرّج داخلي (أفتح أعلى اليسار)
    gloss = Image.new('RGBA', img.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(gloss)
    gd.polygon(pts, fill=(255, 255, 255, 255))
    mask = Image.new('L', img.size, 0)
    ImageDraw.Draw(mask).polygon(pts, fill=255)
    grad = Image.new('L', img.size, 0)
    for y in range(max(0, int(top - 2)), min(img.size[1], int(top + h + 2))):
        t = (y - top) / max(1, h)
        grad.paste(int(220 - 200 * t), (0, y, img.size[0], y + 1))
    body.putalpha(mask.point(lambda v: 255 if v else 0))
    color_layer = Image.new('RGBA', img.size, GREEN_L + (255,))
    color_layer.putalpha(grad.point(lambda v: int(v * 0.55)))
    body = Image.alpha_composite(body, Image.composite(color_layer, Image.new('RGBA', img.size, (0, 0, 0, 0)), mask))
    img.alpha_composite(body)

    # علامة الصح
    cw = check_w or w * 0.16
    x1, y1 = cx - w * 0.20, top + h * 0.44
    x2, y2 = cx - w * 0.03, top + h * 0.60
    x3, y3 = cx + w * 0.26, top + h * 0.30
    ImageDraw.Draw(img).line([(x1, y1), (x2, y2), (x3, y3)], fill=GOLD + (255,), width=int(cw), joint='curve')
    # نهايات مستديرة
    for (x, y) in [(x1, y1), (x3, y3)]:
        ImageDraw.Draw(img).ellipse([x - cw / 2, y - cw / 2, x + cw / 2, y + cw / 2], fill=GOLD + (255,))


def make_icon(size):
    S = size * 4  # رسم بدقة أعلى ثم تصغير
    img = gradient((S, S), (16, 30, 48), NAVY2).convert('RGBA')
    glow(img, (S * 0.80, S * 0.16), S * 0.55, GREEN, 70)
    glow(img, (S * 0.12, S * 0.92), S * 0.42, (30, 90, 140), 55)
    draw_mark(img, S * 0.5, S * 0.235, S * 0.52, S * 0.545, check_w=S * 0.082)

    # قناع زوايا مستديرة
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.235), fill=255)
    img.putalpha(mask)
    return img.resize((size, size), Image.LANCZOS)


def make_og():
    W, H = 1200, 630
    img = gradient((W, H), (13, 26, 42), (7, 13, 22)).convert('RGBA')
    glow(img, (980, 90), 420, GREEN, 80)
    glow(img, (120, 560), 340, (24, 78, 120), 60)

    # شبكة خفيفة
    grid = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, W, 48):
        gd.line([(x, 0), (x, H)], fill=(255, 255, 255, 8))
    for y in range(0, H, 48):
        gd.line([(0, y), (W, y)], fill=(255, 255, 255, 8))
    img.alpha_composite(grid)

    draw_mark(img, 985, 130, 250, 285, check_w=40)

    f_big = ImageFont.truetype(AR_BOLD, 132)
    f_lat = ImageFont.truetype('/system/fonts/Roboto-Regular.ttf', 40) if os.path.exists('/system/fonts/Roboto-Regular.ttf') else ImageFont.load_default()
    f_tag = ImageFont.truetype(AR_REG, 42)
    f_chip = ImageFont.truetype(AR_REG, 27)
    f_dom = ImageFont.truetype('/system/fonts/Roboto-Medium.ttf', 26) if os.path.exists('/system/fonts/Roboto-Medium.ttf') else ImageFont.load_default()

    d = ImageDraw.Draw(img)
    d.text((800, 120), 'ضمانة', font=f_big, fill=(255, 255, 255), anchor='ra', direction='rtl')
    d.text((800, 272), 'D A M A N E', font=f_lat, fill=GREEN_L, anchor='ra')
    d.text((800, 330), 'اشتراكاتك الرقمية… بضمانة', font=f_tag, fill=(214, 226, 240), anchor='ra', direction='rtl')

    chips = ['تسليم فوري', 'دفع محلي', 'ضمان كامل']
    x = 800
    for c in chips:
        tw = d.textlength(c, font=f_chip, direction='rtl')
        pad = 20
        d.rounded_rectangle([x - tw - pad * 2, 400, x, 452], radius=18, fill=(14, 159, 110, 46), outline=(14, 159, 110, 160), width=2)
        d.text((x - pad, 414), c, font=f_chip, fill=(190, 240, 220), anchor='ra', direction='rtl')
        x -= tw + pad * 2 + 14

    d.text((60, H - 70), 'damane.store', font=f_dom, fill=(120, 140, 160))
    d.text((W - 60, H - 70), 'لوحة تحكم · CRM · مخزون رقمي', font=f_chip, fill=(120, 140, 160), anchor='ra', direction='rtl')
    return img.convert('RGB')


def main():
    make_icon(512).save(os.path.join(OUT, 'icon-512.png'))
    make_icon(192).save(os.path.join(OUT, 'icon-192.png'))
    make_icon(180).save(os.path.join(OUT, 'apple-touch-icon.png'))
    make_icon(32).save(os.path.join(OUT, 'favicon-32.png'))
    make_og().save(os.path.join(OUT, 'og.png'), quality=92)
    print('✓ assets/img: icon-512, icon-192, apple-touch-icon, favicon-32, og.png')


if __name__ == '__main__':
    main()
