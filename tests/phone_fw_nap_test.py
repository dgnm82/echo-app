# Farewell session-day counting must not depend on the Echo being awake: a session that opens onto a nap (Bye for now / Rest, napUntil in
# the future) still counts its day, once, and the Echo stays asleep. (home(true) used to return into the sleep branch before fwSession().)
# Usage: python3 tests/phone_fw_nap_test.py [url]
import asyncio,sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
SETUP="""(()=>{CONFIG.ambientMin=999;CONFIG.ambientMax=999;const S=__echo.state,f=__echo.fw.s;S.bond=500;
  const t=new Date(Date.now()+(S.clockOffset||0));t.setHours(11,0,0,0);S.clockOffset=t.getTime()-Date.now();
  f.state='grace';f.askedDay=new Date(Date.now()+S.clockOffset).toDateString();f.graceDays=[];f.list=[];__echo.home()})()"""
NEXTDAY_NAP="""(()=>{const S=__echo.state;S.clockOffset+=864e5;S.napUntil=Date.now()+S.clockOffset+6e5;__echo.home(true);
  return {days:__echo.fw.s.graceDays.length,state:__echo.fw.s.state,asleep:S.napUntil>Date.now()+S.clockOffset}})()"""
async def main():
  errs=[]
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=await b.new_page(**p.devices['iPhone 13']);pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-nosetup','talk')");await pg.reload();await pg.wait_for_timeout(700)
    await pg.fill('#nick','Dani');await pg.click('#go');await pg.wait_for_timeout(500);await pg.click('#bush');await pg.wait_for_timeout(3600)
    await pg.evaluate(SETUP)
    r=await pg.evaluate(NEXTDAY_NAP);print('nap session, day 1:',r);assert r=={'days':1,'state':'grace','asleep':True},r
    r=await pg.evaluate("(()=>{__echo.home(true);return __echo.fw.s.graceDays.length})()");print('second nap open, same day:',r);assert r==1,'a day counts once'
    r=await pg.evaluate(NEXTDAY_NAP);print('nap session, day 2:',r);assert r['days']==2 and r['asleep']
    await pg.evaluate("__echo.state.napUntil=0");r=await pg.evaluate("(()=>{__echo.state.clockOffset+=864e5;__echo.home(true);return __echo.fw.s.graceDays.length})()");assert r==3,r
    r=await pg.evaluate("(()=>{__echo.state.clockOffset+=864e5;__echo.state.napUntil=Date.now()+__echo.state.clockOffset+6e5;__echo.home(true);return [__echo.fw.s.state,__echo.fw.s.graceDays.length]})()");print('day 4 asleep:',r);assert r==['walking',4],r
    await b.close()
  print('ERR',errs);assert not errs;print('fw nap day counting OK')
asyncio.run(main())
