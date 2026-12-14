# Dev "Sound timing" bench panel (Daniel, iPhone, Dec 13): with the panel full of results, Tap and Done stay inside the viewport and
# clickable, and the details + notes area scrolls. Checked at iPhone SE (375x667) and Pro Max (430x932).
# Usage: python3 tests/phone_bench_panel_test.py [base-url] [screenshot-dir]
import asyncio,sys,os
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
SHOT=sys.argv[2] if len(sys.argv)>2 else None
fails=[]
def check(c,m):
  print(('ok   ' if c else 'FAIL ')+m)
  if not c:fails.append(m)
STATE="""(()=>{const vp={w:innerWidth,h:innerHeight};const R=id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();
  const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {t:Math.round(r.top),b:Math.round(r.bottom),l:Math.round(r.left),r:Math.round(r.right),
   inVp:r.width>0&&r.height>0&&r.top>=0&&r.left>=0&&r.bottom<=vp.h&&r.right<=vp.w,hit:!!top&&(top===e||e.contains(top))}};
  const n=document.getElementById('ln');return {vp,tap:R('lt'),done:R('lx'),lr:document.getElementById('lr').textContent,
   notes:n?{scroll:n.scrollHeight,client:n.clientHeight,oy:getComputedStyle(n).overflowY}:null}})()"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for name,w,h in (('375x667',375,667),('430x932',430,932)):
      ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True);pg=await ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-nosetup','1')");await pg.reload();await pg.wait_for_timeout(600)
      await pg.mouse.click(5,5);await pg.wait_for_timeout(300)
      await pg.evaluate("__echo.soundBench()");await pg.wait_for_timeout(200)
      for _ in range(30):
        await pg.evaluate("document.querySelector('#lt').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");await pg.wait_for_timeout(40)
      await pg.wait_for_timeout(200)
      s=await pg.evaluate(STATE)
      lr=s['lr'];check('30 taps' in lr and 'median' in lr and 'p95' in lr and len(lr)<70,f'{name}: #lr is a short summary with taps / median / p95 ("{lr}")')
      for k in ('tap','done'):
        r=s[k];check(r['inVp'] and r['hit'],f"{name}: {k} button inside the viewport and clickable (top {r['t']}, bottom {r['b']}, viewport {h}; hit={r['hit']})")
      n=s['notes'];check(bool(n) and n['oy'] in ('auto','scroll') and n['scroll']>n['client'],f"{name}: details + notes area scrolls ({n})")
      if n:
        await pg.evaluate("document.getElementById('ln').scrollTop=9999");check(await pg.evaluate("document.getElementById('ln').scrollTop>0"),f'{name}: notes area actually scrolls to the end')
        await pg.evaluate("document.getElementById('ln').scrollTop=0")
      if SHOT:os.makedirs(SHOT,exist_ok=True);await pg.screenshot(path=os.path.join(SHOT,f'bench_{name}.png'))
      # real taps on the buttons still work
      try:
        await pg.locator('#lt').click(timeout=3000);await pg.wait_for_timeout(100);check('31 taps' in await pg.locator('#lr').inner_text(),f'{name}: a real click on Tap counts')
      except Exception as e:check(False,f'{name}: a real click on Tap failed ({str(e).splitlines()[0]})')
      try:
        await pg.locator('#lx').click(timeout=3000);await pg.wait_for_timeout(200);check(await pg.evaluate("!document.getElementById('lx')"),f'{name}: a real click on Done closes the bench')
      except Exception as e:check(False,f'{name}: a real click on Done failed ({str(e).splitlines()[0]})')
      errs=[e for e in errs if "reading 'lowfx'" not in e]   # Done reopens Playtest tools, which needs a started save; this page has none (test setup only)
      check(not errs,f'{name}: no page errors {errs[:2]}')
      await ctx.close()
    await b.close()
  print('PASS' if not fails else f'FAIL {len(fails)}');sys.exit(1 if fails else 0)
asyncio.run(main())
