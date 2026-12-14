# Tone.js engine, plan section 4 steps 1-2 (behind S.toneEngine, default off; test hook ?tone=1).
# Off: Tone.js is never loaded and AudioOut reports the plain Web Audio backend.
# On: one shared AudioContext (Tone's own throwaway context is closed), master/music/sfx buses, the home loop plays as a
# Tone.Player on the music bus, Music.clock() follows Tone.Transport, talk + bond-up ducking ramp the music bus gain, crossfade works.
# Usage: python3 tests/phone_tone_engine_test.py [base-url]
import asyncio,sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
BASE=URL.split('?')[0]
fails=[]
def check(c,m):
  print(('ok   ' if c else 'FAIL ')+m)
  if not c:fails.append(m)
INIT="window.__ctxs=[];{const C=window.AudioContext;window.AudioContext=class extends C{constructor(...a){super(...a);window.__ctxs.push(this)}}}"
async def home(b,url):
  ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);await ctx.add_init_script(INIT);pg=await ctx.new_page()
  errs=[];reqs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('request',lambda r:reqs.append(r.url))
  await pg.goto(url);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-nosetup','1')");await pg.reload();await pg.wait_for_timeout(800)
  await pg.fill('#nick','Dani');await pg.click('#go');await pg.wait_for_timeout(300);await pg.click('#bush');await pg.wait_for_timeout(500)
  for _ in range(10):
    if await pg.evaluate("!!document.querySelector('#feed')"):break
    c=pg.locator('.choices button').first
    if await c.count():await c.click(force=True)
    await pg.wait_for_timeout(1200)
  await pg.evaluate("document.getElementById('overlay').innerHTML='';CONFIG.ambientMin=999;CONFIG.ambientMax=999;Music.home(__echo.state.kind,4)")
  await pg.wait_for_timeout(2500);return pg,errs,reqs
GAIN="Math.round(AudioOut.buses.music.input.gain.value*100)/100"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    pg,errs,reqs=await home(b,BASE)
    r=await pg.evaluate("({tone:typeof window.Tone,backend:AudioOut.backend,buses:AudioOut.buses,ctxs:__ctxs.length,playing:Music.playing})")
    check(r['tone']=='undefined' and r['backend']=='webaudio' and r['buses'] is None and r['ctxs']==1,f"flag off: Tone.js not loaded, plain Web Audio backend, one context ({r})")
    check(not any('vendor/tone' in u for u in reqs),'flag off: vendor/tone-*.js never requested')
    check(not errs,f'flag off: no page errors {errs[:2]}')
    await pg.context.close()
    pg,errs,reqs=await home(b,BASE+'?tone=1')
    r=await pg.evaluate("""({backend:AudioOut.backend,ver:Tone.version,shared:Tone.getContext().rawContext===Sound.ctx,states:__ctxs.map(c=>c===Sound.ctx?'app:'+c.state:'other:'+c.state),
      buses:!!(AudioOut.buses&&AudioOut.buses.master&&AudioOut.buses.music&&AudioOut.buses.sfx),playing:Music.playing,transport:Tone.getTransport().state,bpm:Math.round(Tone.getTransport().bpm.value)})""")
    print('    ',r)
    check(r['backend']=='tone' and r['buses'],'flag on: Tone backend with master / music / sfx buses')
    check(r['shared'] and r['states'].count('app:running')==1 and all(s=='app:running' or s=='other:closed' for s in r['states']),f"flag on: one shared running context, Tone's own throwaway context closed ({r['states']})")
    check(bool(r['playing']) and r['transport']=='started','flag on: home loop playing, Transport started')
    tempo=await pg.evaluate("(MusicFX.tempo()||{})[Music.playing]||null")
    check(tempo is None or r['bpm']==tempo['bpm'],f"flag on: Transport bpm = the loop's tempo.json bpm ({r['bpm']} vs {tempo and tempo['bpm']})")
    a=await pg.evaluate("""(async()=>{const c=Sound.ctx,an=c.createAnalyser();an.fftSize=2048;AudioOut.buses.music.connect(an);await new Promise(r=>setTimeout(r,400));
      const d=new Float32Array(an.fftSize);an.getFloatTimeDomainData(d);let s=0;for(const x of d)s+=x*x;AudioOut.buses.music.disconnect(an);return Math.sqrt(s/d.length)})()""")
    check(a>1e-4,f'flag on: the loop is audible on the music bus (rms {a:.5f})')
    cl=await pg.evaluate("""(async()=>{const c=Sound.ctx,a=Music.clock(),t1=c.currentTime;await new Promise(r=>setTimeout(r,600));const b=Music.clock(),t2=c.currentTime;
      return {n:a.name,n2:b.name,d:b.t-a.t,dc:t2-t1,player:true}})()""")
    check(cl['n']==cl['n2']==r['playing'] and abs(cl['d']-cl['dc'])<0.03,f"flag on: Music.clock() (Transport shim) advances with the audio clock (loop {cl['d']:.3f}s vs ctx {cl['dc']:.3f}s)")
    g0=await pg.evaluate(GAIN);await pg.evaluate("Music.talk(.6)");await pg.wait_for_timeout(200);g1=await pg.evaluate(GAIN);await pg.wait_for_timeout(900);g2=await pg.evaluate(GAIN)
    check(g0==1 and abs(g1-.65)<.03 and g2==1,f'flag on: talk ducks the music bus to ~0.65 and back ({g0} -> {g1} -> {g2})')
    await pg.evaluate("Music.duck(true)");await pg.wait_for_timeout(800);g3=await pg.evaluate(GAIN);await pg.evaluate("Music.duck(false)");await pg.wait_for_timeout(1800);g4=await pg.evaluate(GAIN)
    check(g3==0 and g4==1,f'flag on: bond-up duck fades the music bus out and back ({g3} -> {g4})')
    first=r['playing'];await pg.evaluate("Music.title()");await pg.wait_for_timeout(4800)
    x=await pg.evaluate("({p:Music.playing,c:Music.clock()&&Music.clock().name})")
    check(x['p']=='title_welcome_loop' and x['c']=='title_welcome_loop' and first!='title_welcome_loop',f'flag on: crossfade to another loop ({first} -> {x})')
    s=await pg.evaluate("({sfx:Sound.play('ui_tap')||Sound.play('ui_back'),m:AudioOut.mark('test')})")
    check(s['m']['heard'] is not None,'flag on: AudioOut.mark logs on the audio clock')
    await pg.evaluate("Music.stop()");await pg.wait_for_timeout(200);check(await pg.evaluate("Music.playing")==None,'flag on: Music.stop() stops the loop')
    blob=[u for u in reqs if u.startswith('blob:'+BASE.rstrip('/'))]   # Tone's clock ticker: an in-page Blob worker, not a network request
    off=[u for u in reqs if not u.startswith(BASE) and u not in blob]
    check(not off,f'flag on: no off-origin requests {off[:3]} (in-page blob workers: {len(blob)})');check(not errs,f'flag on: no page errors {errs[:2]}')
    await b.close()
  print('PASS' if not fails else f'FAIL ({len(fails)})');sys.exit(1 if fails else 0)
asyncio.run(main())
