# Audit O1 root fix (Dec 13): a Home chooser left open in #overlay (outside #app) must not stay over a game that is started by
# script. Opens a Home talk-reply chooser, starts Echo It Back via __echo.eib('play'), checks #overlay is empty at "Your turn".
# Usage: python3 tests/phone_overlay_game_test.py [base-url]
import asyncio,sys,os,time
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from origin_pick import pick,nocam,through_invite
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
fails=[]
def check(c,m):
  print(('ok   ' if c else 'FAIL ')+m)
  if not c:fails.append(m)
async def T(pg,sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms):
  t0=time.time()
  while (time.time()-t0)*1000<ms:
    if await pg.evaluate(f"(()=>{{try{{return !!({js})}}catch(e){{return false}}}})()"):return True
    await pg.wait_for_timeout(80)
  return False
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(**p.devices['iPhone 13']);pg=await ctx.new_page();await nocam(pg);errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')");await pg.reload();await pg.wait_for_timeout(600)
    await T(pg,'#obgo',400)
    for _ in range(12):
      if await pg.locator('#obnm').count():break
      await T(pg,'.scene.ob',200)
    await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes');await pick(pg,'dog');await T(pg,'#ornext',300);await T(pg,'.orchip >> nth=0',900)
    await through_invite(pg,'name');await T(pg,'#orkeep',1200)
    await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999")
    await pg.evaluate("__echo.choices([['🙂','Me too!'],['❓','Why?']],()=>{})")
    check(await pg.evaluate("!!document.querySelector('#overlay .choices')"),'a Home talk-reply chooser is open in #overlay')
    await pg.evaluate("__echo.eib('play')")
    check(await wait(pg,"EchoBack.cur&&EchoBack.cur.phase==='child'",30000),'Echo It Back reaches "Your turn"')
    check(await pg.evaluate("document.getElementById('overlay').innerHTML.trim()===''"),'#overlay is empty at "Your turn" (no stale chooser over the game)')
    check(not errs,'no page errors '+str(errs[:2]))
    await b.close()
  print('PASS' if not fails else 'FAIL '+str(len(fails)));sys.exit(1 if fails else 0)
asyncio.run(main())
