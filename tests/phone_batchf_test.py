# Batch F: Echo It Back on the phone (decisions 1-5 + the 4 data locks) and the weather cleanup.
# Usage: python3 tests/phone_batchf_test.py [url] [outdir]
import asyncio,sys,os,json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from origin_pick import pick as orpick,nocam, through_invite
from play_menu import play_pick,play_labels  # Wave 3 Play menu: Music / Games / Song Jar
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/';OUT=sys.argv[2] if len(sys.argv)>2 else '/tmp/batchf';os.makedirs(OUT,exist_ok=True)
ok=0;bad=[]
def check(c,m):
  global ok
  if c:ok+=1
  else:bad.append(m);print('FAIL',m)
CLEAN="document.querySelectorAll('.full').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''"
SPY="window.__os=[];const _o=Music.oneShot;Music.oneShot=(n,o)=>{if(!(o&&o.rate===0.5))__os.push(n);return _o(n,o)};0"
BUB="((document.getElementById('b')||{}).textContent||'')"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required']);errs=[]
    ctx=await b.new_context(**p.devices['iPhone 13']);pg=await ctx.new_page();await nocam(pg)
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('response',lambda r:r.status>=400 and errs.append('404 '+r.url))
    # Music School step 2: Ancient Echoes (the shipped songbook) join every round and add the pads a tune needs. This suite checks the
    # Batch F basics, so it plays with an empty songbook (tests/phone_songbook_test.py covers the shipped one).
    async def nosongbook(r):
      resp=await r.fetch();j=await resp.json();j['songbook']={'v':1,'held':[],'slyte':[],'whimber':[],'twitchel':[]};await r.fulfill(response=resp,body=json.dumps(j),headers={**resp.headers,'content-type':'application/json'})
    await pg.route('**/music/tunes.json*',nosongbook)
    async def T(sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
    async def pick(label,ms=900):
      c=pg.locator('.choices button',has_text=label).first;await c.click();await pg.wait_for_timeout(ms)
    async def wait(js,ms=8000):
      for _ in range(ms//100):
        if await pg.evaluate(js):return True
        await pg.wait_for_timeout(100)
      return False
    await pg.goto(URL);await pg.evaluate("window.__wiped=1;localStorage.clear()");await pg.reload();await pg.wait_for_timeout(600);await T('#obgo',400)
    for _ in range(6):
      if await pg.locator('#obnm').count():break
      await T('.scene.ob',200)
    await pg.fill('#obnm','Mia');await T('#obnext');await T('#obyes');await pg.evaluate("__echo.setBand('7-8')")
    await orpick(pg,'snowleopard');await T('#ornext',300);await T('.orchip[data-c=white]',900);await through_invite(pg,'glow')
    await T('#ornm',400);await T('#orkeep',1500)
    for _ in range(150):   # answer the setup talk
      if not await pg.locator('.choices button').count() and await pg.locator('#play').count():break
      if await pg.locator('.choices button').count():
        try:x=pg.locator('.choices button').first;await x.click(timeout=800)
        except Exception:pass
      await pg.wait_for_timeout(200)
    await pg.wait_for_timeout(1500);await pg.evaluate(CLEAN+";CONFIG.ambientMin=999;CONFIG.ambientMax=999;CONFIG.sessionLimits.games=99");await pg.evaluate(SPY)
    # ---------------------------------------------------------------- weather cleanup (twitchel had no need tags, so its rain leaked)
    # Batch H9 brings weather back on purpose (WEATHER_CTX.md: weather_fog is a real pool, lines gated by cond.weather), so only UNGATED lines must stay weather-free
    w=await pg.evaluate("""(()=>{const L=Dialogue.lib,tx=[],wx=c=>{const w=c&&c.cond&&c.cond.weather;return !!w&&w!=='any'};for(const k in L.barks)if(!/^weather_/.test(k))for(const l of L.barks[k])if(!wx(l))tx.push(l.text||'');for(const c of L.conversations)if(!wx(c)&&c.id!=='echo2.shared.weather_imaginary')for(const n of Object.values(c.nodes||{}))tx.push(n.say||'');
      return {rain:tx.filter(t=>/\\b(rain(?!bow)\\w*|puddles?|wind|windy|fog\\w*|drizzl\\w*|breez\\w*)\\b/i.test(t)&&!/Rain is|Pretend|wind chimes|opens above your head|smell lovely/.test(t)),pools:Object.keys(L.barks).filter(k=>/^weather_(drizzle|breezy|rainbow)$/.test(k)),
        nose:tx.filter(t=>/raindrop on my nose/i.test(t)).length,eib:Object.keys(L.barks).filter(k=>k.startsWith('eib_')).length}})()""")
    check(w['nose']==0,'"A raindrop on my nose" is gone');check(not w['pools'],'dead weather pools gone '+str(w['pools']));check(w['eib']==22,f"22 eib_ pools loaded (Batch G adds 10, Ancient Echoes 2) ({w['eib']})")
    check(len(w['rain'])==0,'no rain/wind/fog/puddle lines the Echo says '+str(w['rain'][:3]))
    await pg.evaluate("__echo.state.bond=100;__echo.glow()")
    # Dialogue Phase 2 retired twitchel_snow_talk; the live snow chat is twitchel_weather_snow, gated by the Echo's snow weather (not the Dec-Feb season var)
    s=await pg.evaluate("[Dialogue.ctx().vars.season,Dialogue.ctx().weather,Dialogue.lib.conversations.some(c=>c.id==='twitchel_weather_snow'),Dialogue.eligible('idle').some(c=>c.id==='twitchel_weather_snow')]")
    import datetime;winter=datetime.date.today().month in (12,1,2)
    check(s[0]==('snow' if winter else 'none'),'season var follows snowSeason() '+str(s))
    check(s[2] and s[3]==(s[1]=='snow'),'the live snow chat is offered exactly when the weather is snow '+str(s))
    sn=await pg.evaluate("(()=>{const S=__echo.state,w0=S.weatherOverride;S.weatherOverride='snow';const r=Dialogue.eligible('idle').some(c=>c.id==='twitchel_weather_snow');if(w0==null)delete S.weatherOverride;else S.weatherOverride=w0;Dialogue.ctx();return r})()")
    check(sn,'with snow weather the live snow chat is offered')
    s2=await pg.evaluate("(()=>{const S=__echo.state,d=new Date();const j=new Date(d.getFullYear()+(d.getMonth()>1?1:0),0,15,12);S.clockOffset=j-Date.now();const w0=S.weatherOverride;S.weatherOverride='snow';const r=[Dialogue.ctx().vars.season,Dialogue.eligible('idle').some(c=>c.id==='twitchel_weather_snow')];S.clockOffset=0;if(w0==null)delete S.weatherOverride;else S.weatherOverride=w0;Dialogue.ctx();return r})()")
    check(s2==['snow',True],'in January the snow chat is back '+str(s2))
    # ---------------------------------------------------------------- Play list entry, always open (decision 4)
    await pg.evaluate(CLEAN+";__echo.state.napUntil=0;Object.assign(__echo.state.needs,{food:70,rest:90,play:30});__echo.home()");await pg.wait_for_timeout(900);await pg.evaluate(CLEAN)
    await T('#play',500);L=await pg.evaluate("[...document.querySelectorAll('.choices button')].map(b=>b.textContent)");check(any('Music' in l for l in L),'Echo It Back reachable from the Play menu (Music) '+str(L))
    await pg.evaluate("__os.length=0");b0=await pg.evaluate("__echo.state.bond");await play_pick(pg,'Echo It Back',300)
    check(await wait("!!document.querySelector('#gs.eibgame #eib .eibpads')",5000),'game screen')
    pl=await pg.evaluate("(()=>{for(const o of [window.Music,window.Sound])if(o&&typeof o.playing==='function')return o.playing()||null;return null})()");check(pl is None,'no game loop under the tune '+str(pl))
    pads=await pg.evaluate("[...document.querySelectorAll('.eibpad')].map(p=>p.dataset.pad)");check(pads==['0','1','2','4','5'],'T2: 5 pads do re mi sol la '+str(pads))
    st=await pg.evaluate("[...document.querySelectorAll('.eibpad')].map(p=>Math.round(p.getBoundingClientRect().bottom))");check(len(set(st))==1 and pads==sorted(pads,key=float),'Nov 3 (LIST #1): one even row, low to high left to right (the old staircase is gone) '+str(st))
    # Song Highway (Jan 1 music overhaul): notes stream down the lanes; halfway the Echo Break asks the child to echo a hook by ear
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
    check(await wait("EchoBack.cur&&EchoBack.cur.highway&&document.querySelector('#eib.sh .sh-canvas')",12000),'Song Highway opens')
    check(await pg.evaluate("!!document.querySelector('#shpick')&&!!document.querySelector('#shvibe')"),'track picker and Stage Vibe are shown')
    check(await wait("EchoBack.cur.phase==='highway'",8000),'the song starts');n_echo=await pg.evaluate("__os.filter(x=>/^notes\/twitchel_/.test(x)).length")
    tune=await pg.evaluate("EchoBack.cur.tune");nc=await pg.evaluate("EchoBack.cur.chart.length");check(nc>=6 and n_echo>=1,f'v2: Song Highway plays a classic song ({nc} highway notes, {len(tune["n"])} in the tune; {n_echo} one-shots)')
    names=await pg.evaluate("EchoBack.cur.tune.n.map(x=>EchoBack.nameOf('twitchel',EchoBack.step(x)))");check(all(x in ('f4','g4','a4','c5','d5') for x in names),'twitchel F pentatonic '+str(names))
    await pg.screenshot(path=f'{OUT}/f1-your-turn.png')
    check(await play_until("EchoBack.cur.hits>=2",30),'tapping each color on the glowing line scores hits')
    await pg.screenshot(path=f'{OUT}/f2-same.png')
    check(await play_until("!document.getElementById('shbanner').hidden&&/Echo it/.test(document.getElementById('shbanner').textContent)",40),'mid-song Echo Break: "Your turn! Echo it!"')
    check(await wait("EchoBack.cur.phase==='child'",15000),'the child gets a turn to echo the hook');hook=await pg.evaluate("EchoBack.cur.hook")
    check(3<=len(hook)<=5,f'the hook is 3-5 notes ({hook})')
    for s_ in hook:await T(f'.eibpad[data-pad="{s_}"]',180)
    check(await wait("EchoBack.cur.breakResult!==null",6000) and await pg.evaluate("EchoBack.cur.breakResult")=='same','echoing the hook -> matched as same')
    check(await wait("EchoBack.cur.phase==='highway'",8000),'after the Echo Break the highway finale starts')
    check(await pg.evaluate("__echo.state.bond")==b0,'v2: no bond mid-song (bond comes with a finished round)')
    sb=await pg.evaluate("JSON.parse(localStorage.getItem('echo-songbook-v1'))");check(sb and sb['v']==3 and list(sb['progress'].values())[0]['len']==4 and list(sb['progress'].values())[0]['band']=='7-8','v3 songbook holds per-child progress + age '+str(sb and sb.get('progress')))
    # multi-finger: two pointers at once, and a slide from one pad onto the next
    await pg.evaluate("__os.length=0")
    mf=await pg.evaluate("""(()=>{const P=[...document.querySelectorAll('.eibpad')],c=e=>{const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]};
      const ev=(t,el,id,xy)=>{const [x,y]=xy||c(el);(t==='pointerdown'?el:window).dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch',isPrimary:id===1}))};
      ev('pointerdown',P[0],1);ev('pointerdown',P[2],2);const both=P[0].classList.contains('on')&&P[2].classList.contains('on');
      ev('pointermove',P[2],2,c(P[3]));const slid=P[3].classList.contains('on');ev('pointerup',P[0],1);ev('pointerup',P[3],2);
      return {both,slid,live:EchoBack.cur.input.live.size,os:__os.slice()}})()""")
    check(mf['both'],'two fingers light two pads');check(mf['slid'],'slide onto the next pad plays it');check(mf['live']==0,'all pointers released');check(len(mf['os'])>=3,'notes from 2 fingers + slide '+str(mf['os']))
    # no fail state: letting notes pass never ends the song early
    await play_until("!EchoBack.cur||EchoBack.cur.phase==='done'||!!document.querySelector('.g2card')",60)
    check(await wait("!!document.querySelector('.g2card.g2music')",8000),'the song reaches its finale and the end card')
    check(await pg.evaluate("!!document.querySelector('.g2card.g2music')"),'Song Highway ends on the shared music end card')
    await pg.evaluate("EchoBack.stop()");await T('#quit',1500);check(await pg.evaluate("!document.getElementById('eib')&&!EchoBack.cur"),'Done -> home, stopped')
    check(await pg.evaluate("(__echo.state.gameCounts||{}).eib")>=1,'game counted as eib')
    # T4: 8 pads, long-short rhythm shown; reduced motion
    await pg.evaluate(CLEAN+";__echo.state.bond=400;__echo.glow();__echo.state.lowfx=true;__echo.home()");await pg.wait_for_timeout(900);await pg.evaluate(CLEAN)
    await T('#play',500);await play_pick(pg,'Echo It Back',300)
    await wait("EchoBack.cur&&EchoBack.cur.highway",15000)
    pads=await pg.evaluate("[...document.querySelectorAll('.eibpad')].map(p=>p.dataset.pad)");check(len(pads)>=8 and set(['0','1','2','4','5','7','8','9'])<=set(pads),'T4: 8 pads, plus any note a classic song needs '+str(pads))
    check(await pg.evaluate("document.querySelector('#gs').classList.contains('eibrm')&&getComputedStyle(document.querySelector('.eibpad')).animationName==='none'"),'reduced motion: no pad bob')
    wide=await pg.evaluate("EchoBack.tunesFor('twitchel',4).some(u=>u.n.some(x=>x[2]===18))");check(wide,'T4 tunes carry long-short')
    fits=await pg.evaluate("(()=>{const r=document.querySelector('.eibpads').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})()");check(fits,'8 pads fit the phone width')
    await pg.screenshot(path=f'{OUT}/f3-t4-pads.png');await T('#quit',1200)
    # the one Echo-started invite: a note chip, tap = play; never a second one in the session
    await pg.evaluate(CLEAN+";__echo.state.lowfx=false;Object.assign(__echo.state.needs,{food:70,rest:90,play:30});__echo.home()");await pg.wait_for_timeout(900);await pg.evaluate(CLEAN)
    await pg.wait_for_timeout(6000);await pg.evaluate(CLEAN+";__echo.home()");await pg.wait_for_timeout(1500);await pg.evaluate(CLEAN)   # let the bond-ups from bond 400 finish first
    for _ in range(40):
      if not await pg.evaluate("!!document.querySelector('.bondup')"):break
      await pg.evaluate("document.querySelectorAll('.bondup').forEach(x=>x.click())");await pg.wait_for_timeout(500)
    await pg.evaluate("document.querySelectorAll('.bondup').forEach(x=>x.remove())")
    await pg.evaluate("window.__r=Math.random;Math.random=()=>0.19;__echo.sess().ambient=Math.max(__echo.sess().ambient||0,1);CONFIG.ambientMin=1;CONFIG.ambientMax=1.2;__echo.home();document.getElementById('b').style.display='none'")
    got=await wait("!!document.querySelector('.eibinv')",15000);check(got,'invite chip appears');t=await pg.evaluate(BUB);check('Tap the note' in t,'invite line '+t)
    top=await pg.evaluate("(()=>{const b=document.querySelector('.eibinv');if(!b)return false;const r=b.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b})()")
    check(top,'the chip is on top and tappable');await pg.screenshot(path=f'{OUT}/f4-invite.png')
    if got:
      await pg.evaluate("document.querySelector('.eibinv')&&document.querySelector('.eibinv').click()");await pg.wait_for_timeout(800)
      check(await pg.evaluate("!!document.getElementById('eib')"),'tapping the chip starts Echo It Back');await T('#quit',1200)
    await pg.evaluate(CLEAN+";__echo.home()");await pg.wait_for_timeout(8000);check(await pg.evaluate("!document.querySelector('.eibinv')"),'no second invite this session')
    await pg.evaluate("Math.random=__r;CONFIG.ambientMin=999;CONFIG.ambientMax=999")
    f=await pg.evaluate("(()=>{const h=document.querySelector('#cr').parentNode;EchoBack.data.timing.invite_fade_ms=800;const b=EchoBack.invite(h,()=>{});return !!b})()");await pg.wait_for_timeout(1700)
    check(f and await pg.evaluate("!document.querySelector('.eibinv')"),'an ignored invite fades on its own')
    await b.close();check(not errs,'no errors/404s '+str(errs[:3]))
  print(f'{ok}/{ok+len(bad)} batch F checks passed');sys.exit(1 if bad else 0)
asyncio.run(main())
