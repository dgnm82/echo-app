#!/usr/bin/env python3
"""Edge-clip audit (Echo art only; the _ev sheets' borrowed falling-star FX cells are skipped) for Tideling sprites: any opaque pixel on a 48px cell's x=0 / x=47 / y=0 column/row (or within margin) is reported.
  python3 tools/audit_tidelings_edges.py [margin]   # margin default 0 = touching the edge; exit 1 on any hit"""
import glob, os, sys
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); M = int(sys.argv[1]) if len(sys.argv) > 1 else 0
files = sorted(glob.glob(f'{R}/px/tidelings_*.png') + glob.glob(f'{R}/px/run/**/tidelings_*.png', recursive=True))
hits = {}
for f in files:
    a = np.array(Image.open(f).convert('RGBA'))[:, :, 3] > 0; H, W = a.shape
    for ry in range(0, H, 48):
        for cx in range(0, W, 48):
            c = a[ry:ry+48, cx:cx+48]
            if not c.any(): continue
            if f.endswith('_ev.png') and ((ry == 0 and cx // 48 < 5) or (ry == 48 and cx // 48 in (11, 12))): continue   # borrowed character-free FX (falling star / spiral)
            e = []
            if c[:, :M+1].any(): e.append('L')
            if c[:, 47-M:].any(): e.append('R')
            if c[:M+1, :].any(): e.append('T')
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
