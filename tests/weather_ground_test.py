# Focused check for the weather visual upgrade: clear-day clouds are replaced in cloudy/rain/storm,
# puddles and snow cover linger after the weather clears, and clear on a fresh app reopen.
import asyncio,sys,json
sys.path.insert(0,'/workspace/echo-app-weather-upgrade/tests')
from playwright.async_api import async_playwright
from origin_pick import nocam, pick as orpick, through_invite
URL='http://127.0.0.1:8795/'
CLEAN="document.querySelectorAll('.full,.book,.panel').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''"
fails=[]
def check(ok,msg):
    print(('PASS ' if ok else 'FAIL ')+msg)
    if not ok: fails.append(msg)
async def onboarding(pg):
    async def T(sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
    await pg.goto(URL);await pg.evaluate("localStorage.clear()");await pg.reload();await pg.wait_for_timeout(600);await T('#obgo',400)
    for _ in range(6):
      if await pg.locator('#obnm').count():break
      await T('.scene.ob',200)
    await pg.fill('#obnm','Mia');await T('#obnext');await T('#obyes');await pg.evaluate("__echo.setBand('9-10')")
    await orpick(pg,'fox');await T('#ornext',300);await T('.orchip[data-c=white]',900);await through_invite(pg,'glow')
    await T('#ornm',400);await T('#orkeep',1500)
    for _ in range(150):
      if not await pg.locator('.choices button').count() and await pg.locator('#play').count():break
      if await pg.locator('.choices button').count(): await pg.locator('.choices button').first.click()
      await pg.wait_for_timeout(300)
STATE="""(()=>{const w=document.querySelector('.den-wrap');const far=w&&[...w.querySelectorAll('.den-plane')].find(p=>/L1_far|L1_clouds/.test(p.dataset.wxbg||p.style.backgroundImage||''));
  const g=document.querySelector('canvas.wx-ground');let painted=0;if(g){const D=g.getContext('2d').getImageData(0,0,196,336).data;for(let i=3;i<D.length;i+=4)if(D[i]>20)painted++}
  const fl=document.querySelector('#sc>canvas.wx-layer');let flakes=0;if(fl&&/snow/.test(fl.className)){const D=fl.getContext('2d').getImageData(0,0,196,336).data;for(let i=3;i<D.length;i+=4)if(D[i]>20)flakes++}
  return {wx:document.getElementById('sc').dataset.weather,ground:WEATHER.ground(),painted,flakes,farBg:far?(far.style.backgroundImage||'').slice(0,40):null,cloudless:!!(far&&far.dataset.wxbg),noclouds:document.querySelectorAll('.wx-noclouds').length,
    clouds:[...document.querySelectorAll('canvas.wx-clouds')].map(c=>c.className),rec:localStorage.getItem('echo-weather-ground-v1')}})()"""
async def setwx(pg,st,wait=2600):
    await pg.evaluate(f"__echo.state.weatherOverride='{st}';WEATHER.instant=false;__echo.home()");await pg.wait_for_timeout(wait);await pg.evaluate(CLEAN)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True)
    pg=await ctx.new_page();await nocam(pg)
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await onboarding(pg)
    await setwx(pg,'clear',1200)
    s=await pg.evaluate(STATE);check(not s['cloudless'] and s['ground'] is None,'clear day keeps its own clouds '+json.dumps(s))
    for st in ['cloudy','rain','storm']:
        await setwx(pg,st)
        s=await pg.evaluate(STATE)
        check(s['cloudless'] and s['noclouds']==0 and any(st in c for c in s['clouds']),f'{st}: clear-day clouds replaced by crafted weather clouds '+json.dumps(s))
        if st in ('rain','storm'):check(s['ground']=='puddles' and s['painted']>50,f'{st}: puddles on the meadow '+json.dumps(s))
    # transition is gradual: right after switching, the new sky wash is mid-fade
    await pg.evaluate("__echo.state.weatherOverride='cloudy';__echo.home()")
    await pg.wait_for_timeout(300)
    ops=await pg.evaluate("[...document.querySelectorAll('canvas.wx-sky')].map(c=>+getComputedStyle(c).opacity)")
    await pg.wait_for_timeout(2400)
    ops2=await pg.evaluate("[...document.querySelectorAll('canvas.wx-sky')].map(c=>+getComputedStyle(c).opacity)")
    check(any(o<0.95 for o in ops) and all(o>0.99 for o in ops2),f'weather change crossfades {ops} -> {ops2}')
    await pg.evaluate(CLEAN)
    # snow, then clear: snow stays on the ground, no falling flakes
    await setwx(pg,'snow')
    s=await pg.evaluate(STATE);check(s['ground']=='snow' and s['painted']>2000 and s['flakes']>0,'snow: snow cover + falling flakes '+json.dumps(s))
    await setwx(pg,'clear')
    s=await pg.evaluate(STATE);check(s['wx']=='clear' and s['ground']=='snow' and s['painted']>2000 and s['flakes']==0 and not s['cloudless'],'snow -> clear: snow lingers, no flakes, clear sky '+json.dumps(s))
    saved=await pg.evaluate("JSON.stringify(Object.fromEntries(Object.entries(localStorage)))")
    # fresh reopen (new browser session, same saved data)
    ctx2=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True)
    pg2=await ctx2.new_page();await nocam(pg2)
    await pg2.add_init_script("(()=>{const d="+saved+";if(!sessionStorage.getItem('wxseeded')){for(const k in d)localStorage.setItem(k,d[k]);sessionStorage.setItem('wxseeded','1')}})()")
    await pg2.goto(URL);await pg2.wait_for_timeout(2500)
    for _ in range(40):
      if await pg2.locator('#play').count():break
      if await pg2.locator('.choices button').count(): await pg2.locator('.choices button').first.click()
      await pg2.wait_for_timeout(300)
    await pg2.evaluate("__echo.state.weatherOverride='clear';__echo.home()");await pg2.wait_for_timeout(1500)
    s=await pg2.evaluate(STATE);check(s['ground'] is None and s['painted']==0,'fresh reopen after snow: snow melted '+json.dumps(s))
    await ctx2.close()
    # rain, then clear: puddles linger, calm
    await setwx(pg,'rain')
    await setwx(pg,'clear')
    s=await pg.evaluate(STATE);check(s['wx']=='clear' and s['ground']=='puddles' and s['painted']>50,'rain -> clear: puddles linger '+json.dumps(s))
    saved=await pg.evaluate("JSON.stringify(Object.fromEntries(Object.entries(localStorage)))")
    ctx3=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True,is_mobile=True)
    pg3=await ctx3.new_page();await nocam(pg3)
    await pg3.add_init_script("(()=>{const d="+saved+";if(!sessionStorage.getItem('wxseeded')){for(const k in d)localStorage.setItem(k,d[k]);sessionStorage.setItem('wxseeded','1')}})()")
    await pg3.goto(URL);await pg3.wait_for_timeout(2500)
    for _ in range(40):
      if await pg3.locator('#play').count():break
      if await pg3.locator('.choices button').count(): await pg3.locator('.choices button').first.click()
      await pg3.wait_for_timeout(300)
    await pg3.evaluate("__echo.state.weatherOverride='clear';__echo.home()");await pg3.wait_for_timeout(1500)
    s=await pg3.evaluate(STATE);check(s['ground'] is None and s['painted']==0,'fresh reopen after rain: puddles dried '+json.dumps(s))
    check(not errs,'no page errors '+str(errs))
    print('FAILED' if fails else 'ALL PASS', len(fails))
    await b.close()
asyncio.run(main())
