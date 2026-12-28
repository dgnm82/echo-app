#!/usr/bin/env python3
# Cohesion Phase 4 (Dec 26, 2026): Harmonies hold + preview, music mini-lessons, game explainers, tappable farewell list.
# Usage: python3 tests/phone_cohesion_p4_test.py [WxH ...] [--shots DIR]   (serves this worktree on COH4_PORT, default 8794)
import asyncio,os,sys,re,threading,http.server,socketserver
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,os.path.join(ROOT,'tests'))
from playwright.async_api import async_playwright
from origin_pick import pick,through_invite,nocam
PORT=int(os.environ.get('COH4_PORT','8794'));URL=f'http://127.0.0.1:{PORT}/index.html'
SHOTS=sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else None
SIZES=[tuple(map(int,a.split('x'))) for a in sys.argv[1:] if re.fullmatch(r'\d+x\d+',a)] or [(375,667),(390,844),(430,932)]
bad=[];n=[0]
def check(c,m):
  n[0]+=1
  if not c:bad.append(m);print('FAIL',m)
BANNED=re.compile(r'\bbond\b|secret song|undefined|big-kid|little-kid|big kid|little kid|\beasy\b',re.I)
class H(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k):super().__init__(*a,directory=ROOT,**k)
  def log_message(s,*a):pass
class RS(socketserver.ThreadingMixIn,socketserver.TCPServer):allow_reuse_address=True;daemon_threads=True
async def T(pg,sel,ms=300):
  await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms=8000):
  for _ in range(max(1,ms//100)):
    try:
      if await pg.evaluate(f"!!({js})"):return True
    except Exception:pass
    await pg.wait_for_timeout(100)
  return False
async def clean(pg):
  await pg.evaluate("(()=>{if(window.EchoBack)EchoBack.stop();if(window.Harmonies)Harmonies.stop();if(window.Duet)Duet.stop();if(window.JamPad)JamPad.stop();document.querySelectorAll('.g2card,.full,.choices,.panel,.book').forEach(f=>f.remove());document.getElementById('overlay').innerHTML='';__echo.home()})()")
  await pg.wait_for_timeout(400)
async def shot(pg,name,w):
  if SHOTS and w==390:await pg.screenshot(path=os.path.join(SHOTS,name))
async def tap_pad(pg,s):
  await pg.evaluate("s=>{const p=document.querySelector('#harm [data-pad=\"'+s+'\"]');const r=p.getBoundingClientRect(),o={bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,pointerId:1};p.dispatchEvent(new PointerEvent('pointerdown',o));p.dispatchEvent(new PointerEvent('pointerup',o))}",s)
  await pg.wait_for_timeout(180)
async def meet(pg):
  await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-lessons','1')");await pg.reload();await pg.wait_for_timeout(800)
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count():break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes')
  await pick(pg,'fox');await T(pg,'#ornext',300);await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name');await T(pg,'#orkeep',1000)
  await wait(pg,"!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)",12000);await pg.wait_for_timeout(800)
  for _ in range(30):
    if await pg.evaluate("!!document.getElementById('feed')"):break
    await pg.mouse.click(int(pg.viewport_size['width']/2),int(pg.viewport_size['height']/2));await pg.wait_for_timeout(400)
  await pg.evaluate("(()=>{const S=__echo.state;S.bond=300;S.days=12;__echo.home()})()")
  await pg.wait_for_timeout(500);await clean(pg)
async def open_music(pg,label):
  for attempt in range(4):
    await clean(pg)
    await pg.evaluate("document.querySelectorAll('.choices').forEach(c=>c.remove())")
    await T(pg,'#play',400)
    labels=await pg.evaluate("[...document.querySelectorAll('.choices .btn')].map(b=>b.innerText.trim())")
    if 'Music' not in labels:
      continue
    await pg.evaluate("[...document.querySelectorAll('.choices .btn')].find(x=>x.innerText.includes('Music')).click()");await pg.wait_for_timeout(400)
    labels=await pg.evaluate("[...document.querySelectorAll('.choices .btn')].map(b=>b.innerText.trim())")
    if not any(label in x for x in labels):
      continue
    await pg.evaluate("lab=>{const b=[...document.querySelectorAll('.choices .btn')].find(x=>x.innerText.includes(lab));if(b)b.click()}",label);await pg.wait_for_timeout(1400)
    if await pg.evaluate("!!document.getElementById('gs')"):return
    return
  raise RuntimeError('could not open '+label)
LAYOUT=r"""(()=>{const vis=e=>{const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&+cs.opacity>0.05};
  const els=[...document.querySelectorAll('#mlesson, #mlesson *, #gexplain .gxcard, #gexplain .gxcard *, #harmpick, .echonote, .fwlist .fwrow, #fwl, #helpq')].filter(vis);
  const off=els.filter(e=>{const r=e.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1||r.top<-6||r.bottom>innerHeight+1}).map(e=>(e.innerText||e.className).toString().trim().slice(0,24));
  const clip=els.filter(e=>e.children.length===0&&!e.closest('.gxart')&&e.tagName!=='H3'&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2)&&(e.innerText||'').trim()).map(e=>e.innerText.trim().slice(0,24));
  const text=(document.getElementById('app')||document.body).innerText+' '+((document.getElementById('overlay')||{}).innerText||'');
  const top=[...document.querySelectorAll('#app>.top button, #app>.top b')].filter(vis).map(e=>{const r=e.getBoundingClientRect();return {t:(e.innerText||e.id||'').trim().slice(0,16),l:r.left,r:r.right,sw:e.scrollWidth,cw:e.clientWidth}});
  const topOver=[];for(let i=0;i<top.length;i++)for(let j=i+1;j<top.length;j++){const a=top[i],b=top[j];if(a.l<b.r-1&&b.l<a.r-1)topOver.push(a.t+'/'+b.t)}
  const titleClip=top.filter(e=>e.sw>e.cw+2).map(e=>e.t);
  return {off,clip,text,topOver,titleClip}})()"""
async def layout_ok(pg,tag,what):
  d=await pg.evaluate(LAYOUT)
  check(not d['off'],f'{tag}: {what} stays on screen ({d["off"]})')
  check(not d['clip'],f'{tag}: {what} text is not clipped ({d["clip"]})')
  check(not d['topOver'],f'{tag}: {what} top bar has no overlap ({d["topOver"]})')
  check(not d['titleClip'],f'{tag}: {what} top bar text is not clipped ({d["titleClip"]})')
  check(not BANNED.search(d['text'] or ''),f'{tag}: {what} copy is child-safe')
  return d
PAIRS_ART=r"""(async()=>{const e=document.getElementById('gexplain');if(!e)return null;const art=e.querySelector('.gxart'),cs=[...e.querySelectorAll('.gxart .gxpcard')],ar=art.getBoundingClientRect();
  const cards=await Promise.all(cs.map(async c=>{const r=c.getBoundingClientRect(),bg=getComputedStyle(c).backgroundImage,m=/url\(["']?([^"')]+)["']?\)/.exec(bg),src=m?m[1]:'';
    const im=await new Promise(res=>{if(!src)return res({nw:0,nh:0});const i=new Image();i.onload=()=>res({nw:i.naturalWidth,nh:i.naturalHeight});i.onerror=()=>res({nw:0,nh:0});i.src=src});
    return {w:Math.round(r.width),h:Math.round(r.height),nw:im.nw,nh:im.nh,bg:src.replace(location.origin,''),mem:/px\/mem\//.test(src),pix:getComputedStyle(c).imageRendering==='pixelated',
      in:r.left>=ar.left-1&&r.right<=ar.right+1&&r.top>=ar.top-1&&r.bottom<=ar.bottom+1}}));
  const deck=((window.FAMILIES&&FAMILIES.of(__echo.state.kind))||{}).games||{},first=(deck.memoryDeck||[])[0];
  return {joker:e.innerHTML.includes('\uD83C\uDCCF'),n:cs.length,cards,inside:cards.length>0&&cards.every(c=>c.in)&&art.scrollWidth<=art.clientWidth+1&&art.scrollHeight<=art.clientHeight+1,
    match:!!first&&cards.length===2&&cards.every(c=>c.bg.endsWith('_'+first+'.png')),first}})()"""
MUSIC=[('Harmonies','harmonies','harmonies_lesson_390.png'),('Echo It Back','echoback','echoback_lesson_390.png'),('Duet with a Friend','duet','duet_lesson_390.png'),('Jam Pad','jampad','jampad_lesson_390.png')]
GAMES=[('run',"__echo.runGame()"),('pairs',"__echo.memoryGame()"),('catch',"__echo.catchGame()"),('dig',"__echo.linesGame()"),('stack',"__echo.stackGame()")]
async def run(b,w,h):
  tag=f'{w}x{h}';ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True);await nocam(ctx)
  pg=await ctx.new_page();errs=[];miss=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
  pg.on('response',lambda r:r.status>=400 and miss.append(f'{r.status} {r.url}'))
  await meet(pg)

  # ---- 1. Harmonies: given note once (no drone), two-note preview chord, Pick this one! with the chord unmasked
  # Harmonies audio fix (Dec 27): log every note (EchoBack.playNote), drone, oscillator and Echo chirp with timestamps.
  await pg.evaluate("""(()=>{window.__alog=[];const L=(k,d)=>__alog.push(Object.assign({k,t:Math.round(performance.now())},d));
    const pn=EchoBack.playNote;EchoBack.playNote=function(f,s,o){L('note',{s,vol:o&&o.vol!=null?o.vol:1});return pn.apply(this,arguments)};
    const d=Sound.drone;Sound.drone=function(){L('drone',{});return d.apply(this,arguments)};
    const os=AudioContext.prototype.createOscillator;AudioContext.prototype.createOscillator=function(){L('osc',{});return os.apply(this,arguments)};
    const bs=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(){const st=(new Error().stack||'');if(st.includes('chirp'))L('chirp',{});return bs.apply(this,arguments)};
  })()""")
  take="(()=>{const a=__alog;__alog=[];return a})()"
  await pg.evaluate("__alog=[]")   # only Harmonies audio from here on
  await open_music(pg,'Harmonies')
  check(await pg.evaluate("!!document.getElementById('mlesson')"),f'{tag}: Harmonies visit 1 shows the mini-lesson')
  check(await pg.evaluate("Harmonies.cur.mode==='harmony'"),f'{tag}: Harmonies lesson opens on the live Play harmony pads')
  lt=await pg.evaluate("(document.getElementById('mlesson')||{}).innerText||''")
  check('hold' not in lt.lower(),f'{tag}: mini-lesson no longer says Echo holds the note ({lt!r})')
  await shot(pg,'harmonies_lesson_390.png',w)
  await layout_ok(pg,tag,'Harmonies lesson')
  if await pg.locator('#mlesson .mlgot').count():await T(pg,'#mlesson .mlgot',200)
  check(await wait(pg,"Harmonies.cur.mode==='harmony'&&Harmonies.cur.phase==='child'",8000),f'{tag}: Play harmony reaches the child turn')
  await pg.wait_for_timeout(2500)   # idle while the child thinks
  idle=await pg.evaluate(take)
  notes=[e for e in idle if e['k']=='note' and e['vol']>=0.9]
  st=await pg.evaluate("({holding:Harmonies.cur.holding,drone:Sound.droneOn,badge:(document.querySelector('.echonote')||{}).textContent,held:Harmonies.cur.held,ring:!!document.querySelector('#harm .eibpad.held'),hear:!document.getElementById('harmagain').hidden&&document.getElementById('harmagain').textContent,bubble:(document.getElementById('b')||{}).textContent})")
  held=st['held']
  check(st['holding'] is True and st['drone'] is False,f'{tag}: given note is marked but no drone is running ({st})')
  check(len(notes)==1 and notes[0]['s']==held,f'{tag}: round start sings the given note once ({notes})')
  check(not [e for e in idle if e['k']=='drone'] and not await pg.evaluate('Sound.droneOn'),f'{tag}: (a) no drone starts during the round ({[e for e in idle if e['k']=='drone']})')
  after=[e for e in idle if notes and e['t']>notes[-1]['t']+50 and e['k'] in ('note','chirp','drone') and not (e['k']=='note' and e['vol']<=0.45)]   # the soft family colour hello (vol .45) can land here while the lesson is open
  check(not after,f'{tag}: (a) silence while idle between taps: nothing sounds after the given note ({after})')
  check(st['badge']=="Echo's note" and st['ring'],f'{tag}: given pad shows the Echo\'s note badge and ring ({st})')
  check(st['hear'] and 'Hear my note' in st['hear'],f'{tag}: Hear my note button is offered during the child turn ({st})')
  check('hold' not in (st['bubble'] or '').lower(),f'{tag}: child-turn prompt no longer says Echo holds the note ({st["bubble"]!r})')
  await pg.evaluate("document.getElementById('harmagain').click()");await pg.wait_for_timeout(1400)
  rp=await pg.evaluate(take)
  check([e['s'] for e in rp if e['k']=='note']==[held] and not [e for e in rp if e['k']=='chirp'],f'{tag}: Hear my note replays the given note alone ({rp})')
  pads=await pg.evaluate("Harmonies.cur.pads")
  others=[s for s in pads if s!=held]
  await tap_pad(pg,held);await pg.wait_for_timeout(300)
  same=await pg.evaluate("({phase:Harmonies.cur.phase,prev:Harmonies.cur.previewNote,pick:document.getElementById('harmpick').hidden})")
  check(same['phase']=='child' and same['prev'] is None,f'{tag}: tapping Echo\'s own note does not end the turn ({same})')
  await pg.evaluate(take)
  await tap_pad(pg,others[0]);await pg.wait_for_timeout(250)
  p1=await pg.evaluate(take)
  await tap_pad(pg,others[1]);await pg.wait_for_timeout(1400)
  p2=await pg.evaluate(take)
  for s_,ev in ((others[0],p1),(others[1],p2)):
    ns=[e for e in ev if e['k']=='note']
    check(sorted(e['s'] for e in ns)==sorted([held,s_]) and len(ns)==2 and max(e['t'] for e in ns)-min(e['t'] for e in ns)<=30,f'{tag}: (b) tapping pad {s_} plays the given note {held} and the tapped note together ({ns})')
    check(len(set(e['vol'] for e in ns))==1,f'{tag}: (b) the two preview notes are balanced ({ns})')
    check(not [e for e in ev if e['k'] in ('chirp','drone','osc')],f'{tag}: (b) no Echo reaction audio overlaps the preview chord ({[e for e in ev if e["k"]!="note"]})')
  pv=await pg.evaluate("({phase:Harmonies.cur.phase,tried:Harmonies.cur.tried,prev:Harmonies.cur.previewNote,pick:!document.getElementById('harmpick').hidden,label:document.getElementById('harmpick').innerText,holding:Harmonies.cur.holding,drone:Sound.droneOn})")
  check(pv['phase']=='child' and len(pv['tried'])>=2,f'{tag}: tapping 2 pads previews them without ending the turn ({pv})')
  check(pv['pick'] and 'Pick this one!' in pv['label'],f'{tag}: Pick this one! appears after a try ({pv})')
  check(pv['holding'] and not pv['drone'],f'{tag}: given pad stays marked and no drone sounds while the child tries notes ({pv})')
  await layout_ok(pg,tag,'Harmonies preview')
  await shot(pg,'harmonies_hold_preview_390.png',w)
  pick=pv['prev']
  await pg.evaluate(take)
  await T(pg,'#harmpick',400)
  check(await wait(pg,"Harmonies.cur.phase==='done'||Harmonies.cur.phase==='react'",6000),f'{tag}: Pick this one! locks in the pick')
  lk=await pg.evaluate("({holding:Harmonies.cur.holding,drone:Sound.droneOn,played:Harmonies.cur.log.filter(x=>x.mode==='harmony'&&'played' in x).length})")
  check(lk['holding'] is False and lk['drone'] is False and lk['played']>=1,f'{tag}: given-note mark clears cleanly on lock-in ({lk})')
  await wait(pg,"Harmonies.cur.phase==='done'",8000);await pg.wait_for_timeout(600)
  le=await pg.evaluate(take)
  ln=[e for e in le if e['k']=='note' and e['vol']>=0.5]
  check(held in [e['s'] for e in ln] and pick in [e['s'] for e in ln],f'{tag}: (c) Pick this one! plays the harmony chord with the given note and the pick ({ln})')
  t_first=min([e['t'] for e in ln] or [0])
  chord=[e for e in ln if e['t']<=t_first+30]
  check(len(chord)>=2 and len(set(e['vol'] for e in chord))==1,f'{tag}: (c) the locked chord notes start together at one balanced volume ({chord})')
  check(not [e for e in le if e['k'] in ('chirp','drone','osc')],f'{tag}: (c) no Echo reaction chirp or drone overlaps the locked harmony chord ({[e for e in le if e["k"]!="note"]})')
  # start another round then leave
  if await pg.locator('#harmnext').count() and await pg.evaluate("!document.getElementById('harmnext').hidden"):
    await T(pg,'#harmnext',200)
    await wait(pg,"Harmonies.cur&&Harmonies.cur.phase==='child'",8000)
  await T(pg,'#quit',500)
  check(await pg.evaluate("!Sound.droneOn && !window.Harmonies.cur"),f'{tag}: leaving Harmonies leaves no drone running')

  # ---- 2. music mini-lessons
  for label,key,shotname in MUSIC:
    if key!='harmonies':
      await open_music(pg,label)
      check(await pg.evaluate("!!document.getElementById('mlesson')"),f'{tag}: {label} visit 1 shows the mini-lesson')
      await shot(pg,shotname,w)
      await layout_ok(pg,tag,label+' lesson')
      if await pg.locator('#mlesson .mlskip').count():await T(pg,'#mlesson .mlskip',200)
    await open_music(pg,label)
    c2=await pg.evaluate("(__echo.state.lessonCounts||{})['"+key+"']")
    check(await pg.evaluate("!!document.getElementById('mlesson')") and c2==2,f'{tag}: {label} visit 2 shows the mini-lesson (count {c2})')
    if await pg.locator('#mlesson .mlgot').count():await T(pg,'#mlesson .mlgot',150)
    await open_music(pg,label)
    c3=await pg.evaluate("(__echo.state.lessonCounts||{})['"+key+"']")
    check((not await pg.evaluate("!!document.getElementById('mlesson')")) and c3>=3,f'{tag}: {label} visit 3 hides the mini-lesson (count {c3})')
    check(await pg.evaluate("!!document.getElementById('helpq')"),f'{tag}: {label} has a ? button')
    await T(pg,'#helpq',250)
    check(await pg.evaluate("!!document.getElementById('mlesson')"),f'{tag}: {label} ? replays the mini-lesson')
    await layout_ok(pg,tag,label+' replay')
    if await pg.locator('#mlesson .mlgot').count():await T(pg,'#mlesson .mlgot',150)

  # ---- 3. game explainers
  for key,js in GAMES:
    await clean(pg);await pg.evaluate(js);await pg.wait_for_timeout(500)
    ex=await pg.evaluate("(()=>{const e=document.getElementById('gexplain');return e?{t:e.innerText,game:e.dataset.game,title:(e.querySelector('h3')||{}).textContent}:null})()")
    check(ex and ex['game']==key,f'{tag}: {key} shows its explainer on first play ({ex})')
    if key=='run':
      check(ex and 'Hold to dig underground' in ex['t'],f'{tag}: Meadow Dash explainer uses the Howlings control ({ex and ex["t"]!r})')
      check(ex and ex['title'] and '0m' not in ex['title'],f'{tag}: Meadow Dash explainer title is the game name ({ex and ex["title"]!r})')
      await shot(pg,'game_explainer_dash_390.png',w)
    if key=='pairs':
      pc=await pg.evaluate(PAIRS_ART)
      check(pc and not pc['joker'] and pc['n']==2,f'{tag}: Pairs explainer shows two real cards and no joker emoji ({pc})')
      check(pc and len(pc['cards'])==2 and all(c['w']>0 and c['h']>0 and c['nw']>0 and c['nh']>0 and c['mem'] and c['pix'] for c in pc['cards']),f'{tag}: Pairs explainer cards are loaded pixel art with non-zero size ({pc and pc["cards"]})')
      check(pc and len(pc['cards'])==2 and pc['cards'][0]['bg']==pc['cards'][1]['bg'] and pc['match'],f'{tag}: Pairs explainer shows a matching pair from this family deck ({pc and pc["cards"]})')
      check(pc and pc['inside'],f'{tag}: Pairs explainer cards stay inside the art area ({pc})')
      await shot(pg,'pairs_explainer_390.png',w)
    await layout_ok(pg,tag,key+' explainer')
    if await pg.locator('#gexplain .gxplay').count():await T(pg,'#gexplain .gxplay',200)
    check(not await pg.evaluate("!!document.getElementById('gexplain')"),f'{tag}: {key} Play! closes the explainer')
    await clean(pg);await pg.evaluate(js);await pg.wait_for_timeout(400)
    check(not await pg.evaluate("!!document.getElementById('gexplain')"),f'{tag}: {key} skips the explainer on play 2')
    check(await pg.evaluate("!!document.getElementById('helpq')"),f'{tag}: {key} has a ? button')
    await T(pg,'#helpq',250)
    check(await pg.evaluate("!!document.getElementById('gexplain')"),f'{tag}: {key} ? reopens the explainer')
    if await pg.locator('#gexplain .gxskip').count():await T(pg,'#gexplain .gxskip',150)
  seen=await pg.evaluate("__echo.state.gameSeen")
  check(seen and all(seen.get(k)==1 for k in ['run','pairs','catch','dig','stack']),f'{tag}: gameSeen records each first play ({seen})')
  await pg.reload();await pg.wait_for_timeout(1200)
  if await pg.locator('#obgo').count() and not await pg.locator('#feed').count():
    await T(pg,'#obgo',800)
  await wait(pg,"!!document.getElementById('feed')",8000)
  await pg.evaluate("localStorage.setItem('echo-dev-lessons','1')")
  kept=await pg.evaluate("({seen:__echo.state.gameSeen,lessons:__echo.state.lessonCounts})")
  check(kept['seen'] and kept['seen'].get('run')==1 and kept['lessons'] and kept['lessons'].get('harmonies',0)>=3,f'{tag}: lessonCounts and gameSeen survive reload ({kept})')

  # ---- 4. farewell list
  await clean(pg)
  await pg.evaluate("(()=>{const f=__echo.fw.s;f.state='almost_ready';(__echo.state.vars=__echo.state.vars||{}).listGame='Pancake Tower';f.list=[{id:'play',game:'stack',done:false},{id:'food',done:false},{id:'memory',done:false}];__echo.home()})()")
  await pg.wait_for_timeout(500)
  check(await pg.evaluate("!!document.getElementById('fwl')"),f'{tag}: temporary scroll icon is on Home while the farewell list is active')
  await T(pg,'#fwl',400)
  rows=await pg.evaluate("[...document.querySelectorAll('.fwlist .fwrow')].map(r=>({todo:r.classList.contains('todo'),tag:r.tagName,fw:r.dataset.fw||'',t:r.innerText.trim()}))")
  check(len(rows)==3 and all(r['todo'] and r['tag']=='BUTTON' for r in rows),f'{tag}: every unfinished farewell item is a tappable row ({rows})')
  check(await pg.evaluate("!!document.getElementById('fwx')"),f'{tag}: Okay! still dismisses the farewell list')
  await layout_ok(pg,tag,'farewell list')
  await shot(pg,'farewell_list_interactive_390.png',w)
  await pg.evaluate("__echo.state.needs.food=100")
  await pg.locator('.fwrow.todo[data-fw="food"]').click();await pg.wait_for_timeout(1200)
  food=await pg.evaluate("(()=>{const f=__echo.fw.s;const it=f.list.find(x=>x.id==='food');const b=document.getElementById('b');return {done:!!(it&&it.done),line:b?b.textContent:'',food:__echo.state.needs.food}})()")
  check(food['done'],f'{tag}: tapping the farewell snack checks it off even when food is full ({food})')
  check('No more snacks' not in (food['line'] or ''),f'{tag}: farewell snack is not blocked by the full-stomach line ({food})')

  await clean(pg)
  await pg.evaluate("(()=>{const f=__echo.fw.s;f.state='almost_ready';f.list=[{id:'trail',game:'run',done:false},{id:'food',done:false},{id:'cozy',done:false}];__echo.state.needs.food=100;__echo.home()})()")
  await pg.wait_for_timeout(400)
  if await pg.locator('#feed').count():
    await T(pg,'#feed',500)
    dock=await pg.evaluate("({choices:!!document.querySelector('.choices'),line:(document.getElementById('b')||{}).textContent})")
    check(dock['choices'] and 'No more snacks' not in (dock['line'] or ''),f'{tag}: dock Feed opens the snack menu while the farewell snack is unfinished and food is full ({dock})')
  await clean(pg)
  await pg.evaluate("(()=>{const f=__echo.fw.s;f.state='almost_ready';__echo.home()})()")
  await pg.wait_for_timeout(300)
  await T(pg,'#fwl',300)
  await pg.locator('.fwrow.todo[data-fw="trail"]').click();await pg.wait_for_timeout(600)
  check(await pg.evaluate("!!document.getElementById('rc')||!!document.querySelector('#gs.rungame')"),f'{tag}: tapping a farewell game item launches that game')
  if await pg.locator('#gexplain .gxskip').count():await T(pg,'#gexplain .gxskip',150)
  await clean(pg)
  await pg.evaluate("(()=>{const f=__echo.fw.s;f.state='almost_ready';__echo.home()})()")
  await pg.wait_for_timeout(300)
  await T(pg,'#fwl',300)
  if await pg.locator('.fwrow.todo[data-fw="cozy"]').count():
    await pg.locator('.fwrow.todo[data-fw="cozy"]').click();await pg.wait_for_timeout(400)
    check(await pg.evaluate("!!document.querySelector('.sitting')"),f'{tag}: tapping Sit together starts sitting together')
  await clean(pg)
  await pg.evaluate("(()=>{const f=__echo.fw.s;f.state='almost_ready';f.list=[{id:'memory',done:false},{id:'food',done:true},{id:'play',game:'pairs',done:true}];__echo.home()})()")
  await pg.wait_for_timeout(300)
  await T(pg,'#fwl',300)
  check(await pg.locator('.fwrow.todo[data-fw="memory"]').count()==1,f'{tag}: unfinished memory row is tappable')
  check(await pg.locator('.fwrow.done').count()>=1,f'{tag}: completed farewell items stay as checked rows')
  await pg.locator('.fwrow.todo[data-fw="memory"]').click();await pg.wait_for_timeout(500)
  mem=await pg.evaluate("({book:!!document.querySelector('.book'),done:__echo.fw.s.list.find(x=>x.id==='memory').done})")
  check(mem['book'] and mem['done'],f'{tag}: Read a favorite memory opens the Memory Book and checks the item ({mem})')
  await clean(pg)
  await pg.evaluate("(()=>{const f=__echo.fw.s;f.state='ceremony';__echo.home()})()")
  await pg.wait_for_timeout(500)
  check(not await pg.evaluate("!!document.getElementById('fwl') && !!document.getElementById('feed')"),f'{tag}: scroll icon disappears once the ceremony starts')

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
  print(f'cohesion phase 4: {n[0]-len(bad)}/{n[0]} passed');sys.exit(1 if bad else 0)
asyncio.run(main())
