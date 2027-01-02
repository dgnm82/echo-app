# LIST2 web batch (Nov 1): #3 Echo It Back rows (> 4 notes = two even rows, phone + 240x320 device), #7 clouds behind the den foreground,
# #9 "sitting together" label lifted off the bottom edge, #5 Pairs by sound (alike faces / sound-only cards), #10 no "bond" on screen.
# Usage: python3 tests/phone_list2_test.py [url] [screenshot dir]
import asyncio,sys,os
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from origin_pick import pick as orpick,nocam, through_invite
from play_menu import play_pick,play_labels,pairs_board  # Wave 3 Play menu: Music / Games / Song Jar
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/';OUT=sys.argv[2] if len(sys.argv)>2 else '/tmp/list2';os.makedirs(OUT,exist_ok=True)
CLEAN="document.querySelectorAll('.full,.book,.panel').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''"
DEVICE=dict(viewport={'width':240,'height':320},device_scale_factor=1,has_touch=True,is_mobile=True)
ok=0;bad=[]
def check(c,m):
  global ok
  if c:ok+=1
  else:bad.append(m);print('FAIL',m)
VR="""(sel)=>{const sc=document.getElementById('screen').getBoundingClientRect(),z=sc.width/180;return [...document.querySelectorAll(sel)].map(e=>{const b=e.getBoundingClientRect();return [(b.left-sc.left)/z,(b.top-sc.top)/z,(b.right-sc.left)/z,(b.bottom-sc.top)/z].map(v=>Math.round(v*10)/10)})}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required']);errs=[]
    for name,co in (('phone',p.devices['iPhone 13']),('device',DEVICE)):
      if os.environ.get('ONLY') and os.environ['ONLY']!=name:continue
      ctx=await b.new_context(**co);pg=await ctx.new_page();await nocam(pg)
      pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('response',lambda r:r.status>=400 and errs.append('404 '+r.url))
      async def T(sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
      async def wait(js,ms=8000):
        for _ in range(ms//100):
          if await pg.evaluate(js):return True
          await pg.wait_for_timeout(100)
        return False
      async def home():
        await pg.evaluate(CLEAN+";if(window.EchoBack)EchoBack.stop();__echo.state.napUntil=0;Object.assign(__echo.state.needs,{food:70,rest:90,play:30,comfort:60});__echo.home()");await pg.wait_for_timeout(900);await pg.evaluate(CLEAN)
      await pg.goto(URL);await pg.evaluate("localStorage.clear()");await pg.reload();await pg.wait_for_timeout(600);await T('#obgo',400)
      for _ in range(6):
        if await pg.locator('#obnm').count():break
        await T('.scene.ob',200)
      await pg.fill('#obnm','Mia');await T('#obnext');await T('#obyes');await pg.evaluate("__echo.setBand('9-10')")   # 9-10: Echo It Back starts at 6 notes
      await orpick(pg,'fox');await T('#ornext',300);await T('.orchip[data-c=white]',900);await through_invite(pg,'glow')
      await T('#ornm',400);await T('#orkeep',1500)
      for _ in range(150):
        if not await pg.locator('.choices button').count() and await pg.locator('#play').count():break
        if await pg.locator('.choices button').count():
          try:x=pg.locator('.choices button').first;await x.click(timeout=800)
          except Exception:pass
        await pg.wait_for_timeout(200)
      await pg.wait_for_timeout(1200);await pg.evaluate("CONFIG.ambientMin=999;CONFIG.ambientMax=999");await home()
      tag=f'[{name}]'
      # ---- #3 Echo It Back = Song Highway (Jan 1 music overhaul): the lanes carry the song below the Echo, pads in one even row at the bottom
      for ln in (6,8):
        await home()
        if ln==8:await pg.evaluate("(()=>{const b=JSON.parse(localStorage.getItem('echo-songbook-v1'));b.progress[__echo.state.kidId].len=8;localStorage.setItem('echo-songbook-v1',JSON.stringify(b))})()")
        await T('#play',500);await play_pick(pg,'Echo It Back')
        check(await wait("EchoBack.cur&&EchoBack.cur.highway&&!!document.querySelector('.sh-canvas')",25000),tag+f' EIB {ln}: Song Highway opens')
        await pg.wait_for_timeout(3200)
        n=await pg.evaluate("EchoBack.cur.chart.length");check(n>=6,tag+f' EIB {ln}: the Song Highway carries the song ({n} notes)')
        g=await pg.evaluate("""(()=>{const cv=document.querySelector('.sh-canvas').getBoundingClientRect(),cr=document.getElementById('cr').getBoundingClientRect(),gs=document.getElementById('gs').getBoundingClientRect();
          const pads=[...document.querySelectorAll('#eib .eibpad')].map(p=>p.getBoundingClientRect());
          return {cvTop:cv.top,cvBot:cv.bottom,crBot:cr.bottom,crTop:cr.top,padTops:[...new Set(pads.map(p=>Math.round(p.top)))],padTop:Math.min(...pads.map(p=>p.top)),
            padsIn:pads.every(p=>p.left>=-0.5&&p.right<=innerWidth+0.5&&p.bottom<=innerHeight+0.5),cvIn:cv.left>=-0.5&&cv.right<=innerWidth+0.5,bubBot:document.getElementById('b').getBoundingClientRect().bottom}})()""")
        check(g['cvTop']>=g['crBot']-40,tag+f' EIB {ln}: the highway starts below the Echo ({g["cvTop"]:.0f} vs {g["crBot"]:.0f})')
        check(g['crTop']>=g['bubBot']-2,tag+f' EIB {ln}: the speech bubble stays clear of the Echo ({g["crTop"]:.0f} vs {g["bubBot"]:.0f})')
        check(len(g['padTops'])==1 and g['padsIn'] and g['cvIn'],tag+f' EIB {ln}: pads in one even row, highway and pads inside the screen {g["padTops"]}')
        check(g['padTop']>=g['cvBot']-2,tag+f' EIB {ln}: pads sit below the highway')
        await pg.screenshot(path=f'{OUT}/item3_eib_{ln}notes_{name}.png')
        await pg.evaluate("EchoBack.stop()")
      # 4 notes stay on one row (pure rule)
      check(await pg.evaluate("[3,4,5,6,7,8,16].map(n=>EchoBack._pure.rowCols(n)).join()")=='3,4,3,3,4,4,8',tag+' rowCols rule')
      # ---- #7 clouds: a cloudy sky lives inside the den, right above L0 and under L1 (vista), L2 (trees + props), L3 and the Echo
      await pg.evaluate("__echo.state.weatherOverride='cloudy'");await home();await pg.wait_for_timeout(600)
      cl=await pg.evaluate("""(()=>{const c=document.querySelector('canvas.wx-layer');if(!c)return null;const w=c.closest('.den-wrap'),z=+getComputedStyle(c).zIndex,zz=s=>{const e=document.querySelector(s);return e?+getComputedStyle(e).zIndex:null};
        const sc=w&&w.classList.contains('den-scenery');const cr=document.getElementById('cr');
        return {inDen:!!w,sc:!!sc,prev:c.previousElementSibling&&c.previousElementSibling.dataset.layer,z,l0:zz('.den-l0'),l1:sc?zz('.den-f2'):zz('.den-l1'),l2:sc?zz('.den-f3'):zz('.den-l2'),wrapZ:w?+getComputedStyle(w).zIndex:null,cr:+getComputedStyle(cr).zIndex}})()""")
      check(cl and cl['inDen'] and cl['prev']=='L0' and cl['l0']<cl['z']<cl['l1']<cl['l2'] and cl['wrapZ']<cl['cr'],tag+f' clouds behind tree/props/Echo {cl}')
      await pg.screenshot(path=f'{OUT}/item7_clouds_{name}.png')
      await pg.evaluate("__echo.state.weatherOverride='rain'");await home();check(await pg.evaluate("(()=>{const c=document.querySelector('canvas.wx-layer');return !!c&&!c.closest('.den-wrap')})()"),tag+' rain still falls in front')
      await pg.evaluate("__echo.state.weatherOverride='off'");await home()
      # ---- #9 sitting together: label lifted clear of the bottom edge
      for _ in range(30):
        await pg.evaluate(CLEAN);await T('#comfort',350)
        if await pg.locator('.choices button',has_text='Sit').count():break
      c=pg.locator('.choices button',has_text='Sit').first;await c.click()
      check(await wait("!!document.querySelector('.choices.sitting')",3000),tag+' sitting together shown');await pg.wait_for_timeout(700)   # after the slide-up
      h=(await pg.evaluate(VR,'.choices.sitting .hint'))[0];print(tag,'sit label',h,await pg.evaluate("(()=>{const o=document.getElementById('overlay');return [o.getBoundingClientRect().toJSON(),document.getElementById('screen').getBoundingClientRect().toJSON(),o.innerHTML.slice(0,200),scrollY]})()"))
      sh=await pg.evaluate("document.getElementById('screen').offsetHeight")   # virtual height of the screen: 320 + ext rows on tall phones (step 3: the overlay sits on the real bottom edge)
      check(sh-h[3]>=8,tag+f' sit label >= 8 px above the bottom edge ({sh-h[3]})')
      await pg.screenshot(path=f'{OUT}/item9_sitting_{name}.png')
      await pg.wait_for_timeout(8500);await home()
      # ---- #10 no "bond" on screen: How am I? panel, Memory Book, top badge label
      await T('#bond',400);txt=await pg.evaluate("document.querySelector('.howpanel').innerText");check('bond' not in txt.lower() and 'Song' in txt,tag+' How am I? panel: '+txt.replace('\n',' '))
      lab=await pg.evaluate("document.getElementById('bond').getAttribute('aria-label')");check('bond' not in lab.lower() and lab=='How am I?',tag+' badge label '+lab)   # Cohesion P1: the heart meter opens How am I?
      await home()
      if name=='phone':
        # ---- #5 Pairs by sound: the Listen! round (Wave 4 replaced the old alike / sound-only stages); an open card is the note card, a pair shows its picture
        await pg.evaluate("window.__os=[];const _o=Music.oneShot;Music.oneShot=(n,o)=>{__os.push(n);return _o(n,o)};0")
        for st,face in (('listen','listen'),):
          await pg.evaluate(f"Object.assign(__echo.state.pairs=__echo.state.pairs||{{games:3,slow:0,boards:3}},{{games:3,stage:'{st}',good:0,bad:0,clean:0}})");await home()
          for _ in range(8):
            await pg.evaluate(CLEAN);await T('#play',500)
            if any('Pairs' in l for l in await play_labels(pg)):break
            print(tag,'picker',await pg.evaluate("[...document.querySelectorAll('.choices button')].map(b=>b.textContent).join('|')"));await home()
          await play_pick(pg,'Pairs');await pairs_board(pg,'listen');await wait("!!window.__mem&&!!document.getElementById('mg')",5000)
          check(await pg.evaluate("__mem.mode")==st and await pg.evaluate("document.getElementById('gs').classList.contains('mem-'+__mem.morph.face)"),tag+f' pairs stage {st} board')
          await pg.evaluate("__os.length=0");i0=0;j=await pg.evaluate("(()=>{const c=__mem.cards;return c.findIndex((x,k)=>k>0&&x.item!==c[0].item)})()")
          await pg.evaluate("__memTap(0)");await pg.wait_for_timeout(450)
          f=await pg.evaluate("(()=>{const b=document.querySelectorAll('.mcardbtn')[0];return {bg:b.style.backgroundImage,note:!!b.querySelector('.mnote'),listen:b.classList.contains('listen-face'),label:b.getAttribute('aria-label')}})()")
          check(f['note'] and f['listen'] and 'png' not in f['bg'] and f['label']=='Musical note card',tag+f' Listen!: open card is the note card, no picture peeking {f}')
          n1=await pg.evaluate("__os.filter(n=>n.startsWith('notes/')).length");check(n1>=1,tag+f' the card sings its own sound ({n1} notes)')
          await pg.screenshot(path=f'{OUT}/item5_pairs_listen_{name}.png')
          pj=await pg.evaluate("MemoryEngine.partner(__mem,0)");await pg.evaluate(f"__memTap({pj})");await pg.wait_for_timeout(500)
          g=await pg.evaluate(f"document.querySelectorAll('.mcardbtn')[{pj}].style.backgroundImage");check('_glow' in g,tag+f' a pair shows its glowing picture ({g})')
          await pg.evaluate("document.getElementById('quit').click()");await pg.wait_for_timeout(600)
      await ctx.close()
    print('ERRORS',errs);check(not errs,'no page errors / 404s '+str(errs[:3]))
    await b.close()
  print(f'list2: {ok} ok, {len(bad)} failed');sys.exit(1 if bad else 0)
asyncio.run(main())
