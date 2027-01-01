#!/usr/bin/env python3
"""Wave 6 phone test: Cloverkin (Farm), the 4th playable family. Picker + adopt a lamb, farm Home by day and by true night
(tappable musical stars, Graphics Pass 3 season layer, no dark edge bars), nap on the hay-nest bed spot, farm hotspots,
Feed / Hug / Rest, every game (Patchwork Pairs, Garden Rows, Apple Catch, Hay Bale Tower, Farm Meadow Dash), Echo It Back,
Jam Pad (Save to Song Jar), Song Jar and the farm postcards. Zero console errors, no 404s, no "undefined", no banned words,
no horizontal overflow at 375x812, 390x844 and 430x932.
Own server on :8851, /usr/bin/google-chrome --headless=new, screenshots in /workspace/echo/pm/wave6_cloverkin_shots/.
Usage: python3 tests/phone_cloverkin_test.py"""
import asyncio, os, sys, threading, http.server, socketserver
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE)
sys.path.insert(0,HERE)
from playwright.async_api import async_playwright
from origin_pick import pick, through_invite, nocam, to_family
PORT=8851
OUT='/workspace/echo/pm/wave6_cloverkin_shots'; os.makedirs(OUT,exist_ok=True)
SIZES=[(375,812),(390,844),(430,932)]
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
CLEAN="document.querySelectorAll('.full,.choices').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999;const b=document.getElementById('b');if(b)b.style.display='none'"
async def clean(pg): await pg.evaluate(CLEAN)
async def quit(pg):
  for _ in range(4):
    if await pg.locator('#g2done').count(): await pg.locator('#g2done').first.dispatch_event('click'); await pg.wait_for_timeout(500)
    elif await pg.evaluate("!!document.querySelector('#gs')") and await pg.locator('#quit').count(): await pg.locator('#quit').first.dispatch_event('click'); await pg.wait_for_timeout(500)
    await clean(pg)
    if not await pg.evaluate("!!document.querySelector('#gs')"): break
  await pg.evaluate("document.querySelectorAll('#gs,.g2card').forEach(e=>e.remove());if(!document.getElementById('play'))__echo.home()"); await pg.wait_for_timeout(500); await clean(pg)

SCREEN=r'''()=>{const t=document.body.innerText,vw=innerWidth;
  const words=['undefined','NaN','[object','bond','secret song','Big-kid','Little-kid','Big kid','Little kid','Easy','parent','Parent','grown-up'].filter(w=>t.includes(w));
  const over=document.documentElement.scrollWidth>vw+1||document.body.scrollWidth>vw+1;
  const scroller=e=>{for(let p=e.parentElement;p;p=p.parentElement){const o=getComputedStyle(p).overflowX;if(o==='auto'||o==='scroll')return true}return false};   // chips in a swipe strip may sit past the edge
  const wide=[...document.querySelectorAll('button,.btn,.mt,.mline,.obpanel,h1,h2,p')].filter(e=>e.offsetParent&&!scroller(e)).filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<-1||r.right>vw+1)}).map(e=>(e.id||e.className||e.tagName)+':'+e.textContent.trim().slice(0,20)).slice(0,4);
  const font=getComputedStyle(document.body).fontFamily;
  return {words,over,wide,fredoka:/Fredoka/i.test(font)}}'''
async def screen(pg,label):
  s=await pg.evaluate(SCREEN)
  check(not s['words'],f'{label}: no undefined / banned words on screen {s["words"]}')
  check(not s['over'] and not s['wide'],f'{label}: no horizontal overflow {s["wide"]}')
  return s

HOME=r'''()=>{const sc=document.getElementById('sc'),w=sc&&sc.querySelector('.den-wrap');const cv=sc&&sc.querySelector('canvas.g3season');
  const planes=w?[...w.querySelectorAll('.den-plane')].map(e=>getComputedStyle(e).backgroundImage).join(' '):'';
  const R=sc.getBoundingClientRect();let bars=0;   // edge bleed: the outermost columns/rows of the scene are art, not the dark page
  for(const [x,y] of [[R.left+1,R.top+R.height/2],[R.right-2,R.top+R.height/2],[R.left+R.width/2,R.top+1]]){const e=document.elementFromPoint(x,y);if(!e||!sc.contains(e)&&!(e.closest&&e.closest('.top,.dock,#app')))bars++}
  return {den:w&&w.dataset.den,set:w&&w.dataset.set,scenery:w&&w.dataset.scenery,farm:/farm_/.test(planes),season:cv&&cv.dataset.season,cvPE:cv&&getComputedStyle(cv).pointerEvents,
    stars:sc.querySelectorAll('.den-night-star').length,flies:sc.querySelectorAll('.g3fly').length,home:(document.getElementById('home')||{}).className||'',bars,kind:__echo.state.kind,fam:FAMILIES.of(__echo.state.kind).id}}'''

async def fresh(br,w,h,errs,miss):
  ctx=await br.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True,is_mobile=True)
  pg=await ctx.new_page(); await nocam(pg)
  pg.on('pageerror',lambda e:errs.append(f'pageerror: {e}'))
  pg.on('console',lambda m:errs.append(f'console: {m.text}') if m.type=='error' else None)
  pg.on('response',lambda r:miss.append(f'{r.status} {r.url}') if r.status>=400 else None)
  await pg.goto(f'http://127.0.0.1:{PORT}/index.html',wait_until='networkidle')
  await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')"); await pg.reload(wait_until='networkidle'); await pg.wait_for_timeout(400)
  return ctx,pg

async def adopt(pg,w,big):
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count(): break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia'); await T(pg,'#obnext'); await T(pg,'#obyes')
  await pg.evaluate("__echo.setBand('7-8')")
  # family-first picker: the Cloverkin card, then its 7 farm animals
  await pg.wait_for_selector('.orfamcard,#orlist,#orcamctl:not([hidden]) #orpick',timeout=15000)
  if await pg.locator('#orlist').count(): await T(pg,'#orlist')
  if await pg.locator('#orcamctl:not([hidden]) #orpick').count(): await T(pg,'#orpick')
  fams=await pg.evaluate("[...document.querySelectorAll('.orfamcard')].map(e=>e.dataset.f)")
  check('cloverkin' in fams and len(fams)==6 and 'tidelings' in fams and 'glimmerlings' in fams,f'{w}: picker shows 6 family cards incl. Cloverkin + Tidelings + Glimmerlings {fams}')
  await screen(pg,f'{w} family picker')
  await to_family(pg,'cloverkin')
  an=await pg.evaluate("[...document.querySelectorAll('.orcard[data-a]')].map(e=>e.dataset.a)")
  check(sorted(an)==sorted(['lamb','piglet','highland_cow','pony','goat','bunny','donkey']),f'{w}: Cloverkin step shows the 7 farm animals {an}')
  await screen(pg,f'{w} farm animal picker')
  if w==390: await pg.screenshot(path=f'{OUT}/onboarding_pick_390.png')
  await T(pg,'.orcard[data-a="lamb"]'); await T(pg,'#ornext',300); await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name'); await T(pg,'#orkeep',1200)
  check(await wait(pg,"!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)",10000),f'{w}: lamb adopted')
  await pg.evaluate("(()=>{const s=__echo.state;s.weatherOn=false;if(!s.badges.includes('place'))s.badges.push('place')})()")
  await pg.wait_for_timeout(1000)
  for _ in range(30):
    if await pg.locator('#overlay .choices .btn').count(): await pg.locator('#overlay .choices .btn').first.dispatch_event('click'); await pg.wait_for_timeout(200)
    elif not await pg.evaluate("!!(window.Dialogue&&Dialogue.waiting&&Dialogue.waiting()&&(Dialogue.advance(),1))"): break
    await pg.wait_for_timeout(150)
  await clean(pg)

async def home_tod(pg,tod):
  await pg.evaluate(f"__echo.state.devTod='{tod}';__echo.home()"); await pg.wait_for_timeout(1200); await clean(pg); await pg.wait_for_timeout(300)

async def run_one(br,w,h):
  errs=[];miss=[];big=w==390;tag=str(w)
  ctx,pg=await fresh(br,w,h,errs,miss)
  await adopt(pg,w,big)
  k=await pg.evaluate("[__echo.state.kind,__echo.state.g.look,FAMILIES.of(__echo.state.kind).id,FAMILIES.of(__echo.state.kind).label]")
  check(k[2]=='cloverkin' and k[3]=='Cloverkin',f'{tag}: Echo is a Cloverkin ({k})')

  # ---------- Home: day ----------
  await home_tod(pg,'day')
  a=await pg.evaluate(HOME)
  check(a['den']=='sunny_clover_barn' and a['farm'] and a['scenery']=='day',f'{tag}: farm den by day (barn, windmill, hay bales) ({a["den"]}, set {a["set"]}, farm art {a["farm"]})')
  check('haynest' in a['home'],f'{tag}: hay-nest home prop ({a["home"]})')
  check(a['season'] and a['cvPE']=='none' and a['bars']==0,f'{tag}: Graphics Pass 3 season layer mounted, no edge bars ({a["season"]}, bars {a["bars"]})')
  await screen(pg,f'{tag} home day')
  if w in (390,430): await pg.screenshot(path=f'{OUT}/home_day_{w}.png')
  # farm hotspots answer with Cloverkin notes
  hs=await pg.evaluate("(()=>{const H=window.ENV_HOTSPOTS,sc=__echo.scene.cur||'clearing';const L=H.forScene(sc,'cloverkin');const h=L.find(x=>x.notes&&x.notes.length);if(!h)return {n:L.length};const sp=H.closestSample('cloverkin',h.notes[0]);return {n:L.length,id:h.id,sample:sp.sample,rate:sp.rate}})()")
  check(hs.get('n',0)>=3 and str(hs.get('sample','')).startswith('notes/cloverkin_') and hs.get('rate')==1,f'{tag}: farm hotspots play the Cloverkin voice ({hs})')

  # ---------- Home: true night + tappable musical stars + fireflies ----------
  await home_tod(pg,'night')
  a=await pg.evaluate(HOME)
  # the meadow (and so the farm, which shares its L0 sky) shows 9 twinkling musical star sprites, each sitting on a painted star;
  # every painted star of DEN.nightStars answers a tap
  ns=await pg.evaluate("""(()=>{const S=[...document.querySelectorAll('.den-night-star')],L=DEN.nightStars;
    const off=S.filter(e=>{const p=L[+e.dataset.starIdx];return !p||+e.dataset.sx!==p[0]-8||+e.dataset.sy!==p[1]-65}).length;
    const sc=document.getElementById('sc');let ans=0;L.forEach(p=>{const r=ENV_HOTSPOTS.skyTap(p[0]-8,p[1]-65,sc,'lamb',{force:true,sceneId:__echo.scene.cur});if(r&&r.kind==='star')ans++});
    return {n:S.length,off,ans,total:L.length}})()""")
  check(a['scenery']=='night' and a['farm'] and ns['n']==9 and ns['off']==0 and ns['ans']==ns['total'],f'{tag}: true farm night with painted stars ({ns["n"]} twinkling star sprites on painted stars, {ns["off"]} off; {ns["ans"]}/{ns["total"]} painted stars answer taps)')
  st=await pg.evaluate("(()=>{const sc=document.getElementById('sc'),p=DEN.nightStars[5];const r=ENV_HOTSPOTS.skyTap(p[0]-8,p[1]-65,sc,'lamb',{force:true,sceneId:__echo.scene.cur});return r&&{kind:r.kind,fam:r.fam,notes:r.notes}})()")
  check(st and st['kind']=='star' and st['fam']=='cloverkin' and st['notes'],f'{tag}: a star tap sings a Cloverkin note ({st})')
  await pg.wait_for_timeout(1200)
  check(a['bars']==0,f'{tag}: night edges bleed (no dark bars)')
  await screen(pg,f'{tag} home night')
  if big: await pg.screenshot(path=f'{OUT}/home_night_390.png')

  # ---------- Nap on the hay-nest bed spot ----------
  await home_tod(pg,'day')
  await pg.evaluate("CONFIG.livingSpeed=99;if(window.Alive)Alive.cueMax=0;const s=__echo.state;s.napUntil=0;s.needs.rest=20;s.scene=__echo.scene.home().id;__echo.home()"); await pg.wait_for_timeout(900); await clean(pg)
  await pg.locator('#rest').dispatch_event('click'); await pg.wait_for_timeout(300)
  if await pg.locator('#restnap').count(): await pg.locator('#restnap').dispatch_event('click')
  bed=await pg.evaluate("(()=>{const w=__echo.scene.home().wp.find(x=>x.id===FAMILIES.of(__echo.state.kind).profile.bed);return w?[w.xy[0],Math.max(52,w.xy[1]-57)]:null})()")
  okbed=await wait(pg,"(p=>{const q=__echo.living.pos;return q&&q[0]===p[0]&&q[1]===p[1]})(%s)"%(bed if bed else 'null'),9000) if bed else False
  nap=await pg.evaluate("(()=>{const c=document.getElementById('cr').getBoundingClientRect(),h=document.getElementById('home');const r=h&&h.getBoundingClientRect();return {asleep:__echo.state.napUntil>Date.now(),pos:__echo.living.pos,cx:Math.round(c.left+c.width/2),home:r?[Math.round(r.left),Math.round(r.right)]:null}})()")
  check(bool(bed) and okbed and nap['asleep'],f'{tag}: nap ends on the hay_nest bed spot {bed} ({nap})')
  check(nap['home'] and nap['home'][0]-8<=nap['cx']<=nap['home'][1]+8,f'{tag}: the sleeper lies on the hay nest, not beside it ({nap})')
  if w==375: await pg.screenshot(path=f'{OUT}/den_nap_375.png')
  await screen(pg,f'{tag} nap')
  await pg.evaluate("__echo.state.napUntil=0;if(__echo.wakeUp)__echo.wakeUp();__echo.home()"); await pg.wait_for_timeout(900); await clean(pg)

  # ---------- Feed / Hug / Rest ----------
  for nm,js in (('feed',"__echo.feed&&__echo.feed()"),('hug',"__echo.hug&&__echo.hug()")):
    e0=len(errs); await pg.evaluate(js); await pg.wait_for_timeout(1500); await clean(pg)
    check(len(errs)==e0,f'{tag}: {nm} runs clean'); await screen(pg,f'{tag} {nm}')
  await pg.evaluate("__echo.state.napUntil=0;__echo.home()"); await pg.wait_for_timeout(600); await clean(pg)

  # ---------- Games ----------
  titles=await pg.evaluate("FAMILIES.cloverkin.games.titles")
  for g,js in (('pairs',"__echo.memoryGame()"),('dig',"__echo.linesGame()"),('catch',"__echo.catchGame()"),('stack',"__echo.stackGame()")):
    e0=len(errs); await pg.evaluate(js); await pg.wait_for_timeout(2500)
    up=await pg.evaluate("!!document.querySelector('#gs')"); t=await pg.evaluate("(document.querySelector('.top b')||{}).textContent||''")
    check(up and len(errs)==e0,f'{tag}: {titles.get(g,g)} opens clean ({t[:30]!r})')
    await screen(pg,f'{tag} {g}')
    await quit(pg)

  # ---------- Farm Meadow Dash ----------
  e0=len(errs); await pg.evaluate("__echo.runGame()"); await wait(pg,"window.__run",8000); await pg.wait_for_timeout(600)
  r=await pg.evaluate("(()=>{const g=__run;return {mode:g.mode,clover:g.clover,maxHits:g.maxHits,hint:(document.getElementById('rhint')||{}).textContent,hud:document.querySelector('.top').innerText,title:document.querySelector('.top b')&&document.querySelector('#gs').innerText.slice(0,40)}})()")
  check(r['mode']=='cloverkin' and r['clover'],f'{tag}: Meadow Dash runs the Farm mode ({r["mode"]})')
  check(r['maxHits']==3 and not any(x in r['hud'] for x in ('Big','Little','Easy')),f'{tag}: 3 hits for big kids, no level labels in the HUD ({r["hud"]!r})')
  check('double hop' in (r['hint'] or ''),f'{tag}: one-thumb hint ({r["hint"]!r})')
  # play: tap to hop, tap again in the air, let the hay bales boing
  seen=set()   # obstacles passed are culled from g.obs, so collect the farm obstacle types seen along the way
  SEEN="[...new Set(__run.obs.map(o=>o.type))]"
  for i in range(26):
    seen.update(await pg.evaluate(SEEN))
    await pg.evaluate("RunnerEngine.press(__run)"); await pg.wait_for_timeout(90); await pg.evaluate("RunnerEngine.release(__run)")
    if i%2==0: await pg.wait_for_timeout(110); await pg.evaluate("if(__run.air&&__run.hops===1){RunnerEngine.press(__run);RunnerEngine.release(__run)}")
    await pg.wait_for_timeout(260)
    if i==14 and big: await pg.screenshot(path=f'{OUT}/meadow_dash_390.png')
  seen.update(await pg.evaluate(SEEN))
  s=await pg.evaluate("(()=>{const g=__run;return {d:Math.round(g.dist/16),boings:g.boings,notes:g.notesCollected,phase:g.phase,hits:g.hitsLeft,haybales:g.obs.filter(o=>o.type==='haybale').length,fences:g.obs.filter(o=>o.type==='fence').length}})()")
  s['seen']=sorted(seen)
  check(s['d']>20 and ('haybale' in seen or 'fence' in seen),f'{tag}: farm course has hay bales and fences ({s})')
  # run straight into the next hay bale (no tap): it bounces Echo up, no bump
  # keep watching until a bale actually boings: hop a fence / puddle only when it is the next obstacle and close, and never while a
  # hay bale is within 110 px (a hop there would carry Echo over the bale); give up after ~15 s or when the run ends
  b0=await pg.evaluate("[__run.boings,__run.hitsLeft]")
  for _ in range(150):
    st2=await pg.evaluate("(()=>{const g=__run,R=RunnerEngine.RX;const up=g.obs.filter(o=>!o.passed&&!o.pushed&&!o.boinged&&o.x-g.dist-R>-10).sort((a,b)=>a.x-b.x);const n=up[0],hb=up.find(o=>o.type==='haybale');return {boings:g.boings,phase:g.phase,n:n?{t:n.type,d:n.x-g.dist-R}:null,bale:hb?hb.x-g.dist-R:null}})()")
    if st2['boings']>b0[0] or st2['phase']!='run': break
    n=st2['n']
    if n and n['t']!='haybale' and n['d']<60 and (st2['bale'] is None or st2['bale']>110): await pg.evaluate("RunnerEngine.press(__run);RunnerEngine.release(__run)")
    await pg.wait_for_timeout(100)
  b1=await pg.evaluate("[__run.boings,__run.hitsLeft,__run.combo]")
  check(b1[0]>b0[0],f'{tag}: running into a hay bale boings Echo up ({b0} -> {b1})')
  check(len(errs)==e0,f'{tag}: Meadow Dash runs with no console errors')
  await screen(pg,f'{tag} meadow dash')
  await pg.evaluate("__runFinish()"); check(await wait(pg,"document.querySelector('.g2card')",8000),f'{tag}: Meadow Dash end card'); await pg.wait_for_timeout(1200)
  o=await pg.evaluate("(()=>{const c=document.querySelector('.g2card');return {t:c.innerText,bj:c.querySelectorAll('.g2bj').length,mm:!!document.getElementById('g2mymusic')||/My music/.test(c.innerText)}})()")
  check(o['bj']==0,f'{tag}: Meadow Dash card has no Band Jam pills')
  await screen(pg,f'{tag} dash card')
  await quit(pg)
  await pg.evaluate("__echo.runGame()"); await wait(pg,"window.__run",8000); await pg.wait_for_timeout(400)
  await pg.evaluate("__echo.endCard({game:'run',runSong:{steps:[0,2,4,2,4,5,4,2],bpm:108},score:120,best:120,unit:'m'})"); await pg.wait_for_timeout(1200)
  o=await pg.evaluate("(()=>{const c=document.querySelector('.g2card');return c?{t:c.innerText,bj:c.querySelectorAll('.g2bj').length,save:!!document.getElementById('g2rssave')}:{t:'',bj:-1,save:false}})()")
  check('Hear your run' in o['t'] and o['save'] and o['bj']==0,f'{tag}: run song card: replay + ✨ Save tune, no Band Jam pills')
  await screen(pg,f'{tag} run song card')
  await quit(pg)

  # ---------- Echo It Back (Sing it!), Jam Pad, Song Jar ----------
  e0=len(errs); await pg.evaluate("__echo.eib()")
  up=await wait(pg,"window.EchoBack&&EchoBack.cur&&EchoBack.cur.phase==='child'",25000)
  eb=await pg.evaluate("(()=>{const c=EchoBack.cur;return {fam:c&&c.api&&c.api.fam,sing:/Sing it/.test(document.body.innerText),pads:document.querySelectorAll('.eb-pad,.ebpad,[data-step]').length}})()")
  check(up and eb['fam']=='cloverkin' and len(errs)==e0,f'{tag}: Echo It Back plays the Farm voice ({eb})')
  check(eb['sing'],f'{tag}: Sing it! 🎤 offered in Echo It Back')
  if w==375: await pg.screenshot(path=f'{OUT}/echoback_375.png')
  await screen(pg,f'{tag} echo it back')
  await quit(pg)
  e0=len(errs); await pg.evaluate("__echo.openJamPad()"); await pg.wait_for_timeout(1500)
  jp=await pg.evaluate("(()=>({pads:document.querySelectorAll('.jp-mpad,.jp-pad').length,save:!!document.getElementById('jp-save')}))()")
  if jp['pads']: await pg.locator('.jp-mpad,.jp-pad').first.tap(); await pg.wait_for_timeout(300)
  check(jp['pads']>0 and jp['save'] and len(errs)==e0,f'{tag}: Jam Pad opens with pads + Save to Song Jar ({jp})')
  if big: await pg.screenshot(path=f'{OUT}/jampad_390.png')
  await screen(pg,f'{tag} jam pad')
  await quit(pg)
  e0=len(errs); await pg.evaluate("__echo.openSongJar()"); await pg.wait_for_timeout(1200)
  check(await pg.evaluate("!!document.querySelector('.sjcard')") and len(errs)==e0,f'{tag}: Song Jar opens clean')
  await screen(pg,f'{tag} song jar')
  await quit(pg)

  # ---------- farewell postcards (farm fronts, carry-over copy) ----------
  pc=await pg.evaluate("(()=>{const L=Postcards.build({kind:'lamb',child:'Mia',name:'Clover',memories:['We played Meadow Dash'],gift:'song clover'});return {n:L.length,scenes:L.map(c=>c.scene),bad:L.filter(c=>/undefined|\{|bond|secret song/i.test(c.text)).length}})()")
  check(pc['n']==6 and 'barn' in pc['scenes'] and pc['bad']==0,f'{tag}: 6 farm postcards, clean copy ({pc["scenes"]})')
  check(await pg.evaluate("Promise.all(['barn','barnnight','pasture','farmdusk','orchardnight'].map(s=>fetch('px/pc_'+s+'.png').then(r=>r.ok))).then(a=>a.every(Boolean))"),f'{tag}: farm postcard fronts load')

  check(not errs,f'{tag}: zero console errors ({errs[:3]})')
  m2=[m for m in miss if '/favicon' not in m]
  check(not m2,f'{tag}: no missing files ({m2[:4]})')
  await ctx.close()

async def main():
  httpd=RS(('127.0.0.1',PORT),H); threading.Thread(target=httpd.serve_forever,daemon=True).start()
  async with async_playwright() as p:
    br=await p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--headless=new','--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for (w,h) in SIZES:
      print(f'== {w}x{h}'); await run_one(br,w,h)
    await br.close()
  httpd.shutdown()
  print(f'\nCloverkin phone test: {ok} ok, {len(bad)} failed')
  for b in bad: print('  FAIL',b)
  sys.exit(1 if bad else 0)
asyncio.run(main())
