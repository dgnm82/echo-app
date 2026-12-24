#!/usr/bin/env python3
"""Wave 6 Cloverkin: farm postcard fronts (152x80, same size as px/pc_*.png), cropped from the Cloverkin farm art
(tools/make_cloverkin_art.py). Deterministic; re-run after that art changes."""
import os
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# name: (art file under px/, top of the 180x95 crop)
CARDS = {'barn': ('dens/scenery/flat_farm_day', 112), 'barnnight': ('dens/scenery/flat_farm_night', 100),
         'pasture': ('scenes/cloverkin_meadow_day', 120), 'farmdusk': ('scenes/cloverkin_meadow_dusk', 120), 'orchardnight': ('scenes/cloverkin_grove_twi', 40)}
for n, (src, top) in CARDS.items():
    im = Image.open(os.path.join(R, 'px', src + '.png')).convert('RGBA')
    c = im.crop((0, top, 180, top + 95)).resize((152, 80), Image.LANCZOS)
    c.save(os.path.join(R, 'px', 'pc_' + n + '.png'), optimize=True)
    print('px/pc_' + n + '.png')
