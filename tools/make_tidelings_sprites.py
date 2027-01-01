#!/usr/bin/env python3
"""Wave 6B Tidelings (Ocean): every Echo sprite sheet for the 8 approved Tideling looks x 10 shared Tideling palettes.

  python3 tools/make_tidelings_sprites.py            # writes px/tidelings_*, px/run/**/tidelings_*, px/origin/<look>.png

Source rig: tools/tidelings_rig_preview_v4.py (a verbatim copy of families_4_5/generate_preview.py v4, the frames Daniel
approved: preview_farm_and_ocean_v4.png + preview_tidelings_swim_12fps.gif). Its drawing functions are reused as they are;
this tool only adds (a) expression faces (blink, happy, sleepy, surprised ...), (b) the in-sheet motion (bob, fin flicks,
waddle), (c) the 10 shared Tideling palettes (FARM_AND_OCEAN_FAMILIES_PROPOSAL.md section 2; hermit crab shells = its
shell looks), and (d) the app's file contract (same as Cloverkin, CLOVERKIN_PRODUCTION_PLAN.md section 1a / 2):
  px/tidelings_<look>_<pal>_f<0-3>.png         1344x48  home sheet, 28 frames in pixel.js FR order
  px/tidelings_<look>_<pal>_f<0-3>_light.png    288x48  light form, 6 frames
  px/tidelings_<look>_<pal>_f<0-3>_ev.png       720x96  arrival (row 0, 15) + release (row 1, 13)
  px/tidelings_<look>_<pal>_f<0-3>_sleep.png    192x48  sleep, 4 frames
  px/tidelings_<look>_<pal>_f<0-3>_walk.png     624x48  home swim 0-5, fast swim 6-9, dive-hop 10-12 (pixel.js WALK)
  px/tidelings_<look>_<pal>_{run,sleep,walk}.png         combined game strip + no-fluff aliases (= f1)
  px/run/<look>/<pal>/tidelings_<k>.png          48x48  run0-5 (swim loop), jump, fall, tumble (giggle-spin), run_happy,
                                                          disguise0/1 + reveal (hides in a kelp clump), cheer
  base-look aliases (sea_otter = the family base, like lamb / cat / fox): px/tidelings_<pal>_*, px/run/<pal>/tidelings_*
Kid-safe art rules kept: plum ink #24162C (never #000000), no semi-transparency, <= 16 colours per frame, nothing clipped.
Fluff f0-f3: Tidelings have no fur to grow, so the four fluff files share one sheet (the game picks a fluff per seed).
"""
import importlib.util, os, sys, math
import numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..'); PX = os.path.join(R, 'px')
spec = importlib.util.spec_from_file_location('tide_rig', os.path.join(HERE, 'tidelings_rig_preview_v4.py'))
G = importlib.util.module_from_spec(spec); spec.loader.exec_module(G)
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
FIT_W, FIT_TOP, FIT_BOT = (2, 45), 4, 45          # unshifted content box (inclusive) in the 48x48 cell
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
G.ell_o = _ell_o; G.chain = _chain

# ---------------------------------------------------------------- per-look home / move poses
def penguin_home(s, k=0):
    """Shore penguin (the only Tideling on its feet): little flipper flaps (k) and a waddle lean."""
    B, W, O = '#4A4A78', '#FFFFFF', '#FFB04A'
    f = (0, 1, 2, 1)[k % 4]
    s.ell(12, 6, 36, 42, B); s.ell(17, 16, 34, 41, W)
    s.ell(9 - f // 2, 18 - f, 15 - f // 2, 32 - f, B); s.ell(33 + f // 2, 18 - f, 39 + f // 2, 32 - f, B)
    s.rect(15, 41, 21, 43, O); s.rect(27, 41, 33, 43, O)
    s.poly([(23, 15), (27, 15), (25, 19)], O)
    s.ell(17, 9, 22, 15, W); s.ell(28, 9, 33, 15, W)
    s.eye(19, 11); s.eye(29, 11); s.blush(17, 17); s.blush(31, 17)
    s.smile(23, 20)
def penguin_waddle(s, k=0):
    """Waddle walk: feet step in turn, flippers out for balance."""
    B, W, O = '#4A4A78', '#FFFFFF', '#FFB04A'
    st = (0, 1, 0, -1)[k % 4]
    s.ell(12, 6, 36, 42, B); s.ell(17, 16, 34, 41, W)
    s.ell(7, 17, 14, 30, B); s.ell(34, 17, 41, 30, B)
    s.rect(15, 41 - max(0, st), 21, 43 - max(0, st), O); s.rect(27, 41 - max(0, -st), 33, 43 - max(0, -st), O)
    s.poly([(23, 15), (27, 15), (25, 19)], O)
    s.ell(17, 9, 22, 15, W); s.ell(28, 9, 33, 15, W)
    s.eye(19, 11); s.eye(29, 11); s.blush(17, 17); s.blush(31, 17); s.smile(23, 20)
def octopus_home(s, k=0):
    """Floating octopus: 6 curly arms that ripple in turn (k), round head, spots. No suckers, no ink."""
    P, Sh, Sp = '#C8A0F4', '#A47ED8', '#F0DCFF'
    for i, x in enumerate(range(6, 40, 6)):
        w = (0, 1, 0, -1)[(k + i) % 4]
        s.ell(x, 28, x+6, 42, Sh if i % 2 else P)
        s.ell(x+1 + (2 if i % 2 else -2) + w, 38, x+7 + (2 if i % 2 else -2) + w, 44, P)
    s.ell(8, 4, 40, 34, P)
    s.ell(14, 8, 20, 13, Sp); s.ell(30, 6, 34, 10, Sp)
    s.eye(17, 19); s.eye(29, 19); s.blush(14, 24); s.blush(32, 24); s.smile(22, 26)
def seahorse_home(s, k=0):
    """Upright seahorse with its tail curled (home); the dorsal fin flutters with k."""
    B, Sh, L, F, F2 = '#FFC8A8', '#F2A07E', '#FFE8D8', '#B8E8F0', '#94CCE6'
    fl = (0, 1, 2, 1)[k % 4]
    s.ell(13 - fl, 20, 22, 32, G.INK); s.ell(14 - fl, 21, 22, 31, F)
    s.line([(16 - fl, 23), (17, 30)], F2); s.line([(19 - fl // 2, 22), (20, 30)], F2)
    body = G.bez((23, 15), (35, 25), (22, 35), 12)
    tail = [(19, 37), (16, 39), (15, 41), (17, 42), (20, 42), (22, 41), (21, 39)]
    G.chain(s, body + tail, G.lerp(6, 3.5, 12) + [3, 2.6, 2.3, 2, 1.8, 1.5, 1.2], B, ink=True)
    G.chain(s, body[3:10], G.lerp(3, 2, 7), L, dx=2)
    for y in (22, 26, 30): s.line([(28, y), (31, y)], Sh)
    s.ell(28, 8, 37, 14, G.INK); s.ell(29, 9, 37, 13, B)
    s.ell(35, 8, 39, 14, G.INK); s.ell(36, 9, 39, 13, B); s.px(38, 11, Sh)
    for x in (20, 24, 28): G.ell_o(s, x-2, 1, x+1, 5, Sh)
    G.ell_o(s, 17, 3, 31, 17, B)
    s.eye(25, 8); s.blush(26, 13)
def kf(fn):   # k-ignoring preview function -> (s, k)
    return lambda s, k=0: fn(s)

# ---------------------------------------------------------------- Dec 31 cute pass: big sparkly eyes + redrawn dolphin / turtle / penguin / octopus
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
def _smile_w(s, x, y):
    """wider 5 px smile / mouths for the big-eyed redraws"""
    m = X['mouth']
    if m == 'smile':
        s.px(x, y, INK); s.px(x+1, y+1, INK); s.px(x+2, y+1, INK); s.px(x+3, y+1, INK); s.px(x+4, y, INK)
    elif m == 'open':
        s.rect(x+1, y, x+3, y+1, INK); s.px(x+2, y+1, HEART); s.px(x, y, INK); s.px(x+4, y, INK)
    elif m == 'o':
        s.rect(x+1, y, x+3, y+2, INK); s.px(x+2, y+1, HEART)
    elif m == 'chew':
        s.rect(x+1, y+1, x+3, y+1, INK)
    elif m == 'frown':
        s.px(x+1, y+1, INK); s.px(x+2, y, INK); s.px(x+3, y+1, INK)
G.Spr.eye2 = _lock(_eye_big); G.Spr.smile2 = _lock(_smile_w)
ORANGE, ORANGE_D = '#FFB04A', '#E8863A'

def penguin2_home(s, k=0, waddle=False):
    """Round baby penguin, front on: dark hood framing a heart-shaped cream face + belly, big sparkly eyes, golden beak + feet."""
    B, Sh, W = '#4A4A78', '#38385E', '#FFFFFF'
    f = (0, 1, 2, 1)[k % 4]; st = (0, 1, 0, -1)[k % 4] if waddle else 0
    fo = 2 if waddle else 0
    # flippers (behind the body), flapping with k
    s.poly([(12, 24), (5 - fo, 31 - f), (4 - fo, 35 - f), (7, 36), (13, 32)], Sh)
    s.poly([(36, 24), (43 + fo, 31 - f), (44 + fo, 35 - f), (41, 36), (35, 32)], Sh)
    # feet
    s.ell(14, 39 - max(0, st), 22, 44 - max(0, st), ORANGE); s.ell(26, 39 - max(0, -st), 34, 44 - max(0, -st), ORANGE)
    s.px(18, 43 - max(0, st), ORANGE_D); s.px(30, 43 - max(0, -st), ORANGE_D)
    # round body + hood
    G.ell_o(s, 9, 5, 39, 43, B)
    s.poly([(22, 5), (24, 1), (26, 5)], B)                 # baby head tuft
    s.ell(13, 24, 35, 42, W)                               # belly
    s.ell(12, 10, 25, 27, W); s.ell(23, 10, 36, 27, W)     # heart-shaped face mask
    s.eye2(16, 15); s.eye2(29, 15)
    s.blush(14, 21); s.blush(32, 21)
    s.poly([(21, 20), (27, 20), (24, 24)], ORANGE); s.rect(22, 20, 26, 20, ORANGE); s.px(24, 23, ORANGE_D)
def penguin2_waddle(s, k=0): penguin2_home(s, k, True)
def penguin2_swim(s, k=0):
    """Penguin torpedo swim (side), bigger head + the same face mask and sparkly eye."""
    B, Sh, W = '#4A4A78', '#38385E', '#FFFFFF'
    f = (0, 1, 2, 1)[k % 4]
    s.ell(2, 20 + f // 2, 10, 25 + f // 2, ORANGE); s.ell(2, 26 - f // 2, 10, 31 - f // 2, ORANGE)
    G.ell_o(s, 6, 14, 38, 38, B); s.ell(10, 27, 36, 38, W)
    G.ell_o(s, 22, 8, 42, 30, B)                          # big round head
    s.ell(27, 12, 41, 28, W)                              # face mask
    s.eye2(33, 16); s.blush(36, 22)
    s.poly([(41, 20), (47, 22), (41, 25)], ORANGE); s.px(44, 22, ORANGE_D)
    s.poly([(24, 27 + f), (11, 31 + 2 * f), (13, 34 + f), (25, 31)], Sh)

def dolphin2(s, k=0, swim=False):
    """Joyful dolphin: a curved leap with a round melon, smiling bottlenose, dorsal fin, flipper and a curled fluke."""
    B, Sh, L = '#8FC8F4', '#6AAEE0', '#E8F6FF'
    fw = (0, -2, 0, 2)[k % 4]
    if swim:   # level swim: body along x, fluke up/down
        path = G.bez((30, 22), (18, 20), (7, 24 + fw // 2), 14)
        G.chain(s, path, G.lerp(10, 2.6, 14), B, ink=True)
        s.poly([(8, 24 + fw // 2), (1, 17 + fw), (3, 24 + fw // 2), (1, 31 + fw), (8, 26 + fw // 2)], B)
        s.poly([(16, 14), (21, 7), (25, 14)], Sh)          # dorsal
        s.ell(20, 9, 40, 31, B)
        s.ell(23, 22, 40, 32, L); G.chain(s, path[2:10], [4, 3.6, 3.2, 2.8, 2.5, 2.2, 2, 1.8], L, dy=5)
        s.ell(35, 18, 46, 27, B); s.ell(36, 22, 46, 28, L)
        s.poly([(25, 28), (22, 36 - fw // 2), (30, 30)], Sh)
        s.eye2(30, 15); s.blush(33, 21); s.smile2(38, 24)
        return
    # playful leap: a diagonal arc, head up-right, fluke down-left
    path = G.bez((30, 19), (17, 22), (9, 35), 14)
    s.poly([(13, 18), (13, 9), (22, 15)], Sh)              # dorsal fin on the back
    fy = fw // 2
    s.poly([(10, 33), (1, 30 + fy), (4, 36), (5, 44 + fy), (13, 37)], B)   # curled fluke
    G.chain(s, path, G.lerp(10, 2.6, 14), B, ink=True)
    G.chain(s, path[2:11], G.lerp(4.5, 2, 9), L, dx=2, dy=3)   # pale belly
    s.ell(19, 6, 40, 29, B)                           # round melon head
    s.ell(23, 19, 39, 29, L)                               # pale chin / throat
    s.ell(34, 12, 46, 20, B); s.ell(35, 16, 46, 21, L)     # bottlenose beak
    s.poly([(23, 26), (26, 35 + fy), (31, 28)], Sh)        # flipper
    s.eye2(29, 11); s.blush(32, 18); s.smile2(37, 17)
def dolphin2_home(s, k=0): dolphin2(s, k)
def dolphin2_swim(s, k=0): dolphin2(s, k, True)

def turtle2(s, k=0, swim=False):
    """Front-facing sea turtle: a big friendly head in front of a domed, patterned shell; waving front flippers."""
    S, Sh, P, K, K2 = '#7ACF9A', '#4FAE7E', '#BFE8A0', '#D8F4B0', '#A8D888'
    w = (0, 1, 2, 1)[k % 4] * (2 if swim else 1)
    # back flippers peeking out under the shell
    s.poly([(10, 34), (4, 40), (9, 42), (15, 37)], K); s.poly([(38, 34), (44, 40), (39, 42), (33, 37)], K)
    # dome shell
    G.ell_o(s, 4, 6, 44, 38, S)
    s.ell(5, 30, 43, 38, Sh)                                                  # rim shadow
    for cx, cy, rx, ry in ((24, 14, 6, 5), (13, 18, 4, 4), (35, 18, 4, 4), (18, 25, 4, 3), (30, 25, 4, 3)):
        s.ell(cx-rx-1, cy-ry-1, cx+rx+1, cy+ry+1, Sh); s.ell(cx-rx, cy-ry, cx+rx, cy+ry, P)
    s.px(22, 11, K); s.px(23, 11, K); s.px(12, 16, K); s.px(34, 16, K)        # warm scute highlights
    # front flippers (wave)
    s.poly([(14, 30), (3, 30 - w), (0, 33 - w), (4, 36 - w // 2), (15, 35)], K)
    s.poly([(34, 30), (45, 30 - w), (47, 33 - w), (43, 36 - w // 2), (33, 35)], K)
    # big head + neck in front
    G.ell_o(s, 13, 20, 35, 42, K)
    s.eye2(17, 26); s.eye2(28, 26)
    s.blush(15, 32); s.blush(32, 32); s.smile2(22, 33)
def turtle2_home(s, k=0): turtle2(s, k)
def turtle2_swim(s, k=0): turtle2(s, k, True)

def octopus2(s, k=0, swim=False):
    """Chibi octopus: a big round head with spots, sparkly eyes + cheeks, and 6 curly arms splayed round the base."""
    P, Sh, Sp = '#C8A0F4', '#A47ED8', '#F0DCFF'
    sp = (0, 1, 2, 1)[k % 4] * (2 if swim else 1)
    arms = [  # base, control, tip, curl direction
        ((14, 30), (4, 32), (3, 40 - sp), -1), ((18, 32), (11, 40), (9, 44), 1), ((22, 33), (20, 42), (17, 45), -1),
        ((26, 33), (28, 42), (31, 45), 1), ((30, 32), (37, 40), (39, 44), -1), ((34, 30), (44, 32), (45, 40 - sp), 1)]
    for i, (a, c, t, cd) in enumerate(arms):
        w = (0, 1, 0, -1)[(k + i) % 4] if not swim else 0
        t = (t[0] + w, t[1]); pts = G.bez(a, c, t, 8) + [(t[0] + cd * 1.5, t[1] - 1), (t[0] + cd * 2.2, t[1] - 2.4)]
        G.chain(s, pts, G.lerp(3.6, 1.5, 8) + [1.3, 1.1], Sh if i in (1, 4) else P, ink=True)
    s.ell(8, 3, 41, 37, INK); s.ell(8, 3, 40, 36, Sh); s.ell(8, 3, 38, 34, P)   # big round head, soft lower-right shade
    s.ell(12, 6, 18, 11, Sp); s.ell(30, 5, 34, 8, Sp); s.ell(35, 10, 37, 13, Sp)   # spots
    s.eye2(15, 17); s.eye2(30, 17); s.blush(12, 23); s.blush(34, 23); s.smile2(21, 24)
def octopus2_home(s, k=0): octopus2(s, k)
def octopus2_swim(s, k=0): octopus2(s, k, True)
penguin_waddle = penguin2_waddle   # walk_frame / fit_look call penguin_waddle by name
G.Spr.eye = G.Spr.eye2                # sea otter / seal / seahorse keep their v4 bodies but get the big sparkly eyes too

LOOKS = ['sea_otter', 'seal', 'dolphin', 'sea_turtle', 'penguin', 'octopus', 'seahorse', 'hermit_crab']
BASE = 'sea_otter'
# home: the approved v4 home pose; move: home movement (pixel.js walk 0-5); swim: the approved game swim loop (games + fast swim)
RIG = {
    'sea_otter':  dict(home=kf(G.sea_otter_float), move=kf(G.sea_otter_float), swim=G.sea_otter_swim, bobmove=True),
    'seal':       dict(home=kf(G.seal_bob), move=G.seal_swim, swim=G.seal_swim),
    'dolphin':    dict(home=dolphin2_home, move=dolphin2_swim, swim=dolphin2_swim),
    'sea_turtle': dict(home=turtle2_home, move=turtle2_swim, swim=turtle2_swim),
    'penguin':    dict(home=penguin2_home, move=penguin2_waddle, swim=penguin2_swim),
    'octopus':    dict(home=octopus2_home, move=octopus2_swim, swim=octopus2_swim),
    'seahorse':   dict(home=seahorse_home, move=G.seahorse_swim, swim=G.seahorse_swim),
    'hermit_crab':dict(home=kf(G.hermit_crab_tiptoe), move=kf(G.hermit_crab_tiptoe), swim=G.hermit_crab_drift, bobmove=True),
}
# k-free homes animate in place with a 1 px bob; the others ripple fins / arms / flukes
STILL = {'sea_otter', 'seal', 'hermit_crab'}

# ---------------------------------------------------------------- palettes (proposal section 2, 10 shared Tideling palettes)
PALS = [  # id, label, word, body, shade, belly, accent, fin, shine, gem
    ('shallow-sky', 'Shallow Sky', 'blue', '#8FC8F4', '#6AAEE0', '#E8F6FF', '#4A78B8', '#BFEAF4', '#F4FCFF', '#FFD86A'),
    ('driftwood', 'Driftwood', 'brown', '#A8744E', '#86583E', '#F6E2C8', '#5A3C48', '#FFB4A0', '#FFF6E8', '#7ACF9A'),
    ('moon-pebble', 'Moon Pebble', 'silver', '#C8D2E8', '#A8B4D0', '#EEF2FA', '#8A82A0', '#DDE4F4', '#FFFFFF', '#9FF0D0'),
    ('kelp-garden', 'Kelp Garden', 'green', '#7ACF9A', '#4FAE7E', '#BFE8A0', '#A8D888', '#D8F4B0', '#F0FFF0', '#FFB04A'),
    ('tuxedo-plum', 'Tuxedo Plum', 'navy', '#4A4A78', '#38385E', '#FFFFFF', '#FFB04A', '#FF8A4A', '#FFFFFF', '#9FD8F0'),
    ('lavender-ink', 'Lavender Ink', 'purple', '#C8A0F4', '#A47ED8', '#F0DCFF', '#7E5AB8', '#E0C8FF', '#FFF4FF', '#FFD86A'),
    ('coral-crab', 'Coral Crab', 'coral', '#FFB59A', '#F28C70', '#FFE2D2', '#FF8FB8', '#F28C70', '#FFF6F0', '#9FF0D0'),
    ('peach-shell', 'Peach Shell', 'peach', '#FFC8A8', '#F2A07E', '#FFE8D8', '#F08C7A', '#B8E8F0', '#FFF8F0', '#9FD8F0'),
    ('sea-glass', 'Sea Glass', 'sea-green', '#A8E8DC', '#7ACCBE', '#E8FFF8', '#4A9C94', '#D0F8EE', '#F4FFFC', '#FF9FB4'),
    ('sunset-sand', 'Sunset Sand', 'yellow', '#FFD89A', '#F2B870', '#FFF4DC', '#C8805A', '#FFE8C0', '#FFFBF0', '#8FC8F4'),
]
PAL_IDS = [p[0] for p in PALS]; PAL = {p[0]: dict(zip(('id', 'label', 'word', 'body', 'shade', 'belly', 'accent', 'fin', 'shine', 'gem'), p)) for p in PALS}
DEFAULT_PAL = {'sea_otter': 'driftwood', 'seal': 'moon-pebble', 'dolphin': 'shallow-sky', 'sea_turtle': 'kelp-garden', 'penguin': 'tuxedo-plum',
               'octopus': 'lavender-ink', 'seahorse': 'peach-shell', 'hermit_crab': 'coral-crab'}
# hermit crab: its SHELL is its look (proposal shell table); each shared palette id shows one shell
HC_SHELLS = {'coral-crab': ('#FF8FB8', '#E06A9A', '#FFF0C8'), 'lavender-ink': ('#C8A0F4', '#A47ED8', '#F0DCFF'), 'kelp-garden': ('#9FE8C8', '#6ACCA4', '#F4FFF0'),
             'sunset-sand': ('#FFE08A', '#F2B84A', '#FFFBE0'), 'shallow-sky': ('#9FD8F0', '#6AB4E0', '#F4FCFF'), 'sea-glass': ('#FFB8C8', '#E890A8', '#FFF0F4'),
             'peach-shell': ('#FFC8A0', '#F2A07E', '#FFF4E4'), 'driftwood': ('#FF8FB8', '#E06A9A', '#FFF0C8'), 'moon-pebble': ('#C8A0F4', '#A47ED8', '#F0DCFF'),
             'tuxedo-plum': ('#FFE08A', '#F2B84A', '#FFFBE0')}
# drawn colour -> role, per look (colours the preview rig hard-codes for the look's default palette)
ROLES = {
    'sea_otter': {'#A8744E': 'body', '#86583E': 'shade', '#F6E2C8': 'belly', '#5A3C48': 'accent'},          # the pink shell is a treasure: fixed
    'seal': {'#C8D2E8': 'body', '#A8B4D0': 'shade', '#EEF2FA': 'belly', '#8A82A0': 'accent'},
    'dolphin': {'#8FC8F4': 'body', '#6AAEE0': 'shade', '#E8F6FF': 'belly'},
    'sea_turtle': {'#7ACF9A': 'body', '#4FAE7E': 'shade', '#BFE8A0': 'belly', '#D8F4B0': 'fin', '#A8D888': 'accent'},
    'penguin': {'#4A4A78': 'body', '#38385E': 'shade', '#FFFFFF': 'belly'},                                   # beak + feet stay orange
    'octopus': {'#C8A0F4': 'body', '#A47ED8': 'shade', '#F0DCFF': 'belly'},
    'seahorse': {'#FFC8A8': 'body', '#F2A07E': 'shade', '#FFE8D8': 'belly', '#B8E8F0': 'fin', '#94CCE6': 'fin2'},
    'hermit_crab': {'#FFB59A': 'body', '#F28C70': 'shade', '#FFE2D2': 'belly', '#FF8FB8': 'shell', '#E06A9A': 'shell2', '#FFF0C8': 'shell3'},
}
def hexrgb(c): c = c.lstrip('#'); return tuple(int(c[i:i+2], 16) for i in (0, 2, 4))
def darken(c, f=.82): r, g, b = hexrgb(c); return '#%02X%02X%02X' % (int(r*f), int(g*f), int(b*f))
def role_colour(look, pal, role):
    P = PAL[pal]
    if role in P: return P[role]
    if role == 'fin2': return darken(P['fin'])
    if role.startswith('shell'): return HC_SHELLS[pal][{'shell': 0, 'shell2': 1, 'shell3': 2}[role]]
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
        fn = penguin_waddle if (role == 'move' and look == 'penguin') else rig[role]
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
            fn = penguin_waddle if (role == 'move' and look == 'penguin') else rig[role]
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
    for y in range(2, N - h - 1):      # Dec 31: >= 2 px from every edge, so the Tier 2 dance sway (+-1 px) never reaches the edge
        for x in range(2, N - w - 1):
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
        k = (0, 1, 1, 2, 3, 3)[col] if look != 'penguin' else (0, 1, 2, 3, 0, 1)[col]
        im, _ = draw(rig['move'], k)
        if rig.get('bobmove'): im = shift(im, (0, 1, 1, 0, -1, -1)[col] if look == 'sea_otter' else 0, (0, -1, -1, 0, 0, -1)[col])
        return im
    if col < 10:  # quick swim (the game loop)
        im, _ = draw(rig['swim'] if look != 'penguin' else penguin_waddle, col - 6); return im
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
        x, y = rnd.randint(1, N - 1), rnd.randint(1, N - 1)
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
    F['disguise0'] = Image.alpha_composite(peek, kelp_clump(0)); F['disguise1'] = Image.alpha_composite(peek, kelp_clump(1))
    rv, _ = draw(rig['swim'], 1, 'happy', 'open'); rv = shift(rv, 0, -1); F['reveal'] = Image.alpha_composite(rv, bubbles())
    return F
def kelp_clump(sway):
    """Master of Disguise: a kelp clump in front of the Echo, its eyes peek over the top (no other family's bush art)"""
    from PIL import ImageDraw
    im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im); g0, g1, g2 = hexrgb('#7ACF8A'), hexrgb('#4FAE6E'), hexrgb('#C8F0A0')
    for i, x in enumerate(range(6, 44, 6)):
        top = 20 + (i * 5) % 7; sw = (1 if (i + sway) % 2 else -1)
        d.polygon([(x - 3, 47), (x + sw, top), (x + 3, 47)], fill=g1 + (255,) if i % 2 else g0 + (255,))
        d.line([(x + sw, top + 3), (x, 44)], fill=g2 + (255,))
    for x, y in ((12, 30), (30, 28), (38, 34)): d.ellipse([x, y, x + 3, y + 3], fill=hexrgb('#FFD86A') + (255,))
    a = np.array(im); op = a[..., 3] > 0; out = a.copy(); pad = np.pad(op, 1); dd = np.zeros_like(op)
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)): dd |= pad[1+dy:1+dy+N, 1+dx:1+dx+N]
    out[dd & ~op] = hexrgb(INK) + (255,)
    return Image.fromarray(out, 'RGBA').copy()
def bubbles():
    from PIL import ImageDraw
    im = Image.new('RGBA', (N, N)); d = ImageDraw.Draw(im)
    for x, y, r in ((5, 10, 2), (9, 4, 1), (4, 30, 1), (42, 40, 2)):
        d.ellipse([x - r - 1, y - r - 1, x + r + 1, y + r + 1], fill=hexrgb('#6AAEE0') + (255,)); d.ellipse([x - r, y - r, x + r, y + r], fill=hexrgb('#E8F8FF') + (255,))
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
            pre = f'tidelings_{lk}_{pal}' if lk else f'tidelings_{pal}'
            for fl in range(4):
                save(H, f'{pre}_f{fl}.png'); save(L_, f'{pre}_f{fl}_light.png'); save(E, f'{pre}_f{fl}_ev.png'); save(S, f'{pre}_f{fl}_sleep.png'); save(Wk, f'{pre}_f{fl}_walk.png'); n += 5
            save(Rn, f'{pre}_run.png'); save(S, f'{pre}_sleep.png'); save(Wk, f'{pre}_walk.png'); n += 3
            for k, im in RF.items():
                save(rc(im), 'run', *( [lk, pal] if lk else [pal] ), f'tidelings_{k}.png'); n += 1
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
def ic_eyes(c, xs, y): [c.r(x, y, x, y+1, INK) for x in xs]
GRIDS = {
 'seahorse': ([
  '......oooo......',
  '.....ossso......',
  '....obbbbboooo..',
  '...obbbbbbbbbbo.',
  '...obbwobbbbbbo.',
  '...obbooboooooo.',
  '...obbbbpbo.....',
  '..ooobbbbbo.....',
  '.offoobbllbo....',
  '.offfobblllo....',
  '.offfobbbllo....',
  '..oooobbbllo....',
  '..oo..obbbo.....',
  '.obbo.obbo......',
  '.obboobbbo......',
  '..obbbbbo.......'], {}),

}
def icon(look):
    c = Ic(); P = PAL[DEFAULT_PAL[look]]
    if look == 'sea_otter':
        c.e(2, 2, 5, 5, P['body']); c.e(10, 2, 13, 5, P['body']); c.e(1, 3, 14, 14, P['body']); c.e(3, 7, 12, 14, P['belly'])
        c.e(3, 5, 6, 8, P['belly']); c.e(9, 5, 12, 8, P['belly']); ic_eyes(c, (5, 10), 7); c.r(7, 10, 8, 10, P['accent']); c.p(7, 12, INK); c.p(8, 12, INK)
        c.p(4, 10, BLUSH); c.p(11, 10, BLUSH); c.p(2, 11, '#FFFFFF'); c.p(13, 11, '#FFFFFF')
    elif look == 'seal':
        c.e(1, 2, 14, 14, P['body']); c.e(4, 7, 11, 13, P['belly']); ic_eyes(c, (4, 11), 5); c.r(7, 8, 8, 8, INK); c.p(7, 11, INK); c.p(8, 11, INK)
        c.p(5, 10, P['accent']); c.p(10, 10, P['accent']); c.p(3, 9, BLUSH); c.p(12, 9, BLUSH)
    elif look == 'dolphin':
        c.poly([(1, 4), (4, 7), (1, 10)], P['body']); c.e(2, 4, 12, 12, P['body']); c.e(7, 2, 10, 6, P['shade']); c.e(4, 8, 11, 12, P['belly'])
        c.e(10, 7, 14, 10, P['belly']); c.e(6, 4, 12, 10, P['body']); c.r(9, 6, 9, 7, INK); c.p(10, 9, BLUSH); c.r(11, 9, 13, 9, P['shade'])
    elif look == 'sea_turtle':
        c.e(1, 3, 11, 13, P['body']); c.r(1, 10, 11, 13, (0,0,0,0)) if False else None
        c.e(3, 5, 6, 8, P['belly']); c.e(6, 5, 9, 8, P['belly']); c.r(1, 10, 11, 11, P['shade'])
        c.e(9, 4, 14, 9, P['fin']); c.p(12, 6, INK); c.p(12, 7, INK); c.p(13, 8, BLUSH); c.e(2, 11, 5, 14, P['fin']); c.e(8, 11, 11, 14, P['fin'])
    elif look == 'penguin':
        c.e(2, 1, 13, 15, P['body']); c.e(4, 4, 7, 8, '#FFFFFF'); c.e(8, 4, 11, 8, '#FFFFFF'); c.e(4, 8, 11, 15, '#FFFFFF')
        ic_eyes(c, (5, 10), 5); c.poly([(6, 8), (9, 8), (7, 10)], '#FFB04A'); c.p(4, 9, BLUSH); c.p(11, 9, BLUSH)
    elif look == 'octopus':
        for x in (1, 4, 7, 10, 13): c.e(x - 1, 10, x + 2, 14, P['body'] if x % 2 else P['shade'])
        c.e(2, 1, 13, 12, P['body']); c.e(4, 3, 6, 5, P['belly']); c.e(10, 3, 11, 4, P['belly']); ic_eyes(c, (5, 10), 6)
        c.p(6, 10, INK); c.p(7, 11, INK); c.p(8, 11, INK); c.p(9, 10, INK); c.p(4, 9, BLUSH); c.p(11, 9, BLUSH)
    elif look == 'hermit_crab':
        sh = HC_SHELLS['coral-crab']
        c.e(0, 7, 8, 15, sh[0]); c.e(1, 3, 6, 8, sh[0]); c.e(2, 0, 5, 3, sh[0]); c.r(1, 11, 7, 12, sh[2]); c.r(2, 6, 5, 6, sh[2])
        c.r(8, 4, 9, 8, P['body']); c.r(12, 4, 13, 8, P['body'])
        c.e(7, 7, 13, 14, P['body']); c.e(9, 10, 12, 14, P['belly']); c.e(12, 8, 15, 12, P['body'])
        c.e(7, 0, 10, 3, '#FFFFFF'); c.e(11, 0, 14, 3, '#FFFFFF')
        im = c.done(); q = im.load()
        for x, y, col in ((9, 2, INK), (9, 1, INK), (13, 2, INK), (13, 1, INK), (10, 11, BLUSH), (2, 9, sh[1]), (3, 4, sh[1])): q[x, y] = hexrgb(col) + (255,)
        return im
    elif look in GRIDS:
        rows, cols = GRIDS[look]; P2 = dict(P); P2.update(cols)
        key = {'b': P2['body'], 's': P2['shade'], 'l': P2['belly'], 'f': P2['fin'], 'h': HC_SHELLS['coral-crab'][0], 'H': HC_SHELLS['coral-crab'][1],
               't': HC_SHELLS['coral-crab'][2], 'w': '#FFFFFF', 'p': BLUSH, 'o': INK}
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch in key and x < 16: c.p(x, y, key[ch])
        return c.im
    return c.done()

if __name__ == '__main__':
    only = sys.argv[1:] or LOOKS; tot = 0
    for lk in only:
        n = build_look(lk); tot += n; print(lk, n, 'files', 'fit', FIT[lk]); save(icon(lk), 'origin', f'{lk}.png')
    print('total', tot)
