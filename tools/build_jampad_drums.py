#!/usr/bin/env python3
"""Build Jam Pad's 12 drum one-shots -> audio/drums/<kit>_<pad>.mp3 (mono, 44.1 kHz, 0 ms leading silence, peak-normalized).

Hybrid pack (Dec 22, Daniel: "real looper and hybrid"):
  * 3 pads are real CC0 recordings from VSCO 2: Community Edition (Versilian Studios, CC0 1.0):
      cozy_kit_1 (Snare)  <- Percussion/Snare2-HitSN_v5_rr1_Sum.wav
      bouncy_beat_1 (Pop) <- Percussion/Quinto-HitN_v2_rr1_Sum.wav
      bouncy_beat_3 (Wood)<- Percussion/Claves1_Hit_v2_rr1_Sum.wav
    Pass the VSCO-2-CE checkout with --vsco (https://github.com/sgossner/VSCO-2-CE). Without it those 3 pads are skipped.
  * the other 9 are rendered offline here from circuit-style models (TR-808 cowbell / boom / snare / hat; warm kick, hat, 3-burst clap,
    bouncy boom, shaker). Deterministic (fixed noise seeds), so a rebuild gives the same audio.
Usage: python3 tools/build_jampad_drums.py [--vsco /path/to/VSCO-2-CE] [--only kit_808_3] [--wav-dir /tmp/x]
"""
import argparse, os, subprocess, sys, tempfile, wave
import numpy as np
from scipy import signal

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'audio', 'drums')

def t_(dur): return np.arange(int(SR * dur)) / SR
def env_exp(dur, tau): return np.exp(-t_(dur) / tau)
def noise(n, seed): return np.random.default_rng(seed).uniform(-1, 1, n)
def bp(x, lo, hi, order=2): return signal.sosfilt(signal.butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, 'highpass', fs=SR, output='sos'), x)
def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, 'lowpass', fs=SR, output='sos'), x)
def peak_bp(x, f0, q):   # resonant 2-pole band-pass (RBJ constant 0 dB peak), like the 808's single op-amp band-pass stages
    b, a = _rbj_bp(f0, q)
    return signal.lfilter(b, a, x)
def _rbj_bp(f0, q):
    w = 2 * np.pi * f0 / SR; al = np.sin(w) / (2 * q)
    b = np.array([al, 0, -al]); a = np.array([1 + al, -2 * np.cos(w), 1 - al]); return b / a[0], a / a[0]
def square(freq, dur, phase=0.0):
    """band-limited square (odd harmonics below 18 kHz) - no aliasing fizz on phones"""
    t = t_(dur); y = np.zeros_like(t); k = 1
    while k * freq < 18000:
        y += np.sin(2 * np.pi * k * freq * t + phase * k) / k; k += 2
    return y * 4 / np.pi
def sweep_sine(f0, f1, tau, dur, phase=0.0):
    t = t_(dur); f = f1 + (f0 - f1) * np.exp(-t / tau)
    return np.sin(2 * np.pi * np.cumsum(f) / SR + phase)
def softclip(x, drive): return np.tanh(x * drive) / np.tanh(drive)

# ---------------------------------------------------------------- TR-808 models
def k808_cowbell():
    # TR-808: two square oscillators (540 Hz + 800 Hz) -> band-pass (~2.64 kHz) -> VCA with a sharp first stage and a longer tail.
    d = 0.62
    osc = square(540, d) + square(800, d)
    body = peak_bp(osc, 2640, 1.6) * 1.25 + peak_bp(osc, 680, 0.9) * 0.85   # 2nd stage keeps the 540/800 "clank" pair audible on small speakers
    t = t_(d)
    env = 0.72 * np.exp(-t / 0.018) + 0.40 * np.exp(-t / 0.20)     # two-stage metallic decay
    att = np.minimum(1, t / 0.0006)
    return body * env * att
def k808_boom():
    d = 0.9
    t = t_(d)
    body = sweep_sine(180, 45, 0.045, d)
    env = np.exp(-t / 0.42) * np.minimum(1, t / 0.0012)
    click = hp(noise(len(t), 808), 1800) * np.exp(-t / 0.0022) * 0.35 + np.sin(2 * np.pi * 1200 * t) * np.exp(-t / 0.003) * 0.25
    return softclip(body * env * 1.0 + click, 1.8)
def k808_snare():
    d = 0.42; t = t_(d)
    tones = 0.55 * np.sin(2 * np.pi * 180 * t) * np.exp(-t / 0.075) + 0.42 * np.sin(2 * np.pi * 330 * t) * np.exp(-t / 0.05)
    wires = hp(noise(len(t), 1808), 1900, 2) * (np.exp(-t / 0.11) * 0.8)
    wires = lp(wires, 12000)
    return softclip((tones + wires) * np.minimum(1, t / 0.0006), 1.3)
HAT_F = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0]   # the TR-808's six metallic square oscillators
def metal(dur, f_mult=1.0):
    return sum(square(f * f_mult, dur, phase=i * 0.7) for i, f in enumerate(HAT_F)) / 6
def k808_hat():
    d = 0.16; t = t_(d)
    m = bp(metal(d), 7200, 14500, 3)
    m = hp(m, 7000, 4)
    env = np.exp(-t / 0.028) * np.minimum(1, t / 0.0004)
    return m * env

# ---------------------------------------------------------------- Cozy kit (warm acoustic-style) + Bouncy Beat models
def cozy_kick():
    d = 0.55; t = t_(d)
    body = sweep_sine(125, 52, 0.03, d) * np.exp(-t / 0.2)
    thump = np.sin(2 * np.pi * 95 * t) * np.exp(-t / 0.06) * 0.3
    beater = bp(noise(len(t), 11), 2500, 6000) * np.exp(-t / 0.004) * 0.5
    return softclip((body + thump + beater) * np.minimum(1, t / 0.0008), 1.6)
def cozy_hat():
    d = 0.2; t = t_(d)
    m = bp(metal(d, 1.47), 6500, 15000, 3) * 0.8 + hp(noise(len(t), 21), 8000, 4) * 0.45
    env = np.exp(-t / 0.04) * np.minimum(1, t / 0.0005)
    return m * env
def cozy_clap():
    d = 0.42; t = t_(d); n = bp(noise(len(t), 31), 900, 3200, 2)
    env = np.zeros_like(t)
    for k, off in enumerate([0.0, 0.011, 0.022]):            # 3 hand bursts ~11 ms apart...
        m = t >= off
        env[m] += np.exp(-(t[m] - off) / 0.006) * (0.85 + 0.1 * k)
    tail = np.where(t >= 0.03, np.exp(-np.maximum(0, t - 0.03) / 0.12), 0) * 0.55   # ...then the room tail
    env = env + tail
    return n * env * np.minimum(1, t / 0.0004)
def bouncy_boom():
    d = 0.45; t = t_(d)
    body = sweep_sine(230, 82, 0.022, d) * np.exp(-t / 0.15)
    click = hp(noise(len(t), 41), 3000) * np.exp(-t / 0.0018) * 0.45
    return softclip((body + click) * np.minimum(1, t / 0.0006), 2.2)
def bouncy_shaker():
    d = 0.2; t = t_(d)
    n = hp(noise(len(t), 51), 5200, 4)
    grain = 0.6 + 0.4 * np.abs(noise(len(t), 52))                          # bead grain
    env = np.minimum(1, t / 0.009) * np.exp(-np.maximum(0, t - 0.009) / 0.045)
    return n * grain * env

def vsco(path, seconds, hp_hz=None):
    import scipy.io.wavfile as wf
    import warnings
    with warnings.catch_warnings():
        warnings.simplefilter('ignore'); sr, x = wf.read(path)
    x = x.astype(np.float64)
    if x.ndim > 1: x = x.mean(axis=1)
    x /= (np.abs(x).max() or 1)
    if sr != SR: x = signal.resample_poly(x, SR, sr)
    if hp_hz: x = hp(x, hp_hz)
    x = x[:int(SR * seconds)]
    return x

PADS = {   # id: (builder, peak dBFS, length cap s, source)
    'cozy_kit_0':   (cozy_kick, -1.0, .55, 'model'),
    'cozy_kit_1':   ('Percussion/Snare2-HitSN_v5_rr1_Sum.wav', -1.0, .5, 'vsco'),
    'cozy_kit_2':   (cozy_hat, -5.0, .2, 'model'),
    'cozy_kit_3':   (cozy_clap, -2.0, .42, 'model'),
    'bouncy_beat_0': (bouncy_boom, -1.0, .45, 'model'),
    'bouncy_beat_1': ('Percussion/Quinto-HitN_v2_rr1_Sum.wav', -1.5, .45, 'vsco'),
    'bouncy_beat_2': (bouncy_shaker, -6.0, .2, 'model'),
    'bouncy_beat_3': ('Percussion/Claves1_Hit_v2_rr1_Sum.wav', -2.5, .35, 'vsco'),
    'kit_808_0':    (k808_boom, -1.0, .9, 'model'),
    'kit_808_1':    (k808_snare, -1.5, .42, 'model'),
    'kit_808_2':    (k808_hat, -5.0, .16, 'model'),
    'kit_808_3':    (k808_cowbell, -2.5, .62, 'model'),
}

def trim_and_finish(x, peak_db, cap):
    a = np.abs(x); thr = a.max() * 10 ** (-40 / 20)                 # 0 ms leading silence: start on the first sample above -40 dB of peak
    i0 = int(np.argmax(a > thr)); x = x[i0:]
    x = x[:int(SR * cap)]
    fade = min(len(x) // 4, int(SR * 0.03)); x[-fade:] *= np.linspace(1, 0, fade) ** 2   # short tail fade (no click at the end)
    x *= 10 ** (peak_db / 20) / (np.abs(x).max() or 1)
    return x

def write_wav(path, x):
    y = np.clip(np.round(x * 32767), -32768, 32767).astype('<i2')
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--vsco'); ap.add_argument('--only'); ap.add_argument('--wav-dir'); ap.add_argument('--bitrate', default='192k')
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    tmp = a.wav_dir or tempfile.mkdtemp()
    os.makedirs(tmp, exist_ok=True)
    for pid, (b, pk, cap, src) in PADS.items():
        if a.only and pid != a.only: continue
        if src == 'vsco':
            if not a.vsco: print('skip (no --vsco):', pid); continue
            x = vsco(os.path.join(a.vsco, b), cap + .05, hp_hz=40)
        else:
            x = b()
        x = trim_and_finish(np.asarray(x, dtype=np.float64), pk, cap)
        wp = os.path.join(tmp, pid + '.wav'); write_wav(wp, x)
        mp = os.path.join(OUT, pid + '.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wp, '-ac', '1', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', a.bitrate, '-write_xing', '1', mp], check=True)
        print(f'{pid:15s} {src:5s} {len(x)/SR*1000:6.0f} ms  {os.path.getsize(mp):6d} B')

if __name__ == '__main__':
    main()
