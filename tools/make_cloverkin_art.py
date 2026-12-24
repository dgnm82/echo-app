#!/usr/bin/env python3
"""Wave 6 Cloverkin (Farm): game-ready farm art derived from approved sources (deterministic; safe to re-run).
- px/scenes/cloverkin_{clearing,grove,meadow}_{day,twi,dawn,dusk,hh_day,hh_twi}.png  <- ios_design new_families_scenes barn_hayloft /
  apple_orchard / windmill_pasture (twi: the low sun becomes a moon, so night never shows a sun)
- px/dens/scenery/farm_{day,night}_L*.png + flat_farm_{day,night}.png + farm_night_stars.json: the Wave 2 meadow set with a red barn,
  apple trees, a windmill, hay bales, a split-rail fence and clover tufts; night colours from a fitted day->night colour map of the
  meadow set (L0 sky + stars + fireflies are the meadow's own, so the tappable stars stay aligned)
- px/home/haynest_{back,front,glow_in,glow_out}.png + homes.json 'haynest' (basket anchors)
- px/mem/cloverkin_*.png, px/stack/haybale_*.png + haycart_base.png, px/fw/songclover.png, px/fx/notes_cloverkin.png,
  px/garden/* (Garden Rows blocks), px/run/farm_{sky,far,gnd}.png + px/run/haybale.png
"""
import json, os, random
import numpy as np
from PIL import Image, ImageDraw
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
P = lambda *a: os.path.join(R, 'px', *a)
SRC = '/workspace/echo/ios_design/new_families_scenes'
OUT = (59, 42, 92, 255); FACE = (255, 250, 246, 255)
def rgba(p): return Image.open(p).convert('RGBA')
def save(im, *a):
    p = P(*a); os.makedirs(os.path.dirname(p), exist_ok=True); im.save(p, optimize=True); return p

# ---------------------------------------------------------------- shape helper: fill a mask, shade, outline
def blob(size, draw_fn, base, shade=None, hi=None, outline=OUT, light=(-1, -1)):
    w, h = size; m = Image.new('L', size, 0); draw_fn(ImageDraw.Draw(m)); a = np.array(m) > 0
    im = np.zeros((h, w, 4), np.uint8); im[a] = base
    if shade is not None:   # lower-right rim darker
        sh = a & ~np.roll(np.roll(a, -1, 0), -1, 1); im[sh] = shade
    if hi is not None:
        hh = a & ~np.roll(np.roll(a, 1, 0), 1, 1) & ~sh if shade is not None else a & ~np.roll(np.roll(a, 1, 0), 1, 1); im[hh] = hi
    if outline is not None:
        d = np.zeros_like(a)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)): d |= np.roll(np.roll(a, dy, 0), dx, 1)
        im[d & ~a] = outline
    return Image.fromarray(im, 'RGBA').copy()
def over(dst, src, xy): dst.alpha_composite(src, (int(xy[0]), int(xy[1]))); return dst

# ---------------------------------------------------------------- items (drawn)
GREEN = (118, 196, 92, 255); GREEN_D = (70, 150, 72, 255); GREEN_L = (176, 232, 140, 255)
HAY = (240, 200, 96, 255); HAY_D = (204, 152, 60, 255); HAY_L = (252, 228, 150, 255); TWINE = (176, 96, 64, 255)
def clover(n=4, s=20):
    def f(d):
        c = s // 2; r = s // 5 + 1
        offs = [(-r, -r), (r - 1, -r), (-r, r - 1), (r - 1, r - 1)] if n == 4 else [(0, -r - 1), (-r - 1, r - 2), (r, r - 2)]
        for ox, oy in offs: d.ellipse([c + ox - r, c + oy - r - 1, c + ox + r, c + oy + r - 1], fill=255)
        d.line([c, c + 2, c + 3, s - 2], fill=255, width=2)
    im = blob((s, s), f, GREEN, GREEN_D, GREEN_L)
    px = im.load(); c = s // 2
    for dx, dy in ((0, 0), (1, 0), (0, 1)): px[c + dx - 1, c + dy - 1] = GREEN_L
    return im
def carrot(s=20):
    def f(d): d.polygon([(s // 2 - 5, 7), (s // 2 + 5, 7), (s // 2, s - 1)], fill=255); d.ellipse([s // 2 - 5, 5, s // 2 + 5, 10], fill=255)
    im = blob((s, s), f, (246, 146, 56, 255), (214, 104, 40, 255), (255, 190, 110, 255))
    top = blob((s, 8), lambda d: (d.ellipse([s // 2 - 6, 1, s // 2 - 1, 6], fill=255), d.ellipse([s // 2 - 2, 0, s // 2 + 2, 6], fill=255), d.ellipse([s // 2 + 1, 1, s // 2 + 6, 6], fill=255)), GREEN, GREEN_D, GREEN_L)
    out = Image.new('RGBA', (s, s + 3)); over(out, top, (0, 0)); over(out, im, (0, 3))
    d = ImageDraw.Draw(out)
    for y in (13, 17): d.line([s // 2 - 2, y, s // 2, y], fill=(214, 104, 40, 255))
    return out
def haybale(w=20, h=16, band=True):
    im = blob((w, h), lambda d: d.rounded_rectangle([1, 1, w - 2, h - 2], radius=4, fill=255), HAY, HAY_D, HAY_L)
    px = im.load(); rnd = random.Random(w * 31 + h)
    for _ in range(w * h // 9):
        x = rnd.randrange(3, w - 4); y = rnd.randrange(3, h - 3)
        if px[x, y][:3] == HAY[:3]: px[x, y] = HAY_D if rnd.random() < .5 else HAY_L; 
        if x + 1 < w - 3 and px[x + 1, y][:3] == HAY[:3]: px[x + 1, y] = px[x, y]
    if band:
        for x in (w // 3, 2 * w // 3):
            for y in range(1, h - 1):
                if px[x, y][3] and px[x, y][:3] != OUT[:3]: px[x, y] = TWINE
    return im
def lamb_face(s=22):
    wool = (255, 252, 244, 255); wool_d = (222, 214, 206, 255); skin = (238, 190, 170, 255)
    def head(d):
        for cx, cy in ((7, 7), (11, 5), (15, 7), (6, 11), (16, 11), (11, 9)): d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=255)
    im = Image.new('RGBA', (s, s))
    ears = blob((s, s), lambda d: (d.ellipse([0, 10, 7, 14], fill=255), d.ellipse([s - 8, 10, s - 1, 14], fill=255)), skin, (214, 160, 146, 255))
    over(im, ears, (0, 0))
    over(im, blob((s, s), head, wool, wool_d), (0, 0))
    face = blob((s, s), lambda d: d.ellipse([6, 9, 16, 20], fill=255), skin, (214, 160, 146, 255), (250, 214, 198, 255))
    over(im, face, (0, 0)); p = im.load()
    for x, y in ((9, 13), (13, 13)): p[x, y] = OUT; p[x, y + 1] = OUT
    p[11, 16] = (200, 110, 120, 255); p[10, 17] = OUT; p[12, 17] = OUT
    for x, y in ((8, 15), (14, 15)): p[x, y] = (246, 160, 170, 255)
    return im

# ---------------------------------------------------------------- memory cards (slyte card frame, green accent)
def card_set():
    M = P('mem'); A = lambda f: np.array(rgba(os.path.join(M, f + '.png')))
    acc_map = {(242, 146, 74): (126, 196, 96), (255, 200, 112): (196, 236, 160), (142, 235, 216): (255, 184, 200), (184, 56, 74): (60, 140, 70)}
    def recol(a):
        a = a.copy()
        for s, d in acc_map.items(): a[(a[..., 0] == s[0]) & (a[..., 1] == s[1]) & (a[..., 2] == s[2]) & (a[..., 3] > 0), :3] = d
        return a
    def blank(fam, i1, i2, suf=''):
        a, b = A(f'{fam}_{i1}{suf}'), A(f'{fam}_{i2}{suf}'); bl = a.copy(); diff = (a != b).any(-1); bl[diff] = FACE; return bl, diff
    sl_bl, _ = blank('slyte', 'apple', 'daisy'); sl_gl, _ = blank('slyte', 'apple', 'daisy', '_glow')
    tw_bl, _ = blank('twitchel', 'bell', 'pebble')
    glow_ring = (sl_gl != sl_bl).any(-1) & (sl_gl[..., 0] == 255) & (sl_gl[..., 1] == 210)
    base = recol(sl_bl)
    def item_from(fam, it, bl):
        a = A(f'{fam}_{it}'); m = (a != bl).any(-1); return a, m
    items = {}
    for it in ('apple', 'daisy', 'honey_cake', 'mushroom', 'leaf'):
        a, m = item_from('slyte', it, sl_bl); items[it] = (a, m)
    for it in ('bell', 'pebble'):
        a, m = item_from('twitchel', it, tw_bl); items[it] = (a, m)
    def drawn(img):
        a = np.zeros_like(base); w, h = img.size; x0, y0 = 18 - w // 2, 24 - h // 2
        a[y0:y0 + h, x0:x0 + w] = np.array(img); m = a[..., 3] > 0; return a, m
    items['clover'] = drawn(clover(4, 22)); items['carrot'] = drawn(carrot(20)); items['haybale'] = drawn(haybale(24, 18))
    items['cloverkin_token'] = drawn(lamb_face(22))
    written = []
    for it, (a, m) in items.items():
        c = base.copy(); c[m] = a[m]
        save(Image.fromarray(c, 'RGBA'), 'mem', f'cloverkin_{it}.png')
        g = c.copy(); ring = glow_ring & ~m; g[ring] = (255, 210, 122, 255); save(Image.fromarray(g, 'RGBA'), 'mem', f'cloverkin_{it}_glow.png')
        fl = Image.new('RGBA', (36, 48)); fl.paste(Image.fromarray(c, 'RGBA').resize((7, 48), Image.NEAREST), (14, 0)); save(fl, 'mem', f'cloverkin_{it}_flip.png')
        written.append(it)
    bk = Image.fromarray(recol(A('slyte_back')), 'RGBA').copy(); d = ImageDraw.Draw(bk)   # the family emblem: a lamb face in a cream medallion
    d.ellipse([5, 11, 30, 36], fill=OUT); d.ellipse([6, 12, 29, 35], fill=FACE); over(bk, lamb_face(22), (7, 13))
    save(bk, 'mem', 'cloverkin_back.png')
    fb = Image.new('RGBA', (36, 48)); fb.paste(bk.resize((19, 48), Image.NEAREST), (8, 0)); save(fb, 'mem', 'cloverkin_flip_back.png')
    return written

# ---------------------------------------------------------------- stack: hay bales from the pancake art (luminance-ranked recolour)
def ramp_recolour(src, ramp):
    a = np.array(rgba(src)); op = a[..., 3] > 0
    cols = sorted({tuple(c) for c in a[op][:, :3].tolist()}, key=lambda c: .3 * c[0] + .59 * c[1] + .11 * c[2])
    for i, c in enumerate(cols):
        if c == OUT[:3]: continue
        d = ramp[min(len(ramp) - 1, int(i * len(ramp) / max(1, len(cols))))]
        sel = op & (a[..., 0] == c[0]) & (a[..., 1] == c[1]) & (a[..., 2] == c[2]); a[sel, :3] = d
    return Image.fromarray(a, 'RGBA').copy()
def stack_set():
    ramp = [(150, 96, 40), (204, 152, 60), (232, 186, 84), (246, 212, 120), (252, 232, 160)]
    pr = [(190, 130, 50), (236, 190, 80), (252, 220, 110), (255, 240, 170), (255, 250, 210)]
    for s in ('l', 'm', 'r', '60'):
        save(ramp_recolour(P('stack', f'pancake_{s}.png'), ramp), 'stack', f'haybale_{s}.png')
        save(ramp_recolour(P('stack', f'pancake_perfect_{s}.png'), pr), 'stack', f'haybale_perfect_{s}.png')
    b = Image.new('RGBA', (86, 4)); d = ImageDraw.Draw(b)
    d.rectangle([0, 0, 85, 3], fill=OUT); d.rectangle([1, 0, 84, 2], fill=(176, 112, 64, 255)); d.line([1, 0, 84, 0], fill=(214, 150, 92, 255))
    for x in range(6, 84, 14): d.point((x, 1), fill=(120, 72, 44, 255))
    save(b, 'stack', 'haycart_base.png')

# ---------------------------------------------------------------- keepsake + notes + garden blocks
def small_set():
    k = Image.new('RGBA', (32, 16)); c = clover(4, 14); over(k, c, (1, 1)); over(k, c, (17, 1)); p = k.load()
    for x, y in ((29, 2), (28, 3), (30, 3), (29, 4), (18, 12)): p[x, y] = (255, 246, 180, 255)
    save(k, 'fw', 'songclover.png')
    src = np.array(rgba(P('fx', 'notes_twitchel.png')))
    tw = ['#FFB89A', '#FFB8C8', '#FFD27A', '#8EEBC8', '#E0806A']; ck = ['#9BE37A', '#FFD86A', '#FFB8C8', '#8CC8FF', '#5DBB63']
    hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)); out = src.copy()
    for s, d in zip(tw, ck):
        s, d = hx(s), hx(d); sel = (src[..., 0] == s[0]) & (src[..., 1] == s[1]) & (src[..., 2] == s[2]); out[sel, :3] = d
    save(Image.fromarray(out, 'RGBA'), 'fx', 'notes_cloverkin.png')
    os.makedirs(P('garden'), exist_ok=True)
    tint = {'b_root': (118, 196, 92), 'b_gem': (246, 146, 56)}
    for f in os.listdir(P('dig')):
        if not f.endswith('.png'): continue
        im = rgba(P('dig', f)); k0 = f[:-4]
        if k0 in tint:
            a = np.array(im).astype(float); op = a[..., 3] > 0; lum = (.3 * a[..., 0] + .59 * a[..., 1] + .11 * a[..., 2]) / 255
            isout = (a[..., 0] == OUT[0]) & (a[..., 1] == OUT[1]) & (a[..., 2] == OUT[2])
            t = np.array(tint[k0], float); sel = op & ~isout
            a[sel, :3] = np.clip(t[None, :] * (0.55 + 0.9 * lum[sel, None]), 0, 255); im = Image.fromarray(a.astype(np.uint8), 'RGBA')
        save(im, 'garden', f)

# ---------------------------------------------------------------- runner art (Meadow Dash farm parallax)
def run_set():
    save(rgba(P('run', 'garden_sky.png')), 'run', 'farm_sky.png')
    W = 1320; far = Image.new('RGBA', (W, 32)); d = ImageDraw.Draw(far)
    import math
    hill_b, hill_f = (150, 206, 130, 255), (120, 186, 104, 255)
    for x in range(W):   # hills start high so the strip uses its full 32 px (the old low hills left a flat ~12 px sliver)
        y1 = int(8 + 4 * math.sin(2 * math.pi * x / 330) + 2 * math.sin(2 * math.pi * x / 110)); d.line([x, y1, x, 31], fill=hill_b)
        y2 = int(17 + 3 * math.sin(2 * math.pi * x / 220 + 1)); d.line([x, y2, x, 31], fill=hill_f)
    red, roof, cream = (200, 72, 64, 255), (150, 60, 70, 255), (255, 246, 230, 255)
    for bx in (150, 590, 1030):   # red barns on the back hill
        d.rectangle([bx, 11, bx + 20, 24], fill=red)
        d.polygon([(bx - 2, 11), (bx + 10, 3), (bx + 22, 11)], fill=roof)
        d.rectangle([bx + 7, 16, bx + 13, 24], fill=cream); d.line([bx + 7, 16, bx + 13, 24], fill=red); d.line([bx + 13, 16, bx + 7, 24], fill=red)
        d.rectangle([bx + 8, 12, bx + 12, 14], fill=(255, 214, 120, 255))   # hayloft window
    for wx in (380, 820, 1250):   # windmills
        d.polygon([(wx - 4, 24), (wx + 4, 24), (wx + 2, 10), (wx - 2, 10)], fill=(214, 186, 150, 255))
        d.polygon([(wx - 3, 10), (wx, 6), (wx + 3, 10)], fill=(150, 98, 60, 255))
        for dx, dy in ((-7, -7), (7, -7), (-7, 7), (7, 7)): d.line([wx, 10, wx + dx, 10 + dy], fill=(255, 250, 240, 255), width=2)
        d.point((wx, 10), fill=(120, 80, 50, 255))
    post, rail = (150, 98, 60, 255), (176, 120, 72, 255)
    for x in range(0, W, 22): d.rectangle([x, 17, x + 2, 31], fill=post); d.point((x + 1, 17), fill=rail)
    d.line([0, 20, W, 20], fill=rail); d.line([0, 21, W, 21], fill=rail)
    d.line([0, 26, W, 26], fill=rail); d.line([0, 27, W, 27], fill=rail)
    px_ = far.load()   # the gaps above the hills are sky: fill them with the sky's horizon cream, else the musical dusk backdrop shows through pink
    for y in range(32):
        for x in range(W):
            if px_[x, y][3] == 0: px_[x, y] = (255, 248, 232, 255)
    save(far, 'run', 'farm_far.png')
    g = rgba(P('run', 'garden_gnd.png')); p = g.load(); rnd = random.Random(6)
    for _ in range(700):
        x = rnd.randrange(1, W - 2); y = rnd.randrange(4, 222)
        if not p[x, y][3]: continue
        if rnd.random() < .7:
            for dx, dy in ((0, 0), (-1, 0), (1, 0), (0, -1)): p[x + dx, y + dy] = (86, 164, 76, 255)
        else: p[x, y] = (255, 214, 226, 255) if rnd.random() < .5 else (255, 252, 240, 255)
    save(g, 'run', 'farm_gnd.png')
    save(haybale(30, 22), 'run', 'haybale.png')

# ---------------------------------------------------------------- scenes (walk places)
def no_sun(im):
    """Twi art: replace a bright sun disc in the sky with sky colour and paint a small crescent moon in its place."""
    a = np.array(im).astype(int); h, w = a.shape[:2]; top = a[:110]
    lum = .3 * top[..., 0] + .59 * top[..., 1] + .11 * top[..., 2]
    sy, sx = np.unravel_index(np.argmax(lum), lum.shape)   # the sun core is the brightest sky pixel; flood its disc + warm ring
    if lum[sy, sx] < 215: return im, False
    sun = (top[..., 0] > 225) & (top[..., 1] > 150) & (top[..., 2] < 200)
    seen = np.zeros_like(sun); st = [(sy, sx)]; seen[sy, sx] = True; best = []
    while st:
        y, x = st.pop(); best.append((y, x))
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < sun.shape[0] and 0 <= xx < w and sun[yy, xx] and not seen[yy, xx]: seen[yy, xx] = True; st.append((yy, xx))
    if len(best) < 6 or len(best) > 600: return im, False
    ys = np.array([c[0] for c in best]); xs = np.array([c[1] for c in best])
    cx, cy = int(xs.mean()), int(ys.mean()); r = int(max(np.ptp(xs), np.ptp(ys)) / 2) + 3
    for y in range(max(0, cy - r - 2), min(150, cy + r + 3)):
        xl, xr = max(0, cx - r - 3), min(w - 1, cx + r + 3); L, Rr = a[y, xl], a[y, xr]
        for x in range(xl, xr + 1):
            t = (x - xl) / max(1, xr - xl); a[y, x, :3] = (1 - t) * L[:3] + t * Rr[:3]
    out = Image.fromarray(a.astype(np.uint8), 'RGBA').copy(); d = ImageDraw.Draw(out)
    d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=(250, 244, 214, 255)); d.ellipse([cx - 1, cy - 6, cx + 7, cy + 2], fill=tuple(a[cy - 6 if cy > 6 else cy, min(w - 1, cx + 9), :3].tolist()) + (255,))
    return out, True
def tint(im, col, t):
    a = np.array(im).astype(float); a[..., :3] = a[..., :3] * (1 - t) + np.array(col, float) * t; return Image.fromarray(a.astype(np.uint8), 'RGBA').copy()
def scenes():
    done = {}
    for sid, src in (('clearing', 'barn_hayloft'), ('grove', 'apple_orchard'), ('meadow', 'windmill_pasture')):
        day = rgba(f'{SRC}/{src}_day.png'); twi, moved = no_sun(rgba(f'{SRC}/{src}_twi.png')) if sid != 'clearing' else (rgba(f'{SRC}/{src}_twi.png'), False)   # the barn interior has a lantern, not a sun
        save(day, 'scenes', f'cloverkin_{sid}_day.png'); save(twi, 'scenes', f'cloverkin_{sid}_twi.png')
        save(tint(day, (255, 196, 150), .16), 'scenes', f'cloverkin_{sid}_dawn.png'); save(tint(twi, (255, 150, 110), .10), 'scenes', f'cloverkin_{sid}_dusk.png')
        hd = rgba(f'{SRC}/{src}_hh_day.png'); ht, _ = no_sun(rgba(f'{SRC}/{src}_hh_twi.png')) if False else (rgba(f'{SRC}/{src}_hh_twi.png'), 0)
        save(hd, 'scenes', f'cloverkin_{sid}_hh_day.png'); save(ht, 'scenes', f'cloverkin_{sid}_hh_twi.png')
        done[sid] = moved
    return done

# ---------------------------------------------------------------- home prop: hay nest (basket anchors)
def haynest():
    ramp = [(150, 96, 40), (204, 152, 60), (232, 186, 84), (246, 212, 120), (252, 232, 160)]
    front = ramp_recolour(P('home', 'basket_front.png'), ramp); a = np.array(front); rnd = random.Random(9)
    op = a[..., 3] > 0; isout = (a[..., 0] == OUT[0]) & (a[..., 1] == OUT[1]) & (a[..., 2] == OUT[2])
    for y in range(a.shape[0]):   # straw streaks instead of the weave
        for x in range(a.shape[1]):
            if op[y, x] and not isout[y, x]:
                v = (x * 3 + y * 7 + rnd.randrange(3)) % 9
                a[y, x, :3] = ramp[4] if v == 0 else ramp[1] if v in (4, 5) else ramp[3] if v in (1, 2) else ramp[2]
    im = Image.fromarray(a, 'RGBA').copy(); p = im.load(); ys = np.nonzero(op.any(1))[0]; ytop = int(ys.min())
    for x in range(6, 68, 5):   # loose straws poking out of the rim
        col = np.nonzero(op[:, x])[0]
        if not len(col): continue
        y0 = int(col.min()); dx = rnd.choice((-1, 1))
        for k in range(1, 4):
            xx, yy = x + (dx * k) // 2, y0 - k
            if 0 <= xx < im.width and yy >= 0: p[xx, yy] = (240, 200, 96, 255) if k < 3 else (252, 232, 160, 255)
    save(im, 'home', 'haynest_front.png')
    back = np.array(rgba(P('home', 'basket_back.png')))
    pinks = {(242, 140, 160): (176, 128, 52), (255, 200, 208): (214, 168, 76), (255, 184, 200): (196, 148, 64)}
    bop = back[..., 3] > 0
    cols = {tuple(c) for c in back[bop][:, :3].tolist()}
    lumsort = sorted(cols, key=lambda c: .3 * c[0] + .59 * c[1] + .11 * c[2])
    inner = [(120, 80, 36), (150, 104, 44), (176, 128, 52), (204, 158, 70), (226, 186, 96), (240, 206, 120)]
    for i, c in enumerate(lumsort):
        if c == OUT[:3]: continue
        d = inner[min(len(inner) - 1, int(i * len(inner) / max(1, len(lumsort))))]
        sel = bop & (back[..., 0] == c[0]) & (back[..., 1] == c[1]) & (back[..., 2] == c[2]); back[sel, :3] = d
    save(Image.fromarray(back, 'RGBA'), 'home', 'haynest_back.png')
    for g in ('glow_in', 'glow_out'):
        rgba(P('home', f'basket_{g}.png')).save(P('home', f'haynest_{g}.png'))
    hj = json.load(open(P('home', 'homes.json')))
    # Daniel Dec 24: the basket copied from the Purrling basket (72x40) was massive and sat in the walking path.
    # Shrink it to 45x25 (62.5 %) so it reads as a cosy bed beside the meadow, and scale the basket anchors with it.
    NW, NH = 45, 25
    for n in ('back', 'front', 'glow_in', 'glow_out'):
        rgba(P('home', f'haynest_{n}.png')).resize((NW, NH), Image.NEAREST).save(P('home', f'haynest_{n}.png'), optimize=True)
    k = NW / 72
    sc1 = lambda v: int(round(v * k))
    hj['haynest'] = {kk: ([sc1(v) for v in vv] if isinstance(vv, list) else sc1(vv)) for kk, vv in hj['basket'].items()}
    json.dump(hj, open(P('home', 'homes.json'), 'w'), indent=1)

# ---------------------------------------------------------------- home scenery: farm set (196x336 plane)
SC = P('dens', 'scenery')
def night_matrix():
    X, Y = [], []
    for k in ('L1_far', 'L2_meadow', 'L3_trees', 'L4_bushes', 'L5_details'):
        d = np.array(rgba(os.path.join(SC, f'day_{k}.png'))); n = np.array(rgba(os.path.join(SC, f'night_{k}.png')))
        m = (d[..., 3] > 0) & (n[..., 3] > 0); X.append(d[m][:, :3]); Y.append(n[m][:, :3])
    X = np.concatenate(X).astype(float); Y = np.concatenate(Y).astype(float)
    Xa = np.hstack([X, np.ones((len(X), 1))]); M, *_ = np.linalg.lstsq(Xa, Y, rcond=None); return M
def to_night(im, M):
    a = np.array(im).astype(float); op = a[..., 3] > 0; rgb = a[op][:, :3]
    a[op, :3] = np.clip(np.hstack([rgb, np.ones((len(rgb), 1))]) @ M, 0, 255); return Image.fromarray(a.astype(np.uint8), 'RGBA').copy()
def barn():
    w, h = 46, 41; im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im)
    red, red_d, white, roof = (204, 70, 62, 255), (162, 52, 56, 255), (255, 246, 230, 255), (120, 64, 80, 255)
    body = blob((w, h), lambda dd: dd.polygon([(4, 16), (12, 7), (34, 7), (42, 16), (42, 39), (4, 39)], fill=255), red, red_d, (226, 100, 86, 255))
    over(im, body, (0, 0)); d = ImageDraw.Draw(im)
    d.line([(3, 16), (12, 6), (34, 6), (43, 16)], fill=roof, width=2)
    d.rectangle([17, 24, 29, 38], fill=white); d.rectangle([18, 25, 28, 38], fill=red_d)
    d.line([18, 25, 28, 38], fill=white); d.line([28, 25, 18, 38], fill=white)
    d.rectangle([20, 12, 26, 18], fill=white); d.rectangle([21, 13, 25, 17], fill=(250, 214, 120, 255))
    for x in (6, 40):
        d.line([x, 18, x, 38], fill=white)
    return im
def windmill():
    w, h = 26, 41; im = Image.new('RGBA', (w, h))
    tower = blob((w, h), lambda d: d.polygon([(9, 39), (17, 39), (15, 13), (11, 13)], fill=255), (214, 186, 150, 255), (176, 146, 116, 255), (236, 214, 184, 255))
    over(im, tower, (0, 0)); d = ImageDraw.Draw(im); c = (13, 13)
    for dx, dy in ((-10, -10), (10, -10), (-10, 10), (10, 10)):
        d.line([c, (c[0] + dx, c[1] + dy)], fill=OUT, width=3); d.line([c, (c[0] + dx, c[1] + dy)], fill=(255, 250, 240, 255), width=1)
    d.ellipse([11, 11, 15, 15], fill=(150, 98, 60, 255)); d.rectangle([12, 30, 14, 39], fill=(150, 98, 60, 255))
    return im
def fence(w):
    im = Image.new('RGBA', (w, 14)); d = ImageDraw.Draw(im); post, rail = (150, 98, 60, 255), (190, 132, 80, 255)
    d.rectangle([0, 3, w - 1, 5], fill=OUT); d.line([0, 4, w - 1, 4], fill=rail)
    d.rectangle([0, 8, w - 1, 10], fill=OUT); d.line([0, 9, w - 1, 9], fill=rail)
    for x in range(2, w - 2, 16): d.rectangle([x - 1, 0, x + 2, 13], fill=OUT); d.rectangle([x, 1, x + 1, 13], fill=post)
    return im
def tuft():
    return clover(3, 9)
def scenery():
    M = night_matrix(); rnd = random.Random(20)
    L = {k: rgba(os.path.join(SC, f'day_{k}.png')) for k in ('L0_sky', 'L1_far', 'L2_meadow', 'L3_trees', 'L4_bushes', 'L5_details')}
    N = {k: rgba(os.path.join(SC, f'night_{k}.png')) for k in ('L0_sky', 'L1_far', 'L2_meadow', 'L3_trees', 'L4_bushes', 'L5_details', 'L6_fireflies')}
    new = {}
    # L1: far hills + a windmill on the right horizon
    f1 = Image.new('RGBA', (196, 336)); over(f1, windmill(), (112, 156)); new['L1_far'] = f1
    # L3: the meadow trees with apples + a red barn on the left of the horizon
    t = L['L3_trees'].copy(); a = np.array(t); m3 = a[..., 3] > 0
    lum = .3 * a[..., 0] + .59 * a[..., 1] + .11 * a[..., 2]; g = m3 & (a[..., 1] > a[..., 0] + 20) & (lum > 90)
    ys, xs = np.nonzero(g); apples = []
    for i in rnd.sample(range(len(xs)), min(len(xs), 400)):
        x, y = int(xs[i]), int(ys[i])
        if y > 180 or any(abs(x - p) < 6 and abs(y - q) < 6 for p, q in apples): continue
        if g[y - 1:y + 2, x - 1:x + 2].all(): apples.append((x, y))
        if len(apples) >= 16: break
    p = t.load()
    for x, y in apples:
        p[x, y] = (226, 64, 64, 255); p[x + 1, y] = (196, 46, 56, 255); p[x, y + 1] = (196, 46, 56, 255); p[x + 1, y + 1] = (160, 36, 52, 255); p[x, y - 1] = (255, 150, 140, 255)
    f3 = Image.new('RGBA', (196, 336)); over(f3, barn(), (40, 156))
    # the right apple tree's lower canopy used to dip into the fence-post tops (posts start at y 186): lift its canopy 4 px so it
    # ends above the posts (kept: both apple trees now stand in front of the fence, see L4)
    a = np.array(t); lift = 4
    is_green = lambda px: px[3] > 0 and int(px[1]) > int(px[0]) + 20
    for x in range(140, 196):
        col = a[:, x].copy()
        for y in range(150, 190):
            src = y + lift
            if is_green(col[y]):
                a[y, x] = col[src] if is_green(col[src]) else (0, 0, 0, 0)
            elif col[y, 3] > 0 and y >= 176 and is_green(col[src]):
                a[y, x] = col[src]   # dark canopy outline / inner shade moves up with the leaves
    t = Image.fromarray(a, 'RGBA')
    new['L3_trees'] = (t, f3)
    # L4: hay bales + split-rail fence (the meadow bushes stay)
    f4 = Image.new('RGBA', (196, 336)); over(f4, fence(196), (0, 186))
    # hay bales rest on open meadow grass, clear of both apple-tree trunks (left trunk x 7-34, right trunk x 164-184)
    over(f4, haybale(26, 18), (37, 239)); over(f4, haybale(22, 16), (133, 227)); over(f4, haybale(18, 14), (136, 212))
    new['L4_bushes'] = f4
    # L5: clover tufts on the grass
    f5 = Image.new('RGBA', (196, 336))
    for x, y in ((22, 262), (58, 300), (120, 276), (160, 304), (98, 318), (176, 258), (8, 318), (140, 248)): over(f5, tuft(), (x, y))
    new['L5_details'] = f5
    day = {}
    day['L0_sky'] = L['L0_sky']
    day['L1_far'] = Image.alpha_composite(L['L1_far'], new['L1_far'])
    day['L2_meadow'] = L['L2_meadow']
    # both apple trees have their roots in the foreground meadow in front of the fence, so they are drawn on L4 over the fence
    # (and share the fence's parallax); L3 keeps only the barn, which stays behind the fence
    day['L3_trees'] = new['L3_trees'][1]
    day['L4_bushes'] = Image.alpha_composite(L['L4_bushes'], new['L4_bushes'])
    day['L5_details'] = Image.alpha_composite(L['L5_details'], new['L5_details'])
    night = {}
    night['L0_sky'] = N['L0_sky']
    night['L1_far'] = Image.alpha_composite(N['L1_far'], to_night(new['L1_far'], M))
    night['L2_meadow'] = N['L2_meadow']
    tn = to_night(new['L3_trees'][0], M); tn_orig = N['L3_trees']   # meadow trees keep their own night colours, apples mapped
    ta = np.array(tn_orig); apl = np.array(new['L3_trees'][0]); chg = (apl != np.array(L['L3_trees'])).any(-1); ta[chg] = np.array(tn)[chg]
    barn_n = to_night(new['L3_trees'][1], M); bn = np.array(barn_n); win = (bn[..., 3] > 0)
    night['L3_trees'] = barn_n   # apple trees move to L4, in front of the fence (as in day)
    # the barn's hayloft window glows warm at night
    bp = night['L3_trees'].load()
    for y in range(156 + 13, 156 + 18):
        for x in range(40 + 21, 40 + 26):
            if bp[x, y][3]: bp[x, y] = (255, 214, 120, 255)
    night['L4_bushes'] = Image.alpha_composite(N['L4_bushes'], to_night(new['L4_bushes'], M))
    day['L4_bushes'] = Image.alpha_composite(day['L4_bushes'], new['L3_trees'][0])   # apple trees in front of the fence
    night['L4_bushes'] = Image.alpha_composite(night['L4_bushes'], Image.fromarray(ta, 'RGBA'))
    night['L5_details'] = Image.alpha_composite(N['L5_details'], to_night(new['L5_details'], M))
    night['L6_fireflies'] = N['L6_fireflies']
    for k, im in day.items(): im.save(os.path.join(SC, f'farm_day_{k}.png'), optimize=True)
    for k, im in night.items(): im.save(os.path.join(SC, f'farm_night_{k}.png'), optimize=True)
    for when, D in (('day', day), ('night', night)):
        c = None
        for k in sorted(D):
            if k == 'L6_fireflies': continue
            c = D[k] if c is None else Image.alpha_composite(c, D[k])
        c.crop((8, 8, 188, 328)).convert('RGB').save(os.path.join(SC, f'flat_farm_{when}.png'), optimize=True)
    # tappable night stars: the meadow's visible stars that the farm overlays do not cover
    stars = json.load(open(os.path.join(SC, 'night_stars.json')))
    S0 = stars['stars'] if isinstance(stars, dict) else stars
    ov = [np.array(night[k])[..., 3] for k in ('L1_far', 'L3_trees', 'L4_bushes', 'L5_details')]
    keep = [s for s in S0 if all(not o[max(0, s[1] - 2):s[1] + 3, max(0, s[0] - 2):s[0] + 3].any() for o in ov)]
    assert len(keep) == len(S0), 'a farm overlay now covers a tappable star: give the farm set its own star list'   # pixel.js reuses NIGHT_STARS
    return len(S0), len(keep), keep

if __name__ == '__main__':
    r = {}
    r['cards'] = card_set(); stack_set(); small_set(); run_set(); r['scenes_sun_fixed'] = scenes(); haynest()
    n0, n1, keep = scenery(); r['stars'] = (n0, n1)
    print(json.dumps(r)); print('FARM_NIGHT_STARS=' + json.dumps(keep))
