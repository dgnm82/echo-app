# Batch G: Echo It Back v2 (round of 5, band starts, ramp, stickers, tiles + dots, misses ease off with a floor, phrases, soft stop)
# and age-based starting difficulty (9-10 Standard from game 1, 5-6 easy reverts, overrides win, age row = 3 choices), all 3 families.
# Usage: python3 tests/phone_batchg_test.py [url] [outdir]
import asyncio,sys,os,re
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from origin_pick import pick as orpick,nocam, through_invite
from play_menu import play_pick,play_labels  # Wave 3 Play menu: Music / Games / Song Jar
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/';OUT=sys.argv[2] if len(sys.argv)>2 else '/tmp/batchg';os.makedirs(OUT,exist_ok=True)
ok=0;bad=[]
def check(c,m):
  global ok
  if c:ok+=1
  else:bad.append(m);print('FAIL',m)
CLEAN="document.querySelectorAll('.full,.book').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''"
SPY="window.__os=[];const _o=Music.oneShot;Music.oneShot=(n,o)=>{__os.push(n);return _o(n,o)};0"
BUB="((document.getElementById('b')||{}).textContent||'')"
SB="JSON.parse(localStorage.getItem('echo-songbook-v1')||'null')"
PR="(()=>{const b=JSON.parse(localStorage.getItem('echo-songbook-v1')||'null');return b&&b.progress[__echo.state.kidId]})()"
FAMS=[('twitchel','snowleopard','Mrrp',True),('slyte','fox','Awoo',False),('whimber','owl','Hoo-hoo',False)]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required']);errs=[]
    for fam,animal,pfx,full in FAMS:
      if os.environ.get('ONLY') and os.environ['ONLY']!=fam:continue
      ctx=await b.new_context(**p.devices['iPhone 13']);pg=await ctx.new_page();await nocam(pg)
      pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('response',lambda r:r.status>=400 and errs.append('404 '+r.url))
      async def T(sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
      async def pick(label,ms=900):
        c=pg.locator('.choices button',has_text=label).first;await c.click();await pg.wait_for_timeout(ms)
      async def wait(js,ms=8000):
        for _ in range(ms//100):
          if await pg.evaluate(js):return True
          await pg.wait_for_timeout(100)
        return False
      async def tap(steps,ms=140):
        for s_ in steps:await T(f'.eibpad[data-pad="{s_}"]',ms)
      async def answer(mode='same'):   # answer the current tune (whole or phrase by phrase)
        if not await wait("EchoBack.cur&&EchoBack.cur.phase==='child'",25000):return False
        while True:
          a=await pg.evaluate("EchoBack.cur.asked");pads=await pg.evaluate("[...document.querySelectorAll('.eibpad')].map(p=>+p.dataset.pad)")
          if mode=='new':await tap([pads[-1],pads[0],pads[-1],pads[0],pads[-1]]+[pads[0]]*max(0,len(a)-3));return True
          await tap(a);ph=await pg.evaluate("[EchoBack.cur.tune.phrases?EchoBack.cur.tune.phrases.length:0,EchoBack.cur.phraseIdx]")
          if not ph[0] or ph[1]>=ph[0]-1:return True
          if not await wait(f"EchoBack.cur&&EchoBack.cur.phase==='child'&&EchoBack.cur.phraseIdx>{ph[1]}",20000):return False
      async def play_eib(ms=300):
        await pg.evaluate(CLEAN+";__echo.state.napUntil=0;Object.assign(__echo.state.needs,{food:70,rest:90,play:30});__echo.home()");await pg.wait_for_timeout(900);await pg.evaluate(CLEAN)
        await T('#play',500);await play_pick(pg,'Echo It Back',ms);await wait("!!document.querySelector('#eib')",5000)
      await pg.goto(URL);await pg.evaluate("window.__wiped=1;localStorage.clear()");await pg.reload();await pg.wait_for_timeout(600);await T('#obgo',400)
      for _ in range(6):
        if await pg.locator('#obnm').count():break
        await T('.scene.ob',200)
      await pg.fill('#obnm','Mia');await T('#obnext');await T('#obyes');await pg.evaluate("__echo.setBand('9-10')")   # 9-10
      await orpick(pg,animal);await T('#ornext',300);await T('.orchip[data-c=white]',900);await through_invite(pg,'glow')
      await T('#ornm',400);await T('#orkeep',1500)
      for _ in range(150):
        if not await pg.locator('.choices button').count() and await pg.locator('#play').count():break
        if await pg.locator('.choices button').count():
          try:x=pg.locator('.choices button').first;await x.click(timeout=800)
          except Exception:pass
        await pg.wait_for_timeout(200)
      await pg.wait_for_timeout(1500);await pg.evaluate(CLEAN+";CONFIG.ambientMin=999;CONFIG.ambientMax=999");await pg.evaluate(SPY)
      F=await pg.evaluate("__echo.state.kind+'|'+(window.FID?FID():'')");tag=f'[{fam}]'
      check(await pg.evaluate("__echo.state.ageBand")=='9-10',tag+' onboarding age 9-10')
      # ---- 7 (Kai): 9-10 starts Standard in every game from game 1 (no Easy warm-up)
      lv=await pg.evaluate("__echo.levels()");check(set(lv.values())=={'standard'},tag+' 9-10 game 1: every game Standard '+str(lv))
      pr=await pg.evaluate(PR);check(pr and pr['len']==6 and pr['band']=='9-10',tag+' age + Echo It Back length in the per-child store '+str(pr))
      # ---- Echo It Back = Song Highway (Jan 1 music overhaul): opens straight into the song, track picker, pads by music level
      AUTO="""(()=>{const C=EchoBack.cur;if(!C||C.phase!=='highway')return null;const t=C.songTime;let best=null;
        C.chart.forEach(n=>{if(n.state!=='wait')return;if(!best||n.t<best.t)best=n});
        if(!best||best.t-t>0.05)return null;return best.s})()"""
      async def play_until(js,secs=40):
        import time as _t;t0=_t.time()
        while _t.time()-t0<secs:
          if await pg.evaluate(f"(()=>{{try{{return !!({js})}}catch(e){{return false}}}})()"):return True
          s_=await pg.evaluate(AUTO)
          if s_ is not None:await pg.locator(f'#eib .eibpad[data-pad="{s_}"]').first.tap()
          await pg.wait_for_timeout(30)
        return False
      await play_eib()
      check(await wait("EchoBack.cur&&EchoBack.cur.highway&&!!document.querySelector('#eib.sh .sh-canvas')",8000),tag+' Song Highway opens straight into the song (no start tiles)')
      check(not await pg.locator('.eibtiles').count(),tag+' no start tiles')
      check(await pg.evaluate("!!document.querySelector('#shpick')&&!!document.querySelector('#shvibe')"),tag+' track picker and Stage Vibe are shown')
      check(await pg.evaluate("EchoBack.cur.track.kind==='family'&&!!EchoBack.cur.track.classic&&document.querySelector('#shpick .sh-ptitle').textContent===EchoBack.cur.track.title"),tag+' opens on a classic song, named in the pill ('+await pg.evaluate("document.querySelector('#shpick .sh-ptitle').textContent")+')')
      n0=await pg.evaluate("EchoBack.cur.chart.length");check(n0>=6,tag+f' the Song Highway carries the classic song ({n0} notes)')
      pads=await pg.evaluate("[...document.querySelectorAll('#eib .eibpad')].map(p=>+p.dataset.pad)");check(len(pads)>=5 and pads==sorted(pads),tag+f' pads low to high {pads}')
      if full:
        check(await play_until("EchoBack.cur.hits>=2",30),tag+' tapping each color on the glowing line scores hits')
        check(await play_until("!document.getElementById('shbanner').hidden&&/Echo it/.test(document.getElementById('shbanner').textContent)",40),tag+' mid-song Echo Break')
        check(await wait("EchoBack.cur.phase==='child'",15000),tag+' the child gets a turn to echo the hook')
        hook=await pg.evaluate("EchoBack.cur.hook");check(3<=len(hook)<=5,tag+f' the hook is 3-5 notes ({hook})')
        await tap(hook,180)
        check(await wait("EchoBack.cur.breakResult==='same'",6000),tag+' echoing the hook -> matched as same')
        check(await wait("EchoBack.cur.phase==='highway'",8000),tag+' after the Echo Break the highway finale starts')
        await pg.screenshot(path=f'{OUT}/{fam}-g1-highway.png')
        check(await play_until("!!document.querySelector('.g2card.g2music')",60),tag+' the song ends on the shared music end card')
        pr=await pg.evaluate(PR);check(pr['roundsDone']==1,tag+f' a finished song counts as a finished round ({pr})')
        await pg.evaluate("EchoBack.stop()");await T('#quit',1200);check(await wait("!document.getElementById('eib')",8000),tag+' Done -> Home')
        # second play: still straight into the song; the track picker lists the Family Song
        await play_eib()
        check(await wait("EchoBack.cur&&EchoBack.cur.highway",8000) and not await pg.locator('.eibtiles').count(),tag+' second play: straight into the song, no tiles')
        await T('#shpick',300)
        items=await pg.evaluate("[...document.querySelectorAll('#shmenu .sh-mitem')].map(b=>b.textContent)");check(await pg.evaluate("[...document.querySelectorAll('#shmenu .sh-mgroup')].some(g=>g.textContent==='Classic Songs')") and 'Twinkle Twinkle' in items,tag+f' track picker lists the Classic Songs {items}')
        txt=await pg.evaluate("document.querySelector('#shmenu').textContent");check(not re.search(r'\d',txt),tag+' no numbers in the track picker '+txt)
        await pg.screenshot(path=f'{OUT}/{fam}-g2-picker.png')
        await T('#quit',1200)

      # ---- Grown-ups: the age row is 3 direct choices; changing it sets the length up or down (Kai 2) + reset row
      await pg.evaluate(CLEAN+";__echo.home();__echo.pcSettings()");await pg.wait_for_timeout(500)
      ab=await pg.evaluate("[...document.querySelectorAll('.pcagebtn')].map(b=>b.textContent+(b.classList.contains('on')?'*':''))");check(len(ab)==3 and sum(x.endswith('*') for x in ab)==1,tag+' age row = 3 choices '+str(ab))
      await T('.pcagebtn[data-band="7-8"]',400);check((await pg.evaluate(PR))['len']==4 and await pg.evaluate("__echo.state.ageBand")=='7-8',tag+' age -> 7-8: 4 notes')
      lv=await pg.evaluate("__echo.levels()");check(set(lv.values())<={'easy','standard'} and lv['run']=='easy' and lv['stack']=='easy',tag+' 7-8 keeps the Easy warm-up '+str(lv))
      await T('.pcagebtn[data-band="9-10"]',400);check((await pg.evaluate(PR))['len']==6,tag+' age -> 9-10: 6 notes')
      await pg.screenshot(path=f'{OUT}/{fam}-g4-grownups.png')
      await pg.evaluate("(()=>{const b=JSON.parse(localStorage.getItem('echo-songbook-v1'));b.progress[__echo.state.kidId].len=11;localStorage.setItem('echo-songbook-v1',JSON.stringify(b))})()")
      await T('#pceib',400);check((await pg.evaluate(PR))['len']==6,tag+' "Echo It Back length: reset" -> band start')
      # ---- 5 (Kai): 5-6 easy goes back to auto when the child moves up; a dev override stays and wins
      await pg.evaluate(CLEAN+";__echo.state.stackLevel='bigkid';__echo.setBand('5-6')")
      s=await pg.evaluate("['pairsLevel','digLevel','runLevel','catchLevel','stackLevel'].map(k=>__echo.state[k])");check(s==['easy','easy','easy','easy','bigkid'],tag+' 5-6: auto games on Easy, override kept '+str(s))
      await pg.evaluate("__echo.setBand('9-10')");s=await pg.evaluate("['pairsLevel','digLevel','runLevel','catchLevel','stackLevel'].map(k=>__echo.state[k])")
      check(s==['auto','auto','auto','auto','bigkid'],tag+' off 5-6: back to auto (no Easy forever) '+str(s))
      lv=await pg.evaluate("__echo.levels()");check(lv=={'pairs':'standard','dig':'standard','run':'standard','catch':'standard','stack':'bigkid'},tag+' 9-10 Standard, the override wins '+str(lv))
      await pg.evaluate("__echo.state.stackLevel='auto';__echo.state.runLevel='easy';__echo.setBand('7-8')");s=await pg.evaluate("__echo.state.runLevel");check(s=='easy',tag+' a level set by hand is not touched by the band')
      # reduced motion: beads + puff still, no animation
      await pg.evaluate("__echo.state.lowfx=true");await play_eib()
      check(await pg.evaluate("document.querySelector('#gs').classList.contains('eibrm')&&getComputedStyle(document.querySelector('.eibpad')).animationName==='none'"),tag+' reduced motion: pads still')
      await T('#quit',1000)
      await ctx.close()
    await b.close();check(not errs,'no errors/404s '+str(errs[:3]))
  print(f'batchg: {ok} ok, {len(bad)} failed');sys.exit(1 if bad else 0)
asyncio.run(main())
