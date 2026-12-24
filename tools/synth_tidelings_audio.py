#!/usr/bin/env python3
"""Wave 6B Tidelings (Ocean) audio: the family's own sunny sea voice, rendered deterministically (numpy + ffmpeg).
Voice = a steel pan (bright inharmonic partials) doubled by a soft marimba, with bubble-pop chimes and a wave shaker;
octopus / seahorse add a glass-harmonica sparkle, the hermit crab a woodblock shell-tap. D major pentatonic by day,
a Lydian colour (G#) in the twilight melody.
Writes (32 kHz mono; music .ogg q3 + 8-bit .wav, sfx .mp3; about -20 dBFS RMS, peaks <= -3 dBFS):
  music/notes/tidelings_<note>.{ogg,wav}  chromatic D4..E6 (flat spelling, as echoback/jampad spell non-Howling notes)
  music/bg_tidelings_{day,twilight}[_t1|_t2|_t3]_loop, game_{shell_shuffle,reef_rows,bubble_catch,sponge_tower,current_glide_tidelings}_loop,
  goodbye_<animal>, home_<animal>, pet_hum_tidelings
  sfx/tidelings_<mood>_<1-3>.mp3, tidelings_{bubble,splash,shelltap,arrival,release,pet_motif,stroke}.mp3, bondup_sting_tidelings.mp3
Usage: python3 tools/synth_tidelings_audio.py [--only notes|loops|sfx]   (prints the loop tempo table for music/tempo.json)"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SR = 32000
NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']
ANIMALS = ['sea_otter', 'seal', 'dolphin', 'sea_turtle', 'penguin', 'octopus', 'seahorse', 'hermit_crab']
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def nm(m): return NAMES[m % 12] + str(m // 12 - 1)
D4 = 62
PENT = [0, 2, 4, 7, 9]                    # D E F# A B (semitones above D)
def tt(dur): return np.arange(int(dur * SR)) / SR
def pan(f, dur):
    """steel pan: fundamental + strong octave + a twelfth, a little detune shimmer and a soft 'ping' attack"""
    t = tt(dur); env = np.exp(-t * 2.6) * np.minimum(1, t / .003)
    w = (np.sin(2 * np.pi * f * t) + .62 * np.sin(2 * np.pi * 2.0 * f * t + .4) * np.exp(-t * 1.5)
         + .34 * np.sin(2 * np.pi * 3.0 * f * t) * np.exp(-t * 4) + .18 * np.sin(2 * np.pi * 2.004 * f * t)
         + .12 * np.sin(2 * np.pi * 4.98 * f * t) * np.exp(-t * 14))
    return w * env * .42
def marimba(f, dur):
    t = tt(dur); env = np.exp(-t * 5.5) * np.minimum(1, t / .002)
    return (np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * 3.93 * f * t) * np.exp(-t * 22) + .08 * np.sin(2 * np.pi * 9.2 * f * t) * np.exp(-t * 60)) * env * .4
def glass(f, dur):
    t = tt(dur); a = min(.12, dur * .3); r = min(.3, dur * .5)
    env = np.minimum(1, t / a) * np.minimum(1, (dur - t) / r).clip(0, 1)
    return (np.sin(2 * np.pi * f * t + .002 * f * np.sin(2 * np.pi * 5 * t)) + .25 * np.sin(2 * np.pi * 2 * f * t)) * env * .22
def bubble(f=900, dur=.09):
    t = tt(dur); fr = f * (1 + 2.2 * t / dur); ph = 2 * np.pi * np.cumsum(fr) / SR
    return np.sin(ph) * np.exp(-t * 38) * np.minimum(1, t / .002)
def shaker(dur=.08, seed=1):
    n = int(dur * SR); t = np.arange(n) / SR; rng = np.random.default_rng(seed); nz = rng.normal(0, 1, n)
    sp = np.fft.rfft(nz); fr = np.fft.rfftfreq(n, 1 / SR); sp *= np.exp(-((fr - 6500) / 2500) ** 2)
    return np.fft.irfft(sp, n) * np.sin(np.pi * t / t[-1]) ** 2 * 3
def block(f=920, dur=.09):
    t = tt(dur); rng = np.random.default_rng(int(f))
    return (np.sin(2 * np.pi * f * t) * .8 + np.sin(2 * np.pi * f * 1.48 * t) * .3) * np.exp(-t * 55) + rng.normal(0, .2, len(t)) * np.exp(-t * 300)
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
    for m in range(62, 89):   # D4..E6
        x = voice_note(m, 1.06); fade = np.minimum(1, (1.06 - np.arange(len(x)) / SR) / .12).clip(0, 1); x *= fade
        write(master(x, -20, -3), os.path.join(R, 'music/notes', 'tidelings_' + nm(m)), ('ogg', 'wav'))
    return 89 - 62

# ---------------------------------------------------------------- loops
CH = {'D': [50, 54, 57], 'G': [55, 59, 62], 'A': [57, 61, 64], 'Bm': [59, 62, 66], 'Em': [52, 55, 59], 'E': [52, 56, 59]}
def chord_tones(c): return [m + 12 for m in CH[c]]
def melody(prog, bpb, rng, lydian=False):
    scale = PENT + ([6] if lydian else [])
    pent = sorted(D4 + o + d for o in (-12, 0, 12) for d in scale); out = []; cur = 74
    for b, c in enumerate(prog):
        ct = [m for m in pent if (m - CH[c][0]) % 12 in [(x - CH[c][0]) % 12 for x in CH[c]] and 66 <= m <= 83]
        cur = min(ct, key=lambda m: abs(m - cur)) if ct else cur; out.append((b * bpb, cur, 1))
        for k in range(1, bpb):
            if rng.random() < .3: continue
            i = pent.index(cur) if cur in pent else 6; i = max(0, min(len(pent) - 1, i + rng.choice([-1, 1, 1, -2, 2]))); cur = max(66, min(83, pent[i]))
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
            x, dur, nb = loop(bpm, bpb, prog, lay2, seed, lydian=band == 'twilight')
            write(x, os.path.join(R, 'music', f'bg_tidelings_{band}{suf}_loop'), ('ogg', 'wav'))
            LOOPS[f'bg_tidelings_{band}{suf}_loop'] = {'bpm': bpm, 'beatsPerBar': bpb, 'beats': nb}
    games = {'shell_shuffle': (100, ['D', 'Bm', 'G', 'A'] * 3, 41), 'reef_rows': (106, ['D', 'G', 'A', 'D'] * 3, 42),
             'bubble_catch': (114, ['D', 'A', 'Bm', 'G'] * 3, 43), 'sponge_tower': (104, ['G', 'D', 'A', 'D'] * 3, 44),
             'current_glide_tidelings': (120, ['D', 'G', 'D', 'A', 'D', 'G', 'A', 'D', 'Bm', 'G', 'D', 'A', 'D', 'G', 'A', 'D'], 45)}
    for g, (bpm, prog, seed) in games.items():
        x, dur, nb = loop(bpm, 4, prog, ['bass', 'mar', 'shake', 'mel', 'bub'], seed, swing=.06 if g.startswith('current') else 0)
        write(x, os.path.join(R, 'music', f'game_{g}_loop'), ('ogg', 'wav'))
        if g.startswith('current'): LOOPS[f'game_{g}_loop'] = {'bpm': bpm, 'beatsPerBar': 4, 'beats': nb}

# ---------------------------------------------------------------- phrases (sfx + short cues)
def phrase(seq, bpm=120, mar=.45, tail=.6, extra=None, inst=None):
    beat = 60 / bpm; dur = sum(l for _, l in seq) * beat + tail + .6; x = np.zeros(int(dur * SR)); t = 0
    for m, l in seq:
        if m: mix(x, (inst(hz(m), l * beat + .5) if inst else voice_note(m, l * beat + .5, mar)) * .6, t)
        t += l * beat
    if extra: extra(x)
    return x
def bubbles_sfx():
    x = np.zeros(int(.7 * SR))
    for i, (at, f) in enumerate(((0, 700), (.09, 950), (.2, 820), (.3, 1200))): mix(x, bubble(f, .1) * (.9 - .12 * i), at)
    return x
def splash():
    rng = np.random.default_rng(7); n = int(.9 * SR); t = np.arange(n) / SR; nz = rng.normal(0, 1, n)
    sp = np.fft.rfft(nz); fr = np.fft.rfftfreq(n, 1 / SR); sp *= np.exp(-((fr - 2400) / 1800) ** 2)
    y = np.fft.irfft(sp, n) * np.exp(-t * 5) * np.minimum(1, t / .01) * 3
    for at, f in ((.12, 800), (.25, 1050), (.4, 900)): mix(y, bubble(f, .1) * .5, at)
    return y
def shelltap():
    x = np.zeros(int(.9 * SR))
    for i, at in enumerate((0, .14, .28, .5)): mix(x, block(1250 if i % 2 == 0 else 980, .1), at)
    return x
def stroke():
    x = np.zeros(int(.35 * SR)); mix(x, bubble(640, .1) * .8, 0); mix(x, bubble(900, .09) * .5, .07); return x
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
            write(master(x, -18 if not soft else -21, -3), P(f'tidelings_{mood}_{i}'), ('mp3',))
    write(master(bubbles_sfx(), -19, -3), P('tidelings_bubble'), ('mp3',))
    write(master(splash(), -19, -3), P('tidelings_splash'), ('mp3',))
    write(master(shelltap(), -19, -3), P('tidelings_shelltap'), ('mp3',))
    write(master(stroke(), -22, -3), P('tidelings_stroke'), ('mp3',))
    def bub_tail(x):
        for at, f in ((.1, 900), (.3, 1150), (.55, 1300)): mix(x, bubble(f) * .35, at + len(x) / SR - 1.4)
    arr = phrase([(g, .5), (g + 4, .5), (g + 7, .5), (g + 12, .5), (g + 16, 1), (g + 14, .5), (g + 12, 1.5)], 150, .4, .8, bub_tail)
    write(master(arr, -18, -3), P('tidelings_arrival'), ('mp3',))
    rel = phrase([(g + 12, 1), (g + 9, 1), (g + 7, 1), (g + 4, 1), (g + 7, 2)], 100, .5, 1.0, bub_tail)
    write(master(rel, -19, -3), P('tidelings_release'), ('mp3',))
    pet = phrase([(g + 7, .5), (g + 9, .5), (g + 7, .5), (g + 4, 1)], 120, .5, .6)
    write(master(pet, -19, -3), P('tidelings_pet_motif'), ('mp3',))
    def sting_ex(x):
        for at in (0, .5, 1.0): mix(x, shaker(.08, int(at * 10)) * .5, at)
    st = phrase([(g, .5), (g + 4, .5), (g + 7, .5), (g + 12, 1), (g + 11, .5), (g + 12, .5), (g + 16, 1), (g + 19, 2)], 120, .45, 1.0, sting_ex)
    write(master(st, -18, -3), P('bondup_sting_tidelings'), ('mp3',))
    M = lambda *a: os.path.join(R, 'music', *a)
    for i, a in enumerate(ANIMALS):
        k = PENT[i % 5]
        inst = (lambda f, d: pan(f, d) * .6 + glass(f, d)) if a in ('octopus', 'seahorse') else None
        gb = phrase([(g + 12 + k, 1), (g + 7 + k, 1), (g + 4, 1), (g + 2, 1), (g, 2)], 88, .55, 1.0, inst=inst)
        write(master(gb, -20, -3), M(f'goodbye_{a}'), ('ogg', 'wav'))
        def add(x, a=a):
            if a == 'hermit_crab': mix(x, shelltap() * .5, .1)
            elif a in ('dolphin', 'seal', 'sea_otter'): mix(x, splash() * .3, .1)
            else: mix(x, bubbles_sfx() * .5, .1)
        hm = phrase([(g + k, .5), (g + 4 + k, .5), (g + 7, 1)], 110, .4, .8, add, inst=inst)
        write(master(hm, -20, -3), M(f'home_{a}'), ('ogg', 'wav'))
    hum = phrase([(g + 4, .5), (g + 2, .5), (g + 4, 1)], 120, .8, .4, inst=lambda f, d: marimba(f, d) + glass(f, d))
    write(master(hum, -21, -3), M('pet_hum_tidelings'), ('ogg', 'wav'))

if __name__ == '__main__':
    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
    if only in (None, 'notes'): print('notes', notes())
    if only in (None, 'sfx'): sfx(); print('sfx ok')
    if only in (None, 'loops'): loops(); print('TEMPO=' + json.dumps(LOOPS))
