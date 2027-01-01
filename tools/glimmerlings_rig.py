#!/usr/bin/env python3
"""Wave 6C Glimmerlings (Crystal Cavern): the 8 creature rigs (48x48, facing right), drawn in SENTINEL role colours that
tools/make_glimmerlings_sprites.py recolours into the 10 shared Glimmerling palettes. Every look carries the family mark: a
little glowing gem (GEM / GEM2 / GEM3) somewhere on it. Art rules as every family: plum ink, chibi proportions, blush cheeks,
big friendly eyes, <= 16 colours per frame, never #000000. Helpers (ell_o, chain, bez, lerp) are injected by the sprite tool
as H (the fit-to-cell versions), so every part is re-rasterised crisply at the look's fitted scale.

Each look: home(s, k) (idle pose, k = 0..3 little motion), move(s, k) (home walk / flutter), run(s, k) (game loop, side view)."""
BODY, SHADE, BELLY, ACC = '#B89AF0', '#9478D4', '#EADCFF', '#6E58B0'
FIN, FIN2 = '#D8C8FF', '#B4A2E6'
GEM, GEM2, GEM3 = '#7FF0E0', '#3FBFB4', '#D8FFF8'
NOSE = '#F58FB0'                     # fixed soft pink nose / tongue (every palette)
H = None                             # injected helpers module (ell_o, chain, bez, lerp, INK)

def gem(s, x, y, r=2, tall=False):
    """the family mark: a faceted gem with a light facet and a shine pixel (x, y = centre)"""
    h = r + (1 if tall else 0)
    s.poly([(x - r, y), (x, y - h - 1), (x + r, y), (x, y + h)], GEM2)
    s.poly([(x - r + 1, y), (x, y - h), (x, y + h - 1)], GEM)
    s.px(x, y - h + 1, GEM3); s.px(x - 1, y - 1, GEM3)

# ---------------------------------------------------------------- crystal bat (front-facing hover; side flutter in games)
def bat_wings(s, f, y0=18):
    """membrane wings either side; f = flap phase 0 up .. 2 down"""
    up = (-7, -2, 3, -2)[f]
    for side in (-1, 1):
        cx = 24 + side * 8
        tip = (24 + side * 22, y0 + up - 3)
        pts = [(cx, y0 + 1), tip, (24 + side * 20, y0 + 8 + up // 2), (24 + side * 16, y0 + 6 + up // 3), (24 + side * 13, y0 + 12), (cx, y0 + 11)]
        s.poly([(x, y) for x, y in pts], SHADE)
        s.line([(cx, y0 + 2), tip], ACC)
        s.line([(24 + side * 16, y0 + 6 + up // 3), (24 + side * 19, y0 + 1 + up // 2)], ACC)
        s.px(tip[0], tip[1], GEM)
def crystal_bat_home(s, k=0):
    f = k % 4
    bat_wings(s, f)
    H.ell_o(s, 13, 5, 19, 17, BODY); H.ell_o(s, 29, 5, 35, 17, BODY)        # big round ears
    s.ell(15, 8, 17, 15, FIN); s.ell(31, 8, 33, 15, FIN)
    H.ell_o(s, 13, 12, 35, 36, BODY)                                       # round fluffy body + head in one
    s.ell(17, 22, 31, 35, BELLY)                                           # fluffy chest
    for x in (19, 23, 27): s.px(x, 23, FIN)                               # fluff tufts
    s.rect(18, 36, 20, 37, ACC); s.rect(28, 36, 30, 37, ACC)               # tiny feet
    gem(s, 24, 14, 2)
    s.eye(18, 18); s.eye(28, 18); s.blush(16, 22); s.blush(30, 22); s.smile(22, 24)
def crystal_bat_run(s, k=0):
    f = k % 4; up = (-8, -3, 3, -3)[f]
    s.poly([(20, 20), (6, 10 + up), (4, 16 + up), (9, 19 + up // 2), (8, 24), (20, 27)], SHADE)          # far wing
    s.line([(20, 21), (6, 10 + up)], ACC)
    H.ell_o(s, 14, 16, 36, 34, BODY); s.ell(18, 25, 33, 34, BELLY)
    H.ell_o(s, 26, 6, 32, 17, BODY); s.ell(28, 9, 30, 15, FIN)                                            # ear
    H.ell_o(s, 24, 10, 43, 29, BODY)                                                                     # head
    s.ell(33, 19, 43, 28, BELLY)
    gem(s, 31, 13, 2)
    s.eye(35, 16); s.blush(37, 21); s.smile(38, 23); s.px(42, 21, NOSE)
    s.poly([(24, 22), (12, 26 + up), (10, 32 + up // 2), (16, 31), (18, 36), (26, 30)], FIN2)            # near wing
    s.line([(24, 23), (12, 26 + up)], ACC)
    s.rect(22, 34, 24, 36, ACC); s.rect(28, 34, 30, 36, ACC)

# ---------------------------------------------------------------- glow axolotl (side view, frilly gills)
def axo_gills(s, x, y, w):
    """three feathery gill fronds fanning out behind the head (deeper accent colour, light feather ticks)"""
    for i, (a, b) in enumerate((((x + 1, y - 1), (x - 8, y - 6 + w)), ((x - 1, y + 4), (x - 11, y + 3 - w)), ((x, y + 9), (x - 8, y + 12 + w)))):
        pts = H.bez(a, ((a[0] + b[0]) / 2, min(a[1], b[1]) - 1), b, 5)
        H.chain(s, pts, [2.4, 2.2, 2, 1.8, 1.6], ACC, ink=True)
        for (px_, py_) in pts[1:]: s.px(round(px_), round(py_) - 1, FIN)
def glow_axolotl_pose(s, k=0, step=0, swim=False):
    sw = (0, 1, 0, -1)[k % 4]
    tail = H.bez((14, 30), (6, 28 - sw * 2), (2, 22 + sw * 3), 7)
    H.chain(s, tail, H.lerp(5.5, 2.2, 7), BODY, ink=True)                                # tail
    for (x, y) in tail[2:6]: s.px(round(x), round(y) - 3, FIN)                           # tail fin ridge
    lg = (0, 2, 0, -2)[step % 4] if not swim else 0
    for lx, ph in ((14, 1), (27, -1)):                                                   # far legs
        s.rect(lx + lg * ph // 2, 33, lx + 3 + lg * ph // 2, 39, SHADE)
    H.ell_o(s, 9, 22, 36, 37, BODY); s.ell(13, 31, 33, 37, BELLY)                        # chubby body
    for x in (16, 22, 28): s.px(x, 26, GEM3)                                             # glow spots
    s.px(19, 28, GEM); s.px(25, 27, GEM)
    for lx, ph in ((11, -1), (24, 1)):                                                   # near legs
        H.ell_o(s, lx + lg * ph // 2, 34, lx + 5 + lg * ph // 2, 40, BODY); s.px(lx + 1 + lg * ph // 2, 40, SHADE); s.px(lx + 4 + lg * ph // 2, 40, SHADE)
    axo_gills(s, 28, 16, sw)                                                             # gills behind the head
    H.ell_o(s, 26, 12, 45, 32, BODY)                                                     # big round head
    s.ell(31, 24, 44, 31, BELLY)
    gem(s, 35, 14, 2)
    s.eye(36, 19); s.blush(38, 24); s.smile(40, 26)
    s.eye(42, 19)
def glow_axolotl_home(s, k=0): glow_axolotl_pose(s, k)
def glow_axolotl_move(s, k=0): glow_axolotl_pose(s, k, step=k)
def glow_axolotl_run(s, k=0): glow_axolotl_pose(s, k, step=k)

# ---------------------------------------------------------------- gem gecko (side view, big eye, curly tail, gem spine)
def gem_gecko_pose(s, k=0, step=0):
    sw = (0, 1, 2, 1)[k % 4]
    tail = H.bez((12, 32), (0, 34), (4, 24 - sw), 8)
    H.chain(s, tail, H.lerp(4.5, 1.6, 8), BODY, ink=True)                                # curly tail
    for i, (x, y) in enumerate(tail[1:7]):
        if i % 2 == 0: s.px(round(x), round(y), SHADE)                                   # tail stripes
    lg = (0, 2, 0, -2)[step % 4]
    for lx, ph in ((13, 1), (27, -1)):                                                   # far legs with toe pads
        s.rect(lx + lg * ph // 2, 32, lx + 2 + lg * ph // 2, 38, SHADE); s.rect(lx - 1 + lg * ph // 2, 38, lx + 3 + lg * ph // 2, 39, SHADE)
    H.ell_o(s, 9, 24, 35, 36, BODY); s.ell(13, 31, 33, 36, BELLY)
    for x in (14, 20, 26): gem(s, x, 24, 1)                                               # gem bumps down the spine
    for lx, ph in ((10, -1), (23, 1)):
        H.ell_o(s, lx + lg * ph // 2, 33, lx + 3 + lg * ph // 2, 39, BODY)
        H.ell_o(s, lx - 1 + lg * ph // 2, 38, lx + 4 + lg * ph // 2, 41, FIN)              # round toe pads
    H.ell_o(s, 26, 13, 45, 31, BODY)                                                      # big head
    s.ell(30, 24, 44, 30, BELLY)
    s.ell(34, 15, 41, 22, FIN)                                                            # soft pale patch round the big gecko eye
    s.eye(37, 17); s.blush(40, 25); s.smile(39, 27)
    s.px(44, 22, ACC)
def gem_gecko_home(s, k=0): gem_gecko_pose(s, k)
def gem_gecko_move(s, k=0): gem_gecko_pose(s, k, step=k)

# ---------------------------------------------------------------- crystal hedgehog (side view, crystal-shard spines)
def crystal_hedgehog_pose(s, k=0, step=0):
    tw = k % 4
    shards = [(8, 24, -6, -5), (12, 18, -4, -7), (18, 14, 0, -8), (24, 13, 3, -8), (30, 16, 6, -6), (11, 29, -8, -1)]
    for i, (x, y, dx, dy) in enumerate(shards):                                          # crystal spines (behind the body)
        c = FIN if (i + tw) % 3 else GEM
        s.poly([(x - 3, y + 3), (x + dx, y + dy), (x + 3, y + 2)], ACC)
        s.poly([(x - 2, y + 2), (x + dx, y + dy + 1), (x + 2, y + 2)], c)
        s.px(x + dx // 2, y + dy // 2 + 1, GEM3)
    lg = (0, 2, 0, -2)[step % 4]
    for lx, ph in ((15, 1), (27, -1)): s.rect(lx + lg * ph // 2, 33, lx + 3 + lg * ph // 2, 38, SHADE)
    H.ell_o(s, 7, 16, 37, 37, BODY)                                                       # round body
    for (x, y) in ((12, 22), (18, 19), (25, 19), (30, 23), (15, 28)): s.px(x, y, SHADE)  # soft fur flecks
    for lx, ph in ((12, -1), (24, 1)): H.ell_o(s, lx + lg * ph // 2, 35, lx + 4 + lg * ph // 2, 40, ACC)
    H.ell_o(s, 26, 17, 42, 34, BELLY)                                                     # pale face
    H.ell_o(s, 38, 25, 45, 31, BELLY); s.ell(43, 26, 46, 29, NOSE)                          # little snout + nose
    H.ell_o(s, 28, 15, 33, 20, BODY)                                                      # round ear
    s.eye(34, 21); s.blush(34, 27); s.smile(38, 29)
def crystal_hedgehog_home(s, k=0): crystal_hedgehog_pose(s, k)
def crystal_hedgehog_move(s, k=0): crystal_hedgehog_pose(s, k, step=k)

# ---------------------------------------------------------------- quartz mole (front-facing, big paws, quartz hat)
def quartz_mole_home(s, k=0, step=0):
    """Dec 31 cute pass: round mole with a pale muzzle, a small pink nose + smile, and tidy digging paws resting on its belly"""
    w = (0, 1, 2, 1)[k % 4]
    H.ell_o(s, 9, 11, 39, 42, BODY)                                                       # chubby round body
    s.ell(14, 28, 34, 41, BELLY)
    s.poly([(20, 11), (22, 2), (25, 1), (28, 11)], GEM2); s.poly([(22, 11), (23, 3), (25, 3), (26, 11)], GEM)   # quartz crystal hat
    s.poly([(16, 12), (18, 6), (21, 12)], GEM2); s.poly([(27, 12), (30, 7), (32, 12)], GEM)
    s.px(24, 4, GEM3); s.px(29, 9, GEM3)
    s.ell(16, 20, 32, 30, BELLY)                                                          # pale muzzle
    s.rect(16, 41, 21, 42, ACC); s.rect(27, 41, 32, 42, ACC)                              # feet
    for side in (-1, 1):                                                                 # digging paws (wave with k)
        x = 24 + side * 11; y = 34 - (w if side > 0 else 0)
        H.ell_o(s, x - 4, y - 3, x + 4, y + 3, NOSE)
        for t in (-2, 0, 2): s.px(x + t, y - 3, '#FFFFFE')                               # little pale claws
    s.eye(17, 16); s.eye(29, 16)
    H.ell_o(s, 22, 21, 26, 24, NOSE); s.px(23, 22, '#FFFFFE')                             # small pink nose
    s.blush(14, 23); s.blush(33, 23); s.smile(22, 26)
def quartz_mole_move(s, k=0):
    """waddle: the body rocks a pixel, feet step in turn"""
    st = (0, 1, 0, -1)[k % 4]
    quartz_mole_home(s, (k + 1) % 4)
    s.rect(16, 41 - max(0, st), 21, 42 - max(0, st), ACC); s.rect(27, 41 - max(0, -st), 32, 42 - max(0, -st), ACC)
def quartz_mole_run(s, k=0):
    lg = (0, 2, 0, -2)[k % 4]
    for lx, ph in ((14, 1), (28, -1)): s.rect(lx + lg * ph // 2, 31, lx + 3 + lg * ph // 2, 37, SHADE)
    H.ell_o(s, 6, 14, 38, 36, BODY); s.ell(10, 27, 35, 36, BELLY)
    s.poly([(17, 16), (19, 6), (22, 5), (24, 16)], GEM2); s.poly([(19, 15), (20, 7), (22, 7), (22, 15)], GEM); s.px(21, 8, GEM3)
    s.poly([(13, 17), (14, 10), (17, 17)], GEM2); s.px(14, 13, GEM3)
    H.ell_o(s, 26, 14, 43, 31, BODY); s.ell(30, 22, 42, 30, BELLY)
    H.ell_o(s, 40, 20, 46, 25, NOSE)
    for lx, ph in ((10, -1), (25, 1)): H.ell_o(s, lx + lg * ph // 2, 31, lx + 6 + lg * ph // 2, 38, NOSE)
    s.eye(35, 18); s.blush(35, 24); s.smile(38, 26)

# ---------------------------------------------------------------- glow beetle (side view, round shell, lantern tail)
def glow_beetle_pose(s, k=0, step=0, fly=False):
    p = k % 4
    if fly:
        f = (-4, -1, 3, -1)[p]
        s.poly([(22, 16), (6, 6 + f), (4, 12 + f), (18, 20)], FIN); s.line([(20, 17), (7, 8 + f)], FIN2)   # gauzy wing
    lc = (GEM3, GEM, GEM3, GEM)[p]
    H.ell_o(s, 3, 23, 13, 33, lc); s.ell(5, 25, 9, 29, '#FFFFFE' if p % 2 == 0 else GEM3)   # glowing lantern tail
    lg = (0, 2, 0, -2)[step % 4]
    for lx, ph in ((15, 1), (23, -1), (31, 1)):
        s.line([(lx, 33), (lx - 1 + lg * ph // 2, 38)], ACC); s.px(lx - 2 + lg * ph // 2, 38, ACC)
    H.ell_o(s, 8, 14, 36, 35, BODY)                                                       # round shell
    s.line([(22, 14), (20, 33)], ACC)                                                     # shell seam
    s.ell(12, 17, 18, 22, GEM3); s.ell(25, 16, 29, 19, FIN)                               # sheen
    for (x, y) in ((14, 27), (27, 25)): gem(s, x, y, 1)                                  # gem spots
    H.ell_o(s, 29, 16, 46, 34, SHADE)                                                     # round head (Dec 31: bigger)
    s.ell(32, 20, 45, 33, BELLY)                                                          # pale face so the sparkly eye reads
    for ax, ay in ((36, 18), (40, 19)):                                                   # antennae with glow balls
        s.line([(ax, ay), (ax + 2, ay - 7 + (p % 2))], ACC); H.ell_o(s, ax + 1, ay - 10 + (p % 2), ax + 4, ay - 7 + (p % 2), GEM)
    s.eye(37, 22); s.blush(40, 28); s.smile(40, 29)
def glow_beetle_home(s, k=0): glow_beetle_pose(s, k)
def glow_beetle_move(s, k=0): glow_beetle_pose(s, k, step=k)
def glow_beetle_run(s, k=0): glow_beetle_pose(s, k, step=k, fly=True)

# ---------------------------------------------------------------- opal snail (side view, swirly opal shell)
def opal_snail_pose(s, k=0, stretch=0):
    p = k % 4; b = (0, 1, 0, -1)[p]
    H.ell_o(s, 3, 33, 44 + stretch, 40, BELLY)                                            # soft foot
    s.line([(6, 39), (40 + stretch, 39)], FIN2)
    H.ell_o(s, 4, 9, 30, 35, FIN)                                                         # opal shell
    H.ell_o(s, 8, 13, 26, 31, FIN2); H.ell_o(s, 11, 16, 23, 28, FIN); H.ell_o(s, 14, 19, 20, 25, GEM)
    s.px(16, 21, GEM3); s.ell(9, 12, 13, 15, GEM3); s.px(25, 28, GEM3); s.px(7, 25, GEM)
    H.ell_o(s, 27 + stretch, 17, 43 + stretch, 36, BODY)                                  # head / neck
    s.ell(31 + stretch, 27, 42 + stretch, 35, BELLY)
    for ax, lean in ((33, -1), (39, 1)):                                                  # eye-stalk antennae with gem tips
        x = ax + stretch
        s.line([(x, 18), (x + lean, 11 + b)], SHADE); H.ell_o(s, x + lean - 1, 8 + b, x + lean + 2, 11 + b, GEM)
    s.eye(33 + stretch, 23); s.eye(39 + stretch, 23); s.blush(31 + stretch, 28); s.blush(41 + stretch, 28); s.smile(35 + stretch, 29)
def opal_snail_home(s, k=0): opal_snail_pose(s, k)
def opal_snail_move(s, k=0): opal_snail_pose(s, k, stretch=(0, 1, 2, 1)[k % 4])

# ---------------------------------------------------------------- lumen moth (front-facing fluffy moth, feathery antennae)
def lumen_moth_home(s, k=0):
    f = (0, 1, 2, 1)[k % 4]
    for side in (-1, 1):                                                                  # four wings
        x0 = 24 + side * 8
        s.poly([(x0, 16), (24 + side * (22 - f), 6 + f), (24 + side * (23 - f), 20), (x0, 25)], SHADE)
        s.poly([(x0, 24), (24 + side * (19 - f), 30), (24 + side * (15 - f), 38 - f), (x0, 32)], FIN2)
        cx = 24 + side * (16 - f // 2)
        H.ell_o(s, cx - 3, 11 + f // 2, cx + 3, 17 + f // 2, FIN); s.ell(cx - 1, 13 + f // 2, cx + 1, 15 + f // 2, GEM)   # eye-spot gem
        s.px(24 + side * (15 - f), 33, GEM3)
    for side in (-1, 1):                                                                  # feathery antennae
        s.line([(24 + side * 3, 10), (24 + side * 8, 2 + f // 2)], ACC)
        for t in range(3): s.px(24 + side * (5 + t), 6 - t + f // 2, FIN)
    H.ell_o(s, 15, 9, 33, 37, BODY)                                                       # fluffy body
    s.ell(17, 22, 31, 32, BELLY)                                                          # fluffy collar
    for x in (18, 22, 26, 30): s.px(x, 22, BODY)
    s.rect(19, 37, 21, 38, ACC); s.rect(27, 37, 29, 38, ACC)
    s.eye(19, 15); s.eye(27, 15); s.blush(17, 19); s.blush(29, 19); s.smile(22, 19)
def lumen_moth_run(s, k=0):
    f = (-4, -1, 3, -1)[k % 4]
    s.poly([(22, 18), (8, 4 + f), (4, 14 + f), (18, 24)], SHADE)                          # far wings
    s.poly([(20, 24), (6, 28 + f // 2), (12, 35), (22, 29)], FIN2)
    H.ell_o(s, 14, 17, 36, 33, BODY); s.ell(18, 25, 33, 33, BELLY)
    H.ell_o(s, 28, 12, 43, 28, BODY); s.ell(33, 20, 42, 27, BELLY)
    s.line([(35, 13), (40, 4)], ACC); s.line([(38, 14), (44, 7)], ACC)
    for t in range(3): s.px(37 + t, 9 - t, FIN)
    s.eye(37, 17); s.blush(38, 22); s.smile(39, 24)
    s.poly([(26, 20), (10, 10 + f), (8, 20 + f), (22, 27)], FIN)                          # near wing with gem spot
    H.ell_o(s, 13, 13 + f // 2, 18, 18 + f // 2, GEM)

LOOKS = ['glow_axolotl', 'crystal_bat', 'gem_gecko', 'crystal_hedgehog', 'quartz_mole', 'glow_beetle', 'opal_snail', 'lumen_moth']
RIG = {
    'glow_axolotl':     dict(home=glow_axolotl_home, move=glow_axolotl_move, swim=glow_axolotl_run),
    'crystal_bat':      dict(home=crystal_bat_home, move=crystal_bat_home, swim=crystal_bat_run),
    'gem_gecko':        dict(home=gem_gecko_home, move=gem_gecko_move, swim=gem_gecko_move),
    'crystal_hedgehog': dict(home=crystal_hedgehog_home, move=crystal_hedgehog_move, swim=crystal_hedgehog_move),
    'quartz_mole':      dict(home=quartz_mole_home, move=quartz_mole_move, swim=quartz_mole_run),
    'glow_beetle':      dict(home=glow_beetle_home, move=glow_beetle_move, swim=glow_beetle_run),
    'opal_snail':       dict(home=opal_snail_home, move=opal_snail_move, swim=opal_snail_move),
    'lumen_moth':       dict(home=lumen_moth_home, move=lumen_moth_home, swim=lumen_moth_run),
}
