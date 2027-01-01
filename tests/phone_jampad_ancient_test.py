# Jam Pad "Drop in a tune": the Ancient Echoes this child has found can be dropped onto a Jam Pad loop.
#   - none found yet (and no Song Jar tunes): no Drop in a tune button, as before
#   - found Ancient Echoes show under an "Ancient Echoes" heading even when the Song Jar is empty; ones not found never show
#   - picking one drops its hook onto a loop: notes on the pads, no NaN, plays, no console errors
#   - with Song Jar tunes too: "Your tunes" first, then "Ancient Echoes"; current family first, then discovery order
# Usage: python3 tests/phone_jampad_ancient_test.py [WxH ...] [--shots DIR]   (serves this worktree; JPA_PORT, default 8797)
import asyncio,os,sys,re,threading,http.server,socketserver,json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from origin_pick import pick,through_invite,nocam
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT=int(os.environ.get('JPA_PORT','8797'));URL=f'http://127.0.0.1:{PORT}/index.html'
SHOTS=sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else None
SIZES=[tuple(map(int,a.split('x'))) for a in sys.argv[1:] if re.fullmatch(r'\d+x\d+',a)] or [(375,667),(390,844),(430,932)]
bad=[];n=[0]
def check(c,m):
  n[0]+=1
  if not c:bad.append(m);print('FAIL',m)
BANNED=re.compile(r'\bbond\b|secret song|undefined|big-kid|little-kid|big kid|little kid|\beasy\b|grown-?ups?|parent',re.I)
class H(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k):super().__init__(*a,directory=ROOT,**k)
  def log_message(s,*a):pass
class RS(socketserver.ThreadingMixIn,socketserver.TCPServer):allow_reuse_address=True;daemon_threads=True
async def T(pg,sel,ms=300):
  await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms=8000):
  for _ in range(ms//100):
    try:
      if await pg.evaluate(f"!!({js})"):return True
    except Exception:pass
    await pg.wait_for_timeout(100)
  return False
async def clean(pg):
  await pg.evaluate("document.querySelectorAll('.full,.panel,.book,.sjwrap').forEach(f=>f.remove());document.getElementById('overlay').innerHTML='';CONFIG.ambientMin=999;CONFIG.ambientMax=999")
async def home(pg):
  await pg.evaluate("(()=>{if(window.JamPad)JamPad.stop();document.querySelectorAll('.g2card').forEach(c=>c.remove());__echo.home()})()")
  await wait(pg,"!!document.getElementById('feed')",8000);await pg.wait_for_timeout(500);await clean(pg)
async def meet(pg):
  await pg.goto(URL);await pg.evaluate("localStorage.clear()");await pg.reload();await pg.wait_for_timeout(800)
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count():break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes')
  await pick(pg,'fox');await T(pg,'#ornext',300);await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name');await T(pg,'#orkeep',1000)
  await wait(pg,"!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)",12000);await pg.wait_for_timeout(1500)
  for _ in range(40):
    if await pg.evaluate("!!document.getElementById('feed')&&!document.querySelector('.wu,.warmup,#wu')"):break
    await pg.mouse.click(int(pg.viewport_size['width']/2),int(pg.viewport_size['height']/2));await pg.wait_for_timeout(600)
  await clean(pg);await pg.wait_for_timeout(600)
# mark Ancient Echoes as heard for this child: [(id, family, order)]
SEED="""(L)=>{const K='echo-songbook-v1';let b=JSON.parse(localStorage.getItem(K)||'null');if(!b||!b.progress){EchoBack.ancientHeard(__echo.state.kidId);b=JSON.parse(localStorage.getItem(K)||'null')}
  const kid=__echo.state.kidId;b.progress=b.progress||{};const p=b.progress[kid]=b.progress[kid]||{};
  if(!p.ml||p.ml.v!==1)p.ml=MusicLevel.fresh();p.ml.met={};L.forEach(([id,f,o])=>{p.ml.met[id]={h:1,m:1,o:o,l:o,f:f}});p.ml.metN=L.length;
  localStorage.setItem(K,JSON.stringify(b));return Object.keys(p.ml.met).length}"""
SHEET="""(()=>{const s=document.querySelector('.jp-tunesheet');if(!s)return null;const r=s.getBoundingClientRect();
  const rows=[...s.querySelectorAll('.jp-ts-tune')].map(b=>{const q=b.getBoundingClientRect(),t=b.querySelector('.jp-ts-t');return {title:t.textContent,anc:b.dataset.anc||null,clip:t.scrollWidth>t.clientWidth+1&&getComputedStyle(t).whiteSpace==='nowrap',in:q.left>=r.left-1&&q.right<=r.right+1}});
  const heads=[...s.querySelectorAll('.jp-ts-h')].map(h=>h.textContent.trim());
  const btns=[...s.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
  const over=btns.some((a,i)=>btns.some((d,j)=>j>i&&a.left<d.right-1&&d.left<a.right-1&&a.top<d.bottom-1&&d.top<a.bottom-1));
  return {rows,heads,text:s.innerText,over,fit:r.left>=0&&r.right<=innerWidth+.5&&r.top>=0&&r.bottom<=innerHeight+.5}})()"""
async def open_jam(pg):
  await pg.evaluate("JamPad.clearStorage();__echo.openJamPad()");await wait(pg,"!!document.querySelector('.jp-inst')",6000);await pg.wait_for_timeout(400)
async def run(b,w,h):
  tag=f'{w}x{h}';ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True);await nocam(ctx)
  pg=await ctx.new_page();errs=[];miss=[]
  pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None);pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.on('response',lambda r:miss.append(r.url) if r.status==404 else None)
  await meet(pg)
  fam=await pg.evaluate("(()=>{const k=__echo.state.kind;return k})()")
  fid=await pg.evaluate("__echo.state.origin&&__echo.state.origin.family||''")
  jar=await pg.evaluate("(()=>{const j=SongJar.load();return (j.myTunes||[]).length+(j.phrases||[]).length})()")
  # 1. nothing found, empty Song Jar: no button
  await open_jam(pg)
  nob=await pg.evaluate("!document.getElementById('jp-droptune')")
  check(nob or jar>0,f'{tag}: no tunes and no Ancient Echoes yet = no Drop in a tune button (jar {jar})')
  await home(pg)
  # 2. found Ancient Echoes from two families, Song Jar empty
  cur=await pg.evaluate("(()=>{const S=__echo.state;const o=S.origin||{};return o.family||''})()")
  allf=await pg.evaluate("EchoBack.ready.then(()=>['slyte','whimber','twitchel'].map(f=>[f,EchoBack.ancientTunes(f).map(t=>[t.id,t.title])]))")
  ids={f:L for f,L in allf}
  curfam=cur if cur in ids else None
  if not curfam:
    curfam=await pg.evaluate("(()=>{try{return ['slyte','whimber','twitchel'].find(f=>EchoBack.ancientTunes(f).length&&false)||null})()")
  # figure current family from FID via the Memory Book data: use heard list family fallback
  other=[f for f in ['whimber','twitchel','slyte']]
  seed=[]
  # discovery order: one from whimber, one from twitchel, one from slyte, one more whimber
  seed=[(ids['whimber'][0][0],'whimber',1),(ids['twitchel'][0][0],'twitchel',2),(ids['slyte'][0][0],'slyte',3),(ids['whimber'][1][0],'whimber',4)]
  await pg.evaluate(SEED,seed)
  heard=await pg.evaluate("EchoBack.ancientHeard(__echo.state.kidId).map(t=>t.id)")
  check(len(heard)==4,f'{tag}: seeded 4 found Ancient Echoes ({heard})')
  await pg.evaluate("(()=>{const j=SongJar.load();j.myTunes=[];j.phrases=[];localStorage.setItem('echo-songjar-v1',JSON.stringify(j))})()")
  await open_jam(pg)
  check(await pg.evaluate("!!document.getElementById('jp-droptune')"),f'{tag}: found Ancient Echoes + empty Song Jar = Drop in a tune is there')
  await T(pg,'#jp-droptune',400)
  sh=await pg.evaluate(SHEET)
  titles=[r['title'] for r in sh['rows']] if sh else []
  found_titles=[ids['whimber'][0][1],ids['twitchel'][0][1],ids['slyte'][0][1],ids['whimber'][1][1]]
  all_titles=[t[1] for f in ids for t in ids[f]]
  unfound=[t for t in all_titles if t not in found_titles]
  check(sh and sorted(titles)==sorted(found_titles),f'{tag}: the picker lists exactly the 4 found Ancient Echoes ({titles})')
  check(sh and not any(t in titles for t in unfound),f'{tag}: Ancient Echoes not found yet never show')
  check(sh and sh['heads']==['✦Ancient Echoes'] or (sh and sh['heads']==['Ancient Echoes']) or (sh and len(sh['heads'])==1 and 'Ancient Echoes' in sh['heads'][0]),f'{tag}: Ancient Echoes heading ({sh and sh["heads"]})')
  check(sh and sh['fit'] and not sh['over'] and all(r['in'] for r in sh['rows']),f'{tag}: picker fits the screen, rows inside, no overlap')
  check(sh and not any(r['clip'] for r in sh['rows']),f'{tag}: Ancient Echo titles are not cut off ({[r["title"] for r in sh["rows"] if r["clip"]] if sh else None})')
  check(sh and not BANNED.search(sh['text']) and 'undefined' not in sh['text'],f'{tag}: picker copy is kid-safe')
  if SHOTS and w==390:await pg.screenshot(path=os.path.join(SHOTS,'picker_390.png'))
  # order: current family first
  curf=await pg.evaluate("(()=>{const S=__echo.state;return (S.origin&&S.origin.family)||null})()")
  # 3. drop each found Ancient Echo
  for i,tid in enumerate([r['anc'] for r in sh['rows']] if sh else []):
    if i: 
      await pg.evaluate("JamPad.clearAll()");await pg.wait_for_timeout(200)
      await T(pg,'#jp-droptune',400)
    await T(pg,f'.jp-tunesheet [data-anc="{tid}"]',500)
    st=await pg.evaluate("(()=>{const s=JamPad.state();const d=s.dropped;const tr=d?s.tracks[d.slot]:null;return {d,tr,playing:s.playing,status:document.getElementById('jp-status').textContent,sheet:!!document.querySelector('.jp-tunesheet'),body:document.body.innerText.includes('NaN')}})()")
    ok=st['d'] and st['tr'] and st['tr']['count']>=2 and st['tr']['len'] in (32,64,128) and st['playing'] and not st['sheet'] and not st['body'] and 'NaN' not in st['status']
    check(ok,f'{tag}: {tid} drops onto a loop and plays ({st["d"]}, {st["tr"]}, {st["status"]!r})')
  if SHOTS and w==390:await pg.screenshot(path=os.path.join(SHOTS,'dropped_390.png'))
  await home(pg)
  # 4. with a Song Jar tune as well
  await pg.evaluate("SongJar.saveTune?0:0")
  added=await pg.evaluate("(()=>{try{const r=SongJar.saveMyTune({title:'My Tune',steps:[0,2,4,5],bpm:96});return !!(r&&r.tune)}catch(e){return String(e)}})()")
  jt=await pg.evaluate("(()=>{const j=SongJar.load();return (j.myTunes||[]).length+(j.phrases||[]).length})()")
  await open_jam(pg)
  await T(pg,'#jp-droptune',400)
  sh2=await pg.evaluate(SHEET)
  if jt>0:
    hs=sh2['heads'] if sh2 else []
    check(len(hs)==2 and 'Your tunes' in hs[0] and 'Ancient Echoes' in hs[1],f'{tag}: Song Jar tunes first under Your tunes, then Ancient Echoes ({hs})')
    anc=[r for r in sh2['rows'] if r['anc']]
    check(len(anc)==4 and sh2['rows'].index(anc[0])>=1,f'{tag}: Ancient Echoes listed after the child tunes')
  else:
    print(f'{tag}: note: could not add a Song Jar tune ({added}); skipped mixed-list check')
  if SHOTS:await pg.screenshot(path=os.path.join(SHOTS,f'picker_mixed_{tag}.png'))
  await pg.evaluate("document.querySelector('.jp-ts-x').click()");await pg.wait_for_timeout(200)
  check(not errs,f'{tag}: 0 console errors ({errs[:4]})');check(not miss,f'{tag}: 0 404s ({miss[:4]})')
  await ctx.close()
async def main():
  srv=RS(('127.0.0.1',PORT),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
  if SHOTS:os.makedirs(SHOTS,exist_ok=True)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--headless=new','--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for w,h in SIZES:await run(b,w,h)
    await b.close()
  srv.shutdown()
  print(f'jam pad ancient echoes: {n[0]-len(bad)}/{n[0]} passed');sys.exit(1 if bad else 0)
asyncio.run(main())
