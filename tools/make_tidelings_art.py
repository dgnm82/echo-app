#!/usr/bin/env python3
"""Wave 6B Tidelings (Ocean): game-ready ocean art (deterministic; safe to re-run). Helpers shared with tools/make_cloverkin_art.py.
- px/scenes/tidelings_{clearing,grove,meadow}_{day,twi,dawn,dusk,hh_day,hh_twi}.png <- ios_design new_families_scenes tidepool_cove /
  kelp_reef / lighthouse_pier (twi: a low sun becomes a moon, so night never shows a sun)
- px/dens/scenery/cove_{day,night}_L*.png + flat_cove_{day,night}.png: the Glowing Tidepool Cove home (Pixal's plan): sandstone
  cliffs at both edges, the open sea with a little lighthouse islet, a wide turquoise lagoon across the walking band, a sandy front
  beach with shells; true night = fitted day->night colour map + bioluminescent motes (L6). L0 sky + stars are the meadow's own,
  so the tappable night stars line up (asserted: no overlay covers a star).
  Depth rule: every prop sits wholly on one layer and on open sand/rock; nothing is both behind and in front of anything.
- px/home/clambed_{back,front,glow_in,glow_out}.png + homes.json 'clambed': a compact pearl-clam bed (40x24); the sleeper lies in
  the pearly bowl between the open top shell (back) and the lower shell's front lip (front)
- px/mem/tidelings_*.png, px/stack/sponge_*.png + raft_base.png, px/fw/songshell.png, px/fx/notes_tidelings.png, px/reef/* (Reef Rows
  blocks), px/run/ocean_{sky,far,gnd}.png + coral / kelp / clamvent obstacles, px/catch/surface.png, px/pc_<ocean>.png postcards
"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_cloverkin_art import P, SRC, OUT, FACE, rgba, save, blob, over, ramp_recolour, no_sun, tint, night_matrix, to_night, SC
rnd = random.Random(61)
def C(h, a=255): return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), a)
# ---------------------------------------------------------------- palette
SAND, SAND_D, SAND_L, WET = C('#F4DFAE'), C('#E2C38A'), C('#FFF1CF'), C('#D9B67E')
W_SH, W_MID, W_DEEP, W_HI, FOAM = C('#86E3D9'), C('#52C8CB'), C('#36A9BE'), C('#C9FFF5'), C('#FFFFFF')
SEA, SEA_D, SEA_L = C('#4AA8D8'), C('#2F86BE'), C('#9AD8F2')
CL, CL_D, CL_DD, CL_L, CL_OUT = C('#E4AE7C'), C('#C98C5E'), C('#A86E4C'), C('#F2CB9C'), C('#7A4E3A')
MOSS, MOSS_D = C('#7CCB95'), C('#4FA57A')
CORAL, CORAL_D, CORAL_L = C('#FF8FA3'), C('#E0607E'), C('#FFC2CC')
ANEM, ANEM_L = C('#FF9EC8'), C('#FFD3E6')
PEARL, PEARL_D, LILAC = C('#FFF8F2'), C('#E6D8EE'), C('#D9B8E8')
SHELL, SHELL_D, SHELL_L = C('#FFB7A8'), C('#E98C7E'), C('#FFE0D6')
STAR_O, STAR_OD = C('#FFA25E'), C('#E07A3E')
GLASS_G, GLASS_B = C('#8FE3C0'), C('#8EC8F2')
KELP, KELP_D, KELP_L = C('#5FBF7F'), C('#3E9A68'), C('#9BE3A6')
BIO = C('#72F6E4')

# ---------------------------------------------------------------- items (drawn, ~22 px)
def shell_fan(s=20, base=SHELL, shade=SHELL_D, hi=SHELL_L):
    im = blob((s, s), lambda d: (d.pieslice([1, 2, s - 2, 2 * s - 6], 200, 340, fill=255), d.rectangle([s // 2 - 3, s - 7, s // 2 + 2, s - 3], fill=255)), base, shade, hi)
    d = ImageDraw.Draw(im)
    for k in range(-2, 3): d.line([s // 2, s - 5, s // 2 + k * 3, 5 + abs(k)], fill=shade)
    return im
def starfish(s=20):
    pts = []
    for i in range(10):
        r = (s / 2 - 1) if i % 2 == 0 else s / 4.6; a = -math.pi / 2 + i * math.pi / 5
        pts.append((s / 2 + r * math.cos(a), s / 2 + .5 + r * math.sin(a)))
    im = blob((s, s), lambda d: d.polygon(pts, fill=255), STAR_O, STAR_OD, C('#FFC690'))
    p = im.load()
    for x, y in ((s // 2, s // 2 - 3), (s // 2 - 3, s // 2), (s // 2 + 3, s // 2), (s // 2 - 2, s // 2 + 3), (s // 2 + 2, s // 2 + 3), (s // 2, s // 2)): p[x, y] = C('#FFE2B8')
    return im
def pearl(s=18):
    im = blob((s, s), lambda d: d.ellipse([2, 2, s - 3, s - 3], fill=255), PEARL, PEARL_D, None)
    d = ImageDraw.Draw(im); d.ellipse([5, 5, 8, 8], fill=C('#FFFFFF')); d.point((s - 6, s - 6), fill=LILAC); return im
def seaglass(s=20):
    a = blob((s, s), lambda d: d.polygon([(3 * s / 20, 7 * s / 20), (9 * s / 20, 2 * s / 20), (16 * s / 20, 5 * s / 20), (14 * s / 20, 14 * s / 20), (6 * s / 20, 16 * s / 20)], fill=255), GLASS_G, C('#5FC49E'), C('#D2FFEE'))
    return a
def kelp(w=16, h=24):
    def dr(d):
        for k, x0 in enumerate((4, 9)):
            for y in range(2, h - 1):
                x = x0 + int(round(2 * math.sin(y / 3.2 + k * 2))); d.ellipse([x - 1, y - 1, x + 2, y + 1], fill=255)
    return blob((w, h), dr, KELP, KELP_D, KELP_L)
def conch(s=22):
    # drawn on a 22 px grid, then scaled to s (the front-beach conch is 12 px; the raw 22 px coordinates used to spill
    # off the 12 px canvas and leave stray outline dashes on the sand)
    im = blob((22, 22), lambda d: (d.polygon([(3, 15), (8, 4), (16, 3), (19, 9), (16, 16), (9, 19)], fill=255)), C('#F7C9A0'), C('#E3A07A'), C('#FFE6CC'))
    d = ImageDraw.Draw(im)
    for k in range(3): d.line([7 + k * 3, 6 + k, 11 + k * 2, 16 - k], fill=C('#E3A07A'))
    d.polygon([(12, 10), (16, 9), (14, 14)], fill=C('#FFB0B8'))
    return im if s == 22 else im.resize((s, s), Image.NEAREST)
def bubble_item(s=20):
    im = Image.new('RGBA', (s, s)); d = ImageDraw.Draw(im)
    d.ellipse([1, 1, s - 2, s - 2], fill=C('#BDF0FF'), outline=C('#4BA9CF')); d.ellipse([4, 4, 7, 7], fill=FOAM); d.point((s - 6, s - 7), fill=FOAM)
    d.arc([3, 3, s - 4, s - 4], 20, 110, fill=C('#8ED8F0'))
    im2 = Image.new('RGBA', (s - 6, s - 6)); d2 = ImageDraw.Draw(im2); d2.ellipse([0, 0, s - 7, s - 7], fill=C('#DDF8FF'), outline=C('#4BA9CF')); d2.point((3, 3), fill=FOAM)
    small = Image.new('RGBA', (s, s)); over(small, im.resize((s - 4, s - 4), Image.NEAREST), (0, 4)); over(small, im2.resize((8, 8), Image.NEAREST), (s - 9, 0)); return small
def sanddollar(s=20):
    im = blob((s, s), lambda d: d.ellipse([1, 1, s - 2, s - 2], fill=255), C('#F3E3C3'), C('#D9C29A'), C('#FFF6E2'))
    p = im.load(); c = s // 2
    for i in range(5):
        a = -math.pi / 2 + i * 2 * math.pi / 5
        for r in range(2, max(3, c - 4) + 1): p[int(round(c + r * math.cos(a))), int(round(c + r * math.sin(a)))] = C('#C8A878')
    return im
def seagrapes(s=20):
    im = Image.new('RGBA', (s, s)); d = ImageDraw.Draw(im); d.line([10, 1, 10, 6], fill=KELP_D, width=2)
    for x, y in ((7, 6), (12, 6), (5, 10), (10, 10), (15, 10), (7, 14), (12, 14), (10, 17)):
        d.ellipse([x - 3, y - 3, x + 2, y + 2], fill=C('#7AD9A8'), outline=C('#2E8A64')); d.point((x - 1, y - 1), fill=C('#D8FFE8'))
    return im
def otter_face(s=22):
    im = Image.new('RGBA', (s, s)); d = ImageDraw.Draw(im); br, brd, cr = C('#A8714C'), C('#8A5838'), C('#F6E2C8')
    d.ellipse([2, 7, 5, 10], fill=OUT); d.ellipse([s - 6, 7, s - 3, 10], fill=OUT)
    d.ellipse([0, 5, s - 1, s - 2], fill=OUT); d.ellipse([1, 6, s - 2, s - 3], fill=br); d.arc([2, 7, s - 3, s - 4], 200, 340, fill=C('#C08A62'))
    d.ellipse([3, 11, s - 4, s - 3], fill=cr)
    for x in (6, s - 8): d.rectangle([x, 9, x + 1, 11], fill=OUT); d.point((x, 9), fill=FOAM)
    d.ellipse([s // 2 - 2, 12, s // 2 + 1, 14], fill=C('#4A2E24'))
    d.line([s // 2 - 1, 15, s // 2 - 1, 16], fill=C('#4A2E24')); d.point((s // 2 - 2, 17), fill=C('#4A2E24')); d.point((s // 2, 17), fill=C('#4A2E24'))
    for x in (5, 7, s - 8, s - 6): d.point((x, 15), fill=brd)
    d.point((4, 13), fill=C('#FF9FB4')); d.point((s - 5, 13), fill=C('#FF9FB4')); return im
def card_set():
    M = P('mem'); A = lambda f: np.array(rgba(os.path.join(M, f + '.png')))
    acc_map = {(242, 146, 74): (78, 186, 214), (255, 200, 112): (176, 236, 240), (142, 235, 216): (255, 190, 170), (184, 56, 74): (40, 118, 170)}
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
    def drawn(img):
        a = np.zeros_like(base); w, h = img.size; x0, y0 = 18 - w // 2, 24 - h // 2
        a[y0:y0 + h, x0:x0 + w] = np.array(img); m = a[..., 3] > 0; return a, m
    a = A('twitchel_pebble'); items = {'pebble': (a, (a != tw_bl).any(-1))}
    for k, im in (('shell', shell_fan(22)), ('starfish', starfish(22)), ('pearl', pearl(18)), ('seaglass', seaglass(20)), ('kelp', kelp(16, 24)),
                  ('conch', conch(22)), ('bubble', bubble_item(20)), ('sanddollar', sanddollar(20)), ('seagrapes', seagrapes(20)), ('tidelings_token', otter_face(22))):
        items[k] = drawn(im)
    for it, (a, m) in items.items():
        c = base.copy(); c[m] = a[m]
        save(Image.fromarray(c, 'RGBA'), 'mem', f'tidelings_{it}.png')
        g = c.copy(); ring = glow_ring & ~m; g[ring] = (255, 210, 122, 255); save(Image.fromarray(g, 'RGBA'), 'mem', f'tidelings_{it}_glow.png')
        fl = Image.new('RGBA', (36, 48)); fl.paste(Image.fromarray(c, 'RGBA').resize((7, 48), Image.NEAREST), (14, 0)); save(fl, 'mem', f'tidelings_{it}_flip.png')
    bk = Image.fromarray(recol(A('slyte_back')), 'RGBA').copy(); d = ImageDraw.Draw(bk)
    d.ellipse([5, 11, 30, 36], fill=OUT); d.ellipse([6, 12, 29, 35], fill=C('#DDF8FF')); over(bk, otter_face(22), (7, 13))
    save(bk, 'mem', 'tidelings_back.png')
    fb = Image.new('RGBA', (36, 48)); fb.paste(bk.resize((19, 48), Image.NEAREST), (8, 0)); save(fb, 'mem', 'tidelings_flip_back.png')
    return sorted(items)

# ---------------------------------------------------------------- stack: sea sponges (pancake art recoloured, with sponge holes)
def holes(im, col):
    a = np.array(im); op = a[..., 3] > 0; isout = (a[..., 0] == OUT[0]) & (a[..., 1] == OUT[1]) & (a[..., 2] == OUT[2]); h, w = op.shape
    for y in range(2, h - 2):
        for x in range(1, w - 1):
            if op[y, x] and not isout[y, x] and (x * 5 + y * 3) % 7 == 0 and not isout[y - 1:y + 2, x - 1:x + 2].any(): a[y, x, :3] = col
    return Image.fromarray(a, 'RGBA').copy()
def stack_set():
    ramp = [(176, 120, 30), (226, 176, 52), (246, 210, 84), (252, 230, 128), (255, 244, 180)]
    pr = [(200, 140, 40), (246, 200, 70), (255, 226, 110), (255, 242, 170), (255, 252, 214)]
    for s in ('l', 'm', 'r', '60'):
        save(holes(ramp_recolour(P('stack', f'pancake_{s}.png'), ramp), (204, 150, 44)), 'stack', f'sponge_{s}.png')
        save(holes(ramp_recolour(P('stack', f'pancake_perfect_{s}.png'), pr), (226, 170, 60)), 'stack', f'sponge_perfect_{s}.png')
    b = Image.new('RGBA', (86, 4)); d = ImageDraw.Draw(b)   # a driftwood raft
    d.rectangle([0, 0, 85, 3], fill=OUT); d.rectangle([1, 0, 84, 2], fill=(196, 160, 120, 255)); d.line([1, 0, 84, 0], fill=(226, 200, 164, 255))
    for x in range(10, 84, 16): d.line([x, 0, x, 2], fill=(150, 116, 86, 255))
    save(b, 'stack', 'raft_base.png')

# ---------------------------------------------------------------- keepsake + notes + reef blocks + catch surface
def small_set():
    k = Image.new('RGBA', (32, 16)); s1 = shell_fan(14); over(k, s1, (1, 1)); over(k, shell_fan(14, C('#C9B8F2'), C('#9F8AD6'), C('#EEE6FF')), (17, 1)); p = k.load()
    for x, y in ((29, 2), (28, 3), (30, 3), (29, 4), (16, 12)): p[x, y] = (255, 246, 180, 255)
    save(k, 'fw', 'songshell.png')
    src = np.array(rgba(P('fx', 'notes_twitchel.png')))
    tw = ['#FFB89A', '#FFB8C8', '#FFD27A', '#8EEBC8', '#E0806A']; td = ['#72F6E4', '#8CC8FF', '#FFD27A', '#FFB8C8', '#3FB8C8']
    hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)); out = src.copy()
    for s, d in zip(tw, td):
        s, d = hx(s), hx(d); sel = (src[..., 0] == s[0]) & (src[..., 1] == s[1]) & (src[..., 2] == s[2]); out[sel, :3] = d
    save(Image.fromarray(out, 'RGBA'), 'fx', 'notes_tidelings.png')
    tints = {'b_root': (70, 190, 150), 'b_gem': (232, 214, 250), 'b_dirt': (240, 212, 150), 'b_loam': (226, 190, 128), 'b_clay': (255, 168, 150),
             'b_stone': (120, 170, 200), 'b_pebble': (255, 190, 200)}
    for f in os.listdir(P('dig')):
        if not f.endswith('.png'): continue
        im = rgba(P('dig', f)); k0 = f[:-4]
        if k0 in tints:
            a = np.array(im).astype(float); op = a[..., 3] > 0; lum = (.3 * a[..., 0] + .59 * a[..., 1] + .11 * a[..., 2]) / 255
            isout = (a[..., 0] == OUT[0]) & (a[..., 1] == OUT[1]) & (a[..., 2] == OUT[2])
            t = np.array(tints[k0], float); sel = op & ~isout
            a[sel, :3] = np.clip(t[None, :] * (0.55 + 0.9 * lum[sel, None]), 0, 255); im = Image.fromarray(a.astype(np.uint8), 'RGBA')
        save(im, 'reef', f)
    s = Image.new('RGBA', (196, 40)); d = ImageDraw.Draw(s)   # Bubble Catch: the sunny water surface the treats drift down from
    for x in range(196):
        y = int(16 + 3 * math.sin(x / 9) + 2 * math.sin(x / 23 + 1)); d.line([x, 0, x, y], fill=C('#8FE6F2')); d.point((x, y + 1), fill=FOAM)
        if (x * 7) % 13 == 0: d.point((x, y + 2), fill=C('#DDFBFF'))
    for x in range(4, 196, 17): d.line([x, 4 + (x % 5), x + 5, 4 + (x % 5)], fill=FOAM)
    save(s, 'catch', 'surface.png')

# ---------------------------------------------------------------- runner art (Current Glide)
def run_set():
    W = 1320; sky = Image.new('RGBA', (360, 640)); d = ImageDraw.Draw(sky)
    stops = [(0, (150, 232, 240)), (120, (104, 210, 226)), (330, (66, 176, 210)), (448, (50, 150, 196)), (640, (44, 132, 180))]
    for y in range(640):
        i = max(k for k in range(len(stops)) if stops[k][0] <= y) if y < 640 else len(stops) - 1; i = min(i, len(stops) - 2)
        (y0, c0), (y1, c1) = stops[i], stops[i + 1]; t = (y - y0) / (y1 - y0)
        d.line([0, y, 359, y], fill=tuple(int(c0[j] + (c1[j] - c0[j]) * t) for j in range(3)) + (255,))
    a = np.array(sky).astype(float)
    for k, x0 in enumerate((40, 150, 250, 330)):   # soft light rays
        for y in range(0, 420):
            xc = x0 + y * .35; wdt = 10 + y * .05
            for x in range(int(xc - wdt), int(xc + wdt)):
                if 0 <= x < 360: a[y, x, :3] = a[y, x, :3] * (1 - .07 * (1 - y / 420)) + np.array([235, 252, 255]) * .07 * (1 - y / 420)
    sky = Image.fromarray(a.astype(np.uint8), 'RGBA'); d = ImageDraw.Draw(sky)
    for x in range(360):   # the sunny surface ripple line
        y = int(26 + 3 * math.sin(x / 11) + 2 * math.sin(x / 29)); d.line([x, 0, x, y], fill=(186, 244, 250, 255)); d.point((x, y), fill=FOAM)
        if x % 9 < 3: d.point((x, y + 2), fill=(220, 252, 255, 255))
    save(sky, 'run', 'ocean_sky.png')
    far = Image.new('RGBA', (W, 32)); d = ImageDraw.Draw(far)
    sky_row = lambda y: np.array(sky)[416 + y, 0]
    for y in range(32): d.line([0, y, W, y], fill=tuple(int(v) for v in sky_row(y)))
    r = random.Random(4)
    for x in range(W):   # far reef silhouette
        y1 = int(14 + 5 * math.sin(2 * math.pi * x / 260) + 2 * math.sin(2 * math.pi * x / 70)); d.line([x, y1, x, 31], fill=(70, 150, 176, 255))
    for cx0 in range(20, W, 64):
        h = r.randint(8, 16); col = r.choice([(232, 130, 160, 255), (120, 200, 170, 255), (250, 170, 140, 255), (170, 150, 230, 255)])
        for k in range(3):
            xx = cx0 + k * 5 - 5; d.line([xx, 31, xx + r.randint(-2, 2), 31 - h + k * 2], fill=col, width=2)
        d.ellipse([cx0 + 18, 24, cx0 + 30, 33], fill=(96, 136, 160, 255))
    save(far, 'run', 'ocean_far.png')
    g = Image.new('RGBA', (W, 224)); d = ImageDraw.Draw(g)
    for y in range(224):
        t = y / 223; d.line([0, y, W, y], fill=(int(244 - 22 * t), int(222 - 30 * t), int(172 - 34 * t), 255))
    p = g.load()
    for x in range(W):
        y = int(2 + 1.5 * math.sin(x / 13)); 
        for yy in range(0, y): p[x, yy] = (0, 0, 0, 0)
        p[x, y] = (255, 242, 206, 255)
        for yy in range(12, 224, 9):   # sand ripples
            yr = yy + int(2 * math.sin(x / 15 + yy))
            if yr < 224 and (x + yy) % 3: p[x, yr] = (222, 196, 140, 255)
    rr = random.Random(7)
    for _ in range(70):
        x = rr.randrange(4, W - 16); y = rr.randrange(14, 200); k = rr.random()
        it = shell_fan(12) if k < .2 else starfish(11) if k < .3 else None
        if it is not None: over(g, it, (x, y))
        else:
            c = rr.choice([(255, 250, 240, 255), (214, 186, 140, 255), (250, 214, 206, 255)]); p[x, y] = c
    for x in range(0, W, 23):   # little seagrass tufts on the top edge
        for k in range(3): d.line([x + k * 2, 4, x + k * 2 + (k - 1), 0], fill=KELP)
    save(g, 'run', 'ocean_gnd.png')
    cor = blob((24, 20), lambda d: [d.line([6 + 6 * k, 19, 6 + 6 * k + (k - 1) * 3, 4 + (k % 2) * 3], fill=255, width=4) for k in range(3)] + [d.ellipse([2, 13, 21, 19], fill=255)], CORAL, CORAL_D, CORAL_L)
    save(cor, 'run', 'coral.png')
    save(kelp(18, 36), 'run', 'kelp.png')
    cv = Image.new('RGBA', (30, 14)); d = ImageDraw.Draw(cv)   # an open clam that puffs a bubble column (the spring)
    d.pieslice([1, 4, 28, 26], 180, 360, fill=OUT); d.pieslice([2, 5, 27, 25], 180, 360, fill=C('#C9A8F0')); d.ellipse([9, 7, 20, 14], fill=C('#F4E8FF'))
    d.ellipse([12, 6, 17, 11], fill=OUT); d.ellipse([13, 7, 16, 10], fill=PEARL); d.point((14, 8), fill=FOAM)
    d.rectangle([2, 11, 27, 13], fill=OUT); d.rectangle([3, 11, 26, 12], fill=C('#9F7FD0'))
    save(cv, 'run', 'clamvent.png')

# ---------------------------------------------------------------- scenes (walk places)
def scenes():
    done = {}
    for sid, src in (('clearing', 'tidepool_cove'), ('grove', 'kelp_reef'), ('meadow', 'lighthouse_pier')):
        day = rgba(f'{SRC}/{src}_day.png'); twi, moved = no_sun(rgba(f'{SRC}/{src}_twi.png'))
        save(day, 'scenes', f'tidelings_{sid}_day.png'); save(twi, 'scenes', f'tidelings_{sid}_twi.png')
        save(tint(day, (255, 196, 150), .16), 'scenes', f'tidelings_{sid}_dawn.png'); save(tint(twi, (255, 150, 110), .10), 'scenes', f'tidelings_{sid}_dusk.png')
        save(rgba(f'{SRC}/{src}_hh_day.png'), 'scenes', f'tidelings_{sid}_hh_day.png'); save(rgba(f'{SRC}/{src}_hh_twi.png'), 'scenes', f'tidelings_{sid}_hh_twi.png')
        done[sid] = moved
    return done

# ---------------------------------------------------------------- home prop: pearl-clam bed (40x24)
CLAM = {'size': [52, 32], 'mouth': [26, 19], 'lip': [42, 21], 'rim': [26, 19, 22, 5], 'baseline': 30}
def clambed():
    """an open giant clam: the upper shell stands up behind (ribbed scalloped fan + pearly bowl), the lower shell is a deep front lip
    (rows 15..31) so a sleeper sits INSIDE it, tucked behind the rim, like the Cloverkin hay nest"""
    w, h = CLAM['size']; rib = C('#A985DE'); shell = C('#CDB2F2'); shell_l = C('#EBDDFF'); inner = C('#FFE6F0'); inner_d = C('#F2C4DA')
    back = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(back)
    cx, cy, R0 = w // 2, 19, 19   # the open upper shell, standing up behind the bed
    d.pieslice([cx - R0 - 4, cy - R0, cx + R0 + 4, cy + R0], 180, 360, fill=OUT)
    for i in range(9):
        a0 = 180 + i * 20; d.pieslice([cx - R0 - 3, cy - R0 + 1, cx + R0 + 3, cy + R0 - 1], a0, a0 + 20, fill=shell if i % 2 == 0 else shell_l)
    for i in range(10):
        ang = math.radians(180 + i * 20); x = cx + (R0 + 3) * math.cos(ang); y = cy + (R0 - 1) * math.sin(ang)
        d.point((round(x), round(y) - 1), fill=OUT)
    for i in range(1, 9):
        ang = math.radians(180 + i * 20); d.line([cx, cy, round(cx + (R0 + 2) * math.cos(ang)), round(cy + (R0 - 2) * math.sin(ang))], fill=rib)
    d.ellipse([3, 13, w - 4, 26], fill=OUT); d.ellipse([4, 14, w - 5, 25], fill=inner); d.ellipse([9, 18, w - 10, 25], fill=inner_d)   # pearly bowl
    save(back, 'home', 'clambed_back.png')
    front = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(front)   # lower shell: a deep front lip from the rim (y 19) down to the base
    d.chord([2, 6, w - 3, 31], 0, 180, fill=OUT); d.chord([3, 7, w - 4, 30], 0, 180, fill=shell)
    for k in range(-3, 4): d.line([cx + k * 4, 22, cx + round(k * 5.2), 29 - abs(k) // 2], fill=rib)
    d.line([3, 19, w - 4, 19], fill=OUT); d.line([4, 20, w - 5, 20], fill=shell_l); d.line([6, 21, w - 7, 21], fill=shell_l)
    d.ellipse([w - 14, 14, w - 6, 21], fill=OUT); d.ellipse([w - 13, 15, w - 7, 20], fill=PEARL); d.point((w - 11, 16), fill=C('#FFFFFF'))   # the pearl on the lip
    save(front, 'home', 'clambed_front.png')
    for g in ('glow_in', 'glow_out'):
        rgba(P('home', f'basket_{g}.png')).resize((w, h), Image.NEAREST).save(P('home', f'clambed_{g}.png'), optimize=True)
    hj = json.load(open(P('home', 'homes.json'))); hj['clambed'] = CLAM; json.dump(hj, open(P('home', 'homes.json'), 'w'), indent=1)

# ---------------------------------------------------------------- home scenery: Glowing Tidepool Cove (196x336 plane)
# plane coords; #sc px = plane - 8. Walking band #sc y 236..290 -> plane 244..298 lies in the lagoon (plane 230..308).
LAG_TOP, LAG_BOT = 230, 310
def lag_top(x): return LAG_TOP + 3 * math.sin(x / 14) + (6 if x < 10 or x > 186 else 0) * 0
def lag_bot(x): return LAG_BOT + 3 * math.sin(x / 17 + 1)
def cliff(w, h, flip):
    """a chunky sandstone sea-stack: narrower mossy cap, flaring base, strata bands, darker inner edge, outline"""
    im = Image.new('RGBA', (w, h)); a = np.zeros((h, w, 4), np.uint8)
    xin = [int(w * .62 + 3 * math.sin(y / 11) + w * .34 * (y / h) ** 1.6 + (2 if y < 6 else 0)) for y in range(h)]
    for y in range(h):
        for x in range(min(w, xin[y])):
            band = (y + int(2 * math.sin(x / 5))) % 12
            c = CL_D if band in (0, 1) else CL_L if band == 6 else CL
            if x >= xin[y] - 3: c = CL_DD if x >= xin[y] - 2 else CL_D
            if y < 4: c = MOSS
            elif y < 6: c = MOSS_D
            elif y < 9 and (x * 3 + y) % 5 == 0: c = MOSS
            a[y, x] = c
    m = a[..., 3] > 0; e = np.zeros_like(m)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ys, xs = np.nonzero(m); yy, xx = ys + dy, xs + dx; ok = (yy >= 0) & (yy < h) & (xx >= 0) & (xx < w); e[yy[ok], xx[ok]] = True
    a[e & ~m] = CL_OUT
    for y in range(12, h - 4, 9):   # little cracks
        x = int(xin[y] * .5) + (y % 7); a[y:y + 3, x] = CL_DD
    im = Image.fromarray(a, 'RGBA').copy()
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im
def lighthouse():
    im = Image.new('RGBA', (26, 26)); d = ImageDraw.Draw(im)
    d.ellipse([0, 18, 25, 27], fill=C('#8A6A58')); d.ellipse([3, 18, 22, 24], fill=C('#A8826A'))
    d.polygon([(10, 19), (16, 19), (15, 5), (11, 5)], fill=C('#FFF6EC'))
    for y in (8, 13): d.rectangle([11, y, 15, y + 2], fill=C('#E0505A'))
    d.rectangle([10, 2, 16, 5], fill=C('#E0505A')); d.rectangle([11, 3, 15, 4], fill=C('#FFE69A')); d.polygon([(10, 2), (13, 0), (16, 2)], fill=C('#B03A48'))
    return im
def rock(w, h, col=C('#9AA6B8'), sh=C('#76829A'), hi=C('#C4CEDC')):
    return blob((w, h), lambda d: d.ellipse([1, 2, w - 2, h - 1], fill=255), col, sh, hi)
def anemone():
    im = Image.new('RGBA', (14, 12)); d = ImageDraw.Draw(im); d.ellipse([3, 7, 10, 11], fill=OUT); d.ellipse([4, 8, 9, 10], fill=C('#E86A9A'))
    for k in range(5): x = 3 + k * 2; d.line([x, 8, x + (k - 2), 2 + (k % 2)], fill=ANEM); d.point((x + (k - 2), 2 + (k % 2)), fill=ANEM_L)
    return im
def coral_cluster():
    im = Image.new('RGBA', (22, 18)); d = ImageDraw.Draw(im)
    for k, (x, hh, c) in enumerate(((5, 12, CORAL), (11, 16, C('#FFB070')), (16, 10, C('#C9A8F0')))):
        d.line([x, 17, x, 17 - hh], fill=OUT, width=4); d.line([x, 17, x, 18 - hh], fill=c, width=2)
        d.line([x, 12 - k, x + 3, 9 - k], fill=c); d.line([x, 13, x - 3, 10], fill=c)
    return im
def scenery():
    Mn = night_matrix()
    sky_d = rgba(os.path.join(SC, 'day_L0_sky.png')); sky_n = rgba(os.path.join(SC, 'night_L0_sky.png'))
    meadow_f1 = np.array(rgba(os.path.join(SC, 'day_L1_far.png')))
    L = {}
    # L1: clouds of the meadow far layer (above y 150 only) + the open sea to the horizon + a lighthouse islet
    f1 = Image.new('RGBA', (196, 336)); d = ImageDraw.Draw(f1)
    for y in range(174, 240):
        t = (y - 174) / 66; col = tuple(int(SEA_L[j] * (1 - t) * .25 + SEA[j] * (1 - t) * .75 + SEA_D[j] * t) for j in range(3)) + (255,)
        d.line([0, y, 195, y], fill=col)
    d.line([0, 174, 195, 174], fill=C('#2E7FB4'))
    for k in range(60):
        x = rnd.randrange(0, 190); y = rnd.randrange(178, 236); d.line([x, y, x + rnd.randint(2, 5), y], fill=SEA_L if y < 200 else C('#7EC4EA'))
    over(f1, lighthouse(), (118, 152))
    L['L1_far'] = f1
    # L2: sand + the lagoon across the walking band
    g = Image.new('RGBA', (196, 336)); a = np.zeros((336, 196, 4), np.uint8)
    for y in range(206, 336):
        for x in range(196):
            v = (x * 7 + y * 13) % 17
            a[y, x] = SAND_L if v == 0 else SAND_D if v in (3, 11) else SAND
    for x in range(196):
        top = int(206 + 2 * math.sin(x / 8)); a[top:top + 2, x] = FOAM; a[top + 2:top + 4, x] = WET
        t0, b0 = int(lag_top(x)), int(lag_bot(x))
        a[t0 - 2:t0, x] = WET; a[b0:b0 + 2, x] = WET
        for y in range(t0, b0):
            dep = min(y - t0, b0 - y)
            c = W_SH if dep < 5 else W_MID if dep < 22 else W_DEEP
            if (x * 3 + y * 5) % 23 == 0 or ((x + 2 * y) % 31 == 0 and dep > 4): c = W_HI
            a[y, x] = c
        a[t0, x] = FOAM; a[b0 - 1, x] = FOAM if x % 4 else W_HI
    for k in range(26):   # caustic squiggles
        x = rnd.randrange(6, 186); y = rnd.randrange(LAG_TOP + 8, LAG_BOT - 8)
        for i in range(5): a[y + (i % 2), min(195, x + i)] = W_HI
    L['L2_meadow'] = Image.fromarray(a, 'RGBA').copy()
    # L3: the two sandstone cliffs, standing on the back beach (bases end at plane y 226, above the lagoon); clear of every star
    f3 = Image.new('RGBA', (196, 336))
    over(f3, cliff(38, 84, False), (0, 140)); over(f3, cliff(34, 80, True), (162, 144))
    L['L3_trees'] = f3
    # L4: back-beach props, each wholly on open sand between the cliffs and the lagoon (no overlap with cliffs or water)
    f4 = Image.new('RGBA', (196, 336))
    over(f4, rock(18, 12), (40, 210)); over(f4, anemone(), (43, 203))
    over(f4, coral_cluster(), (68, 205))
    over(f4, rock(16, 11, C('#C9B0A0'), C('#A88E80'), C('#E8D4C6')), (140, 211)); over(f4, starfish(9), (144, 208))
    L['L4_bushes'] = f4
    # L5: the front beach (below the lagoon, out of the walking band): shells, sea glass, a sand dollar, a conch
    f5 = Image.new('RGBA', (196, 336))
    for it, xy in ((shell_fan(10), (16, 318)), (seaglass(12), (58, 320)), (sanddollar(12), (100, 318)), (conch(12), (138, 316)), (shell_fan(9, C('#C9B8F2'), C('#9F8AD6'), C('#EEE6FF')), (176, 322)), (starfish(9), (80, 326))):
        over(f5, it, xy)
    L['L5_details'] = f5
    day = {'L0_sky': sky_d, **L}
    night = {'L0_sky': sky_n}
    def cove_night(im):
        a = np.array(im).astype(float); op = a[..., 3] > 0
        a[op, :3] = np.clip(a[op, :3] * np.array([.40, .46, .70]) + np.array([12, 14, 34]), 0, 255); return Image.fromarray(a.astype(np.uint8), 'RGBA').copy()
    for k, im in L.items(): night[k] = cove_night(im)
    # the meadow's own clouds (above the horizon) keep their own day / night art, so the tappable stars stay clear
    for when, D in (('day', L), ('night', night)):
        cl = np.array(rgba(os.path.join(SC, f'{when}_L1_far.png'))); cl[150:] = 0
        D['L1_far'] = Image.alpha_composite(Image.fromarray(cl, 'RGBA').copy(), D['L1_far'])
    day = {'L0_sky': sky_d, **L}
    # night water a little deeper + glowing anemone tips; the lighthouse lamp shines
    nl = night['L1_far'].load()
    for x in range(129, 134):
        for y in range(155, 157): nl[x, y] = (255, 226, 140, 255)
    ff = Image.new('RGBA', (196, 336)); fp = ff.load(); r2 = random.Random(5)
    for k in range(70):   # bioluminescent motes: in the lagoon and along the sea
        x = r2.randrange(2, 194); y = r2.randrange(LAG_TOP + 4, LAG_BOT - 3) if k < 52 else r2.randrange(180, 236)
        fp[x, y] = BIO
        if k % 4 == 0:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): fp[x + dx, y + dy] = C('#2FC8C0')
    for x, y in ((46, 205), (48, 204), (50, 205), (52, 204)): fp[x, y] = BIO
    night['L6_fireflies'] = ff
    for k, im in day.items(): im.save(os.path.join(SC, f'cove_day_{k}.png'), optimize=True)
    for k, im in night.items(): im.save(os.path.join(SC, f'cove_night_{k}.png'), optimize=True)
    for when, D in (('day', day), ('night', night)):
        c = None
        for k in sorted(D):
            if k == 'L6_fireflies': continue
            c = D[k] if c is None else Image.alpha_composite(c, D[k])
        c.crop((8, 8, 188, 328)).convert('RGB').save(os.path.join(SC, f'flat_cove_{when}.png'), optimize=True)
    stars = json.load(open(os.path.join(SC, 'night_stars.json'))); S0 = stars['stars'] if isinstance(stars, dict) else stars
    ov = [np.array(night[k])[..., 3] for k in ('L1_far', 'L3_trees', 'L4_bushes', 'L5_details')]
    keep = [s for s in S0 if all(not o[max(0, s[1] - 2):s[1] + 3, max(0, s[0] - 2):s[0] + 3].any() for o in ov)]
    assert len(keep) == len(S0), ('a cove overlay covers a tappable star', len(keep), len(S0))
    # depth rule check: no L4 prop pixel over the lagoon or a cliff
    l4 = np.array(L['L4_bushes'])[..., 3] > 0; l3 = np.array(L['L3_trees'])[..., 3] > 0
    wat = np.zeros((336, 196), bool)
    for x in range(196): wat[int(lag_top(x)) - 2:int(lag_bot(x)) + 2, x] = True
    assert not (l4 & (l3 | wat)).any(), 'an L4 prop overlaps a cliff or the lagoon'
    assert not ((np.array(L['L3_trees'])[..., 3] > 0) & wat).any(), 'a cliff stands in the lagoon'
    return len(S0)

# ---------------------------------------------------------------- aura roles for the 10 ocean palettes
AURA = {'shallow-sky': '#8FE6F2', 'driftwood': '#F2C98A', 'moon-pebble': '#C9D6F2', 'kelp-garden': '#9BE3A6', 'tuxedo-plum': '#C9A8F0',
        'lavender-ink': '#D9B8FF', 'coral-crab': '#FFB0A0', 'peach-shell': '#FFD0B0', 'sea-glass': '#A8F0D8', 'sunset-sand': '#FFD27A'}
def aura():
    p = P('aura.json'); a = json.load(open(p))
    for k, g in AURA.items():
        c = C(g); rim = ['#%02X%02X%02X' % tuple(int(c[j] + (255 - c[j]) * t) for j in range(3)) for t in (.55, .65, .75, .85, .93)]
        a['roles'][k] = {'glow': g, 'rim': rim}
    json.dump(a, open(p, 'w'), separators=(',', ':'))

# ---------------------------------------------------------------- postcard fronts (152x80, like px/pc_*.png)
def postcards():
    cards = {'cove': ('dens/scenery/flat_cove_day', 130), 'covenight': ('dens/scenery/flat_cove_night', 120), 'reef': ('scenes/tidelings_grove_day', 150),
             'pier': ('scenes/tidelings_meadow_day', 112), 'piersunset': ('scenes/tidelings_meadow_dusk', 112), 'reefnight': ('scenes/tidelings_grove_twi', 120)}
    for n, (src, top) in cards.items():
        im = rgba(P(src + '.png')); im.crop((0, top, 180, top + 95)).resize((152, 80), Image.LANCZOS).save(P('pc_' + n + '.png'), optimize=True)
    return sorted(cards)

# ---------------------------------------------------------------- food icons (16x16, px/i_<food>.png): fantasy sea foods, all plant-based
def food_icons():
    I = {}
    def new(): return Image.new('RGBA', (16, 16))
    im = new(); d = ImageDraw.Draw(im); d.ellipse([1, 7, 14, 15], fill=OUT); d.ellipse([2, 8, 13, 14], fill=C('#FFF1E0')); d.chord([2, 8, 13, 14], 0, 180, fill=C('#F2D2B0'))
    for k in range(4): d.arc([3 + k, 3 + k % 2, 11 + k, 12], 200, 330, fill=KELP_D if k % 2 else KELP)
    I['kelp_noodles'] = im
    im = new(); d = ImageDraw.Draw(im)
    for x, y, c in ((5, 9, '#9FD8F0'), (10, 9, '#C9A8F0'), (7.5, 5, '#8FE6F2')):
        d.ellipse([x - 4, y - 4, x + 3, y + 3], fill=OUT); d.ellipse([x - 3, y - 3, x + 2, y + 2], fill=C(c)); d.point((int(x) - 2, int(y) - 2), fill=FOAM)
    I['bubble_berries'] = im
    I['sea_grapes'] = seagrapes(16)
    im = blob((16, 16), lambda d: d.rounded_rectangle([1, 4, 14, 12], 3, fill=255), C('#8FD884'), C('#5CB060'), C('#C6F0A8'))
    d = ImageDraw.Draw(im); d.line([3, 8, 12, 8], fill=C('#FFE6A8')); d.line([4, 6, 11, 6], fill=C('#5CB060')); I['sea_lettuce_wraps'] = im
    im = new(); d = ImageDraw.Draw(im); d.ellipse([1, 8, 14, 15], fill=OUT); d.ellipse([2, 9, 13, 14], fill=C('#FFF4E8'))
    r = random.Random(3)
    for _ in range(14): d.point((r.randint(3, 12), r.randint(3, 11)), fill=r.choice([BIO, C('#FFD27A'), C('#FFB8C8'), C('#8CC8FF')]))
    I['plankton_sprinkles'] = im
    im = blob((16, 16), lambda d: (d.rectangle([3, 7, 12, 14], fill=255), d.ellipse([3, 3, 12, 10], fill=255)), C('#C9F4F0'), C('#8FD8D4'), C('#FFFFFF'))
    d = ImageDraw.Draw(im); d.point((6, 5), fill=FOAM); d.point((9, 6), fill=BIO); I['seafoam_pudding'] = im
    im = blob((16, 16), lambda d: d.pieslice([0, 2, 15, 22], 200, 340, fill=255), C('#F4F8FF'), C('#C9D6F2'), C('#FFFFFF'))
    d = ImageDraw.Draw(im); d.arc([2, 4, 13, 20], 205, 335, fill=C('#9FE8C8'))
    for x in (5, 8, 11): d.point((x, 6), fill=LILAC)
    I['pearl_melon'] = im
    im = new(); d = ImageDraw.Draw(im)
    for x, y, c in ((5, 10, '#FF8FA3'), (10, 11, '#FFB070'), (8, 6, '#C9A8F0')):
        d.polygon([(x - 3, y + 2), (x - 1, y - 3), (x + 3, y - 2), (x + 3, y + 3)], fill=OUT); d.polygon([(x - 2, y + 2), (x - 1, y - 2), (x + 2, y - 1), (x + 2, y + 2)], fill=C(c)); d.point((x - 1, y - 1), fill=FOAM)
    I['coral_candy'] = im
    im = new(); d = ImageDraw.Draw(im)
    for x, y in ((5, 6), (10, 8), (6, 11)):
        d.chord([x - 4, y - 3, x + 3, y + 4], 180, 360, fill=OUT); d.chord([x - 3, y - 2, x + 2, y + 3], 180, 360, fill=C('#E0D0FF'))
        d.line([x - 2, y + 1, x - 2, y + 3], fill=C('#B8A0F0')); d.line([x + 1, y + 1, x + 1, y + 3], fill=C('#B8A0F0')); d.point((x - 1, y - 1), fill=FOAM)
    I['moon_jelly_drops'] = im
    im = new(); d = ImageDraw.Draw(im)
    for k, c in enumerate(('#FF8FA3', '#FFD27A', '#8FD884', '#8CC8FF', '#C9A8F0')):
        x = 1 + k * 3; d.polygon([(x, 13), (x + 2, 3 + (k % 2) * 2), (x + 4, 13)], fill=OUT); d.polygon([(x + 1, 12), (x + 2, 5 + (k % 2) * 2), (x + 3, 12)], fill=C(c))
    I['seaweed_chips'] = im
    for k, im in I.items(): save(im, 'i_' + k + '.png')
    return sorted(I)

if __name__ == '__main__':
    r = {}
    r['cards'] = card_set(); stack_set(); small_set(); run_set(); r['scenes_sun_fixed'] = scenes(); clambed(); r['stars'] = scenery(); aura(); r['postcards'] = postcards(); r['food_icons'] = food_icons()
    print(json.dumps(r))
