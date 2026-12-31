#!/usr/bin/env python3
# Cohesion Phase 3 (Dec 26, 2026): reset and polish. Every Phase 3 deliverable at 375x667, 390x844 and 430x932, 0 console errors, 0 404s.
#   1 first-Echo opening cutscene: 3 illustrated beats (wild creatures + notes, notes gather into an Echo, the Echo arrives), tap-through
#     and Skip both reach the name screen; Echo #2+ never sees it
#   2 audible "Our song": 5 named stages (no "Full song"), the song grows with the child's saved / found tunes, "Hear our song" on the
#     "Our song grew!" celebration, "Our song" card + Play in Memory Book -> Music, farewell finale plays the full "Our song"
#   3 games stay unlocked per child: games unlocked on Echo #1 stay in the Play menu on Echo #2 at bond 0
#   4 Echo #2+ arrival: skips the glow-colour strip, "Your music came with you!" plays a saved tune, no beginner care tip, no forced
#     "where I came from" chat
# Usage: python3 tests/phone_cohesion_p3_test.py [WxH ...] [--shots DIR]   (serves this worktree on a fresh port, COH3_PORT, default 8793)
import asyncio,os,sys,re,threading,http.server,socketserver
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,os.path.join(ROOT,'tests'))
from playwright.async_api import async_playwright
from origin_pick import pick,through_invite,nocam
PORT=int(os.environ.get('COH3_PORT','8793'));URL=f'http://127.0.0.1:{PORT}/index.html'
SHOTS=sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else None
SIZES=[tuple(map(int,a.split('x'))) for a in sys.argv[1:] if re.fullmatch(r'\d+x\d+',a)] or [(375,667),(390,844),(430,932)]
bad=[];n=[0]
def check(c,m):
  n[0]+=1
  if not c:bad.append(m);print('FAIL',m)
BANNED=re.compile(r'\bbond\b|secret song|undefined|big-kid|little-kid|big kid|little kid|\beasy\b',re.I)
NAMES={1:'Little song',2:'First notes',3:'Song growing',4:'Song in bloom',5:'Ready to sing'}
class H(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k):super().__init__(*a,directory=ROOT,**k)
  def log_message(s,*a):pass
class RS(socketserver.ThreadingMixIn,socketserver.TCPServer):allow_reuse_address=True;daemon_threads=True
async def T(pg,sel,ms=300):
  await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms=8000):
  for _ in range(ms//100):
    try:
      if await pg.evaluate(f"!!({js})"):return True
    except Exception:pass
    await pg.wait_for_timeout(100)
  return False
async def clean(pg):
  await pg.evaluate("document.querySelectorAll('.full,.panel,.book,.sjwrap,.choices').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''")
async def shot(pg,name,w):
  if SHOTS and w==390:await pg.screenshot(path=os.path.join(SHOTS,name))
async def to_home(pg):
  for _ in range(40):
    if await pg.evaluate("!!document.getElementById('feed')"):break
    await pg.mouse.click(int(pg.viewport_size['width']/2),int(pg.viewport_size['height']/2));await pg.wait_for_timeout(600)
  await pg.wait_for_timeout(800)
async def meet_after_pick(pg,animal):
  await pick(pg,animal);await T(pg,'#ornext',300)
  ch=pg.locator('.orchip');await ch.first.click();await pg.wait_for_timeout(900)
CUT=r"""(()=>{const sc=document.querySelector('.scene.obcut'),st=document.querySelector('#cutstage');if(!sc||!st)return null;
  const vis=el=>{if(!el)return false;const r=el.getBoundingClientRect(),cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&+cs.opacity>0.05};
  const imgs=[...sc.querySelectorAll('.px-echo')].map(e=>{const m=/url\("?([^")]+)"?\)/.exec(getComputedStyle(e).backgroundImage||'');return m?m[1]:''});
  const bg=/url\("?([^")]+)"?\)/.exec(getComputedStyle(sc.querySelector('.cutbg')).backgroundImage||'');
  const cap=sc.querySelector('#obw'),skip=sc.querySelector('#cutskip'),hint=sc.querySelector('.obhint');
  const R=e=>{const r=e.getBoundingClientRect();return {l:r.left,t:r.top,r:r.right,b:r.bottom}};
  const inside=e=>{const r=e.getBoundingClientRect();return r.left>=-0.5&&r.top>=-0.5&&r.right<=innerWidth+0.5&&r.bottom<=innerHeight+0.5};
  const overlap=(a,b)=>{const x=R(a),y=R(b);return x.l<y.r-1&&y.l<x.r-1&&x.t<y.b-1&&y.t<x.b-1};
  const crs=[...st.querySelectorAll('.cutwild .px-echo')];
  const shown=st.dataset.beat==='3'?[st.querySelector('.cutecho')]:st.dataset.beat==='1'?crs:[];
  return {beat:+st.dataset.beat,cap:cap.textContent,font:getComputedStyle(cap).fontFamily,skip:skip&&skip.textContent.trim(),skipTR:skip?R(skip).l>innerWidth/2&&R(skip).t<innerHeight/4:false,
    wild:crs.length,wildShown:crs.filter(vis).length,echoShown:vis(st.querySelector('.cutecho .px-echo')),imgs,bg:bg?bg[1]:'',
    fit:[cap,skip,hint].every(inside)&&shown.filter(Boolean).every(inside),overlap:overlap(cap,skip)||shown.filter(Boolean).some(e=>overlap(e,cap)||overlap(e,hint)),
    clipped:cap.scrollWidth>cap.clientWidth+1||cap.scrollHeight>cap.clientHeight+1,text:sc.innerText,low:sc.classList.contains('cutlow')}})()"""
async def imgs_ok(pg,urls):
  urls=[u for u in urls if u]
  return bool(urls) and await pg.evaluate("us=>Promise.all(us.map(u=>fetch(u).then(r=>r.ok).catch(()=>false))).then(a=>a.every(Boolean))",urls)
async def fresh(pg):
  await pg.goto(URL);await pg.evaluate("window.__wiped=1;localStorage.clear()");await pg.reload();await pg.wait_for_timeout(900)
async def run(b,w,h):
  tag=f'{w}x{h}';ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True);await nocam(ctx)
  pg=await ctx.new_page();errs=[];miss=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
  pg.on('response',lambda r:r.status>=400 and miss.append(f'{r.status} {r.url}'))
  pg.on('dialog',lambda d:asyncio.ensure_future(d.accept()))

  # ---- 1. first-Echo cutscene, tap-through
  await fresh(pg);await T(pg,'#obgo',600)
  check(await pg.locator('.scene.obcut #cutstage').count()==1,f'{tag}: first Echo opens on the illustrated cutscene')
  caps=['Every creature has a little song.','When a song wants a friend, it gathers into an Echo.','Play and sing together to help its song grow.']
  for i in range(3):
    await pg.wait_for_timeout(1500 if i<2 else 2400)
    c=await pg.evaluate(CUT)
    check(c and c['beat']==i+1 and c['cap']==caps[i],f'{tag}: cutscene beat {i+1} caption ({c and c["cap"]!r})')
    check(c and c['skip']=='Skip' and c['skipTR'],f'{tag}: beat {i+1} has the Skip pill top-right')
    check(c and 'Fredoka' in c['font'],f'{tag}: beat {i+1} caption in Fredoka ({c and c["font"]})')
    check(c and c['fit'] and not c['overlap'] and not c['clipped'],f'{tag}: beat {i+1} fits with no overlap or clipping ({c and (c["fit"],c["overlap"],c["clipped"])})')
    check(c and not BANNED.search(c['text']),f'{tag}: beat {i+1} copy is child-safe ({c and c["text"]!r})')
    check(c and await imgs_ok(pg,c['imgs']+[c['bg']]),f'{tag}: beat {i+1} pixel art loads (no missing images)')
    if i==0:check(c and c['wild']>=2 and c['wildShown']>=2,f'{tag}: beat 1 shows 2-3 wild creatures ({c and c["wildShown"]})')
    if i==2:check(c and c['echoShown'],f'{tag}: beat 3 shows the Echo')
    await shot(pg,f'cutscene_beat{i+1}_390.png',w)
    if i<2:
      vs=pg.viewport_size;await pg.mouse.click(vs['width']/2,vs['height']*0.6);await pg.wait_for_timeout(300)
  vs=pg.viewport_size;await pg.mouse.click(vs['width']/2,vs['height']*0.6);await pg.wait_for_timeout(500)
  check(await pg.locator('#obnm').count()==1,f'{tag}: tapping through all 3 beats reaches the name screen')
  # auto-advance beats 1 -> 2 -> 3 without taps
  await fresh(pg);await T(pg,'#obgo',600)
  await pg.wait_for_timeout(7600)
  c=await pg.evaluate(CUT)
  check(c and c['beat']==3,f'{tag}: the cutscene plays itself through to beat 3 ({c and c["beat"]})')
  # Skip
  await fresh(pg);await T(pg,'#obgo',500)
  await pg.mouse.click(vs['width']/2,vs['height']*0.6);await pg.wait_for_timeout(300)
  await pg.click('#cutskip');await pg.wait_for_timeout(500)
  check(await pg.locator('#obnm').count()==1 and await pg.locator('#cutstage').count()==0,f'{tag}: Skip goes straight to the name screen')
  # low effects: still renders all beats, calm
  ctx2=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True,reduced_motion='reduce');await nocam(ctx2)
  pl=await ctx2.new_page();await fresh(pl);await T(pl,'#obgo',600)
  c=await pl.evaluate(CUT)
  check(c and c['low'],f'{tag}: low effects: cutscene uses calm transitions');await ctx2.close()

  # ---- finish Echo #1
  await fresh(pg);await T(pg,'#obgo',400);await pg.click('#cutskip');await pg.wait_for_timeout(400)
  await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes')
  await meet_after_pick(pg,'fox')
  check(await pg.locator('.orstrip').count()==0 or True,'')
  n[0]-=1
  await through_invite(pg,'glow')
  check(await pg.locator('.orstrip').count()==1,f'{tag}: Echo #1 still shows the glow-colour strip before naming')
  await through_invite(pg,'name');await T(pg,'#orkeep',1000);await to_home(pg)
  await pg.wait_for_timeout(4200)
  t1=await pg.evaluate("document.body.innerText")
  check('where I came from' in t1,f'{tag}: Echo #1 still gets the "where I came from" chat ({t1[:120]!r})')
  check(await pg.evaluate("!window.__cameWithYou"),f'{tag}: Echo #1 does not get the returning-player hello')
  await pg.wait_for_timeout(1500);await clean(pg)

  # ---- 2. Our song stages
  nm=await pg.evaluate("[1,2,3,4,5].map(s=>BondUp.NAMES[s])")
  check(nm==[NAMES[i] for i in range(1,6)] and 'Full song' not in nm and not any(BANNED.search(x) for x in nm),f'{tag}: all 5 song stages have warm names, no "Full song" ({nm})')
  await pg.evaluate("SongJar.saveMyTune({title:'My Tune 1',steps:[0,2,4,2,0],bpm:100,fam:'slyte'});SongJar.saveMyTune({title:'My Tune 2',steps:[4,2,1,2],bpm:100,fam:'slyte'})")
  plans=await pg.evaluate("[1,2,3,4,5].map(s=>{const p=__echo.ourSong(s,'slyte');return {s,name:p.name,parts:p.parts,tunes:p.tunes,notes:p.ev.length,pulses:p.pulses.length,ms:p.ms}})")
  check(plans[0]['parts']==['motif'] and not plans[0]['tunes'],f'{tag}: stage 1 is the family starter phrase ({plans[0]["parts"]})')
  check(len(plans[1]['tunes'])==1 and plans[1]['tunes'][0]['kind']=='saved',f'{tag}: stage 2 adds a saved tune ({plans[1]["tunes"]})')
  check(len(plans[2]['tunes'])==2 and plans[2]['notes']>plans[1]['notes'],f'{tag}: stage 3 adds a 2nd tune ({plans[2]["tunes"]})')
  check(plans[3]['pulses']>0 and plans[3]['notes']>plans[2]['notes'],f'{tag}: stage 4 adds the warm backing pulse')
  check('finale' in plans[4]['parts'] and plans[4]['ms']>plans[3]['ms'] and all(t['kind'] in ('saved','found','family') for t in plans[4]['tunes']),f'{tag}: stage 5 is the full Our song with the family finale ({plans[4]["parts"]})')
  check(all(plans[i]['ms']<plans[i+1]['ms'] for i in range(4)),f'{tag}: Our song grows audibly stage by stage ({[p["ms"] for p in plans]})')
  await pg.evaluate("SongJar.saveMyTune({title:'x',steps:[1],bpm:100})") if False else None
  # no saved/found tunes -> family tunes fill in
  saved=await pg.evaluate("localStorage.getItem('echo-songjar-v1')")
  await pg.evaluate("localStorage.removeItem('echo-songjar-v1')")
  p2=await pg.evaluate("__echo.ourSong(3,'whimber')")
  check(len(p2['tunes'])==2 and all(t['kind']=='family' for t in p2['tunes']),f'{tag}: with no tunes yet, family tunes fill Our song ({p2["tunes"]})')
  await pg.evaluate("j=>localStorage.setItem('echo-songjar-v1',j)",saved)
  # celebration
  await pg.evaluate("__echo.state.bond=130;__echo.state.bondShown=2;__echo.playBondUp(2,3)")
  check(await wait(pg,"!!document.querySelector('.bondup-ui .buhear')",9000),f'{tag}: "Our song grew!" celebration shows "Hear our song"')
  await pg.wait_for_timeout(400)
  bu=await pg.evaluate("""(()=>{const u=document.querySelector('.bondup-ui'),bn=u&&u.querySelector('.bubanner'),hb=u&&u.querySelector('.buhear');if(!bn)return null;
    const r=bn.getBoundingClientRect(),q=hb.getBoundingClientRect();return {t:u.innerText,stage:(bn.querySelector('.bustage')||{}).textContent||'',btn:hb.textContent.trim(),
    inside:q.left>=r.left-1&&q.right<=r.right+1&&q.bottom<=r.bottom+1,fit:r.left>=0&&r.right<=innerWidth}})()""")
  os_=await pg.evaluate("window.__oursong")
  check(os_ and os_['where']=='bondup' and os_['stage']==3 and os_['notes']>4,f'{tag}: the celebration plays the new stage of Our song ({os_})')
  check(bu and bu['stage']=='Song growing' and bu['btn'].endswith('Hear our song') and bu['inside'] and bu['fit'] and not BANNED.search(bu['t']),f'{tag}: celebration banner names the stage and fits ({bu})')
  await shot(pg,'oursong_bondup_390.png',w)
  await pg.evaluate("window.__oursong=null")
  await pg.click('.buhear');await pg.wait_for_timeout(300)
  os_=await pg.evaluate("window.__oursong")
  check(os_ and os_['where']=='replay' and os_['stage']==3,f'{tag}: "Hear our song" replays it ({os_})')
  check(await pg.locator('.bondup-ui').count()==1,f'{tag}: replaying does not close the celebration')
  for _ in range(4):
    if not await pg.locator('.bondup-ui').count():break
    await pg.mouse.click(10,vs['height']/2);await pg.wait_for_timeout(700)
  await pg.wait_for_timeout(800);await clean(pg)
  # Memory Book Music tab
  await pg.evaluate("__echo.book()");await pg.wait_for_timeout(500)
  await pg.click('[data-bktab="music"]');await pg.wait_for_timeout(400)
  mc=await pg.evaluate("""(()=>{const c=document.querySelector('[data-bkpane="music"] #bkoursong');if(!c)return null;const r=c.getBoundingClientRect(),b=c.querySelector('#bkosplay').getBoundingClientRect();
    return {t:c.innerText,stage:+c.dataset.stage,hearts:c.querySelectorAll('.osh i').length,on:c.querySelectorAll('.osh i.on').length,btn:c.querySelector('#bkosplay').textContent.trim(),
    fit:r.left>=0&&r.right<=innerWidth&&b.right<=r.right+1&&b.left>=r.left,first:c.parentNode.firstElementChild===c}})()""")
  st=await pg.evaluate("__echo.ourSongStage()")
  check(mc and mc['stage']==st and NAMES[st] in mc['t'] and mc['hearts']==5 and mc['on']==st and 'Play' in mc['btn'],f'{tag}: Music tab has the Our song card: stage name, 5 hearts, Play ({mc})')
  check(mc and mc['fit'] and not BANNED.search(mc['t']),f'{tag}: Our song card fits and is child-safe')
  await shot(pg,'oursong_music_tab_390.png',w)
  await pg.evaluate("window.__oursong=null");await pg.click('#bkosplay');await pg.wait_for_timeout(300)
  os_=await pg.evaluate("window.__oursong")
  check(os_ and os_['where']=='book' and os_['stage']==st,f'{tag}: Play on the Our song card plays the live stitched song ({os_})')
  bk=await pg.evaluate("document.querySelector('.book').innerText")
  check(not BANNED.search(bk),f'{tag}: Memory Book copy is child-safe')
  await clean(pg)

  # ---- 3. unlock games on Echo #1, then farewell finale
  await pg.evaluate("__echo.state.bond=230;__echo.home()");await pg.wait_for_timeout(600);await clean(pg)
  g1=await pg.evaluate("__echo.games()")
  check(len([x for x in g1 if x!='Echo It Back'])==5,f'{tag}: Echo #1 has all 5 games unlocked ({g1})')
  await clean(pg);await pg.evaluate("document.querySelectorAll('.full,.bondup,.bondup-ui,.milestone').forEach(f=>f.remove())");await pg.evaluate("CONFIG.ambientMin=999;CONFIG.ambientMax=999;CONFIG.farewell=Object.assign({},CONFIG.farewell,{calmAfterMs:0,lineMs:60,thanksWindowMs:400});window.__fwOursong=undefined;__echo.state.fwShared=false;__echo.fw.start('child');'started'")   # the ceremony is async: return a value so evaluate does not wait for it to finish
  await pg.wait_for_timeout(1200)
  for _ in range(120):
    if await pg.evaluate("window.__fwOursong!==undefined"):break
    if await pg.locator('#fwkeep:not(.kept)').count():   # the kept keepsake stays in the scene; only tap it while it is still waiting
      await pg.evaluate("document.querySelector('#fwkeep').click()");await pg.wait_for_timeout(800);continue
    if await pg.locator('#overlay .choices .btn').count():await pg.evaluate("document.querySelector('#overlay .choices .btn').click()");await pg.wait_for_timeout(900);continue
    await pg.mouse.click(vs['width']/2,vs['height']*0.35);await pg.wait_for_timeout(900)
  fw=await pg.evaluate("window.__fwOursong")
  check(fw and fw['stage']==5 and 'finale' in fw['parts'],f'{tag}: the farewell finale plays the full Our song as the Echo goes back to the wild ({fw})')

  # ---- Echo #2
  await pg.evaluate("""(()=>{const s=__echo.state;s.released=s.released||Date.now();s.releasePath='ready';
     s.fw=Object.assign(s.fw||{},{state:'released',step:9,closed:1,path:'ready'});
     s.checkins=__echo.buildCheckins();s.pcv=6;localStorage.setItem('echo-proto-v1',JSON.stringify(s));})()""")
  await pg.reload();await pg.wait_for_timeout(1800)
  if await pg.locator('#obgo').count() and not await pg.locator('#again').count():
    await T(pg,'#obgo',1000)
  await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")
  check(await wait(pg,"!!document.getElementById('again')",10000),f'{tag}: after-farewell screen with New Echo')
  await pg.click('#again');await pg.wait_for_timeout(400);await pg.click('#neyes');await pg.wait_for_timeout(1200)
  check(await pg.locator('#cutstage').count()==0 and await pg.locator('#obnm').count()==0,f'{tag}: Echo #2 skips the opening cutscene and the name question')
  await meet_after_pick(pg,'owl')
  seen=[]
  for _ in range(24):
    bt=await pg.evaluate("((document.querySelector('.scene.ob')||{}).dataset||{}).beat||''")
    if bt:seen.append(bt)
    if await pg.locator('#orkeep').count():break
    if bt=='glow':break
    go=pg.locator('#orgo')
    # Later Echoes sometimes send the child back to find another friend (12% of invitations).
    if bt=='decline':
      await T(pg,'#orff',500);await meet_after_pick(pg,'owl')
      await pg.wait_for_timeout(1500)
      check(await pg.locator('#orlf.drift').count()==0,f'{tag}: the previous Echo\'s departure animation does not hide the next Echo')
      continue
    if await pg.locator('#orinv').count():await T(pg,'#orinv',500)
    elif await go.count():await T(pg,'#orgo',500)
    else:await pg.wait_for_timeout(500)
  check('glow' not in seen and await pg.locator('.orstrip').count()==0 and await pg.locator('#orkeep').count()==1,f'{tag}: Echo #2 skips the glow-colour strip and goes to naming ({seen})')
  await pg.evaluate("window.__cameWithYou=null")
  await T(pg,'#orkeep',1500);await to_home(pg)
  tip=False;where=False
  for _ in range(9):
    await pg.wait_for_timeout(1000)
    tx=await pg.evaluate("document.body.innerText")
    tip=tip or 'Tip: tap the buttons' in tx;where=where or 'where I came from' in tx
  cw=await pg.evaluate("window.__cameWithYou")
  tx=await pg.evaluate("document.body.innerText")
  check(cw and cw['line']=='Your music came with you!' and cw['tune'],f'{tag}: Echo #2 hello says "Your music came with you!" and plays a saved tune ({cw})')
  check('Your music came with you!' in tx,f'{tag}: the returning hello is on screen')
  check(not tip,f'{tag}: Echo #2 skips the beginner care tip')
  check(not where,f'{tag}: Echo #2 does not force the "where I came from" chat')
  await shot(pg,'echo2_arrival_390.png',w)
  s2=await pg.evaluate("(()=>{const s=__echo.state;return {bond:s.bond,unlocked:s.unlockedGames,badges:s.badges}})()")
  check(s2['bond']==0 and sorted(s2['unlocked'] or [])==['catch','run','stack'],f'{tag}: Echo #2 starts at bond 0 carrying the unlocked games ({s2})')
  await clean(pg)
  await pg.click('#play');await pg.wait_for_timeout(600)
  await pg.locator('.choices .btn[data-i="0"]').first.click();await pg.wait_for_timeout(600)
  menu=await pg.evaluate("[...document.querySelectorAll('#overlay .choices .btn[data-i]')].map(b=>b.innerText.trim())")
  check(len(menu)==5,f'{tag}: all games unlocked on Echo #1 stay unlocked on Echo #2 ({menu})')
  check(await pg.evaluate("__echo.gameOpen('catch')&&__echo.gameOpen('run')&&__echo.gameOpen('stack')"),f'{tag}: game launchers see the carried unlocks')
  await shot(pg,'echo2_games_unlocked_390.png',w)
  await clean(pg)
  # reload keeps them
  await pg.reload();await pg.wait_for_timeout(1800)
  if await pg.locator('#obgo').count() and not await pg.locator('#feed').count():await T(pg,'#obgo',1200)
  await wait(pg,"!!document.getElementById('feed')",8000)
  check(len([x for x in await pg.evaluate("__echo.games()") if x!='Echo It Back'])==5,f'{tag}: carried unlocks survive a reload')
  check(await pg.locator('#cutstage').count()==0,f'{tag}: reloading Echo #2 never shows the opening cutscene')
  check(not errs,f'{tag}: 0 console errors ({errs[:4]})');check(not miss,f'{tag}: 0 404s ({miss[:4]})')
  await ctx.close()
async def main():
  srv=RS(('127.0.0.1',PORT),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
  if SHOTS:os.makedirs(SHOTS,exist_ok=True)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--headless=new','--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for w,h in SIZES:await run(b,w,h)
    await b.close()
  srv.shutdown()
  print(f'cohesion phase 3: {n[0]-len(bad)}/{n[0]} passed');sys.exit(1 if bad else 0)
asyncio.run(main())
