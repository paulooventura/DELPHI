"""Cast plates for runes, I Ching, Orisha and Maya day signs, in the tarot deck's B-night dialect.

Paulo (2026-12-02): "The same artstyle we've established for the tarot cards ... for all the other
ones." The dialect is HOMEBASE/staging/art-direction/tarot/TAROT-DIALECT.md: a flat woodblock print
on night paper (#1E1B27 deepening to #0C0C11), stacked mountain and mist planes in Prussian and pale
indigo with soft bokashi, mica keyblock lines, a few violet catch-lights, and ONE gold-leaf focal.

The focal is the card's true symbol, drawn from defining data (lib/cast/realms.ts), never guessed:
the Elder Futhark stave, the six King Wen lines, the Orisha's attributes. Text is never painted;
the app sets the title band. Bottom 20% stays calm, the subject sits in the central 80%.

usage: python make_cast_plates.py <castdata.json> <out public/cast dir> [only-prefix ...]
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 600, 900
SS = 2  # supersample
PAPER, ONYX = (0x1E, 0x1B, 0x27), (0x0C, 0x0C, 0x11)
MICA = (0xB9, 0xB3, 0xA8)
PRUSSIAN, INDIGO = (0x26, 0x34, 0x72), (0x9C, 0xA6, 0xE4)
SKY_TOP, SKY_LOW = (0x1C, 0x17, 0x2C), (0x36, 0x2E, 0x5E)
VIOLET = (0xA9, 0x9C, 0xFF)
GOLD = (0xC9, 0xA2, 0x4A)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def noise1d(n, rng, octaves=4):
    out = np.zeros(n)
    for o in range(octaves):
        k = 2 ** (o + 1)
        pts = rng.uniform(-1, 1, k + 2)
        xs = np.linspace(0, k, n)
        i = np.floor(xs).astype(int)
        f = xs - i
        f = f * f * (3 - 2 * f)
        out += (pts[i] * (1 - f) + pts[i + 1] * f) / (2 ** o)
    return out


def paper(rng, tint):
    """Night paper: violet-sumi to onyx at the edges, fibre and faint woodgrain."""
    y, x = np.mgrid[0:H, 0:W]
    d = np.sqrt(((x - W / 2) / (W * 0.62)) ** 2 + ((y - H * 0.42) / (H * 0.62)) ** 2)
    t = np.clip(d, 0, 1)[..., None]
    v = (y / H)[..., None]
    sky = np.array(SKY_TOP) * (1 - np.clip(v * 1.7, 0, 1)) + np.array(SKY_LOW) * np.clip(v * 1.7, 0, 1)
    sky = sky * 0.88 + np.array(tint) * 0.12
    base = sky * (1 - t * 0.55) + np.array(ONYX) * t * 0.55
    grain = rng.normal(0, 3.2, (H, W, 1))
    fibre = np.repeat(rng.normal(0, 1, (H, W // 6 + 1)), 6, axis=1)[:, :W, None]
    fibre = np.array(Image.fromarray(((fibre[..., 0] + 3) * 40).clip(0, 255).astype(np.uint8))
                     .filter(ImageFilter.GaussianBlur((6, 0.6))), dtype=float)[..., None] / 40 - 3
    wood = np.sin(y[..., None] / 7.0 + noise1d(W, rng)[None, :, None] * 3) * 1.4
    img = base + grain + fibre * 1.6 + wood
    return Image.fromarray(img.clip(0, 255).astype(np.uint8)).resize((W * SS, H * SS), Image.BICUBIC)


def ridge_layers(img, rng, top, bottom, n, tint, calm=False, amp=0.06, light=INDIGO):
    """Stacked mountain/mist planes; each plane lit along its top edge (bokashi) with a mica line."""
    w, h = img.size
    over = Image.new("RGBA", img.size, (0, 0, 0, 0))
    for k in range(n):
        t = k / max(1, n - 1)
        y0 = (top + (bottom - top) * t) * h
        a = amp * h * (1 - 0.55 * t) * (0.35 if calm else 1)
        ys = y0 + noise1d(w, rng, 4) * a + np.sin(np.linspace(0, rng.uniform(2, 5) * math.pi, w) + rng.uniform(0, 6)) * a * 0.35
        near = lerp(lerp(PRUSSIAN, tint, 0.18), ONYX, 0.1 + 0.55 * t)
        lit = lerp(lerp(light, tint, 0.12), near, 0.05 + 0.5 * t)
        layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
        px = np.zeros((h, w, 4), dtype=np.uint8)
        yy = np.arange(h)[:, None]
        depth = (yy - ys[None, :])
        inside = depth >= 0
        g = np.clip(depth / (h * 0.045), 0, 1)[..., None] ** 0.8
        col = np.array(lit) * (1 - g) + np.array(near) * g
        px[..., :3] = col.astype(np.uint8)
        px[..., 3] = np.where(inside, 236, 0)
        layer = Image.fromarray(px, "RGBA")
        over = Image.alpha_composite(over, layer)
        dr = ImageDraw.Draw(over)
        # mica keyblock line along the crest, tapering at both ends
        pts = list(zip(range(0, w, 4), ys[::4]))
        for i in range(len(pts) - 1):
            f = i / len(pts)
            wd = max(1, int(SS * (0.4 + 1.6 * math.sin(math.pi * f))))
            dr.line([pts[i], pts[i + 1]], fill=MICA + (int(70 + 60 * (1 - t)),), width=wd)
        # violet catch-light on a few crests
        if rng.random() < 0.45:
            s = int(rng.uniform(0.1, 0.6) * w)
            e = s + int(w * rng.uniform(0.12, 0.3))
            seg = [(x, ys[min(x, w - 1)] + 2 * SS) for x in range(s, min(e, w - 1), 4)]
            if len(seg) > 1:
                dr.line(seg, fill=VIOLET + (110,), width=SS)
    return Image.alpha_composite(img.convert("RGBA"), over)


def mist(img, rng, y, height, alpha=90):
    w, h = img.size
    m = np.zeros((h, w), dtype=float)
    yy = np.arange(h)[:, None]
    for _ in range(3):
        c = (y + rng.uniform(-0.02, 0.02)) * h + noise1d(w, rng, 3)[None, :] * h * 0.01
        m += np.exp(-((yy - c) / (height * h)) ** 2)
    m = (m / m.max() * alpha).clip(0, 255).astype(np.uint8)
    layer = Image.new("RGBA", img.size, (0xB4, 0xB2, 0xE6, 0))
    layer.putalpha(Image.fromarray(m))
    return Image.alpha_composite(img, layer)


def water(img, rng, y_top, tint):
    """Still water: flat bands and thin violet reflection lines (the calm bottom)."""
    w, h = img.size
    dr = ImageDraw.Draw(img)
    y0 = int(y_top * h)
    for yy in range(y0, h):
        t = (yy - y0) / (h - y0)
        dr.line([(0, yy), (w, yy)], fill=lerp(lerp(PRUSSIAN, tint, 0.15), ONYX, 0.15 + 0.65 * t) + (255,))
    for _ in range(26):
        yy = rng.uniform(y0 + 6 * SS, h - 8 * SS)
        x = rng.uniform(0.05, 0.75) * w
        dr.line([(x, yy), (x + rng.uniform(0.05, 0.2) * w, yy)], fill=VIOLET + (int(rng.uniform(40, 110)),), width=SS)
    return img


def gold_leaf(mask, rng):
    """Gold-leaf fill for a mask: flat gold, leaf seams, speckle and a darker keyline edge."""
    w, h = mask.size
    a = np.array(mask, dtype=float) / 255
    base = np.ones((h, w, 3)) * np.array(GOLD)
    speck = rng.normal(0, 14, (h // 3 + 1, w // 3 + 1))
    speck = np.kron(speck, np.ones((3, 3)))[:h, :w, None]
    seams = ((np.add.outer(np.arange(h), np.arange(w) * 0.2) % (46 * SS)) < SS * 0.8)[..., None] * -22
    shade = np.linspace(14, -18, h)[:, None, None]
    rgb = (base + speck + seams + shade).clip(0, 255)
    edge = np.array(mask.filter(ImageFilter.MaxFilter(3 * SS + 1)), dtype=float) / 255 - a
    rgb = rgb * (1 - edge[..., None]) + np.array((0x6E, 0x55, 0x22)) * edge[..., None]
    alpha = np.clip(a + edge, 0, 1)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def stamp_gold(img, draw_fn, rng, glow=True):
    m = Image.new("L", img.size, 0)
    draw_fn(ImageDraw.Draw(m))
    if glow:
        halo = m.filter(ImageFilter.GaussianBlur(14 * SS))
        hl = Image.new("RGBA", img.size, VIOLET + (0,))
        hl.putalpha(halo.point(lambda v: int(v * 0.22)))
        img = Image.alpha_composite(img, hl)
    return Image.alpha_composite(img, gold_leaf(m, rng))


def poly_line(dr, pts, width):
    dr.line(pts, fill=255, width=width, joint="curve")
    r = width / 2
    for x, y in (pts[0], pts[-1]):
        dr.ellipse([x - r, y - r, x + r, y + r], fill=255)


def finish(img, path):
    img = img.convert("RGB").resize((W, H), Image.LANCZOS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "WEBP", quality=82, method=6)


# ── Runes: a standing stone on a northern fjord, the stave cut in gold ─────────────────
def rune_plate(strokes, seed, path):
    rng = np.random.default_rng(seed)
    tint = (0x3A, 0x4A, 0x66)
    img = paper(rng, tint).convert("RGBA")
    img = ridge_layers(img, rng, 0.36, 0.70, 8, tint, amp=0.07)
    img = mist(img, rng, 0.66, 0.025, 70)
    img = water(img, rng, 0.80, tint)
    w, h = img.size
    dr = ImageDraw.Draw(img)
    # the stone: a tall rounded slab, mica-outlined
    sx0, sx1, sy0, sy1 = 0.30 * w, 0.70 * w, 0.26 * h, 0.82 * h
    stone = [(sx0 + 0.02 * w, sy1), (sx0, sy0 + 0.10 * h), (sx0 + 0.06 * w, sy0 + 0.02 * h), (0.5 * w, sy0),
             (sx1 - 0.05 * w, sy0 + 0.03 * h), (sx1, sy0 + 0.12 * h), (sx1 - 0.015 * w, sy1)]
    dr.polygon(stone, fill=lerp(ONYX, PRUSSIAN, 0.35) + (255,))
    dr.line(stone + [stone[0]], fill=MICA + (150,), width=2 * SS)
    for _ in range(9):  # lichen and grain
        x = rng.uniform(sx0 + 0.04 * w, sx1 - 0.04 * w); y = rng.uniform(sy0 + 0.05 * h, sy1 - 0.05 * h)
        dr.line([(x, y), (x + rng.uniform(-0.03, 0.03) * w, y + rng.uniform(0.01, 0.04) * h)], fill=INDIGO + (40,), width=SS)
    gx0, gy0, gs = 0.36 * w, 0.33 * h, 0.40 * h
    def draw(d):
        for s in strokes:
            pts = [(gx0 + p[0] * gs * 0.7, gy0 + p[1] * gs) for p in s]
            poly_line(d, pts, int(0.024 * w))
    img = stamp_gold(img, draw, rng)
    finish(img, path)


# ── I Ching: still lake under misty peaks, the six lines over the water ─────────────────
def hexagram_plate(pattern, seed, path):
    rng = np.random.default_rng(seed)
    tint = (0x2E, 0x3A, 0x5C)
    img = paper(rng, tint).convert("RGBA")
    img = ridge_layers(img, rng, 0.46, 0.72, 8, tint, amp=0.08)
    img = mist(img, rng, 0.70, 0.03, 80)
    img = water(img, rng, 0.76, tint)
    w, h = img.size
    full, lw = 0.56 * w, 0.030 * h
    x0 = (w - full) / 2
    gap = 0.050 * h
    top = 0.14 * h
    def draw(d):
        for row in range(6):  # pattern[0] is the bottom line
            y = top + (5 - row) * gap
            if pattern[row] == "1":
                d.rounded_rectangle([x0, y, x0 + full, y + lw], radius=lw / 2, fill=255)
            else:
                half = full * 0.42
                d.rounded_rectangle([x0, y, x0 + half, y + lw], radius=lw / 2, fill=255)
                d.rounded_rectangle([x0 + full - half, y, x0 + full, y + lw], radius=lw / 2, fill=255)
    img = stamp_gold(img, draw, rng)
    # faint reflection of the lines in the lake
    refl = Image.new("L", img.size, 0)
    rd = ImageDraw.Draw(refl)
    for row in range(6):
        y = 0.80 * h + row * gap * 0.32
        if pattern[row] == "1":
            rd.rectangle([x0, y, x0 + full, y + lw * 0.25], fill=60)
        else:
            rd.rectangle([x0, y, x0 + full * 0.42, y + lw * 0.25], fill=60)
            rd.rectangle([x0 + full * 0.58, y, x0 + full, y + lw * 0.25], fill=60)
    rl = Image.new("RGBA", img.size, GOLD + (0,)); rl.putalpha(refl.filter(ImageFilter.GaussianBlur(2 * SS)))
    img = Image.alpha_composite(img, rl)
    finish(img, path)


# ── Orisha: each in their own landscape, carrying their attributes in gold ───────────────
def arc(d, box, a0, a1, width):
    d.arc(box, a0, a1, fill=255, width=width)


def orisha_attrs(oid, w, h):
    """Attributes from the tradition, drawn as simple keyblock shapes (one gold focal group)."""
    cx, cy, s = 0.5 * w, 0.40 * h, 0.22 * h
    lw = int(0.016 * w)
    def eshu(d):  # the crossroads, the ogó staff with its hooked head, cowries
        poly_line(d, [(cx - s, cy + s * 0.55), (cx + s, cy + s * 0.55)], lw // 2)
        poly_line(d, [(cx, cy - s * 0.1), (cx, cy + s * 1.2)], lw // 2)
        poly_line(d, [(cx + s * 0.35, cy + s * 1.05), (cx + s * 0.1, cy - s * 0.75)], lw)
        arc(d, [cx - s * 0.2, cy - s * 1.15, cx + s * 0.4, cy - s * 0.55], 180, 20, lw)
        for k in range(3):
            x = cx - s * 0.75 + k * s * 0.22; y = cy + s * 0.95
            d.ellipse([x, y, x + s * 0.16, y + s * 0.24], fill=255)
    def ogun(d):  # the machete (àdá) and the iron chain of tools
        d.polygon([(cx - s * 0.9, cy + s * 0.8), (cx + s * 0.55, cy - s * 0.65), (cx + s * 0.85, cy - s * 0.75),
                   (cx + s * 0.7, cy - s * 0.45), (cx - s * 0.75, cy + s * 0.95)], fill=255)
        poly_line(d, [(cx - s * 0.9, cy + s * 0.8), (cx - s * 1.1, cy + s * 1.0)], lw)
        for k in range(5):
            x = cx - s * 0.2 + k * s * 0.2; y = cy + s * 0.75 + k * s * 0.04
            d.ellipse([x, y, x + s * 0.17, y + s * 0.11], outline=255, width=lw // 2)
    def yemoja(d):  # the sea's waves, the moon, the abebe fan
        for k in range(3):
            y = cy + s * (0.35 + k * 0.3)
            pts = [(cx - s + i * s / 20, y + math.sin(i / 20 * 2 * math.pi * 1.5) * s * 0.08) for i in range(41)]
            poly_line(d, pts, lw // 2)
        arc(d, [cx - s * 0.35, cy - s * 0.95, cx + s * 0.35, cy - s * 0.25], 300, 60, lw)
        d.pieslice([cx - s * 0.45, cy - s * 0.2, cx + s * 0.45, cy + s * 0.5], 200, 340, fill=255)
    def oshun(d):  # the brass mirror (dígí), the fan (abebe), river and honey drops
        d.ellipse([cx - s * 0.42, cy - s * 0.9, cx + s * 0.42, cy - s * 0.06], outline=255, width=lw)
        poly_line(d, [(cx, cy - s * 0.06), (cx, cy + s * 0.55)], lw)
        d.pieslice([cx - s * 0.95, cy + s * 0.25, cx - s * 0.05, cy + s * 1.15], 200, 340, fill=255)
        pts = [(cx - s + i * s / 20, cy + s * 1.1 + math.sin(i / 3) * s * 0.05) for i in range(41)]
        poly_line(d, pts, lw // 2)
        for k in range(3):
            x = cx + s * (0.35 + k * 0.18); y = cy + s * (0.4 + (k % 2) * 0.18)
            d.ellipse([x, y, x + s * 0.11, y + s * 0.15], fill=255)
    def shango(d):  # the double-headed axe (oshe) and a lightning stroke
        poly_line(d, [(cx, cy - s * 0.4), (cx, cy + s * 1.1)], lw)
        for sgn in (-1, 1):
            d.polygon([(cx, cy - s * 0.35), (cx + sgn * s * 0.75, cy - s * 0.8), (cx + sgn * s * 0.6, cy - s * 0.35),
                       (cx + sgn * s * 0.75, cy + s * 0.1)], fill=255)
        poly_line(d, [(cx + s * 0.9, cy - s * 0.95), (cx + s * 0.65, cy - s * 0.4), (cx + s * 0.92, cy - s * 0.35), (cx + s * 0.6, cy + s * 0.35)], lw // 2)
    def oya(d):  # the horsetail whisk (iruke), the wind, the buffalo horns
        poly_line(d, [(cx - s * 0.2, cy + s * 1.0), (cx + s * 0.25, cy - s * 0.15)], lw)
        for k in range(7):
            a = -1.9 + k * 0.22
            pts = [(cx + s * 0.25 + math.cos(a) * s * r, cy - s * 0.15 + math.sin(a) * s * r + math.sin(r * 4) * s * 0.06)
                   for r in np.linspace(0, 0.95, 12)]
            poly_line(d, pts, max(2, lw // 3))
        arc(d, [cx - s * 1.0, cy - s * 0.95, cx - s * 0.2, cy - s * 0.15], 180, 300, lw)
        arc(d, [cx - s * 1.0, cy + s * 0.25, cx - s * 0.2, cy + s * 1.05], 60, 180, lw)
    def obatala(d):  # the white cloth's mountain, the irùkèrè (white whisk), the snail shell
        poly_line(d, [(cx + s * 0.2, cy + s * 1.0), (cx + s * 0.2, cy - s * 0.2)], lw)
        for k in range(6):
            x = cx + s * (0.2 + (k - 2.5) * 0.07)
            poly_line(d, [(cx + s * 0.2, cy - s * 0.2), (x, cy - s * 0.85)], max(2, lw // 3))
        pts = [(cx - s * 0.5 + math.cos(t) * s * 0.06 * t, cy + s * 0.6 + math.sin(t) * s * 0.06 * t) for t in np.linspace(0, 4 * math.pi, 60)]
        poly_line(d, pts, max(2, lw // 2))
    def orunmila(d):  # the divination tray (opón Ifá) with its border, and the opele chain
        d.ellipse([cx - s * 0.85, cy - s * 0.55, cx + s * 0.85, cy + s * 0.85], outline=255, width=lw)
        d.ellipse([cx - s * 0.62, cy - s * 0.32, cx + s * 0.62, cy + s * 0.62], outline=255, width=max(2, lw // 3))
        d.ellipse([cx - s * 0.1, cy - s * 0.62, cx + s * 0.1, cy - s * 0.42], fill=255)  # the face at the top border
        for k in range(8):
            x = cx - s * 0.6 + k * s * 0.17
            d.ellipse([x, cy + s * 1.05, x + s * 0.11, cy + s * 1.18], fill=255)
    return {"or-eshu": eshu, "or-ogun": ogun, "or-yemoja": yemoja, "or-oshun": oshun, "or-shango": shango,
            "or-oya": oya, "or-obatala": obatala, "or-orunmila": orunmila}[oid]


ORISHA_LAND = {  # tint, horizon, landscape: water / forest / plain
    "or-eshu": ((0x5A, 0x24, 0x2A), "plain"), "or-ogun": ((0x24, 0x48, 0x34), "forest"),
    "or-yemoja": ((0x1C, 0x3C, 0x70), "sea"), "or-oshun": ((0x6A, 0x52, 0x22), "river"),
    "or-shango": ((0x6A, 0x22, 0x22), "storm"), "or-oya": ((0x4A, 0x24, 0x4A), "storm"),
    "or-obatala": ((0x8A, 0x8C, 0x9A), "plain"), "or-orunmila": ((0x3A, 0x4C, 0x26), "forest"),
}


def orisha_plate(oid, seed, path):
    rng = np.random.default_rng(seed)
    tint, land = ORISHA_LAND[oid]
    img = paper(rng, tint).convert("RGBA")
    img = ridge_layers(img, rng, 0.52, 0.76, 7, tint, amp=0.06 if land != "storm" else 0.09)
    if land in ("sea", "river"):
        img = water(img, rng, 0.76, tint)
    else:
        img = mist(img, rng, 0.84, 0.045, 80)
    w, h = img.size
    dr = ImageDraw.Draw(img)
    if land == "forest":
        for _ in range(16):
            x = rng.uniform(0, w); base = rng.uniform(0.72, 0.84) * h; th = rng.uniform(0.06, 0.12) * h
            dr.polygon([(x, base - th), (x - th * 0.28, base), (x + th * 0.28, base)], fill=lerp(ONYX, tint, 0.45) + (230,))
    if land == "storm":
        for _ in range(40):
            x = rng.uniform(0, w); y = rng.uniform(0.12, 0.5) * h
            dr.line([(x, y), (x - 0.02 * w, y + 0.06 * h)], fill=INDIGO + (40,), width=SS)
    img = stamp_gold(img, orisha_attrs(oid, w, h), rng)
    finish(img, path)


# ── Maya day signs: a stela in the forest, the day sign in its cartouche ────────────────
def maya_sign(name, d, cx, cy, s, lw):
    """Simplified day-sign marks after the classic glyph elements (not epigraphic tracings)."""
    def dots(pts, r):
        for x, y in pts:
            d.ellipse([cx + x * s - r, cy + y * s - r, cx + x * s + r, cy + y * s + r], fill=255)
    if name == "Imix":   # water lily, rippled water
        for k in range(3): arc(d, [cx - s * 0.5, cy - s * (0.5 - k * 0.3), cx + s * 0.5, cy + s * (0.1 + k * 0.3)], 200, 340, lw)
    elif name == "Ik":   # the T-shaped wind opening
        d.polygon([(cx - s * .45, cy - s * .45), (cx + s * .45, cy - s * .45), (cx + s * .45, cy - s * .2), (cx + s * .13, cy - s * .2),
                   (cx + s * .13, cy + s * .45), (cx - s * .13, cy + s * .45), (cx - s * .13, cy - s * .2), (cx - s * .45, cy - s * .2)], fill=255)
    elif name == "Akbal":  # night: the darkened curl
        arc(d, [cx - s * .45, cy - s * .45, cx + s * .45, cy + s * .45], 30, 330, lw); dots([(0.1, -0.05), (-0.15, 0.1)], lw * .7)
    elif name == "Kan":  # the ripe seed, cross-hatched
        d.ellipse([cx - s * .4, cy - s * .4, cx + s * .4, cy + s * .4], outline=255, width=lw)
        for k in (-1, 0, 1):
            d.line([(cx + k * s * .18, cy - s * .32), (cx + k * s * .18, cy + s * .32)], fill=255, width=lw // 2)
            d.line([(cx - s * .32, cy + k * s * .18), (cx + s * .32, cy + k * s * .18)], fill=255, width=lw // 2)
    elif name == "Chikchan":  # serpent: undulation and scale dots
        poly_line(d, [(cx - s * .5 + i * s / 15, cy + math.sin(i / 2.4) * s * .22) for i in range(16)], lw); dots([(-.2, -.35), (.2, .35)], lw * .6)
    elif name == "Kimi":  # death: the closed eye and the percent sign
        d.line([(cx - s * .35, cy + s * .35), (cx + s * .35, cy - s * .35)], fill=255, width=lw); dots([(-.25, -.25), (.25, .25)], lw)
    elif name == "Manik":  # the grasping hand
        for k in range(4): poly_line(d, [(cx - s * .3 + k * s * .17, cy + s * .35), (cx - s * .3 + k * s * .17, cy - s * .3)], lw)
        poly_line(d, [(cx - s * .45, cy + s * .1), (cx - s * .3, cy + s * .35)], lw)
    elif name == "Lamat":  # the star: a cross with four dots
        d.line([(cx - s * .4, cy), (cx + s * .4, cy)], fill=255, width=lw); d.line([(cx, cy - s * .4), (cx, cy + s * .4)], fill=255, width=lw)
        dots([(-.22, -.22), (.22, -.22), (-.22, .22), (.22, .22)], lw * .8)
    elif name == "Muluk":  # water: the jade disc
        d.ellipse([cx - s * .38, cy - s * .38, cx + s * .38, cy + s * .38], outline=255, width=lw); dots([(0, 0)], lw * 1.6)
    elif name == "Ok":  # the dog: the pointed ear
        poly_line(d, [(cx - s * .35, cy + s * .4), (cx - s * .1, cy - s * .45), (cx + s * .35, cy + s * .4)], lw); dots([(0, .1)], lw)
    elif name == "Chuen":  # the monkey: the spiral of play
        poly_line(d, [(cx + math.cos(t) * s * .07 * t, cy + math.sin(t) * s * .07 * t) for t in np.linspace(0, 5.5, 50)], lw)
    elif name == "Eb":  # the road: steps and footprints
        poly_line(d, [(cx - s * .45, cy + s * .4), (cx - s * .45, cy + s * .1), (cx - s * .1, cy + s * .1), (cx - s * .1, cy - s * .2),
                      (cx + s * .25, cy - s * .2), (cx + s * .25, cy - s * .45)], lw)
    elif name == "Ben":  # the reed: growing stalks
        for k in (-1, 0, 1): poly_line(d, [(cx + k * s * .2, cy + s * .45), (cx + k * s * .2, cy - s * .4 + abs(k) * s * .15)], lw)
        d.line([(cx - s * .35, cy), (cx + s * .35, cy)], fill=255, width=lw // 2)
    elif name == "Ix":  # the jaguar: three spots in a triangle
        dots([(0, -.22), (-.24, .18), (.24, .18)], lw * 1.3)
    elif name == "Men":  # the eagle: the hooked beak
        poly_line(d, [(cx - s * .4, cy - s * .1), (cx + s * .1, cy - s * .35), (cx + s * .4, cy - s * .05), (cx + s * .2, cy + s * .15)], lw); dots([(-.05, -.1)], lw * .8)
    elif name == "Kib":  # the owl / vulture: the shell scroll
        arc(d, [cx - s * .4, cy - s * .4, cx + s * .4, cy + s * .4], 90, 360, lw); arc(d, [cx - s * .15, cy - s * .15, cx + s * .2, cy + s * .2], 180, 450, lw // 2)
    elif name == "Kaban":  # the earth: the curl
        poly_line(d, [(cx - s * .4, cy + s * .35), (cx - s * .4, cy - s * .1)], lw)
        poly_line(d, [(cx - s * .4 + math.cos(t) * s * .07 * t + s * .45, cy - s * .1 + math.sin(t) * s * .06 * t) for t in np.linspace(math.pi, 4.5 * math.pi, 50)], lw)
    elif name == "Etznab":  # flint: the crossed edges
        d.line([(cx - s * .4, cy - s * .4), (cx + s * .4, cy + s * .4)], fill=255, width=lw); d.line([(cx - s * .4, cy + s * .4), (cx + s * .4, cy - s * .4)], fill=255, width=lw)
    elif name == "Kawak":  # the storm: stacked cloud scrolls
        for k in range(3): arc(d, [cx - s * (.45 - k * .1), cy - s * (.4 - k * .25), cx + s * (.45 - k * .1), cy + s * (-.05 + k * .25)], 180, 360, lw)
    elif name == "Ajaw":  # the lord, the sun: the face of two eyes and a mouth
        dots([(-.18, -.15), (.18, -.15)], lw * 1.1); d.ellipse([cx - s * .14, cy + s * .1, cx + s * .14, cy + s * .34], outline=255, width=lw // 2)


def maya_plate(name, seed, path):
    rng = np.random.default_rng(seed)
    tint = (0x24, 0x4A, 0x3C)
    img = paper(rng, tint).convert("RGBA")
    img = ridge_layers(img, rng, 0.54, 0.76, 7, tint, amp=0.05)
    w, h = img.size
    dr = ImageDraw.Draw(img)
    # a pyramid silhouette on the far ridge, ceiba crowns near
    px, py = 0.78 * w, 0.58 * h
    for k in range(5):
        dr.rectangle([px - (0.12 - k * 0.02) * w, py - k * 0.025 * h, px + (0.12 - k * 0.02) * w, py - (k - 1) * 0.025 * h], fill=lerp(ONYX, tint, 0.35) + (240,))
    img = mist(img, rng, 0.84, 0.045, 80)
    # the cartouche: rounded square on a three-lobed base, mica framed, gold inside
    cx, cy, s = 0.5 * w, 0.38 * h, 0.17 * h
    def draw(d):
        lw = int(0.014 * w)
        d.rounded_rectangle([cx - s, cy - s, cx + s, cy + s], radius=s * 0.35, outline=255, width=lw)
        for k in (-1, 0, 1):
            d.ellipse([cx + k * s * 0.55 - s * 0.22, cy + s * 0.95, cx + k * s * 0.55 + s * 0.22, cy + s * 1.35], outline=255, width=lw)
        maya_sign(name, d, cx, cy, s * 1.05, int(0.02 * w))
    img = stamp_gold(img, draw, rng)
    finish(img, path)


MAYA = ["Imix", "Ik", "Akbal", "Kan", "Chikchan", "Kimi", "Manik", "Lamat", "Muluk", "Ok",
        "Chuen", "Eb", "Ben", "Ix", "Men", "Kib", "Kaban", "Etznab", "Kawak", "Ajaw"]
ORISHA = ["or-eshu", "or-ogun", "or-yemoja", "or-oshun", "or-shango", "or-oya", "or-obatala", "or-orunmila"]


def main():
    data = json.load(open(sys.argv[1], encoding="utf-8"))
    out = sys.argv[2]
    only = sys.argv[3:]
    want = lambda key: not only or any(key.startswith(o) for o in only)
    jobs = []
    for i, r in enumerate(data["runes"]):
        key = f"runes/{r['id'][3:]}"
        if want(key): jobs.append((rune_plate, r["strokes"], 100 + i, key))
    for i, pat in enumerate(data["iching"]):
        key = f"iching/{i + 1:02d}"
        if want(key): jobs.append((hexagram_plate, pat, 200 + i, key))
    for i, oid in enumerate(ORISHA):
        key = f"orisha/plate-{oid[3:]}"
        if want(key): jobs.append((orisha_plate, oid, 300 + i, key))
    for i, name in enumerate(MAYA):
        key = f"maya/{i:02d}-{name.lower()}"
        if want(key): jobs.append((maya_plate, name, 400 + i, key))
    for fn, arg, seed, key in jobs:
        fn(arg, seed, os.path.join(out, key + ".webp"))
    print(f"{len(jobs)} plates")


if __name__ == "__main__":
    main()
