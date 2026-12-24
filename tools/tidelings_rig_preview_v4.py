#!/usr/bin/env python3
"""Project Echo - Cloverkin (bramble) & Tidelings (korall) preview sprites (v4; --v3 re-renders v3).

v4: Tideling home row in/on the water (otter floats on its back, seal bobs, hermit crab tiptoes on the
seabed, turtle only swims); WATERLINE notes per frame for the scene front-water layer.

v3: manatee out, hermit crab in; goat keeps soft rounded horns; every Tideling gets a
4-frame game swim loop (otter / seal / penguin swim in games, hermit crab shell-bob drift),
saved as frames/<animal>_swim_48.png (frame 0) + frames/<animal>_swim_strip_48.png (4x48 wide)
and previewed at 12 fps in preview_tidelings_swim_12fps.gif.

Draws one 48x48 home frame per animal (16 total) + 8 swim loops, following the Echo art rules:
  * <= 16 colours per frame (transparent counts as one)
  * never pure #000000; outline / ink is plum #24162c
  * soft, rounded, chibi proportions, blush cheeks, big friendly eyes
  * a small musical note floats near each creature (they sing, never moo/oink)
Frames are upscaled 4x (nearest) into a labelled preview sheet.

Usage:  python3 generate_preview.py [out.png]
Standalone; does not import or modify /workspace/echo-app.
"""
import sys, os, warnings
warnings.filterwarnings("ignore", category=DeprecationWarning)
from PIL import Image, ImageDraw, ImageFont

N = 48
INK = '#24162c'
EYE_W = '#FFFFFF'
BLUSH = '#FF9FB4'
NOTE = '#FFD86A'

def hx(c):
    c = c.lstrip('#'); return tuple(int(c[i:i+2], 16) for i in (0, 2, 4)) + (255,)

class Spr:
    def __init__(s):
        s.im = Image.new('RGBA', (N, N), (0, 0, 0, 0)); s.d = ImageDraw.Draw(s.im)
    def ell(s, x0, y0, x1, y1, c): s.d.ellipse([x0, y0, x1, y1], fill=hx(c))
    def rect(s, x0, y0, x1, y1, c): s.d.rectangle([x0, y0, x1, y1], fill=hx(c))
    def poly(s, pts, c): s.d.polygon(pts, fill=hx(c))
    def px(s, x, y, c):
        if 0 <= x < N and 0 <= y < N: s.im.putpixel((x, y), hx(c))
    def line(s, pts, c, w=1): s.d.line(pts, fill=hx(c), width=w)
    def outline(s):
        """1px plum ink around every opaque region (4-neighbour)."""
        src = s.im.copy(); a = src.load(); o = s.im.load()
        for y in range(N):
            for x in range(N):
                if a[x, y][3] == 0:
                    for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
                        X, Y = x+dx, y+dy
                        if 0 <= X < N and 0 <= Y < N and a[X, Y][3] and a[X, Y][:3] != hx(INK)[:3]:
                            o[x, y] = hx(INK); break
    def eye(s, x, y, big=True):
        s.rect(x, y, x+1, y+2 if big else y+1, INK); s.px(x, y, EYE_W)
    def blush(s, x, y): s.rect(x, y, x+1, y, BLUSH)
    def note(s, x, y):
        s.rect(x, y+3, x+1, y+4, NOTE); s.rect(x+2, y, x+2, y+4, NOTE); s.px(x+3, y, NOTE); s.px(x+3, y+1, NOTE)
    def smile(s, x, y): s.px(x, y, INK); s.px(x+1, y+1, INK); s.px(x+2, y, INK)

# ---------- generic chibi quadruped (side view, facing right) ----------
def quad(s, body, shade, belly, hoof, head_dx=0, leg_len=6, chubby=0):
    by = 40 - leg_len
    for lx in (12, 17, 26, 31):                         # legs
        s.rect(lx, by-2, lx+3, 40, shade if lx in (17, 31) else body)
        s.rect(lx, 39, lx+3, 41, hoof)
    s.ell(8-chubby, by-14-chubby, 37+chubby, by+2, body)  # body
    s.ell(14, by-6, 32, by+2, belly)
    s.ell(25+head_dx, 8, 43+head_dx, 26, body)           # head
    return by

def face(s, hx_=0, snout=None, nose=INK, eye_y=15):
    s.eye(35+hx_, eye_y); s.blush(37+hx_, eye_y+4)
    if snout: s.ell(37+hx_, eye_y+3, 45+hx_, eye_y+9, snout)
    s.px(43+hx_, eye_y+5, nose); s.smile(39+hx_, eye_y+7)

# ---------- Cloverkin ----------
def lamb(s):
    W, Sh, F = '#FFF6EC', '#E8D8CC', '#F2C9B0'
    by = quad(s, W, Sh, '#FFFFFF', '#8A5A62', chubby=2)
    for cx, cy in ((10, by-12), (16, by-15), (23, by-15), (30, by-13), (35, by-8), (9, by-4)):
        s.ell(cx-4, cy-3, cx+4, cy+3, W)               # fluffy bumps
    s.ell(26, 6, 42, 14, W)                             # wool tuft
    s.ell(28, 11, 43, 26, F); s.ell(24, 14, 30, 18, F)  # face + ear
    face(s, snout='#F8DCC8', nose='#C86A7A')
    s.note(4, 4)

def piglet(s):
    P, Sh = '#FFB8C8', '#F090A8'
    by = quad(s, P, Sh, '#FFD0DC', '#C8687E', leg_len=5, chubby=1)
    s.poly([(28, 10), (31, 3), (35, 9)], P); s.poly([(35, 9), (40, 3), (41, 10)], Sh)
    s.ell(38, 16, 46, 23, '#FF98B0'); s.px(41, 19, '#C8687E'); s.px(43, 19, '#C8687E')
    s.eye(35, 14); s.blush(34, 19); s.smile(38, 23)
    s.line([(7, by-8), (4, by-10), (5, by-13)], Sh)    # curly tail
    s.note(4, 2)



def goat(s):
    G, Sh = '#F2EEE6', '#D8D0C4'
    by = quad(s, G, Sh, '#FFFFFF', '#6A5A60', leg_len=7)
    # v3 (Daniel): goat KEEPS its horns - short, thick, softly curved back, round blunt tips (never sharp)
    Ho, HoS = '#C8B49A', '#E0D4C0'
    chain(s, bez((36, 10), (36, 4), (32, 3), 6), [2.1, 2.0, 1.9, 1.8, 1.8, 1.8], HoS, ink=True)   # far horn
    chain(s, bez((31, 11), (30, 4), (26, 4), 6), [2.3, 2.2, 2.1, 2.0, 1.9, 1.9], Ho, ink=True)    # near horn
    s.px(29, 7, HoS); s.px(30, 9, HoS)                                                           # soft ridge marks
    s.ell(22, 13, 29, 17, G)
    face(s, snout='#F8E6E0', nose='#C86A7A')
    s.poly([(38, 25), (41, 25), (39, 30)], '#E0D4C0')    # little beard
    s.poly([(8, by-12), (5, by-17), (10, by-13)], G)
    s.note(4, 4)


def donkey(s):
    G, Sh, L = '#A8A0B8', '#8A82A0', '#E8E2EE'
    by = quad(s, G, Sh, L, '#4A3A58', leg_len=7)
    s.ell(26, 0, 31, 14, G); s.ell(27, 2, 30, 11, '#FFC4D4')
    s.ell(33, 0, 38, 14, Sh)
    s.rect(24, 8, 26, 14, '#4A3A58')                     # mane tuft
    face(s, snout=L, nose='#6A5A78')
    s.line([(8, by-10), (4, by-3)], G); s.ell(2, by-4, 6, by, '#4A3A58')
    s.note(4, 2)

def alpaca(s):
    C, Sh = '#FFE6C8', '#EBCBA4'
    by = quad(s, C, Sh, '#FFF4E4', '#7A5A52', leg_len=8, chubby=1)
    s.ell(26, 10, 38, 30, C)                             # long fluffy neck
    s.ell(26, 2, 42, 16, C); s.ell(27, 0, 38, 7, '#FFF4E4')  # head + topknot
    s.poly([(28, 4), (29, -1), (31, 3)], Sh); s.poly([(35, 3), (37, -1), (38, 4)], Sh)
    s.eye(35, 8); s.blush(37, 12); s.ell(38, 9, 45, 15, '#FFF4E4'); s.px(43, 11, '#C86A7A'); s.smile(39, 13)
    s.rect(29, 20, 37, 22, '#9FD8F0'); s.rect(29, 21, 37, 21, '#FF9FB4')  # scarf
    s.note(4, 4)

# ---------- Tidelings ----------

def penguin(s):
    B, W, O = '#4A4A78', '#FFFFFF', '#FFB04A'
    s.ell(12, 6, 36, 42, B); s.ell(17, 16, 34, 41, W)
    s.ell(9, 18, 15, 32, B); s.ell(33, 18, 39, 32, B)     # flippers
    s.rect(15, 41, 21, 43, O); s.rect(27, 41, 33, 43, O)
    s.poly([(23, 15), (27, 15), (25, 19)], O)
    s.ell(17, 9, 22, 15, W); s.ell(28, 9, 33, 15, W)
    s.eye(19, 11); s.eye(29, 11); s.blush(17, 17); s.blush(31, 17)
    s.note(38, 2)

def octopus(s):
    P, Sh, Sp = '#C8A0F4', '#A47ED8', '#F0DCFF'
    for i, x in enumerate(range(6, 40, 6)):               # curly arms
        s.ell(x, 28, x+6, 42, Sh if i % 2 else P)
        s.ell(x+1 + (2 if i % 2 else -2), 38, x+7 + (2 if i % 2 else -2), 44, P)
    s.ell(8, 4, 40, 34, P)
    s.ell(14, 8, 20, 13, Sp); s.ell(30, 6, 34, 10, Sp)
    s.eye(17, 19); s.eye(29, 19); s.blush(14, 24); s.blush(32, 24); s.smile(22, 26)
    s.note(40, 2)



# ---------- extra helpers ----------
def ell_o(s, x0, y0, x1, y1, c):
    """Filled ellipse with its own plum ink rim (keeps overlapping parts readable)."""
    s.ell(x0-1, y0-1, x1+1, y1+1, INK); s.ell(x0, y0, x1, y1, c)

def bez(p0, p1, p2, n):
    out = []
    for i in range(n):
        t = i/(n-1)
        out.append(((1-t)**2*p0[0] + 2*(1-t)*t*p1[0] + t*t*p2[0],
                    (1-t)**2*p0[1] + 2*(1-t)*t*p1[1] + t*t*p2[1]))
    return out

def chain(s, pts, radii, c, dy=0, ink=False, dx=0):
    for (x, y), r in zip(pts, radii):
        if ink: s.ell(round(x-r-1+dx), round(y-r-1+dy), round(x+r+1+dx), round(y+r+1+dy), INK)
    for (x, y), r in zip(pts, radii):
        s.ell(round(x-r+dx), round(y-r+dy), round(x+r+dx), round(y+r+dy), c)

def lerp(a, b, n): return [a + (b-a)*i/(n-1) for i in range(n)]



# ---------- Cloverkin (reworked) ----------
def pony(s):
    """Stocky pony: short legs, round belly, short neck, fluffy flaxen mane + forelock."""
    B, Sh, L, M, M2, H = '#D9A070', '#B97C54', '#F0C8A0', '#FFF0C8', '#F2D49A', '#5A3C48'
    for lx in (11, 16, 26, 31):
        s.rect(lx, 32, lx+4, 40, Sh if lx in (16, 31) else B); s.rect(lx, 39, lx+4, 41, H)
    s.ell(5, 18, 39, 38, B); s.ell(12, 28, 32, 38, L)          # round tummy
    s.ell(2, 16, 11, 34, M); s.ell(4, 22, 9, 36, M2)           # fluffy tail
    s.ell(25, 12, 37, 30, B)                                   # short thick neck
    ell_o(s, 27, 5, 43, 21, B)                                 # round head
    s.ell(36, 12, 46, 21, L)                                   # soft muzzle
    s.poly([(29, 7), (29, 1), (33, 5)], B); s.px(30, 4, '#FFC4BC')
    for cx, cy in ((25, 8), (23, 13), (23, 18), (24, 23)):     # fluffy mane
        s.ell(cx-3, cy-3, cx+3, cy+3, M)
    s.ell(22, 14, 25, 20, M2)
    s.ell(30, 2, 37, 9, M); s.ell(33, 4, 38, 10, M2)           # forelock
    s.eye(37, 10); s.blush(38, 15); s.px(44, 15, INK); s.smile(40, 18)
    s.note(4, 2)

def highland_cow(s):
    """Highland calf: ginger shaggy coat, fringe over eyes, small curved cream horns."""
    G, Sh, L, Ho, Sn, H = '#E8945A', '#C8703E', '#F6C08A', '#FFF0D0', '#F8B8A8', '#6A4A52'
    for lx in (12, 17, 26, 31):
        s.rect(lx, 33, lx+3, 40, Sh if lx in (17, 31) else G); s.rect(lx, 39, lx+3, 41, H)
    s.ell(6, 16, 38, 36, G)
    for x in range(7, 37, 4):                                 # shaggy hem
        s.poly([(x, 32), (x+4, 32), (x+2, 37)], G if x % 8 else Sh)
    for x, y in ((12, 21), (18, 19), (24, 21), (14, 27), (22, 27), (30, 25)):
        s.line([(x, y), (x+1, y+3)], Sh)                       # shag strands
    s.poly([(7, 22), (2, 28), (4, 33), (7, 28)], G); s.ell(1, 30, 6, 36, Sh)  # tail tuft
    s.poly([(29, 12), (24, 9), (23, 4), (26, 7), (31, 10)], Ho)    # horns
    s.poly([(40, 12), (45, 9), (46, 4), (43, 7), (38, 10)], Ho)
    ell_o(s, 26, 9, 43, 27, G)
    s.poly([(24, 14), (21, 17), (27, 17)], G)                  # ear
    s.ell(36, 19, 46, 28, Sn); s.px(40, 22, '#C86A7A'); s.px(43, 22, '#C86A7A')
    s.eye(33, 17, big=False); s.eye(38, 17, big=False)         # peeking eyes
    s.ell(27, 8, 42, 16, L)                                    # fringe
    for x in range(28, 42, 3):
        s.poly([(x, 15), (x+3, 15), (x+1, 18)], L)
    s.line([(30, 10), (31, 14)], Sh); s.line([(36, 9), (36, 13)], Sh)
    s.blush(32, 21); s.smile(39, 25)
    s.note(3, 4)

def bunny(s):
    """Sitting bunny: round fluffy body, tall ears with inner pink, cotton tail."""
    W, Sh, In, Wt = '#F4E8FF', '#D8C6EE', '#FFB8CC', '#FFFFFF'
    s.ell(5, 32, 14, 41, Wt)                                   # cotton tail
    s.ell(8, 22, 34, 44, W)                                    # round body
    s.ell(10, 34, 24, 44, Sh)                                  # haunch
    s.ell(12, 36, 22, 43, W)
    s.ell(22, 39, 34, 44, Sh); s.ell(23, 39, 33, 43, W)        # front paw
    ell_o(s, 30, 3, 35, 19, Sh); s.ell(31, 6, 34, 16, In)      # back ear
    ell_o(s, 23, 2, 29, 19, W); s.ell(25, 5, 28, 16, In)       # front ear
    ell_o(s, 19, 12, 41, 33, W)                                # head
    s.ell(29, 23, 40, 32, Wt)                                  # muzzle puff
    s.eye(31, 19); s.px(31, 20, INK)
    s.blush(28, 25); s.px(39, 24, '#FF8AA8'); s.px(38, 24, '#FF8AA8')
    s.smile(36, 27)
    s.note(40, 2)

# ---------- Tidelings (reworked + new) ----------
def sea_otter(s):
    """Standing otter on the beach: round ears, pale face & chest, whiskers, shell, long tail."""
    B, Sh, L, N_, Shl = '#A8744E', '#86583E', '#F6E2C8', '#5A3C48', '#FFB4A0'
    s.poly([(16, 36), (4, 40), (1, 37), (4, 35), (14, 32)], Sh)   # long tail
    s.ell(0, 34, 6, 40, Sh)
    s.rect(15, 38, 20, 42, N_); s.rect(27, 38, 32, 42, N_)        # feet
    ell_o(s, 12, 18, 35, 41, B)                                   # body
    s.ell(17, 21, 30, 39, L)                                      # pale chest
    ell_o(s, 11, 7, 15, 11, B); ell_o(s, 32, 7, 36, 11, B)        # round ears
    s.px(13, 9, N_); s.px(34, 9, N_)
    ell_o(s, 12, 5, 35, 25, B)                                    # head
    s.ell(16, 13, 31, 25, L)                                      # pale face
    s.ell(15, 9, 20, 14, L); s.ell(27, 9, 32, 14, L)              # brows
    s.eye(18, 13); s.eye(28, 13)
    s.rect(22, 17, 25, 18, N_); s.smile(22, 20)
    for y in (18, 20):                                            # whiskers
        s.line([(13, y), (17, y+1)], '#FFFFFF'); s.line([(30, y+1), (34, y)], '#FFFFFF')
    s.blush(17, 19); s.blush(29, 19)
    s.ell(19, 26, 28, 32, Shl); s.line([(23, 26), (23, 31)], '#F08C7A')   # shell
    s.line([(20, 28), (22, 31)], '#F08C7A'); s.line([(26, 28), (24, 31)], '#F08C7A')
    s.ell(15, 26, 20, 31, B); s.ell(27, 26, 32, 31, B)            # paws hugging shell
    s.note(38, 2)

def seal(s):
    G, L = '#C8D2E8', '#EEF2FA'
    s.ell(4, 22, 40, 41, G); s.ell(10, 30, 34, 41, L)
    s.poly([(2, 32), (-2, 26), (8, 30)], G); s.poly([(2, 34), (-2, 40), (8, 36)], G)
    s.ell(26, 12, 44, 30, G); s.ell(36, 20, 46, 28, L)
    s.ell(20, 32, 28, 38, '#A8B4D0')
    s.eye(34, 17); s.px(44, 22, INK); s.smile(40, 25); s.blush(35, 22)
    for y in (22, 24): s.px(46, y, '#8A82A0')
    s.note(4, 4)

def dolphin(s):
    """Curved leaping dolphin: rounded melon, short beak, small rounded dorsal, smile."""
    B, Sh, L = '#8FC8F4', '#6AAEE0', '#E8F6FF'
    path = bez((34, 20), (19, 12), (9, 30), 16)
    radii = lerp(9, 2.2, 16)
    s.ell(17, 9, 24, 17, Sh)                                      # rounded dorsal
    s.poly([(10, 29), (2, 26), (5, 32), (3, 39), (11, 33)], B)     # flukes
    chain(s, path, radii, B, ink=True)
    chain(s, path[:12], [r*0.55 for r in radii[:12]], L, dy=4)    # pale belly
    s.ell(38, 19, 47, 26, L); s.line([(39, 23), (46, 23)], Sh)    # short beak
    s.poly([(24, 25), (20, 33), (28, 27)], Sh)                    # flipper
    s.ell(28, 11, 40, 22, B)                                      # round melon
    s.eye(34, 15); s.blush(35, 20); s.smile(41, 24)
    s.note(4, 4)

def sea_turtle(s):
    """Swimming turtle: tall dome shell with plate pattern, round head, paddle flippers."""
    S, Sh, P, K, K2 = '#7ACF9A', '#4FAE7E', '#BFE8A0', '#D8F4B0', '#A8D888'
    s.ell(4, 10, 36, 44, INK); s.ell(5, 11, 35, 43, S)            # dome
    s.d.rectangle([3, 31, 37, 45], fill=(0, 0, 0, 0))             # flatten the bottom
    for cx, cy, r in ((20, 20, 5), (11, 25, 3), (29, 25, 3), (13, 16, 3), (27, 16, 3)):
        s.ell(cx-r-1, cy-r-1, cx+r+1, cy+r+1, Sh); s.ell(cx-r, cy-r, cx+r, cy+r, P)
    s.rect(3, 28, 37, 32, INK); s.rect(4, 29, 36, 31, Sh); s.rect(5, 30, 35, 30, P)   # rim
    s.poly([(12, 32), (5, 35), (1, 39), (5, 41), (15, 34)], K2)   # back flipper
    s.poly([(25, 32), (34, 36), (42, 41), (36, 42), (26, 36)], K)  # front paddle
    ell_o(s, 33, 15, 46, 28, K)                                   # round head
    s.eye(40, 19); s.blush(41, 23); s.smile(42, 25)
    s.note(4, 2)

def seahorse(s):
    """Upright pastel seahorse: crest, short tube snout, little dorsal fin, curled tail."""
    B, Sh, L, F, F2 = '#FFC8A8', '#F2A07E', '#FFE8D8', '#B8E8F0', '#94CCE6'
    s.ell(13, 20, 22, 32, INK); s.ell(14, 21, 22, 31, F)           # dorsal fin (back)
    s.line([(16, 23), (17, 30)], F2); s.line([(19, 22), (20, 30)], F2)
    body = bez((23, 15), (35, 25), (22, 35), 12)
    tail = [(19, 37), (16, 39), (15, 41), (17, 42), (20, 42), (22, 41), (21, 39)]   # ends at y<=45: 2px bob headroom
    chain(s, body + tail, lerp(6, 3.5, 12) + [3, 2.6, 2.3, 2, 1.8, 1.5, 1.2], B, ink=True)
    chain(s, body[3:10], lerp(3, 2, 7), L, dx=2)                  # pale tummy
    for y in (22, 26, 30): s.line([(28, y), (31, y)], Sh)          # tummy rings
    s.ell(28, 8, 37, 14, INK); s.ell(29, 9, 37, 13, B)            # short tube snout
    s.ell(35, 8, 39, 14, INK); s.ell(36, 9, 39, 13, B); s.px(38, 11, Sh)
    for x in (20, 24, 28): ell_o(s, x-2, 1, x+1, 5, Sh)           # crest coronet
    ell_o(s, 17, 3, 31, 17, B)                                    # head
    s.eye(25, 8); s.blush(26, 13)
    s.note(4, 4)

# ---------- v3: hermit crab (new Tideling) ----------
# Default look "Coral Swirl". The SHELL is the hermit crab's look variant (see proposal §2): only the 3 shell
# colours swap; the body uses the Tideling palette roles (body / shade / belly).
HC_BODY, HC_SH, HC_L = '#FFB59A', '#F28C70', '#FFE2D2'
HC_SHELL = ('#FF8FB8', '#E06A9A', '#FFF0C8')        # shell, shell shade (spiral), shell stripe

def hc_shell(s, ox, oy, shell=HC_SHELL, flip=False):
    """Turret (whelk) shell: 4 stacked whorls shrinking up-left to a ROUNDED apex, cream stripe on each whorl.
    (ox, oy) = centre of the big opening whorl. A turret shape keeps it a hermit crab, not a snail."""
    S1, S2, ST = shell
    whorls = [(0, 0, 11), (-8, -9, 7), (-13, -15, 4.5), (-16, -19, 2.6)]
    for dx, dy, r in whorls[::-1]:
        x, y = ox + dx, oy + dy
        s.ell(round(x-r-1), round(y-r-1), round(x+r+1), round(y+r+1), INK)
    for n, (dx, dy, r) in enumerate(whorls[::-1]):
        x, y = ox + dx, oy + dy
        s.ell(round(x-r), round(y-r), round(x+r), round(y+r), S1)
        if r > 3:                                     # stripe band + shade crease where whorls meet
            s.ell(round(x-r*.75), round(y+r*.15), round(x+r*.55), round(y+r*.55), ST)
            s.line([(round(x-r*.6), round(y-r*.75)), (round(x+r*.4), round(y-r*.85))], S2)
    for dx, dy, r in whorls[:3]:                      # spiral seam: shade arc on the upper-left edge of each whorl
        x, y = ox + dx, oy + dy
        s.d.arc([round(x-r+1), round(y-r+1), round(x+r-1), round(y+r-1)], 190, 290, fill=hx(S2), width=1)
    s.ell(ox-6, oy+1, ox+5, oy+8, S2)                 # shade under the opening lip
    s.ell(ox-3, oy-6, ox+1, oy-3, ST)                 # little shine

def hc_eye(s, x, y):
    """Eye on a short, soft stalk: white ball, plum pupil, sparkle."""
    ell_o(s, x, y, x+5, y+5, EYE_W); s.rect(x+2, y+2, x+3, y+4, INK); s.px(x+2, y+2, EYE_W)

def hc_leg(s, x, y, dx, c):
    """Soft bent crab leg with a round foot (no points)."""
    s.line([(x, y), (x+dx, y+3), (x+dx-1, y+6)], c, 2); s.ell(x+dx-2, y+5, x+dx, y+7, c)

def hermit_crab(s, k=0):
    """Home: scuttle-walk on the beach. Turret shell, round coral body, short eye stalks, big round mitten claw."""
    B, Sh, L = HC_BODY, HC_SH, HC_L
    lg = (0, 1, 0, -1)[k % 4]
    for i, x in enumerate((20, 26, 32)):            # 3 visible walking legs (scuttle phase)
        hc_leg(s, x, 33, (2 + lg) if i % 2 else (2 - lg), Sh)
    hc_shell(s, 18, 27)
    ell_o(s, 24, 19, 40, 37, B); s.ell(28, 28, 38, 36, L)          # round soft body + pale tummy
    s.rect(30, 13, 31, 20, B); s.rect(35, 12, 36, 20, B)           # short stalks
    hc_eye(s, 27, 8); hc_eye(s, 33, 7)
    ell_o(s, 34, 31, 40, 37, Sh)                                   # small back mitten
    ell_o(s, 37, 22, 46, 33, B); ell_o(s, 36, 20, 41, 26, B)       # big front MITTEN claw: round, thumb bump, no gap
    s.ell(39, 24, 44, 31, L)
    s.blush(30, 27); s.smile(33, 30)
    s.note(41, 2)

def hermit_crab_drift(s, k=0):
    """Game: shell-bob drift. Leans back on its shell like a little float, legs paddle below, mittens out front."""
    B, Sh, L = HC_BODY, HC_SH, HC_L
    lg = (0, 1, 2, 1)[k % 4]
    for i, x in enumerate((18, 23, 28, 33)):        # 4 paddling legs, alternating
        o = lg if i % 2 else 2-lg
        hc_leg(s, x, 33, o - 1, Sh)
    hc_shell(s, 20, 23)
    ell_o(s, 22, 18, 40, 36, B); s.ell(26, 27, 38, 35, L)
    s.rect(32, 12, 33, 19, B); s.rect(37, 12, 38, 19, B)
    hc_eye(s, 29, 7); hc_eye(s, 35, 7)
    m = k % 2
    ell_o(s, 38, 21 + m, 46, 30 + m, B); s.ell(40, 23 + m, 44, 28 + m, L)   # mittens paddle
    ell_o(s, 36, 29 - m, 42, 35 - m, Sh)
    s.blush(29, 26); s.smile(33, 29)
    s.note(41, 38)

# ---------- v3: game swim frames (4-frame loops, 12 fps, facing right) ----------
BOB = (0, -1, 0, 1)                                  # whole-pixel bob applied after drawing
BOB_BASE = {'seahorse': 1, 'hermit_crab': 1}                           # crest touches y=1: nudge down so the up-bob never clips

def sea_otter_swim(s, k=0):
    """Otter swims belly-down: long body, tail trailing, paws paddling, pale face + whiskers."""
    B, Sh, L, N_ = '#A8744E', '#86583E', '#F6E2C8', '#5A3C48'
    w = (0, -1, 0, 1)[k]
    chain(s, lerp_pts((13, 27), (2, 24 + w), 6), lerp(3.2, 1.6, 6), Sh, ink=True)    # long tail
    s.ell(7, 29 - w, 13, 34 - w, N_)                                                   # back foot kick
    ell_o(s, 9, 19, 36, 34, B); s.ell(14, 28, 33, 34, L)                               # body + pale chest
    ell_o(s, 28, 8, 32, 12, B); ell_o(s, 40, 8, 44, 12, B)                             # round ears
    s.px(30, 10, N_); s.px(42, 10, N_)
    ell_o(s, 27, 9, 46, 28, B); s.ell(30, 16, 46, 28, L)                               # head + pale face
    s.eye(34, 15); s.eye(40, 15)
    s.rect(43, 20, 45, 21, N_); s.smile(40, 23)
    s.line([(31, 21), (27, 22)], EYE_W); s.line([(31, 23), (27, 25)], EYE_W)           # whiskers
    s.blush(33, 20)
    px_ = (0, 2, 4, 2)[k]
    s.ell(22 + px_, 31, 28 + px_, 37, B); s.ell(30 - px_, 31, 35 - px_, 36, Sh)        # paddling front paws
    s.note(3, 3)

def seal_swim(s, k=0):
    G, L, Sh = '#C8D2E8', '#EEF2FA', '#A8B4D0'
    w = (0, -2, 0, 2)[k]
    s.poly([(10, 24), (0, 17 + w), (3, 25), (0, 33 - w), (10, 29)], G)                # forked rear flippers
    ell_o(s, 6, 16, 40, 34, G); s.ell(12, 26, 36, 34, L)                               # streamlined body
    ell_o(s, 29, 11, 46, 29, G); s.ell(37, 19, 47, 28, L)                              # head + muzzle
    f = (0, 1, 2, 1)[k]
    s.poly([(24, 29), (17 - f, 37 + f), (22, 38), (28, 31)], Sh)                       # front flipper sweep
    s.eye(36, 16); s.px(45, 21, INK); s.smile(41, 24); s.blush(37, 21)
    for y in (21, 23): s.px(47, y, '#8A82A0')
    s.note(4, 3)

def penguin_swim(s, k=0):
    """Penguin swims like a little torpedo: belly down, flippers sweeping, feet trailing."""
    B, Sh, W, O = '#4A4A78', '#38385E', '#FFFFFF', '#FFB04A'
    f = (0, 1, 2, 1)[k]
    s.rect(1, 21 + f // 2, 8, 24 + f // 2, O); s.rect(1, 27 - f // 2, 8, 30 - f // 2, O)   # trailing feet
    ell_o(s, 5, 13, 41, 36, B); s.ell(10, 24, 40, 36, W)                               # torpedo body + white belly
    s.ell(31, 14, 39, 22, W)                                                           # face patch
    s.eye(34, 16); s.blush(36, 21)
    s.poly([(41, 21), (47, 24), (41, 26)], O)                                          # beak
    s.poly([(26, 20 + f), (13, 25 + 2 * f), (15, 28 + f), (27, 25)], Sh)               # flipper stroke
    s.note(4, 2)

def dolphin_swim(s, k=0):
    B, Sh, L = '#8FC8F4', '#6AAEE0', '#E8F6FF'
    fw = (0, -2, 0, 2)[k]
    path = bez((34, 20), (20, 16), (8, 23 + fw // 2), 16)
    radii = lerp(9, 2.2, 16)
    s.ell(19, 8, 26, 16, Sh)                                                           # small rounded dorsal
    s.poly([(10, 22 + fw // 2), (1, 16 + fw), (4, 23 + fw // 2), (1, 30 + fw), (10, 25 + fw // 2)], B)   # flukes
    chain(s, path, radii, B, ink=True)
    chain(s, path[:12], [r * .55 for r in radii[:12]], L, dy=4)
    s.ell(38, 19, 47, 26, L); s.line([(39, 23), (46, 23)], Sh)
    s.poly([(26, 25), (21, 33 - fw // 2), (30, 27)], Sh)
    s.ell(28, 11, 40, 22, B)
    s.eye(34, 15); s.blush(35, 20); s.smile(41, 24)
    s.note(4, 3)

def sea_turtle_swim(s, k=0):
    """sea_turtle home frame is already a swim pose; the loop sweeps the paddle flippers."""
    S, Sh, P, K, K2 = '#7ACF9A', '#4FAE7E', '#BFE8A0', '#D8F4B0', '#A8D888'
    s.ell(4, 10, 36, 44, INK); s.ell(5, 11, 35, 43, S)
    s.d.rectangle([3, 31, 37, 45], fill=(0, 0, 0, 0))
    for cx, cy, r in ((20, 20, 5), (11, 25, 3), (29, 25, 3), (13, 16, 3), (27, 16, 3)):
        s.ell(cx-r-1, cy-r-1, cx+r+1, cy+r+1, Sh); s.ell(cx-r, cy-r, cx+r, cy+r, P)
    s.rect(3, 28, 37, 32, INK); s.rect(4, 29, 36, 31, Sh); s.rect(5, 30, 35, 30, P)
    ty = (41, 38, 35, 38)[k]; by_ = (39, 41, 42, 41)[k]
    s.poly([(12, 32), (5, 35), (1, by_ - 2), (5, by_), (15, 34)], K2)
    s.poly([(25, 32), (34, 34), (43, ty), (37, ty + 2), (26, 36)], K)
    ell_o(s, 33, 15, 46, 28, K)
    s.eye(40, 19); s.blush(41, 23); s.smile(42, 25)
    s.note(4, 2)

def octopus_swim(s, k=0):
    """Arm-pulse swim: round head leads up-right, curly arms stream behind (no suckers, no ink)."""
    P, Sh, Sp = '#C8A0F4', '#A47ED8', '#F0DCFF'
    sp = (0, 2, 3, 2)[k]                              # arms open / close (pulse)
    for i, (ex, ey) in enumerate(((3, 22 - sp), (2, 29), (4, 36 + sp), (9, 40 + sp // 2), (16, 42))):
        pts = bez((26, 30), (16 + i, 30 + i), (ex, ey), 7)
        chain(s, pts, lerp(4, 1.8, 7), Sh if i % 2 else P)
    ell_o(s, 16, 4, 44, 32, P)
    s.ell(21, 8, 27, 13, Sp); s.ell(36, 6, 40, 10, Sp)
    s.eye(28, 17); s.eye(37, 17); s.blush(25, 22); s.blush(39, 22); s.smile(31, 24)
    s.note(4, 3)

def seahorse_swim(s, k=0):
    """Swim: same upright seahorse, tail streams back instead of curling, dorsal fin flutters."""
    B, Sh, L, F, F2 = '#FFC8A8', '#F2A07E', '#FFE8D8', '#B8E8F0', '#94CCE6'
    fl = (0, 1, 2, 1)[k]
    s.ell(12 - fl, 20, 22, 32, INK); s.ell(13 - fl, 21, 22, 31, F)
    s.line([(16 - fl, 23), (17, 30)], F2); s.line([(19 - fl // 2, 22), (20, 30)], F2)
    body = bez((23, 15), (35, 25), (22, 35), 12)
    tw = (0, 1, 0, -1)[k]
    tail = [(19, 37), (16, 39), (13, 40 + tw), (10, 40 + tw), (8, 39 + tw), (7, 37 + tw), (8, 35 + tw)]
    chain(s, body + tail, lerp(6, 3.5, 12) + [3, 2.6, 2.3, 2, 1.8, 1.5, 1.2], B, ink=True)
    chain(s, body[3:10], lerp(3, 2, 7), L, dx=2)
    for y in (22, 26, 30): s.line([(28, y), (31, y)], Sh)
    s.ell(28, 8, 37, 14, INK); s.ell(29, 9, 37, 13, B)
    s.ell(35, 8, 39, 14, INK); s.ell(36, 9, 39, 13, B); s.px(38, 11, Sh)
    for x in (20, 24, 28): ell_o(s, x-2, 1, x+1, 5, Sh)
    ell_o(s, 17, 3, 31, 17, B)
    s.eye(25, 8); s.blush(26, 13)
    s.note(40, 30)


# ---------- v4 (Daniel, 2026-10-25): in-water home poses ----------
# Only the otter and the penguin may be shown out of the water. The otter's home pose floats on its back;
# seal, dolphin, octopus, seahorse and hermit crab are always in/on the water; the sea turtle is only ever swimming.
# Water stays a SCENE layer: each in-water frame carries a WATERLINE note (y in frame px) for the scene's front water
# layer (L4 fg), never baked into the sprite. None = fully underwater / shore.
WATERLINE = {'sea_otter_float': 30, 'seal_bob': 30, 'dolphin': None, 'sea_turtle': None, 'penguin': None,
             'octopus': None, 'seahorse': None, 'hermit_crab_tiptoe': None}
HOME_CTX = {'sea_otter_float': 'surface', 'seal_bob': 'surface', 'dolphin': 'underwater', 'sea_turtle': 'underwater',
            'penguin': 'shore', 'octopus': 'underwater', 'seahorse': 'underwater', 'hermit_crab_tiptoe': 'seabed'}

def sea_otter_float(s, k=0):
    """Otter floats on its back (home + dialogue pose): pale tummy up, shell held on its chest, feet up, head resting back."""
    B, Sh, L, N_, Shl, Sr = '#A8744E', '#86583E', '#F6E2C8', '#5A3C48', '#FFB4A0', '#F08C7A'
    chain(s, lerp_pts((10, 31), (1, 34), 6), lerp(3.2, 1.6, 6), Sh, ink=True)        # tail trails on the water
    ell_o(s, 4, 16, 8, 21, Sh); ell_o(s, 8, 14, 12, 19, Sh); s.px(6, 17, N_); s.px(10, 15, N_)   # little feet up
    ell_o(s, 5, 19, 37, 37, B); s.ell(9, 19, 33, 28, L)                               # body, pale tummy on top
    ell_o(s, 15, 12, 26, 21, Shl)                                                     # shell on its chest
    s.line([(20, 13), (20, 20)], Sr); s.line([(17, 15), (19, 19)], Sr); s.line([(24, 15), (22, 19)], Sr)
    s.ell(12, 16, 17, 22, B); s.ell(24, 16, 29, 22, B)                                # paws hugging the shell
    ell_o(s, 29, 8, 33, 12, B); ell_o(s, 40, 7, 44, 11, B)                            # round ears
    s.px(31, 10, N_); s.px(42, 9, N_)
    ell_o(s, 28, 9, 46, 28, B); s.ell(31, 15, 46, 28, L)                              # head resting back + pale face
    s.eye(34, 15); s.eye(40, 14)
    s.rect(43, 19, 45, 20, N_); s.smile(40, 22); s.blush(33, 20)
    s.line([(31, 22), (28, 23)], EYE_W); s.line([(31, 24), (28, 26)], EYE_W)          # whiskers
    s.note(2, 2)

def seal_bob(s, k=0):
    """Seal bobbing upright at the surface: head and shoulders above the waterline, flippers out at the water."""
    G, L, Sh, Wd = '#C8D2E8', '#EEF2FA', '#A8B4D0', '#8A82A0'
    s.poly([(12, 28), (2, 32), (5, 37), (14, 34)], G)                                 # flippers at the waterline
    s.poly([(36, 28), (46, 32), (43, 37), (34, 34)], Sh)
    s.ell(9, 15, 39, 47, G); s.ell(15, 26, 33, 47, L)                                 # chubby body, pale front (no neck seam)
    s.ell(12, 3, 36, 26, G)                                                           # round head flows into the body
    s.ell(19, 13, 33, 23, L)                                                          # muzzle
    s.eye(18, 10); s.eye(30, 10)
    s.rect(25, 14, 27, 15, INK); s.smile(24, 18)
    s.blush(16, 16); s.blush(32, 16)
    for x in (21, 31): s.px(x, 17, Wd); s.px(x - 1, 19, Wd)                          # whisker dots
    s.note(40, 2)

def hermit_crab_tiptoe(s, k=0):
    """In-water home pose: tiptoeing on the shallow seabed, shell up, one mitten waving. No dry-sand scuttle."""
    B, Sh, L = HC_BODY, HC_SH, HC_L
    U = 3                                                                             # lift: stands tall on tiptoes
    for i, x in enumerate((19, 25, 31)):
        o = 1 if i % 2 else -1
        s.line([(x, 32 - U), (x + 3 + o, 37), (x + 2 + o, 42)], Sh, 2)               # bent tiptoe legs
        s.ell(x + 1 + o, 41, x + 3 + o, 43, Sh)                                       # round tips
    hc_shell(s, 18, 27 - U)
    ell_o(s, 24, 19 - U, 40, 37 - U, B); s.ell(28, 28 - U, 38, 36 - U, L)
    s.rect(30, 13 - U, 31, 20 - U, B); s.rect(35, 12 - U, 36, 20 - U, B)
    hc_eye(s, 27, 8 - U); hc_eye(s, 33, 7 - U)
    ell_o(s, 34, 31 - U, 40, 37 - U, Sh)
    ell_o(s, 38, 10, 46, 19, B); ell_o(s, 37, 8, 41, 13, B); s.ell(40, 12, 44, 17, L) # mitten up: a friendly wave
    s.blush(30, 27 - U); s.smile(33, 30 - U)
    s.note(2, 38)

def lerp_pts(a, b, n): return list(zip(lerp(a[0], b[0], n), lerp(a[1], b[1], n)))

# ---------- scene layers (sheet tile only, never inside the 48x48 frame) ----------
# Decision (Kai, 2026-10-25): sand / water / bubbles are SCENE LAYERS in the game,
# so sprite frames contain only the animal. The preview paints them on the tile.
# v3: the bubble trail behind a swimming Echo is a game FX layer (like the Wingsongs' starry
# wing trail in Starfall Catch), so it is also painted on the tile, never in the frame.
SAND, SAND_D, WATER, WATER_D, FOAM, BUBBLE = '#FFE6B0', '#F2CC88', '#BFEAF4', '#8FD4EA', '#FFFFFF', '#E8F8FF'
SCENE_COLOURS = {SAND, SAND_D, WATER, WATER_D, BUBBLE}
BEACH = {'sea_otter', 'seal', 'penguin', 'hermit_crab'}
SWIM = {'dolphin', 'sea_turtle', 'octopus', 'seahorse'}

def scene_tile(d, x, y, S, name, mode='home', k=0):
    ctx = HOME_CTX.get(name) if mode == 'v4' else None
    if ctx in ('surface', 'underwater', 'seabed'):
        wl = WATERLINE.get(name) or 0
        d.rounded_rectangle([x, y + wl*S, x+48*S-1, y+48*S-1], 10, fill=hx(WATER))
        if wl: d.rectangle([x, y + wl*S, x+48*S-1, y + wl*S + S-1], fill=hx(WATER_D))
        if ctx == 'seabed':
            d.rectangle([x, y+44*S, x+48*S-1, y+48*S-1], fill=hx(SAND)); d.rectangle([x, y+44*S, x+48*S-1, y+44*S+S-1], fill=hx(SAND_D))
        for i, (bx, by, r) in enumerate(((42, 40, 2), (45, 34, 1), (4, 44, 1), (44, 7, 1))):
            if by > wl + 2:
                d.ellipse([x+(bx-r)*S, y+(by-r)*S, x+(bx+r)*S, y+(by+r)*S], fill=hx(BUBBLE))
        return
    if ctx == 'shore':
        name = 'penguin'; mode = 'home'
    if mode == 'swim':                               # game water lane: water wash + bubble trail behind the Echo
        d.rounded_rectangle([x, y, x+48*S-1, y+48*S-1], 10, fill=hx(WATER))
        for wx in range(2, 48, 10):
            d.rectangle([x+wx*S, y+46*S, x+(wx+4)*S, y+46*S+S-1], fill=hx(WATER_D))
        for i, (bx, by, r) in enumerate(((3, 14, 1), (6, 30, 2), (2, 40, 1), (44, 4, 1))):
            by2 = by - (k + i) % 4                    # trail bubbles rise a pixel per frame
            d.ellipse([x+(bx-r)*S, y+(by2-r)*S, x+(bx+r)*S, y+(by2+r)*S], fill=hx(BUBBLE))
    elif name in BEACH:
        d.rectangle([x, y+42*S, x+48*S-1, y+48*S-1], fill=hx(SAND))
        d.rectangle([x, y+42*S, x+48*S-1, y+42*S+S-1], fill=hx(SAND_D))
    elif name in SWIM:
        for i, (bx, by, r) in enumerate(((42, 40, 2), (45, 34, 1), (5, 44, 2), (44, 7, 1))):
            d.ellipse([x+(bx-r)*S, y+(by-r)*S, x+(bx+r)*S, y+(by+r)*S], fill=hx(BUBBLE))
        for wx in range(2, 48, 10):
            d.rectangle([x+wx*S, y+46*S, x+(wx+4)*S, y+46*S+S-1], fill=hx(WATER_D))

CLOVERKIN = [('lamb', lamb), ('piglet', piglet), ('highland_cow', highland_cow), ('pony', pony),
             ('goat', goat), ('bunny', bunny), ('donkey', donkey), ('alpaca', alpaca)]
TIDELINGS = [('sea_otter', sea_otter), ('seal', seal), ('dolphin', dolphin), ('sea_turtle', sea_turtle),
             ('penguin', penguin), ('octopus', octopus), ('seahorse', seahorse), ('hermit_crab', hermit_crab)]
# game movement: (animal, swim fn, label). Walkers at home (otter / seal / penguin / hermit crab) swim only in games.
TIDE_SWIM = [('sea_otter', sea_otter_swim, 'otter swim'), ('seal', seal_swim, 'seal swim'),
             ('dolphin', dolphin_swim, 'dolphin swim'), ('sea_turtle', sea_turtle_swim, 'turtle swim'),
             ('penguin', penguin_swim, 'penguin swim'), ('octopus', octopus_swim, 'octopus swim'),
             ('seahorse', seahorse_swim, 'seahorse swim'), ('hermit_crab', hermit_crab_drift, 'crab shell-bob')]
SWIM_FRAMES, FPS = 4, 12
TIDELINGS_V4 = [('sea_otter_float', sea_otter_float, 'otter float'), ('seal_bob', seal_bob, 'seal bob'),
                ('dolphin', dolphin, 'dolphin swim'), ('sea_turtle', sea_turtle, 'turtle swim'),
                ('penguin', penguin, 'penguin shore'), ('octopus', octopus, 'octopus'),
                ('seahorse', seahorse, 'seahorse'), ('hermit_crab_tiptoe', hermit_crab_tiptoe, 'crab tiptoe')]

def render(fn, k=None, bob=0):
    s = Spr(); (fn(s) if k is None else fn(s, k)); s.outline()
    if bob:
        out = Image.new('RGBA', (N, N), (0, 0, 0, 0)); out.paste(s.im, (0, bob)); return out, s.im
    return s.im, s.im

def ncolours(im):
    return len({p if p[3] else (0, 0, 0, 0) for p in list(im.getdata())})

def verify(name, im, unshifted=None):
    px = list(im.getdata())
    cols = ncolours(im)
    black = any(p[3] and p[:3] == (0, 0, 0) for p in px)
    semi = any(0 < p[3] < 255 for p in px)
    scene = any(p[3] and '#%02X%02X%02X' % p[:3] in SCENE_COLOURS for p in px)
    ink = any(p[3] and p[:3] == hx(INK)[:3] for p in px)
    clipped = False
    if unshifted is not None and unshifted is not im:   # bob must never push art off the 48x48 frame
        clipped = sum(1 for p in list(unshifted.getdata()) if p[3]) != sum(1 for p in px if p[3])
    ok = im.size == (N, N) and cols <= 16 and not black and not semi and not scene and ink and not clipped
    return ok, cols, black, scene, clipped

def fg_water(sheet, x, y, S, name):
    """Scene front-water layer (L4 fg) over the sprite below its WATERLINE: preview only, never in the frame."""
    wl = WATERLINE.get(name)
    if not wl: return
    ov = Image.new('RGBA', (48*S, (48-wl)*S), (143, 212, 234, 110))
    sheet.alpha_composite(ov, (x, y + wl*S))
    ImageDraw.Draw(sheet).rectangle([x, y + wl*S, x+48*S-1, y + wl*S + S-1], fill=hx(FOAM))

def main(out, version='v4'):
    S, PAD, LBL = 4, 12, 22
    cell = N*S
    W = PAD + 8*(cell+PAD); H = 3*(cell + LBL + PAD) + 3*28 + PAD + 18
    sheet = Image.new('RGBA', (W, H), hx('#FFF6E8'))
    d = ImageDraw.Draw(sheet)
    here = os.path.dirname(os.path.abspath(__file__))
    fp = '/workspace/echo-app/px/PressStart2P.ttf'
    try: font = ImageFont.truetype(fp, 10); hfont = ImageFont.truetype(fp, 14); sfont = ImageFont.truetype(fp, 8)
    except Exception: font = hfont = sfont = ImageFont.load_default()
    rows = [('CLOVERKIN  (bramble) - ships first', '#E2F4D2', [(n, f, n + (' (horns)' if n == 'goat' else ''), 'home') for n, f in CLOVERKIN]),
            (('TIDELINGS  (korall) - home v4: in/on the water (only penguin + otter may leave it)', '#E8F6FA', [(n, f, lbl, 'v4') for n, f, lbl in TIDELINGS_V4])
             if version == 'v4' else
             ('TIDELINGS  (korall) - home (beach walkers / swimmers)', '#D6F0F8', [(n, f, n + (' NEW' if n == 'hermit_crab' else ''), 'home') for n, f in TIDELINGS])),
            ('TIDELINGS - game swim, frame 0 of 4 @ 12 fps (every Tideling swims)', '#D6F0F8', [(n, f, lbl, 'swim') for n, f, lbl in TIDE_SWIM])]
    y = PAD; allok = True; report = []
    frames_dir = os.path.join(here, 'frames'); os.makedirs(frames_dir, exist_ok=True)
    gif_frames = [Image.new('RGBA', (PAD + 8*(N*2+PAD), N*2 + 2*PAD + 14), hx('#FFF6E8')) for _ in range(SWIM_FRAMES)]
    for title, bg, animals in rows:
        d.text((PAD, y+6), title, font=hfont, fill=hx(INK)); y += 28
        for i, (name, fn, label, mode) in enumerate(animals):
            x = PAD + i*(cell+PAD)
            if mode in ('home', 'v4'):
                im, _ = render(fn); fname = f'{name}_48.png'; im.save(os.path.join(frames_dir, fname))
                ok, cols, black, scene, clipped = verify(name, im); ok = ok and cols <= 12; allok &= ok
                wl = f' waterline={WATERLINE.get(name)} ctx={HOME_CTX.get(name)}' if mode == 'v4' else ''
                report.append(f'{fname:28s} size={im.size[0]}x{im.size[1]} colours={cols:2d} black={black} scene={scene}{wl} {"OK" if ok else "FAIL"}')
                d.rounded_rectangle([x, y, x+cell-1, y+cell-1], 10, fill=hx(bg))
                scene_tile(d, x, y, S, name, mode)
            else:
                strip = Image.new('RGBA', (N*SWIM_FRAMES, N), (0, 0, 0, 0)); worst = 0
                for k in range(SWIM_FRAMES):
                    fk, raw = render(fn, k, BOB[k] + BOB_BASE.get(name, 0))
                    ok, cols, black, scene, clipped = verify(name, fk, raw); allok &= ok; worst = max(worst, cols)
                    report.append(f'{name+"_swim f"+str(k):28s} size={fk.size[0]}x{fk.size[1]} colours={cols:2d} black={black} scene={scene} clipped={clipped} {"OK" if ok else "FAIL"}')
                    strip.paste(fk, (k*N, 0))
                    if k == 0: im = fk; fk.save(os.path.join(frames_dir, f'{name}_swim_48.png'))
                    gx = PAD + i*(N*2+PAD); gd = ImageDraw.Draw(gif_frames[k])
                    gd.rounded_rectangle([gx, PAD, gx+N*2-1, PAD+N*2-1], 6, fill=hx(bg)); scene_tile(gd, gx, PAD, 2, name, 'swim', k)
                    gif_frames[k].alpha_composite(fk.resize((N*2, N*2), Image.NEAREST), (gx, PAD))
                    tw = gd.textlength(name[:12], font=sfont); gd.text((gx+(N*2-tw)/2, PAD+N*2+4), name[:12], font=sfont, fill=hx(INK))
                strip.save(os.path.join(frames_dir, f'{name}_swim_strip_48.png'))
                report.append(f'{name+"_swim_strip_48.png":28s} size={strip.size[0]}x{strip.size[1]} ({SWIM_FRAMES} frames @ {FPS} fps) max colours/frame={worst}')
                scene_tile(d, x, y, S, name, 'swim', 0)
            up = im.resize((cell, cell), Image.NEAREST)
            sheet.alpha_composite(up, (x, y))
            if mode == 'v4': fg_water(sheet, x, y, S, name)
            tw = d.textlength(label, font=font)
            d.text((x + (cell-tw)/2, y+cell+6), label, font=font, fill=hx(INK))
        y += cell + LBL + PAD
    note = ('v4: water (incl. the front-water band over sprites below their waterline), sand and bubbles are scene layers, not in the 48x48 frame.'
            if version == 'v4' else 'Sand, water, bubbles and the bubble trail are scene/FX layers drawn behind the 48x48 frame (not in the sprite).  manatee: retired in v3.')
    d.text((PAD, y), note, font=sfont, fill=hx('#6A4A60'))
    sheet.convert('RGB').save(out)
    gif = os.path.join(here, 'preview_tidelings_swim_12fps.gif')
    gif_frames[0].convert('RGB').save(gif, save_all=True, append_images=[g.convert('RGB') for g in gif_frames[1:]],
                                      duration=round(1000/FPS), loop=0, disposal=1)
    print('\n'.join(report)); print('ALL OK' if allok else 'SOME FAILED'); print('wrote', out, sheet.size); print('wrote', gif)
    return allok

if __name__ == '__main__':
    # v4 (default): python3 generate_preview.py [out.png]   -> preview_farm_and_ocean_v4.png
    # v3 (kept):    python3 generate_preview.py --v3 out.png  (re-renders the v3 layout; preview_farm_and_ocean.png is the v3 sheet)
    here = os.path.dirname(os.path.abspath(__file__)); args = [a for a in sys.argv[1:] if a != '--v3']
    ver = 'v3' if '--v3' in sys.argv else 'v4'
    default = os.path.join(here, 'preview_farm_and_ocean_v4.png' if ver == 'v4' else 'preview_farm_and_ocean.png')
    sys.exit(0 if main(args[0] if args else default, ver) else 1)
