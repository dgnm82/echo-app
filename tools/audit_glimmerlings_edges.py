#!/usr/bin/env python3
"""Edge-clip audit for every Glimmerling sprite (Echo art only; the _ev sheets' borrowed character-free falling-star / spiral FX
cells are skipped, as in tools/audit_tidelings_edges.py). The Glimmerlings rule is stricter than Tidelings: every frame keeps a
>= 2 px transparent margin on ALL 4 edges, so a hit is any opaque pixel within 'margin' px of x=0 / x=47 / y=0 / y=47.
  python3 tools/audit_glimmerlings_edges.py [margin]   # margin default 2; prints '0 edge-clipped frames' or the hits; exit 1 on any hit
Also checks the Tier 2 contract: every home sheet px/glimmerlings_*_f<0-3>.png is 1632x48 (34 cols)."""
import glob, os, sys
from PIL import Image
def alpha_cells(path):
    """Yield (col, row, opaque) for each 48x48 cell; opaque(x, y) tells whether that cell pixel is non-transparent. Pillow only (no numpy: CI installs just playwright + pillow)."""
    im = Image.open(path).convert('RGBA'); W, H = im.size; al = im.getchannel('A').tobytes()
    for ry in range(0, H, 48):
        for cx in range(0, W, 48):
            cw, ch = min(48, W - cx), min(48, H - ry)
            cell = b''.join(al[(ry + y) * W + cx:(ry + y) * W + cx + cw] for y in range(ch))
            yield cx // 48, ry // 48, cw, ch, cell, (W, H)
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); M = int(sys.argv[1]) if len(sys.argv) > 1 else 2
files = sorted(glob.glob(f'{R}/px/glimmerlings_*.png') + glob.glob(f'{R}/px/run/**/glimmerlings_*.png', recursive=True))
LOOKS = ('glow_axolotl', 'crystal_bat', 'gem_gecko', 'crystal_hedgehog', 'quartz_mole', 'glow_beetle', 'opal_snail', 'lumen_moth')
hits, frames, bad_size = {}, 0, []
for f in files:
    b = os.path.basename(f)
    for col, row, cw, ch, cell, (W, H) in alpha_cells(f):
        if col == 0 and row == 0 and '/run/' not in f and b[:-4].rsplit('_', 1)[-1] in ('f0', 'f1', 'f2', 'f3') and (W, H) != (1632, 48): bad_size.append((os.path.relpath(f, R), W, H))
        if not any(cell): continue
        ry, cx = row * 48, col * 48
        if f.endswith('_ev.png') and ((ry == 0 and cx // 48 < 5) or (ry == 48 and cx // 48 in (11, 12))): continue   # borrowed FX
        px = lambda x, y: cell[y * cw + x]
        frames += 1; e = []
        if any(px(x, y) for y in range(ch) for x in range(min(M, cw))): e.append('L')
        if any(px(x, y) for y in range(ch) for x in range(max(0, 48 - M), cw)): e.append('R')
        if any(px(x, y) for y in range(min(M, ch)) for x in range(cw)): e.append('T')
        if any(px(x, y) for y in range(max(0, 48 - M), ch) for x in range(cw)): e.append('B')
        if e: hits.setdefault(os.path.relpath(f, R), []).append((cx // 48, ry // 48, ''.join(e)))
n = sum(len(v) for v in hits.values())
print(f'glimmerlings sprites: {len(files)} files, {frames} frames, {n} edge-clipped frames (margin {M} px, all 4 edges), {len(bad_size)} home sheets not 1632x48')
for k in list(hits)[:12]: print(' ', k, hits[k][:8])
for k in bad_size[:6]: print('  size', k)
sys.exit(1 if (n or bad_size or not files) else 0)
