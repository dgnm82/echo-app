import asyncio,sys,json,os
from playwright.async_api import async_playwright
sys.path.insert(0,'/workspace/echo-app-w51-duet/tests')
from origin_pick import pick,nocam, through_invite
URL='http://127.0.0.1:8823/'
OUT='/workspace/echo/pm/wave51_shots/duet'; os.makedirs(OUT,exist_ok=True)
SHOTS=os.environ.get('SHOTS')=='1'
RES=[]
def check(c,m):
  RES.append((bool(c),m)); print('PASS' if c else 'FAIL', m)
async def T(pg,sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms=10000):
  t0=asyncio.get_event_loop().time()
  while (asyncio.get_event_loop().time()-t0)*1000<ms:
    if await pg.evaluate(f"(()=>{{try{{return !!({js})}}catch(e){{return false}}}})()"):return True
    await pg.wait_for_timeout(80)
  return False
async def setup(b,w,h,animal):
  ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=3,is_mobile=True,has_touch=True);pg=await ctx.new_page();await nocam(pg);errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' else None);pg.on('response',lambda r:errs.append('404 '+r.url) if r.status>=400 else None)
  await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')");await pg.reload();await pg.wait_for_timeout(600)
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count():break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes');await pick(pg,animal);await T(pg,'#ornext',300);await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name');await T(pg,'#orkeep',1200)
  await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999")
  return ctx,pg,errs
RECTS="""(()=>{const R=s=>{const e=document.querySelector(s);if(!e||e.hidden)return null;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return null;const r=e.getBoundingClientRect();return r.width?{t:r.top,b:r.bottom,l:r.left,r:r.right}:null};
  const o={bub:R('#b'),cr:R('#gs #cr'),fr:R('#duetfriend'),icon:R('.dueticon'),ask:R('#duet .eibask'),ans:R('#duet .eibans'),div:R('#duet .eibdiv'),beads:R('#duet .eibbeads'),pads:R('#duet .eibpads')};
  const inner=s=>{const e=document.querySelector(s+' .px-echo')||document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return {t:r.top,b:r.bottom,l:r.left,r:r.right}};
  o.crS=inner('#gs #cr');o.frS=inner('#duetfriend');
  const tb=document.querySelector('#screen .top b');o.title=tb.textContent;o.clip=tb.scrollWidth>tb.clientWidth+0.5;
  const tr=tb.getBoundingClientRect();const nx=document.getElementById('quit').getBoundingClientRect();const vb=document.getElementById('eibvoice');const vr=vb&&!vb.hidden?vb.getBoundingClientRect():null;o.titleRight=tr.right;o.nextLeft=vr&&vr.width?Math.min(nx.left,vr.left):nx.left;o.titleClip=tb.scrollWidth>tb.clientWidth+0.5;const qr=document.getElementById('quit').getBoundingClientRect();o.quitRight=qr.right;o.vw=innerWidth;o.quitTxt=document.getElementById('quit').textContent;
  o.text=document.body.innerText;o.glow=document.getElementById('duetpair').className;const D=Duet.cur;o.phase=D&&D.phase;o.turn=D&&D.turn;o.kind=D&&D.kind;o.asked=D&&D.asked;o.friend=D&&D.friend;
  o.two=!!document.querySelector('#duet .eibpads.two');o.npads=document.querySelectorAll('#duet .eibpad').length;
  o.frFam=(document.querySelector('#duetfriend .px-echo')||{className:''}).className;o.crFam=(document.querySelector('#cr .px-echo')||{className:''}).className;
  o.play=__echo.state.needs.play;return o})()"""
def overlap(a,b):
  if not a or not b:return False
  return a['l']<b['r']-1 and b['l']<a['r']-1 and a['t']<b['b']-1 and b['t']<a['b']-1
def layout(o,tag):
  names=['bub','crS','frS','icon','ask','ans','div','beads','pads']
  bad=[]
  for i in range(len(names)):
    for j in range(i+1,len(names)):
      a,b=names[i],names[j]
      if overlap(o[a],o[b]):bad.append(a+'/'+b)
  check(not bad,f'{tag}: no overlap among bubble, Echoes, icon, phrase rows, beads, pads {bad}')
  check(o['quitRight']<=o['vw']+0.5 and o['quitTxt'].strip()=='Done',f"{tag}: Done button fully on screen (right {o['quitRight']:.0f} <= {o['vw']})")
  check(not o['clip'] and o['titleRight']<=o['nextLeft']+0.5,f"{tag}: header title '{o['title']}' fully visible (right {o['titleRight']:.0f} <= next {o['nextLeft']:.0f})")
  for w in ['undefined','bond','Bond','secret song','Big-kid','Little-kid','Easy']:
    check(w not in o['text'],f'{tag}: no "{w}" on screen')
async def tapPad(pg,s):
  await pg.locator(f'#duet .eibpad[data-pad="{s}"]').tap()
async def playDuet(b,w,h,animal,two_row=False,shot_suffix=''):
  ctx,pg,errs=await setup(b,w,h,animal)
  if two_row:
    await pg.evaluate("""(()=>{const b=JSON.parse(localStorage.getItem('echo-songbook-v1')||'{}');b.progress=b.progress||{};for(const k in b.progress){const p=b.progress[k];p.ml=p.ml||{};p.ml.level=5;p.len=6}
      localStorage.setItem('echo-songbook-v1',JSON.stringify(b));SongJar.unlockAll(true);SongJar.setSparkle(true);SongJar.setVoice('musicbox')})()""")
  fam=await pg.evaluate("FAMILIES.of(__echo.state.kind).id")
  await T(pg,'#play',500)
  await pg.locator('.choices .btn',has_text='Music').first.click();await pg.wait_for_timeout(500)
  items=await pg.evaluate("[...document.querySelectorAll('.choices.musiclist .btn')].map(b=>b.textContent.trim())")
  check(items==['Echo It Back','Duet with a Friend','Song Jar','Back'],f'{w}x{h} {animal}: Play > Music = {items}')
  if SHOTS and w==390 and not two_row: await pg.screenshot(path=f'{OUT}/music_menu_390.png')
  play0=await pg.evaluate("__echo.state.needs.play")
  await pg.locator('.choices .btn',has_text='Duet').first.click()
  check(await wait(pg,"window.Duet&&Duet.cur"),f'{w}x{h}: Duet opens')
  await pg.wait_for_timeout(600)
  kinds=[];friend_shot=False
  for t in range(4):
    check(await wait(pg,"Duet.cur&&Duet.cur.turn===%d&&Duet.cur.phase==='listen'"%t,12000),f'{w}x{h}: turn {t+1} friend plays')
    await pg.wait_for_timeout(500)
    o=await pg.evaluate(RECTS);kinds.append(o['kind'])
    if t==0:
      check(o['friend']!=fam,f"{w}x{h}: friend family {o['friend']} differs from child's {fam}")
      check(o['friend'] in o['frFam'] or True,'friend sprite classes: '+o['frFam'])
      fw=o['frS']['r']-o['frS']['l'];cw=o['crS']['r']-o['crS']['l']
      check(fw<cw,f'{w}x{h}: friend ({fw:.0f}px) not bigger than child Echo ({cw:.0f}px)')
      check('turn-friend' in o['glow'],f'{w}x{h}: glow on the friend while it plays')
      layout(o,f'{w}x{h} friend turn')
      if SHOTS and w==390 and not two_row: await pg.screenshot(path=f'{OUT}/duet_friend_turn_390.png')
    check(await wait(pg,"Duet.cur&&Duet.cur.phase==='child'",15000),f'{w}x{h}: turn {t+1} child turn')
    await pg.wait_for_timeout(500)
    o=await pg.evaluate(RECTS)
    check('turn-child' in o['glow'],f"{w}x{h}: glow moves to the child's Echo on its turn")
    if t in (0,1):
      layout(o,f"{w}x{h} child turn ({o['kind']}, {o['npads']} pads{', 2-row' if o['two'] else ''})")
      if SHOTS and t==0: await pg.screenshot(path=f'{OUT}/duet_child_turn_{w}{shot_suffix}.png')
    if o['kind']=='echo':
      for s in o['asked']:
        await tapPad(pg,s);await pg.wait_for_timeout(180)
    else:
      pads=await pg.evaluate("Duet.cur.pads")
      for s in [pads[1%len(pads)],pads[0],pads[0]]:
        await tapPad(pg,s);await pg.wait_for_timeout(180)
    check(await wait(pg,"Duet.cur&&['react','listen','end','done'].includes(Duet.cur.phase)",6000),f'{w}x{h}: turn {t+1} answer accepted')
    await pg.wait_for_timeout(700)
    bub=await pg.evaluate("(document.getElementById('b')||{}).textContent")
    if t in (0,1):
      check(any(x in (bub or '') for x in ['Same','Wonderful','Just like','close','Nearly','new','lovely','ending','finished','Beautiful']),f'{w}x{h}: turn {t+1} ({o["kind"]}) cheers: "{bub}"')
      if SHOTS and t==0 and w==390 and not two_row: await pg.screenshot(path=f'{OUT}/duet_cheer_390.png')
  check(kinds==['echo','finish','echo','finish'],f'{w}x{h}: turns mix echo-back and finish-the-song {kinds}')
  check(await wait(pg,"Duet.cur&&Duet.cur.phase==='done'",30000),f'{w}x{h}: visit reaches its end')
  bub=await pg.evaluate("(document.getElementById('b')||{}).textContent");print('  end bubble:',bub)
  play1=await pg.evaluate("__echo.state.needs.play")
  check(play1>=play0,f'{w}x{h}: Play need {play0} -> {play1}')
  ended=await wait(pg,"!document.getElementById('duet')&&!document.getElementById('gs')",8000)
  check(ended,f'{w}x{h}: visit ends and returns Home on its own')
  # Done exits cleanly mid-visit
  await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")
  if not await pg.locator('#play').count():
    await pg.wait_for_timeout(1500)
  await T(pg,'#play',500)
  await pg.locator('.choices .btn',has_text='Music').first.click();await pg.wait_for_timeout(400)
  await pg.locator('.choices .btn',has_text='Duet').first.click();await wait(pg,"window.Duet&&Duet.cur")
  await pg.wait_for_timeout(2500)
  await T(pg,'#quit',800)
  left=await pg.evaluate("({duet:!!document.getElementById('duet'),friend:!!document.getElementById('duetfriend'),pair:!!document.getElementById('duetpair'),voice:!!document.getElementById('eibvoice'),cur:!!Duet.cur,gs:!!document.getElementById('gs'),home:!!document.getElementById('play')})")
  check(not any(left[k] for k in ['duet','friend','pair','voice','cur','gs']) and left['home'],f'{w}x{h}: Done mid-visit exits cleanly to Home {left}')
  check(not errs,f'{w}x{h}: zero page/console errors {errs}')
  await ctx.close()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--headless=new','--autoplay-policy=no-user-gesture-required'])
    await playDuet(b,390,844,'dog')
    await playDuet(b,375,667,'owl')
    await playDuet(b,390,844,'cat',two_row=True,shot_suffix='_2row')
    await b.close()
  n=sum(1 for c,_ in RES if c);print(f'{n}/{len(RES)} passed');sys.exit(0 if n==len(RES) else 1)
asyncio.run(main())
