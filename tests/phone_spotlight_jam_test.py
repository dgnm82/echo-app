# Spotlight Jam (Duet with a Friend overhaul): live stage canvas, swinging spotlight, trade-fours solo, end card, clean quit.
import asyncio,sys,os
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from origin_pick import pick,nocam,through_invite
URL=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8863/'
OUT='/workspace/echo/pm/music_overhaul_jan1'; os.makedirs(OUT,exist_ok=True)
RES=[]
def check(c,m):
  RES.append(bool(c)); print('PASS' if c else 'FAIL', m)
async def T(pg,sel,ms=250): await pg.locator(sel).first.click(); await pg.wait_for_timeout(ms)
async def wait(pg,js,ms=10000):
  t0=asyncio.get_event_loop().time()
  while (asyncio.get_event_loop().time()-t0)*1000<ms:
    if await pg.evaluate(f"(()=>{{try{{return !!({js})}}catch(e){{return false}}}})()"): return True
    await pg.wait_for_timeout(80)
  return False
PIX="""(()=>{const c=document.querySelector('.sj-canvas');if(!c)return null;const x=c.getContext('2d');const d=x.getImageData(0,0,c.width,c.height).data;let h=0;
  for(let i=0;i<d.length;i+=16)h=(h*31+d[i]+d[i+1]*3+d[i+2]*7)>>>0;return h})()"""
async def setup(b,w,h):
  ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True);pg=await ctx.new_page();await nocam(pg);errs=[]
  pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' else None)
  pg.on('response',lambda r:errs.append('404 '+r.url) if r.status>=400 else None)
  await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')");await pg.reload();await pg.wait_for_timeout(600)
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count():break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes');await pick(pg,'cat');await T(pg,'#ornext',300);await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name');await T(pg,'#orkeep',1200)
  await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999")
  crParent=await pg.evaluate("document.getElementById('cr')?document.getElementById('cr').parentNode.id||document.getElementById('cr').parentNode.className:null")
  await T(pg,'#play',500)
  await pg.locator('.choices .btn',has_text='Music').first.click();await pg.wait_for_timeout(500)
  await pg.locator('.choices .btn',has_text='Duet').first.click()
  return ctx,pg,errs,crParent
FIT="""(()=>{const ps=[...document.querySelectorAll('#duet .eibpad')].map(p=>p.getBoundingClientRect());const cv=document.querySelector('.sj-canvas');
  return {pads:ps.length,inX:ps.every(r=>r.left>=-0.5&&r.right<=innerWidth+0.5),inY:ps.every(r=>r.bottom<=innerHeight+0.5),
   hscroll:document.documentElement.scrollWidth>innerWidth||document.body.scrollWidth>innerWidth,
   canvas:cv?(()=>{const r=cv.getBoundingClientRect();return r.width>=document.getElementById('gs').getBoundingClientRect().width-1&&r.height>100})():false,
   text:document.body.innerText}})()"""
async def run(b,w,h):
  tag=f'{w}x{h}'
  ctx,pg,errs,crParent=await setup(b,w,h)
  check(await wait(pg,"window.Duet&&Duet.cur&&document.querySelector('.sj-canvas')",10000),f'{tag}: Spotlight Jam opens with the stage canvas')
  check(await wait(pg,"Duet.cur&&Duet.cur.phase==='friend'",8000),f'{tag}: Friend\'s Riff starts')
  await pg.wait_for_timeout(1800)
  f0=await pg.evaluate("Duet.cur.frames");p0=await pg.evaluate(PIX);await pg.wait_for_timeout(500);f1=await pg.evaluate("Duet.cur.frames");p1=await pg.evaluate(PIX)
  check(f1>f0 and p0!=p1,f'{tag}: stage canvas is animating (frames {f0}->{f1}, pixels changed {p0!=p1})')
  st=await pg.evaluate("({spot:Duet.cur.spot,cr:!!document.querySelector('#duetpair #cr .px-echo, #duetpair #cr'),fr:!!document.querySelector('#duetfriend .px-echo'),beats:document.querySelectorAll('.sj-beats i').length})")
  check(st['spot']=='friend' and st['cr'] and st['fr'] and st['beats']==4,f'{tag}: spotlight on the visiting Echo during the riff; both Echoes render; 4-beat bar {st}')
  fit=await pg.evaluate(FIT)
  bad=[x for x in ['undefined','bond','Bond','secret song','Big-kid','Little-kid','Easy'] if x in fit['text']]
  check(fit['pads']>0 and fit['inX'] and fit['inY'] and not fit['hscroll'] and fit['canvas'],f'{tag}: pads inside the screen, no horizontal scroll, canvas fills the stage {fit}')
  check(not bad,f'{tag}: child-facing copy clean {bad}')
  if w==390: await pg.screenshot(path=f'{OUT}/spotlight_friend_390.png')
  if w==375: await pg.screenshot(path=f'{OUT}/spotlight_375.png')
  pads=await pg.evaluate("Duet.cur.pads")
  for t in range(4):
    check(await wait(pg,"Duet.cur&&Duet.cur.turn===%d&&Duet.cur.phase==='child'"%t,25000),f'{tag}: round {t+1} child turn')
    await pg.wait_for_timeout(600)
    spot=await pg.evaluate("Duet.cur.spot")
    check(spot=='child',f'{tag}: round {t+1} spotlight swings to the child\'s Echo ({spot})')
    fx0=await pg.evaluate("Duet.cur.fx")
    seq=[pads[0],pads[min(1,len(pads)-1)],pads[-1],pads[0]]
    for i,s in enumerate(seq):
      await pg.locator(f'#duet .eibpad[data-pad="{s}"]').tap();await pg.wait_for_timeout(620 if i!=1 else 1250)
      if t==0 and i==2 and w==390: await pg.screenshot(path=f'{OUT}/spotlight_solo_390.png')
    fx1=await pg.evaluate("Duet.cur.fx")
    check(fx1>fx0,f'{tag}: round {t+1} solo notes spawn stage effects ({fx0}->{fx1})')
    await wait(pg,"Duet.cur&&(Duet.cur.phase!=='child'||Duet.cur.turn>%d)"%t,9000)
  check(await wait(pg,"Duet.cur&&Duet.cur.phase==='finale'&&Duet.cur.spot==='both'",12000),f'{tag}: finale merges both spotlights')
  if w==390: await pg.wait_for_timeout(1400); await pg.screenshot(path=f'{OUT}/spotlight_finale_390.png')
  check(await wait(pg,"document.querySelector('.g2card.g2music')",15000),f'{tag}: jam ends on the shared end card')
  gone=await pg.evaluate("({cv:!!document.querySelector('.sj-canvas'),stage:!!document.querySelector('.sj-stage'),pair:!!document.getElementById('duetpair'),fr:!!document.getElementById('duetfriend'),cr:!!document.getElementById('cr')})")
  check(not gone['cv'] and not gone['stage'] and not gone['pair'] and not gone['fr'] and gone['cr'],f'{tag}: stage cleaned up and #cr restored after the jam {gone}')
  # quit mid-jam restores #cr
  await pg.evaluate("document.querySelectorAll('.g2card').forEach(c=>c.remove())")
  if await pg.locator('#g2again').count()==0:
    pass
  await ctx.close()
  ctx,pg,errs2,crParent=await setup(b,w,h)
  check(await wait(pg,"window.Duet&&Duet.cur",10000),f'{tag}: reopen for quit check')
  await pg.wait_for_timeout(1500)
  # solo length: Solo 4 / 8 / 16, default 8, pads stay put, 16 stretches both parts, 4 is one bar
  sel=await pg.evaluate("""(()=>{const box=document.querySelector('.sj-len');const bs=[...document.querySelectorAll('.sj-lenb')];
    const r=box&&box.getBoundingClientRect();const pads=[...document.querySelectorAll('#duet .eibpad')].map(p=>+p.getBoundingClientRect().top.toFixed(1));
    return {n:bs.length,labels:bs.map(b=>b.textContent.trim()),on:bs.filter(b=>b.classList.contains('on')).map(b=>b.dataset.len),
      lab:(document.querySelector('.sj-lenlab')||{}).textContent||'',soloLen:Duet.cur.soloLen,
      inX:!!r&&r.left>=-0.5&&r.right<=innerWidth+0.5,inY:!!r&&r.top>=0&&r.bottom<=innerHeight,
      belowBeats:!!r&&r.top>=document.querySelector('.sj-beats').getBoundingClientRect().bottom-1,
      pads,hscroll:document.documentElement.scrollWidth>innerWidth}})()""")
  check(sel['n']==3 and sel['labels']==['4','8','16'] and sel['on']==['8'] and sel['lab']=='Solo' and sel['soloLen']==8,f'{tag}: Solo 4 / 8 / 16 selector renders with 8 selected {sel}')
  check(sel['inX'] and sel['inY'] and sel['belowBeats'] and not sel['hscroll'],f'{tag}: solo-length selector sits under the beat bar with no overflow {sel}')
  pad0=sel['pads']
  await pg.locator('.sj-lenb[data-len="16"]').tap(); await pg.wait_for_timeout(250)
  pad16=await pg.evaluate("[...document.querySelectorAll('#duet .eibpad')].map(p=>+p.getBoundingClientRect().top.toFixed(1))")
  on16=await pg.evaluate("[...document.querySelectorAll('.sj-lenb.on')].map(b=>b.dataset.len)")
  check(on16==['16'] and await pg.evaluate("Duet.cur.soloLen")==16,f'{tag}: tapping 16 selects a 16-beat solo {on16}')
  check(all(abs(a-b)<1 for a,b in zip(pad0,pad16)),f'{tag}: choosing 16 does not shift the pads {pad0} -> {pad16}')
  check(await wait(pg,"Duet.cur&&Duet.cur.phase==='child'",20000),f'{tag}: 16-beat child solo starts')
  win=await pg.evaluate("({soloLen:Duet.cur.soloLen,soloSpan:Duet.cur.soloSpan,bar:Duet.cur.barText})")
  check(win['soloLen']==16 and abs(win['soloSpan']-10)<0.35 and win['bar'].startswith('Bar ') and win['bar'].endswith(' of 4'),f'{tag}: child solo window is 4 bars / 16 beats {win}')
  pads=await pg.evaluate("Duet.cur.pads")
  for i in range(18):
    await pg.locator(f'#duet .eibpad[data-pad="{pads[i%len(pads)]}"]').tap(); await pg.wait_for_timeout(220)
  played=await pg.evaluate("({phase:Duet.cur.phase,n:Duet.cur.answer.length})")
  check(played['phase']=='child' and played['n']>=16,f'{tag}: 16+ notes fit inside the 16-beat solo {played}')
  if w==390: await pg.screenshot(path=f'{OUT}/spotlight_len16_390.png')
  if w==375: await pg.screenshot(path=f'{OUT}/spotlight_len16_375.png')
  await wait(pg,"Duet.cur&&Duet.cur.phase!=='child'",16000)
  saved=await pg.evaluate("Duet.cur.solos")
  check(saved and len(saved[-1])>=16,f'{tag}: the long solo is kept for Hear my solo / Save tune {saved}')
  check(await wait(pg,"Duet.cur&&Duet.cur.phase==='friend'&&Duet.cur.friendLen===16",15000),f'{tag}: next guest riff uses the 16-beat length')
  fr=await pg.evaluate("({friendLen:Duet.cur.friendLen,notes:Duet.cur.friendNotes,span:Duet.cur.friendSpan,asked:Duet.cur.asked,bar:Duet.cur.barText})")
  check(fr['notes']>=14 and abs(fr['span']-10)<0.2 and len(set(fr['asked']))>=3,f'{tag}: guest Echo answers across 4 bars with a full riff {fr}')
  await pg.locator('.sj-lenb[data-len="4"]').tap(); await pg.wait_for_timeout(200)
  pad4=await pg.evaluate("[...document.querySelectorAll('#duet .eibpad')].map(p=>+p.getBoundingClientRect().top.toFixed(1))")
  check(all(abs(a-b)<1 for a,b in zip(pad0,pad4)),f'{tag}: choosing 4 does not shift the pads {pad0} -> {pad4}')
  check(await wait(pg,"Duet.cur&&Duet.cur.phase==='friend'&&Duet.cur.friendLen===4",40000),f'{tag}: guest riff becomes 1 bar after choosing 4')
  fr4=await pg.evaluate("({friendLen:Duet.cur.friendLen,notes:Duet.cur.friendNotes,span:Duet.cur.friendSpan,asked:Duet.cur.asked,bar:Duet.cur.barText})")
  check(fr4['friendLen']==4 and 3<=fr4['notes']<=6 and abs(fr4['span']-2.5)<0.2 and fr4['bar']=='',f'{tag}: 4 gives a snappy 1-bar guest riff {fr4}')
  check(await wait(pg,"Duet.cur&&Duet.cur.phase==='child'&&Duet.cur.soloLen===4",12000),f'{tag}: 1-bar child solo starts')
  w4=await pg.evaluate("({soloSpan:Duet.cur.soloSpan,bar:Duet.cur.barText})")
  check(abs(w4['soloSpan']-2.5)<0.35 and w4['bar']=='',f'{tag}: child solo window is 1 bar / 4 beats {w4}')
  await T(pg,'#quit',900)
  left=await pg.evaluate("(()=>{const c=document.getElementById('cr');return {cv:!!document.querySelector('.sj-canvas'),stage:!!document.querySelector('.sj-stage'),pair:!!document.getElementById('duetpair'),fr:!!document.getElementById('duetfriend'),cur:!!Duet.cur,cr:!!c,crInPair:!!(c&&c.closest('#duetpair')),voice:!!document.querySelector('#eibvoice[data-duet]')}})()")
  check(not any(left[k] for k in ['cv','stage','pair','fr','cur','crInPair','voice']),f'{tag}: Done mid-jam removes the stage and restores #cr {left}')
  check(not errs and not errs2,f'{tag}: zero JS/console errors {errs+errs2}')
  await ctx.close()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--headless=new','--autoplay-policy=no-user-gesture-required'])
    for w,h in [(390,844),(375,667),(430,932)]: await run(b,w,h)
    await b.close()
  print(f'{sum(RES)}/{len(RES)} passed')
  sys.exit(0 if all(RES) else 1)
asyncio.run(main())
