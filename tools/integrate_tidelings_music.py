#!/usr/bin/env python3
"""Wave 6B Tidelings (Ocean): add the family's music data (idempotent). Tidelings play in D major (do = D4, midi 62); their degree
data (motifs, warm-up, Echo It Back tiers) is the Purrling (F major) data moved down a minor third onto the tidelings_* note samples
from tools/synth_tidelings_audio.py, with ocean names. Note names use the flat spelling the runtime uses for non-Howling families.
Touches: music/tunes.json (families, echo_it_back do_midi/render), music/wu_motifs.json + warmup.js (embedded copy),
music/motif.json (families + guards), music/tempo.json (loop tempos), music/goodbye_manifest.json (8 ocean melodies)."""
import copy, json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']
SEMI = {'c': 0, 'c#': 1, 'db': 1, 'd': 2, 'd#': 3, 'eb': 3, 'e': 4, 'f': 5, 'f#': 6, 'gb': 6, 'g': 7, 'g#': 8, 'ab': 8, 'a': 9, 'a#': 10, 'bb': 10, 'b': 11}
SH = -3
NOTE = re.compile(r'^([a-g](?:#|b)?)(\d)$'); SAMP = re.compile(r'^twitchel_([a-g](?:s|b)?)(\d)$')
def midi(n): m = NOTE.match(n); return (int(m.group(2)) + 1) * 12 + SEMI[m.group(1)]
def name(m): return NAMES[m % 12] + str(m // 12 - 1)
def T(o, key=None):
    if isinstance(o, str):
        if NOTE.match(o): return name(midi(o) + SH)
        m = SAMP.match(o)
        if m: return 'tidelings_' + name(midi(m.group(1).replace('s', '#') + m.group(2)) + SH)
        if key == 'pentatonic' and o in SEMI: return NAMES[(SEMI[o] + SH) % 12]
        return o.replace('twitchel', 'tidelings')
    if isinstance(o, list):
        if key == 'midi' and all(isinstance(x, (int, float)) for x in o): return [x + SH for x in o]
        return [T(x, key) for x in o]
    if isinstance(o, dict):
        d = {k: T(v, k) for k, v in o.items()}
        if 'do_midi' in d and isinstance(d['do_midi'], int): d['do_midi'] = 62
        if 'hz' in d and 'midi' in d: d['hz'] = [round(440 * 2 ** ((m - 69) / 12), 2) for m in d['midi']]
        return d
    if key == 'do_midi' and o == 65: return 62
    return o
def add_fam(o, skip=()):   # every {slyte, whimber, twitchel} map gets tidelings = T(twitchel)
    if isinstance(o, dict):
        for k, v in list(o.items()):
            if k in skip: continue
            add_fam(v, skip)
        if 'twitchel' in o and 'tidelings' not in o and 'slyte' in o: o['tidelings'] = T(copy.deepcopy(o['twitchel']), 'twitchel')
        if isinstance(o.get('do_midi'), dict) and 'tidelings' in o['do_midi']: o['do_midi']['tidelings'] = 62
    elif isinstance(o, list):
        for x in o: add_fam(x, skip)
    return o
def dump(p, d, ind):
    with open(p, 'w') as f: f.write(json.dumps(d, indent=ind, ensure_ascii=False) + '\n')
def ind_of(p): t = open(p).read(); return None if not t.startswith('{\n') else (len(t[2:]) - len(t[2:].lstrip(' ')))
# tunes.json
p = os.path.join(R, 'music/tunes.json'); ind = ind_of(p); t = json.load(open(p))
add_fam(t, skip=('songbook', 'families'))
if 'tidelings' not in t['families']:
    f = T(copy.deepcopy(t['families']['twitchel']))
    f['key'] = 'D major'; f['catch']['name'] = 'Bubble Catch'
    f['pairs'] = {'shell': ['d4', 'gb4'], 'starfish': ['e4', 'a4'], 'pearl': ['gb4', 'b4'], 'seaglass': ['a4', 'd5'], 'kelp': ['b4', 'e5'],
                  'conch': ['d4', 'a4'], 'bubble': ['e4', 'b4'], 'sanddollar': ['gb4', 'd5'], 'seagrapes': ['a4', 'e5'], 'pebble': ['b4', 'gb5'], 'token': ['d4', 'd5']}
    t['families']['tidelings'] = f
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
fc = fold(t['families']['tidelings']); used = set()
for new, old in (('cove', 'field'), ('reef', 'meadow'), ('pier', 'meadow'), ('piersunset', 'sunset'), ('reefnight', 'stars'), ('covenight', 'night')):   # the ocean postcard fronts
    fc['postcards'].setdefault(new, copy.deepcopy(fc['postcards'][old]))
def walk(o, key=None):
    if isinstance(o, str) and NOTE.match(o) and key not in ('pentatonic', 'samples'): used.add(o)
    elif isinstance(o, list): [walk(x, key) for x in o]
    elif isinstance(o, dict): [walk(v, k) for k, v in o.items()]
walk(fc); fc['samples'] = sorted(used, key=midi); t['families']['tidelings'] = fc
pr = t['families']['tidelings']['pairs']
if 'tidelings_token' in pr: pr['token'] = pr.pop('tidelings_token')
t['home_sounds'] = sorted(set(t['home_sounds']) | {'sea_otter', 'seal', 'dolphin', 'sea_turtle', 'penguin', 'octopus', 'seahorse', 'hermit_crab'})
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
if 'tidelings' not in m['families']: m['families']['tidelings'] = {'name': 'Tide Bubble', 'do_midi': 62, 'motif': {'n': [[1, 0, 6], [2, 0, 6], [3, 0, 6], [5, 0, 12], [6, 0, 6], [5, 0, 18]]}}
dump(p, m, ind)
# tempo.json
p = os.path.join(R, 'music/tempo.json'); ind = ind_of(p); tp = json.load(open(p))
TEMPO = {**{f'bg_tidelings_day{s}_loop': {'bpm': 92, 'beatsPerBar': 4, 'beats': 64} for s in ('', '_t1', '_t2', '_t3')},
         **{f'bg_tidelings_twilight{s}_loop': {'bpm': 70, 'beatsPerBar': 3, 'beats': 48} for s in ('', '_t1', '_t2', '_t3')},
         'game_current_glide_tidelings_loop': {'bpm': 120, 'beatsPerBar': 4, 'beats': 64}}
tp.update(TEMPO); dump(p, tp, ind)
# goodbye manifest
p = os.path.join(R, 'music/goodbye_manifest.json'); ind = ind_of(p); g = json.load(open(p))
have = {x['animal'] for x in g['melodies']}
for a in ['sea_otter', 'seal', 'dolphin', 'sea_turtle', 'penguin', 'octopus', 'seahorse', 'hermit_crab']:
    if a not in have: g['melodies'].append({'animal': a, 'file': 'goodbye_' + a, 'family': 'Tidelings', 'palette': 'tidelings', 'key': 'D major', 'bpm': 88, 'character': 'steel pan + marimba farewell, glass sparkle for octopus / seahorse (tools/synth_tidelings_audio.py)'})
dump(p, g, ind)
print('music data ok')
