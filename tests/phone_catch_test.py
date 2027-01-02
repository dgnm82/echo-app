# Catch phone test (games_v2 §6): unlock at bond 20 (not 19), carrier follows the finger smoothly edge to edge (LIST2 #4), 3 landings -> PICNIC/STARGAZE TIME -> end card,
# flat reward, NEW BEST on the second game, lowFx = no sway. Usage: python3 tests/phone_catch_test.py [base-url]
import asyncio,sys
from playwright.async_api import async_playwright
import os as _o,sys as _s;_s.path.insert(0,_o.path.dirname(_o.path.abspath(__file__)))
from play_menu import play_pick,play_labels  # Wave 3 Play menu: Music / Games / Song Jar
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
async def setup(b,p,kind,errs):
  pg=await b.new_page(**p.devices['iPhone 13']);pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('response',lambda r:r.status>=400 and errs.append('404 '+r.url))
  await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-nosetup','1')");await pg.reload()
  await pg.fill('#nick','Dani');await pg.click('#go');await pg.click('#bush' if kind=='fox' else '#tree');await pg.wait_for_timeout(3800)
  c=pg.locator('.choices button').first;await c.click();await pg.wait_for_timeout(2000)
  await pg.evaluate("CONFIG.ambientMin=999;CONFIG.ambientMax=999;document.querySelectorAll('.full').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''")
  return pg
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);errs=[]
    for kind,name,ban in (('fox','Berry Catch','PICNIC TIME!'),('owl','Starfall Catch','STARGAZE TIME!')):
      pg=await setup(b,p,kind,errs)
      await pg.evaluate("__echo.state.bond=19");assert name not in await pg.evaluate("__echo.games()")
      await pg.evaluate("__echo.state.bond=20");assert name in await pg.evaluate("__echo.games()")
      await pg.click('#play');await play_pick(pg,name)
      await pg.wait_for_selector('#cc',timeout=5000);b0=await pg.evaluate("__echo.state.bond")
      await pg.wait_for_timeout(600);mu=await pg.evaluate("Music.playing||'nomusic'");print(kind,'music',mu);assert mu in ('nomusic',f"game_{'berry_catch' if kind=='fox' else 'starfall_catch'}_loop")
      # C4: quick left-then-right touch drag (real touches via CDP) + a held-finger wobble: one turn each way, no facing/position jitter
      await pg.evaluate("const g=__catch;window.__sv=[g.items,g.spawnT];g.items=[];g.spawnT=1e9;window.__clog=[];window.__civ=setInterval(()=>__clog.push([g.x,g.headDX||0,__catchFace()]),16)")
      rc=await pg.evaluate("(()=>{const r=document.getElementById('cc').getBoundingClientRect();return [r.left,r.top,r.width/180]})()");cdp=await pg.context.new_cdp_session(pg)
      async def tch(typ,u):await cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[] if typ=='touchEnd' else [{'x':rc[0]+u*rc[2],'y':rc[1]+250*rc[2],'id':1}]})
      await tch('touchStart',90);await pg.wait_for_timeout(400)
      for u in list(range(90,40,-5))+list(range(40,130,5)):await tch('touchMove',u);await pg.wait_for_timeout(16)
      await pg.wait_for_timeout(900)
      for u in (128,126,127,125,127):await tch('touchMove',u);await pg.wait_for_timeout(60)
      await pg.wait_for_timeout(600)
      # a stale / second pointer id must not steer while finger 1 is down
      st=await pg.evaluate("(()=>{const g=__catch,c=document.getElementById('cc'),r=c.getBoundingClientRect(),tx=g.tx;c.dispatchEvent(new PointerEvent('pointermove',{pointerId:987,pointerType:'touch',clientX:r.left+5,clientY:r.top+200,bubbles:true}));return [tx,g.tx]})()")
      await tch('touchEnd',0);await pg.wait_for_timeout(100)
      L=await pg.evaluate("clearInterval(__civ);const g=__catch;[g.items,g.spawnT]=__sv;__clog")
      flips=sum(1 for a,c in zip(L,L[1:]) if a[2]!=c[2]);runs=[]
      for a,c in zip(L,L[1:]):
        d=c[0]-a[0]
        if not d:continue
        if runs and (runs[-1]>0)==(d>0):runs[-1]+=d
        else:runs.append(d)
      rev=len([r for r in runs if abs(r)>=4])-1;head=L[-1][0]+L[-1][1]   # body direction changes (runs >= 4px; following a 2px finger wobble is fine)
      print(kind,'touch switch',{'flips':flips,'reversals':rev,'head':head,'stale':st})
      assert flips<=2 and rev<=1 and abs(head-127)<=(2 if kind=='fox' else 3) and st[0]==st[1],(flips,rev,head,st)
      # LIST2 #4: smooth free follow (critically damped, fast, no speed snap) that reaches the target, any whole pixel, edges included
      v=await pg.evaluate("new Promise(r=>{const g=__catch,x0=g.x,vs=[];CatchEngine.moveTo(g,170);const iv=setInterval(()=>vs.push(g.vx||0),16);setTimeout(()=>{clearInterval(iv);let j=0;for(let i=1;i<vs.length;i++)j=Math.max(j,Math.abs(vs[i]-vs[i-1]));r([g.x,j,CatchEngine.FOLLOW.aMax])},600)})")
      print(kind,'follow',v);assert abs(v[0]-170)<=1 and v[1]<=v[2]*0.05+5,v
      ed=[]
      for u in (0.5,179.5):
        await tch('touchStart',u);await pg.wait_for_timeout(700);ed.append(await pg.evaluate("[__catch.x,__catch.x+(__catch.headDX||0)]"));await tch('touchEnd',0);await pg.wait_for_timeout(50)
      print(kind,'edges',ed);assert ed[0][1]<=8 and ed[1][1]>=172,ed
      # head-touch v1: caught the moment the item touches the head top (well above the ground/nest line)
      hv=await pg.evaluate("""new Promise(r=>{const g=__catch,A=CatchEngine.F;let it=null,last=0,n0=g.n;const iv=setInterval(()=>{if(g.headY==null)return;
        if(!it){it=g.items.find(i=>!i.gold&&i.y<120);if(!it)return;n0=g.n;g.tx=g.x;it.sway=0}
        it.x=it.x0=g.x+(g.headDX||0);g.tx=g.x;if(g.items.includes(it))last=it.y;else{clearInterval(iv);r({dx:g.headDX,headY:g.headY,LINE:A.LINE,last,caught:g.n>n0})}},5)})""")
      # p2 body catch: an item over the body on either side of the anchor is caught (was head-only, and the head moved with the facing)
      async def drop(off):
        return await pg.evaluate("""o=>new Promise(r=>{const g=__catch;g.spawnT=1e9;let it=null,n0=g.n,t0=performance.now();const iv=setInterval(()=>{if(!it){it=g.items.find(i=>!i.gold&&i.y<120);if(!it){it={x:90,x0:90,y:40,v:60,gold:false,id:1,sway:0,ph:0}}if(!it){if(performance.now()-t0>8000){clearInterval(iv);r('noitem')}return}n0=g.n;it.sway=0;g.items=[it]}
        it.x=it.x0=g.x+o;g.tx=g.x;   // only this item, so another berry caught by the wide body cannot count
        if(!g.items.includes(it)){clearInterval(iv);r(g.n>n0)}},5)})""",off)
      bodyR=await pg.evaluate("__catch.bodyR")
      res={s:await drop(s*(bodyR-3)) for s in (-1,1)}
      out={s:await drop(s*(bodyR+12)) for s in (-1,1)}
      print(kind,'body catch',{'bodyR':bodyR,'on body':res,'outside':out})
      assert all(v is True for v in res.values()),res
      assert all(v is False for v in out.values()),out
      await pg.evaluate("__catch.spawnT=0.5")   # drops paused spawning; let berries fall again for the end-of-game check
      print(kind,'head-touch',hv);assert hv['caught'] and hv['headY']<hv['LINE']-10 and hv['headY']-12<=hv['last']+8<=hv['headY']+2,hv
      seen=False
      await pg.evaluate("setInterval(()=>{if(window.__catch&&!__catch.done){const it=__catch.items[0];CatchEngine.moveTo(__catch,it&&it.x<90?175:5)}},50)")   # dodge: let them land
      for _ in range(300):
        seen=seen or await pg.locator('.runbest',has_text=ban).count()>0
        if await pg.locator('.g2card').count():break
        await pg.wait_for_timeout(100)
      assert seen,'banner'
      await pg.wait_for_timeout(1400);card=await pg.inner_text('.g2card');print(kind,card.replace('\n',' '))
      assert 'What a catch!' in card and 'Play again' in card and 'Done' in card,card
      assert await pg.evaluate("__g2rounds")==3 and await pg.evaluate("__echo.state.bond")>b0
      if kind=='fox':await pg.screenshot(path='/workspace/shots/games-v2/catch-card.png')
      # Again: a second game, beat the best -> NEW BEST
      await pg.click('#g2again');await pg.wait_for_selector('#cc',timeout=5000);await pg.wait_for_timeout(400)
      await pg.evaluate("__catch.n=Math.max(1,Math.max(0,...Object.values(__echo.state.best.catch).map(b=>b.score||0)))+2;__catchFinish()")
      await pg.wait_for_selector('.g2card',timeout=5000);card=await pg.inner_text('.g2card');assert 'New best!' in card,card
      await pg.click('#g2done');await pg.wait_for_timeout(500)
      if kind=='fox':
        await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());const s=__echo.state;s.lowfx=true;s.needs.rest=100;s.catchLevel='bigkid'");
        await pg.evaluate("window.__echo.home()");await pg.wait_for_timeout(500)
        # session limit 2: the picker now says game_tired, so open the game directly through the hook-free path
        await pg.evaluate("(()=>{const g=CatchEngine.create({level:'bigkid',seed:3,lowfx:true});for(let i=0;i<900;i++)CatchEngine.step(g,1/60);window.__low=g.items.every(i=>i.sway===0)})()")
        assert await pg.evaluate("__low")
      await pg.close()
    print('ERR',errs);assert not errs,errs;print('catch test OK')
asyncio.run(main())
