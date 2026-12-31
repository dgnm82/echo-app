#!/usr/bin/env python3
# Menu polish pass (Dec 31, 2026): open every post-game end card, post-music end/save card and every other menu, sheet, picker and overlay
# at 375x667, 390x844 and 430x932 and assert: nothing clipped or past the screen edge, no overlapping sibling buttons, primary buttons are
# comfortable tap targets (>= 44 CSS px), child-safe copy, 0 console / page errors.
# Usage: python3 tests/phone_menu_polish_test.py [WxH ...] [--shots DIR] [--loose] [--only=a,b]   (serves this worktree on MENU_PORT, default 8852)
import asyncio,os,sys,re,threading,http.server,socketserver,json
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,os.path.join(ROOT,'tests'))
from playwright.async_api import async_playwright
from origin_pick import pick,through_invite,nocam
PORT=int(os.environ.get('MENU_PORT','8852'));URL=f'http://127.0.0.1:{PORT}/index.html'
SHOTS=sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else None
LOOSE='--loose' in sys.argv
SIZES=[tuple(map(int,a.split('x'))) for a in sys.argv[1:] if re.fullmatch(r'\d+x\d+',a)] or [(375,667),(390,844),(430,932)]
bad=[];n=[0];report={}
def check(c,m):
  n[0]+=1
  if not c:bad.append(m);print('FAIL',m)
BANNED=re.compile(r'\bbond\b|secret song|undefined|big-kid|little-kid|big kid|little kid|\beasy\b|grown-?ups?|parent',re.I)
class H(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k):super().__init__(*a,directory=ROOT,**k)
  def log_message(s,*a):pass
  def handle(s):
    try:super().handle()
    except (BrokenPipeError,ConnectionResetError):pass   # the browser dropped a request mid-send (navigation): not a test failure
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
CLEAN="(()=>{document.querySelectorAll('.full,.panel,.book,.sjwrap,.msnpage,.msn-page,.pcwrap').forEach(f=>f.remove());document.getElementById('overlay').innerHTML='';CONFIG.ambientMin=999;CONFIG.ambientMax=999;const t=document.getElementById('toast');if(t)t.classList.remove('on')})()"
async def clean(pg):await pg.evaluate(CLEAN)
async def home(pg):
  await pg.evaluate("(()=>{try{if(window.EchoBack)EchoBack.stop();if(window.Harmonies)Harmonies.stop();if(window.Duet)Duet.stop();if(window.JamPad)JamPad.stop();if(window.BandJam)BandJam.stop()}catch(e){}document.querySelectorAll('.g2card,.full,.panel,.book').forEach(c=>c.remove());document.getElementById('overlay').innerHTML='';__echo.home()})()")
  await wait(pg,"!!document.getElementById('feed')",8000);await pg.wait_for_timeout(500);await clean(pg)
  await pg.evaluate("(()=>{localStorage.setItem('echo-dev-lessons','0');const b=document.getElementById('b');if(b)b.style.display='none'})()")
async def meet(pg):
  await pg.goto(URL);await pg.evaluate("window.__wiped=1;localStorage.clear()");await pg.reload();await pg.wait_for_timeout(800)
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count():break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes')
  await pick(pg,'fox');await T(pg,'#ornext',300);await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name');await T(pg,'#orkeep',1000)
  await wait(pg,"!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)",12000);await pg.wait_for_timeout(1500)
  for _ in range(40):
    if await pg.evaluate("!!document.getElementById('feed')&&!document.querySelector('.wu,.warmup,#wu')"):break
    await pg.mouse.click(int(pg.viewport_size['width']/2),int(pg.viewport_size['height']/2));await pg.wait_for_timeout(600)
  await clean(pg);await pg.wait_for_timeout(600)
# a rich save so every menu has real content: foods, treasures, stickers, memories, tunes, talents
SEED="""(()=>{localStorage.setItem('echo-dev-lessons','0');const S=__echo.state;S.days=14;S.needs.food=30;S.needs.rest=40;S.talents=['Pairs','Digging'];
  S.treasures=(S.treasures||[]).concat(['Shiny pebble','Shiny pebble','Acorn cap','Blue shell']);S.stickers=(S.stickers||[]).concat(['Gold star','Gold star','Pairs pro']);
  S.memories=(S.memories||[]).concat(['You like to share','We dug two rows','You found my favorite food','Rain makes puddles','We sang a long tune']);
  const J=SongJar,j=J.load();j.phrases=[];j.myTunes=[];j.jamSongs=[];J.save(j);try{JamPad.clearStorage()}catch(e){}
  J.saveMyTune({title:'Moon Hop',steps:[0,2,4,5,4],bpm:100,fam:'slyte'});J.saveMyTune({title:'Rain Song',steps:[4,2,0,2],bpm:96,fam:'slyte'});
  localStorage.setItem('echo-proto-v1',JSON.stringify(S));__echo.home()})()"""
# layout audit of one menu root: horizontal fit, sibling overlap, tap sizes, copy
AUDIT=r"""(sel)=>{const vw=innerWidth;const roots=[...document.querySelectorAll(sel)].filter(e=>e.offsetParent||getComputedStyle(e).position==='fixed');
  if(!roots.length)return null;const out={clip:[],over:[],small:[],text:''};
  const vis=e=>{const s=getComputedStyle(e);if(s.visibility==='hidden'||s.display==='none'||+s.opacity<.05)return false;const r=e.getBoundingClientRect();return r.width>1&&r.height>1};
  const scroller=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(/auto|scroll/.test(s.overflowX)&&p.scrollWidth>p.clientWidth+1)return p}return null};
  const R=n=>Math.round(n);
  const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):''))+'«'+(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,18)+'»';
  for(const root of roots){out.text+=root.innerText+' ';
    const els=[root,...root.querySelectorAll('*')].filter(vis);
    for(const e of els){if(e.closest('svg')&&e.tagName!=='svg')continue;const r=e.getBoundingClientRect();
      if(scroller(e))continue;
      const big=e.tagName==='BUTTON'||e.matches('[role=button],.btn,.chip,.pill,h1,h2,b,p,span,small,label')||e===root;
      if(big&&!(e===root&&r.width>=vw-1)&&(r.left<1.5||r.right>vw-1.5))out.clip.push(name(e)+' '+R(r.left)+'..'+R(r.right));
      if(e.matches('button,.btn,p,span,b,h1,h2,small')&&e.scrollWidth>e.clientWidth+2&&e.clientWidth>0&&!/auto|scroll/.test(getComputedStyle(e).overflowX))out.clip.push('text-clip '+name(e)+' '+e.scrollWidth+'>'+e.clientWidth)}
    for(const b of root.querySelectorAll('.g2rs-play,.g2rs-save,.g2bj')){
      if(!vis(b))continue;
      const r=b.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(b);const t=range.getBoundingClientRect();
      if(t.left<r.left+1||t.right>r.right-1)out.clip.push('label outside '+name(b)+' '+R(t.left)+'..'+R(t.right)+' in '+R(r.left)+'..'+R(r.right))}
    const btns=els.filter(e=>e.matches('button,[role=button],.btn'));
    const top=btns.filter(b=>!btns.some(o=>o!==b&&o.contains(b)));
    for(let i=0;i<top.length;i++)for(let j=i+1;j<top.length;j++){const a=top[i].getBoundingClientRect(),d=top[j].getBoundingClientRect();
      if(a.left<d.right-1&&d.left<a.right-1&&a.top<d.bottom-1&&d.top<a.bottom-1)out.over.push(name(top[i])+' x '+name(top[j]))}
    for(const b of top){if(!b.matches('.g2btns .btn,.g2card .btn,.memdone button,.choices .btn,.mempickbtn,.bktab,.mcard .btn,.panel .btn,.gexplain button,.mlacts button,#x,.sjcard .btn,.jp-tunesheet button'))continue;
      const r=b.getBoundingClientRect();if(r.height<43.5||r.width<43.5)out.small.push(name(b)+' '+R(r.width)+'x'+R(r.height))}}
  return out}"""
async def eapi(pg):
  await pg.evaluate("(()=>{const s=EchoBack.start;EchoBack.start=a=>{window.__eapi=a;EchoBack.start=s;return s(a)};})()")
async def music_menu(pg,label):
  await T(pg,'#play',600);await pg.locator('.choices .btn[data-i="1"]').first.click();await pg.wait_for_timeout(600)
  await pg.locator('.choices .btn',has_text=label).first.click()
async def o_play_top(pg):await T(pg,'#play',700);return '#overlay .choices'
async def o_play_games(pg):await T(pg,'#play',600);await pg.locator('.choices .btn[data-i="0"]').first.click();await pg.wait_for_timeout(600);return '#overlay .choices'
async def o_play_music(pg):await T(pg,'#play',600);await pg.locator('.choices .btn[data-i="1"]').first.click();await pg.wait_for_timeout(600);return '#overlay .choices'
async def o_pairs_pick(pg):await pg.evaluate("__echo.memoryGame()");await wait(pg,"!!document.querySelector('.mempickbtn')",5000);await pg.wait_for_timeout(600);return '.mempickwrap'
async def o_feed(pg):await pg.evaluate("__echo.state.needs.food=25");await T(pg,'#feed',700);return '#overlay .choices'
async def o_rest(pg):await pg.evaluate("__echo.state.needs.rest=30");await T(pg,'#rest',700);return '#overlay .choices'
async def o_comfort(pg):await T(pg,'#comfort',700);return '#overlay .choices'
async def o_talk(pg):await pg.evaluate("__echo.choices([['⭐','Yes!'],['💗','Tell me more'],['🌙','Maybe later']],()=>{})");await pg.wait_for_timeout(600);return '#overlay .choices'
async def o_book_us(pg):await pg.evaluate("__echo.book()");await pg.wait_for_timeout(700);return '.book'
async def o_book_music(pg):await pg.evaluate("__echo.book()");await pg.wait_for_timeout(500);await T(pg,'[data-bktab="music"]',500);return '.book'
async def o_book_us_end(pg):
  await pg.evaluate("__echo.book()");await pg.wait_for_timeout(500);await pg.evaluate("(()=>{const b=document.querySelector('.book');b.scrollTop=b.scrollHeight})()");await pg.wait_for_timeout(400);return '.book'
async def o_listening(pg):
  await pg.evaluate("__echo.book()");await pg.wait_for_timeout(500);await T(pg,'[data-bktab="music"]',400)
  if await pg.locator('#msntab').count():await T(pg,'#msntab',900)
  else:await pg.evaluate("Missions.page(document.querySelector('.book').parentElement)");await pg.wait_for_timeout(900)
  return await pg.evaluate("(()=>{const c=[...document.querySelectorAll('[class*=msn]')].filter(e=>e.offsetParent&&!e.closest('.book')).sort((a,b)=>b.getBoundingClientRect().height-a.getBoundingClientRect().height)[0];return c?'.'+[...c.classList].join('.'):null})()")
async def o_songjar(pg):await pg.evaluate("__echo.openSongJar()");await wait(pg,"!!document.querySelector('.sjcard')",4000);await pg.wait_for_timeout(500);return '.sjcard'
async def o_how(pg):await T(pg,'#bond',700);return '.panel'
async def o_settings(pg):await pg.evaluate("__echo.pcSettings()");await pg.wait_for_timeout(700);return '.pcwrap,.full,.panel,.mcard'
async def o_places(pg):
  await pg.evaluate("(()=>{const S=__echo.state;S.bond=900;S.days=40;(S.badges=S.badges||[]).push('place')})()")
  await pg.evaluate("__echo.scene.picker()");await pg.wait_for_timeout(700);return '.mcard.places'
async def o_milestone(pg):await pg.evaluate("__echo.milestone('talent4')");await pg.wait_for_timeout(900);return '.full .mcard'
async def o_help_game(pg):
  await pg.evaluate("localStorage.setItem('echo-dev-lessons','1')")
  await pg.evaluate("__echo.catchGame()");await wait(pg,"!!document.getElementById('gs')",6000);await pg.wait_for_timeout(1500)
  await pg.evaluate("(()=>{document.querySelectorAll('.gexplain').forEach(e=>e.remove())})()")
  if not await pg.locator('#helpq').count():return None
  await T(pg,'#helpq',900);return '.gexplain'
async def o_help_music(pg):
  await pg.evaluate("localStorage.setItem('echo-dev-lessons','1')")
  await eapi(pg);await pg.evaluate("__echo.eib()");await wait(pg,"!!window.__eapi",8000);await pg.wait_for_timeout(900)
  await pg.evaluate("document.querySelectorAll('.mlesson').forEach(e=>e.remove())")
  if not await pg.locator('#helpq').count():return None
  await T(pg,'#helpq',900);return '.mlesson,.gexplain'
async def o_eib_top(pg):
  await eapi(pg);await pg.evaluate("__echo.eib()");await wait(pg,"!!window.__eapi",8000);await pg.wait_for_timeout(900)
  await pg.evaluate("document.querySelectorAll('.mlesson,.gexplain').forEach(e=>e.remove())");return '#app>.top'
async def o_inst_pick(pg):
  await eapi(pg);await pg.evaluate("__echo.eib()");await wait(pg,"!!window.__eapi",8000);await pg.wait_for_timeout(900)
  await pg.evaluate("document.querySelectorAll('.mlesson,.gexplain').forEach(e=>e.remove())")
  b=pg.locator('#app>.top button:not(#helpq):not(#quit)')
  if not await b.count():return None
  await b.first.click();await pg.wait_for_timeout(800)
  return '#app>.top'   # the instrument pill cycles voices in place (no sheet): the bar must still fit with the new name
async def o_jp_tunes(pg):
  await pg.evaluate("__echo.openJamPad()");await wait(pg,"!!document.getElementById('jp-droptune')",6000);await pg.wait_for_timeout(500)
  if not await pg.locator('#jp-droptune').count():return None
  await T(pg,'#jp-droptune',600);return '.jp-tunesheet'
async def e_pairs(pg):
  await pg.evaluate("__echo.state.bridgeN=0;__echo.memoryGame()");await pg.wait_for_timeout(500)
  if await pg.locator('.mempickbtn[data-mode="small"]').count():await T(pg,'.mempickbtn[data-mode="small"]',700)
  await wait(pg,"window.__mem&&__mem.cards",6000)
  for _ in range(30):
    if await pg.evaluate("!!document.querySelector('.memdone')"):break
    i=await pg.evaluate("(()=>{const c=__mem.cards;for(let i=0;i<c.length;i++)if(!c[i].paired)return i;return -1})()")
    if i<0:break
    j=await pg.evaluate(f"MemoryEngine.partner(__mem,{i})");await pg.evaluate(f"__memTap({i})");await pg.wait_for_timeout(120);await pg.evaluate(f"__memTap({j})");await pg.wait_for_timeout(380)
  await wait(pg,"!!document.querySelector('.memdone #memdonebtn')",8000);await pg.wait_for_timeout(3200);return '.memdone'
async def e_dig(pg):
  await pg.evaluate("__echo.linesGame()");await wait(pg,"window.__dig&&__dig.grid",6000);await pg.wait_for_timeout(400)
  await pg.evaluate("(()=>{const g=__dig;for(let r=0;r<2;r++)g.grid[g.h-1-r]=Array(g.w).fill('dirt').map((c,x)=>x<g.w-1?c:null);})()")
  await pg.evaluate("(()=>{const g=__dig;g.piece.cells=[[0,0],[0,1]];g.piece.x=g.w-1;LinesEngine.drop(g);__digAfter()})()");await pg.wait_for_timeout(100)
  for _ in range(90):
    if await pg.evaluate("__dig.done"):break
    await pg.click('#kB');await pg.wait_for_timeout(40)
  await wait(pg,"!!document.querySelector('.g2card')",8000);await pg.wait_for_timeout(2600);return '.g2card'
async def e_catch(pg):
  await pg.evaluate("__echo.state.bridgeN=0;__echo.catchGame()");await wait(pg,"!!(window.__catch&&window.__catchFinish)",6000);await pg.wait_for_timeout(1500)
  await pg.evaluate("(()=>{for(let k=1;k<=6;k++)__catch.ev.push({type:'catch',streak:k});__catch.n=6})()");await pg.wait_for_timeout(500)
  await pg.evaluate("__catch.longest=12;__catch.golds=0;__catchFinish();0");await wait(pg,"!!document.querySelector('.g2card')",8000);await pg.wait_for_timeout(2600);return '.g2card'
async def e_stack(pg):
  await pg.evaluate("__echo.state.bridgeN=2;__echo.stackGame()");await wait(pg,"window.__stack&&window.__stackPress",6000);await pg.wait_for_timeout(800)
  await pg.evaluate("__stack.perfects=2;__stack.sx=__stack.top+300;__stackPress()");await wait(pg,"!!document.querySelector('.g2card')",8000);await pg.wait_for_timeout(2600);return '.g2card'
async def e_run(pg):
  await pg.evaluate("__echo.runGame()");await wait(pg,"window.__run&&window.__runFinish",8000);await pg.wait_for_timeout(1200)
  await pg.evaluate("__runFinish()");await wait(pg,"!!document.querySelector('.g2card')",8000);await pg.wait_for_timeout(2600);return '.g2card'
async def m_eib(pg):
  await eapi(pg);await pg.evaluate("__echo.eib()");await wait(pg,"!!window.__eapi",8000);await pg.wait_for_timeout(600)
  await pg.evaluate("__eapi.onTune('same');__eapi.onTune('same');__eapi.onDone(true)");await wait(pg,"!!document.querySelector('.g2card.g2music')",5000);await pg.wait_for_timeout(1500);return '.g2card'
async def m_duet(pg):
  await pg.evaluate("(()=>{const s=Duet.start;Duet.start=a=>{window.__dapi=a;Duet.start=s;return s(a)};})()")
  await music_menu(pg,'Duet');await wait(pg,"!!window.__dapi",8000);await pg.wait_for_timeout(500)
  await pg.evaluate("__dapi.onTurn();__dapi.onTurn();__dapi.onDone(true)");await wait(pg,"!!document.querySelector('.g2card.g2music')",5000);await pg.wait_for_timeout(1500);return '.g2card'
async def m_harm(pg):
  await pg.evaluate("(()=>{const s=Harmonies.start;Harmonies.start=a=>{window.__hapi=a;Harmonies.start=s;return s(a)};})()")
  await music_menu(pg,'Harmonies');await wait(pg,"!!window.__hapi",8000);await pg.wait_for_timeout(700)
  await pg.evaluate("__hapi.onDone({turns:4,steps:[0,2,4,2],mode:'harmony'})");await wait(pg,"!!document.querySelector('.g2card.g2music')",5000);await pg.wait_for_timeout(1500);return '.g2card'
async def m_jam(pg):
  await pg.evaluate("__echo.openJamPad()");await wait(pg,"!!document.getElementById('jp-save')",6000);await pg.wait_for_timeout(500)
  await pg.evaluate("JamPad.dropTune({title:'Test',steps:[0,2,4,5]})");await pg.wait_for_timeout(300)
  await T(pg,'#jp-save',1600);await wait(pg,"!!document.querySelector('.g2card')",5000);await pg.wait_for_timeout(800);return '.g2card'
SURF=[('post_game','pairs_end',e_pairs),('post_game','dig_end',e_dig),('post_game','catch_end',e_catch),('post_game','stack_end',e_stack),('post_game','run_end',e_run),
  ('post_music','eib_end',m_eib),('post_music','duet_end',m_duet),('post_music','harmonies_end',m_harm),('post_music','jampad_end',m_jam),('post_music','jampad_tunes',o_jp_tunes),('post_music','songjar',o_songjar),
  ('other','play_top',o_play_top),('other','play_games',o_play_games),('other','play_music',o_play_music),('other','pairs_picker',o_pairs_pick),
  ('other','feed',o_feed),('other','rest',o_rest),('other','comfort',o_comfort),('other','talk_choices',o_talk),
  ('other','book_us',o_book_us),('other','book_us_end',o_book_us_end),('other','book_music',o_book_music),('other','listening',o_listening),
  ('other','how',o_how),('other','settings',o_settings),('other','milestone',o_milestone),
  ('other','help_game',o_help_game),('other','help_music',o_help_music),('other','eib_topbar',o_eib_top),('other','eib_inst_switch',o_inst_pick),('other','places',o_places)]
ONLY=[a.split('=')[1].split(',') for a in sys.argv if a.startswith('--only=')]
async def run(b,w,h):
  tag=f'{w}x{h}';ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True);await nocam(ctx)
  pg=await ctx.new_page();errs=[];miss=[]
  pg.on('pageerror',lambda e:errs.append('page: '+str(e)))
  pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
  pg.on('response',lambda r:miss.append(r.url) if r.status>=400 else None)
  await meet(pg);await pg.evaluate(SEED);await pg.wait_for_timeout(900);await home(pg)
  for cat,name,op in SURF:
    if ONLY and name not in ONLY[0]:continue
    try:sel=await asyncio.wait_for(op(pg),40)
    except Exception as e:sel=None;print('open error',tag,name,repr(e)[:200])
    a=await pg.evaluate(AUDIT,sel) if sel else None
    report.setdefault(tag,{})[name]=a
    if SHOTS:
      d=os.path.join(SHOTS,tag);os.makedirs(d,exist_ok=True);await pg.screenshot(path=os.path.join(d,name+'.png'))
    check(a is not None,f'{tag} {name}: opens ({sel})')
    if a:
      check(not a['clip'],f'{tag} {name}: nothing clipped or past the edge {a["clip"][:5]}')
      check(not a['over'],f'{tag} {name}: no overlapping buttons {a["over"][:4]}')
      check(not a['small'],f'{tag} {name}: tap targets >= 44px {a["small"][:6]}')
      if sel=='#overlay .choices':   # Echo's line above a choice menu stays fully below the top bar and above the options
        await pg.evaluate("__echo.talk('That was a great romp! Shall we play Echo It Back now?',4000)");await pg.wait_for_timeout(500)
        bb=await pg.evaluate("(()=>{const b=[...document.querySelectorAll('.bubble')].find(x=>x.offsetParent&&x.textContent.trim());const t=document.querySelector('#app>.top,.top');const c=document.querySelector('#overlay .choices');if(!b||!t||!c)return null;const r=b.getBoundingClientRect();const sc=document.getElementById('sc');return {top:r.top,bar:t.getBoundingClientRect().bottom,bot:r.bottom,menu:c.getBoundingClientRect().top,lift:sc&&+sc.dataset.lift||0,sct:sc?sc.getBoundingClientRect().top:0,k:sc?sc.getBoundingClientRect().width/180:0}})()")
        check(bb is None or (bb['top']>=bb['bar']-1 and bb['bot']<=bb['menu']+1),f'{tag} {name}: Echo line sits between the top bar and the menu {bb}')
        if SHOTS and bb:await pg.screenshot(path=os.path.join(SHOTS,tag,name+'_line.png'))
      check(name=='settings' or not BANNED.search(a['text']),f'{tag} {name}: child-safe copy {BANNED.findall(a["text"])}')
    await home(pg)
  check(not errs,f'{tag}: 0 console/page errors {errs[:4]}');check(not miss,f'{tag}: 0 404s {miss[:4]}')
  await ctx.close()
async def main():
  srv=RS(('127.0.0.1',PORT),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--headless=new','--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for w,h in SIZES:await run(b,w,h)
    await b.close()
  if SHOTS:json.dump(report,open(os.path.join(SHOTS,'audit.json'),'w'),indent=1)
  print(f'{n[0]-len(bad)}/{n[0]} checks passed')
  if bad and not LOOSE:sys.exit(1)
  print('MENU POLISH OK' if not bad else 'MENU POLISH: issues listed above')
asyncio.run(main())
