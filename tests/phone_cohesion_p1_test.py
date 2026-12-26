#!/usr/bin/env python3
# Cohesion Phase 1 (Dec 25, 2026): every Phase 1 deliverable at 375x667, 390x844 and 430x932, 0 console errors, 0 404s.
#   1 no "dev" button on Home (playtest tools in the grown-ups corner), Our places is a Home button, the heart meter opens How am I?
#   2 Memory Book = 3 tabs (Us / Music / Friends), lock pinned top-left, Us shows only this Echo, compact 3-across grids, no "none yet"
#   3 Song Jar: no glowing-notes meter / Voices cards, Sparkle Notes = surprise gift (no counter, no solfege), family game names
#   4 Harmonies + Jam Pad give Play credit + the goodbye line; family-aware sentence-case end-card titles; no "+N Song Jar"; no numbers
#     in How am I?; bond-up stage "Song in bloom" (no "Full song")
#   5 Play -> Music: a custom pixel icon on every item, no emoji
# Usage: python3 tests/phone_cohesion_p1_test.py [--shots DIR]   (serves this worktree on a fresh port)
import asyncio,os,sys,json,re,threading,http.server,socketserver
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,os.path.join(ROOT,'tests'))
from playwright.async_api import async_playwright
from origin_pick import pick,to_family,through_invite,nocam
PORT=int(os.environ.get('COH_PORT','8931'));URL=f'http://127.0.0.1:{PORT}/index.html'
SHOTS=sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else None
bad=[];n=[0]
def check(c,m):
  n[0]+=1
  if not c:bad.append(m);print('FAIL',m)
class H(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k):super().__init__(*a,directory=ROOT,**k)
  def log_message(s,*a):pass
class RS(socketserver.ThreadingMixIn,socketserver.TCPServer):allow_reuse_address=True;daemon_threads=True
async def T(pg,sel,ms=300):
  await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms=8000):
  for _ in range(ms//100):
    try:
      if await pg.evaluate(js):return True
    except Exception:pass
    await pg.wait_for_timeout(100)
  return False
async def clean(pg):
  await pg.evaluate("document.querySelectorAll('.full,.panel,.book,.sjwrap').forEach(f=>f.remove());document.getElementById('overlay').innerHTML='';CONFIG.ambientMin=999;CONFIG.ambientMax=999")
async def reopen(pg,url):   # a returning player lands on the title: Tap to start -> Home
  await pg.goto(url);await pg.wait_for_timeout(1200)
  if await pg.locator('#obgo').count():await T(pg,'#obgo',500)
  await wait(pg,"!!document.getElementById('feed')",10000);await pg.wait_for_timeout(800);await clean(pg)
async def shot(pg,name,w):
  if SHOTS and w==390:await pg.screenshot(path=os.path.join(SHOTS,name))
async def meet(pg,animal=None,fam=None):
  await pg.goto(URL);await pg.evaluate("window.__wiped=1;localStorage.clear()");await pg.reload();await pg.wait_for_timeout(800)
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count():break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes')
  if fam:
    await to_family(pg,fam);await pg.locator('.orcard[data-a]').first.click();await pg.wait_for_timeout(250)
  else:await pick(pg,animal)
  await T(pg,'#ornext',300);await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name');await T(pg,'#orkeep',1000)
  await wait(pg,"!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)",12000)
  await pg.wait_for_timeout(1500)
  for _ in range(40):
    if await pg.evaluate("!!document.getElementById('feed')&&!document.querySelector('.wu,.warmup,#wu')"):break
    await pg.mouse.click(int(pg.viewport_size['width']/2),int(pg.viewport_size['height']/2));await pg.wait_for_timeout(600)
  await clean(pg);await pg.wait_for_timeout(600)
# a long-lived save: a past Echo (Pip) whose archive holds the first part of every carried list; the rest is this Echo's own
POP="""(()=>{const S=__echo.state;S.days=18;S.bond=300;
  const past={stickers:['Old Hop'],foods:['🥕 Carrot'],memories:['Pip liked the moon'],treasures:['Blue feather'],songMoments:[{from:1,to:2,day:2}]};
  S.stickers=['Old Hop','Twinkle Hop','Moon Skip','Pancake Pro','First Catch','Sunbeam Hop','Twinkle Hop','Bell Tune'];S.eibSongs={'Bell Tune':{fam:'slyte',song:[[1,0,12],[3,0,12],[5,0,12]]}};
  S.talents=['Radar Ears','Super Jumper'];S.foods=['🥕 Carrot','🍓 Strawberry','🍎 Apple','🫐 Blueberry','🍯 Honey'];delete S.tasted;
  S.treasures=['Blue feather','Shiny pebble','Acorn cap','Shiny pebble'];
  S.memories=['Pip liked the moon','We found out you like the rain sound','Pancakes go wobble','You hum when you nap','Clouds can look like hats','We hid in the long grass'];
  S.keepsake={type:'songleaf',name:'Golden Songleaf'};S.bondMoments=[{from:1,to:2,day:2},{from:2,to:3,day:9},{from:3,to:4,day:15}];S.bondShown=4;
  S.badges=(S.badges||[]).concat(['place']);
  S.echoHistory=[Object.assign({key:'Pip@1',name:'Pip',kind:'owl',family:'Wingsongs',days:24,how:'farewell',farewellAt:Date.now()-40*864e5,keepsake:{type:'songfeather',name:'Star Feather'},talents:['Night Vision'],
    checkins:[{day:1,delivered:true,type:'postcard',text:'Hi Mia! I found a big sky.'}]},past)];S.pastEchoesCount=1;
  const J=__echo.songJar(),jar=J.load();jar.phrases=[];jar.myTunes=[];J.save(jar);
  J.discoverPhrase({source:'Berry Catch'});J.discoverPhrase({source:'Meadow Dash'});J.saveMyTune({title:'My Tune',steps:[0,2,4,2],bpm:104,fam:'slyte'});
  localStorage.setItem('echo-proto-v1',JSON.stringify(S));__echo.home()})()"""
async def run(b,w,h):
  tag=f'{w}x{h}';ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True);await nocam(ctx)
  pg=await ctx.new_page();errs=[];miss=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
  pg.on('response',lambda r:miss.append(r.url) if r.status>=400 else None)
  await meet(pg,'fox')
  await pg.evaluate(POP);await pg.wait_for_timeout(1200);await clean(pg)
  # ---- 1. Home
  hm=await pg.evaluate("""(()=>{const t=document.querySelector('.top');return {dbg:!!document.getElementById('dbg'),devTxt:[...document.querySelectorAll('#app button')].some(b=>b.textContent.trim()==='dev'),
     how:!!document.getElementById('how'),places:!!document.getElementById('places'),inTop:!!(t&&t.querySelector('#places')),bondLbl:(document.getElementById('bond')||{}).ariaLabel||document.getElementById('bond').getAttribute('aria-label')}})()""")
  check(not hm['dbg'] and not hm['devTxt'],f'{tag}: no "dev" button on the child Home ({hm})')
  check(hm['places'] and hm['inTop'],f'{tag}: Our places is a Home top-bar button ({hm})')
  check(not hm['how'] and hm['bondLbl']=='How am I?',f'{tag}: the heart meter is the How am I? door, no separate How am I? button ({hm})')
  await shot(pg,'home_390.png',w)
  await T(pg,'#places',500);check(await pg.evaluate("!!document.querySelector('.places')"),f'{tag}: Our places opens the places picker from Home');await clean(pg)
  await T(pg,'#bond',500)
  hw=await pg.evaluate("(()=>{const p=document.querySelector('.howpanel');return p?{t:p.innerText,fit:p.getBoundingClientRect().right<=innerWidth&&p.getBoundingClientRect().bottom<=innerHeight}:null})()")
  check(hw and all(k in hw['t'] for k in ('Food','Play','Rest','Hugs','Song')),f'{tag}: tapping the heart meter opens How am I? ({hw})')
  check(hw and not re.search(r'\d',hw['t']) and 'Day' not in hw['t'] and '/500' not in hw['t'],f'{tag}: How am I? shows no raw numbers ({hw and hw["t"]!r})')
  check(hw and hw['fit'],f'{tag}: How am I? fits the screen')
  await shot(pg,'how_am_i_390.png',w);await clean(pg)
  # grown-ups corner holds the playtest tools
  await pg.evaluate("__echo.pcSettings()");await pg.wait_for_timeout(400)
  check(await pg.evaluate("!!document.getElementById('pcdev')"),f'{tag}: Playtest tools row in the grown-ups corner')
  await T(pg,'#pcdev',400);check(await pg.evaluate("!!document.getElementById('b1')&&/Playtest tools/.test(document.body.innerText)"),f'{tag}: the grown-ups row opens the playtest tools');await clean(pg)
  await reopen(pg,URL+'?dev=1')
  check(await pg.evaluate("!!document.getElementById('dbg')"),f'{tag}: ?dev=1 still shows the dev button for playtests')
  await reopen(pg,URL)
  check(not await pg.evaluate("!!document.getElementById('dbg')"),f'{tag}: no dev button after a normal reload')
  # ---- 5. Play -> Music icons
  await T(pg,'#play',600);await pg.locator('.choices .btn[data-i="1"]').first.click();await pg.wait_for_timeout(700)
  mu=await pg.evaluate(r"""(async()=>{const ch=document.querySelector('.choices.musiclist');if(!ch)return null;const B=[...ch.querySelectorAll('.btn[data-i]')];
     const ic=B.map(b=>{const i=b.querySelector('.pxi');return i?i.dataset.icon:null});
     const urls=B.map(b=>{const i=b.querySelector('.pxi');const m=i&&getComputedStyle(i).backgroundImage.match(/url\("?([^")]+)/);return m?m[1]:null});
     const ok=await Promise.all(urls.map(u=>new Promise(r=>{if(!u)return r(0);const im=new Image();im.onload=()=>r(im.naturalWidth===16&&im.naturalHeight===16?1:0);im.onerror=()=>r(0);im.src=u})));
     const emo=/\p{Extended_Pictographic}|♪/u.test(ch.innerText);
     const fit=B.every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight});return {ic,ok,emo,fit,labels:B.map(b=>b.innerText.trim())}})()""")
  check(mu and mu['ic']==['echoback','jampad','duet','harmonies','songjar'],f'{tag}: Play -> Music items each have their own pixel icon ({mu and mu["ic"]})')
  check(mu and all(mu['ok']),f'{tag}: every Play -> Music icon is a crisp 16x16 PNG that loads ({mu and mu["ok"]})')
  check(mu and not mu['emo'] and mu['fit'],f'{tag}: no emoji in Play -> Music and every item fits ({mu})')
  await shot(pg,'play_music_390.png',w);await clean(pg)
  # ---- 2. Memory Book
  await T(pg,'#book',900)
  bk=await pg.evaluate("""(()=>{const d=document.querySelector('.book.bk3');if(!d)return null;const us=d.querySelector('[data-bkpane="us"]'),t=us.innerText,lk=d.querySelector('.bkhead #oblock'),x=d.querySelector('#x'),hd=d.querySelector('.bktop');
     const lr=lk.getBoundingClientRect(),xr=x.getBoundingClientRect(),hr=hd.getBoundingClientRect(),dr=d.getBoundingClientRect();
     const grids=[...us.querySelectorAll('.bkgrid')].map(g=>getComputedStyle(g).gridTemplateColumns.split(' ').length);
     return {tabs:[...d.querySelectorAll('[data-bktab]')].map(b=>b.textContent.trim()),t,all:d.innerText,
       lockCorner:lr.left-dr.left<20&&lr.top-hr.top<20&&lr.right<xr.left,lockInHead:hd.contains(lk),grids,hscroll:d.scrollWidth>d.clientWidth+1,
       mem:us.querySelectorAll('.bkmem').length,memVis:[...us.querySelectorAll('.bkmem')].filter(m=>!m.hidden).length,more:!!us.querySelector('#bkmore'),
       replay:us.querySelectorAll('[data-replay]').length,places:!!d.querySelector('#places'),jarInUs:!!us.querySelector('#bkjar')}})()""")
  check(bk and bk['tabs']==['Us','Music','Friends'],f'{tag}: Memory Book has 3 tabs Us / Music / Friends ({bk and bk["tabs"]})')
  check(bk and bk['lockInHead'] and bk['lockCorner'],f'{tag}: grown-ups lock pinned in the top-left corner of the header ({bk and bk["lockCorner"]})')
  t=bk['t'] if bk else ''
  check('18 days together' in t and 'day(s)' not in bk['all'],f'{tag}: portrait says "18 days together" (never "day(s)")')
  check('Good at Radar Ears and Super Jumper' in t and 'Talents' not in bk['all'],f'{tag}: talents folded into the "Good at" line on the portrait card')
  check('Quirk:' in t and 'Our song' in t and bk['replay']==1 and 'Song moments' not in bk['all'],f'{tag}: one "Our song" row with one Replay ({bk["replay"]})')
  check('Song in bloom' in t and 'Full song' not in bk['all'],f'{tag}: the stage name reads "Song in bloom"')
  check(all(x in t for x in ('Golden Songleaf','Shiny pebble','×2','Acorn cap')) and 'Keepsakes' not in bk['all'],f'{tag}: Treasures and Keepsakes merged into one grid with counts')
  check(all(x in t for x in ('Strawberry','Honey')) and 'Carrot' not in t,f'{tag}: Foods shows only the foods this Echo tasted (no past Echo carrot)')
  check('Twinkle Hop' in t and 'Old Hop' not in t and 'Bell Tune' not in t,f'{tag}: Stickers = this Echo only, tune stickers moved to Music')
  check('Blue feather' not in t and 'Pip liked the moon' not in t,f'{tag}: no past-Echo treasures or memories on Us')
  check(bk['mem']==5 and bk['memVis']==3 and bk['more'],f'{tag}: Things we figured out shows the latest 3 + More ({bk["mem"]}/{bk["memVis"]})')
  check('We hid in the long grass' in t.split('Things we figured out')[-1].split('\n')[1] if 'Things we figured out' in t else False,f'{tag}: the newest thing comes first')
  check(bk['grids'] and all(g==3 for g in bk['grids']) and not bk['hscroll'],f'{tag}: compact 3-across grids, no sideways scroll ({bk["grids"]})')
  check('none yet' not in bk['all'] and 'undefined' not in bk['all'] and not bk['places'] and not bk['jarInUs'] and 'Friends in the wild' not in bk['all'],f'{tag}: no "none yet", no Our places / Song Jar buttons in the book, no legacy Friends in the wild')
  check(not re.search(r'\bbond\b|secret song',bk['all'],re.I),f'{tag}: no "bond" / "secret song" in the book')
  await shot(pg,'book_us_390.png',w)
  await T(pg,'#bkmore',200);check(await pg.evaluate("document.querySelectorAll('.bkmem:not([hidden])').length===5&&!document.getElementById('bkmore')"),f'{tag}: More shows the rest')
  await T(pg,'[data-bktab="music"]',300)
  mt=await pg.evaluate("""(()=>{const d=document.querySelector('.book.bk3'),p=d.querySelector('[data-bkpane="music"]');return {vis:!p.hidden,t:p.innerText,jar:!!p.querySelector('#bkjar'),tune:!!p.querySelector('[data-eibsong="Bell Tune"]'),usHidden:d.querySelector('[data-bkpane="us"]').hidden,
     jarIcon:(p.querySelector('#bkjar .pxi')||{dataset:{}}).dataset.icon,hscroll:d.scrollWidth>d.clientWidth+1}})()""")
  check(mt['vis'] and mt['usHidden'] and mt['jar'] and mt['jarIcon']=='songjar',f'{tag}: Music tab has the Song Jar card ({mt})')
  check(mt['tune'] and '2 found tunes' in mt['t'] and '1 tune' in mt['t'],f'{tag}: Music tab has tune stickers + the Song Jar summary ({mt["t"]!r})')
  await shot(pg,'book_music_390.png',w)
  await T(pg,'#bkjar',900)
  sj=await pg.evaluate("""(()=>{const c=document.querySelector('.sjcard');if(!c)return null;const r=c.getBoundingClientRect(),top=document.elementFromPoint(r.left+r.width/2,r.top+20);
     return {onTop:c.contains(top),meter:!!c.querySelector('.sjmeter'),voices:!!c.querySelector('.sjvoices,.sjv'),t:c.innerText,h:[...c.querySelectorAll('h2')].map(x=>x.textContent.trim()),
       gift:!!c.querySelector('.sjgift'),sol:c.querySelectorAll('.sjspn small').length,src:[...c.querySelectorAll('.sjph small')].map(s=>s.textContent)}})()""")
  check(sj and sj['onTop'],f'{tag}: the Song Jar opens on top of the Memory Book')
  check(sj and not sj['meter'] and not sj['voices'] and 'glowing note' not in sj['t'] and 'Voices' not in sj['t'] and 'All voices unlocked' not in sj['t'],f'{tag}: no glowing-notes meter and no Voices cards ({sj and sj["h"]})')
  check(sj and sj['h'][:2]==['My tunes (1)','Found tunes (2)'],f'{tag}: My tunes / Found tunes come first ({sj and sj["h"]})')
  check(sj and not sj['gift'] and 'more tune' not in sj['t'] and 'Sparkle' not in sj['t'],f'{tag}: Sparkle Notes stay a surprise before they are found (no counter)')
  check(sj and sj['src']==['Saved tune','Berry Catch','Meadow Dash'],f'{tag}: found-tune sources use the family game names ({sj and sj["src"]})')
  await pg.evaluate("__echo.songJar().discoverPhrase({source:'Berry Catch'})");await T(pg,'#sjx',300);await T(pg,'#bkjar',700)
  sj2=await pg.evaluate("""(()=>{const c=document.querySelector('.sjcard');const g=c.querySelector('.sjgift');return {gift:!!g,t:g?g.innerText:'',sol:c.querySelectorAll('.sjspn small').length,dots:c.querySelectorAll('.sjgift .sjdot').length,last:c.lastElementChild&&c.lastElementChild.classList.contains('sjgift')}})()""")
  check(sj2['gift'] and 'A gift from' in sj2['t'] and sj2['dots']>0 and sj2['sol']==0 and not re.search(r"\b(do|re|mi|fa|sol|la|ti)[',]",sj2['t']),f'{tag}: 3 found tunes -> Sparkle Notes arrive as a gift, no note names ({sj2})')
  check(sj2['last'],f'{tag}: the Sparkle gift sits after My jams / My tunes / Found tunes')
  await T(pg,'#sjx',400);check(await pg.evaluate("(()=>{const d=document.querySelector('.book.bk3');return !!d&&!d.querySelector('[data-bkpane=\"music\"]').hidden&&document.querySelectorAll('.book.bk3').length===1})()"),f'{tag}: closing the Song Jar comes back to the Memory Book Music tab')
  await T(pg,'[data-bktab="friends"]',300)
  fr=await pg.evaluate("""(()=>{const d=document.querySelector('.book.bk3'),p=d.querySelector('[data-bkpane="friends"]');const C=[...p.querySelectorAll('.pastecho')];
     return {n:C.length,t:p.innerText,pc:C.length&&!!C[0].querySelector('.pcard')&&/Hi Mia! I found a big sky/.test(C[0].innerText),ks:C.length&&/Star Feather/.test(C[0].innerText),letters:/Letters from the wild/.test(d.innerText)}})()""")
  check(fr['n']==1 and 'Pip' in fr['t'] and '24 days together' in fr['t'],f'{tag}: Friends = one card per past Echo ({fr["n"]})')
  check(fr['ks'] and fr['pc'] and not fr['letters'],f'{tag}: the past Echo keepsake and its letters sit inside its card ({fr})')
  await shot(pg,'book_friends_390.png',w)
  await T(pg,'#x',400)
  # ---- 4. Harmonies + Jam Pad credit
  for name,opener,act in (('Harmonies',"(()=>{const s=Harmonies.start;Harmonies.start=a=>{window.__hapi=a;Harmonies.start=s;return s(a)};document.getElementById('play').click()})()",None),('Jam Pad',None,None)):
    await clean(pg);await pg.evaluate("__echo.state.needs.play=20")
    if name=='Harmonies':
      await pg.evaluate(opener);await pg.wait_for_timeout(500);await pg.locator('.choices .btn[data-i="1"]').first.click();await pg.wait_for_timeout(500)
      await pg.locator('.choices .btn',has_text='Harmonies').first.click();await wait(pg,"!!window.__hapi",6000)
      await pg.evaluate("window.__hapi.onTurn()")
    else:
      await pg.evaluate("__echo.openJamPad()");await wait(pg,"!!document.querySelector('.jp-mpad,button[data-note]')",6000)
      await pg.evaluate("(()=>{const b=document.querySelector('button[data-note]');for(let i=0;i<12;i++)b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))})()")
    p1=await pg.evaluate("__echo.state.needs.play");await pg.wait_for_timeout(300)
    await T(pg,'#quit',900)
    o=await pg.evaluate("(()=>{const b=document.getElementById('b');return {play:__echo.state.needs.play,home:!!document.getElementById('feed'),line:b&&b.style.display!=='none'?b.textContent.trim():''}})()")
    check(p1>20 and o['play']>p1 and o['home'] and o['line'],f'{tag}: {name} gives Play credit and a goodbye line (play 20 -> {p1} -> {o["play"]}, line {o["line"]!r})')
  await clean(pg);await pg.evaluate("__echo.state.needs.play=20");await pg.evaluate("__echo.openJamPad()");await pg.wait_for_timeout(800);await T(pg,'#quit',700)
  check(await pg.evaluate("__echo.state.needs.play")<=20,f'{tag}: leaving Jam Pad without jamming gives no credit')
  # ---- 4. end card (fox)
  await clean(pg);await pg.evaluate("__echo.stackGame()");await wait(pg,"!!document.getElementById('gs')",6000);await pg.wait_for_timeout(1500)
  await pg.evaluate("document.querySelectorAll('.g2card').forEach(c=>c.remove())")
  await pg.evaluate("__echo.endCard({game:'stack',score:14,unit:'pancakes',best:10,isBest:true,t0:Date.now()-90000,extra:['Perfect stacks: 4'],jarNotes:2,jarPhrase:{title:'Berry Pop'},onAgain:()=>{}})")
  await pg.wait_for_timeout(1500)
  ec=await pg.evaluate("""(()=>{const c=document.querySelector('.g2card');if(!c)return null;const b=c.querySelector('b.g2title'),r=c.getBoundingClientRect();return {t:c.innerText,title:b.textContent,font:getComputedStyle(b).fontFamily,tt:getComputedStyle(b).textTransform,jar:(c.querySelector('#g2jar')||{}).textContent||'',
     fit:r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}})()""")
  check(ec and ec['title']=='What a tower!' and ec['tt']!='uppercase' and 'Fredoka' in ec['font'],f'{tag}: end card headline is warm sentence case in Fredoka ({ec and (ec["title"],ec["font"],ec["tt"])})')
  check(ec and 'Song Jar' not in ec['t'] and '+2' not in ec['t'] and 'Found Berry Pop!' in ec['jar'] and 'New best!' in ec['t'] and 'NEW BEST' not in ec['t'],f'{tag}: no "+2 Song Jar" counter, the found tune stays ({ec and ec["t"]!r})')
  check(ec and ec['fit'],f'{tag}: end card fits the screen')
  await shot(pg,'end_card_390.png',w)
  await T(pg,'#g2done',900)
  check(await pg.evaluate("BondUp.NAMES[4]==='Song in bloom'&&!Object.values(BondUp.NAMES).includes('Full song')"),f'{tag}: bond-up stage 4 is "Song in bloom"')
  check(not errs,f'{tag}: 0 console errors ({errs[:4]})');check(not miss,f'{tag}: 0 404s ({miss[:4]})')
  await ctx.close()
async def family(b):
  # family-aware titles + found-tune labels on a sea family (Tidelings: Reef Rows / Current Glide / Bubble Catch)
  ctx=await b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,has_touch=True);await nocam(ctx);pg=await ctx.new_page();errs=[];miss=[]
  pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None);pg.on('response',lambda r:miss.append(r.url) if r.status>=400 else None)
  await meet(pg,fam='tidelings')
  fid=await pg.evaluate("FAMILIES[__echo.state.g.family]?__echo.state.g.family:Object.keys(FAMILIES).find(k=>FAMILIES[k]&&FAMILIES[k].kind===__echo.state.kind)")
  T2={}
  for gm in ('dig','run','catch','stack'):
    await pg.evaluate("document.querySelectorAll('.g2card').forEach(c=>c.remove())")
    if not await pg.evaluate("!!document.getElementById('gs')"):
      await clean(pg);await pg.evaluate("__echo.stackGame()");await wait(pg,"!!document.getElementById('gs')",6000);await pg.wait_for_timeout(1200)
    for _ in range(3):
      await pg.evaluate("document.querySelectorAll('.g2card').forEach(c=>c.remove())")
      await pg.evaluate("g=>__echo.endCard({game:g,score:5,unit:'points',best:3,isBest:false,t0:Date.now()-90000,onAgain:()=>{}})",gm)
      if await wait(pg,"!!document.querySelector('.g2card b.g2title')",2000):break
    T2[gm]=await pg.evaluate("(document.querySelector('.g2card b.g2title')||{}).textContent||''")
  check(T2=={'dig':'What a reef!','run':'What a glide!','catch':'What a catch!','stack':'What a tower!'},f'Tidelings ({fid}): family-aware end-card titles, no "What a den!" / "What a run!" ({T2})')
  await pg.evaluate("document.querySelectorAll('.g2card').forEach(c=>c.remove())");await T(pg,'#quit',800);await wait(pg,"!!document.getElementById('feed')",8000);await pg.wait_for_timeout(2500);await clean(pg)
  await pg.evaluate("(()=>{const J=__echo.songJar(),j=J.load();j.phrases=[];J.save(j);J.discoverPhrase({source:'Berry Catch'});J.discoverPhrase({source:'Meadow Dash'})})()")
  await pg.evaluate("__echo.openSongJar()");await pg.wait_for_timeout(700)
  src=await pg.evaluate("[...document.querySelectorAll('.sjph small')].map(s=>s.textContent)")
  check(src==['Bubble Catch','Current Glide'],f'Tidelings: old "Berry Catch" / "Meadow Dash" found-tune labels show the family game names ({src})')
  await pg.evaluate("(()=>{const J=__echo.songJar(),j=J.load();j.phrases=[];J.save(j)})()");await pg.evaluate("document.querySelectorAll('.sjwrap').forEach(x=>x.remove())");await pg.evaluate("__echo.openSongJar()");await pg.wait_for_timeout(500)
  em=await pg.evaluate("[...document.querySelectorAll('.sjempty')].map(e=>e.textContent).join('|')")
  check('Current Glide' in em and 'Bubble Catch' in em and 'Meadow' not in em and 'Berry' not in em,f'Tidelings: Found tunes empty state names the family games ({em!r})')
  check(not errs,f'Tidelings: 0 console errors ({errs[:4]})');check(not miss,f'Tidelings: 0 404s ({miss[:4]})')
  await ctx.close()
async def main():
  srv=RS(('127.0.0.1',PORT),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
  if SHOTS:os.makedirs(SHOTS,exist_ok=True)
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--headless=new','--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for w,h in ((375,667),(390,844),(430,932)):await run(b,w,h)
    await family(b)
    await b.close()
  srv.shutdown()
  print(f'cohesion phase 1: {n[0]-len(bad)}/{n[0]} passed');sys.exit(1 if bad else 0)
asyncio.run(main())
