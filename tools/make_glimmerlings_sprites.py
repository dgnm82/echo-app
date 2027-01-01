#!/usr/bin/env python3
"""Wave 6C Glimmerlings (Crystal Cavern): every Echo sprite sheet for the 8 Glimmerling looks x 10 shared Glimmerling palettes.

  python3 tools/make_glimmerlings_sprites.py [look ...]   # writes px/glimmerlings_*, px/run/**/glimmerlings_*, px/origin/<look>.png
  then python3 tools/bake_tier2.py (Tier 2: 34-col home sheets, richer eyes, crystal-twinkle quirk 28..31, dance 32..33)

Source rig: tools/glimmerlings_rig.py (8 looks drawn in sentinel role colours). This tool reuses the Tidelings sprite machinery
(tools/make_tidelings_sprites.py: expression faces, fit-to-cell rendering, in-sheet motion, event / light / sleep / walk / run
sheets, the app's file contract) with three Glimmerling rules on top:
  * ZERO edge clipping with a 2 px transparent margin on all 4 edges of every 48x48 cell in every frame (the fit box is
    x 4..43, y 6..42 so the in-sheet bobs / leaps / sways and the Tier 2 quirk + dance frames never come closer than 2 px;
    overlays (hearts, ?, !, stars, sparkles) are only placed >= 2 px from every edge); asserted here per sheet and by
    tools/audit_glimmerlings_edges.py (wired into tools/check.sh),
  * the 10 shared Glimmerling palettes (cool violets, teals, crystal whites + warm gem accents),
  * Master of Disguise hides in a crystal cluster; the reveal pops with crystal sparkles.
Files (same contract as Tidelings / Cloverkin):
  px/glimmerlings_<look>_<pal>_f<0-3>.png         1344x48 home sheet (28 cols; 1632x48 = 34 cols after bake_tier2.py)
  px/glimmerlings_<look>_<pal>_f<0-3>_light.png    288x48 light form, 6 frames
  px/glimmerlings_<look>_<pal>_f<0-3>_ev.png       720x96 arrival (row 0) + release (row 1)
  px/glimmerlings_<look>_<pal>_f<0-3>_sleep.png    192x48 sleep, 4 frames
  px/glimmerlings_<look>_<pal>_f<0-3>_walk.png     624x48 home walk 0-5, quick 6-9, hop 10-12
  px/glimmerlings_<look>_<pal>_{run,sleep,walk}.png + px/run/<look>/<pal>/glimmerlings_<k>.png (48x48 game frames)
  base-look aliases (glow_axolotl = the family base): px/glimmerlings_<pal>_*, px/run/<pal>/glimmerlings_*
Kid-safe art rules kept: plum ink #24162C (never #000000), no semi-transparency, <= 16 colours per frame.
"""
import importlib.util, os, sys, math
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..'); PX = os.path.join(R, 'px')
spec = importlib.util.spec_from_file_location('tide_rig', os.path.join(HERE, 'tidelings_rig_preview_v4.py'))
G = importlib.util.module_from_spec(spec); spec.loader.exec_module(G)   # the shared Spr + helpers (patched below)
spec = importlib.util.spec_from_file_location('glim_rig', os.path.join(HERE, 'glimmerlings_rig.py'))
GR = importlib.util.module_from_spec(spec); spec.loader.exec_module(GR)
N = 48; INK = '#24162C'
EYE_INK = '#25172D'      # sentinel: eye pupils (plum in every sheet, kept plum in the light form)
EYE_SH = '#FFFFFE'       # sentinel: eye shine / white eye balls / whiskers -> the palette's eye-shine tint
G.EYE_W = EYE_SH
G.Spr.note = lambda s, x, y: None          # the preview's floating note is a scene / UI decoration, never in a frame
BLUSH = '#FF9FB4'; HEART = '#FF7FA6'; HEART_L = '#FFC2D4'; SPARK = '#FFF6C8'; GOLD = '#FFD86A'

# ---------------------------------------------------------------- expression faces (patched into the preview rig)
X = {'eyes': 'open', 'mouth': 'smile', 'blush': 1}
def _eye(s, x, y, big=True):
    m = X['eyes']; s.eyes.append((x, y))
    if m == 'open':
        s.rect(x, y, x+1, y+2 if big else y+1, EYE_INK); s.px(x, y, EYE_SH)
    elif m == 'look':      # glance forward/up (curious)
        s.rect(x, y, x+1, y+2, EYE_INK); s.px(x+1, y, EYE_SH)
    elif m == 'down':      # shy: eyes lowered
        s.rect(x, y+1, x+1, y+2, EYE_INK); s.px(x, y+1, EYE_SH)
    elif m == 'wide':      # surprised
        s.rect(x-1, y-1, x+1, y+2, EYE_INK); s.px(x-1, y-1, EYE_SH); s.px(x, y-1, EYE_SH)
    elif m == 'closed':    # soft closed curve
        s.px(x-1, y+1, EYE_INK); s.px(x, y+2, EYE_INK); s.px(x+1, y+2, EYE_INK); s.px(x+2, y+1, EYE_INK)
    elif m == 'happy':     # ^ ^
        s.px(x-1, y+2, EYE_INK); s.px(x, y+1, EYE_INK); s.px(x+1, y+1, EYE_INK); s.px(x+2, y+2, EYE_INK)
    elif m == 'sleepy':    # half shut
        s.rect(x-1, y+1, x+2, y+1, EYE_INK); s.rect(x, y+2, x+1, y+2, EYE_INK)
    elif m == 'sad':       # soft "aww": open eye with a little sloped brow
        s.rect(x, y+1, x+1, y+2, EYE_INK); s.px(x, y+1, EYE_SH); s.px(x-1, y-1, EYE_INK); s.px(x, y-2, EYE_INK)
def _smile(s, x, y):
    m = X['mouth']
    if m == 'smile':
        s.px(x, y, INK); s.px(x+1, y+1, INK); s.px(x+2, y, INK)
    elif m == 'open':      # happy open mouth
        s.rect(x, y, x+2, y+1, INK); s.px(x+1, y+1, HEART)
    elif m == 'o':         # little "o" (surprised / eating)
        s.rect(x, y, x+2, y+2, INK); s.px(x+1, y+1, HEART)
    elif m == 'chew':
        s.rect(x, y+1, x+2, y+1, INK)
    elif m == 'frown':     # soft, never distressed
        s.px(x, y+1, INK); s.px(x+1, y, INK); s.px(x+2, y+1, INK)
def _blush(s, x, y):
    s.rect(x, y, x+1, y, BLUSH)
    if X['blush'] > 1: s.rect(x-1, y+1, x+2, y+1, BLUSH)
def _hc_eye(s, x, y):
    m = X['eyes']; s.eyes.append((x+2, y+2))
    G.ell_o(s, x, y, x+5, y+5, EYE_SH)
    if m in ('open', 'look', 'down', 'sad'):
        dx = 1 if m == 'look' else 0; dy = 1 if m == 'down' else 0
        s.rect(x+2+dx, y+2+dy, x+3+dx, y+4, EYE_INK); s.px(x+2+dx, y+2+dy, EYE_SH)
    elif m == 'wide':
        s.rect(x+1, y+1, x+3, y+4, EYE_INK); s.px(x+1, y+1, EYE_SH)
    elif m in ('closed', 'sleepy'):
        s.rect(x+1, y+3, x+4, y+3, EYE_INK)
    elif m == 'happy':
        s.px(x+1, y+3, EYE_INK); s.px(x+2, y+2, EYE_INK); s.px(x+3, y+2, EYE_INK); s.px(x+4, y+3, EYE_INK)
_init = G.Spr.__init__
def _spr_init(s):
    _init(s); s.eyes = []
G.Spr.__init__ = _spr_init; G.Spr.eye = _eye; G.Spr.smile = _smile; G.Spr.blush = _blush; G.hc_eye = _hc_eye

# ---------------------------------------------------------------- fit-to-cell rendering (nothing clipped, 2 px margin)
# The v4 preview rig draws some looks wider / taller than 48 px (the sea otter's tail starts at x=-2 and its face ends at x=47,
# the seal's flippers at x=-1..48, ...), and a 48x48 canvas silently cut them off. Every frame is now drawn on a roomy canvas
# through one per-look transform (uniform scale <= 1 + centring) measured over ALL of the look's poses, so the whole Echo
# (tail, fins, flippers, shell + outline) lands inside the cell with >= 2 px on the left / right / top before the in-sheet
# bobs (x +-1, y -3..+2) and never touches an edge after them. Shapes are re-rasterised at the new size (crisp pixel art,
# not a resampled bitmap); eyes / smile / blush keep their exact pixel shapes, and ink rims stay exactly 1 px.
PAD = 24; NB = N + 2 * PAD
FIT_W, FIT_TOP, FIT_BOT = (4, 43), 6, 42          # unshifted content box (inclusive): bobs -3..+2 / sways +-1 keep >= 2 px from every edge
MARGIN = 2                                         # Glimmerlings: >= 2 px transparent on all 4 edges of every cell
class _Draw:
    """ImageDraw proxy that maps rig coordinates through the Spr's transform"""
    def __init__(s, spr, d): s.s = spr; s.d = d
    def box(s, xy):
        x0, y0, x1, y1 = xy; return s.s.tbox(x0, y0, x1, y1)
    def pts(s, xy): return [s.s.T(x, y) for x, y in xy]
    def ellipse(s, xy, **k): s.d.ellipse(s.box(xy), **k)
    def rectangle(s, xy, **k): s.d.rectangle(s.box(xy), **k)
    def arc(s, xy, *a, **k): s.d.arc(s.box(xy), *a, **k)
    def polygon(s, xy, **k): s.d.polygon(s.pts(xy), **k)
    def line(s, xy, **k): s.d.line(s.pts(xy), **k)
XF = {'f': 1.0, 'ox': 0.0, 'oy': 0.0}             # active transform: cell = (ox + x*f, oy + y*f)
def _fit_init(s):
    s.im = Image.new('RGBA', (NB, NB), (0, 0, 0, 0)); s.raw = ImageDraw.Draw(s.im); s.d = _Draw(s, s.raw); s.eyes = []; s.lk = None
def _T(s, x, y):
    if s.lk:   # locked feature (eye / smile / blush): translate only, so its pixel shape is exact
        ax, ay, X0, Y0 = s.lk; return (X0 + round(x - ax), Y0 + round(y - ay))
    return (PAD + round(XF['ox'] + x * XF['f']), PAD + round(XF['oy'] + y * XF['f']))
def _tbox(s, x0, y0, x1, y1):
    """scale a box about its centre; sizes depend only on the size (no 1 px flicker as a part moves); tiny parts keep their size"""
    if s.lk: (X0, Y0), (X1, Y1) = s.T(x0, y0), s.T(x1, y1); return [X0, Y0, X1, Y1]
    f = XF['f']; w, h = x1 - x0, y1 - y0
    W = w if abs(w) <= 2 else round(w * f); H = h if abs(h) <= 2 else round(h * f)
    cx, cy = PAD + XF['ox'] + (x0 + x1) / 2 * f, PAD + XF['oy'] + (y0 + y1) / 2 * f
    X0, Y0 = round(cx - W / 2), round(cy - H / 2); return [X0, Y0, X0 + W, Y0 + H]
def _px(s, x, y, c):
    X, Y = s.T(x, y)
    if 0 <= X < NB and 0 <= Y < NB: s.im.putpixel((X, Y), G.hx(c))
def _outline(s):
    """1px plum ink around every opaque non-ink region (4-neighbour), as the rig's outline"""
    a = np.array(s.im); op = a[..., 3] > 0; ink = op & (a[..., 0] == 0x24) & (a[..., 1] == 0x16) & (a[..., 2] == 0x2C)
    src = op & ~ink; p = np.pad(src, 1); nb = np.zeros_like(src)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)): nb |= p[1+dy:1+dy+NB, 1+dx:1+dx+NB]
    a[nb & ~op] = G.hx(INK); s.im = Image.fromarray(a, 'RGBA'); s.raw = ImageDraw.Draw(s.im); s.d.d = s.raw
def _lock(fn):
    def w(s, x, y, *a, **k):
        if s.lk: return fn(s, x, y, *a, **k)
        X0, Y0 = s.T(x, y); s.lk = (x, y, X0, Y0)
        try: return fn(s, x, y, *a, **k)
        finally: s.lk = None
    return w
def _ell_o(s, x0, y0, x1, y1, c):
    """filled ellipse + its own plum rim: the rim is exactly 1 px around the transformed fill"""
    X0, Y0, X1, Y1 = s.tbox(x0, y0, x1, y1)
    s.raw.ellipse([X0 - 1, Y0 - 1, X1 + 1, Y1 + 1], fill=G.hx(INK)); s.raw.ellipse([X0, Y0, X1, Y1], fill=G.hx(c))
def _chain(s, pts, radii, c, dy=0, ink=False, dx=0):
    boxes = [s.tbox(round(x-r+dx), round(y-r+dy), round(x+r+dx), round(y+r+dy)) for (x, y), r in zip(pts, radii)]
    if ink:
        for X0, Y0, X1, Y1 in boxes: s.raw.ellipse([X0 - 1, Y0 - 1, X1 + 1, Y1 + 1], fill=G.hx(INK))
    for b in boxes: s.raw.ellipse(b, fill=G.hx(c))
G.Spr.__init__ = _fit_init; G.Spr.T = _T; G.Spr.tbox = _tbox; G.Spr.px = _px; G.Spr.outline = _outline
G.Spr.eye = _lock(_eye); G.Spr.smile = _lock(_smile); G.Spr.blush = _lock(_blush); G.hc_eye = _lock(_hc_eye)
# Dec 31 cute pass: every Glimmerling gets the big 3x4 sparkly eye (2 px shine + a soft second glint), same expressions
def _eye_big(s, x, y):
    """3x4 sparkly eye (a 2 px shine + a soft second glint), same expression set as _eye"""
    m = X['eyes']; s.eyes.append((x + 1, y))
    if m == 'open':
        s.rect(x, y, x+2, y+3, EYE_INK); s.px(x, y, EYE_SH); s.px(x, y+1, EYE_SH); s.px(x+2, y+2, EYE_SH)
    elif m == 'look':
        s.rect(x, y, x+2, y+3, EYE_INK); s.px(x+1, y, EYE_SH); s.px(x+2, y, EYE_SH); s.px(x+2, y+1, EYE_SH)
    elif m == 'down':
        s.rect(x, y+1, x+2, y+3, EYE_INK); s.px(x, y+1, EYE_SH); s.px(x, y+2, EYE_SH)
    elif m == 'wide':
        s.rect(x-1, y-1, x+2, y+3, EYE_INK); s.px(x-1, y-1, EYE_SH); s.px(x, y-1, EYE_SH); s.px(x-1, y, EYE_SH); s.px(x+2, y+2, EYE_SH)
    elif m == 'closed':
        s.px(x-1, y+2, EYE_INK); s.rect(x, y+3, x+2, y+3, EYE_INK); s.px(x+3, y+2, EYE_INK)
    elif m == 'happy':
        s.px(x-1, y+3, EYE_INK); s.px(x, y+2, EYE_INK); s.px(x+1, y+1, EYE_INK); s.px(x+2, y+2, EYE_INK); s.px(x+3, y+3, EYE_INK)
    elif m == 'sleepy':
        s.rect(x-1, y+2, x+3, y+2, EYE_INK); s.rect(x, y+3, x+2, y+3, EYE_INK)
    elif m == 'sad':
        s.rect(x, y+1, x+2, y+3, EYE_INK); s.px(x, y+1, EYE_SH); s.px(x, y+2, EYE_SH); s.px(x-1, y-1, EYE_INK); s.px(x, y-2, EYE_INK)
G.Spr.eye = _lock(_eye_big)
G.ell_o = _ell_o; G.chain = _chain

# ---------------------------------------------------------------- looks (tools/glimmerlings_rig.py)
GR.H = G
LOOKS = GR.LOOKS; BASE = 'glow_axolotl'; RIG = GR.RIG
STILL = set()      # every Glimmerling has its own little idle motion (k)
# ---------------------------------------------------------------- palettes (proposal section 2, 10 shared Tideling palettes)
PALS = [  # id, label, word, body, shade, belly, accent, fin, shine, gem  (cool violets / teals / crystal whites + warm gem accents)
    ('amethyst', 'Amethyst', 'purple', '#B89AF0', '#9478D4', '#EADCFF', '#6E58B0', '#D8C8FF', '#FFF8FF', '#7FF0E0'),
    ('aquamarine', 'Aquamarine', 'teal', '#8FE0D8', '#62C2BC', '#E4FFF8', '#3E8E9A', '#C4F4EE', '#F4FFFD', '#FFB8E0'),
    ('moonstone', 'Moonstone', 'silver', '#D4DAEE', '#B0B8D6', '#F6F8FF', '#8088AA', '#E8ECFA', '#FFFFFF', '#B8E0FF'),
    ('rose-quartz', 'Rose Quartz', 'pink', '#FFB8D4', '#F090B4', '#FFE6F0', '#C8608A', '#FFD4E6', '#FFF6FA', '#A8E8FF'),
    ('sapphire', 'Sapphire', 'blue', '#8AAEF4', '#6688D8', '#DDE8FF', '#3E5AA8', '#BCD0FF', '#F4F8FF', '#FFD86A'),
    ('citrine', 'Citrine', 'yellow', '#FFE08A', '#F2C058', '#FFF6D8', '#C08A3A', '#FFEFB8', '#FFFCF0', '#C8A0F4'),
    ('emerald', 'Emerald', 'green', '#86DCA4', '#58BC80', '#DCF8E4', '#2E8A5E', '#B8F0C8', '#F2FFF6', '#FFB8D4'),
    ('obsidian-glow', 'Obsidian Glow', 'midnight', '#5A5488', '#443E6E', '#C8C0F0', '#9CE8FF', '#7E76B0', '#F0F0FF', '#9CF0E8'),
    ('opal', 'Opal', 'white', '#F2F0FA', '#D6D2EA', '#FFFFFF', '#A8A0D0', '#FFE0F0', '#FFFFFF', '#8FE8D8'),
    ('peach-topaz', 'Peach Topaz', 'peach', '#FFC8A8', '#F2A07E', '#FFE8D8', '#D87A5A', '#FFDCC4', '#FFF8F0', '#9FD8F0'),
]
PAL_IDS = [p[0] for p in PALS]; PAL = {p[0]: dict(zip(('id', 'label', 'word', 'body', 'shade', 'belly', 'accent', 'fin', 'shine', 'gem'), p)) for p in PALS}
DEFAULT_PAL = {'glow_axolotl': 'rose-quartz', 'crystal_bat': 'amethyst', 'gem_gecko': 'emerald', 'crystal_hedgehog': 'moonstone',
               'quartz_mole': 'peach-topaz', 'glow_beetle': 'sapphire', 'opal_snail': 'opal', 'lumen_moth': 'citrine'}
# sentinel colour (tools/glimmerlings_rig.py) -> role; the same map for every look
ROLE_OF = {GR.BODY: 'body', GR.SHADE: 'shade', GR.BELLY: 'belly', GR.ACC: 'accent', GR.FIN: 'fin', GR.FIN2: 'fin2', GR.GEM: 'gem', GR.GEM2: 'gem2', GR.GEM3: 'gem3'}
ROLES = {lk: ROLE_OF for lk in LOOKS}
def hexrgb(c): c = c.lstrip('#'); return tuple(int(c[i:i+2], 16) for i in (0, 2, 4))
def darken(c, f=.82): r, g, b = hexrgb(c); return '#%02X%02X%02X' % (int(r*f), int(g*f), int(b*f))
def lighten(c, f=.6): r, g, b = hexrgb(c); return '#%02X%02X%02X' % tuple(int(v + (255 - v) * f) for v in (r, g, b))
def role_colour(look, pal, role):
    P = PAL[pal]
    if role in P: return P[role]
    if role == 'fin2': return darken(P['fin'], .86)
    if role == 'gem2': return darken(P['gem'], .72)
    if role == 'gem3': return lighten(P['gem'], .62)
    raise KeyError(role)
def colour_map(look, pal):
    m = {hexrgb(c): hexrgb(role_colour(look, pal, r)) for c, r in ROLES[look].items()}
    m[hexrgb(EYE_SH)] = hexrgb(PAL[pal]['shine']); m[hexrgb(EYE_INK)] = hexrgb(INK)
    return m
def recolour(img, cmap):
    a = np.array(img); out = a.copy(); rgb = a[..., :3]; op = a[..., 3] > 0
    for src, dst in cmap.items():
        sel = op & (rgb[..., 0] == src[0]) & (rgb[..., 1] == src[1]) & (rgb[..., 2] == src[2]); out[sel, :3] = dst
    return Image.fromarray(out, 'RGBA').copy()

# ---------------------------------------------------------------- frame rendering
def shift(im, dx=0, dy=0):
    out = Image.new('RGBA', (N, N), (0, 0, 0, 0)); out.paste(im, (dx, dy)); return out
def draw(fn, k=0, eyes='open', mouth='smile', blush=1):
    X.update(eyes=eyes, mouth=mouth, blush=blush)
    s = G.Spr(); fn(s, k); s.outline()
    a = np.array(s.im)[..., 3] > 0; inner = a[PAD:PAD+N, PAD:PAD+N]
    assert inner.sum() == a.sum(), f'{getattr(fn, "__name__", fn)}: art outside the 48x48 cell'
    return s.im.crop((PAD, PAD, PAD + N, PAD + N)), [(X_ - PAD, Y_ - PAD) for X_, Y_ in (s.T(x, y) for x, y in s.eyes)]
POSES = ('home', 'move', 'swim'); MEASURE_FACES = ('open', 'wide', 'happy', 'closed', 'look', 'down', 'sad', 'sleepy')
def fit_look(look):
    """measure the look's union box over every pose / k / face at scale 1, then set XF so it fits FIT_W x FIT_TOP..FIT_BOT"""
    XF.update(f=1.0, ox=0.0, oy=0.0); rig = RIG[look]; bx = [10**6, 10**6, -10**6, -10**6]
    for role in POSES:
        fn = rig[role]
        for k in range(4):
            for e in MEASURE_FACES:
                X.update(eyes=e, mouth='o', blush=2); s = G.Spr(); fn(s, k); s.outline()
                ys, xs = np.nonzero(np.array(s.im)[..., 3] > 0)
                bx = [min(bx[0], xs.min() - PAD), min(bx[1], ys.min() - PAD), max(bx[2], xs.max() - PAD), max(bx[3], ys.max() - PAD)]
    w, h = bx[2] - bx[0] + 1, bx[3] - bx[1] + 1
    for budget in range(0, 4):   # rounding can add a pixel: shrink the budget until the rasterised union really fits
        f = min(1.0, (FIT_W[1] - FIT_W[0] + 1 - budget) / w, (FIT_BOT - FIT_TOP + 1 - budget) / h)
        ox = (FIT_W[0] + FIT_W[1]) / 2 - (bx[0] + bx[2]) / 2 * f
        bot = min(bx[3], FIT_BOT); top = bot - (bx[3] - bx[1]) * f
        if top < FIT_TOP: bot += FIT_TOP - top
        oy = bot - bx[3] * f; XF.update(f=f, ox=ox, oy=oy)
        u = [10**6, 10**6, -10**6, -10**6]
        for role in POSES:
            fn = rig[role]
            for k in range(4):
                for e in MEASURE_FACES:
                    X.update(eyes=e, mouth='o', blush=2); im, _ = draw(fn, k, e, 'o', 2); ys, xs = np.nonzero(np.array(im)[..., 3] > 0)
                    u = [min(u[0], xs.min()), min(u[1], ys.min()), max(u[2], xs.max()), max(u[3], ys.max())]
        if u[0] >= FIT_W[0] and u[2] <= FIT_W[1] and u[1] >= FIT_TOP and u[3] <= FIT_BOT: break
    else: raise AssertionError(f'{look}: cannot fit {u}')
    return dict(raw=bx, scale=round(f, 3), box=u)
def heart(c=HEART):
    im = Image.new('RGBA', (5, 5)); p = im.load()
    for x, y in ((1, 0), (3, 0), (0, 1), (1, 1), (2, 1), (3, 1), (4, 1), (0, 2), (1, 2), (2, 2), (3, 2), (4, 2), (1, 3), (2, 3), (3, 3), (2, 4)): p[x, y] = hexrgb(c) + (255,)
    p[1, 1] = hexrgb(HEART_L) + (255,); return im
def glyph(rows, c):
    h = len(rows); w = len(rows[0]); im = Image.new('RGBA', (w, h)); p = im.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch == '#': p[x, y] = hexrgb(c) + (255,)
            elif ch == 'o': p[x, y] = hexrgb(INK) + (255,)
    return im
QMARK = glyph(['ooo.', 'o##o', '.o#o', '..oo', '..o#', '....', '..o#'], '#FFFFFF')
BANG = glyph(['oo', 'o#', 'o#', 'o#', '..', 'o#'], '#FFFFFF')
DOTS = glyph(['o#.o#.o#'], '#FFFFFF')
STAR = glyph(['.#.', '###', '.#.'], SPARK)
def place(im, ov, near):
    """paste ov where it covers only empty pixels (1 px margin), nearest to 'near'; skip if there is no room"""
    a = np.array(im)[..., 3] > 0; h, w = ov.height, ov.width; best = None
    for y in range(MARGIN, N - h - MARGIN + 1):
        for x in range(MARGIN, N - w - MARGIN):   # Dec 31: 1 px spare on the right for the Tier 2 dance sway (+1 px)
            if a[max(0, y-1):y+h+1, max(0, x-1):x+w+1].any(): continue
            d = (x + w/2 - near[0])**2 + (y + h/2 - near[1])**2
            if best is None or d < best[0]: best = (d, x, y)
    if best: im.alpha_composite(ov, (best[1], best[2]))
    return im
def head_pt(eyes, dy=-9):
    if not eyes: return (34, 4)
    x = max(e[0] for e in eyes); y = min(e[1] for e in eyes); return (x + 4, y + dy)
FIT = {}
def fit(im):
    """keep every opaque pixel inside the 48x48 frame (a bob may never clip art): nudge back in if needed"""
    return im

FACE = {   # FR column -> (eyes, mouth, blush, bob dy, k, overlay)
    'blink': ('closed', 'smile', 1, 0), 'happy': ('happy', 'open', 1, -1), 'eat1': ('open', 'o', 1, 0), 'eat2': ('happy', 'chew', 1, 0),
    'pet1': ('happy', 'smile', 2, 0), 'pet2': ('closed', 'smile', 2, -1), 'cur1': ('look', 'smile', 1, 0), 'cur2': ('look', 'o', 1, -1),
    'shy1': ('down', 'smile', 2, 0), 'shy2': ('down', 'chew', 2, 1), 'sl1': ('sleepy', 'chew', 1, 1), 'sl2': ('sleepy', 'chew', 1, 1),
    'nap1': ('closed', 'chew', 1, 1), 'nap2': ('closed', 'chew', 1, 2), 'sad': ('sad', 'frown', 1, 1), 'sur': ('wide', 'o', 1, -1),
    'think': ('look', 'chew', 1, 0), 'gig': ('happy', 'open', 1, -2),
}
ORDER = ['idle0', 'idle1', 'idle2', 'idle3', 'idle4', 'idle5', 'blink', 'ear1', 'ear2', 'tail1', 'tail2', 'happy', 'eat1', 'eat2', 'pet1', 'pet2',
         'cur1', 'cur2', 'shy1', 'shy2', 'sl1', 'sl2', 'nap1', 'nap2', 'sad', 'sur', 'think', 'gig']
IDLE_K = [0, 1, 2, 3, 2, 1]; IDLE_BOB_STILL = [0, 0, -1, -1, 0, 0]

def home_frame(look, col):
    rig = RIG[look]; still = look in STILL
    if col.startswith('idle'):
        i = int(col[4:]); k = 0 if still else IDLE_K[i]; im, _ = draw(rig['home'], k)
        return shift(im, 0, IDLE_BOB_STILL[i] if still else (0, 0, 0, -1, -1, 0)[i] // 1)
    if col in ('ear1', 'ear2', 'tail1', 'tail2'):
        k = {'ear1': 1, 'ear2': 2, 'tail1': 3, 'tail2': 1}[col]
        if still:   # floaters / tiptoe: a little sway instead of a fin ripple
            im, _ = draw(rig['home'], 0); return shift(im, {'ear1': 1, 'ear2': 0, 'tail1': -1, 'tail2': 0}[col], {'ear1': 0, 'ear2': -1, 'tail1': 0, 'tail2': -1}[col])
        im, _ = draw(rig['home'], k); return im
    eyes, mouth, bl, dy = FACE[col]
    im, ey = draw(rig['home'], 0, eyes, mouth, bl); im = shift(im, 0, dy); ey = [(x, y + dy) for x, y in ey]
    if col in ('pet1', 'pet2'): place(im, heart(), head_pt(ey, -8 if col == 'pet1' else -11))
    if col == 'cur2': place(im, QMARK, head_pt(ey, -10))
    if col == 'sur': place(im, BANG, head_pt(ey, -10))
    if col == 'think': place(im, DOTS, head_pt(ey, -9))
    if col in ('gig', 'happy'): place(im, STAR, head_pt(ey, -9 if col == 'gig' else -7))
    return im

def walk_frame(look, col):
    rig = RIG[look]
    if col < 6:   # home movement
        k = (0, 1, 2, 3, 0, 1)[col]
        im, _ = draw(rig['move'], k)
        if rig.get('bobmove'): im = shift(im, 0, (0, -1, -1, 0, 0, -1)[col])
        return im
    if col < 10:  # quick swim (the game loop)
        im, _ = draw(rig['swim'], col - 6); return im
    if col == 10: im, _ = draw(rig['swim'], 0, 'closed', 'chew'); return shift(im, 0, 2)          # crouch / gather
    if col == 11: im, _ = draw(rig['swim'], 1, 'happy', 'open'); return shift(im, 0, -3)          # leap
    im, _ = draw(rig['swim'], 2, 'happy', 'smile'); return im                                      # land

def sleep_frame(look, col):
    rig = RIG[look]; k = 0
    im, _ = draw(rig['home'], k, 'sleepy' if col == 3 else 'closed', 'chew'); return shift(im, 0, (1, 2, 2, 1)[col])

def light_of(im, sparkle_seed=0):
    """light form: warm gold body, light outline, plum eyes (as the shipped families' _light sheets)"""
    a = np.array(im); out = a.copy(); op = a[..., 3] > 0; rgb = a[..., :3].astype(int)
    eye = op & (rgb[..., 0] == hexrgb(EYE_INK)[0]) & (rgb[..., 1] == hexrgb(EYE_INK)[1]) & (rgb[..., 2] == hexrgb(EYE_INK)[2])
    ink = op & (rgb[..., 0] == 0x24) & (rgb[..., 1] == 0x16) & (rgb[..., 2] == 0x2C)
    lum = .3 * rgb[..., 0] + .59 * rgb[..., 1] + .11 * rgb[..., 2]
    ramp = [hexrgb(c) for c in ('#E9A858', '#F6CF7E', '#FFD86A', '#FFD27A', '#FFFBEA', '#FFFFFF')]
    body = op & ~eye & ~ink
    for (lo, hi), c in zip(((0, 110), (110, 150), (150, 185), (185, 215), (215, 240), (240, 256)), ramp):
        out[body & (lum >= lo) & (lum < hi), :3] = c
    out[ink, :3] = hexrgb('#C9782E'); out[eye, :3] = hexrgb(INK)
    im2 = Image.fromarray(out, 'RGBA').copy(); rnd = np.random.RandomState(sparkle_seed); p = im2.load(); a2 = np.array(im2)[..., 3] > 0
    for _ in range(40):
        x, y = rnd.randint(MARGIN, N - MARGIN), rnd.randint(MARGIN, N - MARGIN)   # randint hi is exclusive: 2..45
        if not a2[max(0, y-1):y+2, max(0, x-1):x+2].any() and a2[max(0, y-6):y+7, max(0, x-6):x+7].any():
            p[x, y] = hexrgb('#FFFBEA') + (255,)
            if rnd.rand() < .3: p[x, y] = hexrgb('#FFD86A') + (255,)
    return im2
def dither(im, keep):
    a = np.array(im); b = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]])
    yy, xx = np.mgrid[0:N, 0:N]; m = b[yy % 4, xx % 4] >= keep * 16; a[m] = 0; return Image.fromarray(a, 'RGBA').copy()

LAMB_EV = Image.open(os.path.join(PX, 'cloverkin_lamb_cream-puff_f1_ev.png')).convert('RGBA')   # shared character-free event FX
def ev_sheet(look):
    sh = Image.new('RGBA', (720, 96)); rig = RIG[look]
    for c in range(5): sh.alpha_composite(LAMB_EV.crop((c*48, 0, c*48+48, 48)), (c*48, 0))   # falling star -> spiral (FX only)
    base_closed, _ = draw(rig['home'], 0, 'closed', 'smile'); base_open, _ = draw(rig['home'], 0)
    lc = light_of(base_closed, 3)
    frames = [dither(lc, .35), dither(lc, .7), lc, light_of(base_closed, 5), light_of(base_closed, 7), light_of(base_open, 9)]
    for i, f in enumerate(frames): sh.alpha_composite(f, ((5 + i) * 48, 0))
    happy, _ = draw(rig['home'], 0, 'happy', 'open'); col, _ = draw(rig['home'], 0, 'closed', 'smile')
    for i, f in enumerate([col, happy, shift(happy, 0, -1), base_open]): sh.alpha_composite(f, ((11 + i) * 48, 0))
    pet, ey = draw(rig['home'], 0, 'happy', 'smile', 2)
    for i in range(9):
        f = shift(pet, 0, (0, -1, 0, -1, 0, -1, 0, 0, 0)[i]); place(f, heart(), head_pt(ey, -8 - (i % 3)))
        sh.alpha_composite(f, (i*48, 48))
    lo = light_of(pet, 11)
    for i, f in enumerate([lo, dither(lo, .6)]): sh.alpha_composite(f, ((9 + i) * 48, 48))
    for c in (11, 12): sh.alpha_composite(LAMB_EV.crop((c*48, 48, c*48+48, 96)), (c*48, 48))
    return sh

def run_frames(look):
    rig = RIG[look]; F = {}
    for i, k in enumerate((0, 1, 2, 3, 0, 1)):
        im, _ = draw(rig['swim'], k); F[f'run{i}'] = shift(im, 0, (0, 0, -1, -1, 0, 0)[i])
    im, _ = draw(rig['swim'], 1, 'happy', 'open'); F['jump'] = shift(im, 0, -2)
    im, _ = draw(rig['swim'], 2, 'look', 'o'); F['fall'] = shift(im, 0, 1)
    im, _ = draw(rig['swim'], 0, 'happy', 'open'); F['tumble'] = im.rotate(90)          # giggle-spin (exact quarter turn)
    im, _ = draw(rig['swim'], 1, 'happy', 'smile'); F['run_happy'] = im
    im, ey = draw(rig['home'], 0, 'happy', 'open'); im = shift(im, 0, -2); place(im, STAR, head_pt([(x, y-2) for x, y in ey], -7)); F['cheer'] = im
    peek, _ = draw(rig['swim'], 0, 'look', 'smile')
    F['disguise0'] = Image.alpha_composite(peek, crystal_clump(0)); F['disguise1'] = Image.alpha_composite(peek, crystal_clump(1))
    rv, _ = draw(rig['swim'], 1, 'happy', 'open'); rv = shift(rv, 0, -1); F['reveal'] = Image.alpha_composite(rv, sparkles())
    return F
def crystal_clump(tw):
    """Master of Disguise: a cluster of cave crystals in front of the Echo, its eyes peek over the top (2 px clear of every edge)"""
    from PIL import ImageDraw
    im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im)
    cols = [(hexrgb('#B89AF0'), hexrgb('#D8C8FF')), (hexrgb('#7FD8E8'), hexrgb('#D8FFF8')), (hexrgb('#9478D4'), hexrgb('#EADCFF'))]
    for i, (x, top, w) in enumerate(((8, 28, 5), (15, 22, 6), (23, 26, 5), (30, 21, 6), (38, 27, 5))):
        c, hi = cols[(i + tw) % 3]
        d.polygon([(x - w, 44), (x - w, top + 5), (x, top), (x + w, top + 5), (x + w, 44)], fill=c + (255,))
        d.line([(x - 1, top + 3), (x - 1, 41)], fill=hi + (255,))
        if (i + tw) % 2 == 0: d.point((x + 1, top + 4), fill=(255, 255, 255, 255))
    d.rectangle([4, 42, 43, 44], fill=hexrgb('#6E58B0') + (255,))
    a = np.array(im); op = a[..., 3] > 0; out = a.copy(); pad = np.pad(op, 1); dd = np.zeros_like(op)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)): dd |= pad[1+dy:1+dy+N, 1+dx:1+dx+N]
    out[dd & ~op] = hexrgb(INK) + (255,)
    return Image.fromarray(out, 'RGBA').copy()
def sparkles():
    """the reveal: little four-point crystal sparkles popping around (never closer than 2 px to an edge)"""
    im = Image.new('RGBA', (N, N)); p = im.load()
    for x, y, big in ((6, 8, 1), (41, 9, 0), (5, 30, 0), (40, 38, 1)):
        for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)) + (((2, 0), (-2, 0), (0, 2), (0, -2)) if big else ()):
            p[x + dx, y + dy] = hexrgb('#FFFFFF' if (dx, dy) == (0, 0) else '#9FF0E8') + (255,)
    return im

def strip(frames, w=N):
    sh = Image.new('RGBA', (w * len(frames), N))
    for i, f in enumerate(frames): sh.alpha_composite(f, (i * w, 0))
    return sh

def check(im, what):
    a = np.array(im); op = a[..., 3] > 0
    assert not ((a[..., 3] > 0) & (a[..., 3] < 255)).any(), what + ': semi-transparent'
    assert not (op & (a[..., 0] == 0) & (a[..., 1] == 0) & (a[..., 2] == 0)).any(), what + ': #000000'
    for x0 in range(0, im.width, N):
        for y0 in range(0, im.height, N):
            fr = a[y0:y0+N, x0:x0+N]; cols = {tuple(c) for c in fr[fr[..., 3] > 0][:, :3].tolist()}
            assert len(cols) + 1 <= 16, f'{what} frame {x0//N},{y0//N}: {len(cols)+1} colours'
            al = fr[..., 3] > 0
            if al.any() and not (what.endswith('/ev') and ((y0 == 0 and x0 // N < 5) or (y0 == N and x0 // N in (11, 12)))):   # borrowed character-free FX cells
                assert not (al[:MARGIN].any() or al[-MARGIN:].any() or al[:, :MARGIN].any() or al[:, -MARGIN:].any()), f'{what} frame {x0//N},{y0//N}: art within {MARGIN} px of an edge'

def save(im, *p):
    path = os.path.join(PX, *p); os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, optimize=True); return path

def build_look(look):
    FIT[look] = fit_look(look)
    home = strip([home_frame(look, c) for c in ORDER])
    light = strip([light_of(home_frame(look, f'idle{i}'), i) for i in range(6)])
    ev = ev_sheet(look)
    sleep = strip([sleep_frame(look, i) for i in range(4)])
    walk = strip([walk_frame(look, i) for i in range(13)])
    RF = run_frames(look); run = strip([RF[k] for k in ('run0', 'run1', 'run2', 'run3', 'run4', 'run5', 'jump', 'tumble')])
    n = 0
    for pal in PAL_IDS:
        cm = colour_map(look, pal); rc = lambda im: recolour(im, cm)
        H, L_, E, S, Wk, Rn = rc(home), rc(light), rc(ev), rc(sleep), rc(walk), rc(run)
        for im, nm in ((H, 'home'), (L_, 'light'), (E, 'ev'), (S, 'sleep'), (Wk, 'walk'), (Rn, 'run')): check(im, f'{look}/{pal}/{nm}')
        names = [look] + ([None] if look == BASE else [])
        for lk in names:
            pre = f'glimmerlings_{lk}_{pal}' if lk else f'glimmerlings_{pal}'
            for fl in range(4):
                save(H, f'{pre}_f{fl}.png'); save(L_, f'{pre}_f{fl}_light.png'); save(E, f'{pre}_f{fl}_ev.png'); save(S, f'{pre}_f{fl}_sleep.png'); save(Wk, f'{pre}_f{fl}_walk.png'); n += 5
            save(Rn, f'{pre}_run.png'); save(S, f'{pre}_sleep.png'); save(Wk, f'{pre}_walk.png'); n += 3
            for k, im in RF.items():
                check(rc(im), f'{look}/{pal}/run_{k}')
                save(rc(im), 'run', *( [lk, pal] if lk else [pal] ), f'glimmerlings_{k}.png'); n += 1
    return n

# ---------------------------------------------------------------- 16x16 picker / origin icons (one per look, like px/origin/lamb.png)
from PIL import ImageDraw
class Ic:
    def __init__(s): s.im = Image.new('RGBA', (16, 16)); s.d = ImageDraw.Draw(s.im)
    def e(s, x0, y0, x1, y1, c): s.d.ellipse([x0, y0, x1, y1], fill=hexrgb(c) + (255,))
    def r(s, x0, y0, x1, y1, c): s.d.rectangle([x0, y0, x1, y1], fill=hexrgb(c) + (255,))
    def p(s, x, y, c): s.im.putpixel((x, y), hexrgb(c) + (255,))
    def poly(s, pts, c): s.d.polygon(pts, fill=hexrgb(c) + (255,))
    def done(s):
        a = np.array(s.im); op = a[..., 3] > 0; pad = np.pad(op, 1); dd = np.zeros_like(op)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)): dd |= pad[1+dy:1+dy+16, 1+dx:1+dx+16]
        a[dd & ~op] = hexrgb(INK) + (255,); return Image.fromarray(a, 'RGBA').copy()
def icon(look):
    """16x16 picker / origin icon: the look's home pose re-rasterised small (crisp shapes, not a resampled bitmap), default palette"""
    fn = RIG[look]['home']; keep = dict(XF)
    XF.update(f=1.0, ox=0.0, oy=0.0); X.update(eyes='open', mouth='smile', blush=1); s = G.Spr(); fn(s, 0); s.outline()
    ys, xs = np.nonzero(np.array(s.im)[..., 3] > 0); x0, x1, y0, y1 = xs.min() - PAD, xs.max() - PAD, ys.min() - PAD, ys.max() - PAD
    best = None
    for f10 in range(40, 20, -1):
        f = f10 / 100; XF.update(f=f, ox=7.5 - (x0 + x1) / 2 * f, oy=7.5 - (y0 + y1) / 2 * f)
        s = G.Spr(); fn(s, 0); s.outline(); a = np.array(s.im); al = a[..., 3] > 0
        ys2, xs2 = np.nonzero(al)
        if xs2.min() - PAD >= 0 and xs2.max() - PAD <= 15 and ys2.min() - PAD >= 0 and ys2.max() - PAD <= 15:
            best = s.im.crop((PAD, PAD, PAD + 16, PAD + 16)); break
    XF.update(keep)
    return recolour(best, colour_map(look, DEFAULT_PAL[look]))

if __name__ == '__main__':
    only = sys.argv[1:] or LOOKS; tot = 0
    for lk in only:
        n = build_look(lk); tot += n; print(lk, n, 'files', 'fit', FIT[lk]); save(icon(lk), 'origin', f'{lk}.png')
    print('total', tot)
