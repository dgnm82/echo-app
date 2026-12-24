#!/usr/bin/env python3
"""Wave 6 Cloverkin (Farm): add the family's music data (idempotent). Cloverkin plays in G major (do = G4, midi 67); its degree
data (motifs, warm-up, Echo It Back tiers) is the Purrling (F major) data moved up a whole step onto the cloverkin_* note samples
from tools/synth_cloverkin_audio.py, with farm names. Note names use the flat spelling the runtime uses for non-Howling families.
Touches: music/tunes.json (families, echo_it_back do_midi/render), music/wu_motifs.json + warmup.js (embedded copy),
music/motif.json (families + guards), music/tempo.json (loop tempos), music/goodbye_manifest.json (7 farm melodies)."""
import copy, json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']
SEMI = {'c': 0, 'c#': 1, 'db': 1, 'd': 2, 'd#': 3, 'eb': 3, 'e': 4, 'f': 5, 'f#': 6, 'gb': 6, 'g': 7, 'g#': 8, 'ab': 8, 'a': 9, 'a#': 10, 'bb': 10, 'b': 11}
SH = 2
NOTE = re.compile(r'^([a-g](?:#|b)?)(\d)$'); SAMP = re.compile(r'^twitchel_([a-g](?:s|b)?)(\d)$')
def midi(n): m = NOTE.match(n); return (int(m.group(2)) + 1) * 12 + SEMI[m.group(1)]
def name(m): return NAMES[m % 12] + str(m // 12 - 1)
def T(o, key=None):
    if isinstance(o, str):
        if NOTE.match(o): return name(midi(o) + SH)
        m = SAMP.match(o)
        if m: return 'cloverkin_' + name(midi(m.group(1).replace('s', '#') + m.group(2)) + SH)
        if key == 'pentatonic' and o in SEMI: return NAMES[(SEMI[o] + SH) % 12]
        return o.replace('twitchel', 'cloverkin')
    if isinstance(o, list):
        if key == 'midi' and all(isinstance(x, (int, float)) for x in o): return [x + SH for x in o]
        return [T(x, key) for x in o]
    if isinstance(o, dict):
        d = {k: T(v, k) for k, v in o.items()}
        if 'do_midi' in d and isinstance(d['do_midi'], int): d['do_midi'] = 67
        if 'hz' in d and 'midi' in d: d['hz'] = [round(440 * 2 ** ((m - 69) / 12), 2) for m in d['midi']]
        return d
    if key == 'do_midi' and o == 65: return 67
    return o
def add_fam(o, skip=()):   # every {slyte, whimber, twitchel} map gets cloverkin = T(twitchel)
    if isinstance(o, dict):
        for k, v in list(o.items()):
            if k in skip: continue
            add_fam(v, skip)
        if 'twitchel' in o and 'cloverkin' not in o and 'slyte' in o: o['cloverkin'] = T(copy.deepcopy(o['twitchel']), 'twitchel')
        if isinstance(o.get('do_midi'), dict) and 'cloverkin' in o['do_midi']: o['do_midi']['cloverkin'] = 67
    elif isinstance(o, list):
        for x in o: add_fam(x, skip)
    return o
def dump(p, d, ind):
    with open(p, 'w') as f: f.write(json.dumps(d, indent=ind, ensure_ascii=False) + '\n')
def ind_of(p): t = open(p).read(); return None if not t.startswith('{\n') else (len(t[2:]) - len(t[2:].lstrip(' ')))
# tunes.json
p = os.path.join(R, 'music/tunes.json'); ind = ind_of(p); t = json.load(open(p))
add_fam(t, skip=('songbook', 'families'))
if 'cloverkin' not in t['families']:
    f = T(copy.deepcopy(t['families']['twitchel']))
    f['key'] = 'G major'; f['catch']['name'] = 'Clover Meadow'
    f['pairs'] = {'clover': ['g4', 'b4'], 'carrot': ['a4', 'd5'], 'apple': ['b4', 'e5'], 'daisy': ['d5', 'g5'], 'bell': ['e5', 'a5'],
                  'honey_cake': ['g4', 'd5'], 'haybale': ['a4', 'e5'], 'mushroom': ['b4', 'd5'], 'pebble': ['d5', 'a5'], 'leaf': ['a4', 'b4'], 'token': ['g4', 'g5']}
    t['families']['cloverkin'] = f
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
fc = fold(t['families']['cloverkin']); used = set()
for new, old in (('barn', 'field'), ('pasture', 'meadow'), ('farmdusk', 'sunset'), ('orchardnight', 'stars'), ('barnnight', 'night')):   # the farm postcard fronts
    fc['postcards'].setdefault(new, copy.deepcopy(fc['postcards'][old]))
def walk(o, key=None):
    if isinstance(o, str) and NOTE.match(o) and key not in ('pentatonic', 'samples'): used.add(o)
    elif isinstance(o, list): [walk(x, key) for x in o]
    elif isinstance(o, dict): [walk(v, k) for k, v in o.items()]
walk(fc); fc['samples'] = sorted(used, key=midi); t['families']['cloverkin'] = fc
pr = t['families']['cloverkin']['pairs']
if 'cloverkin_token' in pr: pr['token'] = pr.pop('cloverkin_token')
t['home_sounds'] = sorted(set(t['home_sounds']) | {'lamb', 'piglet', 'highland_cow', 'pony', 'goat', 'bunny', 'donkey'})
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
if 'cloverkin' not in m['families']: m['families']['cloverkin'] = {'name': 'Clover Hop', 'do_midi': 67, 'motif': {'n': [[1, 0, 6], [3, 0, 6], [5, 0, 12], [6, 0, 6], [5, 0, 18]]}}
dump(p, m, ind)
# tempo.json
p = os.path.join(R, 'music/tempo.json'); ind = ind_of(p); tp = json.load(open(p))
TEMPO = {**{f'bg_cloverkin_day{s}_loop': {'bpm': 96, 'beatsPerBar': 4, 'beats': 64} for s in ('', '_t1', '_t2', '_t3')},
         **{f'bg_cloverkin_twilight{s}_loop': {'bpm': 72, 'beatsPerBar': 3, 'beats': 48} for s in ('', '_t1', '_t2', '_t3')},
         'game_meadow_dash_cloverkin_loop': {'bpm': 126, 'beatsPerBar': 4, 'beats': 64}}
tp.update(TEMPO); dump(p, tp, ind)
# goodbye manifest
p = os.path.join(R, 'music/goodbye_manifest.json'); ind = ind_of(p); g = json.load(open(p))
have = {x['animal'] for x in g['melodies']}
for a in ['lamb', 'piglet', 'highland_cow', 'pony', 'goat', 'bunny', 'donkey']:
    if a not in have: g['melodies'].append({'animal': a, 'file': 'goodbye_' + a, 'family': 'Cloverkin', 'palette': 'cloverkin', 'key': 'G major', 'bpm': 92, 'character': 'ukulele + toy accordion farewell (tools/synth_cloverkin_audio.py)'})
dump(p, g, ind)
print('music data ok')
