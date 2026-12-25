#!/usr/bin/env python3
"""Wave 6C Glimmerlings (Crystal Cavern) audio: the family's own sparkly cave voice, rendered deterministically (numpy + ffmpeg).
Voice = a celesta (bright bell partials, soft hammer) doubled by a soft harp pluck, with glass-bell pads, water-drip plinks and
crystal-tap percussion; the bat and moth add an airy glass shimmer. E major pentatonic with the Lydian sparkle (A#) in every melody.
Writes (32 kHz mono; music .ogg q3 + 8-bit .wav, sfx .mp3; about -20 dBFS RMS, peaks <= -3 dBFS):
  music/notes/glimmerlings_<note>.{ogg,wav}  chromatic E4..F#6 (flat spelling, as echoback/jampad spell non-Howling notes)
  music/bg_glimmerlings_{day,twilight}[_t1|_t2|_t3]_loop, game_{crystal_pairs,gem_rows,gem_catch,geode_tower,crystal_rail_glimmerlings}_loop,
  goodbye_<animal>, home_<animal>, pet_hum_glimmerlings
  sfx/glimmerlings_<mood>_<1-3>.mp3, glimmerlings_{twinkle,drip,crystaltap,arrival,release,pet_motif,ring}.mp3, bondup_sting_glimmerlings.mp3
Usage: python3 tools/synth_glimmerlings_audio.py [--only notes|loops|sfx]   (prints the loop tempo table for music/tempo.json)"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SR = 32000
NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']
ANIMALS = ['glow_axolotl', 'crystal_bat', 'gem_gecko', 'crystal_hedgehog', 'quartz_mole', 'glow_beetle', 'opal_snail', 'lumen_moth']
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def nm(m): return NAMES[m % 12] + str(m // 12 - 1)
D4 = 64                                   # the family root (E4; the name is kept from the Tidelings tool)
PENT = [0, 2, 4, 7, 9]                    # E F# G# B C# (semitones above E); the melodies add the Lydian A#
def tt(dur): return np.arange(int(dur * SR)) / SR
def pan(f, dur):
    """celesta: a soft hammer 'ting' - fundamental + bright inharmonic bell partials that fade fast, a long gentle ring"""
    t = tt(dur); env = np.exp(-t * 2.2) * np.minimum(1, t / .002)
    w = (np.sin(2 * np.pi * f * t) + .45 * np.sin(2 * np.pi * 2.0 * f * t + .3) * np.exp(-t * 2.5)
         + .3 * np.sin(2 * np.pi * 4.07 * f * t) * np.exp(-t * 7) + .14 * np.sin(2 * np.pi * 6.9 * f * t) * np.exp(-t * 16)
         + .08 * np.sin(2 * np.pi * 1.003 * f * t))
    return w * env * .42
def marimba(f, dur):
    """soft harp pluck: harmonics that decay faster the higher they are"""
    t = tt(dur); env = np.minimum(1, t / .003)
    w = sum(np.sin(2 * np.pi * k * f * t) * np.exp(-t * (2.2 + 2.4 * k)) / k ** 1.3 for k in range(1, 7))
    return w * env * .42
def glass(f, dur):
    """glass-bell pad: a slow bowed glass with a shimmer"""
    t = tt(dur); a = min(.12, dur * .3); r = min(.3, dur * .5)
    env = np.minimum(1, t / a) * np.minimum(1, (dur - t) / r).clip(0, 1)
    return (np.sin(2 * np.pi * f * t + .002 * f * np.sin(2 * np.pi * 4.5 * t)) + .3 * np.sin(2 * np.pi * 2 * f * t) + .1 * np.sin(2 * np.pi * 3.01 * f * t)) * env * .22
def bubble(f=900, dur=.09):
    """a water drip 'plink': a quick upward pitch bend with a round ring"""
    t = tt(dur * 1.6); fr = f * (1 + 1.2 * np.minimum(1, t / (dur * .35))); ph = 2 * np.pi * np.cumsum(fr) / SR
    return np.sin(ph) * np.exp(-t * 30) * np.minimum(1, t / .0015)
def shaker(dur=.08, seed=1):
    """crystal tap: a tiny high glassy tick (noise through a narrow high band + two bell partials)"""
    n = int(dur * SR); t = np.arange(n) / SR; rng = np.random.default_rng(seed); nz = rng.normal(0, 1, n)
    sp = np.fft.rfft(nz); fr = np.fft.rfftfreq(n, 1 / SR); sp *= np.exp(-((fr - 7800) / 1400) ** 2)
    f0 = 3200 + 400 * (seed % 3)
    return (np.fft.irfft(sp, n) * 2 + .5 * np.sin(2 * np.pi * f0 * t) + .25 * np.sin(2 * np.pi * f0 * 2.76 * t)) * np.exp(-t * 60) * np.minimum(1, t / .001)
def block(f=920, dur=.09):
    """crystal tap on a geode: a bright glassy knock"""
    t = tt(dur * 1.5); rng = np.random.default_rng(int(f))
    return (np.sin(2 * np.pi * f * 2 * t) * .7 + np.sin(2 * np.pi * f * 2 * 2.76 * t) * .35) * np.exp(-t * 40) + rng.normal(0, .12, len(t)) * np.exp(-t * 400)
def bass(f, dur):
    t = tt(dur); return (np.sin(2 * np.pi * f * t) * .9 + .25 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 2.4) * np.minimum(1, t / .006)
def mix(dst, src, at):
    i = int(at * SR); j = min(len(dst), i + len(src))
    if i < len(dst): dst[i:j] += src[:j - i]
def master(x, rms_db=-20.0, peak_db=-3.0):
    x = x - x.mean(); r = np.sqrt((x ** 2).mean()) + 1e-9; x = x * (10 ** (rms_db / 20) / r)
    pk = 10 ** (peak_db / 20); return np.tanh(x / pk) * pk
def write(x, base, kinds):
    os.makedirs(os.path.dirname(base), exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tf: tmp = tf.name
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(tmp, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    for k in kinds:
        a = {'ogg': ['-c:a', 'libvorbis', '-q:a', '3'], 'wav': ['-c:a', 'pcm_u8'], 'mp3': ['-c:a', 'libmp3lame', '-b:a', '64k']}[k]
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-ar', str(SR), '-ac', '1'] + a + [base + '.' + k], check=True)
    os.unlink(tmp)
def voice_note(m, dur, mar=.45):
    f = hz(m); return pan(f, dur) + marimba(f, dur) * mar

# ---------------------------------------------------------------- notes
def notes():
    for m in range(64, 91):   # E4..F#6
        x = voice_note(m, 1.06); fade = np.minimum(1, (1.06 - np.arange(len(x)) / SR) / .12).clip(0, 1); x *= fade
        write(master(x, -20, -3), os.path.join(R, 'music/notes', 'glimmerlings_' + nm(m)), ('ogg', 'wav'))
    return 91 - 64

# ---------------------------------------------------------------- loops
CH = {k: [m + 2 for m in v] for k, v in {'D': [50, 54, 57], 'G': [55, 59, 62], 'A': [57, 61, 64], 'Bm': [59, 62, 66], 'Em': [52, 55, 59], 'E': [52, 56, 59]}.items()}   # the Tidelings chord names, a tone up (E major; 'E' = the F# Lydian II)
def chord_tones(c): return [m + 12 for m in CH[c]]
def melody(prog, bpb, rng, lydian=False):
    scale = PENT + ([6] if lydian else [])
    pent = sorted(D4 + o + d for o in (-12, 0, 12) for d in scale); out = []; cur = 76
    for b, c in enumerate(prog):
        ct = [m for m in pent if (m - CH[c][0]) % 12 in [(x - CH[c][0]) % 12 for x in CH[c]] and 68 <= m <= 85]
        cur = min(ct, key=lambda m: abs(m - cur)) if ct else cur; out.append((b * bpb, cur, 1))
        for k in range(1, bpb):
            if rng.random() < .3: continue
            i = pent.index(cur) if cur in pent else 6; i = max(0, min(len(pent) - 1, i + rng.choice([-1, 1, 1, -2, 2]))); cur = max(68, min(85, pent[i]))
            out.append((b * bpb + k, cur, 1))
    return out
def loop(bpm, bpb, prog, layers, seed, swing=0.0, lydian=False):
    beat = 60 / bpm; nb = len(prog) * bpb; dur = nb * beat; x = np.zeros(int(dur * SR) + SR); rng = np.random.default_rng(seed)
    mel = melody(prog, bpb, rng, lydian)
    for bi, c in enumerate(prog):
        t0 = bi * bpb * beat
        if 'bass' in layers:
            mix(x, bass(hz(CH[c][0] - 12), beat * 1.8) * .6, t0)
            if bpb == 4: mix(x, bass(hz(CH[c][2] - 12), beat * 1.4) * .45, t0 + 2 * beat)
        if 'mar' in layers:   # marimba arpeggio
            for k in range(bpb):
                m = chord_tones(c)[k % 3] + (12 if k == bpb - 1 else 0)
                mix(x, marimba(hz(m), beat) * .5, t0 + k * beat + (swing * beat if k % 2 else 0))
        if 'pad' in layers: mix(x, sum(glass(hz(m), bpb * beat) for m in chord_tones(c)) * .5, t0)
        if 'shake' in layers:
            for k in range(bpb * 2): mix(x, shaker(.07, bi * 8 + k) * (.32 if k % 2 == 0 else .18), t0 + k * beat / 2)
        if 'bub' in layers and bi % 2 == 1: mix(x, bubble(1100 + 140 * (bi % 3)) * .25, t0 + (bpb - .5) * beat)
    if 'mel' in layers:
        for b, m, l in mel: mix(x, voice_note(m, beat * l * 1.3, .3) * .45, b * beat)
    n = int(round(dur * SR)); tail = x[n:]; x = x[:n]; x[:len(tail)] += tail   # seamless loop
    return master(x), dur, nb
LOOPS = {}
def loops():
    day = ['D', 'G', 'D', 'A', 'D', 'G', 'A', 'D', 'Bm', 'G', 'D', 'A', 'D', 'G', 'A', 'D']
    twi = ['D', 'E', 'D', 'A', 'D', 'E', 'G', 'D', 'Bm', 'E', 'G', 'A', 'D', 'E', 'A', 'D']   # E major = the Lydian colour
    full = ['bass', 'mar', 'shake', 'mel', 'pad', 'bub']
    tiers = {'_t1': ['bass', 'mar'], '_t2': ['bass', 'mar', 'shake'], '_t3': ['bass', 'mar', 'shake', 'mel'], '': full}
    for band, prog, bpm, bpb, seed in (('day', day, 92, 4, 31), ('twilight', twi, 70, 3, 32)):
        for suf, lay in tiers.items():
            lay2 = [l for l in lay if not (band == 'twilight' and l == 'shake')] + (['pad'] if band == 'twilight' and 'pad' not in lay else [])
            x, dur, nb = loop(bpm, bpb, prog, lay2, seed, lydian=True)   # the Lydian sparkle day and night
            write(x, os.path.join(R, 'music', f'bg_glimmerlings_{band}{suf}_loop'), ('ogg', 'wav'))
            LOOPS[f'bg_glimmerlings_{band}{suf}_loop'] = {'bpm': bpm, 'beatsPerBar': bpb, 'beats': nb}
    games = {'crystal_pairs': (100, ['D', 'Bm', 'G', 'A'] * 3, 41), 'gem_rows': (106, ['D', 'G', 'A', 'D'] * 3, 42),
             'gem_catch': (114, ['D', 'A', 'Bm', 'G'] * 3, 43), 'geode_tower': (104, ['G', 'D', 'A', 'D'] * 3, 44),
             'crystal_rail_glimmerlings': (120, ['D', 'G', 'D', 'A', 'D', 'G', 'A', 'D', 'Bm', 'G', 'D', 'A', 'D', 'G', 'A', 'D'], 45)}
    for g, (bpm, prog, seed) in games.items():
        x, dur, nb = loop(bpm, 4, prog, ['bass', 'mar', 'shake', 'mel', 'bub'], seed, swing=.06 if g.startswith('crystal_rail') else 0, lydian=True)
        write(x, os.path.join(R, 'music', f'game_{g}_loop'), ('ogg', 'wav'))
        if g.startswith('crystal_rail'): LOOPS[f'game_{g}_loop'] = {'bpm': bpm, 'beatsPerBar': 4, 'beats': nb}

# ---------------------------------------------------------------- phrases (sfx + short cues)
def phrase(seq, bpm=120, mar=.45, tail=.6, extra=None, inst=None):
    beat = 60 / bpm; dur = sum(l for _, l in seq) * beat + tail + .6; x = np.zeros(int(dur * SR)); t = 0
    for m, l in seq:
        if m: mix(x, (inst(hz(m), l * beat + .5) if inst else voice_note(m, l * beat + .5, mar)) * .6, t)
        t += l * beat
    if extra: extra(x)
    return x
def bubbles_sfx():
    """twinkle: a little run of celesta sparkles"""
    x = np.zeros(int(.9 * SR))
    for i, (at, m) in enumerate(((0, 88), (.07, 92), (.14, 95), (.22, 100))): mix(x, pan(hz(m), .5) * (.7 - .1 * i), at)
    return x
def splash():
    """cave drips: three water-drip plinks with a soft echo"""
    y = np.zeros(int(1.0 * SR))
    for at, f, v in ((0, 1300, 1), (.22, 1650, .7), (.5, 1150, .8)):
        mix(y, bubble(f, .07) * v, at); mix(y, bubble(f, .07) * v * .3, at + .13)
    return y
def shelltap():
    x = np.zeros(int(.9 * SR))
    for i, at in enumerate((0, .14, .28, .5)): mix(x, block(1250 if i % 2 == 0 else 980, .1), at)
    return x
def stroke():
    """a crystal ledge ringing as Echo lands: a high glass 'ting' with a bell partial"""
    x = np.zeros(int(.6 * SR)); mix(x, pan(hz(88), .55) * .8, 0); mix(x, shaker(.06, 2) * .4, 0); return x
def sfx():
    P = lambda *a: os.path.join(R, 'sfx', *a); g = D4 + 12
    moods = {
        'happy': [[(g, .5), (g + 4, .5), (g + 7, 1)], [(g + 2, .5), (g + 7, .5), (g + 9, 1)], [(g + 4, .5), (g + 7, .5), (g + 12, 1)]],
        'excited': [[(g, .25), (g + 4, .25), (g + 7, .25), (g + 12, .75)], [(g + 7, .25), (g + 9, .25), (g + 12, .25), (g + 14, .75)], [(g + 2, .25), (g + 7, .25), (g + 9, .25), (g + 16, .75)]],
        'curious': [[(g + 4, .5), (g + 9, 1)], [(g + 2, .5), (g + 7, 1)], [(g + 7, .5), (g + 14, 1)]],
        'sad_gentle': [[(g + 7, 1), (g + 4, 1), (g + 2, 1.5)], [(g + 9, 1), (g + 7, 1), (g + 4, 1.5)], [(g + 4, 1), (g + 2, 1), (g, 1.5)]],
        'shy': [[(g + 4, .5), (g + 2, 1)], [(g + 7, .5), (g + 4, 1)], [(g + 2, .5), (g, 1)]],
        'silly': [[(g + 7, .25), (g, .25), (g + 7, .25), (g + 12, .5)], [(g, .25), (g + 9, .25), (g + 2, .25), (g + 7, .5)], [(g + 12, .25), (g + 4, .25), (g + 9, .25), (g + 2, .5)]],
        'sleepy': [[(g + 4, 1.5), (g + 2, 1.5), (g - 5, 2)], [(g + 7, 1.5), (g + 4, 1.5), (g, 2)], [(g + 2, 1.5), (g, 1.5), (g - 3, 2)]]}
    bpm = {'happy': 140, 'excited': 170, 'curious': 130, 'sad_gentle': 90, 'shy': 120, 'silly': 160, 'sleepy': 80}
    for mood, vs in moods.items():
        for i, seq in enumerate(vs, 1):
            def ex(x, mood=mood):
                if mood in ('silly', 'excited'): mix(x, bubble(1000) * .4, .02)
            soft = mood in ('sleepy', 'sad_gentle', 'shy')
            x = phrase(seq, bpm[mood], .6 if soft else .4, extra=ex, inst=(lambda f, d: marimba(f, d) + glass(f, d) * .8) if soft else None)
            write(master(x, -18 if not soft else -21, -3), P(f'glimmerlings_{mood}_{i}'), ('mp3',))
    write(master(bubbles_sfx(), -19, -3), P('glimmerlings_twinkle'), ('mp3',))
    write(master(splash(), -19, -3), P('glimmerlings_drip'), ('mp3',))
    write(master(shelltap(), -19, -3), P('glimmerlings_crystaltap'), ('mp3',))
    write(master(stroke(), -22, -3), P('glimmerlings_ring'), ('mp3',))
    def bub_tail(x):
        for at, f in ((.1, 900), (.3, 1150), (.55, 1300)): mix(x, bubble(f) * .35, at + len(x) / SR - 1.4)
    arr = phrase([(g, .5), (g + 4, .5), (g + 7, .5), (g + 12, .5), (g + 16, 1), (g + 14, .5), (g + 12, 1.5)], 150, .4, .8, bub_tail)
    write(master(arr, -18, -3), P('glimmerlings_arrival'), ('mp3',))
    rel = phrase([(g + 12, 1), (g + 9, 1), (g + 7, 1), (g + 4, 1), (g + 7, 2)], 100, .5, 1.0, bub_tail)
    write(master(rel, -19, -3), P('glimmerlings_release'), ('mp3',))
    pet = phrase([(g + 7, .5), (g + 9, .5), (g + 7, .5), (g + 4, 1)], 120, .5, .6)
    write(master(pet, -19, -3), P('glimmerlings_pet_motif'), ('mp3',))
    def sting_ex(x):
        for at in (0, .5, 1.0): mix(x, shaker(.08, int(at * 10)) * .5, at)
    st = phrase([(g, .5), (g + 4, .5), (g + 7, .5), (g + 12, 1), (g + 11, .5), (g + 12, .5), (g + 16, 1), (g + 19, 2)], 120, .45, 1.0, sting_ex)
    write(master(st, -18, -3), P('bondup_sting_glimmerlings'), ('mp3',))
    M = lambda *a: os.path.join(R, 'music', *a)
    for i, a in enumerate(ANIMALS):
        k = PENT[i % 5]
        inst = (lambda f, d: pan(f, d) * .6 + glass(f, d)) if a in ('crystal_bat', 'lumen_moth') else None
        gb = phrase([(g + 12 + k, 1), (g + 7 + k, 1), (g + 4, 1), (g + 2, 1), (g, 2)], 88, .55, 1.0, inst=inst)
        write(master(gb, -20, -3), M(f'goodbye_{a}'), ('ogg', 'wav'))
        def add(x, a=a):
            if a in ('quartz_mole', 'glow_beetle', 'gem_gecko'): mix(x, shelltap() * .5, .1)
            elif a in ('glow_axolotl', 'opal_snail'): mix(x, splash() * .3, .1)
            else: mix(x, bubbles_sfx() * .5, .1)
        hm = phrase([(g + k, .5), (g + 4 + k, .5), (g + 7, 1)], 110, .4, .8, add, inst=inst)
        write(master(hm, -20, -3), M(f'home_{a}'), ('ogg', 'wav'))
    hum = phrase([(g + 4, .5), (g + 2, .5), (g + 4, 1)], 120, .8, .4, inst=lambda f, d: marimba(f, d) + glass(f, d))
    write(master(hum, -21, -3), M('pet_hum_glimmerlings'), ('ogg', 'wav'))

if __name__ == '__main__':
    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
    if only in (None, 'notes'): print('notes', notes())
    if only in (None, 'sfx'): sfx(); print('sfx ok')
    if only in (None, 'loops'): loops(); print('TEMPO=' + json.dumps(LOOPS))
