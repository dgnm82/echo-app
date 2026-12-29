
# Dec 29: listening challenge upgrade. Every listening card explains what to listen for and shows three clean,
# labelled example chips; tapping a chip plays a short offline sound and marks the chip as playing; a new tap stops the
# previous preview. The next-session ask shows clean labelled answer buttons. Checks 375x667, 390x844, 430x932, touch only.
# Usage: python3 tests/phone_listening_upgrade_test.py [URL] [SHOTDIR]
import asyncio,sys,os,re,time
from playwright.async_api import async_playwright
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from origin_pick import pick,nocam, through_invite
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8841/'
SHOT=sys.argv[2] if len(sys.argv)>2 else '/tmp/listening_upgrade';os.makedirs(SHOT,exist_ok=True)
IDS=['high_sound','low_sound','beat_tick','loud_soft','fast_slow','song_back']
fails=[]
def check(c,m):
  print(('ok   ' if c else 'FAIL ')+m)
  if not c:fails.append(m)
async def T(pg,sel,ms=250):await pg.locator(sel).first.tap();await pg.wait_for_timeout(ms)
async def wait(pg,js,ms):
  t0=time.time()
  while (time.time()-t0)*1000<ms:
    if await pg.evaluate(f"(()=>{{try{{return !!({js})}}catch(e){{return false}}}})()"):return True
    await pg.wait_for_timeout(50)
  return False
SETUP="""(i)=>{const ids=%s;EchoBack.withMl(__msn.kid(),m=>{m.sessions=3;m.level=Math.max(m.level||1,2);const st={given:{},back:{},quiet:{}};
  for(let j=0;j<i;j++){st.given[ids[j]]=Date.now()-3*86400000;st.back[ids[j]]={pick:'other',at:Date.now()-2*86400000}}
  m.missions=st},__msn.S().ageBand);document.querySelectorAll('.msn,.msnpage').forEach(e=>e.remove());Missions.session.offered=false;Missions.session.asked=false;Missions.session.start=Date.now();
  __msn.sess().careAt=0;__msn.sess().afterGame=1;__msn.home()}"""%IDS
BOXES="""(()=>{const sc=document.getElementById('screen').getBoundingClientRect();const out=[];
 document.querySelectorAll('.msnchip,.msnans,#msnok').forEach(b=>{const r=b.getBoundingClientRect();const lab=b.querySelector('.msnlab');
  out.push({cls:b.className,w:r.width,h:r.height,inX:r.left>=sc.left-0.5&&r.right<=sc.right+0.5,inY:r.top>=sc.top-0.5&&r.bottom<=sc.bottom+0.5,
   label:lab?lab.textContent:b.textContent,clip:lab?lab.scrollWidth>lab.clientWidth+1:false,svg:!!b.querySelector('svg')})});
 const card=document.querySelector('.msnsoft,.msnaskbox');const cr=card&&card.getBoundingClientRect();
 const txt=(document.querySelector('.msn')||{}).textContent||'';
 return {out,cardIn:!!cr&&cr.left>=sc.left-0.5&&cr.right<=sc.right+0.5&&cr.bottom<=sc.bottom+0.5,txt,
  hint:(document.querySelector('.msnhint')||{}).textContent||'',chips:document.querySelectorAll('.msnchip').length,
  oldPic:[...document.querySelectorAll('.msncard img.msnc')].some(i=>!i.hidden&&i.offsetParent)}})()"""
async def onboard(pg):
    await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')");await pg.reload();await pg.wait_for_timeout(600)
    await T(pg,'#obgo',400)
    for _ in range(12):
      if await pg.locator('#obnm').count():break
      await T(pg,'.scene.ob',200)
    await pg.fill('#obnm','Mia');await T(pg,'#obnext');await T(pg,'#obyes');await pick(pg,'dog');await T(pg,'#ornext',300);await T(pg,'.orchip >> nth=0',900)
    await through_invite(pg,'name');await T(pg,'#orkeep',1200)
    await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999;window.__msnFast=1")
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--headless=new','--autoplay-policy=no-user-gesture-required'])
    for (w,h) in [(375,667),(390,844),(430,932)]:
      ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True);pg=await ctx.new_page();await nocam(pg)
      errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append('console '+m.text) if m.type=='error' else None)
      reqs=[];pg.on('request',lambda r:reqs.append(r.url))
      await onboard(pg)
      if w==375:
        levels=await pg.evaluate("""async ()=>{const out={};for(const [k,fn] of Object.entries(Missions.examples)){
          const c=new OfflineAudioContext(1,48000*3,48000),bus=c.createGain();bus.gain.value=.8;
          const h1=c.createBiquadFilter(),h2=c.createBiquadFilter();h1.type=h2.type='highpass';h1.frequency.value=h2.frequency.value=300;h1.Q.value=h2.Q.value=.707;
          bus.connect(h1);h1.connect(h2);h2.connect(c.destination);const dur=fn(c,bus,.03);
          const d=(await c.startRendering()).getChannelData(0);let max=0,peak=0,total=0;
          for(const x of d){peak=Math.max(peak,Math.abs(x));total+=x*x;}
          for(let i=0;i+2400<=d.length;i+=2400){let s=0;for(let j=i;j<i+2400;j++)s+=d[j]*d[j];max=Math.max(max,Math.sqrt(s/2400));}
          out[k]={level:+(20*Math.log10(Math.max(max,1e-12))).toFixed(1),rms:+(20*Math.log10(Math.max(Math.sqrt(total/(dur*48000)),1e-12))).toFixed(1),peak:+peak.toFixed(3)};
        }Missions.stopPreview();return out;}""")
        for k,v in levels.items():
          check(v['level']>=-30 and (k not in ('truck','thunder','heart','feet','drum') or v['rms']>=-32) and v['peak']<.9,f'{w}: {k} preview audible through simulated phone speaker without clipping {v}')
      base=len(reqs)
      for i,mid in enumerate(IDS):
        ok=False
        for attempt in range(4):   # after a reload the session hello can rebuild Home a moment later and clear the card (pre-existing); offer again once it has settled
          await pg.evaluate(SETUP,i)
          ok=await wait(pg,"document.querySelector('#sc .msncard .msnchip')",3000)
          await pg.wait_for_timeout(900)
          if ok and await pg.locator('#sc .msncard .msnchip').count()==3: break
          await pg.wait_for_timeout(1500)
        check(ok,f'{w} {mid}: card with example chips')
        await pg.wait_for_timeout(300)
        B=await pg.evaluate(BOXES)
        chips=[x for x in B['out'] if 'msnchip' in x['cls']]
        check(len(chips)==3,f'{w} {mid}: three example chips ({len(chips)})')
        check(len(B['hint'])>20 and 'Tap' in B['hint'],f'{w} {mid}: explanation "{B["hint"]}"')
        check(all(c['label'] and c['svg'] for c in chips),f'{w} {mid}: chips have icon + label '+str([c['label'] for c in chips]))
        check(all(c['w']>=44 and c['h']>=44 for c in chips),f'{w} {mid}: chip tap size '+str([(round(c['w']),round(c['h'])) for c in chips]))
        check(all(c['inX'] and c['inY'] for c in B['out']) and B['cardIn'],f'{w} {mid}: card and chips inside the screen')
        check(not any(c['clip'] for c in chips),f'{w} {mid}: chip labels not clipped')
        check(not B['oldPic'],f'{w} {mid}: old little picture not shown')
        check(not re.search(r'undefined|bond|secret|parent',B['txt'],re.I),f'{w} {mid}: clean copy')
        await pg.screenshot(path=os.path.join(SHOT,f'after_card_{mid}_{w}x{h}.png'))
        await pg.evaluate("""(()=>{window.__starts=0;window.__stops=0;const P=AudioContext.prototype;
          if(!P.__hook){P.__hook=1;const o=P.createOscillator,n=P.createBufferSource;P.createOscillator=function(){const x=o.call(this);window.__starts++;const s=x.stop.bind(x);x.stop=function(){window.__stops++;return s.apply(this,arguments)};return x};
          P.createBufferSource=function(){const x=n.call(this);window.__starts++;const s=x.stop.bind(x);x.stop=function(){window.__stops++;return s.apply(this,arguments)};return x}}})()""")
        for k in range(3):
          before=await pg.evaluate("[window.__starts,window.__stops]")
          await T(pg,f'.msnchip >> nth={k}',150)
          st=await pg.evaluate("""(()=>{const c=[...document.querySelectorAll('.msnchip')];return {playing:c.map(x=>x.classList.contains('playing')),pressed:c.map(x=>x.getAttribute('aria-pressed')),starts:window.__starts,stops:window.__stops,last:Missions.lastPreview,key:c[%d].dataset.ex,card:!!document.querySelector('.msncard')}})()"""%k)
          check(st['starts']>before[0],f'{w} {mid}: chip {st["key"]} starts a sound ({st["starts"]-before[0]} sources)')
          check(st['playing']==[j==k for j in range(3)] and st['pressed'][k]=='true',f'{w} {mid}: chip {st["key"]} shows playing {st["playing"]}')
          check(st['last']==st['key'] and st['card'],f'{w} {mid}: chip tap previews only, card stays')
          if k>0: check(st['stops']>before[1],f'{w} {mid}: previous preview stopped ({st["stops"]-before[1]} stops)')
          if k==1: await pg.screenshot(path=os.path.join(SHOT,f'after_playing_{mid}_{w}x{h}.png'))
        cleared=await wait(pg,"!document.querySelector('.msnchip.playing')",4000)
        check(cleared,f'{w} {mid}: playing state clears after the sound')
        await pg.wait_for_timeout(2200)
        late=await pg.evaluate('document.querySelectorAll(".choices").length')
        await T(pg,'#msnok',300)
        given=await pg.evaluate("Object.keys(EchoBack.mlFor(__msn.kid(),__msn.S().ageBand).missions.given)")
        check(mid in given,f'{w} {mid}: Let\'s listen gives the card')
        await pg.evaluate("(mid)=>{EchoBack.withMl(__msn.kid(),m=>{if(m.missions.given[mid])m.missions.given[mid]=Date.now()-86400000},__msn.S().ageBand)}",mid)
        await pg.reload();await pg.wait_for_timeout(600)
        await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999;window.__msnFast=1;__msn.sess().careAt=0;__msn.home()")
        ok2=await wait(pg,"document.querySelectorAll('#sc .msnask .msnans').length===5",4000)
        check(ok2,f'{w} {mid}: next session asks with 4 answers + Not yet')
        await pg.wait_for_timeout(300)
        B=await pg.evaluate(BOXES)
        ans=[x for x in B['out'] if 'msnans' in x['cls']]
        check(len(ans)==5 and all(a['label'] and a['svg'] for a in ans),f'{w} {mid}: answers labelled '+str([a['label'] for a in ans]))
        check(all(a['w']>=44 and a['h']>=44 for a in ans),f'{w} {mid}: answer tap size '+str([(round(a['w']),round(a['h'])) for a in ans]))
        check(all(a['inX'] and a['inY'] for a in ans) and not any(a['clip'] for a in ans),f'{w} {mid}: answers inside screen, labels not clipped')
        check(not re.search(r'undefined|bond|secret',B['txt'],re.I),f'{w} {mid}: ask copy clean')
        await pg.screenshot(path=os.path.join(SHOT,f'after_ask_{mid}_{w}x{h}.png'))
        await T(pg,'#sc .msnans >> nth=0',1200)
        back=await pg.evaluate("EchoBack.mlFor(__msn.kid(),__msn.S().ageBand).missions.back")
        check(mid in back,f'{w} {mid}: answer completes the challenge ({back.get(mid)})')
        check(not await pg.locator('.msnask').count(),f'{w} {mid}: ask closes after the answer')
      origin=URL.split('/')[2]
      ext=[u for u in reqs[base:] if origin not in u and not u.startswith('data:') and not u.startswith('blob:')]
      check(not ext,f'{w}: no outside network requests {ext[:3]}')
      check(not errs,f'{w}: no page/console errors {errs[:3]}')
      await ctx.close()
    await b.close()
  print(f"\n{'PASS' if not fails else 'FAIL'}: listening upgrade ({len(fails)} failed)");sys.exit(1 if fails else 0)
asyncio.run(main())
