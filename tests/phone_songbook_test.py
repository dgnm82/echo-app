# Music School step 2: an Ancient Echo in Echo It Back, the Ancient Echoes tile, the Memory Book page (phone, touch).
# A) the SHIPPED songbook (Cole's real tunes, step 2b): one Ancient Echo a round, a shipped (never held) tune, "An Ancient Echo!" said.
# Z) zero tunes (an empty songbook injected): nothing Ancient shows. B) the TEST FIXTURE (tools/fixtures/songbook_fixture.json: scale walks,
# not real tunes, injected by intercepting music/tunes.json) for the tile / Memory Book flow. SB_ONLY=shipped|zero|fixture runs one part.
# Usage: python3 tests/phone_songbook_test.py [URL] [SHOTDIR]
import asyncio,sys,os,json,time
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from origin_pick import pick,nocam, through_invite
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
SHOT=sys.argv[2] if len(sys.argv)>2 else '/tmp/songbook_shots';os.makedirs(SHOT,exist_ok=True)
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FX=json.load(open(os.path.join(R,'tools/fixtures/songbook_fixture.json')))
b2=json.loads(json.dumps([t for t in FX['slyte'] if t['id']=='fixture_steps'][0]));b2['id']='fixture_b'   # a 2nd playable fixture -> the sleeping pebble shows
FX['slyte'].append(b2)
fails=[]
def check(c,m):
  print(('ok   ' if c else 'FAIL ')+m)
  if not c:fails.append(m)
async def T(pg,sel,ms=250):await pg.locator(sel).first.click();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms):
  t0=time.time()
  while (time.time()-t0)*1000<ms:
    if await pg.evaluate(f"(()=>{{try{{return !!({js})}}catch(e){{return false}}}})()"):return True
    await pg.wait_for_timeout(80)
  return False
SHIP=json.load(open(os.path.join(R,'music/tunes.json')))['songbook'];SHIP_IDS={t['id'] for f in ('slyte','whimber','twitchel') for t in SHIP[f]};HELD={h['id'] for h in SHIP.get('held',[])}
ONLY=os.environ.get('SB_ONLY','')
async def setup(b,p,inject):
  ctx=await b.new_context(**p.devices['iPhone 13']);pg=await ctx.new_page();await nocam(pg);errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
  if inject:
    async def route(r):
      resp=await r.fetch();j=await resp.json();j['songbook']=inject;await r.fulfill(response=resp,body=json.dumps(j),headers={**resp.headers,'content-type':'application/json'})
    await pg.route('**/music/tunes.json*',route)
  await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')");await pg.reload();await pg.wait_for_timeout(600)
  await T(pg,'#obgo',400)
  for _ in range(12):
    if await pg.locator('#obnm').count():break
    await T(pg,'.scene.ob',200)
  await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes');await pick(pg,'dog');await T(pg,'#ornext',300);await T(pg,'.orchip >> nth=0',900)
  await through_invite(pg,'name');await T(pg,'#orkeep',1200)
  await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999")
  return ctx,pg,errs
async def menu_items(pg):   # open the Song Highway track picker and read its groups + items
  await pg.locator('#shpick').first.tap();await pg.wait_for_timeout(250)
  m=await pg.evaluate("(()=>{const M=document.getElementById('shmenu');if(!M)return null;const out=[];let g=null;[...M.children].forEach(e=>{if(e.classList.contains('sh-mgroup')){g=e.textContent;out.push({g,items:[]})}else if(e.classList.contains('sh-mitem'))out[out.length-1].items.push(e.textContent)});return {hidden:M.hidden,groups:out}})()")
  return m
def anc_items(m):
  if not m:return []
  return [x for g in m['groups'] if g['g']=='Ancient Echoes' for x in g['items']]
async def seed_heard(pg,fam,ids):   # mark Ancient Echoes as found (ml.met[id] = {h, m, o, l, f})
  await pg.evaluate("""([fam,ids])=>{const b=JSON.parse(localStorage.getItem('echo-songbook-v1'));const k=Object.keys(b.progress)[0],ml=b.progress[k].ml=b.progress[k].ml||{};ml.met=ml.met||{};
    ids.forEach((id,i)=>{ml.met[id]={h:1,m:1,o:i+1,l:i+1,f:fam}});ml.metN=ids.length;localStorage.setItem('echo-songbook-v1',JSON.stringify(b))}""",[fam,ids])
async def open_eib(pg):
  await pg.evaluate("if(window.EchoBack)EchoBack.stop();__echo.eib('play')")
  return await wait(pg,"EchoBack.cur&&EchoBack.cur.highway&&!!document.querySelector('#shpick')",15000)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    # A) the shipped songbook (real tunes): Song Highway opens on the Family Song; no Ancient Echo is listed before the child has found one
    if ONLY in ('','shipped') and SHIP['slyte']:
     ctx,pg,errs=await setup(b,p,None)
     check(await open_eib(pg),'shipped: Song Highway opens')
     check(await pg.evaluate("EchoBack.cur.track.kind")=='family' and await pg.evaluate("!!EchoBack.cur.track.classic"),'shipped: opens on a classic song')
     m=await menu_items(pg);check(m and not m['hidden'] and any(g['g']=='Classic Songs' for g in m['groups']),f'shipped: the track picker opens ({m})')
     check(not anc_items(m),f'shipped: no Ancient Echo in the picker before one is found ({anc_items(m)})')
     txt=await pg.evaluate("document.body.innerText");check('secret song' not in txt.lower(),'shipped: never "secret song"')
     check(not errs,f'shipped: no page errors {errs[:2]}');await ctx.close()
    # Z) zero tunes: no Ancient Echo, no picker group, no Memory Book page
    if ONLY in ('','zero'):
     ctx,pg,errs=await setup(b,p,{'v':1,'held':[],'slyte':[],'whimber':[],'twitchel':[]})
     check(await open_eib(pg),'zero tunes: Song Highway opens')
     m=await menu_items(pg);check(not anc_items(m),'zero tunes: no Ancient Echoes in the picker')
     await pg.evaluate("EchoBack.stop();__echo.home()")
     await pg.evaluate("__echo.book()");await pg.wait_for_timeout(500);check(not await pg.locator('.bkanc').count(),'zero tunes: no Ancient Echoes page');check(not errs,f'zero tunes: no page errors {errs[:2]}')
     await ctx.close()
    # B) the fixture songbook: a found Ancient Echo is listed in the Song Highway picker, picking it plays it, and it joins the Memory Book
    if ONLY not in ('','fixture'):await b.close();print(f'songbook phone test: {len(fails)} failed');sys.exit(1 if fails else 0)
    ctx,pg,errs=await setup(b,p,FX)
    check(await open_eib(pg),'fixture: Song Highway opens')
    m=await menu_items(pg);check(not anc_items(m),f'fixture: nothing listed before an Ancient Echo is found ({anc_items(m)})')
    await seed_heard(pg,'slyte',['fixture_steps'])
    check(await open_eib(pg),'fixture: Song Highway reopens')
    m=await menu_items(pg);A=anc_items(m)
    title=await pg.evaluate("(EchoBack.ancientTunes('slyte').find(t=>t.id==='fixture_steps')||{}).title||null")
    check(len(A)==1 and (title is None or A[0]==title),f'the picker lists only the heard Ancient Echo, no empty wells ({A}, {title})')
    await pg.screenshot(path=f'{SHOT}/tile.png')
    if A:
      await pg.locator('#shmenu .sh-mitem',has_text=A[0]).first.tap();await pg.wait_for_timeout(600)
      tr=await pg.evaluate("({kind:EchoBack.cur.track.kind,title:EchoBack.cur.track.title,pill:document.querySelector('#shpick .sh-ptitle').textContent,chart:EchoBack.cur.chart.length})")
      check(tr['kind']=='ancient' and tr['pill']==A[0] and tr['chart']>0,f'picking the Ancient Echo loads it onto the highway ({tr})')
    await pg.evaluate("EchoBack.stop();document.querySelectorAll('.full').forEach(f=>f.remove());__echo.home()");await pg.wait_for_timeout(400)
    await seed_heard(pg,'slyte',['fixture_steps'])
    await pg.evaluate("__echo.book()");await pg.wait_for_timeout(400);await pg.locator('[data-bktab="music"]').click();await pg.wait_for_timeout(300)
    n=await pg.evaluate("[document.querySelectorAll('.bkanc [data-ancplay]').length,document.querySelectorAll('.bkanc .sleep').length,document.querySelectorAll('.bkanc .bkancp').length]")
    check(n[0]==1 and n[1]==1 and n[2]==3,f'Memory Book: heard tunes + ONE sleeping pebble, page = top + 1 row + bottom ({n})')
    await pg.evaluate("document.querySelector('.bkanch').scrollIntoView()");await pg.screenshot(path=f'{SHOT}/memory_book_ancient_echoes.png')
    await pg.locator('.bkanc [data-ancplay]').first.click();await pg.wait_for_timeout(150);check(await pg.locator('.bkanc .playing').count()==1,'tapping a heard tune plays the Echo version')
    txt=await pg.evaluate("document.body.innerText");check('secret song' not in txt.lower(),'never "secret song" on screen')
    check(not errs,f'fixture: no page errors {errs[:2]}');await ctx.close();await b.close()
  print(f'songbook phone test: {len(fails)} failed');sys.exit(1 if fails else 0)
asyncio.run(main())
