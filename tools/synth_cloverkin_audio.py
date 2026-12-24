#!/usr/bin/env python3
"""Wave 6 Cloverkin (Farm) audio: the family's own warm farm voice, rendered deterministically (numpy + ffmpeg).
Voice = a plucked ukulele (Karplus-Strong) over a soft toy-accordion reed, with a woodblock clip-clop; G major pentatonic.
Writes (32 kHz mono; music .ogg q3 + 8-bit .wav, sfx .mp3; about -20 dBFS RMS, peaks <= -3 dBFS):
  music/notes/cloverkin_<note>.{ogg,wav}  chromatic D4..E6 (flat spelling, as echoback/jampad spell non-Howling notes)
  music/bg_cloverkin_{day,twilight}[_t1|_t2|_t3]_loop, game_{patchwork_pairs,garden_rows,apple_catch,hay_bale_tower,meadow_dash_cloverkin}_loop,
  goodbye_<animal>, home_<animal>, pet_hum_cloverkin
  sfx/cloverkin_<mood>_<1-3>.mp3, cloverkin_{baa,clipclop,snuffle,arrival,release,pet_motif}.mp3, bondup_sting_cloverkin.mp3
Usage: python3 tools/synth_cloverkin_audio.py [--only notes|loops|sfx]   (prints the loop tempo table for music/tempo.json)"""
import json, os, subprocess, sys, tempfile
import numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SR = 32000
NAMES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b']
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def nm(m): return NAMES[m % 12] + str(m // 12 - 1)
G4 = 67
PENT = [0, 2, 4, 7, 9]                    # G A B D E (semitones above G)
_ks = {}
def uke(f, dur, bright=.5):
    key = (round(f, 2), round(dur, 3), bright)
    if key in _ks: return _ks[key]
    n = int(dur * SR); p = max(2, int(round(SR / f))); rng = np.random.default_rng(int(f * 10))
    buf = rng.uniform(-1, 1, p); buf = np.convolve(buf, [.5, .5], 'same') * (1 - .3 * (1 - bright)) + buf * .0
    out = np.zeros(n); damp = .994 - .004 * (f / 1000)
    i = 0; b = buf.copy()
    while i < n:   # vectorised period-by-period Karplus-Strong
        k = min(p, n - i); out[i:i + k] = b[:k]
        nb = damp * .5 * (b + np.roll(b, -1)); b = nb; i += k
    env = np.minimum(1, np.arange(n) / (SR * .002)); out *= env
    _ks[key] = out; return out
def reed(f, dur, vib=5.2, amp=1.0):
    n = int(dur * SR); t = np.arange(n) / SR
    ph = 2 * np.pi * f * t + .004 * f / vib * np.sin(2 * np.pi * vib * t) * 2 * np.pi / (2 * np.pi)
    w = sum((1 / k ** 1.3) * np.sin(k * ph + k * .3) for k in range(1, 7)) + .35 * sum((1 / k ** 1.3) * np.sin(k * ph * 1.003) for k in range(1, 5))
    a, r = .06, min(.18, dur * .4)
    env = np.minimum(1, t / a) * np.minimum(1, (dur - t) / r).clip(0, 1)
    return w * env * amp * .18
def block(f=920, dur=.09):
    n = int(dur * SR); t = np.arange(n) / SR; rng = np.random.default_rng(int(f))
    return (np.sin(2 * np.pi * f * t) * .8 + np.sin(2 * np.pi * f * 1.48 * t) * .3) * np.exp(-t * 55) + rng.normal(0, .25, n) * np.exp(-t * 300)
def bass(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    tri = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * f * t))
    return (tri * .8 + np.sin(2 * np.pi * f * t) * .4) * np.exp(-t * 3.2) * np.minimum(1, t / .004)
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
    import wave
    with wave.open(tmp, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    for k in kinds:
        a = {'ogg': ['-c:a', 'libvorbis', '-q:a', '3'], 'wav': ['-c:a', 'pcm_u8'], 'mp3': ['-c:a', 'libmp3lame', '-b:a', '64k']}[k]
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-ar', str(SR), '-ac', '1'] + a + [base + '.' + k], check=True)
    os.unlink(tmp)
def voice_note(m, dur, reed_amt=.35, uke_amt=1.0):
    f = hz(m); u = uke(f, dur) * uke_amt; r = reed(f, dur) * reed_amt * 2.2
    out = np.zeros(int(dur * SR)); out[:len(u)] += u; out[:len(r)] += r; return out

# ---------------------------------------------------------------- notes
def notes():
    for m in range(62, 89):   # D4..E6
        x = voice_note(m, 1.06); fade = np.minimum(1, (1.06 - np.arange(len(x)) / SR) / .12).clip(0, 1); x *= fade
        write(master(x, -20, -3), os.path.join(R, 'music/notes', 'cloverkin_' + nm(m)), ('ogg', 'wav'))
    return 89 - 62

# ---------------------------------------------------------------- loops
CH = {'G': [55, 59, 62], 'C': [48, 52, 55], 'D': [50, 54, 57], 'Em': [52, 55, 59], 'Am': [45, 48, 52]}
def chord_tones(c): return [m + 12 for m in CH[c]]
def melody(prog, beats_per_bar, rng, start=74):
    """pentatonic walk, chord tones on bar downbeats; returns [(beat, midi, len)]"""
    pent = [G4 + o + d for o in (-12, 0, 12) for d in PENT]; out = []; cur = start
    for b, c in enumerate(prog):
        ct = [m for m in pent if (m - CH[c][0]) % 12 in [(x - CH[c][0]) % 12 for x in CH[c]] and 67 <= m <= 84]
        cur = min(ct, key=lambda m: abs(m - cur)) if ct else cur; out.append((b * beats_per_bar, cur, 1 if beats_per_bar == 3 else 1))
        for k in range(1, beats_per_bar):
            if rng.random() < .25: continue
            i = pent.index(cur) if cur in pent else 6; i = max(0, min(len(pent) - 1, i + rng.choice([-1, 1, 1, -2, 2]))); cur = max(67, min(84, pent[i]))
            out.append((b * beats_per_bar + k, cur, 1))
    return out
def loop(name, bpm, bpb, prog, layers, seed, swing=0.0):
    beat = 60 / bpm; nb = len(prog) * bpb; dur = nb * beat; x = np.zeros(int(dur * SR) + 1); rng = np.random.default_rng(seed)
    mel = melody(prog, bpb, rng)
    for bi, c in enumerate(prog):
        t0 = bi * bpb * beat
        if 'bass' in layers:
            mix(x, bass(hz(CH[c][0] - 12), beat * 1.6) * .55, t0)
            if bpb == 4: mix(x, bass(hz(CH[c][2] - 12), beat * 1.4) * .45, t0 + 2 * beat)
        if 'uke' in layers:
            for k in range(1 if bpb == 3 else 0, bpb):
                if bpb == 4 and k % 2 == 0: continue
                for j, m in enumerate(chord_tones(c)): mix(x, uke(hz(m), beat * 1.2) * .22, t0 + k * beat + j * .012 + (swing * beat if k % 2 else 0))
        if 'pad' in layers: mix(x, sum(reed(hz(m), bpb * beat) for m in chord_tones(c)) * .28, t0)
        if 'clop' in layers:
            for k in range(bpb):
                mix(x, block(980 if k % 2 == 0 else 760) * .25, t0 + k * beat + (beat / 2 if bpb == 4 else 0))
    if 'mel' in layers:
        for b, m, l in mel:
            if 'melreed' in layers: mix(x, reed(hz(m), beat * l * .95) * .9, b * beat)
            else: mix(x, voice_note(m, beat * l * 1.3, .25) * .42, b * beat)
    # seamless loop: wrap the tail past the end back to the start
    n = int(round(dur * SR)); tail = x[n:]; x = x[:n]; x[:len(tail)] += tail
    return master(x), dur, nb
LOOPS = {}
def loops():
    day = ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G', 'Em', 'C', 'G', 'D', 'G', 'C', 'D', 'G']
    twi = ['G', 'Em', 'C', 'D', 'G', 'Em', 'C', 'G', 'C', 'G', 'Am', 'D', 'G', 'Em', 'D', 'G']
    full = ['bass', 'uke', 'clop', 'mel', 'pad']
    tiers = {'_t1': ['bass', 'uke'], '_t2': ['bass', 'uke', 'clop'], '_t3': ['bass', 'uke', 'clop', 'mel'], '': full}
    for band, prog, bpm, bpb, seed in (('day', day, 96, 4, 11), ('twilight', twi, 72, 3, 12)):
        for suf, lay in tiers.items():
            lay2 = [l for l in lay if not (band == 'twilight' and l == 'clop')] + (['melreed'] if band == 'twilight' else [])
            x, dur, nb = loop(f'bg_cloverkin_{band}{suf}_loop', bpm, bpb, prog, lay2, seed)
            write(x, os.path.join(R, 'music', f'bg_cloverkin_{band}{suf}_loop'), ('ogg', 'wav'))
            LOOPS[f'bg_cloverkin_{band}{suf}_loop'] = {'bpm': bpm, 'beatsPerBar': bpb, 'beats': nb}
    games = {'patchwork_pairs': (100, ['G', 'Em', 'C', 'D'] * 3, 21), 'garden_rows': (108, ['G', 'C', 'D', 'G'] * 3, 22),
             'apple_catch': (116, ['G', 'D', 'Em', 'C'] * 3, 23), 'hay_bale_tower': (104, ['C', 'G', 'D', 'G'] * 3, 24),
             'meadow_dash_cloverkin': (126, ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G', 'Em', 'C', 'G', 'D', 'G', 'C', 'D', 'G'], 25)}
    for g, (bpm, prog, seed) in games.items():
        x, dur, nb = loop(g, bpm, 4, prog, ['bass', 'uke', 'clop', 'mel'], seed, swing=.08 if g == 'meadow_dash_cloverkin' else 0)
        write(x, os.path.join(R, 'music', f'game_{g}_loop'), ('ogg', 'wav'))
        if g == 'meadow_dash_cloverkin': LOOPS[f'game_{g}_loop'] = {'bpm': bpm, 'beatsPerBar': 4, 'beats': nb}

# ---------------------------------------------------------------- phrases (sfx + short cues)
def phrase(seq, bpm=120, reed_amt=.35, tail=.6, extra=None):
    beat = 60 / bpm; dur = sum(l for _, l in seq) * beat + tail; x = np.zeros(int(dur * SR)); t = 0
    for m, l in seq:
        if m: mix(x, voice_note(m, l * beat + .35, reed_amt) * .6, t)
        t += l * beat
    if extra: extra(x)
    return x
def baa():
    d = .8; t = np.arange(int(d * SR)) / SR; f0 = 520 * (1 + .06 * np.sin(2 * np.pi * 9 * t)) * (1 - .12 * t)
    ph = 2 * np.pi * np.cumsum(f0) / SR; saw = sum(np.sin(k * ph) / k for k in range(1, 14))
    sp = np.fft.rfft(saw); fr = np.fft.rfftfreq(len(saw), 1 / SR)
    form = np.exp(-((fr - 800) / 260) ** 2) + .7 * np.exp(-((fr - 1350) / 300) ** 2) + .35 * np.exp(-((fr - 2600) / 500) ** 2)
    y = np.fft.irfft(sp * form, len(saw)); env = np.minimum(1, t / .05) * np.minimum(1, (d - t) / .25).clip(0, 1)
    return y * env
def clipclop():
    x = np.zeros(int(1.1 * SR))
    for i, at in enumerate((0, .16, .42, .58)): mix(x, block(1000 if i % 2 == 0 else 780, .1), at)
    return x
def snuffle():
    rng = np.random.default_rng(3); x = np.zeros(int(.9 * SR))
    for at in (0, .22, .44):
        n = int(.14 * SR); t = np.arange(n) / SR; nz = rng.normal(0, 1, n)
        sp = np.fft.rfft(nz); fr = np.fft.rfftfreq(n, 1 / SR); sp *= np.exp(-((fr - 1500) / 900) ** 2)
        mix(x, np.fft.irfft(sp, n) * np.sin(np.pi * t / t[-1]) * 6, at)
    return x
def sfx():
    P = lambda *a: os.path.join(R, 'sfx', *a); g = G4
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
                if mood == 'silly': mix(x, block(880) * .5, .05)
            x = phrase(seq, bpm[mood], .45 if mood in ('sleepy', 'sad_gentle', 'shy') else .3, extra=ex)
            write(master(x, -18 if mood not in ('shy', 'sleepy') else -21, -3), P(f'cloverkin_{mood}_{i}'), ('mp3',))
    write(master(baa(), -18, -3), P('cloverkin_baa'), ('mp3',))
    write(master(clipclop(), -18, -3), P('cloverkin_clipclop'), ('mp3',))
    write(master(snuffle(), -21, -3), P('cloverkin_snuffle'), ('mp3',))
    arr = phrase([(g, .5), (g + 4, .5), (g + 7, .5), (g + 12, .5), (g + 16, 1), (g + 14, .5), (g + 12, 1.5)], 150, .4, .8)
    write(master(arr, -18, -3), P('cloverkin_arrival'), ('mp3',))
    rel = phrase([(g + 12, 1), (g + 9, 1), (g + 7, 1), (g + 4, 1), (g + 7, 2)], 100, .5, 1.0)
    write(master(rel, -19, -3), P('cloverkin_release'), ('mp3',))
    pet = phrase([(g + 7, .5), (g + 9, .5), (g + 7, .5), (g + 4, 1)], 120, .45, .6)
    write(master(pet, -19, -3), P('cloverkin_pet_motif'), ('mp3',))
    def sting_ex(x):
        for at in (0, .5, 1.0): mix(x, block(1000) * .4, at)
    st = phrase([(g, .5), (g + 4, .5), (g + 7, .5), (g + 12, 1), (g + 11, .5), (g + 12, .5), (g + 16, 1), (g + 19, 2)], 120, .45, 1.0, sting_ex)
    write(master(st, -18, -3), P('bondup_sting_cloverkin'), ('mp3',))
    M = lambda *a: os.path.join(R, 'music', *a)
    sig = {'lamb': baa, 'pony': clipclop, 'donkey': clipclop, 'piglet': snuffle, 'goat': baa, 'bunny': snuffle, 'highland_cow': None}
    for i, a in enumerate(['lamb', 'piglet', 'highland_cow', 'pony', 'goat', 'bunny', 'donkey']):
        k = PENT[i % 5]
        gb = phrase([(g + 12 + k, 1), (g + 7 + k, 1), (g + 4, 1), (g + 2, 1), (g, 2)], 92, .55, 1.0)
        def add(x, a=a):
            f = sig[a]
            if f: s = f() * .5; mix(x, s if a != 'goat' else np.interp(np.arange(0, len(s), 1.15), np.arange(len(s)), s), .1)
            else: mix(x, reed(hz(43), 1.2, 3.0) * 1.4, .1)   # a low, soft moo-hum
        write(master(gb, -20, -3), M(f'goodbye_{a}'), ('ogg', 'wav'))
        hm = phrase([(g + k, .5), (g + 4 + k, .5), (g + 7, 1)], 110, .4, .8, add)
        write(master(hm, -20, -3), M(f'home_{a}'), ('ogg', 'wav'))
    hum = phrase([(g + 4, .5), (g + 2, .5), (g + 4, 1)], 120, .8, .4)
    write(master(hum, -21, -3), M('pet_hum_cloverkin'), ('ogg', 'wav'))

if __name__ == '__main__':
    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
    if only in (None, 'notes'): print('notes', notes())
    if only in (None, 'sfx'): sfx(); print('sfx ok')
    if only in (None, 'loops'): loops(); print('TEMPO=' + json.dumps(LOOPS))
