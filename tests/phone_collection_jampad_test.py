# Song Jar -> Jam Pad (Jan 2): every song in the collection can open straight in Jam Pad.
#   - expanding a Found tune, a saved My tune, or a found Ancient Echo shows a one-line "Open in Jam Pad" button that fits the card
#   - tapping it closes the Song Jar (and the Memory Book stays closed), opens Jam Pad, and drops that exact song onto a loop
#   - Done in Jam Pad goes back Home with no leftover overlay and no JS errors
# Usage: python3 tests/phone_collection_jampad_test.py [WxH ...] [--shots DIR]   (serves this worktree; CJP_PORT, default 8867)
import asyncio,os,sys,re,threading,http.server,socketserver
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from origin_pick import pick,through_invite,nocam
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT=int(os.environ.get('CJP_PORT','8867'));URL=f'http://127.0.0.1:{PORT}/index.html'
SHOTS=sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else None
SIZES=[tuple(map(int,a.split('x'))) for a in sys.argv[1:] if re.fullmatch(r'\d+x\d+',a)] or [(390,844),(375,667),(430,932)]
bad=[];n=[0]
def check(c,m):
  n[0]+=1
  if not c:bad.append(m);print('FAIL',m)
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
SEED_ANC="""(L)=>{const K='echo-songbook-v1';let b=JSON.parse(localStorage.getItem(K)||'null');if(!b||!b.progress){EchoBack.ancientHeard(__echo.state.kidId);b=JSON.parse(localStorage.getItem(K)||'null')}
  const kid=__echo.state.kidId;b.progress=b.progress||{};const p=b.progress[kid]=b.progress[kid]||{};
  if(!p.ml||p.ml.v!==1)p.ml=MusicLevel.fresh();p.ml.met={};L.forEach(([id,f,o])=>{p.ml.met[id]={h:1,m:1,o:o,l:o,f:f}});p.ml.metN=L.length;
  localStorage.setItem(K,JSON.stringify(b));return Object.keys(p.ml.met).length}"""
BTN="""(sel)=>{const b=document.querySelector(sel);if(!b)return null;const q=b.getBoundingClientRect(),card=b.closest('.sjcard').getBoundingClientRect();
  const item=b.closest('.sjitem'),band=item.querySelector('.sjband');
  const lh=parseFloat(getComputedStyle(b).lineHeight)||10;
  return {text:b.innerText.trim(),w:q.width,h:q.height,oneLine:b.scrollWidth<=b.clientWidth+1&&(()=>{const r=document.createRange();r.selectNodeContents(b);const tops=new Set([...r.getClientRects()].filter(x=>x.width>0).map(x=>Math.round(x.top/4)));return tops.size<=1})(),
    inCard:q.left>=card.left-0.5&&q.right<=card.right+0.5,inView:q.top>=0&&q.bottom<=innerHeight,
    belowBand:!band||q.top>=band.getBoundingClientRect().bottom-0.5,vw:innerWidth}}"""
STATE="""(()=>{const s=window.JamPad&&JamPad.state?JamPad.state():null;return {jam:!!document.querySelector('#gs.jampadgame'),jar:!!document.querySelector('.sjwrap'),book:!!document.querySelector('.book'),
  overlay:document.getElementById('overlay').children.length,tracks:s?s.tracks:null,dropped:s?s.dropped:null,playing:s?s.playing:null,bpm:s?s.bpm:null,
  status:(document.querySelector('.jp-status')||{}).textContent||''}})()"""
async def quiet(pg):
  # a talk choice list from the Echo can land a moment after Home; clear it so it never covers the Song Jar mid-check
  await pg.evaluate("document.querySelectorAll('.choices.talkchoices').forEach(c=>c.remove())")
async def open_jar(pg,via_book=False):
  await quiet(pg)
  await pg.evaluate("__echo.openSongJar()")
  await wait(pg,"!!document.querySelector('.sjcard')",5000);await pg.wait_for_timeout(400)
async def run(b,w,h):
  tag=f'{w}x{h}';ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True);await nocam(ctx)
  pg=await ctx.new_page();errs=[];miss=[]
  pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None);pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.on('response',lambda r:miss.append(r.url) if r.status==404 else None)
  await meet(pg)
  # seed: found tunes, one saved tune, two found Ancient Echoes
  fid=await pg.evaluate("(()=>{const o=__echo.state.origin||{};return o.family||''})()")
  await pg.evaluate("(()=>{for(let i=0;i<6;i++)SongJar.discoverPhrase({fam:(__echo.state.origin||{}).family});SongJar.saveMyTune({title:'My Tune',steps:[0,2,4,5,2],bpm:96})})()")
  allf=await pg.evaluate("EchoBack.ready.then(()=>['slyte','whimber','twitchel','cloverkin','tidelings','glimmerlings'].map(f=>[f,(EchoBack.ancientTunes(f)||[]).map(t=>[t.id,t.title])]).filter(x=>x[1].length))")
  ids={f:L for f,L in allf}
  seed=[]
  for i,f in enumerate(list(ids)[:2]):seed.append((ids[f][0][0],f,i+1))
  await pg.evaluate(SEED_ANC,seed)
  jar=await pg.evaluate("(()=>{const j=SongJar.load();return {ph:(j.phrases||[]).map(p=>p.title),my:(j.myTunes||[]).map(t=>t.title),anc:EchoBack.ancientHeard(__echo.state.kidId).map(t=>t.title)}})()")
  check(len(jar['ph'])>0 and len(jar['my'])>0 and len(jar['anc'])>0,f'{tag}: seeded found {len(jar["ph"])}, saved {len(jar["my"])}, ancient {len(jar["anc"])}')
  await pg.evaluate("JamPad.clearStorage()")

  async def case(kind,row_sel,shot=None,style=None):
    await open_jar(pg)
    heads=await pg.evaluate("[...document.querySelectorAll('.sjcard .sjh')].map(h=>h.textContent.trim())")
    rows=pg.locator(row_sel)
    check(await rows.count()>0,f'{tag}: {kind} rows in the Song Jar ({heads})')
    if not await rows.count():return
    title=await rows.first.locator('.sjph-t').inner_text()
    await rows.first.click();await pg.wait_for_timeout(500)
    item=rows.first.locator('xpath=ancestor::div[contains(@class,"sjitem")]')
    btn=item.locator('.sjjamopen')
    check(await btn.count()==1,f'{tag}: expanded {kind} "{title}" shows Open in Jam Pad')
    if not await btn.count():return
    if style:
      st=item.locator(f'[data-bjstyle="{style}"]')
      if await st.count():await st.first.click();await pg.wait_for_timeout(300)
    await btn.scroll_into_view_if_needed();await pg.wait_for_timeout(200)
    info=await pg.evaluate(BTN,f'.sjitem.sel .sjjamopen')
    check(info and 'Open in Jam Pad' in info['text'],f'{tag}: {kind} button label ({info and info["text"]!r})')
    check(info and info['oneLine'] and info['inCard'],f'{tag}: {kind} button fits on one line inside the card ({info})')
    check(info and info['belowBand'],f'{tag}: {kind} button sits under the style pills')
    if shot and SHOTS and w==390:await pg.screenshot(path=os.path.join(SHOTS,shot))
    before=await pg.evaluate("JamPad.state()")
    await btn.click()
    ok=await wait(pg,"!!document.querySelector('#gs.jampadgame') && JamPad.state() && JamPad.state().dropped",6000)
    await pg.wait_for_timeout(500)
    st=await pg.evaluate(STATE)
    check(ok and st['jam'],f'{tag}: {kind} -> Jam Pad opens ({st["jam"]})')
    check(not st['jar'] and not st['book'] and st['overlay']==0,f'{tag}: {kind} -> Song Jar closed, no stray overlay (jar {st["jar"]}, book {st["book"]}, overlay {st["overlay"]})')
    dr=st['dropped'] or {}
    check(dr.get('title')==title,f'{tag}: {kind} "{title}" is the song dropped in Jam Pad (dropped {dr.get("title")!r})')
    tr=st['tracks'] or []
    slot=dr.get('slot',-1)
    cnt=tr[slot]['count'] if isinstance(slot,int) and 0<=slot<len(tr) and tr[slot] else 0
    check(cnt>=2,f'{tag}: {kind} notes are on the loop ({cnt} notes, slot {slot})')
    check(st['playing'],f'{tag}: {kind} loop is playing in Jam Pad')
    if style:check(st['bpm']=={'jazzy':85,'classical':100,'rocky':118}[style],f'{tag}: {kind} with {style} picked keeps that feel (bpm {st["bpm"]})')
    if shot and SHOTS and w==390:await pg.screenshot(path=os.path.join(SHOTS,'collection_to_jampad_390.png'))
    txt=await pg.evaluate("document.body.innerText")
    check(not re.search(r'undefined|\bbond\b|secret song',txt,re.I),f'{tag}: {kind} Jam Pad text has no undefined/bond/secret song')
    await pg.locator('#quit').click()
    await wait(pg,"!!document.getElementById('feed')",8000);await pg.wait_for_timeout(600)
    after=await pg.evaluate("(()=>({home:!!document.getElementById('feed'),gs:!!document.getElementById('gs'),jar:!!document.querySelector('.sjwrap'),book:!!document.querySelector('.book'),overlay:document.getElementById('overlay').children.length,jam:!!(window.JamPad&&JamPad.state())}))()")
    check(after['home'] and not after['gs'] and not after['jar'] and not after['book'] and after['overlay']==0,f'{tag}: {kind} Done returns Home cleanly ({after})')
    await clean(pg)
    await pg.evaluate("JamPad.clearStorage()")

  await case('Found tune','[data-sjph]',shot='collection_button_390.png')
  await case('saved tune','[data-sjmy]',style='jazzy')
  check(await pg.evaluate("!!document.querySelector('.sjcard')")==False,f'{tag}: jar closed between cases')
  await case('Ancient Echo','[data-sjanc]')
  # from the Memory Book: Song Jar opened there must not bring the book back under Jam Pad
  await pg.evaluate("(()=>{const b=[...document.querySelectorAll('button,[role=button]')].find(x=>/book/i.test(x.id+' '+x.className+' '+(x.getAttribute('aria-label')||'')));if(b)b.click()})()")
  await pg.wait_for_timeout(600)
  opened=await pg.evaluate("(()=>{const t=document.querySelector('[data-bktab=\"music\"]');if(t)t.click();const j=document.querySelector('#bkjar');if(j){j.click();return true}return false})()")
  if opened:
    await wait(pg,"!!document.querySelector('.sjcard')",5000);await pg.wait_for_timeout(300)
    btn=pg.locator('.sjitem.sel .sjjamopen')
    if not await btn.count():
      await pg.locator('[data-sjph]').first.click();await pg.wait_for_timeout(400)
    await pg.locator('.sjitem.sel .sjjamopen').first.click()
    await wait(pg,"!!document.querySelector('#gs.jampadgame')",6000);await pg.wait_for_timeout(1200)
    st=await pg.evaluate(STATE)
    check(st['jam'] and not st['book'] and not st['jar'] and st['overlay']==0,f'{tag}: from the Memory Book, Jam Pad opens with no book or jar left over ({st["jam"]}, book {st["book"]}, jar {st["jar"]}, overlay {st["overlay"]})')
    await pg.locator('#quit').click();await wait(pg,"!!document.getElementById('feed')",8000);await pg.wait_for_timeout(500)
    check(await pg.evaluate("!document.querySelector('.book,.sjwrap')&&document.getElementById('overlay').children.length===0"),f'{tag}: Done after the Memory Book route is clean')
  else:
    print(f'{tag}: note: Memory Book Song Jar button not reached; skipped that route')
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
  print(f'collection -> jam pad: {n[0]-len(bad)}/{n[0]} passed');sys.exit(1 if bad else 0)
asyncio.run(main())
