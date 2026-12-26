# Phone-test fixes (Dec 22): 1) "Our song grew!" 5-heart progress row with the new heart popping in, 2) no dark purple strip
# under the celebration (incl. iPhone bottom safe area), 3) games fill the phone width edge to edge, 4) dock keeps its
# true need colours during a nap, 5) the wandering Echo + aura stay inside the meadow edges.
# Usage: python3 tests/phone_fixes_test.py [base-url] [screenshot-dir]   (serves nothing itself; default http://localhost:8840/)
import asyncio,sys,os,io
from playwright.async_api import async_playwright
from PIL import Image
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8840/';OUT=sys.argv[2] if len(sys.argv)>2 else '/workspace/echo/pm/phone_fixes_shots';os.makedirs(OUT,exist_ok=True)
PURPLE=(46,36,82);ok=0;bad=[]
def check(c,m):
  global ok
  if c:ok+=1;print('ok  ',m)
  else:bad.append(m);print('FAIL',m)
async def setup(b,W,H,dpr,kind,errs,reduced=False):
  ctx=await b.new_context(viewport={'width':W,'height':H},device_scale_factor=dpr,is_mobile=True,has_touch=True,reduced_motion='reduce' if reduced else 'no-preference')
  pg=await ctx.new_page();await pg.add_init_script('performance.setResourceTimingBufferSize(20000)')
  pg.on('pageerror',lambda e:errs.append(f'pageerror {W}: {e}'));pg.on('console',lambda m:m.type=='error' and errs.append(f'console {W}: {m.text}'))
  pg.on('response',lambda r:r.status>=400 and errs.append(f'{r.status} {r.url}'))
  await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-nosetup','1')");await pg.reload();await pg.wait_for_timeout(500)
  await pg.fill('#nick','Dani');await pg.click('#go');await pg.wait_for_timeout(300);await pg.click('#bush' if kind=='fox' else '#tree');await pg.wait_for_timeout(4500)
  c=pg.locator('.choices button').first
  if await c.count(): await c.click();await pg.wait_for_timeout(3000)
  await pg.evaluate("CONFIG.ambientMin=999;CONFIG.ambientMax=999;document.getElementById('overlay').innerHTML='';document.querySelectorAll('.full').forEach(f=>f.remove())")
  return ctx,pg
async def safe_area(ctx,pg,bottom=34,top=47):
  cdp=await ctx.new_cdp_session(pg);await cdp.send('Emulation.setSafeAreaInsetsOverride',{'insets':{'top':top,'bottom':bottom,'left':0,'right':0}})
  await pg.evaluate("dispatchEvent(new Event('resize'))");await pg.wait_for_timeout(500)
  return await pg.evaluate("parseFloat(getComputedStyle(document.getElementById('pxsafe')).paddingBottom)")
async def shot(pg):
  return Image.open(io.BytesIO(await pg.screenshot())).convert('RGB')
def purple_count(im,box=None):
  im2=im.crop(box) if box else im;return sum(1 for px in im2.getdata() if px==PURPLE)
RECT="s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}"
HEARTS="(()=>{const p=document.querySelector('.bubanner .buprog');if(!p)return null;const hs=[...p.children];return {cls:hs.map(h=>h.className),text:document.querySelector('.bubanner').innerText,n:hs.length,label:p.getAttribute('aria-label'),anim:hs.map(h=>getComputedStyle(h).animationName),bg:hs.map(h=>getComputedStyle(h,'::after').backgroundColor)}})()"
async def bondup(pg,shown,bond):
  await pg.evaluate(f"document.querySelectorAll('.full').forEach(f=>f.remove());__echo.state.bondShown={shown};__echo.state.bond={bond};__echo.home()")
  for i in range(120):
    if await pg.evaluate("!!document.querySelector('.bubanner .buprog')"):return True
    await pg.wait_for_timeout(100)
  return False
async def end_bondup(pg):
  await pg.wait_for_timeout(5200);await pg.mouse.click(200,400);await pg.wait_for_timeout(1200)
  await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")

async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--headless=new']);errs=[]
    for W,H,dpr,sb in ((390,844,3,34),(375,667,2,0),(430,932,3,34)):
      tag=f'{W}x{H}'
      ctx,pg=await setup(b,W,H,dpr,'fox',errs)
      if sb: check(await safe_area(ctx,pg,sb)==sb,f'{tag}: simulated iPhone bottom safe-area inset {sb}px active')
      # ---- 1 + 2: celebration, stage 3 -> 4
      check(await bondup(pg,3,380),f'{tag}: celebration banner shown')
      h=await pg.evaluate(HEARTS);print(tag,'hearts',h)
      check(h and h['n']==5 and h['cls']==['on','on','on','new','off'],f'{tag}: 5-heart row, hearts 1-3 filled, heart 4 new, heart 5 empty: {h and h["cls"]}')
      check(h and not any(w in h['text'] for w in ('Song in bloom','Full song','First notes','Song growing','Ready to sing')),f'{tag}: no stage words on the banner: {h and h["text"]!r}')
      check(h and 'bond' not in h['text'].lower() and 'secret' not in h['text'].lower(),f'{tag}: no banned words on the banner')
      check(h and h['anim'][3]=='bupop' and all(a=='none' for i,a in enumerate(h['anim']) if i!=3),f'{tag}: only the new heart animates: {h and h["anim"]}')
      await pg.wait_for_timeout(1800)
      im=await shot(pg);Wp,Hp=im.size
      pc=purple_count(im);check(pc==0,f'{tag}: zero dark purple #2E2452 pixels on the celebration ({pc})')
      bottom=[im.getpixel((x,Hp-2)) for x in (2,Wp//4,Wp//2,3*Wp//4,Wp-3)]
      check(all(g>r and g>bl for r,g,bl in bottom),f'{tag}: bottom edge row is grass: {bottom}')
      if W==390:
        for t in range(6):
          if (await pg.evaluate("document.querySelector('.bubanner b').innerText")).strip(): break
          await end_bondup(pg);await bondup(pg,3,380);await pg.wait_for_timeout(1800)
        im=await shot(pg);check(purple_count(im)==0,'390x844: review shot celebration has zero purple pixels')
        im.save(f'{OUT}/bondup_hearts_390.png');print('review title',repr(await pg.evaluate("document.querySelector('.bubanner b').innerText")))
        # mid-pop frame of the new heart
        await end_bondup(pg);await bondup(pg,3,380);await pg.wait_for_timeout(450);await pg.screenshot(path=f'{OUT}/bondup_hearts_pop_390.png',clip={'x':0,'y':0,'width':390,'height':300})
      # mid-pop frame for the record: re-run and catch the new heart while it pops
      await end_bondup(pg)
      check(await bondup(pg,1,130) ,f'{tag}: celebration stage 1 -> 2 shown')
      h=await pg.evaluate(HEARTS);check(h and h['cls']==['on','new','off','off','off'],f'{tag}: stage 2 row: {h and h["cls"]}')
      await end_bondup(pg)
      # ---- 3: games fill the width
      for g,cv in (('catchGame','#cc'),('runGame','#rc'),('memoryGame',None),('stackGame','#stc'),('linesGame','#fb')):
        await pg.evaluate(f"__echo.home();__echo.{g}()");await pg.wait_for_timeout(2500)
        r=await pg.evaluate(f"({RECT})('#screen')")
        full=r and r[0]<=0.5 and r[2]>=W-0.5
        check(full and r[1]>=-0.5 and r[3]<=H+0.5,f'{tag}: {g} screen spans the full width, no vertical overflow: {[round(v,1) for v in r]}')
        im=await shot(pg);Wp,Hp=im.size
        if g=='catchGame' and W==390: im.save(f'{OUT}/catch_edge_390.png')
        if cv and g in ('catchGame','runGame','stackGame'):
          c=await pg.evaluate(f"({RECT})('{cv}')")
          check(c and c[0]<=0.5 and c[2]>=W-0.5,f'{tag}: {g} canvas reaches both screen edges: {[round(v,1) for v in c]}')
        if g=='catchGame':   # touch: drag the carrier to the far left edge of the phone
          y=(await pg.evaluate(f"({RECT})('#cc')"))[3]-40*dpr/dpr
          await pg.mouse.move(W/2,y-30);await pg.mouse.down();await pg.mouse.move(1,y-30,steps=8);await pg.wait_for_timeout(400);await pg.mouse.up()
          await pg.wait_for_timeout(300)
        q=pg.locator('#quit')
        if await q.count(): await q.click();await pg.wait_for_timeout(1800)
        await pg.evaluate("document.querySelectorAll('.full,.g2card').forEach(f=>f.remove())")
      await pg.evaluate("__echo.home()");await pg.wait_for_timeout(800)
      r=await pg.evaluate(f"({RECT})('#screen')");s=r[2]-r[0]
      check(abs(s*dpr/180-round(s*dpr/180))<0.02,f'{tag}: Home back on the whole-number scale after games: width {round(s,1)}')
      # ---- 4: nap keeps dock colours
      DOCK="['feed','play','comfort','rest'].map(id=>{const b=document.querySelector('.dock #'+id);return [b.dataset.need||null,getComputedStyle(b).getPropertyValue('--bt-face').trim()]})"
      await pg.evaluate("(()=>{const s=__echo.state;s.napUntil=0;s.needs={food:95,play:40,comfort:95,rest:20};__echo.home()})()");await pg.wait_for_timeout(800)
      awake=await pg.evaluate(DOCK)
      await pg.click('#rest');await pg.wait_for_timeout(600);await pg.click('#restnap')
      for i in range(40):
        await pg.wait_for_timeout(300)
        if await pg.evaluate("__echo.state.napUntil>Date.now()&&!!document.querySelector('.dock #feed')&&!document.querySelector('.choices button')"):break
      await pg.wait_for_timeout(6000)
      nap=await pg.evaluate(DOCK);asleep=await pg.evaluate("__echo.state.napUntil>Date.now()")
      print(tag,'dock awake',awake,'nap',nap)
      check(asleep and all(n[0] for n in nap),f'{tag}: dock keeps data-need while napping: {nap}')
      check([a[1] for a in nap][:3]==[a[1] for a in awake][:3] and nap[0][1].upper()=='#FFF6E6',f'{tag}: Feed/Play/Hug keep their awake colours (full = soft cream) during nap')
      if W==390: await pg.screenshot(path=f'{OUT}/nap_dock_390.png')
      await pg.evaluate("__echo.state.napUntil=0;__echo.home()");await pg.wait_for_timeout(1500)
      # ---- 5: wander bounds
      await pg.evaluate("CONFIG.livingSpeed=0.05;__echo.state.scene='meadow';__echo.home()");await pg.wait_for_timeout(800)
      M="""(()=>{const sr=document.getElementById('screen').getBoundingClientRect(),z=sr.width/180;const c=document.getElementById('cr');if(!c)return null;const a=c.querySelector('canvas.aura')||c.querySelector('.px-echo');
        const R=e=>{const r=e.getBoundingClientRect();return [(r.left-sr.left)/z,(r.right-sr.left)/z]};return {x:parseFloat(c.style.left),cr:R(c),au:R(a),scene:__echo.state.scene}})()"""
      lo,hi,samples=999,-999,0;best=None;shotm=None
      for i in range(200):
        m=await pg.evaluate(M)
        if m and m['x']==m['x']:
          samples+=1;lo=min(lo,m['au'][0]);hi=max(hi,m['au'][1])
          if best is None or m['x']>best['x']:best=m
          if W==390 and shotm is None and m['x']>=139.5:   # snap the review shot while the Echo is at its right-most spot (it may wander off or settle elsewhere later)
            shotm=m;await pg.screenshot(path=f'{OUT}/meadow_wander_390.png')
        if best and best['x']>=139.5 and i>60:break
        await pg.wait_for_timeout(250)
      print(tag,'wander samples',samples,'aura x range',round(lo,1),round(hi,1),'max centre',best and best['x'])
      check(samples>10 and lo>=0 and hi<=180,f'{tag}: wandering Echo + aura stay inside 0..180 (aura x {round(lo,1)}..{round(hi,1)})')
      check(best and best['x']<=140.01 and best['x']>=40-0.01,f'{tag}: wander centre clamped to 40..140')
      if W==390:
        for i in range(240):   # wait until the Echo stands at its right-most spot
          if shotm is not None: break
          m=await pg.evaluate(M)
          if m and m['x']>=139.5: shotm=m;await pg.screenshot(path=f'{OUT}/meadow_wander_390.png');break
          await pg.wait_for_timeout(250)
        m=shotm if shotm is not None else await pg.evaluate(M)
        if shotm is None: await pg.screenshot(path=f'{OUT}/meadow_wander_390.png')
        print('390 wander shot centre',m and m['x'],'aura',m and [round(v,1) for v in m['au']])
        check(m and m['x']>=139.5 and m['au'][1]<=180,f'390x844: screenshot at max-right wander, aura inside: {m and m["x"]}')
      await ctx.close()
    # reduced motion: the new heart is simply filled, no animation
    ctx,pg=await setup(b,390,844,3,'fox',errs,reduced=True)
    await bondup(pg,3,380);h=await pg.evaluate(HEARTS)
    check(h and h['cls'][3]=='new' and all(a=='none' for a in h['anim']),f'reduced motion: new heart filled without animation: {h and h["anim"]}')
    await pg.screenshot(path=f'{OUT}/bondup_hearts_reduced_390.png')
    await ctx.close()
    check(not errs,f'0 page/console/404 errors: {errs[:5]}')
    await b.close()
  print(f'{ok} passed, {len(bad)} failed');print('phone fixes test OK' if not bad else 'phone fixes test FAILED')
  sys.exit(1 if bad else 0)
asyncio.run(main())
