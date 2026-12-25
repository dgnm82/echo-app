#!/usr/bin/env python3
"""Wave 6C: add the Glimmerlings (Crystal Cavern) hotspot lists + E Lydian scale (idempotent).
The scene lists live only in scenes_hotspots.json (like the Tidelings ocean lists, reached through pixel.js GLIM_SCENES);
the scale also goes into the two embedded copies (scenes.js SCENE_HOTSPOTS, pixel.js DEFAULT_HOTSPOTS) by string insertion,
so those one-line JSON copies keep their exact serialization."""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import make_glimmerlings_art as A

SCALE = ['e4', 'f#4', 'g#4', 'a#4', 'b4', 'c#5', 'e5']
TIDE = '"tidelings": ["d4", "e4", "f#4", "a4", "b4", "d5"]'
GLIM = '"glimmerlings": ' + json.dumps(SCALE)

def after(d, key, items):
    out = {}
    for k, v in d.items():
        if k in items: continue
        out[k] = v
        if k == key: out.update(items)
    return out

def main():
    lists = A.hotspots()
    p = os.path.join(ROOT, 'scenes_hotspots.json')
    d = json.load(open(p))
    d['scales'] = after(d['scales'], 'tidelings', {'glimmerlings': SCALE})
    d['scenes'] = after(d['scenes'], 'lighthouse_pier', lists)
    d = after(d, 'lighthouse_pier', lists)
    txt = json.dumps(d, indent=2)
    open(p, 'w').write(txt)
    mirror = '/workspace/echo/ios_design/scene_hotspots.json'
    if os.path.exists(mirror): open(mirror, 'w').write(txt)   # Zane builder input mirrors scenes_hotspots.json
    for f in ['scenes.js', 'pixel.js']:
        fp = os.path.join(ROOT, f); t = open(fp).read()
        if GLIM not in t:
            assert t.count(TIDE) == 1, f
            t = t.replace(TIDE, TIDE + ', ' + GLIM)
            open(fp, 'w').write(t)
    print('hotspots:', {k: len(v) for k, v in lists.items()}, 'scale:', SCALE)

if __name__ == '__main__':
    main()
