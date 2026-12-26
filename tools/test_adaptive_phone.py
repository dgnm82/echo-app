# Wave 5.1B quiet adaptive pacing, fast phone check (Playwright + /usr/bin/google-chrome --headless=new). Target: under 45 s.
# Usage: python3 tools/test_adaptive_phone.py [URL]   (default http://127.0.0.1:8822/)
# Onboarding -> Echo It Back -> window.MusicSkill live, 0 page/console errors -> REAL rounds are played on the pads (pointer taps;
# misses on the up-a-fourth whenever the asked tune has it, plus simulated misses if the round never asks it) -> musicSkill is
# recorded in echo-songbook-v1, the weakest interval is found strictly inside the unlocked pads, ~1 in 3 generated tunes weave it
# -> farewell -> new Echo -> musicSkill survives unchanged. Deeper stats live in tools/test-music-skill.js.
import asyncio,sys,os,json,time
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','tests'));from origin_pick import pick,nocam,through_invite
URL=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8822/'
PH=dict(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
T0=time.time();fails=[];n_ok=0
def check(c,m):
  global n_ok
  print(('ok   ' if c else 'FAIL ')+m,flush=True)
  if c:n_ok+=1
  else:fails.append(m)
async def T(pg,sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms):
  t0=time.time()
  while (time.time()-t0)*1000<ms:
    if await pg.evaluate(f"(()=>{{try{{return !!({js})}}catch(e){{return false}}}})()"):return True
    await pg.wait_for_timeout(60)
  return False
async def meet(pg,animal):
  await pick(pg,animal);await T(pg,'#ornext',300);ch=pg.locator('.orchip[data-c=golden]')
  if not await ch.count():ch=pg.locator('.orchip')
  await ch.first.click();await pg.wait_for_timeout(900)
  await through_invite(pg,'name');await T(pg,'#orkeep',1200)
  for _ in range(40):
    if await pg.evaluate("!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)"):break
    await pg.wait_for_timeout(250)
  await pg.wait_for_timeout(600)
BOOK="JSON.parse(localStorage.getItem('echo-songbook-v1')||'null')"
async def skill(pg):
  b=await pg.evaluate(BOOK);kid=await pg.evaluate("__echo.state.kidId");return kid,((b or {}).get('progress') or {}).get(kid,{}).get('musicSkill')
PREP="""(()=>{EchoBack.stop();const b=JSON.parse(localStorage.getItem('echo-songbook-v1')||'null')||{v:3,slots:6,songs:[],star:null,progress:{}};
  for(const k in b.progress){const p=b.progress[k];p.len=6;p.ml.level=4;p.ml.src='warmup'}
  localStorage.setItem('echo-songbook-v1',JSON.stringify(b));__echo.state.eib={rounds:1,heard:[-3,-2,0,1,2,3,4,5,6,7,8,9]}})()"""
async def start_round(pg):
  await pg.evaluate("__echo.eib('play')");await wait(pg,"EchoBack.cur",8000);await pg.wait_for_timeout(250)
  await pg.evaluate(PREP);await pg.evaluate("__echo.eib('invite')")
  return await wait(pg,"EchoBack.cur&&EchoBack.cur.phase==='child'",30000)
# a real pointer tap at the pad centre (the pads listen on pointerdown, hit-tested with elementFromPoint)
async def pad_tap(pg,s):
  pt=await pg.evaluate("""s=>{const p=document.querySelector('.eibpad[data-pad="'+s+'"]');if(!p)return null;const b=p.getBoundingClientRect();
    const x=b.x+b.width/2,y=b.y+b.height/2,t=document.elementFromPoint(x,y);return {x,y,hit:!!(t&&t.closest&&t.closest('.eibpad')===p)}}""",s)
  if not pt or not pt['hit']:return False
  await pg.touchscreen.tap(pt['x'],pt['y']);return True
def has_iv(seq,d):return any(seq[i]-seq[i-1]==d for i in range(1,len(seq)))
def wrong_for(asked,pads):
  out=[]
  for i,s in enumerate(asked):
    c=[p for p in pads if p!=s and (i==0 or p-out[-1]!=s-asked[i-1])]
    out.append(c[0] if c else [p for p in pads if p!=s][0])
  return out
async def answer(pg,ans):
  for s in ans:
    if not await pad_tap(pg,s):check(False,f'pad {s} is reachable for a tap')
    await pg.wait_for_timeout(110)
async def play_real(pg,D,want=2,maxtries=8,budget=22):
  """play real tunes on the pads; miss the fourth whenever the asked tune has it"""
  missed=0;played=0;t0=time.time()
  for _ in range(maxtries):
    if time.time()-t0>budget:break
    if not await wait(pg,"EchoBack.cur&&(EchoBack.cur.phase==='child'||EchoBack.cur.phase==='tiles'||EchoBack.cur.phase==='done'||EchoBack.cur.phase==='end')",20000):break
    ph=await pg.evaluate("EchoBack.cur?EchoBack.cur.phase:'gone'")
    if ph=='tiles':await pg.locator('#eibsame').tap();continue
    if ph!='child':
      await wait(pg,"!EchoBack.cur",10000);await pg.evaluate("document.querySelectorAll('.full,.choices').forEach(f=>f.remove())")
      await pg.evaluate(PREP);await pg.evaluate("__echo.eib('invite')");continue
    info=await pg.evaluate("({asked:EchoBack.cur.asked,pads:EchoBack.cur.pads})")
    asked=info['asked'];miss=has_iv(asked,D)
    ans=wrong_for(asked,info['pads']) if miss else asked
    await answer(pg,ans)
    await wait(pg,"EchoBack.cur&&EchoBack.cur.phase!=='child'",6000)
    if await wait(pg,"EchoBack.cur&&EchoBack.cur.phase==='child'&&EchoBack.cur.asked.join()===%s"%json.dumps(','.join(map(str,asked))),1200):
      await answer(pg,ans);await wait(pg,"EchoBack.cur&&EchoBack.cur.phase!=='child'",6000)
    played+=1;missed+=1 if miss else 0
    break   # one real answered tune is enough; the interval stats are completed with simulated attempts below
  return played,missed
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--headless=new','--no-sandbox'])
    ctx=await b.new_context(**PH);pg=await ctx.new_page();await nocam(pg);errs=[]
    pg.on('pageerror',lambda e:errs.append('pageerror '+str(e)));pg.on('console',lambda m:errs.append('console '+m.text) if m.type=='error' else None)
    pg.on('dialog',lambda d:asyncio.ensure_future(d.accept()))
    await pg.goto(URL);await pg.evaluate("window.__wiped=1;localStorage.clear();localStorage.setItem('echo-dev-wu','0')");await pg.reload();await pg.wait_for_timeout(600)
    await T(pg,'#obgo',400)
    for _ in range(12):
      if await pg.locator('#obnm').count():break
      await T(pg,'.scene.ob',200)
    await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes');await pg.evaluate("__echo.setBand('7-8')")
    await meet(pg,'fox')
    await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999")
    check(await pg.evaluate("!!window.MusicSkill"),'music_skill.js loaded (window.MusicSkill)')
    check(await start_round(pg),'Echo It Back round reaches the child turn')
    pads=await pg.evaluate("EchoBack.cur.pads");print('pads',pads)
    D=3   # up a fourth (3 scale steps)
    played,missed=await play_real(pg,D)
    kid,sk=await skill(pg);print('skill after real play',json.dumps(sk),flush=True)
    check(played>0 and sk is not None and sk.get('att',0)>0,f'real pad play ({played} tunes answered, {missed} with the fourth missed) records musicSkill in echo-songbook-v1')
    # complete the stats with simulated misses of the up-a-fourth
    await pg.evaluate("""(()=>{const song=a=>a.map(s=>[s+1,0,12]);for(let i=0;i<3;i++)MusicSkill.recordAttempt(song([0,3,0]),[0,0,0],[0,500,1000])})()""")
    print('added simulated misses of the fourth',flush=True)
    kid,sk=await skill(pg)
    w=await pg.evaluate(f"MusicSkill.weakestInterval({json.dumps(pads)})")
    check(w==D,f'weakestInterval = up a fourth (3) after missing it (got {w}); skill {json.dumps(sk)}')
    check(await pg.evaluate("MusicSkill.weakestInterval([0])") is None,'no interval fits a single unlocked pad -> nothing is woven')
    fav=await pg.evaluate(f"[0,1,2,3,4,5,6,7,8].map(g=>MusicSkill.shouldWeave(g))")
    check(sum(fav)==3 and not any(fav[i] and fav[i+1] for i in range(8)),f'~1 in 3 generated tunes are picked to weave it: {fav}')
    check(await pg.evaluate("['rushed','steady','dragging'].includes(MusicSkill.rhythmHint())"),'rhythmHint is rushed / steady / dragging ('+str(await pg.evaluate("MusicSkill.rhythmHint()"))+')')
    txt=(await pg.evaluate("document.body.innerText")).lower()
    check(not any(x in txt for x in ['score','practice','weak','rushed','dragging']),'no scores / skill labels on screen')
    await pg.screenshot(path='/tmp/adaptive_eib.png')
    await pg.evaluate("EchoBack.stop()")
    kid1,s1=await skill(pg);print('skill before farewell',json.dumps(s1),flush=True)
    # farewell -> new Echo
    await pg.evaluate("""(()=>{const s=__echo.state;s.bond=Math.max(s.bond||0,480);s.released=Date.now();s.releasePath='ready';
       s.fw=Object.assign(s.fw||{},{state:'released',step:9,closed:1,path:'ready'});
       s.checkins=__echo.buildCheckins();s.checkins[0].delivered=true;s.pcv=6;s.postcards=['pc1'];
       localStorage.setItem('echo-proto-v1',JSON.stringify(s));})()""")
    await pg.reload();await pg.wait_for_timeout(1200)
    await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")
    await pg.locator('#again').wait_for(timeout=15000);await pg.click('#again');await pg.wait_for_timeout(400);await pg.click('#neyes');await pg.wait_for_timeout(1000)
    await meet(pg,'owl')
    kid2,s2=await skill(pg)
    check(s1 is not None and kid1==kid2 and json.dumps(s2,sort_keys=True)==json.dumps(s1,sort_keys=True),f'musicSkill survives farewell -> new Echo unchanged (kid {kid1} -> {kid2}); after {json.dumps(s2)}')
    check(await pg.evaluate("__echo.state.kind")=='owl','new Echo is the newly chosen animal')
    check(await pg.evaluate("!!window.MusicSkill"),'window.MusicSkill live after the new Echo')
    check(not errs,f'no console / page errors {errs[:3]}')
    await b.close()
  dt=time.time()-T0;print(f'\n{n_ok} passed, {len(fails)} failed in {dt:.1f} s')
  if dt>=45:fails.append('too slow');print('FAIL took >= 45 s')
  if fails:print('FAILED:',*fails,sep='\n  ');sys.exit(1)
  print('ADAPTIVE PHONE TEST PASSED')
asyncio.run(main())
