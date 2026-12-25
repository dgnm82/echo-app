#!/usr/bin/env python3
"""Edge-clip audit (Echo art only; the _ev sheets' borrowed falling-star FX cells are skipped) for Tideling sprites: any opaque pixel on a 48px cell's x=0 / x=47 / y=0 column/row (or within margin) is reported.
  python3 tools/audit_tidelings_edges.py [margin]   # margin default 0 = touching the edge; exit 1 on any hit"""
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
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); M = int(sys.argv[1]) if len(sys.argv) > 1 else 0
files = sorted(glob.glob(f'{R}/px/tidelings_*.png') + glob.glob(f'{R}/px/run/**/tidelings_*.png', recursive=True))
hits = {}
for f in files:
    for col, row, cw, ch, cell, (W, H) in alpha_cells(f):
        if not any(cell): continue
        ry, cx = row * 48, col * 48
        if f.endswith('_ev.png') and ((ry == 0 and cx // 48 < 5) or (ry == 48 and cx // 48 in (11, 12))): continue   # borrowed character-free FX (falling star / spiral)
        px = lambda x, y: cell[y * cw + x]
        e = []
        if any(px(x, y) for y in range(ch) for x in range(min(M + 1, cw))): e.append('L')
        if any(px(x, y) for y in range(ch) for x in range(max(0, 47 - M), cw)): e.append('R')
        if any(px(x, y) for y in range(min(M + 1, ch)) for x in range(cw)): e.append('T')
        if e:
            base = os.path.relpath(f, R)
            hits.setdefault(base, []).append((cx // 48, ry // 48, ''.join(e)))
from collections import Counter
look = Counter()
for k, v in hits.items():
    n = os.path.basename(k)
    for lk in ('sea_otter', 'seal', 'dolphin', 'sea_turtle', 'penguin', 'octopus', 'seahorse', 'hermit_crab'):
        if lk in k: look[lk] += len(v); break
    else: look['base(sea_otter)'] += len(v)
print('files', len(files), 'files with hits', len(hits), dict(look))
kinds = Counter()
for k, v in hits.items():
    t = 'run' if '/run/' in k else (k.rsplit('_', 1)[-1] if k.count('_f') else 'other')
    for c in v: kinds[(t, c[2])] += 1
print(dict(kinds))
for k in list(hits)[:12]: print(k, hits[k][:8])
sys.exit(1 if hits else 0)
