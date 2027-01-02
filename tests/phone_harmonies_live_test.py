#!/usr/bin/env python3
"""Harmonies v2 (Jan 2 2027): pad-aligned live harmony stage. Vertical lanes sit straight above the note pads, Echo's note
lights its lane + pad, guided Harmony Gems fall down the sweet lanes into a wide lifted Harmony Band, a sweet hit draws the
Golden Chord Bridge from Echo's lane to the child's lane. The bottom pads never move (speech 1/2/3 lines, pad presses).
390x844, 375x667, 430x932 (+ Daniel's 390x675 phone). Screenshots in /workspace/echo/pm/music_overhaul_jan1/. Own server on :8868, no network.
Usage: python3 tests/phone_harmonies_live_test.py [390x844]"""
import asyncio, os, sys, threading, http.server, socketserver
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); sys.path.insert(0,HERE)
from playwright.async_api import async_playwright
from origin_pick import pick, through_invite, nocam
PORT=8868; URL=f'http://127.0.0.1:{PORT}/index.html'
OUT='/workspace/echo/pm/music_overhaul_jan1'; os.makedirs(OUT,exist_ok=True)
SIZES=[(390,844),(375,667),(430,932),(390,675)]
if len(sys.argv)>1:
  w,h=sys.argv[1].split('x'); SIZES=[(int(w),int(h))]
ok=0; bad=[]
def check(c,m):
  global ok
  if c: ok+=1; print('  ok  ',m)
  else: bad.append(m); print('  FAIL',m)
class H(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
  def log_message(s,*a): pass
  def handle(s):
    try: super().handle()
    except (BrokenPipeError,ConnectionResetError): pass
class RS(socketserver.ThreadingMixIn,socketserver.TCPServer): allow_reuse_address=True; daemon_threads=True

async def T(pg,sel,ms=250):
  await pg.locator(sel).first.click(); await pg.wait_for_timeout(ms)
async def wait(pg,js,ms=8000):
  for _ in range(ms//100):
    try:
      if await pg.evaluate(js): return True
    except Exception: pass
    await pg.wait_for_timeout(100)
  return False
async def clean(pg):
  await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999")
async def adopt(pg,animal):
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count(): break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia'); await T(pg,'#obnext'); await T(pg,'#obyes')
  await pick(pg,animal); await T(pg,'#ornext',300); await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name'); await T(pg,'#orkeep',1000)
  await wait(pg,"!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)",10000)
  await pg.wait_for_timeout(1200); await clean(pg)
async def music_menu(pg):
  await clean(pg)
  for _ in range(12):
    if await pg.evaluate("(()=>{const p=document.getElementById('play');if(!p)return false;const cs=getComputedStyle(p),r=p.getBoundingClientRect();return cs.visibility!=='hidden'&&cs.display!=='none'&&r.width>0})()"): break
    if 'Just listen' in await pg.evaluate("document.body.innerText"):
      await pg.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Just listen')).click()")
      await pg.wait_for_timeout(1500)
    else:
      await pg.evaluate("if(!document.getElementById('home'))__echo.home()"); await pg.wait_for_timeout(600)
    await clean(pg)
  await T(pg,'#play',500)
  for _ in range(4):
    await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")
    if await pg.locator('.choices .btn',has_text='Music').count(): break
    if await pg.locator('#play').count(): await T(pg,'#play',500)
  await pg.locator('.choices .btn',has_text='Music').first.click(); await pg.wait_for_timeout(500)

LAYOUT="""(()=>{const gs=document.querySelector('#gs'),cv=document.querySelector('#harm .hl-canvas'),pads=[...document.querySelectorAll('#harm .eibpad')];
  const W=innerWidth,Hh=innerHeight,cr=cv&&cv.getBoundingClientRect(),g=gs.getBoundingClientRect();
  const padBad=pads.filter(p=>{const r=p.getBoundingClientRect();return r.left<-0.5||r.right>W+0.5||r.bottom>Hh+0.5||r.top<0||r.width<8}).length;
  const btns=[...document.querySelectorAll('#harm button')].filter(b=>!b.hidden&&b.getBoundingClientRect().width).filter(b=>{const r=b.getBoundingClientRect();return r.left<-0.5||r.right>W+0.5||r.bottom>Hh+0.5});
  const t=(gs.innerText||'')+' '+(document.querySelector('#b')||{}).innerText;
  return {W,Hh,gs:{l:g.left,r:g.right,t:g.top,b:g.bottom},canvas:cr&&{w:cr.width,h:cr.height,l:cr.left,r:cr.right,bw:cv.width},pads:pads.length,padBad,btnBad:btns.map(b=>b.innerText),
    scrollW:document.documentElement.scrollWidth,text:t,tiles:document.querySelectorAll('#harmtiles').length,voice:!!document.querySelector('#eibvoice[data-harm]'),
    modes:[...document.querySelectorAll('#harm .harmmode')].map(b=>b.innerText.trim()),hint:!!document.querySelector('#harmhint')}})()"""
PIX="""(()=>{const cv=document.querySelector('#harm .hl-canvas');const c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;const x=c.getContext('2d');x.drawImage(cv,0,0);
  const d=x.getImageData(0,0,c.width,c.height).data;let s='';for(let i=0;i<d.length;i+=397)s+=d[i]+',';let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h})()"""
ALIGN="""(()=>{const cv=document.querySelector('#harm .hl-canvas'),cr=cv.getBoundingClientRect(),k=cr.width/cv.clientWidth||1;
  const L=Harmonies.cur.lanes(),pads=[...document.querySelectorAll('#harm .eibpad')];let mx=0;
  L.forEach(l=>{const p=pads.find(p=>+p.dataset.pad===l.s);const r=p.getBoundingClientRect();mx=Math.max(mx,Math.abs((r.left+r.width/2-cr.left)/k-l.x))});
  const b=Harmonies.cur.band();return {lanes:L.length,pads:pads.length,maxDx:mx,bandMid:b.mid/cv.clientHeight,bandH:b.h,below:cv.clientHeight-(b.mid+b.h/2)}})()"""
EDGE="""(()=>{const c=document.createElement('canvas');c.width=innerWidth;c.height=innerHeight;return null})()"""

def copy_ok(t):
  t=t.lower(); return not any(x in t for x in ['bond','secret song','undefined','big-kid','little-kid','big kid','little kid','easy'])

async def tap_sweet(pg):
  # wait until the Echo is singing a note, then tap a sweet pad for it
  await wait(pg,"Harmonies.cur.held!=null",8000)
  sw=await pg.evaluate("Harmonies.cur.pads.filter(s=>Harmonies.cur.sweet(s)!=null)")
  held=await pg.evaluate("Harmonies.cur.held")
  await pg.locator(f'#harm .eibpad[data-pad="{sw[0]}"]').first.click()
  return held,sw

async def run_size(b,w,h):
  tag=f'{w}x{h}'; print('\n==',tag)
  ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True)
  pg=await ctx.new_page(); errs=[]
  pg.on('pageerror',lambda e: errs.append('pageerror: '+str(e)))
  pg.on('console',lambda m: errs.append('console: '+m.text) if m.type=='error' else None)
  pg.on('response',lambda r: errs.append('404 '+r.url) if r.status==404 else None)
  await nocam(pg)
  await pg.goto(URL); await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')"); await pg.reload(); await pg.wait_for_timeout(1000)
  await adopt(pg,'fox')
  await pg.mouse.click(w//2,h//2); await pg.wait_for_timeout(300)
  await music_menu(pg)
  await pg.locator('.choices .btn',has_text='Harmonies').first.click(); await pg.wait_for_timeout(1500)
  check(await wait(pg,"window.Harmonies&&Harmonies.cur",6000),f'{tag}: Harmonies opens')
  # dismiss the first-time lesson card if it shows
  if await pg.locator('#mlesson .mlgot').count(): await T(pg,'#mlesson .mlgot',400)
  await pg.wait_for_timeout(1200)
  d=await pg.evaluate(LAYOUT)
  check(d['tiles']==0,f'{tag}: no picker wall (opens straight into play)')
  check(await pg.evaluate("Harmonies.cur.mode")=='harmony',f'{tag}: opens in Harmony Lock')
  check(any('Harmony Lock' in m for m in d['modes']) and any('Sing With Me' in m or 'My Tune' in m for m in d['modes']),f'{tag}: mode pills {d["modes"]}')
  check(d['voice'] and d['hint'],f'{tag}: voice pill + Guide Gems toggle present')
  g0=await pg.evaluate("[Harmonies.cur.guided, document.querySelector('#harmhint').innerText.trim(), document.querySelector('#harm').dataset.gems]")
  check(g0[0] is True and 'Guide Gems: On' in g0[1],f'{tag}: Guide Gems start On {g0}')
  check(await wait(pg,"+document.querySelector('#harm').dataset.gems>0",6000),f'{tag}: guided Harmony Gems are falling ({await pg.evaluate("document.querySelector('#harm').dataset.gems")})')
  al=await pg.evaluate(ALIGN)
  check(al['lanes']==al['pads'] and al['maxDx']<=1.5,f'{tag}: lanes line up 1-to-1 with the pads below (max dx {al["maxDx"]:.2f})')
  check(0.66<=al['bandMid']<=0.82 and al['bandH']>=36 and al['below']>=8,f'{tag}: wide Harmony Band lifted off the bottom of the stage {al}')
  check(await wait(pg,"Harmonies.cur.echoPad!=null && document.querySelectorAll('#harm .eibpad.harm-echo').length==1",6000),f'{tag}: Echo pad is marked while Echo sings')
  ep=await pg.evaluate("[Harmonies.cur.echoPad, Harmonies.cur.held, !!document.querySelector('#harm .eibpad.harm-echo .harmtag')]")
  check(ep[0]==ep[1] and ep[2],f'{tag}: Echo pad marker + tag match the note Echo sings {ep}')
  check(d['canvas'] and d['canvas']['w']>w*0.9 and d['canvas']['h']>60,f'{tag}: harmony canvas visible and full width {d["canvas"]}')
  f1=await pg.evaluate("Harmonies.cur.frames"); p1=await pg.evaluate(PIX); await pg.wait_for_timeout(600); f2=await pg.evaluate("Harmonies.cur.frames"); p2=await pg.evaluate(PIX)
  check(f2>f1+10 and p1!=p2,f'{tag}: canvas actively animating (frames {f1}->{f2}, pixels changed {p1!=p2})')
  check(await pg.evaluate("Harmonies.cur.grooveOn"),f'{tag}: backing groove running')
  check(await wait(pg,"Harmonies.cur.held!=null",6000),f'{tag}: the Echo sings melody notes on the groove')
  check(d['pads']>=5 and d['padBad']==0 and not d['btnBad'],f'{tag}: pads and buttons fit inside the viewport (pads {d["pads"]}, bad {d["padBad"]}, btns {d["btnBad"]})')
  check(d['scrollW']<=w,f'{tag}: no horizontal scroll ({d["scrollW"]} <= {w})')
  check(d['gs']['l']<=0.5 and d['gs']['r']>=w-0.5 and d['gs']['b']>=h-1.5,f'{tag}: game screen reaches the left, right and bottom edges {d["gs"]}')
  bgc=await pg.evaluate("getComputedStyle(document.querySelector('#gs.harmgame'),'::before').position+' '+getComputedStyle(document.querySelector('#gs.harmgame > .bg')).backgroundImage")
  check(bgc.startswith('fixed') and 'rgb(58, 39, 104)' in bgc,f'{tag}: twilight stage painted edge to edge behind the game ({bgc[:70]})')
  check(copy_ok(d['text']),f'{tag}: child-facing copy is safe')
  if w==390 and h==844: await pg.screenshot(path=f'{OUT}/harmonies_v2_guided_390.png')
  if w==375: await pg.screenshot(path=f'{OUT}/harmonies_v2_375.png')

  # zero vertical shift of the bottom pads: 1-line, 2-line and 3-line speech, and while / after pressing a pad
  PY="document.querySelector('#harm .eibpads').getBoundingClientRect().top"
  async def say(t):
    await pg.evaluate("t=>{const b=document.querySelector('#b');b.style.display='';b.textContent=t}", t); await pg.wait_for_timeout(250)
    return await pg.evaluate(PY), await pg.evaluate("(()=>{const b=document.querySelector('#b');return Math.round(b.getBoundingClientRect().height)})()"), await pg.evaluate("document.querySelector('#cr').getBoundingClientRect().top")
  y1,h1,c1=await say('Listen, we made a chord!')
  y2,h2,c2=await say("That's my note! Try one step away for a harmony.")
  y3,h3,c3=await say('I sing the note in the glowing lane. Tap a falling gem when it reaches the band!')
  check(abs(y1-y2)<=0.5 and abs(y1-y3)<=0.5 and abs(c1-c2)<=0.5 and abs(c1-c3)<=0.5,f'{tag}: pads stay put across 1-, 2- and 3-line speech (pad y {y1:.1f}/{y2:.1f}/{y3:.1f}, Echo top {c1:.1f}/{c2:.1f}/{c3:.1f}, bubble h {h1}/{h2}/{h3})')
  box=await pg.locator('#harm .eibpad').nth(3).bounding_box()
  await pg.mouse.move(box['x']+box['width']/2, box['y']+box['height']/2); await pg.mouse.down(); await pg.wait_for_timeout(200)
  yd=await pg.evaluate(PY); tr=await pg.evaluate("[...document.querySelectorAll('#gs > .g3trail')].map(e=>getComputedStyle(e).position)")
  await pg.screenshot(path=f'{OUT}/harmonies_v2_press_{w}x{h}.png') if w in (390,) else None
  await pg.mouse.up(); await pg.wait_for_timeout(300)
  yu=await pg.evaluate(PY)
  await pg.wait_for_timeout(1500); yl=await pg.evaluate(PY)
  check(abs(yd-y1)<=0.5 and abs(yu-y1)<=0.5 and abs(yl-y1)<=0.5,f'{tag}: pads stay put while and after pressing a pad (y {y1:.1f} -> down {yd:.1f} -> up {yu:.1f} -> later {yl:.1f}; trails {tr})')
  check(all(p=='absolute' for p in tr),f'{tag}: note trails stay out of the layout flow {tr}')

  # sweet harmony -> chord bloom + meter
  m0=await pg.evaluate("Harmonies.cur.blooms")
  held,sw=await tap_sweet(pg)
  await pg.wait_for_timeout(350)
  b1=await pg.evaluate("Harmonies.cur.blooms"); mt=await pg.evaluate("Harmonies.cur.meter")
  check(len(sw)>=1 and b1==m0+1 and mt>=1,f'{tag}: sweet harmony pad blooms and advances the bloom meter (held {held}, sweet {sw}, blooms {m0}->{b1}, meter {mt})')
  lg=await pg.evaluate("Harmonies.cur.log.filter(x=>x.mode==='harmony'&&'played' in x)")
  check(bool(lg) and lg[-1]['sweet'] is not None,f'{tag}: bloom logged as sweet {lg[-1] if lg else None}')
  if w==390 and h==844: await pg.screenshot(path=f'{OUT}/harmonies_v2_chord_390.png')
  # tension note never fails
  other=await pg.evaluate("Harmonies.cur.pads.filter(s=>s!==Harmonies.cur.held&&Harmonies.cur.sweet(s)==null)")
  if other:
    await pg.locator(f'#harm .eibpad[data-pad="{other[0]}"]').first.click(); await pg.wait_for_timeout(300)
    check(await pg.evaluate("Harmonies.cur.blooms")==b1 and await pg.evaluate("!!Harmonies.cur"),f'{tag}: a tension note plays warmly without a bloom or fail')

  # Guide Gems toggle -> Free Jam
  await T(pg,'#harmhint',400)
  fj=await pg.evaluate("[Harmonies.cur.guided, document.querySelector('#harmhint').innerText.trim(), document.querySelector('#harmhint').getAttribute('aria-pressed'), document.querySelector('#harm').dataset.gems]")
  check(fj[0] is False and 'Free Jam' in fj[1] and fj[2]=='false' and fj[3]=='0',f'{tag}: Guide Gems Off = Free Jam, falling gems hidden {fj}')
  check(await pg.evaluate("document.querySelectorAll('#harm .eibpad.harm-sweet').length")==0,f'{tag}: Free Jam clears the sweet-pad glow')
  check(await wait(pg,"Harmonies.cur.echoPad!=null",6000),f'{tag}: Free Jam keeps Echo lane / pad marker')
  await T(pg,'#harmhint',400)
  check(await pg.evaluate("Harmonies.cur.guided") and await wait(pg,"+document.querySelector('#harm').dataset.gems>0",6000),f'{tag}: Guide Gems toggle back On brings the gems back')

  # mode switch
  await pg.locator('#harm .harmmode').nth(1).click(); await pg.wait_for_timeout(800)
  md=await pg.evaluate("Harmonies.cur.mode")
  check(md in ('sing','mine') and await pg.evaluate("!!Harmonies.cur.song"),f'{tag}: mode switch to Sing With Me ({md})')
  check(await wait(pg,"Harmonies.cur.held!=null",8000),f'{tag}: Sing With Me plays the tune over the groove')
  d=await pg.evaluate(LAYOUT)
  check(d['padBad']==0 and d['scrollW']<=w,f'{tag}: Sing With Me fits the viewport')
  if w==390:
    await pg.wait_for_timeout(1500); await pg.screenshot(path=f'{OUT}/harmonies_sing_390.png')
  # lesson hook compatibility: setMode('harmony')
  await pg.evaluate("Harmonies.cur.setMode('harmony')"); await pg.wait_for_timeout(300)
  check(await pg.evaluate("Harmonies.cur.mode")=='harmony',f'{tag}: setMode("harmony") returns to Harmony Lock')

  # stop cleans up
  await T(pg,'#quit',800)
  left=await pg.evaluate("({cur:!!Harmonies.cur,root:!!document.querySelector('#harm'),voice:!!document.querySelector('#eibvoice[data-harm]'),cv:!!document.querySelector('.hl-canvas')})")
  check(not left['cur'] and not left['root'] and not left['voice'] and not left['cv'],f'{tag}: Done cleans up Harmonies {left}')
  check(not errs,f'{tag}: no JS / console errors {errs[:4]}')
  await ctx.close()

async def main():
  srv=RS(('127.0.0.1',PORT),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--headless=new','--autoplay-policy=no-user-gesture-required'])
    for w,h in SIZES: await run_size(b,w,h)
    await b.close()
  srv.shutdown()
  print(f'\n{ok} passed, {len(bad)} failed')
  if bad: print('\n'.join('FAIL '+x for x in bad)); sys.exit(1)
if __name__=="__main__": asyncio.run(main())
