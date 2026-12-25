#!/usr/bin/env python3
"""Wave 6C Glimmerlings (Crystal Cavern): add the family's music data (idempotent). Glimmerlings play in E (do = E4, midi 64) with the
Lydian sparkle; their degree data (motifs, warm-up, Echo It Back tiers) is the Purrling (F Lydian) data moved down a half step onto the
glimmerlings_* note samples from tools/synth_glimmerlings_audio.py, with cave names. Note names use the flat spelling the runtime uses for non-Howling families.
Touches: music/tunes.json (families, echo_it_back do_midi/render), music/wu_motifs.json + warmup.js (embedded copy),
music/motif.json (families + guards), music/tempo.json (loop tempos), music/goodbye_manifest.json (8 cave melodies)."""
import copy, json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']
SEMI = {'c': 0, 'c#': 1, 'db': 1, 'd': 2, 'd#': 3, 'eb': 3, 'e': 4, 'f': 5, 'f#': 6, 'gb': 6, 'g': 7, 'g#': 8, 'ab': 8, 'a': 9, 'a#': 10, 'bb': 10, 'b': 11}
SH = -1
NOTE = re.compile(r'^([a-g](?:#|b)?)(\d)$'); SAMP = re.compile(r'^twitchel_([a-g](?:s|b)?)(\d)$')
def midi(n): m = NOTE.match(n); return (int(m.group(2)) + 1) * 12 + SEMI[m.group(1)]
def name(m): return NAMES[m % 12] + str(m // 12 - 1)
def T(o, key=None):
    if isinstance(o, str):
        if NOTE.match(o): return name(midi(o) + SH)
        m = SAMP.match(o)
        if m: return 'glimmerlings_' + name(midi(m.group(1).replace('s', '#') + m.group(2)) + SH)
        if key == 'pentatonic' and o in SEMI: return NAMES[(SEMI[o] + SH) % 12]
        return o.replace('twitchel', 'glimmerlings')
    if isinstance(o, list):
        if key == 'midi' and all(isinstance(x, (int, float)) for x in o): return [x + SH for x in o]
        return [T(x, key) for x in o]
    if isinstance(o, dict):
        d = {k: T(v, k) for k, v in o.items()}
        if 'do_midi' in d and isinstance(d['do_midi'], int): d['do_midi'] = 64
        if 'hz' in d and 'midi' in d: d['hz'] = [round(440 * 2 ** ((m - 69) / 12), 2) for m in d['midi']]
        return d
    if key == 'do_midi' and o == 65: return 64
    return o
def add_fam(o, skip=()):   # every {slyte, whimber, twitchel} map gets glimmerlings = T(twitchel)
    if isinstance(o, dict):
        for k, v in list(o.items()):
            if k in skip: continue
            add_fam(v, skip)
        if 'twitchel' in o and 'glimmerlings' not in o and 'slyte' in o: o['glimmerlings'] = T(copy.deepcopy(o['twitchel']), 'twitchel')
        if isinstance(o.get('do_midi'), dict) and 'glimmerlings' in o['do_midi']: o['do_midi']['glimmerlings'] = 64
    elif isinstance(o, list):
        for x in o: add_fam(x, skip)
    return o
def dump(p, d, ind):
    with open(p, 'w') as f: f.write(json.dumps(d, indent=ind, ensure_ascii=False) + '\n')
def ind_of(p): t = open(p).read(); return None if not t.startswith('{\n') else (len(t[2:]) - len(t[2:].lstrip(' ')))
# tunes.json
p = os.path.join(R, 'music/tunes.json'); ind = ind_of(p); t = json.load(open(p))
add_fam(t, skip=('songbook', 'families'))
if 'glimmerlings' not in t['families']:
    f = T(copy.deepcopy(t['families']['twitchel']))
    f['key'] = 'E Lydian'; f['catch']['name'] = 'Gem Catch'
    f['pairs'] = {'crystal': ['e4', 'ab4'], 'gem': ['gb4', 'b4'], 'geode': ['ab4', 'db5'], 'glowshroom': ['bb4', 'e5'], 'lantern': ['b4', 'gb5'],
                  'moonstone': ['e4', 'b4'], 'dewdrop': ['gb4', 'db5'], 'spiral': ['ab4', 'e5'], 'bell': ['bb4', 'gb5'], 'pebble': ['db5', 'ab5'], 'token': ['e4', 'e5']}
    t['families']['glimmerlings'] = f
def fold(o, key=None):   # keep every family-tune note inside c4..c6 (tunes.json range): a note pushed past c6 by the whole-step move drops an octave
    if isinstance(o, str) and NOTE.match(o) and key != 'pentatonic':
        m = midi(o)
        while m > 84: m -= 12
        while m < 60: m += 12
        return name(m)
    if isinstance(o, list): return [fold(x, key) for x in o]
    if isinstance(o, dict):
        ns = o.get('notes') if isinstance(o.get('notes'), list) and all(isinstance(x, str) and NOTE.match(x) for x in o.get('notes')) else None
        if ns and max(map(midi, ns)) > 84 and min(map(midi, ns)) - 12 >= 60: o = dict(o, notes=[name(midi(x) - 12) for x in ns])   # whole tune down an octave keeps its shape
        d = {k: fold(v, k) for k, v in o.items()}
        if 'notes' in d and 'midi' in d: d['midi'] = [midi(n) for n in d['notes']]
        if 'notes' in d and 'hz' in d: d['hz'] = [round(440 * 2 ** ((midi(n) - 69) / 12), 2) for n in d['notes']]
        return d
    return o
fc = fold(t['families']['glimmerlings']); used = set()
for new, old in (('cavern', 'field'), ('tunnel', 'meadow'), ('lake', 'meadow'), ('grotto', 'sunset'), ('lakenight', 'stars'), ('cavernnight', 'night')):   # the cave postcard fronts
    fc['postcards'].setdefault(new, copy.deepcopy(fc['postcards'][old]))
def walk(o, key=None):
    if isinstance(o, str) and NOTE.match(o) and key not in ('pentatonic', 'samples'): used.add(o)
    elif isinstance(o, list): [walk(x, key) for x in o]
    elif isinstance(o, dict): [walk(v, k) for k, v in o.items()]
walk(fc); fc['samples'] = sorted(used, key=midi); t['families']['glimmerlings'] = fc
pr = t['families']['glimmerlings']['pairs']
if 'glimmerlings_token' in pr: pr['token'] = pr.pop('glimmerlings_token')
t['home_sounds'] = sorted(set(t['home_sounds']) | {'glow_axolotl', 'crystal_bat', 'gem_gecko', 'crystal_hedgehog', 'quartz_mole', 'glow_beetle', 'opal_snail', 'lumen_moth'})
dump(p, t, ind)
# wu_motifs.json + warmup.js embedded copy
p = os.path.join(R, 'music/wu_motifs.json'); ind = ind_of(p); w = add_fam(json.load(open(p))); dump(p, w, ind)
p = os.path.join(R, 'warmup.js'); s = open(p).read(); i = s.index('{"_about"'); dep = 0
for k, ch in enumerate(s[i:]):
    dep += ch == '{'; dep -= ch == '}'
    if dep == 0: j = i + k + 1; break
s = s[:i] + json.dumps(w, ensure_ascii=False, separators=(',', ':')) + s[j:]; open(p, 'w').write(s)
# motif.json
p = os.path.join(R, 'music/motif.json'); ind = ind_of(p); m = json.load(open(p))
if 'glimmerlings' not in m['families']: m['families']['glimmerlings'] = {'name': 'Crystal Twinkle', 'do_midi': 64, 'motif': {'n': [[1, 0, 6], [2, 0, 6], [3, 0, 6], [5, 0, 12], [6, 0, 6], [5, 0, 18]]}}
dump(p, m, ind)
# tempo.json
p = os.path.join(R, 'music/tempo.json'); ind = ind_of(p); tp = json.load(open(p))
TEMPO = {**{f'bg_glimmerlings_day{s}_loop': {'bpm': 92, 'beatsPerBar': 4, 'beats': 64} for s in ('', '_t1', '_t2', '_t3')},
         **{f'bg_glimmerlings_twilight{s}_loop': {'bpm': 70, 'beatsPerBar': 3, 'beats': 48} for s in ('', '_t1', '_t2', '_t3')},
         'game_crystal_rail_glimmerlings_loop': {'bpm': 120, 'beatsPerBar': 4, 'beats': 64}}
tp.update(TEMPO); dump(p, tp, ind)
# goodbye manifest
p = os.path.join(R, 'music/goodbye_manifest.json'); ind = ind_of(p); g = json.load(open(p))
have = {x['animal'] for x in g['melodies']}
for a in ['glow_axolotl', 'crystal_bat', 'gem_gecko', 'crystal_hedgehog', 'quartz_mole', 'glow_beetle', 'opal_snail', 'lumen_moth']:
    if a not in have: g['melodies'].append({'animal': a, 'file': 'goodbye_' + a, 'family': 'Glimmerlings', 'palette': 'glimmerlings', 'key': 'E Lydian', 'bpm': 88, 'character': 'celesta + harp farewell, glass shimmer for the bat / moth (tools/synth_glimmerlings_audio.py)'})
dump(p, g, ind)
print('music data ok')
