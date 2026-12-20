#!/usr/bin/env python3
# Wave 2 scenery: copy Pixal's approved layered home mockups (day + true night) into px/dens/scenery/ and add more stars
# to the true-night sky (Daniel, Dec 20: "maybe some more stars would be pretty"). Stars use the mockup's own star palette
# and shapes (1px dots, 5px plus stars). Prints the visible star list (plane px) used for the tappable stars.
import json, os, random, shutil, sys
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = sys.argv[1] if len(sys.argv) > 1 else '/workspace/echo/pm/wave1_shots/scenery'
OUT = os.path.join(R, 'px/dens/scenery')
os.makedirs(OUT, exist_ok=True)
DAY = ['L0_sky', 'L1_far', 'L2_meadow', 'L3_trees', 'L4_bushes', 'L5_details']
NIGHT = DAY + ['L6_fireflies']
for k in DAY: shutil.copy(f'{SRC}/layers_day/{k}.png', f'{OUT}/day_{k}.png')
for k in NIGHT:
    if k != 'L0_sky': shutil.copy(f'{SRC}/layers_night/{k}.png', f'{OUT}/night_{k}.png')

sky = Image.open(f'{SRC}/layers_night/L0_sky.png').convert('RGBA')
comp = Image.open(f'{SRC}/layers_night/composite_196x336.png').convert('RGBA')
over = [Image.open(f'{SRC}/layers_night/{k}.png').convert('RGBA') for k in NIGHT[1:6]]
STAR = {(185, 195, 238), (242, 244, 255), (255, 251, 224), (201, 210, 245), (127, 140, 196)}
def visible_sky(x, y):
    return all(o.getpixel((x, y))[3] == 0 for o in over)
# existing stars: star-coloured L0 pixels that are still visible in the composite, grouped into blobs
px = sky.load()
pts = [(x, y) for y in range(200) for x in range(196) if px[x, y][:3] in STAR and visible_sky(x, y)]
S = set(pts); seen = set(); stars = []
for p in pts:
    if p in seen: continue
    st = [p]; seen.add(p); c = []
    while st:
        a = st.pop(); c.append(a)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (a[0] + dx, a[1] + dy)
                if q in S and q not in seen: seen.add(q); st.append(q)
    xs = [q[0] for q in c]; ys = [q[1] for q in c]
    cx, cy = (min(xs) + max(xs)) // 2, (min(ys) + max(ys)) // 2
    if len(c) > 40: continue   # the moon
    stars.append([cx, cy, 1 if len(c) >= 5 else 0])
# moon + clouds exclusion from the L0 art itself
moon = [(x, y) for y in range(60, 100) for x in range(115, 160) if px[x, y][0] > 190 and px[x, y][1] > 180 and px[x, y][2] < 235]
mx = sum(p[0] for p in moon) / len(moon); my = sum(p[1] for p in moon) / len(moon)
def cloud(x, y):
    r, g, b = px[x, y][:3]
    return b > r + 20 and r > 60 and r < 150 and g > 70 and abs(g - r) < 40 and b < 200 and (r, g, b) not in STAR
rnd = random.Random(20)
added = 0; tries = 0
while added < 34 and tries < 20000:
    tries += 1
    x = rnd.randrange(2, 194); y = rnd.randrange(3, 140)
    if (x - mx) ** 2 + (y - my) ** 2 < 20 ** 2: continue
    if not visible_sky(x, y) or cloud(x, y): continue
    if any((x - a) ** 2 + (y - b) ** 2 < 30 for a, b, _ in stars): continue
    big = rnd.random() > 0.82
    if big:
        if not all(visible_sky(x + dx, y + dy) and not cloud(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))): big = False
    if big:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): sky.putpixel((x + dx, y + dy), (201, 210, 245, 255))
        sky.putpixel((x, y), (255, 251, 224, 255))
    else:
        sky.putpixel((x, y), rnd.choice([(242, 244, 255, 255), (185, 195, 238, 255), (185, 195, 238, 255), (127, 140, 196, 255)]))
    stars.append([x, y, 1 if big else 0]); added += 1
sky.save(f'{OUT}/night_L0_sky.png')
stars.sort(key=lambda s: (s[0], s[1]))
json.dump(stars, open(f'{OUT}/night_stars.json', 'w'))
print('added', added, 'total', len(stars), 'moon', round(mx, 1), round(my, 1))
print(json.dumps(stars))
