# Wave 4.1 cross-Echo carry-over (Daniel, Dec 21): "pretty much everything except your bond with the Echo. No progress disappears."
# Drives the real phone app: onboarding -> populate every progress category -> farewell (released) -> New Echo -> origin -> new Echo,
# then asserts carried progress, the durable past-Echo history/count, and the new Echo's reset relationship + needs.
# Usage: python3 tools/test_carry_over.py [base-url]   (default http://localhost:8814/)
import asyncio,sys,os,json
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','tests'))
from origin_pick import pick,nocam,through_invite
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8814/'
OUT='/tmp/carry-';os.makedirs('/tmp',exist_ok=True)
ok=0;bad=[]
def check(c,m):
  global ok
  if c: ok+=1; print('  ok  ',m)
  else: bad.append(m); print('  FAIL',m)

async def T(pg,sel,ms=300):
  await pg.locator(sel).first.click(); await pg.wait_for_timeout(ms)

async def onboard_first(pg):
  await pg.goto(URL); await pg.evaluate("window.__wiped=1;localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(700)
  await T(pg,'#obgo',500)
  for i in range(6):
    if await pg.locator('#obnm').count(): break
    await T(pg,'.scene.ob',300)
  await pg.fill('#obnm','Mia'); await T(pg,'#obnext'); await T(pg,'#obyes')
  await pg.evaluate("__echo.setBand('7-8')")
  await meet(pg,'fox')

async def meet(pg,animal,name_keep=True):
  await pick(pg,animal); await T(pg,'#ornext',300); ch=pg.locator('.orchip[data-c=golden]')
  if not await ch.count(): ch=pg.locator('.orchip')
  await ch.first.click(); await pg.wait_for_timeout(900)
  await through_invite(pg,'name'); await T(pg,'#orkeep',3500)
  for _ in range(40):
    if await pg.evaluate("!!(__echo.state&&__echo.state.setupDone===1&&__echo.state.g)"): break
    await pg.wait_for_timeout(250)
  await pg.wait_for_timeout(1500)

POPULATE = r'''(()=>{
  const s=__echo.state, now=Date.now();
  // Song Jar: notes, unlocked voices, chosen voice, found phrases, sparkle unlock + toggle off
  const jar={v:1,notes:60,voice:'marimba',voices:['natural','musicbox','marimba','flute'],sparkle:false,
    phrases:[{id:'sunbeam',title:'Sunbeam Hop',steps:[0,2,4,2],bpm:104,source:'Meadow Dash',at:now},{id:'berry',title:'Berry Pop',steps:[2,3,4,2],bpm:108,source:'Berry Catch',at:now}]};
  localStorage.setItem('echo-songjar-v1',JSON.stringify(jar));
  // Songbook + music level + Echo It Back progress + listening missions + Ancient Echoes
  const kid=s.kidId;
  const sb={v:3,slots:6,songs:[{id:'sg1',made:now,fam:'slyte',inst:'natural',song:{v:1,bpm:100,tpb:12,n:[[0,0,12],[2,0,12],[4,0,12]]}}],star:'sg1',progress:{}};
  sb.progress[kid]={band:'7-8',len:5,roundsDone:23,tempoStep:2,speedRounds:4,seed:7,
    ml:{v:1,level:4,src:'warmup',warm:{at:now,r:{copy:1,beat:1,pitch:1,rhythm:1}},dial:{catch:2,stack:1,run:2,dig:1},win:{run:[1,1,0,1]},set:{},met:{},
      missions:{given:3,back:2,quiet:0,done:['m1','m2']},up:1,sessions:12},
    ancient:{heard:['a1','a2']}};
  localStorage.setItem('echo-songbook-v1',JSON.stringify(sb));
  // game progress
  s.gv=7;
  s.best={run:{standard:{score:412,haul:6}},catch:{standard:{score:88}},stack:{standard:{score:17}},dig:{standard:{score:140}},builder:{}};
  s.v2={run:{games:9,short:0,easy:false},catch:{games:7,short:1,easy:false},stack:{games:3,short:0,easy:false},dig:{games:4,short:0,easy:false}};
  s.run={best:{},runs:9,hard:1,auto:null}; s.dig={games:4,rows:6,best:6};
  s.pairs={games:12,slow:0,boards:20,stage:2,good:3,bad:0,clean:2};
  s.hillStars=5; s.gameCounts={pairs:12,run:9,catch:7};
  s.pairsLevel='bigkid'; s.runLevel='standard';
  // music keepsakes on the save
  s.eib={lastSeq:'abc',saidBack:1}; s.eibSongs={'Echo song: Sunbeam':'x','Echo song: Sunbeam'  :{fam:'slyte',song:{v:1,bpm:100,tpb:12,n:[[0,0,12]]}}};
  s.stickers=['A new friend!','Echo song: Sunbeam','Ready for the wild'];
  s.firstSong={fam:'slyte',song:{v:1,bpm:96,tpb:12,n:[[0,0,12],[1,0,12]]},notes:[0,1],ticks:[12,12],at:now};
  s.songs=['fox','owl'];
  // Memory Book keepsakes
  s.memories=['The day we met in the meadow','Our longest run was 412 m','We found a shiny pebble']; s.memTags=['met','run_best'];
  s.treasures=['💎 shiny pebble','💎 blue feather'];
  s.foods=['🍓 berries','🥕 carrot']; s.foodTiers={'🍓 berries':'favorite'};
  s.bondMoments=[{from:1,to:2,day:2},{from:2,to:3,day:4}];
  s.keepsake={type:'songleaf',name:'Song-leaf from Pipsong',day:6};
  // settings / profile
  s.musicQuiet=true; s.voice=false; s.alwaysYes=true; s.lowfx=true; s.parallaxDen=false;
  // this Echo's own relationship + per-Echo state
  s.bond=480; s.bondShown=4; s.glowMax=4; s.days=7; s.talents=['Night Vision','Silent Flight']; s.badges=['name','talent1','place','talent2','trust','ready'];
  s.needs={food:22,play:31,rest:44,comfort:18}; s.chatHistory=[{id:'a'},{id:'b'}]; s.seen=['x1']; s.dlg={k:1}; s.affLast=['pet']; s.affBag=['hug'];
  s.scene=null;
  return true})()'''

async def snapshot(pg):
  return await pg.evaluate("""(()=>{const s=__echo.state;return {s:JSON.parse(JSON.stringify(s)),
    jar:JSON.parse(localStorage.getItem('echo-songjar-v1')||'null'),sb:JSON.parse(localStorage.getItem('echo-songbook-v1')||'null')}})()""")

CARRY=['kidId','child','ageBand','bandAuto','songs','best','v2','run','dig','pairs','hillStars','gameCounts','pairsLevel','runLevel',
       'eib','eibSongs','firstSong','memories','treasures','foods','foodTiers','bondMoments','musicQuiet','voice','alwaysYes','lowfx','parallaxDen']

async def farewell_and_new(pg,animal,label):
  # farewell: the Echo has gone home (released), closure done -> after-farewell screen
  await pg.evaluate("""(()=>{const s=__echo.state;s.bond=Math.max(s.bond||0,480);s.released=Date.now();s.releasePath='ready';
     s.fw=Object.assign(s.fw||{},{state:'released',step:9,closed:1,path:'ready'});
     s.checkins=__echo.buildCheckins();s.checkins[0].delivered=true;s.pcv=6;s.postcards=['pc1'];
     localStorage.setItem('echo-proto-v1',JSON.stringify(s));})()""")
  await pg.reload(); await pg.wait_for_timeout(1500)
  await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")
  await pg.locator('#again').wait_for(timeout=15000)
  before=await snapshot(pg)
  dialogs=[]
  pg.once('dialog',lambda d:(dialogs.append(d.message),asyncio.ensure_future(d.accept())))
  await pg.click('#again'); await pg.wait_for_timeout(500)
  card=await pg.evaluate("(document.querySelector('.mcard.newecho')||{}).innerText||''")   # soft in-app card replaced the browser confirm
  check(not dialogs and 'Meet a new Echo?' in card and 'stay with you' in card and 'cleared' not in card, f'{label}: New Echo asks in an in-app card that keeps the Memory Book ({dialogs}, {card!r})')
  await pg.click('#neyes'); await pg.wait_for_timeout(1200)
  mid=await snapshot(pg)
  check(mid['s'].get('setupDone')==0, f'{label}: New Echo goes to the origin setup')
  check(len(mid['s'].get('echoHistory') or [])==len(before['s'].get('echoHistory') or [])+1, f'{label}: farewell archived once in echoHistory')
  await pg.screenshot(path=OUT+label+'-origin.png')
  await meet(pg,animal)
  await pg.screenshot(path=OUT+label+'-new-echo.png')
  after=await snapshot(pg)
  return before,after

def J(x): return json.dumps(x,sort_keys=True)

async def main():
  errs=[]
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2)
    pg=await ctx.new_page(); await nocam(pg)
    pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.on('dialog',lambda d: None)
    await onboard_first(pg)
    st=await pg.evaluate("__echo.state"); check(st.get('setupDone')==1 and st['child']=='Mia','first Echo created for Mia')
    await pg.evaluate(POPULATE)
    await pg.evaluate("localStorage.setItem('echo-proto-v1',JSON.stringify(__echo.state))")
    pop=await snapshot(pg)
    check(pop['s'].get('pastEchoesCount') in (None,0),'no past Echoes before the first farewell')

    before,after=await farewell_and_new(pg,'owl','echo2')
    B,A=before['s'],after['s']
    print('== after farewell -> new Echo #2')
    check(A.get('setupDone')==1 and A['g']['name']!=B['g']['name'] or A['kind']!=B['kind'], f"new Echo arrived ({B['g']['name']}/{B['kind']} -> {A['g']['name']}/{A['kind']})")
    for k in CARRY:
      if k=='memories': check(all(m in (A.get(k) or []) for m in B.get(k) or []), f'carried S.memories (all old memories kept; new ones may be added): {J(A.get(k))[:160]}')
    else: check(J(A.get(k))==J(B.get(k)), f'carried S.{k}: {J(A.get(k))[:90]}')
    check(A.get('vars',{}).get('child_named')==B.get('vars',{}).get('child_named')==1,"carried child's name flag (vars.child_named)")
    check('Echo song: Sunbeam' in (A.get('stickers') or []),'Echo It Back song sticker carried')
    # separate stores
    check(J(after['jar'])==J(pop['jar']),'Song Jar intact (notes, voices, voice, phrases, sparkle unlock + toggle)')
    pa=after['sb']['progress'][A['kidId']]; pb=pop['sb']['progress'][pop['s']['kidId']]
    print('ML',J(pa['ml'])[:600]);print('MB',J(pb['ml'])[:600]);check(pa['ml']['level']==4 and J(pa['ml']['missions'].get('done'))==J(pb['ml']['missions'].get('done')) and J(pa['ml']['dial'])==J(pb['ml']['dial']),'music level 4, dials and listening missions intact')
    check(pa['len']==5 and pa['roundsDone']>=23 and pa['tempoStep']==2,'Echo It Back length / rounds / tempo intact')
    check(J(pa.get('ancient'))==J(pb.get('ancient')) and after['sb']['star']=='sg1' and len(after['sb']['songs'])==1,'Ancient Echoes heard + Songbook songs intact')
    # history
    H=A.get('echoHistory') or []
    check(len(H)==1 and A.get('pastEchoesCount')==1,f'pastEchoesCount = 1 after one farewell (got {A.get("pastEchoesCount")}, history {len(H)})')
    e=H[0] if H else {}
    check(e.get('name')==B['g']['name'] and e.get('family') and e.get('animal') and e.get('chip') and e.get('farewellAt'), f'history record has name/family/animal/chip/farewellAt: {J({k:e.get(k) for k in ["name","family","animal","chip","farewellAt","how"]})}')
    check((e.get('keepsake') or {}).get('type')=='songleaf' and len(e.get('checkins') or [])==6 and sum(1 for k in e.get('checkins') or [] if k.get('delivered'))>=1,'history keeps the keepsake and postcard schedule (delivered letters kept)')
    check('Night Vision' in (e.get('talents') or []),'history keeps the old Echo talents')
    # reset
    check(A.get('bond')==0,'new Echo friendship starts at 0')
    check(not A.get('bondShown') or A.get('bondShown')<=1,'new Echo song stage reset')
    check(not A.get('glowMax') or A.get('glowMax')<=1,'new Echo glow reset')
    check(A.get('talents')==[] and A.get('badges')==[],'new Echo talents + friendship badges reset')
    check(A.get('days')==1,'new Echo days together = 1')
    print('CHAT',J({k:A.get(k) for k in ['chatHistory','seen','dlg','affLast','affBag','released','fw','checkins','keepsake']})[:900]);check(not any(isinstance(x,dict) for x in A.get('chatHistory') or []) and 'x1' not in (A.get('seen') or []) and not A.get('affLast') and not A.get('affBag'),'new Echo conversation history / seen lines / affection cooldowns reset (only the new Echo own hello lines)')
    check(not A.get('released') and (A.get('fw') or {}).get('state')=='active' and not A.get('checkins') and not A.get('keepsake'),'old farewell / postcard / keepsake state not active on the new Echo')
    n=A.get('needs') or {}
    check(all(v>=60 for v in n.values()) and n.get('food',0)>22, f'new Echo care needs start fresh ({n})')
    check(A['kind']=='owl', 'new Echo is the newly chosen animal (owl)')

    # Memory Book shows past Echo
    await pg.evaluate("document.querySelectorAll('.full,.choices').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''")
    try:
      await pg.evaluate("__echo.book()"); await pg.wait_for_timeout(500)
      await pg.click('[data-bktab="friends"]'); await pg.wait_for_timeout(200)   # Cohesion P1: past Echoes live on the Friends tab
      txt=await pg.inner_text('div.book:not(.home)'); await pg.locator('div.book').first.screenshot(path=OUT+'echo2-book.png')
      check('Echoes in the wild' in txt and B['g']['name'] in txt,'Memory Book lists the earlier Echo under "Echoes in the wild"')
      low=txt.lower(); check('bond' not in low and 'undefined' not in low and 'secret song' not in low,'Memory Book has no banned words')
    except Exception as ex: check(False,'Memory Book open failed: '+str(ex))
    await pg.reload(); await pg.wait_for_timeout(1500)
    r=await snapshot(pg)
    check(r['s'].get('pastEchoesCount')==1 and len(r['s'].get('echoHistory') or [])==1,'reload keeps history/count (not double-counted)')
    check(J(r['s'].get('best'))==J(B.get('best')),'reload keeps carried best scores')

    # second farewell -> third Echo
    before2,after2=await farewell_and_new(pg,'fox','echo3')
    A2=after2['s']
    print('== after farewell -> new Echo #3')
    check(A2.get('pastEchoesCount')==2 and len(A2.get('echoHistory') or [])==2,f'second farewell -> pastEchoesCount = 2 (got {A2.get("pastEchoesCount")})')
    for k in ['best','pairs','foods','stickers','memories','firstSong','ageBand','child']:
      check(all(m in (A2.get(k) or []) for m in before2['s'].get(k) or []) if k=='memories' else J(A2.get(k))==J(before2['s'].get(k)), f'2nd carry S.{k}')
    check(J(after2['jar'])==J(pop['jar']),'Song Jar still intact after 2nd farewell')
    check(A2.get('bond')==0 and A2.get('talents')==[],'3rd Echo relationship reset')
    check([h.get('name') for h in A2['echoHistory']]==[H[0]['name'],before2['s']['g']['name']],'history lists both earlier Echoes in order')
    check(not errs,'no page errors '+str(errs[:3]))
    await b.close()
  print(f'\n{ok} passed, {len(bad)} failed')
  if bad: print('FAILED:',*bad,sep='\n  '); sys.exit(1)
  print('CARRY-OVER TEST PASSED')
asyncio.run(main())
