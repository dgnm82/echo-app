#!/usr/bin/env python3
# Cohesion Phase 2 (Dec 25, 2026): games and music as one. Every Phase 2 deliverable at 375x667, 390x844 and 430x932, 0 console errors, 0 404s.
#   1 shared end card: Echo It Back, Duet, Harmonies and Jam Pad end on the same soft Fredoka card as the games (what we did, one tune +
#     optional Save, Play again / Done, at most one bridge); game cards stay clean (headline, score + best, one tune, 2 buttons + <= 1 bridge)
#   2 family found tunes: 6 families x 10 tunes in their own words, found in all 5 games (Pairs, Dig, Catch, Dash, Tower); old saves still load
#   3 the Echo builds the bridge: "Sing it back to me?" opens Echo It Back with that exact tune, "Drop it in Jam Pad!" drops it in; after a
#     music mode "Let's catch more tunes!"; hand-offs fade the game loop under a soft cadence, never via Home (no Home theme / ambient between)
#   4 Jam Pad "Drop in a tune" (no button until the child has a tune) and Harmonies "My tune" over the newest saved / found tune
#   5 Song Jar is out of the Play -> Music list (4 music activities with pixel icons) and one tap away in the Memory Book Music tab
#   6 musical visual feedback: note sparkles on tune replays and sung notes, beat glow + the Echo dancing in Jam Pad, Band Jam and Harmonies
# Usage: python3 tests/phone_cohesion_p2_test.py [WxH ...] [--shots DIR]   (serves this worktree on a fresh port, COH2_PORT, default 8962)
import asyncio,os,sys,re,threading,http.server,socketserver
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path.insert(0,os.path.join(ROOT,'tests'))
from playwright.async_api import async_playwright
from origin_pick import pick,through_invite,nocam
PORT=int(os.environ.get('COH2_PORT','8962'));URL=f'http://127.0.0.1:{PORT}/index.html'
SHOTS=sys.argv[sys.argv.index('--shots')+1] if '--shots' in sys.argv else None
SIZES=[tuple(map(int,a.split('x'))) for a in sys.argv[1:] if re.fullmatch(r'\d+x\d+',a)] or [(375,667),(390,844),(430,932)]
bad=[];n=[0]
def check(c,m):
  n[0]+=1
  if not c:bad.append(m);print('FAIL',m)
BANNED=re.compile(r'\bbond\b|secret song|undefined|big-kid|little-kid|big kid|little kid|\beasy\b|grown-?ups?|parent',re.I)
class H(http.server.SimpleHTTPRequestHandler):
  def __init__(s,*a,**k):super().__init__(*a,directory=ROOT,**k)
  def log_message(s,*a):pass
class RS(socketserver.ThreadingMixIn,socketserver.TCPServer):allow_reuse_address=True;daemon_threads=True
async def T(pg,sel,ms=300):
  await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms=8000):
  for _ in range(ms//100):
    try:
      if await pg.evaluate(f"!!({js})"):return True   # !! so a function value is never called by evaluate
    except Exception:pass
    await pg.wait_for_timeout(100)
  return False
async def clean(pg):
  await pg.evaluate("document.querySelectorAll('.full,.panel,.book,.sjwrap').forEach(f=>f.remove());document.getElementById('overlay').innerHTML='';CONFIG.ambientMin=999;CONFIG.ambientMax=999")
async def home(pg):
  await pg.evaluate("(()=>{if(window.EchoBack)EchoBack.stop();if(window.Harmonies)Harmonies.stop();if(window.Duet)Duet.stop();if(window.JamPad)JamPad.stop();document.querySelectorAll('.g2card').forEach(c=>c.remove());__echo.home()})()")
  await wait(pg,"!!document.getElementById('feed')",8000);await pg.wait_for_timeout(500);await clean(pg)
async def shot(pg,name,w):
  if SHOTS and w==390:await pg.screenshot(path=os.path.join(SHOTS,name))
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
# a card's copy + layout: text, title font, buttons, bridges, every button inside the card and the screen
CARD="""(()=>{const c=document.querySelector('.g2card,.memdone');if(!c)return null;const r=c.getBoundingClientRect(),b=c.querySelector('.g2title');
  const btns=[...c.querySelectorAll('button')].filter(x=>x.offsetParent);const inside=btns.every(x=>{const q=x.getBoundingClientRect();return q.left>=r.left-1&&q.right<=r.right+1&&q.top>=r.top-1&&q.bottom<=r.bottom+1});
  const over=btns.some((x,i)=>btns.some((y,j)=>{if(j<=i)return false;const a=x.getBoundingClientRect(),d=y.getBoundingClientRect();return a.left<d.right-1&&d.left<a.right-1&&a.top<d.bottom-1&&d.top<a.bottom-1}));
  return {t:c.innerText,mode:c.dataset.mode||'',title:b?b.textContent:'',font:b?getComputedStyle(b).fontFamily:'',tt:b?getComputedStyle(b).textTransform:'',
    bridges:c.querySelectorAll('.g2bridge,#g2tryjam').length,bridge:(c.querySelector('.g2bridge,#g2tryjam')||{}).textContent||'',to:(c.querySelector('.g2bridge')||{dataset:{}}).dataset.to||'',
    main:[...c.querySelectorAll('.g2btns .btn')].map(x=>x.textContent.trim()),jar:(c.querySelector('#g2jar')||{}).textContent||'',save:!!c.querySelector('#g2rssave'),play:!!c.querySelector('#g2rsplay'),
    fit:r.left>=0&&r.right<=innerWidth+.5&&r.top>=0&&r.bottom<=innerHeight+.5,inside,over}})()"""
def clean_copy(t):return not BANNED.search(t or '')
async def run(b,w,h):
  tag=f'{w}x{h}';ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,has_touch=True);await nocam(ctx)
  pg=await ctx.new_page();errs=[];miss=[]
  pg.on('pageerror',lambda e:errs.append(str(e)))
  pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
  pg.on('response',lambda r:miss.append(r.url) if r.status>=400 else None)
  await meet(pg)
  fam=await pg.evaluate("FAMILIES.idOf?FAMILIES.idOf(__echo.state.kind):__echo.state.g.family")
  await pg.evaluate("(()=>{const S=__echo.state;S.bond=300;S.days=12;const J=__echo.songJar(),j=J.load();j.phrases=[];j.myTunes=[];j.jamSongs=[];J.save(j);JamPad.clearStorage();localStorage.setItem('echo-proto-v1',JSON.stringify(S));__echo.home()})()")
  await pg.wait_for_timeout(900);await clean(pg)
  # ---- 5. Play -> Music: 4 music activities, each with its own pixel icon; no Song Jar in the game list
  await T(pg,'#play',600);await pg.locator('.choices .btn[data-i="1"]').first.click();await pg.wait_for_timeout(800)
  mu=await pg.evaluate(r"""(async()=>{const ch=document.querySelector('.choices.musiclist');if(!ch)return null;const B=[...ch.querySelectorAll('.btn[data-i]')];
     const ic=B.map(b=>{const i=b.querySelector('.pxi');return i?i.dataset.icon:null});
     const urls=B.map(b=>{const i=b.querySelector('.pxi');const m=i&&getComputedStyle(i).backgroundImage.match(/url\("?([^")]+)/);return m?m[1]:null});
     const ok=await Promise.all(urls.map(u=>new Promise(r=>{if(!u)return r(0);const im=new Image();im.onload=()=>r(im.naturalWidth===16&&im.naturalHeight===16?1:0);im.onerror=()=>r(0);im.src=u})));
     const emo=/\p{Extended_Pictographic}|♪/u.test(ch.innerText);
     const fit=B.every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight});return {ic,ok,emo,fit,labels:B.map(b=>b.innerText.trim())}})()""")
  check(mu and mu['ic']==['echoback','jampad','duet','harmonies'],f'{tag}: Play -> Music = Echo It Back, Jam Pad, Duet, Harmonies, each with its pixel icon ({mu and mu["ic"]})')
  check(mu and not any('Song Jar' in l for l in mu['labels']) and all(mu['ok']) and not mu['emo'] and mu['fit'],f'{tag}: no Song Jar in the music game list; icons load, no emoji, fits ({mu and mu["labels"]})')
  await shot(pg,'play_music_390.png',w);await clean(pg)
  # Song Jar one tap away in the Memory Book Music tab
  await pg.evaluate("__echo.book()");await pg.wait_for_timeout(500);await T(pg,'[data-bktab="music"]',300)
  check(await pg.evaluate("!!document.querySelector('[data-bkpane=\"music\"]:not([hidden]) #bkjar')"),f'{tag}: the Memory Book Music tab has the Song Jar')
  await T(pg,'#bkjar',700);check(await pg.evaluate("!!document.querySelector('.sjcard')"),f'{tag}: one tap opens the Song Jar');await clean(pg)
  # Jam Pad with no tunes yet: no Drop in a tune button (nothing locked or greyed)
  await pg.evaluate("__echo.openJamPad()");await wait(pg,"!!document.querySelector('.jp-inst')",6000)
  check(await pg.evaluate("!document.getElementById('jp-droptune')&&!document.querySelector('.jp-inst.locked,.jp-inst[disabled]')"),f'{tag}: no tunes yet = no Drop in a tune button, nothing locked')
  await home(pg)
  # ---- 2. family found tunes: data + old saves
  fd=await pg.evaluate("""(()=>{const F=SongJar.FAM_PHRASES,fams=FamilyMusic.families,ids=new Set(),out={};let ok=true;
     for(const f of fams){const L=F[f]||[];out[f]=L.length;const t=new Set(L.map(x=>x.title));if(L.length!==10||t.size!==10)ok=false;
       L.forEach(p=>{ids.add(p.id);if(p.fam!==f||!p.id.startsWith(f+'_')||p.steps.length<3||p.steps.length>4||p.steps.some(s=>s<0||s>5)||!p.title)ok=false})}
     const words=fams.flatMap(f=>F[f].map(p=>p.title)).join('|');return {ok,out,ids:ids.size,fams:fams.length,words}})()""")
  check(fd['ok'] and fd['ids']==60 and fd['fams']==6,f'{tag}: 6 families x 10 found tunes, own ids, steps on every pad tier ({fd["out"]})')
  check(clean_copy(fd['words']),f'{tag}: found-tune names are child-safe')
  old=await pg.evaluate("""(()=>{const J=SongJar,j=J.load();j.phrases=[{id:'sunbeam',title:'Sunbeam Hop',steps:[0,2,4,2],bpm:104,source:'Meadow Dash',foundAt:1}];J.save(j);
     const k=J.load(),t=J.eibTunes(null),d=J.discoverPhrase({fam:'tidelings',source:'Bubble Catch'}),re=J.load();
     const r={keep:k.phrases[0].id==='sunbeam'&&!k.phrases[0].fam,eib:t.some(x=>x.id==='jar:sunbeam'),first:d.phrase.id,isNew:d.isNew,fam:(re.phrases.find(p=>p.id===d.phrase.id)||{}).fam,n:re.phrases.length};
     const z=J.load();z.phrases=[];J.save(z);return r})()""")
  check(old['keep'] and old['eib'] and old['first']=='tidelings_kelp_sway' and old['isNew'] and old['fam']=='tidelings' and old['n']==2,f'{tag}: old shared found tunes still load and play; a new find comes from the family list and keeps its family ({old})')
  # ---- 2+3. found tunes in all 5 games, each with one clean end card and at most one bridge
  T5=await pg.evaluate("GG().titles||{}") if await pg.evaluate("typeof GG==='function'") else {}
  famT=await pg.evaluate(f"SongJar.FAM_PHRASES['{fam}'].map(p=>p.title)")
  found={}
  async def card_ok(gm,shotname=None):
    c=await pg.evaluate(CARD)
    check(c is not None,f'{tag}: {gm} end card shows');
    if not c:return None
    m=re.search(r'Found (.+?)!',c['jar']);found[gm]=m.group(1) if m else None
    check(found[gm] in famT,f'{tag}: {gm} finds one of the {fam} family tunes ({c["jar"]!r} / {c["t"]!r})')
    check(c['bridges']<=1 and c['fit'] and c['inside'] and not c['over'],f'{tag}: {gm} card: at most one bridge, fits, nothing overlaps ({c["bridges"]} bridges, fit {c["fit"]}, inside {c["inside"]}, over {c["over"]})')
    check(clean_copy(c['t']),f'{tag}: {gm} card copy is child-safe ({c["t"]!r})')
    return c
  # Pairs (a finished board)
  await pg.evaluate("__echo.state.bridgeN=0;__echo.memoryGame()");await pg.wait_for_timeout(500)
  if await pg.locator('.mempickbtn[data-mode="small"]').count():await T(pg,'.mempickbtn[data-mode="small"]',700)
  await wait(pg,"window.__mem&&__mem.cards",6000)
  for _ in range(30):
    if await pg.evaluate("!!document.querySelector('.memdone')"):break
    i=await pg.evaluate("(()=>{const c=__mem.cards;for(let i=0;i<c.length;i++)if(!c[i].paired)return i;return -1})()")
    if i<0:break
    j=await pg.evaluate(f"MemoryEngine.partner(__mem,{i})");await pg.evaluate(f"__memTap({i})");await pg.wait_for_timeout(120);await pg.evaluate(f"__memTap({j})");await pg.wait_for_timeout(380)
  await wait(pg,"!!document.querySelector('.memdone #g2jar')",6000);await pg.wait_for_timeout(3200)
  c=await card_ok('Pairs')
  check(c and await pg.evaluate("!!document.querySelector('.memdone')"),f'{tag}: Pairs card with a bridge waits for a tap')
  await T(pg,'#memdonebtn',900);await wait(pg,"!!document.getElementById('feed')",6000);await clean(pg)
  # Dig / Weave / Rows (2 rows)
  await pg.evaluate("__echo.linesGame()");await wait(pg,"window.__dig&&__dig.grid",6000);await pg.wait_for_timeout(400)
  await pg.evaluate("(()=>{const g=__dig;for(let r=0;r<2;r++)g.grid[g.h-1-r]=Array(g.w).fill('dirt').map((c,x)=>x<g.w-1?c:null);})()")
  await pg.evaluate("(()=>{const g=__dig;g.piece.cells=[[0,0],[0,1]];g.piece.x=g.w-1;LinesEngine.drop(g);__digAfter()})()");await pg.wait_for_timeout(100)
  for _ in range(90):
    if await pg.evaluate("__dig.done"):break
    await pg.click('#kB');await pg.wait_for_timeout(40)
  await wait(pg,"!!document.querySelector('.g2card')",8000);await pg.wait_for_timeout(600)
  c=await card_ok('Dig')
  check(c and c['title'] and 'Fredoka' in c['font'] and c['tt']!='uppercase' and c['main']==['Play again','Done'],f'{tag}: game card: warm Fredoka headline + Play again / Done ({c and (c["title"],c["main"])})')
  await T(pg,'#g2done',900);await wait(pg,"!!document.getElementById('feed')",6000);await clean(pg)
  # Catch: the bridge "Sing it back to me?" -> Echo It Back with that exact tune
  await pg.evaluate("__echo.state.bridgeN=0;__echo.catchGame()");await wait(pg,"!!(window.__catch&&window.__catchFinish)",6000);await pg.wait_for_timeout(1500)
  await pg.evaluate("(()=>{for(let k=1;k<=6;k++)__catch.ev.push({type:'catch',streak:k});__catch.n=6})()");await pg.wait_for_timeout(500)   # six catches in a row -> a streak tune for the card
  await pg.evaluate("__catch.longest=12;__catch.golds=0;__catchFinish();0");await wait(pg,"!!document.querySelector('.g2card')",8000);await pg.wait_for_timeout(2600)
  c=await card_ok('Catch')
  check(c and c['to']=='eib' and 'Sing it back to me?' in c['bridge'] and c['play'] and c['save'],f'{tag}: Catch card: the tune + Save, found tune, one bridge "Sing it back to me?" ({c and c["bridge"]!r})')
  t0=await pg.evaluate("GFX3.state().trailCount");await T(pg,'#g2rsplay',1500)
  check(await pg.evaluate("GFX3.state().trailCount")>t0,f'{tag}: replaying a tune sends up note sparkles')
  await shot(pg,'game_end_bridge_390.png',w)
  bt=await pg.evaluate("(()=>{let k=0;const c=document.querySelector('.g2card');const mo=new MutationObserver(()=>{if(c.classList.contains('g3beat'))k++});mo.observe(c,{attributes:true,attributeFilter:['class']});window.__bjk=()=>k;const b=c.querySelector('.g2bj');if(b)b.click();return !!b})()")
  if bt:
    await wait(pg,"window.__bjk()>=2",6000);check(await pg.evaluate("window.__bjk()")>=2,f'{tag}: Band Jam on the card pulses its glow on the beat ({await pg.evaluate("window.__bjk()")})')
  cid=await pg.evaluate("(()=>{const J=SongJar.load();const p=J.phrases.find(x=>x.title===%r);return p?p.id:null})()"%found.get('Catch'))
  ml=await pg.evaluate("Music.playing")
  await T(pg,'#g2bridge',100)
  check(await wait(pg,"window.EchoBack&&EchoBack.cur&&EchoBack.cur.tune&&EchoBack.cur.tune.id",12000),f'{tag}: Sing it back opens Echo It Back')
  eb=await pg.evaluate("({id:EchoBack.cur.tune.id,tag:(document.getElementById('eibjartag')||{}).textContent||'',home:!!document.getElementById('feed'),mus:Music.playing||null,amb:Ambient.info().why,h:window.__handoff})")
  check(eb['id']=='jar:'+str(cid) and found['Catch'] in eb['tag'],f'{tag}: Echo It Back opens with that exact found tune ({eb["id"]} {eb["tag"]!r})')
  check(ml and eb['h'] and eb['h']['faded'] and eb['h']['cadence']==[4,2,0] and eb['mus'] is None and not eb['home'] and eb['amb']=='away',f'{tag}: hand-off fades the game loop ({ml}) under a soft cadence, no Home theme or ambient in between ({eb["mus"]}, {eb["amb"]})')
  # Echo It Back -> the shared music end card (its round end), Play again and the bridge back to the games
  await pg.evaluate("(()=>{const s=EchoBack.start;EchoBack.start=a=>{window.__eapi=a;EchoBack.start=s;return s(a)};})()")
  await pg.evaluate("__echo.eib()");await wait(pg,"!!window.__eapi",8000);await pg.wait_for_timeout(600)
  await pg.evaluate("__eapi.onTune('same');__eapi.onTune('same');__eapi.onDone()");await wait(pg,"!!document.querySelector('.g2card.g2music')",4000);await pg.wait_for_timeout(500)
  c=await pg.evaluate(CARD)
  check(c and c['mode']=='eib' and c['title']=='What a song!' and 'We sang 2 tunes together!' in c['t'] and c['main']==['Play again','Done'],f'{tag}: Echo It Back ends on the shared card ({c and c["t"]!r})')
  check(c and 'Fredoka' in c['font'] and c['tt']!='uppercase' and c['bridges']==1 and "Let's catch more tunes!" in c['bridge'] and c['fit'] and c['inside'] and not c['over'] and clean_copy(c['t']),f'{tag}: music card = game card grammar, one bridge back to the games ({c and c["bridge"]!r})')
  await T(pg,'#g2again',900);check(await wait(pg,"!document.querySelector('.g2card')&&window.EchoBack&&!!EchoBack.cur",8000),f'{tag}: Play again starts Echo It Back again')
  await pg.evaluate("(()=>{const s=EchoBack.start;EchoBack.start=a=>{window.__eapi=a;EchoBack.start=s;return s(a)};})()");await pg.evaluate("window.__eapi=null;__echo.eib()");await wait(pg,"!!window.__eapi",8000);await pg.wait_for_timeout(400)
  await pg.evaluate("__eapi.onDone()");await wait(pg,"!!document.querySelector('.g2card.g2music')",4000);await pg.wait_for_timeout(300)
  await T(pg,'#g2bridge',100)
  check(await wait(pg,"window.__catch&&document.querySelector('.top b')&&!document.querySelector('.g2card')&&!document.getElementById('feed')",8000),f'{tag}: "Let\'s catch more tunes!" opens the catch game')
  await pg.wait_for_timeout(800);await pg.evaluate("document.getElementById('quit').click()");await wait(pg,"!!document.querySelector('.g2card #g2done')",8000);await T(pg,'#g2done',900)   # leave the way a child does
  await home(pg)
  # Tower / Steps (2 perfect drops): every third find bridges into Jam Pad, the tune dropped in
  await pg.evaluate("__echo.state.bridgeN=2;__echo.stackGame()");await wait(pg,"window.__stack&&window.__stackPress",6000);await pg.wait_for_timeout(800)
  await pg.evaluate("__stack.perfects=2;__stack.sx=__stack.top+300;__stackPress()");await wait(pg,"!!document.querySelector('.g2card')",8000);await pg.wait_for_timeout(1200)
  c=await card_ok('Tower')
  check(c and c['to']=='jampad' and 'Drop it in Jam Pad!' in c['bridge'],f'{tag}: Tower card bridge "Drop it in Jam Pad!" ({c and c["bridge"]!r})')
  await T(pg,'#g2bridge',100)
  check(await wait(pg,"JamPad.state()&&JamPad.state().dropped",8000),f'{tag}: Drop it in Jam Pad opens Jam Pad with the tune')
  jd=await pg.evaluate("JamPad.state()")
  check(jd and jd['dropped']['title']==found.get('Tower') and jd['playing'] and sum(1 for t in jd['tracks'] if t)==1,f'{tag}: the found tune loops as a melody track ({jd and jd["dropped"]})')
  await home(pg)
  # Dash / Glide: the runner's phrase trails are the family's own tunes; a 10-note burst finds one
  await pg.evaluate("__echo.runGame()");await wait(pg,"window.__run&&window.__runFinish",8000);await pg.wait_for_timeout(1200)
  rp=await pg.evaluate(f"""(()=>{{const g=__run,P=SongJar.FAM_PHRASES['{fam}'];const ph=P.find(p=>!SongJar.load().phrases.some(x=>x.id===p.id));const E=RunnerEngine;
     for(let i=0;i<10;i++)g.tre.push({{x:g.dist+E.G.EX+12+i*4,y:g.y,gold:i===9,id:900+i,step:ph.steps[i%ph.steps.length],phraseId:ph.id,phraseTitle:ph.title,phraseSteps:ph.steps,phraseBpm:ph.bpm,noteIdx:i%ph.steps.length,phraseLen:ph.steps.length}});
     const t=E.create({{kind:g.kind,family:'{fam}',level:'standard',seed:5}});for(let i=0;i<900&&!t.tre.length;i++)E.step(t,1/60);
     return {{want:ph.title,pool:t.tre.length?t.tre[0].phraseId:null,musical:!!g.musical}}}})()""")
  check(rp['pool'] and rp['pool'].startswith(fam+'_'),f'{tag}: Dash phrase trails come from the family tunes ({rp["pool"]})')
  await wait(pg,f"SongJar.load().phrases.some(p=>p.title==={rp['want']!r})",6000)
  await pg.evaluate("__runFinish()");await wait(pg,"!!document.querySelector('.g2card')",8000);await pg.wait_for_timeout(1200)
  c=await card_ok('Dash')
  check(c and c['bridges']==1 and (c['bj'] if 'bj' in c else 0)==0 and not await pg.evaluate("!!document.querySelector('.g2card .g2bj')"),f'{tag}: Dash card keeps replay + Save (no Band Jam pills) with one bridge')
  await T(pg,'#g2done',900);await wait(pg,"!!document.getElementById('feed')",6000);await clean(pg)
  src=await pg.evaluate("SongJar.load().phrases.map(p=>[p.title,p.source,p.fam])")
  check(len(src)==5 and all(p[2]==fam for p in src) and len(set(p[1] for p in src))==5,f'{tag}: all 5 games found a {fam} tune, each named after its game ({src})')
  # ---- 4. Jam Pad: Drop in a tune + beat glow + the Echo dancing; a saved jam ends on the shared card
  await pg.evaluate("JamPad.clearStorage();__echo.openJamPad()");await wait(pg,"!!document.getElementById('jp-droptune')",6000)
  await T(pg,'#jp-droptune',400)
  sh=await pg.evaluate("(()=>{const s=document.querySelector('.jp-tunesheet');if(!s)return null;const r=s.getBoundingClientRect();return {n:s.querySelectorAll('[data-ti]').length,fit:r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,t:s.innerText}})()")
  check(sh and sh['n']>=5 and sh['fit'] and clean_copy(sh['t']),f'{tag}: Drop in a tune lists the child\'s tunes ({sh and sh["n"]})')
  await T(pg,'.jp-tunesheet [data-ti="0"]',300)
  await pg.evaluate("(()=>{window.__jpk={beat:0,dance:0};const z=document.querySelector('.jp-grid-zone'),e=document.querySelector('#jp-dancer .px-echo');new MutationObserver(()=>{if(z.classList.contains('g3stagebeat'))__jpk.beat++}).observe(z,{attributes:true,attributeFilter:['class']});if(e)new MutationObserver(()=>{if(e.classList.contains('t2dance'))__jpk.dance++}).observe(e,{attributes:true,attributeFilter:['class']})})()")
  await pg.wait_for_timeout(2200)
  jd=await pg.evaluate("({s:JamPad.state(),k:window.__jpk,dancing:!!document.querySelector('#jp-dancer .px-echo.t2dance'),st:document.getElementById('jp-status').textContent,sheet:!!document.querySelector('.jp-tunesheet')})")
  sig=await pg.evaluate(f"FamilyMusic.prof('{fam}').voice")
  check(jd['s']['dropped'] and jd['s']['dropped']['inst']==sig and jd['s']['playing'] and not jd['sheet'],f'{tag}: the tune drops into a loop in the family voice ({sig}) and plays ({jd["s"]["dropped"]})')
  check(jd['k']['beat']>=2 and (jd['dancing'] or jd['k']['dance']>=1),f'{tag}: beat glow pulses and the Echo dances to the dropped tune ({jd["k"]}, {jd["dancing"]})')
  d=await pg.evaluate("(()=>{const g=document.getElementById('jp-droptune').getBoundingClientRect(),s=document.getElementById('jp-inst-strip').getBoundingClientRect();return {in:g.left>=s.left-1&&g.right<=s.right+1&&g.top>=s.top-1&&g.bottom<=s.bottom+1}})()")
  check(d['in'],f'{tag}: Drop in a tune sits cleanly in the instrument strip')
  await shot(pg,'jampad_drop_tune_390.png',w)
  await pg.evaluate("JamPad.undo()");check(await pg.evaluate("JamPad.state().tracks.every(t=>!t)"),f'{tag}: Undo takes the dropped tune back out')
  await pg.evaluate("JamPad.dropTune({title:'Test',steps:[0,2,4,5]})");await pg.wait_for_timeout(200)
  await T(pg,'#jp-save',1400)
  c=await pg.evaluate(CARD)
  check(c and c['mode']=='jampad' and c['title']=='What a jam!' and c['main']==['Keep jamming','Done'] and c['bridges']<=1 and c['fit'] and not c['over'],f'{tag}: a saved jam ends on the shared card ({c and (c["title"],c["main"])})')
  await T(pg,'#g2again',400);check(await pg.evaluate("!document.querySelector('.g2card')&&!!JamPad.state()"),f'{tag}: Keep jamming goes back to the jam')
  await home(pg)
  # ---- 4+6. Harmonies over the child's newest tune, note sparkles + beat glow + the Echo swaying; 4 turns -> the shared card
  await pg.evaluate("SongJar.saveMyTune({title:'Moon Hop',steps:[0,2,4,5,4],bpm:100,fam:'%s'})"%fam)
  await T(pg,'#play',600);await pg.locator('.choices .btn[data-i="1"]').first.click();await pg.wait_for_timeout(600)
  await pg.locator('.choices .btn',has_text='Harmonies').first.click();await wait(pg,"window.Harmonies&&Harmonies.cur",8000);await pg.wait_for_timeout(700)
  hm=await pg.evaluate("(()=>{const t=document.querySelector('#harmtiles [data-hm=\"mine\"]'),m=document.querySelector('.harmmode[data-hm=\"mine\"]');return {tile:t?t.innerText:'',pill:!!m,mine:Harmonies.cur.mine}})()")
  check('Moon Hop' in hm['tile'] and hm['pill'] and hm['mine'] and len(hm['mine']['steps'])==5,f'{tag}: Harmonies offers My tune with the newest tune ({hm})')
  await T(pg,'#harmtiles [data-hm="mine"]',100)
  await pg.wait_for_timeout(1500)
  await shot(pg,'harmonies_my_tune_390.png',w)
  check(await wait(pg,"Harmonies.cur.phase==='child'",12000),f'{tag}: My tune reaches the child turn')
  hx=await pg.evaluate("({asked:Harmonies.cur.asked,mine:Harmonies.cur.mine.steps,fx:Harmonies.cur.fx,log:Harmonies.cur.log.filter(x=>x.mode==='mine').length})")
  check(hx['asked']==hx['mine'] and hx['log']>=1,f'{tag}: Echo sings your tune (with harmony) for you to sing back ({hx["asked"]})')
  check(hx['fx']['trails']>=4 and hx['fx']['pulses']>=4 and hx['fx']['dances']>=4,f'{tag}: sung notes send up sparkles, glow on the beat and the Echo sways ({hx["fx"]})')
  m=await pg.evaluate("(()=>{const pills=[...document.querySelectorAll('.harmmode')];const r=pills.map(b=>b.getBoundingClientRect());const de=document.documentElement;return {n:pills.length,labels:pills.map(b=>b.textContent.trim()),fit:r.length===3&&r.every(x=>x.left>=0&&x.right<=innerWidth+0.5),scroll:de.scrollWidth<=de.clientWidth&&document.body.scrollWidth<=innerWidth+0.5,scrollW:de.scrollWidth,clientW:de.clientWidth,vw:innerWidth,over:r.some((a,i)=>r.some((b,j)=>j>i&&a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)),boxes:r.map(x=>({l:+x.left.toFixed(1),r:+x.right.toFixed(1)}))}})()")
  check(m['n']==3 and m['fit'] and m['scroll'] and not m['over'],f'{tag}: the 3 Harmonies mode pills (Sing it back, Play harmony, My tune) sit fully inside the viewport with no horizontal clipping ({m})')
  async def tap(s):
    await pg.evaluate("s=>{const p=document.querySelector('#harm [data-pad=\"'+s+'\"]');const r=p.getBoundingClientRect(),o={bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2,pointerId:1};p.dispatchEvent(new PointerEvent('pointerdown',o));p.dispatchEvent(new PointerEvent('pointerup',o))}",s);await pg.wait_for_timeout(180)
  for s in hx['asked']:await tap(s)
  check(await wait(pg,"Harmonies.cur.phase==='done'",14000),f'{tag}: singing your tune back blooms')
  for k in range(3):
    await T(pg,'.harmmode[data-hm="harmony"]' if k==0 else '#harmnext',300)
    await wait(pg,"Harmonies.cur.phase==='child'",12000)
    sw=await pg.evaluate("Harmonies.cur.pads.filter(s=>s!==Harmonies.cur.held&&Harmonies.cur.sweet(s)!=null)[0]")
    await tap(sw);await pg.locator('#harmpick').click();await wait(pg,"Harmonies.cur.phase==='done'||!!document.querySelector('.g2card')",10000)   # Cohesion P4: preview, then Pick this one!
  check(await wait(pg,"!!document.querySelector('.g2card.g2music')",6000),f'{tag}: 4 finished Harmonies turns end on the shared card')
  await pg.wait_for_timeout(500)
  c=await pg.evaluate(CARD)
  check(c and c['mode']=='harmonies' and c['title']=='Our notes bloomed!' and 'We made 4 sweet harmonies!' in c['t'] and c['play'] and c['save'] and c['main']==['Play again','Done'] and c['bridges']<=1,f'{tag}: Harmonies card: what we did, Hear our tune + Save, Play again / Done ({c and c["t"]!r})')
  check(c and c['fit'] and c['inside'] and not c['over'] and 'Fredoka' in c['font'] and clean_copy(c['t']),f'{tag}: Harmonies card fits, soft Fredoka, child-safe')
  ov=await pg.evaluate("(()=>{const card=document.querySelector('.g2card');const title=card&&card.querySelector('.g2title');const sub=card&&card.querySelector('.g2did');if(!title)return {ok:false,why:'no title'};const hits=[];for(const el of [title,sub].filter(Boolean)){const r=el.getBoundingClientRect();for(const fx of [0.15,0.5,0.85]){for(const fy of [0.35,0.65]){const x=r.left+r.width*fx,y=r.top+r.height*fy;const stack=document.elementsFromPoint(x,y);const ti=stack.findIndex(n=>n===el||el.contains(n));const above=ti<0?stack:stack.slice(0,ti);for(const n of above){if(n.closest&&n.closest('#cr,.eibecho'))hits.push({x:+x.toFixed(1),y:+y.toFixed(1),tag:n.id||String(n.className).slice(0,40)})}}}}return {ok:hits.length===0,hits,cz:getComputedStyle(card).zIndex}})()")
  check(ov and ov['ok'],f'{tag}: no creature overlaps the music end card headline or subtitle ({ov})')
  n0=await pg.evaluate("SongJar.load().myTunes.length");await T(pg,'#g2rssave',300)
  check(await pg.evaluate("SongJar.load().myTunes.length")==n0+1,f'{tag}: Save on the music card keeps the tune (only when tapped)')
  await shot(pg,'music_end_card_390.png',w)
  await T(pg,'#g2done',900);check(await wait(pg,"!!document.getElementById('feed')",8000),f'{tag}: Done on the music card goes Home')
  # Duet ends on the shared card too
  await clean(pg);await pg.evaluate("(()=>{const s=Duet.start;Duet.start=a=>{window.__dapi=a;Duet.start=s;return s(a)};})()")
  await T(pg,'#play',600);await pg.locator('.choices .btn[data-i="1"]').first.click();await pg.wait_for_timeout(600)
  await pg.locator('.choices .btn',has_text='Duet').first.click();await wait(pg,"!!window.__dapi",8000);await pg.wait_for_timeout(500)
  await pg.evaluate("__dapi.onTurn();__dapi.onTurn();__dapi.onDone()");await wait(pg,"!!document.querySelector('.g2card.g2music')",4000);await pg.wait_for_timeout(300)
  c=await pg.evaluate(CARD)
  check(c and c['mode']=='duet' and c['title']=='What a duet!' and 'with a friend' in c['t'] and c['main']==['Play again','Done'] and c['bridges']<=1 and c['fit'] and not c['over'],f'{tag}: Duet ends on the shared card ({c and c["t"]!r})')
  await T(pg,'#g2done',900)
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
  print(f'cohesion phase 2: {n[0]-len(bad)}/{n[0]} passed');sys.exit(1 if bad else 0)
asyncio.run(main())
