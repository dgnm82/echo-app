#!/usr/bin/env python3
"""Wave 6C Glimmerlings (Crystal Cavern): game-ready cavern art (deterministic; safe to re-run). Helpers shared with
tools/make_cloverkin_art.py / tools/make_tidelings_art.py. Everything is drawn procedurally (no mockup sources).
- px/dens/scenery/cavern_{day,night}_L*.png + flat_cavern_{day,night}.png: the Crystal Cavern home. A round skylight in the cave roof
  holds the sun / moon (DEN_SKY_BODY plane 136,78); by day a sunlit shaft falls from it onto glowing crystal walls; at true night the
  walls go deep indigo and every NIGHT_STARS point is a glowing crystal glint (so the 9 tappable musical stars are crystal stars),
  an underground reflecting pool shimmers behind the walking floor, gem lanterns glow, and L6 holds floating crystal motes.
  Depth rule: every prop sits wholly on one layer on open floor; nothing covers a tappable star (asserted).
- px/home/gemnest_{back,front}{,_night}.png + gemnest_{glow_in,glow_out}.png + homes.json 'gemnest': a cozy crystal-moss nest (50x30):
  amethyst points + a soft moss hollow (back, behind the sleeper) and a mossy gem-studded lip (front, over the sleeper). Day + moonlit night.
- px/mem/glimmerlings_*.png, px/stack/geode_*.png + ledge_base.png, px/fw/songcrystal.png, px/fx/notes_glimmerlings.png, px/gems/* (Gem Rows
  blocks), px/run/cavern_{sky,far,gnd}.png + crystals / ledge / gemspring obstacles, px/catch/cavern_roof.png, walk scenes
  px/scenes/glimmerlings_{clearing,grove,meadow}_*.png, px/pc_<cavern>.png postcards, px/i_<food>.png food icons, px/aura.json roles
"""
import json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_cloverkin_art import P, SRC, OUT, FACE, rgba, save, blob, over, ramp_recolour, tint, SC
from make_tidelings_art import ink_outline
rnd = random.Random(66)
def C(h, a=255): return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), a)
def mix(a, b, t): return tuple(int(a[j] + (b[j] - a[j]) * t) for j in range(3)) + (255,)
# ---------------------------------------------------------------- palette (day, night)
PAL = {
 False: dict(wall_d=C('#6C5CA6'), wall=C('#8474BE'), wall_l=C('#9C8ED0'), wall_ll=C('#B6AAE0'), crack=C('#54468E'),
             floor=C('#B4A8D8'), floor_d=C('#9A8CC6'), floor_l=C('#CFC6EA'), moss=C('#8CDCBC'), moss_d=C('#62BC9C'), moss_l=C('#BDF2DC'),
             pool=C('#52C4D8'), pool_d=C('#2F9CC0'), pool_l=C('#9FEAF2'), pool_hi=C('#E4FFFC'), shore=C('#8E80BE')),
 True:  dict(wall_d=C('#1C1636'), wall=C('#251E46'), wall_l=C('#30285A'), wall_ll=C('#3E356E'), crack=C('#130F28'),
             floor=C('#3A3268'), floor_d=C('#2C2656'), floor_l=C('#4A4180'), moss=C('#2C6E6C'), moss_d=C('#1E5456'), moss_l=C('#3E8E86'),
             pool=C('#143E62'), pool_d=C('#0C2C4C'), pool_l=C('#2A6A8E'), pool_hi=C('#7FF0E0'), shore=C('#231C44'))}
CRY = {'cyan': (C('#7FF0E0'), C('#3FBFB4'), C('#D8FFF8')), 'pink': (C('#FFA8DC'), C('#D66CB2'), C('#FFE2F4')),
       'violet': (C('#C9AEFF'), C('#9274E0'), C('#F0E8FF')), 'gold': (C('#FFE08A'), C('#D8A84A'), C('#FFF6D0')),
       'blue': (C('#9CC8FF'), C('#5E8EE0'), C('#E2EEFF'))}
GLOW, GLOW2, WHITE = C('#7FF0E0'), C('#C9AEFF'), C('#FFFFFF')
SKY_C, SKY_R = (136, 78), (17, 15)     # the skylight (plane px) around the painted sun / moon

# ---------------------------------------------------------------- crystals
def crystal(im, x, by, h, w, kind='cyan', tilt=0, night=False, outline=True):
    """a hexagonal crystal point standing on (x, by): lit left facet, shaded right facet, bright tip; 1 px ink outline"""
    base, shade, hi = CRY[kind]
    if night: base, shade = mix(base, C('#241C44'), .08), mix(shade, C('#241C44'), .25)
    lay = Image.new('RGBA', im.size); d = ImageDraw.Draw(lay)
    hw = w / 2; tip = (x + tilt, by - h); sh = by - h + hw * 1.1
    L = [(x - hw, by), (x - hw + tilt * .9, sh), tip, (x + tilt * .1, sh + 1), (x, by)]
    R = [(x, by), (x + tilt * .1, sh + 1), tip, (x + hw + tilt * .9, sh), (x + hw, by)]
    d.polygon(R, fill=shade); d.polygon(L, fill=base)
    d.line([(x - hw + 1 + tilt * .8, sh + 1), (x - hw + 1, by - 1)], fill=hi)
    d.point((round(tip[0]), round(tip[1]) + 1), fill=hi)
    if outline: lay = ink_outline(lay, C('#3A2A5E') if not night else C('#120C24'))
    im.alpha_composite(lay); return im
def cluster(im, x, by, s=1.0, kinds=('cyan', 'violet', 'pink'), night=False, seed=0):
    r = random.Random(seed)
    spec = [(-7, .55, -2), (7, .6, 2), (-3, .85, -1), (3, 1.0, 1), (0, .7, 0)]
    for k, (dx, hs, tl) in enumerate(spec):
        crystal(im, x + dx * s, by, 20 * s * hs + r.randint(0, 3), max(4, 7 * s), kinds[k % len(kinds)], tl * s * 1.5, night)
    return im
def put(p, x, y, c, w=196, h=336):
    if 0 <= x < w and 0 <= y < h: p[x, y] = c
def glint(p, x, y, big, col=WHITE, arm=None):
    arm = arm or GLOW; put(p, x, y, col)
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): put(p, x + dx, y + dy, arm)
    if big:
        for dx, dy in ((2, 0), (-2, 0), (0, 2), (0, -2)): put(p, x + dx, y + dy, arm)
def lantern(im, x, y, night):
    """a little gem lantern: a glowing crystal in a twig-and-moss cradle on a short post"""
    d = ImageDraw.Draw(im); gc = C('#FFE08A') if not night else C('#FFF0B0')
    d.rectangle([x, y + 6, x + 1, y + 16], fill=C('#6A5090')); d.line([(x - 3, y + 6), (x + 4, y + 6)], fill=C('#6A5090'))
    crystal(im, x + 0.5, y + 6, 9, 5, 'gold', 0, night)
    if night:
        p = im.load()
        for dx, dy in ((-4, 1), (5, 1), (0, -5), (-3, -3), (4, -3)): p[x + dx, y + dy] = C('#FFE8A0')
# ---------------------------------------------------------------- home scenery: the Crystal Cavern (196x336 plane)
# plane coords; #sc px = plane - (8, 65). Walking band #sc y 236..290 -> plane ~244..298 is open cave floor.
SHORE, POOL_T, POOL_B = 204, 220, 240
GLOWS = ((24, 170), (64, 166), (104, 178), (150, 168), (190, 160), (6, 160))   # night: where the big crystals light the wall
def pool_t(x): return POOL_T + 1.5 * math.sin(x / 13)
def pool_b(x): return POOL_B + 2 * math.sin(x / 17 + 1)
def in_shaft(x, y):
    if y < SKY_C[1]: return 0.0
    t = (y - SKY_C[1]) / 170.0; c = SKY_C[0] - 12 * t * 9; hw = 11 + 34 * t
    return max(0.0, 1 - abs(x - c) / hw) if y < 262 else 0.0
def sunlit(im, k=.22):
    a = np.array(im).astype(float); op = a[..., 3] > 0; h, w = op.shape
    for y in range(h):
        for x in range(w):
            if op[y, x]:
                s = in_shaft(x, y)
                if s > 0: a[y, x, :3] = a[y, x, :3] * (1 - k * s) + np.array([255, 246, 214]) * k * s
    return Image.fromarray(a.astype(np.uint8), 'RGBA').copy()
def wall_layer(night):
    p = PAL[night]; r = random.Random(11); a = np.zeros((336, 196, 4), np.uint8)
    (scx, scy) = SKY_C
    for y in range(336):
        for x in range(196):
            # soft rock strata (slow, wavy bands) + a lighter glow round the skylight + a darker roof at the top corners
            v = .9 * math.sin(y / 11 + 1.6 * math.sin(x / 23)) + .5 * math.sin(x / 19 + y / 31) + .35 * math.sin((x - y) / 7.5)
            v += 1.5 * max(0, 1 - math.hypot(x - scx, (y - scy) * 1.2) / 70) - .9 * max(0, 1 - y / 70) * (1 - max(0, 1 - math.hypot(x - scx, y - scy) / 60))
            if night: v += 1.6 * sum(max(0, 1 - math.hypot(x - gx, (y - gy) * .8) / 34) for gx, gy in GLOWS)   # crystal light on the walls
            c = p['wall_ll'] if v > 1.55 else p['wall_l'] if v > .55 else p['wall'] if v > -.55 else p['wall_d']
            a[y, x] = c
    im = Image.fromarray(a, 'RGBA').copy(); d = ImageDraw.Draw(im)
    for k in range(0):                                                      # (no cracks: they read as scribbles at phone scale)
        x, y = r.randrange(0, 196), r.randrange(0, 200)
        for i in range(r.randint(5, 12)):
            nx, ny = x + r.choice((-1, 0, 1)), y + 1
            d.line([(x, y), (nx, ny)], fill=p['crack']); x, y = nx, ny
    # crystal veins in the walls (small, flat, so the tappable stars stay clear)
    for k in range(26):
        x, y = r.randrange(4, 192), r.randrange(8, 196); kind = r.choice(list(CRY))
        if abs(x - SKY_C[0]) < 24 and abs(y - SKY_C[1]) < 22: continue
        col = CRY[kind][0] if not night else CRY[kind][1]
        for i in range(r.randint(2, 4)): d.point((x + i, y - (i % 2)), fill=col)
    # the skylight: a round opening in the cave roof holding the meadow sky's own sun / moon
    sky = np.array(rgba(os.path.join(SC, ('night' if night else 'day') + '_L0_sky.png'))); A = np.array(im)
    (cx, cy), (rx, ry) = SKY_C, SKY_R
    for y in range(cy - ry - 3, cy + ry + 4):
        for x in range(cx - rx - 3, cx + rx + 4):
            e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + .08 * math.sin(math.atan2(y - cy, x - cx) * 5)
            if e <= 1: A[y, x] = sky[y, x]
            elif e <= 1.22: A[y, x] = p['wall_ll'] if y < cy else p['wall_l']
            elif e <= 1.45: A[y, x] = p['crack']
    im = Image.fromarray(A, 'RGBA').copy()
    for dx, h in ((-6, 4), (1, 6), (8, 4)):                       # little icicle crystals hanging from the skylight rim
        x = cx + dx; y = cy + int(ry * math.sqrt(max(0, 1 - (dx / rx) ** 2))) + 2
        lay = Image.new('RGBA', im.size); dd = ImageDraw.Draw(lay); base, shade, hi = CRY['cyan' if dx % 2 else 'violet']
        dd.polygon([(x - 2, y), (x + 2, y), (x, y + h)], fill=base); dd.line([(x - 1, y), (x, y + h - 1)], fill=hi)
        im.alpha_composite(ink_outline(lay, C('#3A2A5E') if not night else C('#120C24')))
    # every NIGHT_STARS point is a crystal glint (night: glowing; day: a small pale crystal speck)
    stars = json.load(open(os.path.join(SC, 'night_stars.json'))); S0 = stars['stars'] if isinstance(stars, dict) else stars
    px = im.load()
    for x, y, big in S0:
        if night: glint(px, x, y, big, WHITE, GLOW if (x + y) % 3 else GLOW2)
        else:
            put(px, x, y, C('#F0FFFC')); put(px, x + 1, y, CRY['cyan'][0]); put(px, x, y + 1, CRY['violet'][0])
    return im, S0
def far_layer(night):
    """L1: the back wall's great crystal pillars rising from the back shore (tops below every star)"""
    im = Image.new('RGBA', (196, 336)); r = random.Random(21)
    for x, h, w, kind, tl in ((24, 50, 13, 'violet', -3), (50, 34, 10, 'cyan', 2), (64, 56, 14, 'pink', 0), (86, 30, 9, 'violet', 2),
                              (104, 44, 12, 'cyan', -2), (122, 30, 9, 'blue', 1), (150, 52, 14, 'violet', 3), (170, 36, 11, 'cyan', -2)):
        crystal(im, x, SHORE + 2, h, w, kind, tl, night)
    return im
def floor_layer(night):
    """L2: the back shore, the underground reflecting pool and the crystal-moss cave floor under the walking band"""
    p = PAL[night]; a = np.zeros((336, 196, 4), np.uint8)
    rr = random.Random(41)
    for y in range(SHORE, 336):
        for x in range(196):
            v = .8 * math.sin(x / 13 + 2 * math.sin(y / 17)) + .6 * math.sin(y / 9 - x / 29) + (y - 240) / 160
            c = p['floor_l'] if v < -.9 else p['floor'] if v < .7 else p['floor_d']
            if rr.random() < .035: c = p['floor_l'] if c != p['floor_l'] else p['floor']
            a[y, x] = c
    # crystal-moss carpets along both sides of the floor and its front edge (kept off the middle of the walking band)
    for (mx, my, rx, ry) in ((10, 262, 22, 12), (186, 276, 22, 13), (40, 318, 30, 9), (150, 320, 34, 9), (98, 332, 40, 6)):
        for y in range(max(POOL_B + 4, my - ry - 2), min(336, my + ry + 3)):
            for x in range(max(0, mx - rx - 3), min(196, mx + rx + 4)):
                e = ((x - mx) / rx) ** 2 + ((y - my) / ry) ** 2 + .18 * math.sin(x * 1.3 + y * .7) + .12 * math.sin(x * .5 - y * 1.9)
                if e < 1: a[y, x] = p['moss_l'] if e < .25 and (x + y) % 4 == 0 else p['moss'] if e < .8 else p['moss_d']
    for x in range(196):
        a[SHORE:SHORE + 2, x] = p['shore']
        t0, b0 = int(pool_t(x)), int(pool_b(x)); a[t0 - 1, x] = p['shore']
        for y in range(t0, b0):
            dep = min(y - t0, b0 - y); c = p['pool_l'] if dep < 2 else p['pool'] if dep < 7 else p['pool_d']
            a[y, x] = c
        a[b0, x] = p['floor_l']; a[b0 + 1, x] = p['floor_d']
    im = Image.fromarray(a, 'RGBA').copy(); px = im.load(); r = random.Random(31)
    # reflections of the crystal pillars in the still pool (broken, wavy streaks)
    for x, kind in ((24, 'violet'), (50, 'cyan'), (64, 'pink'), (104, 'cyan'), (150, 'violet'), (170, 'cyan')):
        col = CRY[kind][0] if not night else CRY[kind][1]
        for y in range(int(pool_t(x)) + 2, int(pool_b(x)) - 1, 2):
            for dx in range(-3 + (y % 3), 3 - (y % 2)):
                if 0 <= x + dx < 196: px[x + dx, y] = col
    for k in range(30):
        x = r.randrange(4, 190); y = r.randrange(POOL_T + 3, POOL_B - 3)
        for i in range(r.randint(2, 4)): px[min(195, x + i), y] = p['pool_hi'] if night and k % 2 else p['pool_l']
    for k in range(40):                                                      # pebbles / crystal grit on the floor
        x = r.randrange(2, 194); y = r.randrange(POOL_B + 4, 334)
        px[x, y] = r.choice([p['floor_l'], CRY['violet'][0] if not night else CRY['violet'][1], CRY['cyan'][1]])
    return im
def edge_layer(night):
    """L3: big crystal clusters at both edges of the cavern, standing on the back shore (clear of every star and of the pool)"""
    im = Image.new('RGBA', (196, 336))
    for x, h, w, kind, tl in ((4, 66, 16, 'violet', 2), (16, 48, 12, 'cyan', 3), (-2, 40, 12, 'pink', 1), (26, 30, 9, 'violet', 3)):
        crystal(im, x, SHORE + 12, h, w, kind, tl, night)
    for x, h, w, kind, tl in ((190, 64, 16, 'cyan', -2), (178, 46, 12, 'violet', -3), (198, 40, 12, 'pink', -1), (168, 28, 9, 'cyan', -3)):
        crystal(im, x, SHORE + 12, h, w, kind, tl, night)
    return im
def props_layer(night):
    """L4: back-shore props on open floor between the pillars and the pool: crystal clusters + two gem lanterns"""
    im = Image.new('RGBA', (196, 336))
    cluster(im, 78, SHORE + 10, .55, ('cyan', 'pink', 'violet'), night, 3)
    cluster(im, 134, SHORE + 10, .5, ('violet', 'cyan', 'blue'), night, 4)
    lantern(im, 42, SHORE - 6, night); lantern(im, 150, SHORE - 6, night)
    return im
def details_layer(night):
    """L5: the front floor below the walking band: tiny crystal shards, glow mushrooms and pebbles"""
    im = Image.new('RGBA', (196, 336)); d = ImageDraw.Draw(im)
    for x, kind in ((14, 'cyan'), (62, 'pink'), (118, 'violet'), (176, 'cyan')):
        crystal(im, x, 326, 9, 5, kind, 1, night); crystal(im, x + 5, 327, 6, 4, 'violet' if kind != 'violet' else 'pink', 2, night)
    for x, y in ((38, 322), (92, 325), (150, 321)):                       # glow mushrooms
        cap = C('#FFB0E0') if not night else C('#FF8FD0'); stem = C('#F4ECFF') if not night else C('#B8A8E0')
        d.rectangle([x, y, x + 1, y + 4], fill=stem); d.chord([x - 3, y - 3, x + 4, y + 3], 180, 360, fill=cap); d.point((x - 1, y - 2), fill=WHITE)
    return ink_outline(im, C('#3A2A5E') if not night else C('#120C24')) if False else im
def motes_layer():
    im = Image.new('RGBA', (196, 336)); px = im.load(); r = random.Random(8)
    for k in range(64):
        x = r.randrange(3, 193); y = r.randrange(POOL_T + 2, POOL_B - 2) if k < 18 else r.randrange(150, 300)
        px[x, y] = GLOW if k % 3 else GLOW2
        if k % 5 == 0:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): px[x + dx, y + dy] = C('#3FBFB4') if k % 3 else C('#9274E0')
    return im
def scenery():
    out = {}
    for night in (False, True):
        L0, S0 = wall_layer(night)
        D = {'L0_sky': L0, 'L1_far': far_layer(night), 'L2_meadow': floor_layer(night), 'L3_trees': edge_layer(night),
             'L4_bushes': props_layer(night), 'L5_details': details_layer(night)}
        if not night:
            for k in ('L0_sky', 'L1_far', 'L2_meadow', 'L4_bushes'): D[k] = sunlit(D[k], .34)
        else: D['L6_fireflies'] = motes_layer()
        when = 'night' if night else 'day'
        for k, im in D.items(): im.save(os.path.join(SC, f'cavern_{when}_{k}.png'), optimize=True)
        c = None
        for k in sorted(D):
            if k == 'L6_fireflies': continue
            c = D[k] if c is None else Image.alpha_composite(c, D[k])
        c.crop((8, 8, 188, 328)).convert('RGB').save(os.path.join(SC, f'flat_cavern_{when}.png'), optimize=True)
        ov = [np.array(D[k])[..., 3] for k in ('L1_far', 'L3_trees', 'L4_bushes', 'L5_details')]
        bad = [s for s in S0 if any(o[max(0, s[1] - 2):s[1] + 3, max(0, s[0] - 2):s[0] + 3].any() for o in ov)]
        assert not bad, ('a cavern overlay covers a tappable crystal star', bad)
        l4 = np.array(D['L4_bushes'])[..., 3] > 0; l3 = np.array(D['L3_trees'])[..., 3] > 0
        wat = np.zeros((336, 196), bool)
        for x in range(196): wat[int(pool_t(x)) - 1:int(pool_b(x)) + 2, x] = True
        yy, xx = np.nonzero(l4 & (l3 | wat)); assert not len(yy), ('an L4 prop overlaps an edge cluster or the pool', list(zip(xx[:8], yy[:8])), bool((l4 & l3).any()))
        band = np.zeros((336, 196), bool); band[244:300] = True
        assert not ((np.array(D['L4_bushes'])[..., 3] > 0) & band).any() and not ((np.array(D['L5_details'])[..., 3] > 0) & band).any(), 'a prop in the walking band'
        out[when] = len(S0)
    return out

# ---------------------------------------------------------------- home prop: cozy crystal-moss nest (50x30), day + night
# A soft moss nest ringed by little amethyst and aquamarine points: crystal points + the moss cushion with its cozy hollow stand
# behind the sleeper (back layer); a thick mossy lip studded with tiny gems sits in front (front layer), so a napping Echo tucks
# INSIDE it, like the Cloverkin hay nest and the Tidelings kelp bed. Night: the cavern night grade, moonlit rim, glowing gems.
GEMNEST = {'size': [50, 30], 'mouth': [25, 12], 'lip': [40, 14], 'rim': [25, 12, 21, 4], 'baseline': 28, 'night': True}
GN_M, GN_MD, GN_ML, GN_MLL = C('#7CCFA6'), C('#4FA886'), C('#A8E8C4'), C('#D2F6E2')     # crystal moss
GN_IN, GN_IN_D = C('#C8F0D8'), C('#9ADCB8')                                             # the soft hollow
GN_ROOT, GN_ROOT_L = C('#8E76C8'), C('#B8A4E8')                                         # lilac stone ring
def cave_night(im):
    a = np.array(im).astype(float); op = a[..., 3] > 0
    a[op, :3] = np.clip(a[op, :3] * np.array([.36, .40, .62]) + np.array([14, 12, 36]), 0, 255); return Image.fromarray(a.astype(np.uint8), 'RGBA').copy()
def gemnest(write=True):
    w, h = GEMNEST['size']
    back = Image.new('RGBA', (w, h))
    for x, hh, ww, kind, tl in ((6, 12, 6, 'violet', -3), (12, 17, 7, 'cyan', -2), (19, 10, 5, 'pink', -1), (32, 11, 5, 'blue', 1), (38, 16, 7, 'violet', 2), (44, 11, 6, 'cyan', 3)):
        crystal(back, x, 17, hh, ww, kind, tl, False, outline=False)
    d = ImageDraw.Draw(back)
    d.ellipse([2, 9, w - 3, 26], fill=GN_MD); d.ellipse([3, 10, w - 4, 25], fill=GN_M)
    for x in range(5, w - 5, 3): d.point((x, 11 + (x % 2)), fill=GN_ML)                         # fluffy moss rim
    d.ellipse([7, 12, w - 8, 24], fill=GN_IN_D); d.ellipse([9, 13, w - 10, 22], fill=GN_IN)     # the cozy hollow
    for x, y in ((15, 16), (24, 15), (33, 17), (20, 19), (29, 19)): d.point((x, y), fill=GN_MLL)
    back = ink_outline(back)
    front = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(front)
    d.chord([1, -5, w - 2, h - 2], 0, 180, fill=GN_M)
    a = np.array(front); op = a[..., 3] > 0
    for y in range(h):                                                                        # tufted moss bands with a lilac stone base
        for x in range(w):
            if not op[y, x]: continue
            v = y - 14 + 1.2 * math.sin(x / 2.6 + (y // 3) * 1.3)
            a[y, x] = GN_ROOT if v > 11 else GN_ROOT_L if v > 10 else GN_MD if int(v) % 4 == 3 else GN_ML if int(v) % 4 == 0 else GN_M
    front = Image.fromarray(a, 'RGBA').copy(); d = ImageDraw.Draw(front)
    d.rounded_rectangle([1, 11, w - 2, 14], 2, fill=GN_M); d.line([(3, 12), (w - 4, 12)], fill=GN_ML)   # the rolled moss rim
    for x in range(4, w - 4, 3): d.point((x, 13), fill=GN_MD)
    for x, by, hh, ww, kind, tl in ((8, 21, 7, 4, 'cyan', -1), (16, 23, 4, 4, 'pink', 0), (25, 20, 8, 5, 'violet', 0), (34, 23, 4, 4, 'gold', 0), (42, 21, 6, 4, 'cyan', 1)):
        crystal(front, x, by, hh, ww, kind, tl, False, outline=False)                                   # little gems set in the moss lip
    for x in (5, 12, 21, 30, 38, 45):                                                                    # moss tufts spilling over the rim
        d.line([(x, 14), (x, 16 + (x % 3))], fill=GN_M); d.point((x + 1, 15), fill=GN_ML)
    front = ink_outline(front)
    if not write: return back, front
    save(back, 'home', 'gemnest_back.png'); save(front, 'home', 'gemnest_front.png')
    nb, nf = cave_night(back), cave_night(front)
    ba, fa = np.array(back), np.array(front)
    for im, src in ((nb, ba), (nf, fa)):                                                       # the crystals keep glowing at night
        p = im.load()
        for y in range(h):
            for x in range(w):
                c = tuple(src[y, x, :3])
                for kind, (b0, s0, h0) in CRY.items():
                    if c in (b0[:3], h0[:3]): p[x, y] = mix(b0, WHITE, .1) if c == b0[:3] else WHITE
                    elif c == s0[:3]: p[x, y] = b0
    p = nf.load()
    for x in range(w):                                                                         # moonlight on the top of the rim
        ys = [y for y in range(9, 14) if fa[y, x, 3] and tuple(fa[y, x, :3]) != OUT[:3]]
        if ys and tuple(p[x, ys[0]][:3]) in (tuple(cave_night(Image.new('RGBA', (1, 1), c)).getpixel((0, 0))[:3]) for c in (GN_M, GN_ML, GN_MD)):
            p[x, ys[0]] = C('#C8D8FF') if x % 5 else C('#E8F0FF')
    save(nb, 'home', 'gemnest_back_night.png'); save(nf, 'home', 'gemnest_front_night.png')
    for g in ('glow_in', 'glow_out'):
        rgba(P('home', f'basket_{g}.png')).resize((w, h), Image.NEAREST).save(P('home', f'gemnest_{g}.png'), optimize=True)
    hj = json.load(open(P('home', 'homes.json'))); hj['gemnest'] = GEMNEST
    json.dump(hj, open(P('home', 'homes.json'), 'w'), indent=1)

# ---------------------------------------------------------------- items (drawn, ~22 px)
def item_crystal(s=22, kind='cyan'):
    im = Image.new('RGBA', (s, s)); crystal(im, s / 2 - 3, s - 2, s - 6, 7, 'violet', -2); crystal(im, s / 2 + 3, s - 2, s - 3, 8, kind, 1); return im
def item_gem(s=20):
    base, shade, hi = CRY['pink']
    im = blob((s, s), lambda d: d.polygon([(3, 7), (7, 2), (s - 8, 2), (s - 4, 7), (s / 2, s - 2)], fill=255), base, shade, hi)
    d = ImageDraw.Draw(im); d.line([(3, 7), (s - 4, 7)], fill=shade); d.line([(7, 2), (s / 2, s - 3)], fill=hi); d.line([(s - 8, 2), (s / 2, s - 3)], fill=shade); return im
def item_geode(s=22):
    im = blob((s, s), lambda d: d.ellipse([1, 2, s - 2, s - 2], fill=255), C('#B8A898'), C('#8E7E70'), C('#DCD0C4'))
    d = ImageDraw.Draw(im); d.ellipse([5, 6, s - 6, s - 6], fill=C('#6A4AA8')); d.ellipse([6, 7, s - 7, s - 7], fill=CRY['violet'][0])
    p = im.load()
    for x, y in ((9, 9), (12, 8), (8, 12), (13, 13), (11, 11)): p[x, y] = CRY['violet'][2]
    p[10, 10] = WHITE; return im
def item_shroom(s=20, cap=C('#FFA8DC'), capd=C('#D66CB2')):
    im = blob((s, s), lambda d: (d.chord([1, 2, s - 2, s - 2], 180, 360, fill=255), d.rectangle([s // 2 - 3, s // 2, s // 2 + 2, s - 2], fill=255)), cap, capd, C('#FFE2F4'))
    d = ImageDraw.Draw(im); d.rectangle([s // 2 - 2, s // 2 + 1, s // 2 + 1, s - 3], fill=C('#F4ECFF'))
    for x, y in ((6, 6), (12, 5), (9, 8)): d.point((x, y), fill=WHITE)
    return im
def item_lantern(s=22):
    im = Image.new('RGBA', (s, s)); d = ImageDraw.Draw(im)
    d.arc([6, 0, s - 7, 10], 180, 360, fill=OUT); d.rectangle([5, 5, s - 6, s - 2], fill=OUT); d.rectangle([6, 6, s - 7, s - 3], fill=C('#8E76C8'))
    d.rectangle([8, 7, s - 9, s - 4], fill=C('#FFF0B0')); crystal(im, s / 2, s - 4, 9, 5, 'gold', 0, False, outline=False); return im
def item_moonstone(s=18):
    im = blob((s, s), lambda d: d.ellipse([2, 3, s - 3, s - 3], fill=255), C('#E8ECFF'), C('#B8C0E8'), WHITE)
    d = ImageDraw.Draw(im); d.arc([4, 5, s - 5, s - 5], 200, 300, fill=C('#9CC8FF')); d.point((s // 2 + 2, s // 2 + 1), fill=C('#FFD0F0')); return im
def item_dewdrop(s=18):
    im = blob((s, s), lambda d: (d.ellipse([3, 6, s - 4, s - 2], fill=255), d.polygon([(4, 10), (s // 2, 1), (s - 5, 10)], fill=255)), C('#9FEAF2'), C('#52C4D8'), C('#E4FFFC'))
    d = ImageDraw.Draw(im); d.point((6, 10), fill=WHITE); d.point((7, 9), fill=WHITE); return im
def item_spiral(s=20):
    im = blob((s, s), lambda d: d.ellipse([1, 1, s - 2, s - 2], fill=255), C('#E8C89A'), C('#C09A6A'), C('#FFF0D8'))
    d = ImageDraw.Draw(im); c = s / 2; pts = []
    for i in range(40):
        a = i * .42; r = 1 + i * .18; pts.append((c + r * math.cos(a), c + r * math.sin(a)))
    d.line(pts, fill=C('#A07A4E')); return im
def item_bell(s=20):
    base, shade, hi = CRY['blue']
    im = blob((s, s), lambda d: (d.chord([3, 2, s - 4, s + 6], 180, 360, fill=255), d.rectangle([3, 8, s - 4, s - 4], fill=255), d.rectangle([1, s - 5, s - 2, s - 3], fill=255)), base, shade, hi)
    d = ImageDraw.Draw(im); d.ellipse([s // 2 - 2, s - 4, s // 2 + 1, s - 1], fill=OUT); d.point((s // 2 - 1, s - 3), fill=CRY['gold'][0]); d.line([(6, 6), (6, s - 7)], fill=hi); return im
def axolotl_face(s=22):
    im = Image.new('RGBA', (s, s)); d = ImageDraw.Draw(im); b, bd, fr = C('#FFB8D8'), C('#E890B8'), C('#D65A9A')
    for sx in (1, -1):                                          # gill fronds
        x0 = 3 if sx > 0 else s - 4
        for k, dy in enumerate((-3, 0, 3)): d.line([(x0, 10 + dy), (x0 - 3 * sx, 8 + dy * 2)], fill=fr, width=2)
    d.ellipse([3, 4, s - 4, s - 3], fill=OUT); d.ellipse([4, 5, s - 5, s - 4], fill=b); d.arc([5, 6, s - 6, s - 5], 200, 340, fill=C('#FFDCEC'))
    for x in (7, s - 9): d.rectangle([x, 10, x + 1, 12], fill=OUT); d.point((x, 10), fill=WHITE)
    d.arc([s // 2 - 3, 12, s // 2 + 2, 16], 20, 160, fill=OUT); d.point((5, 14), fill=C('#FF8FB0')); d.point((s - 6, 14), fill=C('#FF8FB0'))
    crystal(im, s / 2, 6, 5, 4, 'cyan', 0, False, outline=False); return im
ITEMS = (('crystal', lambda: item_crystal(22)), ('gem', lambda: item_gem(20)), ('geode', lambda: item_geode(22)), ('glowshroom', lambda: item_shroom(20)),
         ('lantern', lambda: item_lantern(22)), ('moonstone', lambda: item_moonstone(18)), ('dewdrop', lambda: item_dewdrop(18)),
         ('spiral', lambda: item_spiral(20)), ('bell', lambda: item_bell(20)), ('glimmerlings_token', lambda: axolotl_face(22)))
def card_set():
    M = P('mem'); A = lambda f: np.array(rgba(os.path.join(M, f + '.png')))
    acc_map = {(242, 146, 74): (146, 116, 224), (255, 200, 112): (216, 200, 255), (142, 235, 216): (127, 240, 224), (184, 56, 74): (90, 60, 160)}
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
    for k, fn in ITEMS: items[k] = drawn(fn())
    for it, (a, m) in items.items():
        c = base.copy(); c[m] = a[m]
        save(Image.fromarray(c, 'RGBA'), 'mem', f'glimmerlings_{it}.png')
        g = c.copy(); ring = glow_ring & ~m; g[ring] = (255, 210, 122, 255); save(Image.fromarray(g, 'RGBA'), 'mem', f'glimmerlings_{it}_glow.png')
        fl = Image.new('RGBA', (36, 48)); fl.paste(Image.fromarray(c, 'RGBA').resize((7, 48), Image.NEAREST), (14, 0)); save(fl, 'mem', f'glimmerlings_{it}_flip.png')
    bk = Image.fromarray(recol(A('slyte_back')), 'RGBA').copy(); d = ImageDraw.Draw(bk)
    d.ellipse([5, 11, 30, 36], fill=OUT); d.ellipse([6, 12, 29, 35], fill=C('#EDE4FF')); over(bk, axolotl_face(22), (7, 13))
    save(bk, 'mem', 'glimmerlings_back.png')
    fb = Image.new('RGBA', (36, 48)); fb.paste(bk.resize((19, 48), Image.NEAREST), (8, 0)); save(fb, 'mem', 'glimmerlings_flip_back.png')
    return sorted(items)

# ---------------------------------------------------------------- stack: geode slices (pancake art recoloured, with a crystal core line)
def stack_set():
    ramp = [(96, 70, 160), (146, 116, 224), (186, 160, 240), (214, 200, 255), (240, 232, 255)]
    pr = [(60, 150, 150), (100, 210, 200), (127, 240, 224), (190, 252, 244), (232, 255, 252)]
    for s in ('l', 'm', 'r', '60'):
        for src, dst, rp in ((f'pancake_{s}.png', f'geode_{s}.png', ramp), (f'pancake_perfect_{s}.png', f'geode_perfect_{s}.png', pr)):
            im = ramp_recolour(P('stack', src), rp); a = np.array(im); op = a[..., 3] > 0
            isout = (a[..., 0] == OUT[0]) & (a[..., 1] == OUT[1]) & (a[..., 2] == OUT[2]); h, w = op.shape
            for x in range(w):                                                  # a sparkly crystal seam through the slice
                ys = [y for y in range(h) if op[y, x] and not isout[y, x]]
                if ys and x % 3 != 1: a[ys[len(ys) // 2], x, :3] = (255, 255, 255) if x % 5 == 0 else rp[-1]
            save(Image.fromarray(a, 'RGBA'), 'stack', dst)
    b = Image.new('RGBA', (86, 4)); d = ImageDraw.Draw(b)                     # a flat crystal ledge
    d.rectangle([0, 0, 85, 3], fill=OUT); d.rectangle([1, 0, 84, 2], fill=C('#9C8ED0')); d.line([1, 0, 84, 0], fill=C('#D8FFF8'))
    for x in range(8, 84, 13): d.line([x, 1, x + 2, 1], fill=C('#7FF0E0'))
    save(b, 'stack', 'ledge_base.png')

# ---------------------------------------------------------------- keepsake + notes + gem blocks + catch roof
def small_set():
    k = Image.new('RGBA', (32, 16)); crystal(k, 8, 15, 13, 8, 'violet', -1); crystal(k, 15, 15, 9, 6, 'cyan', 1); crystal(k, 24, 15, 12, 8, 'pink', 1)
    p = k.load()
    for x, y in ((29, 2), (28, 3), (30, 3), (29, 4), (3, 4)): p[x, y] = (255, 246, 180, 255)
    save(k, 'fw', 'songcrystal.png')
    src = np.array(rgba(P('fx', 'notes_twitchel.png')))
    tw = ['#FFB89A', '#FFB8C8', '#FFD27A', '#8EEBC8', '#E0806A']; td = ['#7FF0E0', '#C9AEFF', '#FFE08A', '#FFA8DC', '#9274E0']
    hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)); out = src.copy()
    for s, d in zip(tw, td):
        s, d = hx(s), hx(d); sel = (src[..., 0] == s[0]) & (src[..., 1] == s[1]) & (src[..., 2] == s[2]); out[sel, :3] = d
    save(Image.fromarray(out, 'RGBA'), 'fx', 'notes_glimmerlings.png')
    tints = {'b_root': (120, 200, 180), 'b_gem': (240, 232, 255), 'b_dirt': (176, 160, 216), 'b_loam': (150, 132, 200), 'b_clay': (255, 168, 220),
             'b_stone': (120, 140, 210), 'b_pebble': (200, 180, 255)}
    os.makedirs(P('gems'), exist_ok=True)
    for f in os.listdir(P('dig')):
        if not f.endswith('.png'): continue
        im = rgba(P('dig', f)); k0 = f[:-4]
        if k0 in tints:
            a = np.array(im).astype(float); op = a[..., 3] > 0; lum = (.3 * a[..., 0] + .59 * a[..., 1] + .11 * a[..., 2]) / 255
            isout = (a[..., 0] == OUT[0]) & (a[..., 1] == OUT[1]) & (a[..., 2] == OUT[2])
            t = np.array(tints[k0], float); sel = op & ~isout
            a[sel, :3] = np.clip(t[None, :] * (0.55 + 0.9 * lum[sel, None]), 0, 255); im = Image.fromarray(a.astype(np.uint8), 'RGBA')
        save(im, 'gems', f)
    s = Image.new('RGBA', (196, 40)); d = ImageDraw.Draw(s)                  # Gem Catch: the cave roof the treats drift down from
    for x in range(196):
        y = int(14 + 4 * math.sin(x / 9) + 3 * math.sin(x / 23 + 1)); d.line([x, 0, x, y], fill=C('#6C5CA6')); d.point((x, y + 1), fill=C('#3A2A5E'))
        if x % 7 == 0: d.point((x, y - 3), fill=C('#9C8ED0'))
    for x, h, kind in ((12, 9, 'cyan'), (40, 6, 'violet'), (71, 11, 'pink'), (104, 7, 'cyan'), (133, 10, 'violet'), (166, 8, 'blue'), (188, 6, 'cyan')):
        y = int(14 + 4 * math.sin(x / 9) + 3 * math.sin(x / 23 + 1)); base, shade, hi = CRY[kind]
        lay = Image.new('RGBA', s.size); dd = ImageDraw.Draw(lay); dd.polygon([(x - 3, y), (x + 3, y), (x, y + h)], fill=base); dd.line([(x - 2, y), (x, y + h - 1)], fill=hi)
        s.alpha_composite(ink_outline(lay))
    save(s, 'catch', 'cavern_roof.png')

# ---------------------------------------------------------------- runner art (Crystal-Rail Dash)
def run_set():
    W = 1320; sky = Image.new('RGBA', (360, 640)); d = ImageDraw.Draw(sky)
    stops = [(0, (74, 60, 140)), (160, (104, 88, 176)), (330, (132, 116, 200)), (448, (156, 140, 214)), (640, (120, 104, 190))]
    for y in range(640):
        i = min(max(k for k in range(len(stops)) if stops[k][0] <= y), len(stops) - 2)
        (y0, c0), (y1, c1) = stops[i], stops[i + 1]; t = (y - y0) / (y1 - y0)
        d.line([0, y, 359, y], fill=tuple(int(c0[j] + (c1[j] - c0[j]) * t) for j in range(3)) + (255,))
    r = random.Random(12)
    for k in range(120):                                                      # glittering crystal specks in the far cave dark
        x, y = r.randrange(0, 360), r.randrange(30, 420); c = r.choice([C('#D8FFF8'), C('#F0E8FF'), C('#FFE2F4'), C('#9FEAF2')])
        sky.putpixel((x, y), c)
        if k % 9 == 0:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): sky.putpixel((x + dx, y + dy), C('#7FF0E0'))
    for x in range(360):                                                      # the cave roof with hanging crystals
        y = int(22 + 6 * math.sin(x / 17) + 3 * math.sin(x / 7)); d.line([x, 0, x, y], fill=(50, 40, 96, 255)); d.point((x, y), fill=(30, 22, 60, 255))
    for x in range(10, 360, 37):
        y = int(22 + 6 * math.sin(x / 17) + 3 * math.sin(x / 7)); h = 10 + (x * 7) % 14; base, shade, hi = CRY[('cyan', 'violet', 'pink', 'blue')[x % 4]]
        lay = Image.new('RGBA', sky.size); dd = ImageDraw.Draw(lay); dd.polygon([(x - 4, y), (x + 4, y), (x, y + h)], fill=base); dd.polygon([(x, y), (x + 4, y), (x, y + h)], fill=shade)
        sky.alpha_composite(ink_outline(lay, C('#241C44')))
    save(sky, 'run', 'cavern_sky.png')
    far = Image.new('RGBA', (W, 32)); d = ImageDraw.Draw(far); sa = np.array(sky)
    for y in range(32): d.line([0, y, W, y], fill=tuple(int(v) for v in sa[416 + y, 0]))
    for x in range(W):
        y1 = int(16 + 5 * math.sin(2 * math.pi * x / 240) + 2 * math.sin(2 * math.pi * x / 60)); d.line([x, y1, x, 31], fill=(92, 78, 160, 255))
    for cx0 in range(14, W, 44):                                              # far crystal spires
        h = 8 + (cx0 * 13) % 14; base = CRY[('cyan', 'violet', 'pink', 'blue')[(cx0 // 44) % 4]][1]
        d.polygon([(cx0 - 4, 31), (cx0, 31 - h), (cx0 + 4, 31)], fill=base)
    save(far, 'run', 'cavern_far.png')
    g = Image.new('RGBA', (W, 224)); d = ImageDraw.Draw(g)
    for y in range(224):
        t = y / 223; d.line([0, y, W, y], fill=(int(150 - 60 * t), int(136 - 60 * t), int(206 - 70 * t), 255))
    p = g.load()
    for x in range(W):                                                        # the glowing crystal rail Echo slides along
        for yy in range(0, 3): p[x, yy] = (127, 240, 224, 255) if yy == 1 else (216, 255, 248, 255) if yy == 0 else (63, 191, 180, 255)
        if x % 24 < 2: p[x, 1] = (255, 255, 255, 255)
        p[x, 3] = (58, 42, 94, 255)
        for yy in range(12, 224, 11):
            yr = yy + int(2 * math.sin(x / 15 + yy))
            if yr < 224 and (x + yy) % 4: p[x, yr] = (110, 96, 176, 255)
    rr = random.Random(7)
    for _ in range(90):
        x = rr.randrange(4, W - 16); y = rr.randrange(14, 200); p[x, y] = rr.choice([(216, 255, 248, 255), (240, 232, 255, 255), (255, 168, 220, 255)])
    save(g, 'run', 'cavern_gnd.png')
    cr = Image.new('RGBA', (24, 24)); crystal(cr, 7, 23, 16, 8, 'violet', -2); crystal(cr, 16, 23, 21, 9, 'pink', 1); crystal(cr, 11, 23, 10, 6, 'cyan', 0)
    save(cr, 'run', 'crystals.png')
    lg = Image.new('RGBA', (96, 10)); d = ImageDraw.Draw(lg)                  # a floating crystal ledge (one-way platform)
    d.polygon([(0, 2), (95, 2), (88, 9), (6, 9)], fill=C('#3A2A5E')); d.polygon([(1, 3), (94, 3), (87, 8), (7, 8)], fill=C('#9274E0'))
    d.line([(1, 2), (94, 2)], fill=C('#D8FFF8')); d.line([(1, 3), (94, 3)], fill=C('#7FF0E0'))
    for x in range(6, 92, 10): d.point((x, 5), fill=C('#C9AEFF')); d.point((x + 4, 6), fill=C('#F0E8FF'))
    save(lg, 'run', 'ledge.png')
    sp = Image.new('RGBA', (30, 16)); d = ImageDraw.Draw(sp)                   # a gem spring: a bouncy geode pad
    d.ellipse([1, 6, 28, 15], fill=OUT); d.ellipse([2, 7, 27, 14], fill=C('#B8A898')); d.ellipse([5, 7, 24, 12], fill=C('#6A4AA8')); d.ellipse([7, 8, 22, 11], fill=C('#C9AEFF'))
    crystal(sp, 15, 10, 9, 6, 'cyan', 0); save(sp, 'run', 'gemspring.png')

# ---------------------------------------------------------------- walk places (180x320): crystal grotto, glowshroom tunnel, underground lake
def mushroom(im, x, by, h, cw, cap, capd, night):
    lay = Image.new('RGBA', im.size); d = ImageDraw.Draw(lay); stem = C('#F4ECFF') if not night else C('#A898D8')
    d.rectangle([x - 2, by - h, x + 2, by], fill=stem); d.line([(x - 1, by - h), (x - 1, by)], fill=WHITE if not night else C('#C8B8F0'))
    d.chord([x - cw, by - h - cw * .8, x + cw, by - h + cw * .5], 180, 360, fill=cap); d.arc([x - cw + 1, by - h - cw * .8 + 1, x + cw - 1, by - h + cw * .5], 190, 300, fill=mix(cap, WHITE, .4))
    d.line([(x - cw + 1, by - h + cw * .1), (x + cw - 1, by - h + cw * .1)], fill=capd)
    for k in range(4): d.point((x - cw // 2 + k * cw // 3, by - h - cw // 3 + (k % 2)), fill=WHITE)
    im.alpha_composite(ink_outline(lay, C('#3A2A5E') if not night else C('#120C24')))
def place(kind, night):
    L0, _ = wall_layer(night); fl = floor_layer(night); c = L0.copy()
    if kind == 'grotto':
        for lay in (far_layer(night), fl, edge_layer(night), props_layer(night), details_layer(night)): c.alpha_composite(lay)
    elif kind == 'tunnel':
        a = np.array(fl); a[SHORE:POOL_B + 2] = np.array(floor_layer(night))[POOL_B + 10:POOL_B + 10 + (POOL_B + 2 - SHORE)]; c.alpha_composite(Image.fromarray(a, 'RGBA'))
        for x, by, h, cw, col in ((22, 214, 70, 20, 'pink'), (176, 212, 62, 18, 'cyan'), (60, 208, 34, 11, 'violet'), (138, 206, 40, 12, 'pink'), (100, 204, 22, 8, 'cyan')):
            base, shade, hi = CRY[col]; mushroom(c, x, by, h, cw, base, shade, night)
        c.alpha_composite(details_layer(night))
    else:   # lake
        a = np.array(fl); p = PAL[night]
        for x in range(196):
            t0, b0 = int(212 + 2 * math.sin(x / 13)), int(262 + 3 * math.sin(x / 17 + 1))
            for y in range(t0, b0):
                dep = min(y - t0, b0 - y); a[y, x] = p['pool_l'] if dep < 2 else p['pool'] if dep < 9 else p['pool_d']
            a[b0, x] = p['floor_l']
        lk = Image.fromarray(a, 'RGBA').copy(); px = lk.load(); r = random.Random(9)
        for k in range(60):
            x = r.randrange(2, 190); y = r.randrange(216, 256)
            for i in range(r.randint(2, 5)): px[min(195, x + i), y] = p['pool_hi'] if night else p['pool_l']
        c.alpha_composite(far_layer(night)); c.alpha_composite(lk); c.alpha_composite(edge_layer(night)); c.alpha_composite(details_layer(night))
        lay = Image.new('RGBA', (196, 336)); d = ImageDraw.Draw(lay)             # a little crystal island with a glowing spire
        d.ellipse([84, 230, 124, 244], fill=p['floor_d']); d.ellipse([86, 231, 122, 241], fill=p['floor'])
        c.alpha_composite(lay); cluster(c, 104, 238, .7, ('cyan', 'violet', 'pink'), night, 7)
    if not night: c = sunlit(c, .3)
    else: c.alpha_composite(motes_layer())
    return c.crop((8, 8, 188, 328))
def scenes():
    for sid, kind in (('clearing', 'grotto'), ('grove', 'tunnel'), ('meadow', 'lake')):
        day, twi = place(kind, False), place(kind, True)
        save(day, 'scenes', f'glimmerlings_{sid}_day.png'); save(twi, 'scenes', f'glimmerlings_{sid}_twi.png')
        save(tint(day, (255, 196, 150), .14), 'scenes', f'glimmerlings_{sid}_dawn.png'); save(tint(twi, (255, 150, 170), .10), 'scenes', f'glimmerlings_{sid}_dusk.png')
        for when, im in (('hh_day', day), ('hh_twi', twi)): save(im.resize((60, 80), Image.LANCZOS).convert('RGBA'), 'scenes', f'glimmerlings_{sid}_{when}.png')
    return ['clearing', 'grove', 'meadow']
# tappable musical scene spots (px/scenes/fx/cavern_*_{day,twi}.png: 3 frames of 16x16, frame 0 = rest, 1-2 = ringing)
def fx_strips():
    def strip(draw):
        out = {}
        for when in ('day', 'twi'):
            s = Image.new('RGBA', (48, 16))
            for f in range(3):
                fr = Image.new('RGBA', (16, 16)); draw(fr, f, when == 'twi'); s.alpha_composite(fr, (16 * f, 0))
            out[when] = s
        return out
    def chime(fr, f, n):
        crystal(fr, 5, 15, 9 + (f == 1), 5, 'cyan', -1 if f != 2 else 0, n); crystal(fr, 10, 15, 12 - (f == 2), 6, 'violet', 1, n)
        if f: glint(fr.load(), 13 if f == 1 else 3, 3, 0, WHITE, GLOW) if True else None
    def lamp(fr, f, n):
        d = ImageDraw.Draw(fr); d.rectangle([7, 8, 8, 15], fill=C('#6A5090')); crystal(fr, 7.5, 9, 8, 5, 'gold', 0, n)
        if f:
            p = fr.load()
            for dx, dy in ((-4, -1), (4, -1), (0, -5), (-3, -4), (3, -4)) if f == 1 else ((-5, 0), (5, 0), (-4, -5), (4, -5), (0, -7)): put(p, 8 + dx, 7 + dy, C('#FFE8A0'), 16, 16)
    def shroom(fr, f, n):
        im = item_shroom(14, C('#FFA8DC') if f != 1 else C('#FFC8EA'), C('#D66CB2')); fr.alpha_composite(im, (1, 2 - (f == 1)))
        if f == 2: glint(fr.load(), 13, 2, 0, WHITE, GLOW2)
    def pool(fr, f, n):
        d = ImageDraw.Draw(fr); d.ellipse([1, 9, 14, 15], fill=OUT); d.ellipse([2, 10, 13, 14], fill=C('#52C4D8') if not n else C('#2A6A8E'))
        d.arc([4 - f, 10 - f // 2, 11 + f, 14 + f // 2], 0, 360, fill=C('#E4FFFC')); crystal(fr, 8, 10, 6, 4, 'pink', 0, n)
    return {'chime': strip(chime), 'lantern': strip(lamp), 'shroom': strip(shroom), 'pool': strip(pool)}
GLIM_SPOTS = {   # scene-image px (180x320); kept off the walking band middle and clear of the bed spot
    'crystal_grotto': [('grotto_chime', 'Singing Crystal Chime', 'bell', 'chime', 16, 180, ['e4', 'b4'], [1, 5]), ('grotto_lantern', 'Little Gem Lantern', 'lantern', 'lantern', 140, 190, ['g#4', 'c#5'], [3, 6]),
                       ('grotto_shroom', 'Glow-Mushroom Bell', 'mushroom', 'shroom', 24, 300, ['f#4', 'a#4'], [2, 4]), ('grotto_pool', 'Rippling Crystal Pool', 'flower', 'pool', 84, 300, ['b4', 'e5'], [5, 8])],
    'glowshroom_tunnel': [('tunnel_shroom_l', 'Giant Glow-Mushroom', 'lantern', 'shroom', 40, 190, ['e4', 'g#4'], [1, 3]), ('tunnel_lantern', 'Tunnel Gem Lantern', 'lantern', 'lantern', 120, 186, ['b4', 'c#5'], [5, 6]),
                          ('tunnel_chime', 'Crystal Wind Chime', 'bell', 'chime', 150, 298, ['f#4', 'c#5'], [2, 6]), ('tunnel_pool', 'Drip-Drop Puddle', 'flower', 'pool', 30, 296, ['a#4', 'e5'], [4, 8])],
    'underground_lake': [('lake_island', 'Crystal Island Spire', 'bell', 'chime', 96, 214, ['e4', 'b4'], [1, 5]), ('lake_lantern', 'Shore Gem Lantern', 'lantern', 'lantern', 20, 186, ['g#4', 'e5'], [3, 8]),
                         ('lake_shroom', 'Lakeside Glow-Mushroom', 'mushroom', 'shroom', 150, 298, ['f#4', 'b4'], [2, 5]), ('lake_ripple', 'Moon-Ripple Pool', 'flower', 'pool', 40, 300, ['c#5', 'e5'], [6, 8])]}
MIDI = {'c': 0, 'c#': 1, 'd': 2, 'd#': 3, 'e': 4, 'f': 5, 'f#': 6, 'g': 7, 'g#': 8, 'a': 9, 'a#': 10, 'b': 11}
def hotspots():
    st = fx_strips()
    for k, v in st.items():
        for when, im in v.items(): save(im, 'scenes', 'fx', f'cavern_{k}_{when}.png')
    lists = {}
    for scene, spots in GLIM_SPOTS.items():
        L = []
        for sid, label, kind, art, x, y, notes, deg in spots:
            midi = [12 * (int(n[-1]) + 1) + MIDI[n[:-1]] for n in notes]
            L.append({'id': sid, 'label': label, 'kind': kind, 'wp': None, 'x': x, 'y': y, 'w': 16, 'h': 16, 'phone': {'x': x, 'y': y, 'w': 16, 'h': 16},
                      'hh': {'x': round(x / 3), 'y': round(y / 4), 'w': 8, 'h': 8}, 'hh_120x160': {'x': round(x * 2 / 3), 'y': round(y / 2), 'w': 14, 'h': 14},
                      'notes': notes, 'scientific_pitches': [n.upper() for n in notes], 'midi': midi, 'hz': [round(440 * 2 ** ((m - 69) / 12), 2) for m in midi],
                      'key': 'E Lydian', 'instrument': 'celesta_glass', 'sprite': f'px/scenes/fx/cavern_{art}_day.png', 'fx_strip': f'px/scenes/fx/cavern_{art}_day.png',
                      'fx_strip_day': f'px/scenes/fx/cavern_{art}_day.png', 'fx_strip_twi': f'px/scenes/fx/cavern_{art}_twi.png', 'frame_wh': [16, 16], 'frames': 3, **({'overlay': False} if y < 264 else {}), 'degrees': deg})
        lists[scene] = L
    return lists

# ---------------------------------------------------------------- aura roles for the 10 gem palettes
AURA = {'amethyst': '#D8B8FF', 'aquamarine': '#9FF0E8', 'moonstone': '#DCE4FF', 'rose-quartz': '#FFC8E4', 'sapphire': '#A8C8FF',
        'citrine': '#FFE08A', 'emerald': '#9BE8B8', 'obsidian-glow': '#C9AEFF', 'opal': '#F0E0FF', 'peach-topaz': '#FFD0B0'}
def aura():
    p = P('aura.json'); a = json.load(open(p))
    for k, g in AURA.items():
        c = C(g); rim = ['#%02X%02X%02X' % tuple(int(c[j] + (255 - c[j]) * t) for j in range(3)) for t in (.55, .65, .75, .85, .93)]
        a['roles'][k] = {'glow': g, 'rim': rim}
    json.dump(a, open(p, 'w'), separators=(',', ':'))

# ---------------------------------------------------------------- postcard fronts (152x80): whole landmarks, nothing cropped at the top
def postcards():
    cards = {'cavern': ('dens/scenery/flat_cavern_day', 128), 'cavernnight': ('dens/scenery/flat_cavern_night', 120), 'tunnel': ('scenes/glimmerlings_grove_day', 104),
             'lake': ('scenes/glimmerlings_meadow_day', 132), 'lakenight': ('scenes/glimmerlings_meadow_twi', 132), 'grotto': ('scenes/glimmerlings_clearing_dusk', 128)}
    for n, (src, top) in cards.items():
        im = rgba(P(src + '.png')); im.crop((0, top, 180, top + 95)).resize((152, 80), Image.LANCZOS).save(P('pc_' + n + '.png'), optimize=True)
    return sorted(cards)

# ---------------------------------------------------------------- food icons (16x16): fantasy cave foods, all plant-based
def food_icons():
    I = {}
    def new(): return Image.new('RGBA', (16, 16))
    im = new(); d = ImageDraw.Draw(im)
    for x, y, c in ((5, 10, '#FFA8DC'), (10, 10, '#C9AEFF'), (7, 5, '#7FF0E0')):
        d.polygon([(x - 3, y), (x, y - 4), (x + 3, y), (x, y + 4)], fill=OUT); d.polygon([(x - 2, y), (x, y - 3), (x + 2, y), (x, y + 3)], fill=C(c)); d.point((x - 1, y - 1), fill=WHITE)
    I['crystal_candy'] = im
    I['glowshroom_caps'] = item_shroom(16)
    im = new(); d = ImageDraw.Draw(im)
    for x, y in ((5, 6), (10, 6), (7, 10), (12, 11), (4, 12)):
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=OUT); d.ellipse([x - 1, y - 1, x + 1, y + 1], fill=C('#9FEAF2')); d.point((x - 1, y - 1), fill=WHITE)
    I['dewdrop_berries'] = im
    im = blob((16, 16), lambda d: d.ellipse([1, 4, 14, 14], fill=255), C('#C8E8B0'), C('#8EC080'), C('#EAF8DC'))
    d = ImageDraw.Draw(im); d.arc([3, 6, 12, 13], 200, 340, fill=C('#6CA860')); d.point((7, 8), fill=C('#FFE08A')); I['moss_cakes'] = im
    im = new(); d = ImageDraw.Draw(im); d.ellipse([1, 8, 14, 15], fill=OUT); d.ellipse([2, 9, 13, 14], fill=C('#F4ECFF'))
    r = random.Random(4)
    for _ in range(14): d.point((r.randint(3, 12), r.randint(3, 11)), fill=r.choice([GLOW, C('#FFE08A'), C('#FFA8DC'), C('#C9AEFF')]))
    I['stardust_sprinkles'] = im
    im = blob((16, 16), lambda d: (d.rectangle([3, 7, 12, 14], fill=255), d.ellipse([3, 3, 12, 10], fill=255)), C('#E0D0FF'), C('#B8A0F0'), C('#FFFFFF'))
    d = ImageDraw.Draw(im); d.point((6, 5), fill=WHITE); d.point((9, 6), fill=GLOW); I['moonbeam_pudding'] = im
    im = blob((16, 16), lambda d: d.pieslice([0, 2, 15, 22], 200, 340, fill=255), C('#FFF0B0'), C('#E8C870'), C('#FFFBE0'))
    d = ImageDraw.Draw(im); d.arc([2, 4, 13, 20], 205, 335, fill=C('#FFE08A'))
    for x in (5, 8, 11): d.point((x, 6), fill=C('#D8A84A'))
    I['glowmelon'] = im
    im = new(); d = ImageDraw.Draw(im)
    for x, y, c in ((5, 10, '#FFB0E0'), (10, 11, '#9CC8FF'), (8, 6, '#FFE08A')):
        d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=OUT); d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=C(c)); d.point((x - 1, y - 1), fill=WHITE)
    I['gem_gumdrops'] = im
    im = new(); d = ImageDraw.Draw(im); d.rectangle([2, 4, 13, 13], fill=OUT); d.rectangle([3, 5, 12, 12], fill=C('#D8A870')); d.rectangle([3, 5, 12, 7], fill=C('#FFE08A'))
    for x in (5, 8, 11): d.point((x, 10), fill=C('#A07A4E'))
    I['honey_rock_crackers'] = im
    im = new(); d = ImageDraw.Draw(im)
    for k, c in enumerate(('#FFA8DC', '#FFE08A', '#7FF0E0', '#9CC8FF', '#C9AEFF')):
        x = 1 + k * 3; d.polygon([(x, 13), (x + 2, 3 + (k % 2) * 2), (x + 4, 13)], fill=OUT); d.polygon([(x + 1, 12), (x + 2, 5 + (k % 2) * 2), (x + 3, 12)], fill=C(c))
    I['prism_chips'] = im
    for k, im in I.items(): save(im, 'i_' + k + '.png')
    return sorted(I)

if __name__ == '__main__':
    if sys.argv[1:] == ['gemnest']: gemnest(); print('gemnest'); sys.exit(0)
    r = {}
    r['cards'] = card_set(); stack_set(); small_set(); run_set(); gemnest(); r['stars'] = scenery(); r['scenes'] = scenes(); r['spots'] = {k: len(v) for k, v in hotspots().items()}
    aura(); r['postcards'] = postcards(); r['food_icons'] = food_icons()
    print(json.dumps(r))
