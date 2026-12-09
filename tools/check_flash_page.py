#!/usr/bin/env python3
"""v0v9l gate (d): does the published flash page serve OUR bytes at the right offsets?
  check_flash_page.py VERSION PARTS_DIR [--repo /workspace/echo-app] [--ref origin/main]
The manifests checked are the ones the flash page's install buttons (flash/index.html on <ref>) reference for VERSION,
whatever the naming scheme (e.g. manifest_35c_visual_v0v9ae.json or manifest_35c_v0v9af.json); an UPDATE and a fresh one are
both required. Files are read with git show, the checkout is never touched. Every part's sha256 must equal the entry in
PARTS_DIR's SHA256SUMS file (SHA256SUMS, or SHA256SUMS_visual_<VERSION> / SHA256SUMS_<VERSION>; blank saves: 0xFF only), and
every offset must match the partition table in PARTS_DIR (bootloader 0x0, table 0x8000, app = factory, core = 'core', blank
saves = 'saves'). Also FAIL if a referenced file is missing or if any merged image is in flash/ on <ref> or listed in a
checked manifest. Exit 1 on any problem. Run by Kai after publishing."""
import sys, json, hashlib, subprocess, struct, pathlib, argparse
ap = argparse.ArgumentParser(); ap.add_argument('version'); ap.add_argument('parts')
ap.add_argument('--repo', default='/workspace/echo-app'); ap.add_argument('--ref', default='origin/main')
a = ap.parse_args(); parts = pathlib.Path(a.parts); v = a.version
def show(path):
    r = subprocess.run(['git', '-C', a.repo, 'show', f'{a.ref}:{path}'], capture_output=True)
    return r.stdout if r.returncode == 0 else None
import re
bad = 0
def pick(cands, what):
    global bad
    cands = sorted(set(c for c in cands if c.is_file()))
    if len(cands) != 1:
        print(f'FAIL {parts}: {"no" if not cands else "several"} {what} ({", ".join(c.name for c in cands) or "-"})'); bad += 1
        return None
    return cands[0]
# manifests: the ones the flash page's install buttons reference for this version (any naming scheme)
page = show('flash/index.html')
if page is None: print(f'FAIL flash/index.html: not on {a.ref}'); bad += 1; page = b''
vre = re.compile(r'(?<![0-9a-z])' + re.escape(v) + r'(?![0-9a-z])')
manifests = []
for m in re.findall(r'<esp-web-install-button\b[^>]*\bmanifest="([^"]+)"', page.decode()):
    if vre.search(pathlib.Path(m).name) and m not in manifests: manifests.append(m)
if not manifests: print(f'FAIL flash/index.html on {a.ref}: no install button references a {v} manifest'); bad += 1
for kind, ok in (('UPDATE', any('fresh' not in m for m in manifests)), ('fresh', any('fresh' in m for m in manifests))):
    if manifests and not ok: print(f'FAIL flash/index.html on {a.ref}: no {kind} manifest button for {v}'); bad += 1
# our checksums and partition table from PARTS_DIR (plain SHA256SUMS or the visual_ form)
sums = {}
sf = pick([parts / 'SHA256SUMS', parts / f'SHA256SUMS_visual_{v}', parts / f'SHA256SUMS_{v}'], 'SHA256SUMS file')
for line in (sf.read_text().split('\n') if sf else []):
    if line.strip(): h, n = line.split(); sums[pathlib.Path(n).name] = h
pf = pick([p for p in parts.glob('*partitions*.bin') if 'merged' not in p.name], 'partition table')
pt = pf.read_bytes() if pf else b''; off = {'bootloader': 0, 'partitions': 0x8000}
for i in range(0, len(pt), 32):
    e = pt[i:i + 32]
    if e[:2] != b'\xaa\x50': continue
    o = struct.unpack('<I', e[4:8])[0]; name = e[12:28].split(b'\0')[0].decode()
    off[name] = o
want = {'bootloader': off['bootloader'], 'partitions': off['partitions'], 'app': off.get('factory'), 'core': off.get('core'), 'blank_saves': off.get('saves')}
# no merged image may be published
tree = subprocess.run(['git', '-C', a.repo, 'ls-tree', '-r', '--name-only', a.ref, 'flash/'], capture_output=True).stdout.decode().split('\n')
for f in tree:
    if 'merged' in pathlib.Path(f).name.lower(): print(f'FAIL {f}: merged image present on {a.ref}'); bad += 1
for m in manifests:
    m = m if m.startswith('flash/') else 'flash/' + m
    raw = show(m)
    if raw is None: print(f'FAIL {m}: not on {a.ref}'); bad += 1; continue
    for b in json.loads(raw)['builds']:
        for p in b['parts']:
            path, o = p['path'], p['offset']; data = show('flash/' + path)
            role = 'blank_saves' if 'blank_saves' in path else path.rsplit('_', 1)[-1].split('.')[0]
            if 'merged' in pathlib.Path(path).name.lower(): print(f'FAIL {pathlib.Path(m).name}: references merged image {path}'); bad += 1
            if data is None: print(f'FAIL {m}: {path} missing on {a.ref}'); bad += 1; continue
            h = hashlib.sha256(data).hexdigest()
            ok_h = (set(data) == {0xff}) if role == 'blank_saves' else (sums.get(path) == h)
            ok_o = want.get(role) == o
            print(f'{"ok  " if ok_h and ok_o else "FAIL"} {pathlib.Path(m).name}: {path} @0x{o:x} (want 0x{(want.get(role) or 0):x}) sha {h[:8]} (ours {sums.get(path, "0xFF fill")[:8]})')
            bad += not (ok_h and ok_o)
print('flash page:', 'FAIL' if bad else 'PASS', f'({bad} problems)'); sys.exit(1 if bad else 0)
