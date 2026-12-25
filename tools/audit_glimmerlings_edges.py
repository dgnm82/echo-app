#!/usr/bin/env python3
"""Edge-clip audit for every Glimmerling sprite (Echo art only; the _ev sheets' borrowed character-free falling-star / spiral FX
cells are skipped, as in tools/audit_tidelings_edges.py). The Glimmerlings rule is stricter than Tidelings: every frame keeps a
>= 2 px transparent margin on ALL 4 edges, so a hit is any opaque pixel within 'margin' px of x=0 / x=47 / y=0 / y=47.
  python3 tools/audit_glimmerlings_edges.py [margin]   # margin default 2; prints '0 edge-clipped frames' or the hits; exit 1 on any hit
Also checks the Tier 2 contract: every home sheet px/glimmerlings_*_f<0-3>.png is 1632x48 (34 cols)."""
import glob, os, sys
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); M = int(sys.argv[1]) if len(sys.argv) > 1 else 2
files = sorted(glob.glob(f'{R}/px/glimmerlings_*.png') + glob.glob(f'{R}/px/run/**/glimmerlings_*.png', recursive=True))
LOOKS = ('glow_axolotl', 'crystal_bat', 'gem_gecko', 'crystal_hedgehog', 'quartz_mole', 'glow_beetle', 'opal_snail', 'lumen_moth')
hits, frames, bad_size = {}, 0, []
for f in files:
    im = Image.open(f).convert('RGBA'); a = np.array(im)[:, :, 3] > 0; H, W = a.shape
    b = os.path.basename(f)
    if '/run/' not in f and b[:-4].rsplit('_', 1)[-1] in ('f0', 'f1', 'f2', 'f3') and (W, H) != (1632, 48): bad_size.append((os.path.relpath(f, R), W, H))
    for ry in range(0, H, 48):
        for cx in range(0, W, 48):
            c = a[ry:ry+48, cx:cx+48]
            if not c.any(): continue
            if f.endswith('_ev.png') and ((ry == 0 and cx // 48 < 5) or (ry == 48 and cx // 48 in (11, 12))): continue   # borrowed FX
            frames += 1; e = []
            if c[:, :M].any(): e.append('L')
            if c[:, 48-M:].any(): e.append('R')
            if c[:M, :].any(): e.append('T')
            if c[48-M:, :].any(): e.append('B')
            if e: hits.setdefault(os.path.relpath(f, R), []).append((cx // 48, ry // 48, ''.join(e)))
n = sum(len(v) for v in hits.values())
print(f'glimmerlings sprites: {len(files)} files, {frames} frames, {n} edge-clipped frames (margin {M} px, all 4 edges), {len(bad_size)} home sheets not 1632x48')
for k in list(hits)[:12]: print(' ', k, hits[k][:8])
for k in bad_size[:6]: print('  size', k)
sys.exit(1 if (n or bad_size or not files) else 0)
