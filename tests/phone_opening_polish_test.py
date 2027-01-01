# Dec 31, 2026 (Daniel: "raise the level and quality of the entire opening screens"): the first-time opening on phones.
#   A) per phone size (375x667, 390x844, 430x932): cutscene hero Echo at a crisp 2x with its glow on it; name / family / colour /
#      invite steps stand in real pixel scenery; the family picker is 2x3 window cards (scene + a real family Echo) that all fit,
#      never overlap Next, never clip a label, and the selected card shows a real check mark (not a literal "\2713");
#      the warm-up songbirds are big, inside the screen, and the singing one visibly sings (glow + notes) while the other stays still.
#   B) every family (390x844): its animal / colour / invite steps use that family's own home scene.
#   No console / page errors, no failed requests, no banned words, nothing off-screen.
# Usage: python3 tests/phone_opening_polish_test.py [WxH ...]   (own server on OPEN_PORT, default 8853; never 8765)
import asyncio,os,sys,re,threading,http.server,socketserver
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,os.path.join(ROOT,'tests'))
from playwright.async_api import async_playwright
from origin_pick import nocam,through_invite
PORT=int(os.environ.get('OPEN_PORT','8853'));URL=f'http://127.0.0.1:{PORT}/index.html'
SIZES=[tuple(map(int,a.split('x'))) for a in sys.argv[1:] if re.fullmatch(r'\d+x\d+',a)] or [(375,667),(390,844),(430,932)]
SCN={'slyte':'clearing','whimber':'grove','twitchel':'twitchel_garden','cloverkin':'cloverkin_meadow','tidelings':'tidelings_meadow','glimmerlings':'glimmerlings_meadow'}
BANNED=re.compile(r'\bbond\b|secret song|undefined|big-kid|little-kid|big kid|little kid|\beasy\b|grown-?ups?|parent',re.I)
bad=[];n=[0]
def check(c,m):
  n[0]+=1
  if not c:bad.append(m);print('FAIL',m)
class H(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k):super().__init__(*a,directory=ROOT,**k)
  def log_message(s,*a):pass
  def handle(s):
    try:super().handle()
    except (BrokenPipeError,ConnectionResetError):pass
class RS(socketserver.ThreadingMixIn,socketserver.TCPServer):allow_reuse_address=True;daemon_threads=True
async def wait(pg,js,ms=15000):
  for _ in range(ms//40):
    try:
      if await pg.evaluate(f"!!({js})"):return True
    except Exception:pass
    await pg.wait_for_timeout(40)
  return False
R="e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]}"
INVIEW=f"""(sel)=>{{const W=innerWidth,H=innerHeight;return [...document.querySelectorAll(sel)].filter(e=>e.offsetParent!==null).map(e=>{{const b=e.getBoundingClientRect();return b.left>=-1&&b.top>=-1&&b.right<=W+1&&b.bottom<=H+1}})}}"""
TEXT="(()=>{const s=document.querySelector('.scene.ob,.wu');return s?s.innerText:''})()"
BG="(()=>{const b=document.querySelector('.scene.ob>.pxbg-scn');return b?getComputedStyle(b).backgroundImage:''})()"
async def scan(pg,tag):
  t=await pg.evaluate(TEXT);check(not BANNED.search(t),f'{tag}: no banned words ({t[:80]!r})')
async def start(b,w,h):
  ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2);pg=await ctx.new_page();await nocam(pg)
  errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
  pg.on('response',lambda r:r.status>=400 and errs.append(f'{r.status} {r.url}'))
  await pg.goto(URL);await pg.evaluate("localStorage.clear()")
  await pg.evaluate("localStorage.setItem('echo-dev-wu','1');localStorage.setItem('echo-dev-wu-speed','1')");await pg.reload();await pg.wait_for_timeout(1200)
  return ctx,pg,errs
async def picker(pg):
  await pg.wait_for_timeout(900)
  for _ in range(3):
    await pg.wait_for_selector('.orfamcard,#orcamctl:not([hidden]) #orpick',timeout=15000)
    if await pg.locator('.orfamcard').count():break
    try:await pg.locator('#orpick').click(timeout=3000)
    except Exception:pass
    await pg.wait_for_timeout(500)
  await pg.wait_for_selector('.orfamcard');await pg.wait_for_timeout(400)
async def to_picker(pg):
  await pg.locator('#obgo').click();await pg.wait_for_timeout(600)
  for _ in range(12):
    if await pg.locator('#obnm').count():break
    await pg.locator('.scene.ob').first.click();await pg.wait_for_timeout(700)
  await pg.fill('#obnm','Mia');await pg.locator('#obnext').click();await pg.wait_for_timeout(300);await pg.locator('#obyes').click()
  await picker(pg)
async def size_run(b,w,h):
  tag=f'{w}x{h}';ctx,pg,errs=await start(b,w,h)
  # cutscene
  await pg.locator('#obgo').click();await pg.wait_for_timeout(600)
  for _ in range(2):await pg.locator('.scene.ob').first.click();await pg.wait_for_timeout(500)
  check(await wait(pg,"document.querySelector('#cutstage[data-beat=\"3\"] #cutecho.grown')&&getComputedStyle(document.querySelector('#cutecho .px-echo')).visibility!=='hidden'",8000),f'{tag}: cutscene beat 3 Echo arrives, then grows')
  await pg.wait_for_timeout(400)
  cut=await pg.evaluate("""(()=>{const e=document.querySelector('#cutecho'),p=e.querySelector('.px-echo'),g=document.querySelector('.cutgather'),s=document.querySelector('#screen'),eb=e.getBoundingClientRect(),pb=p.getBoundingClientRect(),gb=g.getBoundingClientRect(),k=s.getBoundingClientRect().width/180;
    return {scale:pb.width/(48*k),cx:(pb.left+pb.right)/2,cy:(pb.top+pb.bottom)/2,gx:gb.left,gy:gb.top,k,bottom:pb.bottom,H:innerHeight,hint:(()=>{const h=document.querySelector('.obcut div.obhint').getBoundingClientRect();return h.bottom<=innerHeight&&h.top>pb.bottom-2})()}})()""")
  check(abs(cut['scale']-2)<.05,f'{tag}: cutscene Echo at 2x ({cut["scale"]:.2f})')
  check(abs(cut['cx']-cut['gx'])<=2*cut['k'] and abs(cut['cy']-cut['gy'])<=3*cut['k'],f'{tag}: cutscene glow centred on the Echo ({cut})')
  check(cut['bottom']<=cut['H'] and cut['hint'],f'{tag}: Echo + "Tap to go on" pill on screen, pill below the Echo')
  await pg.locator('.scene.ob').first.click();await pg.wait_for_selector('#obnm')
  check('meadow_dusk' in await pg.evaluate(BG),f'{tag}: name step in the dusk meadow');await scan(pg,f'{tag} name')
  check(all(await pg.evaluate(INVIEW,'#obnm,.obchip,#obskip,#obnext')),f'{tag}: name step controls on screen')
  n=await pg.evaluate("""(()=>{const s=document.querySelector('#screen').getBoundingClientRect(),c=document.querySelector('.scene.ob').getBoundingClientRect(),h=document.querySelector('.obsheet').getBoundingClientRect();
    return {fill:Math.abs(c.bottom-s.bottom)<2,mid:Math.abs((h.top+h.bottom)/2-(s.top+s.bottom)/2)<s.height*.08}})()""")
  check(n['fill'] and n['mid'],f'{tag}: name step fills the screen and its card sits in the middle ({n})')
  await pg.fill('#obnm','Mia');await pg.locator('#obnext').click();await pg.wait_for_timeout(300);await pg.locator('#obyes').click()
  await picker(pg)
  fam=await pg.evaluate("""(()=>{const c=[...document.querySelectorAll('.orfamcard')],nx=document.querySelector('#ornext').getBoundingClientRect(),W=innerWidth,H=innerHeight;
    const rs=c.map(e=>e.getBoundingClientRect());let ov=0;for(let i=0;i<rs.length;i++){for(let j=i+1;j<rs.length;j++){const a=rs[i],b=rs[j];if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)ov++}if(rs[i].bottom+2>nx.top&&rs[i].left<nx.right&&nx.left<rs[i].right)ov++}
    return {n:c.length,fams:c.map(e=>e.dataset.f),win:c.map(e=>{const w=e.querySelector('.orfamwin');return !!w&&/px.scenes./.test(w.style.backgroundImage)&&!!w.querySelector('.px-echo')}),
      inview:rs.every(b=>b.left>=0&&b.top>=0&&b.right<=W&&b.bottom<=H)&&nx.bottom<=H,ov,clip:c.map(e=>{const l=e.querySelector('.orfamlbl');return l.scrollWidth<=l.clientWidth+1}),
      sprIn:c.map(e=>{const w=e.querySelector('.orfamwin').getBoundingClientRect(),p=e.querySelector('.px-echo').getBoundingClientRect();return p.left>=w.left-1&&p.right<=w.right+1&&p.bottom<=w.bottom+1})}})()""")
  check(fam['n']==6 and sorted(fam['fams'])==sorted(SCN),f'{tag}: six family cards ({fam["fams"]})')
  check(all(fam['win']),f'{tag}: every family card has a scene window + a real family Echo ({fam["win"]})')
  check(fam['inview'] and fam['ov']==0,f'{tag}: family cards + Next all on screen, no overlaps ({fam["ov"]})')
  check(all(fam['clip']),f'{tag}: no clipped family labels');check(all(fam['sprIn']),f'{tag}: each Echo stands inside its window')
  await scan(pg,f'{tag} families')
  await pg.locator('.orfamcard[data-f="whimber"]').click();await pg.wait_for_timeout(300)
  ck=await pg.evaluate("getComputedStyle(document.querySelector('.orfamcard.sel'),'::after').content")
  check(ck=='"\u2713"',f'{tag}: selected card shows a real check mark ({ck!r})')
  check(not await pg.locator('#ornext').is_disabled(),f'{tag}: Next enabled after a pick')
  await pg.locator('#ornext').click();await pg.wait_for_timeout(500)
  check('grove_dusk' in await pg.evaluate(BG),f'{tag}: animal step in the Wingsong grove')
  check(all(await pg.evaluate(INVIEW,'.orcard,#orback,#ornext')),f'{tag}: animal cards + buttons on screen')
  await pg.locator('.orcard[data-a="owl"]').click();await pg.locator('#ornext').click();await pg.wait_for_timeout(500)
  check(all(await pg.evaluate(INVIEW,'.orchip,#orunsure')),f'{tag}: colour chips on screen');await scan(pg,f'{tag} colours')
  await pg.locator('.orchip >> nth=0').click();await pg.wait_for_timeout(900)
  check('grove_dusk' in await pg.evaluate(BG),f'{tag}: invite in the Wingsong grove');await scan(pg,f'{tag} invite')
  await through_invite(pg,'name');await pg.wait_for_timeout(400)
  check(all(await pg.evaluate(INVIEW,'.ornm,#ormore,#ortype,#orkeep,.orsprite')),f'{tag}: naming step on screen');await scan(pg,f'{tag} naming')
  await pg.locator('#orkeep').click();await pg.wait_for_selector('.wu',timeout=10000);await pg.wait_for_timeout(800)
  check(all(await pg.evaluate(INVIEW,'.wubub,.wugo,.wutray')),f'{tag}: warm-up intro on screen');await scan(pg,f'{tag} warm-up')
  # Dec 31 pass 2 (Daniel: dead space): the warm-up canvas spans the whole screen height; hidden sprites stay hidden; the Echo stands big on the stump
  f=await pg.evaluate("""(()=>{const s=document.querySelector('#screen').getBoundingClientRect(),c=document.querySelector('.wucv').getBoundingClientRect(),k=s.width/180,
    e=document.querySelector('.wuecho .px-echo').getBoundingClientRect(),g=document.querySelector('.wugo').getBoundingClientRect(),b=document.querySelector('.wubub').getBoundingClientRect();
    return {fill:Math.abs(c.top-s.top)<2&&Math.abs(c.bottom-s.bottom)<2,hid:[...document.querySelectorAll('.wu [hidden]')].every(x=>getComputedStyle(x).display==='none'),
      big:e.height/k>=71,gap:(g.top-e.bottom)/k,clear:b.bottom<=e.top+1}})()""")
  check(f['fill'],f'{tag}: warm-up canvas fills the screen height');check(f['hid'],f'{tag}: hidden warm-up sprites (heart, glow, cue) are not drawn')
  check(f['big'] and f['clear'],f'{tag}: the Echo stands 1.5x-2x on the stump, clear of the speech card ({f})');check(f['gap']>=16,f'{tag}: "Let\'s play!" sits well below the Echo ({f["gap"]:.0f})')
  await pg.locator('.wu [data-press="go"]').click()
  # skip to the bird moment quickly: tap through copy + beat
  await pg.wait_for_selector('.wu [data-press="sol"]',timeout=15000)
  await pg.wait_for_selector('.wu [data-press="beat"]',timeout=40000)
  await pg.wait_for_selector('.wu [data-press="L"]',timeout=40000)
  check(await wait(pg,"document.querySelector('.wuchirp.l.sing')",8000),f'{tag}: the left bird sings')
  await pg.wait_for_timeout(260)
  s=await pg.evaluate("""(()=>{const b=[...document.querySelectorAll('.wuchirp')],k=document.querySelector('#screen').getBoundingClientRect().width/180;
    return {sing:b.map(e=>e.classList.contains('sing')),glow:b.map(e=>+getComputedStyle(e.querySelector('.wusbglow')).opacity),note:getComputedStyle(b[0].querySelector('.wusbnotes b')).animationName,
      flap:getComputedStyle(b[0].querySelector('.wusbird')).animationName,w:b.map(e=>e.querySelector('.wusbird').getBoundingClientRect().width),
      inview:b.every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight})}})()""")
  check(s['sing']==[True,False],f'{tag}: only the singing bird is singing ({s["sing"]})')
  check(s['glow'][0]>.5 and s['glow'][1]<.05,f'{tag}: glow on the singing bird only ({s["glow"]})')
  check(s['note']=='wusbnote' and s['flap']=='wusbsing',f'{tag}: notes rise + beak/wings move ({s["note"]},{s["flap"]})')
  check(min(s['w'])>=60,f'{tag}: birds are big on a phone ({s["w"]} css px)');check(s['inview'],f'{tag}: birds on screen')
  await pg.screenshot(path=f'/tmp/kai_open_{tag}.png')
  check(not errs,f'{tag}: no console / page errors or failed requests ({errs[:3]})')
  await ctx.close()
async def fam_run(b,fid):
  ctx,pg,errs=await start(b,390,844);await to_picker(pg)
  await pg.locator(f'.orfamcard[data-f="{fid}"]').click();await pg.locator('#ornext').click();await pg.wait_for_timeout(500)
  bg=await pg.evaluate(BG);check(f'{SCN[fid]}_dusk' in bg,f'{fid}: animal step uses its home scene ({bg[-50:]})')
  await pg.locator('.orcard[data-a] >> nth=0').click();await pg.locator('#ornext').click();await pg.wait_for_timeout(400)
  check(f'{SCN[fid]}_dusk' in await pg.evaluate(BG),f'{fid}: colour step uses its home scene')
  await pg.locator('.orchip >> nth=0').click();await pg.wait_for_timeout(900)
  check(f'{SCN[fid]}_dusk' in await pg.evaluate(BG),f'{fid}: invite uses its home scene')
  check(all(await pg.evaluate(INVIEW,'.orsprite,#orbr .btn,#orbr button')),f'{fid}: invite Echo + button on screen')
  check(not errs,f'{fid}: no errors ({errs[:3]})')
  await ctx.close()
async def main():
  srv=RS(('127.0.0.1',PORT),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--headless=new','--autoplay-policy=no-user-gesture-required'])
    for w,h in SIZES:await size_run(b,w,h)
    for fid in SCN:await fam_run(b,fid)
    await b.close()
  srv.shutdown()
  print(f'opening polish phone test: {n[0]} checks, {len(bad)} failed')
  sys.exit(1 if bad else 0)
asyncio.run(main())
