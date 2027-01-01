# Camera animal ID: exercises the REAL vision_bridge.js + camera_match.js + vendored MediaPipe (no vision mocks),
# except the deliberate hung-load case. Usage: python3 tests/phone_camera_vision_test.py [base-url]
#   A) real EfficientNet-Lite0 loads and labels a real golden-retriever photo as a dog
#   B) label normalisation: underscores and comma-separated ImageNet synonyms map to dog
#   C) Magic Window with a fake camera showing the dog photo -> matched as dog within a few seconds (was: 12 s timeout)
#   D) Magic Window showing a person -> no animal match; miss + Pick your Echo after the 12 s scan timeout
#   E) vision init that never resolves -> miss + Pick your Echo by LOAD_TIMEOUT_MS (was: never timed out)
#   F) no request leaves localhost
import asyncio, sys, os, json, base64, subprocess, tempfile, time
from playwright.async_api import async_playwright
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8765/'
HERE = os.path.dirname(os.path.abspath(__file__))
DOG = os.path.join(HERE, 'fixtures', 'camera_dog_golden.jpg')
PERSON = os.path.join(HERE, 'fixtures', 'camera_person.jpg')
ok = 0; bad = []
def check(c, m):
  global ok
  if c: ok += 1
  else: bad.append(m); print('FAIL', m)

def y4m(jpg, out):
  subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-i', jpg, '-t', '3', '-vf',
    'scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2,format=yuv420p', '-r', '15', out], check=True)

async def T(pg, sel, ms=250):
  await pg.locator(sel).first.click(); await pg.wait_for_timeout(ms)

async def to_origin(b, p, errs, reqs, init=None):
  ctx = await b.new_context(**p.devices['iPhone 13']); pg = await ctx.new_page()
  if init: await pg.add_init_script(init)
  pg.on('pageerror', lambda e: errs.append(str(e)))
  pg.on('request', lambda r: reqs.append(r.url))
  await pg.goto(URL); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(700)
  await T(pg, '#obgo', 400)
  for _ in range(12):
    if await pg.locator('#obnm').count(): break
    await T(pg, '.scene.ob', 200)
  await pg.fill('#obnm', 'Mia'); await T(pg, '#obnext'); await T(pg, '#obyes')
  # Jan 1: the wild-or-list choice comes first when a camera is available
  await pg.wait_for_selector('#orwild', timeout=8000); await T(pg, '#orwild', 500)
  return ctx, pg

STATE = """(()=>{const vis=el=>!!(el&&!el.hidden&&el.offsetParent!==null);return {miss:vis(document.getElementById('orcammiss')),
  pick:vis(document.getElementById('orpick')), retry:vis(document.getElementById('orretry')), origin:__echo.state.origin||{},
  status:window.ECHO_VISION&&ECHO_VISION.status?ECHO_VISION.status():null}})()"""

async def wait_outcome(pg, limit):
  t0 = time.time()
  while time.time() - t0 < limit:
    st = await pg.evaluate(STATE)
    if st['miss'] or st['origin'].get('src') == 'camera': return round(time.time() - t0, 1), st
    await pg.wait_for_timeout(250)
  return round(time.time() - t0, 1), await pg.evaluate(STATE)

async def main():
  tmp = tempfile.mkdtemp(prefix='camvision-')
  dog_y4m = os.path.join(tmp, 'dog.y4m'); person_y4m = os.path.join(tmp, 'person.y4m')
  y4m(DOG, dog_y4m); y4m(PERSON, person_y4m)
  errs = []; reqs = []
  async with async_playwright() as p:
    # A + B) real model on the real dog photo, straight through ECHO_VISION.classify + CamMatch.mapLabels
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    pg = await b.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('request', lambda r: reqs.append(r.url))
    await pg.goto(URL)
    t0 = time.time()
    init = await pg.evaluate("async()=>{const t=performance.now();const r=await ECHO_VISION.init();return {r, ms:Math.round(performance.now()-t), status:ECHO_VISION.status()}}")
    check(init['r'].get('ready') is True and init['status'] == 'ready', 'A: real MediaPipe vision loads (init %s)' % json.dumps(init))
    data = base64.b64encode(open(DOG, 'rb').read()).decode()
    out = await pg.evaluate("""async (d)=>{const img=new Image();img.src='data:image/jpeg;base64,'+d;await img.decode();
      const cv=document.createElement('canvas');cv.width=360;cv.height=360;const cx=cv.getContext('2d',{willReadFrequently:true});
      const s=Math.min(img.naturalWidth,img.naturalHeight);cx.drawImage(img,(img.naturalWidth-s)/2,(img.naturalHeight-s)/2,s,s,0,0,360,360);
      const t=performance.now();const o=await ECHO_VISION.classify(cv);const ms=Math.round(performance.now()-t);
      const f=CamMatch.features(cx.getImageData(0,0,360,360).data,360,360);
      return {ms, labels:o.labels.map(l=>l.label+':'+l.conf.toFixed(3)), map:CamMatch.mapLabels(o.labels,FAMILIES.animals), skin:+f.skinFrac.toFixed(3),
        faces:(await ECHO_VISION.detectFaces(cv)).length}}""", data)
    print('A: dog photo ->', json.dumps(out), '| init', init['ms'], 'ms')
    check(out['map'] and out['map']['animal'] == 'dog', 'A: real classifier + taxonomy map the dog photo to dog')
    check(any('retriever' in l for l in out['labels']), 'A: raw labels include a retriever breed')
    norm = await pg.evaluate("""()=>['labrador_retriever','Pembroke, Pembroke Welsh corgi','Golden Retriever','golden_retriever'].map(k=>[k,(CamMatch.mapLabels([{id:k,conf:.6}],FAMILIES.animals)||{}).animal])""")
    print('B: label normalisation ->', json.dumps(norm))
    check(all(a == 'dog' for _, a in norm), 'B: underscores, commas and mixed case still map to dog')
    consts = await pg.evaluate("({ml:CamMatch.ML_CONF_MIN, load:CamMatch.LOAD_TIMEOUT_MS, scan:CamMatch.SCAN_TIMEOUT_MS})")
    check(consts['load'] and consts['load'] <= 20000, 'E: a load timeout is defined (%s)' % json.dumps(consts))
    await b.close()

    # C) Magic Window, fake camera showing the dog
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + dog_y4m])
    ctx, pg = await to_origin(b, p, errs, reqs)
    check(await pg.locator('#orvid').count() == 1, 'C: Magic Window opens')
    dt, st = await wait_outcome(pg, 30)
    print('C: dog camera outcome after', dt, 's ->', json.dumps({k: st['origin'].get(k) for k in ('src', 'animal', 'family')}), 'miss' if st['miss'] else '')
    check(st['origin'].get('src') == 'camera' and st['origin'].get('animal') == 'dog' and not st['miss'], 'C: the dog in the camera is matched as dog (%.1f s)' % dt)
    check(dt < 8, 'C: matched well before the 12 s scan timeout (%.1f s)' % dt)
    await ctx.close(); await b.close()

    # D) Magic Window, fake camera showing a person -> no match, miss + pick
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + person_y4m])
    ctx, pg = await to_origin(b, p, errs, reqs)
    dt, st = await wait_outcome(pg, 30)
    print('D: person camera outcome after', dt, 's ->', json.dumps({k: st['origin'].get(k) for k in ('src', 'animal')}), 'miss' if st['miss'] else '')
    check(st['origin'].get('src') != 'camera' and st['miss'], 'D: a person is not matched as an animal; miss screen shows')
    check(st['pick'] and st['retry'], 'D: Pick your Echo and Try again are offered after the miss')
    await ctx.close(); await b.close()

    # E) vision init hangs forever -> bounded fallback
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-video-capture=' + dog_y4m])
    hang = "(()=>{const patch=()=>{if(window.ECHO_VISION&&!window.ECHO_VISION.__hung){window.ECHO_VISION.__hung=1;window.ECHO_VISION.init=()=>new Promise(()=>{})}};patch();document.addEventListener('DOMContentLoaded',patch);setInterval(patch,20)})()"
    ctx, pg = await to_origin(b, p, errs, reqs, hang)
    hung = await pg.evaluate("!!(window.ECHO_VISION&&ECHO_VISION.__hung)")
    check(hung, 'E: vision init is hung for this case')
    dt, st = await wait_outcome(pg, 40)
    print('E: hung init outcome after', dt, 's ->', 'miss' if st['miss'] else json.dumps(st['origin']))
    check(st['miss'] and st['pick'], 'E: a hung model load still reaches miss + Pick your Echo (%.1f s)' % dt)
    check(dt <= consts['load'] / 1000 + 4, 'E: hung load fallback arrives within the load timeout (%.1f s)' % dt)
    await ctx.close(); await b.close()

  import re
  ext = [u for u in reqs if not re.match(r'^(https?://(localhost|127\.0\.0\.1)(:\d+)?/|data:|blob:|about:)', u)]
  check(not ext, 'F: no request leaves localhost ' + str(ext[:3]))
  check(not errs, 'no page errors ' + str(errs[:3]))
  print(f'camera vision: {ok} passed, {len(bad)} failed')
  sys.exit(1 if bad else 0)
asyncio.run(main())
