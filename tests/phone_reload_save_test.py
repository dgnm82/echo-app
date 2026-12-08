# Reload with a saved Echo (Dec 7): a saved Echo must come back on Home after a page reload, for every family, with no load error.
# Root cause it guards: `let S=load()` ran before the TW_RETIRED / TW_WILD_LOOKS consts, so load() hit a TDZ ReferenceError on cat saves
# (swallowed by its try/catch -> S=null -> onboarding). Usage: python3 tests/phone_reload_save_test.py [url]
import asyncio,sys
from playwright.async_api import async_playwright
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)));from origin_pick import pick,through_invite
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
async def T(pg,sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def origin_cat(pg,animal):   # the real onboarding: picker -> chips -> invite -> name -> home
  await pg.goto(URL);await pg.evaluate("window.__wiped=1;localStorage.clear()");await pg.reload();await pg.wait_for_timeout(600);await T(pg,'#obgo',400)
  for i in range(6):
    if await pg.locator('#obnm').count():break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Dani');await T(pg,'#obnext');await T(pg,'#obyes');await pg.evaluate("__echo.setBand('7-8')")
  await pick(pg,animal);await T(pg,'#ornext',300);await T(pg,'.orchip[data-c=golden]',900)
  await through_invite(pg,'name');await T(pg,'#orkeep',3000);await pg.evaluate("window.__wiped=0")
async def legacy(pg,kind):
  await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-nosetup','talk')");await pg.reload();await pg.wait_for_timeout(700)
  await pg.fill('#nick','Dani');await pg.click('#go');await pg.wait_for_timeout(500);await pg.click('#bush' if kind=='fox' else '#tree');await pg.wait_for_timeout(3600)
  c=pg.locator('.choices button').first;await c.click();await pg.wait_for_timeout(3000)
STATE="(()=>{const s=window.__echo&&__echo.state;return {kind:s&&s.kind,name:s&&s.g&&s.g.name,home:!!document.getElementById('feed'),onboarding:!!document.querySelector('.scene.ob:not(.obreturn),.scene.title')}})()"
async def main():
  errs=[]
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for label,make in (('fox',lambda pg:legacy(pg,'fox')),('owl',lambda pg:legacy(pg,'owl')),('lion',lambda pg:origin_cat(pg,'lion')),('cat',lambda pg:origin_cat(pg,'cat'))):
      pg=await b.new_page(**p.devices['iPhone 13']);pg.on('pageerror',lambda e:errs.append(label+': '+str(e)))
      await pg.add_init_script("window.__loaderr=[];window.addEventListener('error',e=>window.__loaderr.push(String(e.message)))")
      await make(pg)
      before=await pg.evaluate(STATE);saved=await pg.evaluate("!!localStorage.getItem('echo-proto-v1')")
      assert before['home'] and saved,(label,'no saved Echo before reload',before,saved)
      await pg.reload()
      for _ in range(40):   # a real-onboarding save shows the return title (~3 s) before Home; a lost save never reaches Home
        await pg.wait_for_timeout(250)
        if (await pg.evaluate(STATE))['home']:break
      after=await pg.evaluate(STATE);le=await pg.evaluate("window.__loaderr")
      print(label,'before',before,'after',after,'errors',errs+le)
      assert after['home'] and not after['onboarding'],(label,'reload did not land on Home',after)
      assert (after['kind'],after['name'])==(before['kind'],before['name']),(label,'different Echo after reload',before,after)
      assert not errs and not le,(label,errs,le)
      await pg.close()
    await b.close()
  print('reload saved Echo OK')
asyncio.run(main())
