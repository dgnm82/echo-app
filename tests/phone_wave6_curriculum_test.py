#!/usr/bin/env python3
"""Wave 6+ Music Curriculum (Dec 24): Harmonies (gentle ear-training Sing it back + Play harmony by ear) and each live
family's own scale colour (Purrlings / Wingsongs Lydian, Howlings / Tidelings Dorian, Cloverkin Mixolydian) across
Echo It Back, Duet with a Friend and Jam Pad.
375x667, 390x844, 430x932. Screenshots (390x844) in /workspace/echo/pm/wave6_curriculum_shots/. Own server, no network.
Usage: python3 tests/phone_wave6_curriculum_test.py [390x844]"""
import asyncio, os, sys, threading, http.server, socketserver
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); sys.path.insert(0,HERE)
from playwright.async_api import async_playwright
from origin_pick import pick, through_invite, nocam
PORT=8883; URL=f'http://127.0.0.1:{PORT}/index.html'
OUT='/workspace/echo/pm/wave6_curriculum_shots'; os.makedirs(OUT,exist_ok=True)
SIZES=[(375,667),(390,844),(430,932)]
if len(sys.argv)>1:
  w,h=sys.argv[1].split('x'); SIZES=[(int(w),int(h))]
ok=0; bad=[]
def check(c,m):
  global ok
  if c: ok+=1; print('  ok  ',m)
  else: bad.append(m); print('  FAIL',m)
class H(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
  def log_message(s,*a): pass
  def handle(s):
    try: super().handle()
    except (BrokenPipeError,ConnectionResetError): pass
class RS(socketserver.ThreadingMixIn,socketserver.TCPServer): allow_reuse_address=True; daemon_threads=True

async def T(pg,sel,ms=250):
  await pg.locator(sel).first.click(); await pg.wait_for_timeout(ms)
async def wait(pg,js,ms=8000):
  for _ in range(ms//100):
    try:
      if await pg.evaluate(js): return True
    except Exception: pass
    await pg.wait_for_timeout(100)
  return False
async def clean(pg):
  await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999")
async def adopt(pg,animal):
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count(): break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia'); await T(pg,'#obnext'); await T(pg,'#obyes')
  await pick(pg,animal); await T(pg,'#ornext',300); await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name'); await T(pg,'#orkeep',1000)
  await wait(pg,"!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)",10000)
  await pg.wait_for_timeout(1200); await clean(pg)
async def quit(pg):
  for _ in range(3):
    if await pg.locator('#g2done').count(): await T(pg,'#g2done',600)
    elif await pg.locator('#quit').count() and await pg.evaluate("!!document.querySelector('#gs')"): await T(pg,'#quit',600)
    await clean(pg)
    if not await pg.evaluate("!!document.querySelector('#gs')"): break
  await pg.evaluate("if(!document.getElementById('home'))__echo.home()"); await pg.wait_for_timeout(500); await clean(pg)
async def setfam(pg,kind):
  await pg.evaluate(f"__echo.state.kind='{kind}'"); await pg.wait_for_timeout(700); await clean(pg)
async def music_menu(pg):
  await clean(pg)
  shown="(()=>{const p=document.getElementById('play');if(!p)return false;const cs=getComputedStyle(p),r=p.getBoundingClientRect();return cs.visibility!=='hidden'&&cs.display!=='none'&&r.width>0&&r.height>0})()"   # the dock hides (visibility) while a story choice such as 'Would you like to hear where I came from?' is open
  for _ in range(12):
    if await pg.evaluate(shown): break
    if 'Just listen' in await pg.evaluate("document.body.innerText"):
      await pg.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Just listen')).click()")
      await pg.wait_for_timeout(1500)
      for _ in range(10):
        if await pg.evaluate(shown): break
        await pg.mouse.click(180,250); await pg.wait_for_timeout(500)
    else:
      await pg.evaluate("if(!document.getElementById('home'))__echo.home()"); await pg.wait_for_timeout(600)
    await clean(pg)
  await T(pg,'#play',500)
  for _ in range(4):
    if 'Just listen' in await pg.evaluate("document.body.innerText"):
      await pg.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Just listen')).click()")
      await pg.wait_for_timeout(1500)
      for _ in range(10):
        await pg.mouse.click(180,250); await pg.wait_for_timeout(500)
        if await pg.locator('#play').count(): break
    await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''")
    if await pg.locator('.choices .btn',has_text='Music').count(): break
    if await pg.locator('#play').count(): await T(pg,'#play',500)
    if await pg.locator('.choices .btn',has_text='Music').count(): break
  await pg.locator('.choices .btn',has_text='Music').first.click(); await pg.wait_for_timeout(500)
async def open_item(pg,label):
  await music_menu(pg); await pg.locator('.choices .btn',has_text=label).first.click(); await pg.wait_for_timeout(900)
async def tap_pad(pg,root,s):
  await pg.locator(f'{root} .eibpad[data-pad="{s}"]').first.click(); await pg.wait_for_timeout(160)

BG="(()=>({playing:Music.playing||null,level:+Music.level.toFixed(2)}))()"
async def settle_home(pg):
  await wait(pg,"document.getElementById('play')&&Music.playing&&/^bg_/.test(Music.playing)",8000); await pg.wait_for_timeout(2500)   # let any talk duck finish
PEAK="""async(ms)=>{const c=Sound.ctx,an=c.createAnalyser();an.fftSize=2048;Sound.speaker.out.connect(an);const b=new Float32Array(an.fftSize);
  let pk=0;const t0=performance.now();while(performance.now()-t0<ms){an.getFloatTimeDomainData(b);for(const v of b){pk=Math.max(pk,Math.abs(v))}await new Promise(r=>setTimeout(r,20))}
  Sound.speaker.out.disconnect(an);return pk}"""
TEXT="""(()=>{const gs=document.querySelector('#gs')||document.body;const bb=document.querySelector('#b');
  const t=(gs.innerText||'')+' '+(bb?bb.innerText:'')+' '+[...gs.querySelectorAll('[aria-label]')].map(e=>e.getAttribute('aria-label')).join(' ');
  const vis=e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&!e.closest('[hidden]')&&getComputedStyle(e).visibility!=='hidden'};
  const over=[...gs.querySelectorAll('button')].filter(e=>vis(e)&&e.scrollWidth>e.clientWidth+2&&(e.innerText||'').trim().length>0).map(e=>(e.innerText||'').trim().slice(0,30));
  const off=[...gs.querySelectorAll('button')].filter(e=>vis(e)).filter(e=>{const r=e.getBoundingClientRect();return r.right>innerWidth+1||r.left<-1}).map(e=>(e.innerText||e.className).trim().slice(0,30));
  return {t,over,off}})()"""
def copy_ok(d):
  t=d['t'].lower()
  return not any(x in t for x in ['bond','secret song','undefined','big-kid','little-kid','big kid','little kid','easy','locked'])
FAMS=[('fox','slyte','Dorian'),('owl','whimber','Lydian'),('cat','twitchel','Lydian'),('lamb','cloverkin','Mixolydian'),('otter','tidelings','Dorian')]
MODE={f:m for _,f,m in FAMS}

async def shot(pg,w,name):
  if w==390: await pg.screenshot(path=f'{OUT}/{name}_390.png')

async def run_size(b,w,h):
  tag=f'{w}x{h}'; print('\n==',tag)
  ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True)
  pg=await ctx.new_page(); errs=[]
  pg.on('pageerror',lambda e: errs.append('pageerror: '+str(e)))
  pg.on('console',lambda m: errs.append('console: '+m.text) if m.type=='error' else None)
  await nocam(pg)
  pg.on('response',lambda r: errs.append('404 '+r.url) if r.status==404 else None)
  await pg.goto(URL); await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')"); await pg.reload(); await pg.wait_for_timeout(1000)
  check(await pg.evaluate("!!window.FamilyMusic&&!!window.Harmonies"),f'{tag}: family_music.js + harmonies.js loaded')
  await adopt(pg,'fox')
  await pg.mouse.click(w//2,h//2); await pg.wait_for_timeout(300)

  sc=await pg.evaluate("""(()=>{const F=FamilyMusic,o={};for(const f of F.families){const pads=EchoBack.padsFor(f,4);o[f]={mode:F.prof(f).mode,
    midi:pads.map(s=>EchoBack.midiOf(f,s)),fm:pads.map(s=>F.midi(f,s)),rates:pads.map(s=>+F.sample(f,F.midi(f,s)).rate.toFixed(4)),
    motif:F.motif(f)}}return o})()""")
  for f,m in MODE.items():
    d=sc[f]
    check(d['mode']==m and d['midi']==d['fm'],f'{tag}: {f} uses its {m} scale on the Echo It Back pads ({d["midi"]})')
    check(all(abs(r-1)<0.07 or abs(r-0.5)<0.04 for r in d['rates']),f'{tag}: {f} pad recordings stay in the family timbre (re-pitch <= 1 semitone) {d["rates"]}')
  check(len({tuple(sc[f]['motif']) for f in sc})>=4,f'{tag}: families have distinct ear-training motifs')
  for f in ['slyte','tidelings']:
    d=await pg.evaluate(f"EchoBack.midiOf('{f}',2)-EchoBack.midiOf('{f}',0)")
    check(d==3,f'{tag}: {f} Dorian minor 3rd on mi ({d} semitones)')
  for f in ['twitchel','whimber']:
    d=await pg.evaluate(f"EchoBack.midiOf('{f}',3)-EchoBack.midiOf('{f}',0)")
    check(d==6,f'{tag}: {f} Lydian raised 4th ({d} semitones)')
  d=await pg.evaluate("EchoBack.midiOf('cloverkin',6)-EchoBack.midiOf('cloverkin',0)")
  check(d==10,f'{tag}: cloverkin Mixolydian flat 7th ({d} semitones)')
  hm=await pg.evaluate("[Duet._pure.harmOf('slyte',0),Duet._pure.harmOf('twitchel',0)]")
  check(hm==[4,2],f'{tag}: Duet harmony interval follows the family (Howlings fifth, Purrlings third) {hm}')

  await settle_home(pg); bg=await pg.evaluate(BG)
  check(bool(bg['playing']) and bg['playing'].startswith('bg_'),f'{tag}: Home theme loop is playing before Harmonies {bg}')
  await music_menu(pg)
  labels=await pg.evaluate("[...document.querySelectorAll('.choices .btn')].map(b=>b.innerText.trim())")
  check(any('Harmonies' in l for l in labels),f'{tag}: Play -> Music lists Harmonies {labels}')
  md=await pg.evaluate("""(()=>{const bs=[...document.querySelectorAll('.choices .btn')];return bs.filter(e=>{const r=e.getBoundingClientRect();return r.bottom>innerHeight+1||r.right>innerWidth+1||r.top<0}).length})()""")
  check(md==0,f'{tag}: Music menu with Harmonies fits the screen ({md} off screen)')
  await shot(pg,w,'music_menu')
  await pg.locator('.choices .btn',has_text='Harmonies').first.click(); await pg.wait_for_timeout(1200)
  check(await wait(pg,"window.Harmonies&&Harmonies.cur",6000),f'{tag}: Harmonies opens')
  bg=await pg.evaluate(BG)
  check(bg['playing'] is None,f'{tag}: entering Harmonies stops the background theme (picker) {bg}')
  got=await wait(pg,"Ambient.info().level<0.002",3000); ai=await pg.evaluate("Ambient.info()")
  check(got,f'{tag}: ambient soundscape ducks in Harmonies ({ai["why"]}, {ai["level"]:.4f})')
  d=await pg.evaluate(TEXT)
  check(copy_ok(d),f'{tag}: Harmonies picker copy is child-safe')
  check(not d['over'] and not d['off'],f'{tag}: Harmonies picker has no overflow {d["over"]} {d["off"]}')
  await shot(pg,w,'harmonies_picker')
  pads=await pg.evaluate("Harmonies.cur.pads")
  full=await pg.evaluate("EchoBack.padsFor(FAMILIES.idOf(__echo.state.kind),4)")
  locked=await pg.evaluate("document.querySelectorAll('#harm .eibpad[disabled],#harm .eibpad.locked,#harm .lock').length")
  check(sorted(pads)==sorted(full) and len(pads)>=8 and locked==0,f'{tag}: every basic note is on the Harmonies pads, none locked ({len(pads)} pads, locked {locked})')

  await T(pg,'#harmtiles [data-hm="echo"]',400)
  check(await wait(pg,"Harmonies.cur.mode==='echo'&&Harmonies.cur.phase==='child'",12000),f'{tag}: Sing it back reaches the child turn')
  bg=await pg.evaluate(BG)
  check(bg['playing'] is None,f'{tag}: background theme stays off during Sing it back {bg}')
  pk=await pg.evaluate(PEAK,600)
  asked=await pg.evaluate("Harmonies.cur.asked")
  check(len(asked)>=3 and all(s in pads for s in asked),f'{tag}: Echo sings a short phrase on the pads {asked}')
  await T(pg,'#harmhint',200)
  gl=await pg.evaluate("document.querySelectorAll('#harm .eibpad.hintglow').length")
  check(gl==1,f'{tag}: optional glow hint lights the next note when turned on ({gl})')
  await shot(pg,w,'harmonies_glow_hint')
  await T(pg,'#harmhint',200)
  for s in asked: await tap_pad(pg,'#harm',s)
  check(await wait(pg,"Harmonies.cur.phase==='done'",12000),f'{tag}: matching the phrase finishes the turn')
  res=await pg.evaluate("Harmonies.cur.log.filter(x=>x.result).map(x=>x.result)")
  blooms=await pg.evaluate("Harmonies.cur.blooms")
  check(bool(res) and res[-1]=='same' and blooms>=1,f'{tag}: a correct echo is cheered with a harmony bloom ({res}, blooms {blooms})')
  await pg.wait_for_timeout(1200)
  await shot(pg,w,'harmonies_sing_back_bloom')
  vis=await pg.evaluate("({again:!document.querySelector('#harmagain').hidden,next:!document.querySelector('#harmnext').hidden,save:!document.querySelector('#harmsave').hidden})")
  check(vis['again'] and vis['next'] and vis['save'],f'{tag}: after a bloom: Hear it again, Next and optional Save tune {vis}')
  saved0=await pg.evaluate("(JSON.parse(localStorage.getItem('echo-songjar-v1')||'{}').myTunes||[]).length")
  check(saved0==0,f'{tag}: nothing is saved automatically ({saved0})')
  await T(pg,'#harmsave',500)
  saved1=await pg.evaluate("(JSON.parse(localStorage.getItem('echo-songjar-v1')||'{}').myTunes||[]).length")
  check(saved1==1,f'{tag}: Save tune stores the tune in the Song Jar ({saved1})')
  d=await pg.evaluate(TEXT)
  check(copy_ok(d) and not d['over'] and not d['off'],f'{tag}: Sing it back copy safe, no overflow {d["over"]} {d["off"]}')
  await T(pg,'#harmnext',300)
  check(await wait(pg,"Harmonies.cur.phase==='child'",12000),f'{tag}: Next starts a new phrase')
  asked=await pg.evaluate("Harmonies.cur.asked"); pads=await pg.evaluate("Harmonies.cur.pads")
  other=[p for p in pads if p not in asked][0]
  for _ in asked: await tap_pad(pg,'#harm',other)
  check(await wait(pg,"Harmonies.cur.phase==='done'",14000),f'{tag}: a new answer still ends warmly (no fail state)')
  res=await pg.evaluate("Harmonies.cur.log.filter(x=>x.result).map(x=>x.result)")
  check(res[-1] in ('new','close'),f'{tag}: new answer judged warmly ({res})')

  await T(pg,'.harmmode[data-hm="harmony"]',400)
  check(await wait(pg,"Harmonies.cur.mode==='harmony'&&Harmonies.cur.phase==='child'",12000),f'{tag}: Play harmony reaches the child turn')
  bg=await pg.evaluate(BG)
  check(bg['playing'] is None,f'{tag}: background theme stays off during Play harmony {bg}')
  held=await pg.evaluate("Harmonies.cur.held"); pads=await pg.evaluate("Harmonies.cur.pads")
  sw=[]
  for s in pads:
    if s!=held and await pg.evaluate(f"Harmonies.cur.sweet({s})") is not None: sw.append(s)
  check(len(sw)>=2,f'{tag}: several sweet harmony notes sit beside Echo\'s held note (held {held}, sweet {sw})')
  await tap_pad(pg,'#harm',sw[0])
  await pg.locator('#harmpick').click()   # Cohesion P4: a pad tap previews; Pick this one! locks it in
  check(await wait(pg,"Harmonies.cur.phase==='done'",10000),f'{tag}: harmony turn finishes')
  lg=await pg.evaluate("Harmonies.cur.log.filter(x=>x.mode==='harmony'&&'played' in x)")
  blooms=await pg.evaluate("Harmonies.cur.blooms")
  check(bool(lg) and lg[-1]['sweet'] is not None and blooms>=2,f'{tag}: a sweet harmony blooms into a chord ({lg[-1] if lg else None}, blooms {blooms})')
  pk2=await pg.evaluate(PEAK,1500)
  check(max(pk,pk2)<0.99,f'{tag}: Harmonies plays without clipping (peaks {pk:.3f}, {pk2:.3f})')
  await shot(pg,w,'harmonies_play_harmony_bloom')
  d=await pg.evaluate(TEXT)
  check(copy_ok(d) and not d['over'] and not d['off'],f'{tag}: Play harmony copy safe, no overflow {d["over"]} {d["off"]}')
  await quit(pg)
  got=await wait(pg,"Ambient.info().level>0.03",6000); ai=await pg.evaluate("Ambient.info()")
  check(got,f'{tag}: ambient soundscape returns on home after Harmonies ({ai["level"]:.3f})')
  check(await pg.evaluate("!window.Harmonies.cur"),f'{tag}: leaving Harmonies cleans up')
  await settle_home(pg); bg=await pg.evaluate(BG)
  check(bool(bg['playing']) and bg['playing'].startswith('bg_') and bg['level']>0.5,f'{tag}: Done from Harmonies resumes the Home theme {bg}')

  for kind,f,m in FAMS:
    await setfam(pg,kind)
    fid=await pg.evaluate("FAMILIES.idOf(__echo.state.kind)")
    check(fid==f,f'{tag}: family {kind} -> {f} ({fid})')
    await open_item(pg,'Harmonies')
    await wait(pg,"window.Harmonies&&Harmonies.cur",6000)
    dm=await pg.evaluate("document.querySelector('#harm')&&document.querySelector('#harm').dataset.mode")
    bg=await pg.evaluate(BG)
    check(bg['playing'] is None,f'{tag}: {f} Harmonies keeps the background theme off {bg}')
    check(dm==m,f'{tag}: {f} Harmonies opens in {m} ({dm})')
    await T(pg,'#harmtiles [data-hm="harmony"]',300)
    await wait(pg,"Harmonies.cur.phase==='child'",12000)
    if f in ('cloverkin','tidelings'): await shot(pg,w,f'harmonies_{f}')
    d=await pg.evaluate(TEXT)
    check(copy_ok(d) and not d['off'],f'{tag}: {f} Harmonies copy safe, on screen {d["off"]}')
    await quit(pg)
    await pg.evaluate("__echo.eib()"); await wait(pg,"window.EchoBack&&EchoBack.cur",15000); await pg.wait_for_timeout(800)
    bg=await pg.evaluate(BG)
    check(bg['playing'] is None,f'{tag}: {f} Echo It Back keeps the background theme off {bg}')
    eb=await pg.evaluate("""(()=>{const f=FAMILIES.idOf(__echo.state.kind);const ps=[...document.querySelectorAll('#eib .eibpad[data-pad]')].map(p=>+p.dataset.pad);
      return {ps,ok:ps.every(s=>EchoBack.midiOf(f,s)===FamilyMusic.midi(f,s)),locked:document.querySelectorAll('#eib .eibpad[disabled],#eib .lock').length}})()""")
    check(eb['ok'] and eb['locked']==0 and len(eb['ps'])>0,f'{tag}: {f} Echo It Back pads sound the family scale ({len(eb["ps"])} pads)')
    if f in ('cloverkin','tidelings'): await shot(pg,w,f'eib_{f}')
    await quit(pg)
    await open_item(pg,'Duet')
    check(await wait(pg,"window.Duet&&Duet.cur",10000),f'{tag}: {f} Duet opens')
    await pg.wait_for_timeout(800); bg=await pg.evaluate(BG)
    check(bg['playing'] is None,f'{tag}: {f} Duet keeps the background theme off {bg}')
    dd=await pg.evaluate("(()=>{const f=FAMILIES.idOf(__echo.state.kind);return Duet.cur.pads.every(s=>EchoBack.midiOf(f,s)===FamilyMusic.midi(f,s))&&FamilyMusic.prof(f).mode})()")
    check(dd==m,f'{tag}: {f} Duet pads sound the family {m} scale ({dd})')
    if f in ('cloverkin','tidelings'): await shot(pg,w,f'duet_{f}')
    await quit(pg)
    await settle_home(pg); bg=await pg.evaluate(BG)
    check(bool(bg['playing']) and bg['playing'].startswith('bg_') and bg['level']>0.5,f'{tag}: {f} Done from Duet resumes the Home theme {bg}')
    await pg.evaluate("__echo.openJamPad()"); await pg.wait_for_timeout(1400)
    jp=await pg.evaluate("""(()=>{const f=FAMILIES.idOf(__echo.state.kind);return {mode:FamilyMusic.prof(f).mode, open:!!document.querySelector('#gs.jampadgame')}})()""")
    check(jp['mode']==m and jp['open'],f'{tag}: {f} Jam Pad opens and uses the family {m} scale ({jp})')
    if f in ('cloverkin','tidelings'): await shot(pg,w,f'jampad_{f}')
    pkj=await pg.evaluate(PEAK,800)
    check(pkj<0.99,f'{tag}: {f} Jam Pad no clipping (peak {pkj:.3f})')
    await quit(pg)
  await setfam(pg,'fox')
  bad_errs=[e for e in errs if 'favicon' not in e]
  check(not bad_errs,f'{tag}: zero uncaught page/console errors {bad_errs[:4]}')
  await ctx.close()

async def main():
  srv=RS(('127.0.0.1',PORT),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--headless=new','--autoplay-policy=no-user-gesture-required'])
    for w,h in SIZES: await run_size(b,w,h)
    await b.close()
  srv.shutdown()
  print(f'\n{ok} passed, {len(bad)} failed')
  for m in bad: print('  FAILED:',m)
  sys.exit(1 if bad else 0)
asyncio.run(main())
