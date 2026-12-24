#!/usr/bin/env python3
"""Wave 6: copy the approved Cloverkin art (families_4_5/cloverkin_stage/px, CLOVERKIN_PRODUCTION_PLAN.md v7) into px/.

  python3 tools/integrate_cloverkin_art.py [STAGE_PX]

- every look x palette sheet (home f0-f3, _ev, _light, _sleep, _walk, _run), run frames, den tails + peeks, origin icons, hh previews
- the 6 highland-cow coats are shown through the family's 10 shared palette ids (one colour picker for the whole family), so
  cloverkin_highland_cow_<shared pal>_* = the nearest highland coat (HIGHLAND_FOR). The role-exact cream-puff handheld-source
  PNGs stay in the staging folder (firmware packs only).
- base-look aliases (lamb = the family base, like cat / fox / owl): px/cloverkin_<pal>_*, px/run/<pal>/cloverkin_*,
  px/home/tail_cloverkin_<pal>*, px/home/denpeek_cloverkin_<pal>.png
Never deletes anything. Prints counts."""
import os, shutil, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
STAGE = sys.argv[1] if len(sys.argv) > 1 else '/workspace/echo/families_4_5/cloverkin_stage/px'
PX = os.path.join(ROOT, 'px')
LOOKS = ['lamb', 'piglet', 'highland_cow', 'pony', 'goat', 'bunny', 'donkey']
BASE = 'lamb'
PALS = ['cream-puff', 'strawberry-milk', 'cocoa-spot', 'honey-toast', 'oat-milk', 'lilac-cloud', 'rainy-pebble', 'peach-fluff', 'mint-meadow', 'buttercup']
HIGHLAND_FOR = {'cream-puff': 'clotted-cream', 'strawberry-milk': 'strawberry-blonde', 'cocoa-spot': 'cinnamon-toast', 'honey-toast': 'ginger-snap',
                'oat-milk': 'clotted-cream', 'lilac-cloud': 'heather-mist', 'rainy-pebble': 'heather-mist', 'peach-fluff': 'marmalade',
                'mint-meadow': 'ginger-snap', 'buttercup': 'marmalade'}
HIGHLAND_OWN = set(HIGHLAND_FOR.values())
n = {'copied': 0, 'highland_alias': 0, 'base_alias': 0}
def cp(src, dst, key='copied'):
    os.makedirs(os.path.dirname(dst), exist_ok=True); shutil.copyfile(src, dst); n[key] += 1
def wanted(name):
    # skip the highland cream-puff handheld-source sheets (the phone shows clotted-cream through the cream-puff id)
    return 'cloverkin_highland_cow_cream-puff' not in name
# 1. flat sheets + hh + home + origin
for sub in ['', 'hh', 'home', 'origin']:
    d = os.path.join(STAGE, sub)
    for f in sorted(os.listdir(d)):
        p = os.path.join(d, f)
        if os.path.isfile(p) and f.endswith('.png') and wanted(f): cp(p, os.path.join(PX, sub, f))
# 2. run frames per look / palette
for look in LOOKS:
    for pal in sorted(os.listdir(os.path.join(STAGE, 'run', look))):
        if look == 'highland_cow' and pal == 'cream-puff': continue
        for f in sorted(os.listdir(os.path.join(STAGE, 'run', look, pal))):
            cp(os.path.join(STAGE, 'run', look, pal, f), os.path.join(PX, 'run', look, pal, f))
# 3. highland cow through the shared palette ids
def alias_tree(look, src_pal, dst_pal, key):
    for sub in ['', 'hh', 'home']:
        d = os.path.join(PX, sub)
        for f in sorted(os.listdir(d)):
            tag = f'cloverkin_{look}_{src_pal}'
            if f.startswith(tag) or f.startswith('tail_' + tag) or f.startswith('denpeek_' + tag):
                cp(os.path.join(d, f), os.path.join(d, f.replace(f'_{src_pal}', f'_{dst_pal}', 1)), key)
    rd = os.path.join(PX, 'run', look, src_pal)
    for f in sorted(os.listdir(rd)): cp(os.path.join(rd, f), os.path.join(PX, 'run', look, dst_pal, f), key)
for pal, hp in HIGHLAND_FOR.items(): alias_tree('highland_cow', hp, pal, 'highland_alias')
# 4. base-look aliases (lamb)
for pal in PALS:
    for sub in ['', 'home']:
        d = os.path.join(PX, sub)
        for f in sorted(os.listdir(d)):
            for pre in ['', 'tail_', 'denpeek_']:
                tag = f'{pre}cloverkin_{BASE}_{pal}'
                if f.startswith(tag) and f[len(tag):len(tag) + 1] in ('_', '.'):
                    cp(os.path.join(d, f), os.path.join(d, f.replace(f'cloverkin_{BASE}_', 'cloverkin_', 1)), 'base_alias')
    rd = os.path.join(PX, 'run', BASE, pal)
    for f in sorted(os.listdir(rd)): cp(os.path.join(rd, f), os.path.join(PX, 'run', pal, f), 'base_alias')
print(n)
