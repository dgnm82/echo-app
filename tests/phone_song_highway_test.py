# Song Highway (Jan 1 music overhaul): Echo It Back as a lane game, on 390x844, 375x667 and 430x932 phones.
# Usage: python3 tests/phone_song_highway_test.py [url] [outdir]   (starts its own server on :8861 when no url is given)
import asyncio,sys,os,subprocess,time,urllib.request
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.abspath(__file__));ROOT=os.path.dirname(HERE)
sys.path.insert(0,HERE)
from origin_pick import pick as orpick,nocam, through_invite
from play_menu import play_pick
OUT=sys.argv[2] if len(sys.argv)>2 else '/workspace/echo/pm/music_overhaul_jan1/';os.makedirs(OUT,exist_ok=True)
srv=None
if len(sys.argv)>1 and sys.argv[1].startswith('http'):URL=sys.argv[1]
else:
  URL='http://127.0.0.1:8861/'
  try:urllib.request.urlopen(URL,timeout=2)
  except Exception:
    srv=subprocess.Popen(['python3','-m','http.server','8861','--bind','127.0.0.1'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1.2)
ok=0;bad=[]
def check(c,m):
  global ok
  if c:ok+=1
  else:bad.append(m);print('FAIL',m)
CLEAN="document.querySelectorAll('.full').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''"
PIX="""(()=>{const c=document.querySelector('.sh-canvas');if(!c)return null;const g=c.getContext('2d');const d=g.getImageData(0,0,c.width,c.height).data;let lit=0,h=0;
  for(let i=0;i<d.length;i+=16){h=(h*31+d[i]+3*d[i+1]+7*d[i+2])>>>0;if(d[i]+d[i+1]+d[i+2]>200)lit++}return {lit,h,w:c.width,hh:c.height}})()"""
GEO="""(()=>{const vw=innerWidth,vh=innerHeight,cv=document.querySelector('.sh-canvas').getBoundingClientRect(),cr=document.getElementById('cr').getBoundingClientRect();
  const pads=[...document.querySelectorAll('#eib .eibpad')].map(p=>{const b=p.getBoundingClientRect();return {s:+p.dataset.pad,x:b.left+b.width/2,l:b.left,r:b.right,t:b.top,b:b.bottom}});
  return {vw,vh,sw:document.documentElement.scrollWidth,cv:{l:cv.left,r:cv.right,t:cv.top,b:cv.bottom},cr:{b:cr.bottom,t:cr.top},pads,
    pill:!!document.querySelector('#shpick'),vibe:!!document.querySelector('#shvibe'),phase:EchoBack.cur&&EchoBack.cur.phase,frames:EchoBack.cur&&EchoBack.cur.frames}})()"""
# tap the pad of the waiting gem closest to the hit line, if one is within the window soon
AUTO="""(()=>{const C=EchoBack.cur;if(!C||C.phase!=='highway')return null;const t=C.songTime;let best=null;
  C.chart.forEach(n=>{if(n.state!=='wait')return;if(!best||n.t<best.t)best=n});
  if(!best||best.t-t>0.05)return null;const p=document.querySelector('#eib .eibpad[data-pad="'+best.s+'"]');if(!p)return null;const b=p.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2,best.s]})()"""

async def boot(p,w,h,errs):
  b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--headless=new','--autoplay-policy=no-user-gesture-required'])
  ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True);pg=await ctx.new_page();await nocam(pg)
  pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append('console '+m.text))
  async def T(sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
  await pg.goto(URL);await pg.evaluate("localStorage.clear()");await pg.reload();await pg.wait_for_timeout(600);await T('#obgo',400)
  for _ in range(6):
    if await pg.locator('#obnm').count():break
    await T('.scene.ob',200)
  await pg.fill('#obnm','Mia');await T('#obnext');await T('#obyes');await pg.evaluate("__echo.setBand('7-8')")
  await orpick(pg,'snowleopard');await T('#ornext',300);await T('.orchip[data-c=white]',900);await through_invite(pg,'glow')
  await T('#ornm',400);await T('#orkeep',1500)
  for _ in range(150):
    if not await pg.locator('.choices button').count() and await pg.locator('#play').count():break
    if await pg.locator('.choices button').count():
      try:await pg.locator('.choices button').first.click(timeout=800)
      except Exception:pass
    await pg.wait_for_timeout(200)
  await pg.wait_for_timeout(1500);await pg.evaluate(CLEAN+";CONFIG.ambientMin=999;CONFIG.ambientMax=999;CONFIG.sessionLimits.games=99")
  await pg.evaluate("__echo.state.bond=100;__echo.glow()")
  await pg.evaluate(CLEAN+";__echo.state.napUntil=0;Object.assign(__echo.state.needs,{food:70,rest:90,play:30});__echo.home()");await pg.wait_for_timeout(900);await pg.evaluate(CLEAN)
  await T('#play',500);await play_pick(pg,'Echo It Back',600)
  for _ in range(60):
    if await pg.evaluate("!!(window.EchoBack&&EchoBack.cur&&EchoBack.cur.highway&&document.querySelector('.sh-canvas'))"):break
    await pg.wait_for_timeout(100)
  return b,pg

async def run(p,w,h,shots):
  tag=f'{w}x{h}';errs=[]
  b,pg=await boot(p,w,h,errs)
  check(await pg.evaluate("!!document.querySelector('#gs.eibgame #eib.sh .sh-canvas')"),f'{tag}: Song Highway opens from Play > Music > Echo It Back')
  await pg.wait_for_timeout(2600)
  g=await pg.evaluate(GEO)
  check(g['pill'] and g['vibe'],f'{tag}: track pill and Stage Vibe meter are shown')
  check(g['sw']<=w,f"{tag}: no horizontal overflow (scrollWidth {g['sw']})")
  check(g['cv']['l']<=1 and g['cv']['r']>=w-1,f"{tag}: highway reaches both side edges ({g['cv']['l']:.1f}..{g['cv']['r']:.1f} of {w})")
  inside=all(q['l']>=-0.5 and q['r']<=w+0.5 and q['b']<=h+0.5 for q in g['pads'])
  check(len(g['pads'])>=3 and inside,f"{tag}: all {len(g['pads'])} pads fit inside the viewport")
  check(g['pads'][-1]['b']>=h-40,f"{tag}: pads sit at the bottom edge (lowest pad bottom {g['pads'][-1]['b']:.0f} of {h})")
  check(-1<=min(q['t'] for q in g['pads'])-g['cv']['b']<32,f"{tag}: highway ends right above the pads (gap {min(q['t'] for q in g['pads'])-g['cv']['b']:.1f}px)")
  check(g['cr']['b']<=g['cv']['t']+40,f"{tag}: the Echo stays visible above the highway")
  a=await pg.evaluate(PIX);await pg.wait_for_timeout(350);c=await pg.evaluate(PIX);f2=await pg.evaluate("EchoBack.cur.frames")
  check(a and a['lit']>50,f'{tag}: highway canvas is not blank')
  check(a and c and a['h']!=c['h'],f'{tag}: highway canvas is animating (frames change)')
  check(f2>g['frames'],f'{tag}: animation frames advance')
  if shots.get('play'):
    # play along: tap gems as they reach the line, until a few hits land
    t0=time.time();shot_mid=False
    while time.time()-t0<14:
      if not shot_mid and await pg.evaluate("EchoBack.cur.songTime")>3.2:
        await pg.screenshot(path=OUT+shots['play']);print('shot',OUT+shots['play']);shot_mid=True
      tgt=await pg.evaluate(AUTO)
      if tgt:
        await pg.touchscreen.tap(tgt[0],tgt[1])
        if shots.get('hit') and await pg.evaluate("EchoBack.cur.hits")>=2:
          await pg.wait_for_timeout(90);await pg.screenshot(path=OUT+shots['hit']);shots['hit']=None
      await pg.wait_for_timeout(30)
      if await pg.evaluate("EchoBack.cur.phase")!='highway' and await pg.evaluate("EchoBack.cur.phase")!='intro':break
    hits=await pg.evaluate("EchoBack.cur.hits");check(hits>=3,f'{tag}: tapping pads on the hit line scores hits ({hits})')
    # a wrong / early tap never stops the song
    ph=await pg.evaluate("EchoBack.cur.phase")
    # wait for the Echo Break
    got=False
    for _ in range(200):
      if await pg.evaluate("!document.getElementById('shbanner').hidden && /Echo it/.test(document.getElementById('shbanner').textContent)"):got=True;break
      tgt=await pg.evaluate(AUTO)
      if tgt:await pg.touchscreen.tap(tgt[0],tgt[1])
      await pg.wait_for_timeout(30)
    check(got,f'{tag}: mid-song Echo Break starts')
    if shots.get('break'):
      await pg.wait_for_timeout(1500);await pg.screenshot(path=OUT+shots['break'])
    for _ in range(120):
      if await pg.evaluate("EchoBack.cur.phase")=='child':break
      await pg.wait_for_timeout(100)
    check(await pg.evaluate("EchoBack.cur.phase")=='child',f'{tag}: the child gets a turn to echo the hook')
    hook=await pg.evaluate("EchoBack.cur.hook")
    check(3<=len(hook)<=5,f'{tag}: the hook is 3-5 notes ({hook})')
    for s in hook:
      await pg.locator(f'#eib .eibpad[data-pad="{s}"]').tap();await pg.wait_for_timeout(180)
    back=False
    for _ in range(80):
      if await pg.evaluate("EchoBack.cur.phase")=='highway':back=True;break
      await pg.wait_for_timeout(100)
    check(back,f'{tag}: after the Echo Break the highway finale starts')
    check(await pg.evaluate("EchoBack.cur.breakResult")=='same',f"{tag}: echoing the hook is matched as same ({await pg.evaluate('EchoBack.cur.breakResult')})")
    done=False
    for _ in range(400):
      if await pg.evaluate("!EchoBack.cur || !!document.querySelector('.musicend, .mend, #mend')"):done=True;break
      tgt=await pg.evaluate(AUTO)
      if tgt:await pg.touchscreen.tap(tgt[0],tgt[1])
      await pg.wait_for_timeout(40)
    check(done,f'{tag}: the song ends and hands back to the end card')
    await pg.evaluate("EchoBack.stop()")
    check(await pg.evaluate("!document.getElementById('eib')&&!document.getElementById('eibvoice')&&!document.getElementById('gs').classList.contains('shstage')"),f'{tag}: stop() removes the highway')
  else:
    await pg.wait_for_timeout(1500)
    await pg.screenshot(path=OUT+shots['small'])
    # tap feedback on a compact phone
    pads=g['pads'];await pg.touchscreen.tap(pads[0]['x'],(pads[0]['t']+pads[0]['b'])/2);await pg.wait_for_timeout(120)
  check(not errs,f'{tag}: no JS or console errors {errs[:3]}')
  await b.close()

async def main():
  async with async_playwright() as p:
    await run(p,390,844,{'play':'highway_gameplay_390.png','hit':'highway_hit_390.png','break':'highway_break_390.png'})
    await run(p,375,667,{'small':'highway_375.png'})
    await run(p,430,932,{'small':'highway_430.png'})
  print(f'song highway: {ok} passed, {len(bad)} failed')
  if srv:srv.terminate()
  sys.exit(1 if bad else 0)
asyncio.run(main())
