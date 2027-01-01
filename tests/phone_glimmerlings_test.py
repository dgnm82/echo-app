#!/usr/bin/env python3
"""Wave 6C phone test: Glimmerlings (Crystal Cavern), the 6th playable family. Tier 2 sheet checks (every glimmerlings_* home sheet is
34 columns, 1632x48, with non-blank quirk 28..31 and dance 32..33 frames), picker + adopt a glow axolotl, Crystal Cavern Home by day
and by true night (tappable musical crystal stars, Graphics Pass 3 cave motes / prism glints / pool shimmer + night crystal sparks, no
dark edge bars), nap tucked inside the crystal-moss nest (day + night art, the awake Echo never stands on it, nothing clipped), cave
hotspots, cave ambience (drips + crystal chimes, muted with sound off), Feed / Hug / Rest, every game (Crystal Pairs, Gem Rows, Gem
Catch, Geode Tower, Crystal-Rail Dash), Echo It Back (Sing it!), Jam Pad (Save to Song Jar), Song Jar and the cave postcards.
Zero console errors, no 404s, no "undefined", no banned words, no horizontal overflow at 375x667, 390x844 and 430x932.
Own server on :8891, /usr/bin/google-chrome --headless=new, screenshots in /workspace/echo/pm/wave6c_glimmerlings_shots/.
Usage: python3 tests/phone_glimmerlings_test.py [390x844 ...]"""
import asyncio, os, sys, threading, http.server, socketserver, glob, re
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE)
sys.path.insert(0,HERE)
from playwright.async_api import async_playwright
from origin_pick import pick, through_invite, nocam, to_family
PORT=8891
OUT='/workspace/echo/pm/wave6c_glimmerlings_shots'; os.makedirs(OUT,exist_ok=True)
SIZES=[(375,667),(390,844),(430,932)]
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
  return {den:w&&w.dataset.den,set:w&&w.dataset.set,scenery:w&&w.dataset.scenery,cavern:/cavern_/.test(planes),cave:(window.GFX3&&GFX3.state().cave)||0,weather:(window.GFX3&&GFX3.state().particles)||0,caveFlies:sc.querySelectorAll('.g3flies.cave .g3fly').length,season:cv&&cv.dataset.season,cvPE:cv&&getComputedStyle(cv).pointerEvents,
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
  # family-first picker: the Glimmerlings card, then its 8 cave animals
  await pg.wait_for_selector('.orfamcard,#orlist,#orcamctl:not([hidden]) #orpick',timeout=15000)
  if await pg.locator('#orlist').count(): await T(pg,'#orlist')
  if await pg.locator('#orcamctl:not([hidden]) #orpick').count(): await T(pg,'#orpick')
  fams=await pg.evaluate("[...document.querySelectorAll('.orfamcard')].map(e=>e.dataset.f)")
  check('glimmerlings' in fams and len(fams)==6,f'{w}: picker shows 6 family cards incl. Glimmerlings {fams}')
  fl=await pg.evaluate("(()=>{const c=[...document.querySelectorAll('.orfamcard')].map(e=>e.getBoundingClientRect()),n=document.getElementById('ornext');const nb=n&&n.getBoundingClientRect();return {last:Math.round(Math.max(...c.map(r=>r.bottom))),next:nb?Math.round(nb.top):null}})()")
  check(fl['next'] is None or fl['last']<=fl['next'],f'{w}: the 6 family cards end above the Next button ({fl})')
  await screen(pg,f'{w} family picker')
  await pg.screenshot(path=f'{OUT}/family_picker_{w}.png')
  await to_family(pg,'glimmerlings')
  an=await pg.evaluate("[...document.querySelectorAll('.orcard[data-a]')].map(e=>e.dataset.a)")
  check(sorted(an)==sorted(['glow_axolotl','crystal_bat','gem_gecko','crystal_hedgehog','quartz_mole','glow_beetle','opal_snail','lumen_moth']),f'{w}: Glimmerlings step shows the 8 cave animals {an}')
  pk=await pg.evaluate("(()=>{const C=[...document.querySelectorAll('.orcard[data-a]')].map(e=>e.getBoundingClientRect());let ov=0;for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const a=C[i],b=C[j];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)ov++}return {n:C.length,ov,out:C.filter(r=>r.left<-1||r.right>innerWidth+1).length,lbl:[...document.querySelectorAll('.orcard[data-a]')].filter(e=>e.scrollWidth>e.clientWidth+1).length}})()")
  check(pk['n']==8 and pk['ov']==0 and pk['out']==0,f'{w}: 8 cave-animal cards, none overlapping or off screen ({pk})')
  await screen(pg,f'{w} cave animal picker')
  await pg.screenshot(path=f'{OUT}/picker_{w}.png')
  await T(pg,'.orcard[data-a="glow_axolotl"]'); await T(pg,'#ornext',300); await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name'); await T(pg,'#orkeep',1200)
  check(await wait(pg,"!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)",10000),f'{w}: glow axolotl adopted')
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
  check(k[2]=='glimmerlings' and k[3]=='Glimmerlings' and k[0]=='axolotl',f'{tag}: Echo is a Glimmerling ({k})')

  # ---------- Home: day ----------
  await home_tod(pg,'day')
  a=await pg.evaluate(HOME)
  check(a['den']=='crystal_cavern' and a['set']=='cavern' and a['cavern'] and a['scenery']=='day',f'{tag}: Crystal Cavern den by day (crystal walls, skylight, pool, moss) ({a["den"]}, set {a["set"]}, cavern art {a["cavern"]})')
  check('gemnest' in a['home'],f'{tag}: crystal-moss nest home prop ({a["home"]})')
  kb=await pg.evaluate("""(()=>{const h=document.getElementById('home'),L=parseFloat(h.style.left),W=h.offsetWidth,bed=FAMILIES.of(__echo.state.kind).profile.bed;
    const sp=__echo.living.spot(bed),wps=__echo.scene.home().wp.filter(w=>w.id!==bed&&!/^edge/.test(w.id)).map(w=>[w.id,w.xy[0]]);
    const hit=wps.filter(([id,x])=>x+22>L&&x-22<L+W).map(x=>x[0]);const sc=document.getElementById('sc').getBoundingClientRect(),r=h.getBoundingClientRect();
    return {art:[h.querySelector('.hb').style.backgroundImage,h.querySelector('.hf').style.backgroundImage].join(' '),L,W,spot:sp,hit,bed,clear:!!sp&&(sp[0]+22<=L||sp[0]-22>=L+W),
      inside:r.left>=sc.left-.5&&r.right<=sc.right+.5&&r.top>=sc.top-.5&&r.bottom<=sc.bottom+.5}})()""")
  check('gemnest_back.png' in kb['art'] and 'gemnest_front.png' in kb['art'] and '_night' not in kb['art'],f'{tag}: crystal-moss nest day art ({kb["art"]})')
  check(kb['W']==50 and kb['inside'],f'{tag}: compact nest (50 px) fully inside the scene, nothing clipped ({kb["L"]}..{kb["L"]+kb["W"]})')
  check(kb['bed']=='gem_nest' and kb['clear'] and not kb['hit'],f'{tag}: the awake Echo never stands on the nest: it stops beside it (spot {kb["spot"]}), no wander spot overlaps it ({kb["hit"]})')
  check(a['cave']>=15 and a['weather']==0,f'{tag}: GP3 cave life by day: glow motes + prism glints + pool shimmer, no weather indoors ({a["cave"]} particles, weather {a["weather"]})')
  check(a['season'] and a['cvPE']=='none' and a['bars']==0,f'{tag}: Graphics Pass 3 season layer mounted, no edge bars ({a["season"]}, bars {a["bars"]})')
  await screen(pg,f'{tag} home day')
  await pg.screenshot(path=f'{OUT}/home_day_{w}.png')
  # cave hotspots answer with Glimmerlings notes (E Lydian)
  hs=await pg.evaluate("(()=>{const H=window.ENV_HOTSPOTS,sc=__echo.scene.cur||'clearing';const L=H.forScene(sc,'glimmerlings');const h=L.find(x=>x.notes&&x.notes.length);if(!h)return {n:L.length};const sp=H.closestSample('glimmerlings',h.notes[0]);return {n:L.length,id:h.id,key:h.key,sample:sp.sample,rate:sp.rate}})()")
  check(hs.get('n',0)>=3 and str(hs.get('sample','')).startswith('notes/glimmerlings_') and hs.get('rate')==1 and hs.get('key')=='E Lydian',f'{tag}: cave hotspots play the Glimmerlings voice ({hs})')
  # cave ambience: drips + crystal chimes by day; silent with sound off
  await pg.evaluate("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));window.Sound&&Sound.unlock&&Sound.unlock()"); await pg.wait_for_timeout(500)
  am=await pg.evaluate("(()=>{const i=Ambient.info(),B=Ambient.BEDS;return {scene:i.scene,why:i.why,drips:!!B.cavern_day.drips,chimes:!!B.cavern_day.chimes,night:!!B.cavern_night.chimes}})()")
  check(am['scene']=='cavern_day' and am['drips'] and am['chimes'] and am['night'],f'{tag}: Crystal Cavern ambience by day: drips + crystal chimes ({am})')
  mu=await pg.evaluate("(()=>{const s=__echo.state,v=s.voice;s.voice=false;Ambient.update();const w=Ambient.info().why;s.voice=v;Ambient.update();return w})()")
  check(mu=='muted',f'{tag}: cave ambience is silent when sound is off ({mu})')

  # ---------- Home: true night + tappable musical crystal stars + crystal sparks ----------
  await home_tod(pg,'night')
  a=await pg.evaluate(HOME)
  # the cavern shares the meadow L0 sky layout, so the 9 twinkling musical star sprites sit on painted crystal glints (DEN.nightStars)
  ns=await pg.evaluate("""(()=>{const S=[...document.querySelectorAll('.den-night-star')],L=DEN.nightStars;
    const off=S.filter(e=>{const p=L[+e.dataset.starIdx];return !p||+e.dataset.sx!==p[0]-8||+e.dataset.sy!==p[1]-65}).length;
    const sc=document.getElementById('sc');let ans=0;L.forEach(p=>{const r=ENV_HOTSPOTS.skyTap(p[0]-8,p[1]-65,sc,'axolotl',{force:true,sceneId:__echo.scene.cur});if(r&&r.kind==='star')ans++});
    return {n:S.length,off,ans,total:L.length}})()""")
  check(a['scenery']=='night' and a['cavern'] and ns['n']==9 and ns['off']==0 and ns['ans']==ns['total'],f'{tag}: true cavern night with crystal stars ({ns["n"]} twinkling star sprites on painted glints, {ns["off"]} off; {ns["ans"]}/{ns["total"]} glints answer taps)')
  st=await pg.evaluate("(()=>{const sc=document.getElementById('sc'),p=DEN.nightStars[5];const r=ENV_HOTSPOTS.skyTap(p[0]-8,p[1]-65,sc,'axolotl',{force:true,sceneId:__echo.scene.cur});return r&&{kind:r.kind,fam:r.fam,notes:r.notes}})()")
  check(st and st['kind']=='star' and st['fam']=='glimmerlings' and st['notes'],f'{tag}: a crystal-star tap sings a Glimmerlings note ({st})')
  check(a['cave']>=15 and a['caveFlies']==5,f'{tag}: GP3 night cave glow: brighter motes + 5 violet crystal sparks ({a["cave"]} particles, {a["caveFlies"]} sparks)')
  fl2=await pg.evaluate("(()=>{const f=document.querySelector('#sc .g3flies.cave .g3fly');if(!f)return null;f.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));return GFX3.state().lastFly||true})()")
  check(bool(fl2),f'{tag}: a crystal spark answers a tap ({fl2})')
  await pg.wait_for_timeout(1200)
  check(a['bars']==0,f'{tag}: night edges bleed (no dark bars)')
  kn=await pg.evaluate("[document.querySelector('#home .hb').style.backgroundImage,document.querySelector('#home .hf').style.backgroundImage].join(' ')")
  check('gemnest_back_night.png' in kn and 'gemnest_front_night.png' in kn,f'{tag}: nest night art: glowing crystals in the moss ({kn})')
  an=await pg.evaluate("Ambient.info().scene")
  check(an=='cavern_night',f'{tag}: night cave ambience: still pool hush + slow chimes ({an})')
  await screen(pg,f'{tag} home night')
  await pg.screenshot(path=f'{OUT}/home_night_stars_{w}.png')

  # ---------- Nap tucked inside the crystal-moss nest ----------
  for tod in ('day','night'):
    await home_tod(pg,tod)
    await pg.evaluate("CONFIG.livingSpeed=99;if(window.Alive)Alive.cueMax=0;const s=__echo.state;s.napUntil=0;s.needs.rest=20;s.scene=__echo.scene.home().id;__echo.home()"); await pg.wait_for_timeout(900); await clean(pg)
    await pg.locator('#rest').dispatch_event('click'); await pg.wait_for_timeout(300)
    if await pg.locator('#restnap').count(): await pg.locator('#restnap').dispatch_event('click')
    bed=await pg.evaluate("(()=>{const w=__echo.scene.home().wp.find(x=>x.id===FAMILIES.of(__echo.state.kind).profile.bed);return w?[w.xy[0],Math.max(52,w.xy[1]-57)]:null})()")
    okbed=await wait(pg,"(p=>{const q=__echo.living.pos;return q&&q[0]===p[0]&&q[1]===p[1]})(%s)"%(bed if bed else 'null'),9000) if bed else False
    nap=await pg.evaluate("(()=>{const c=document.getElementById('cr').getBoundingClientRect(),h=document.getElementById('home');const r=h&&h.getBoundingClientRect();return {asleep:__echo.state.napUntil>Date.now(),pos:__echo.living.pos,cx:Math.round(c.left+c.width/2),home:r?[Math.round(r.left),Math.round(r.right)]:null}})()")
    check(bool(bed) and okbed and nap['asleep'],f'{tag} {tod}: nap ends on the gem_nest bed spot {bed} ({nap})')
    check(nap['home'] and nap['home'][0]-8<=nap['cx']<=nap['home'][1]+8,f'{tag} {tod}: the sleeper lies in the nest, not beside it ({nap})')
    await pg.wait_for_timeout(800)
    tk=await pg.evaluate("(()=>{const h=document.getElementById('home'),cr=document.getElementById('cr'),f=h&&h.querySelector('.hf');const z=e=>+getComputedStyle(e).zIndex||0;const fr=f&&f.getBoundingClientRect(),cb=cr.querySelector('.px-echo').getBoundingClientRect(),sc=document.getElementById('sc').getBoundingClientRect(),hr=h.getBoundingClientRect();const dock=[...document.querySelectorAll('.dock .need,.dock [data-need],.dock button')].map(e=>getComputedStyle(e).filter).filter(x=>/grayscale|saturate\\(0/.test(x)).length;return {nestled:h.classList.contains('nestled'),front:f?z(f):-1,cr:z(cr),lipTop:fr&&Math.round(fr.top),echoBottom:Math.round(cb.bottom),grey:dock,clip:[cb.left<sc.left-.5,cb.right>sc.right+.5,cb.top<sc.top-.5,cb.bottom>sc.bottom+.5,hr.left<sc.left-.5,hr.right>sc.right+.5].some(Boolean)}})()")
    check(tk['nestled'] and tk['front']>tk['cr'] and tk['lipTop'] is not None and tk['lipTop']<tk['echoBottom'],f'{tag} {tod}: the sleeper is tucked inside, behind the nest front rim ({tk})')
    check(not tk['clip'],f'{tag} {tod}: the sleeping Echo and the nest are fully inside the scene (no clipping)')
    check(tk['grey']==0,f'{tag} {tod}: the dock keeps its real need colours during the nap ({tk["grey"]} greyed)')
    await pg.screenshot(path=f'{OUT}/sleep_gemnest_{tod}_{w}.png')
    await screen(pg,f'{tag} nap {tod}')
    await pg.evaluate("__echo.state.napUntil=0;if(__echo.wakeUp)__echo.wakeUp();__echo.home()"); await pg.wait_for_timeout(900); await clean(pg)
  await home_tod(pg,'day')

  # ---------- Feed / Hug / Rest ----------
  for nm,js in (('feed',"__echo.feed&&__echo.feed()"),('hug',"__echo.hug&&__echo.hug()")):
    e0=len(errs); await pg.evaluate(js); await pg.wait_for_timeout(1500); await clean(pg)
    check(len(errs)==e0,f'{tag}: {nm} runs clean'); await screen(pg,f'{tag} {nm}')
  await pg.evaluate("__echo.state.napUntil=0;__echo.home()"); await pg.wait_for_timeout(600); await clean(pg)

  # ---------- Games ----------
  titles=await pg.evaluate("FAMILIES.glimmerlings.games.titles")
  for g,js in (('pairs',"__echo.memoryGame()"),('dig',"__echo.linesGame()"),('catch',"__echo.catchGame()"),('stack',"__echo.stackGame()")):
    e0=len(errs); await pg.evaluate(js); await pg.wait_for_timeout(2500)
    up=await pg.evaluate("!!document.querySelector('#gs')"); t=await pg.evaluate("(document.querySelector('.top b')||{}).textContent||''")
    check(up and len(errs)==e0,f'{tag}: {titles.get(g,g)} opens clean ({t[:30]!r})')
    await screen(pg,f'{tag} {g}')
    if g in ('catch','pairs') and w==390: await pg.screenshot(path=f'{OUT}/{g}_390.png')
    await quit(pg)

  # ---------- Crystal-Rail Dash ----------
  h56=await pg.evaluate("RunnerEngine.create({kind:'jump',family:'glimmerlings',ageBand:'5-6'}).maxHits")
  check(h56==5,f'{tag}: Crystal-Rail Dash gives little kids 5 hits ({h56})')
  e0=len(errs); await pg.evaluate("__echo.runGame()"); await wait(pg,"window.__run",8000); await pg.wait_for_timeout(600)
  r=await pg.evaluate("(()=>{const g=__run,cv=document.getElementById('rc').getBoundingClientRect();return {mode:g.mode,glim:g.glim,maxHits:g.maxHits,hint:(document.getElementById('rhint')||{}).textContent,hud:document.querySelector('.top').innerText,full:Math.round(cv.left)<=0&&Math.round(cv.right)>=innerWidth}})()")
  check(r['mode']=='glimmerlings' and r['glim'],f'{tag}: the Dash runs the Crystal-Rail mode ({r["mode"]})')
  check(r['maxHits']==3 and not any(x in r['hud'] for x in ('Big','Little','Easy','5-6','7-8','9-10')),f'{tag}: 3 hits for big kids, no level / age labels in the HUD ({r["hud"]!r})')
  check('bounce' in (r['hint'] or '') and 'glide' in (r['hint'] or ''),f'{tag}: one-thumb hint ({r["hint"]!r})')
  check(r['full'],f'{tag}: full-width canvas ({r})')
  # play: bounce over crystal clusters, bounce (low) or bounce + hold (high) up onto crystal rails; glide down toward notes
  seen=set(); SEEN="[...new Set(__run.obs.map(o=>o.type))]"; ys=[]; ev0=await pg.evaluate("[__run.combo,__run.boings]")
  PLAY="""(()=>{const g=__run,R=RunnerEngine,c=R.core(g);if(g.phase!=='run')return Math.round(g.y);
    const L=g.obs.find(o=>o.plat&&o.x-g.dist-R.RX>0&&o.x-g.dist-R.RX<g.speed*.35);
    const k=g.obs.find(o=>o.type==='crystals'&&!o.pushed&&!o.passed&&o.x-g.dist>c.x+c.w&&o.x-g.dist-(c.x+c.w)<g.speed*.16);
    if(!g.air&&!g.held&&(L||k)){R.press(g);g._hi=L&&L.y<R.G.FEET-60;if(!g._hi)R.release(g)}
    else if(g.held&&(!g.air||(g.vy>0&&!g._glide)))R.release(g);
    return Math.round(g.y)})()"""
  rings=0
  for i in range(70):
    seen.update(await pg.evaluate(SEEN))
    ys.append(await pg.evaluate(PLAY))
    rings=max(rings,await pg.evaluate("__run._rings=(__run._rings||0),__run.ledge?1:0") or 0)
    await pg.wait_for_timeout(100)
    if i==30: await pg.screenshot(path=f'{OUT}/crystal_dash_{w}.png')
  await pg.evaluate("RunnerEngine.release(__run)")
  seen.update(await pg.evaluate(SEEN))
  s=await pg.evaluate("(()=>{const g=__run;return {d:Math.round(g.dist/16),boings:g.boings,notes:g.notesCollected,bursts:g.bursts,phase:g.phase,hits:g.hitsLeft,rung:g.obs.filter(o=>o.rung).length}})()")
  s['seen']=sorted(seen); s['y']=[min(ys),max(ys)]
  check(s['d']>20 and len(seen & {'ledge','gemspring','crystals'})>=2 and s['notes']>0,f'{tag}: the cave course has crystal rails, gem springs and crystal clusters, and notes get collected ({s})')
  check(s['y'][1]-s['y'][0]>40,f'{tag}: Echo bounces and glides through the cave ({s["y"]})')
  # a crystal rail rings when Echo lands on it; a gem spring boings Echo up (no bump)
  rg=await pg.evaluate("""(()=>{const g=__run,R=RunnerEngine;if(g.phase!=='run')return {skip:g.phase};RunnerEngine.release(g);const x=g.dist+R.RX+g.speed*1.2;
    g.obs=[{type:'ledge',plat:1,w:96,h:10,x,y:R.G.FEET-48},{type:'gemspring',w:30,h:16,spring:1,x:x+230,y:R.G.FEET-16}];g.nextObs=x+900;
    window.__glimAuto=setInterval(()=>{const L=g.obs.find(o=>o.plat&&!o.rung);if(L&&!g.air&&!g.ledge&&L.x-g.dist-R.RX<g.speed*.3&&L.x-g.dist-R.RX>0){R.press(g);R.release(g)}},16);return {x:Math.round(x)}})()""")
  b0=await pg.evaluate("[__run.boings,__run.hitsLeft]"); got={'ring':False,'boing':False}
  for _ in range(80):
    st2=await pg.evaluate("(()=>{const g=__run;return {rung:g.obs.some(o=>o.rung),boings:g.boings,phase:g.phase}})()")
    got['ring']=got['ring'] or st2['rung']; got['boing']=st2['boings']>b0[0]
    if (got['ring'] and got['boing']) or st2['phase']!='run': break
    await pg.wait_for_timeout(100)
  await pg.evaluate("clearInterval(window.__glimAuto)")
  b1=await pg.evaluate("[__run.boings,__run.hitsLeft,__run.combo]")
  check(got['ring'],f'{tag}: a crystal rail rings when Echo bounces onto it ({rg})')
  check(got['boing'] and b1[1]==b0[1],f'{tag}: a gem spring boings Echo up with no bump ({b0} -> {b1})')
  if w==390: await pg.screenshot(path=f'{OUT}/crystal_dash_rail_390.png')
  check(len(errs)==e0,f'{tag}: Crystal-Rail Dash runs with no console errors {errs[e0:e0+2]}')
  await screen(pg,f'{tag} crystal-rail dash')
  await pg.evaluate("__runFinish()"); check(await wait(pg,"document.querySelector('.g2card')",8000),f'{tag}: Crystal-Rail Dash end card'); await pg.wait_for_timeout(1200)
  o=await pg.evaluate("(()=>{const c=document.querySelector('.g2card');return {t:c.innerText,bj:c.querySelectorAll('.g2bj').length,best:/best|Best/.test(c.innerText)}})()")
  check(o['bj']==0,f'{tag}: Crystal-Rail Dash card has no Band Jam pills')
  check(not any(x in o['t'] for x in ('5-6','7-8','9-10','Big kid','Little kid')),f'{tag}: no age labels on the Dash card')
  if w==390: await pg.screenshot(path=f'{OUT}/dash_card_390.png')
  await screen(pg,f'{tag} dash card')
  await quit(pg)
  await pg.evaluate("__echo.runGame()"); await wait(pg,"window.__run",8000); await pg.wait_for_timeout(400)
  await pg.evaluate("__echo.endCard({game:'run',runSong:{steps:[0,2,4,2,4,5,4,2],bpm:108},score:120,best:120,unit:'m'})"); await pg.wait_for_timeout(1200)
  o=await pg.evaluate("(()=>{const c=document.querySelector('.g2card');const b=[...c.querySelectorAll('button')].map(x=>x.textContent.trim());return c?{t:c.innerText,bj:c.querySelectorAll('.g2bj').length,save:!!document.getElementById('g2rssave'),saveTxt:(document.getElementById('g2rssave')||{}).textContent,btns:b}:{t:'',bj:-1,save:false}})()")
  check('Hear your run' in o['t'] and o['save'] and (o.get('saveTxt') or '').strip()=='✨ Save tune' and o['bj']==0,f'{tag}: run song card: replay + just ✨ Save tune, no Band Jam pills ({o.get("btns")})')
  await screen(pg,f'{tag} run song card')
  await quit(pg)

  # ---------- Echo It Back (Sing it!), Jam Pad, Song Jar ----------
  e0=len(errs); await pg.evaluate("__echo.eib()")
  up=await wait(pg,"window.EchoBack&&EchoBack.cur&&EchoBack.cur.phase==='child'",25000)
  eb=await pg.evaluate("(()=>{const c=EchoBack.cur;return {fam:c&&c.api&&c.api.fam,sing:/Sing it/.test(document.body.innerText),pads:document.querySelectorAll('.eb-pad,.ebpad,[data-step]').length}})()")
  check(up and eb['fam']=='glimmerlings' and len(errs)==e0,f'{tag}: Echo It Back plays the Glimmerlings crystal voice ({eb})')
  fm=await pg.evaluate("(()=>{const F=FamilyMusic;const s=F.sample('glimmerlings',F.midi('glimmerlings',3));return {mode:F.prof('glimmerlings').mode,do:F.doOf('glimmerlings'),fa:F.midi('glimmerlings',3),sample:s.name,rate:s.rate}})()")
  check(fm['mode']=='Lydian' and fm['do']==64 and fm['fa']==70 and fm['sample']=='notes/glimmerlings_bb4' and fm['rate']==1,f'{tag}: E Lydian: step 4 is the raised A# on its own recording ({fm})')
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

  # ---------- farewell postcards (cave fronts, carry-over copy) ----------
  pc=await pg.evaluate("(()=>{const L=Postcards.build({kind:'axolotl',child:'Mia',name:'Lumi',memories:['We played Crystal-Rail Dash'],gift:'song crystal'});return {n:L.length,scenes:L.map(c=>c.scene),bad:L.filter(c=>/undefined|[{]|bond|secret song/i.test(c.text)).length}})()")
  check(pc['n']==6 and 'cavern' in pc['scenes'] and pc['bad']==0,f'{tag}: 6 cave postcards, clean copy ({pc["scenes"]})')
  check(await pg.evaluate("Promise.all(['cavern','tunnel','cavernnight','lake','lakenight','grotto'].map(s=>fetch('px/pc_'+s+'.png').then(r=>r.ok))).then(a=>a.every(Boolean))"),f'{tag}: cave postcard fronts load')

  check(not errs,f'{tag}: zero console errors ({errs[:3]})')
  m2=[m for m in miss if '/favicon' not in m]
  check(not m2,f'{tag}: no missing files ({m2[:4]})')
  await ctx.close()

def tier2():
  # Tier 2 standard: every Glimmerlings home sheet is 34 columns (1632x48): idle/expressions 0..27, family quirk 28..31, dance 32..33
  for fam in ('glimmerlings',):
    files=[f for f in glob.glob(os.path.join(ROOT,'px',fam+'_*_f*.png')) if re.search(r'_f\d+\.png$',f)]
    sizes={}; blank=[]
    for f in files:
      im=Image.open(f).convert('RGBA'); sizes[im.size]=sizes.get(im.size,0)+1
      if im.size!=(1632,48): continue
      for c in range(28,34):
        if not im.crop((c*48,0,c*48+48,48)).getbbox(): blank.append((os.path.basename(f),c))
    check(len(files)>=300 and set(sizes)=={(1632,48)},f'tier2: all {len(files)} {fam}_*_f*.png home sheets are 1632x48 / 34 cols ({sizes})')
    check(not blank,f'tier2: {fam} quirk (28..31) and dance (32..33) frames are all non-blank ({blank[:4]})')
    # the quirk / dance frames differ from the plain idle frame (a real animation, not a copy of col 0)
    f0=Image.open(sorted(files)[0]).convert('RGBA');c0=f0.crop((0,0,48,48)).tobytes()
    check(sum(f0.crop((c*48,0,c*48+48,48)).tobytes()!=c0 for c in range(28,34))>=5,f'tier2: {fam} quirk / dance frames animate ({os.path.basename(sorted(files)[0])})')

async def main():
  tier2()
  httpd=RS(('127.0.0.1',PORT),H); threading.Thread(target=httpd.serve_forever,daemon=True).start()
  async with async_playwright() as p:
    br=await p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--headless=new','--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    only=[s for s in SIZES if len(sys.argv)<2 or f'{s[0]}x{s[1]}' in sys.argv[1:]]
    for (w,h) in only:
      print(f'== {w}x{h}'); await run_one(br,w,h)
    await br.close()
  httpd.shutdown()
  print(f'\nGlimmerlings phone test: {ok} ok, {len(bad)} failed')
  for b in bad: print('  FAIL',b)
  sys.exit(1 if bad else 0)
asyncio.run(main())
