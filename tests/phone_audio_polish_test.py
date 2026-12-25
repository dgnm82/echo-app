#!/usr/bin/env python3
"""Audio Polish (Dec 24): living ambient soundscapes + Jam Pad mix polish.
Ambient: silent before the first tap, plays softly on home after unlock, follows family (Meadow / Cloverkin / Tidelings) and day/night,
ducks / goes silent in Jam Pad, Echo It Back, Song Jar, mini-games, Sound.hold, the mute setting, Sing it! mic and when hidden,
and comes back on home. Jam Pad: soft bus compressor ahead of the limiter, per-track gain staging bounded with 12 loops,
smooth track toggle ramps, short smooth Clear fade. 375x667, 390x844, 430x932. No network.
Usage: python3 tests/phone_audio_polish_test.py [375x667]"""
import asyncio, os, sys, threading, http.server, socketserver
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.dirname(HERE); sys.path.insert(0,HERE)
from playwright.async_api import async_playwright
from origin_pick import pick, through_invite, nocam
PORT=8871; URL=f'http://127.0.0.1:{PORT}/index.html'
SIZES=[(375,667),(390,844),(430,932)]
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
async def quit(pg):
  for _ in range(3):
    if await pg.locator('#g2done').count(): await T(pg,'#g2done',600)
    elif await pg.locator('#quit').count() and await pg.evaluate("!!document.querySelector('#gs')"): await T(pg,'#quit',600)
    await clean(pg)
    if not await pg.evaluate("!!document.querySelector('#gs')"): break
  await pg.evaluate("if(!document.getElementById('home'))__echo.home()"); await pg.wait_for_timeout(500); await clean(pg)

INFO="Ambient.info()"
async def info(pg): return await pg.evaluate(INFO)
async def settle(pg,js,ms=4000):
  return await wait(pg,js,ms)
async def fam(pg,kind,tod):
  await pg.evaluate(f"__echo.state.kind='{kind}';__echo.state.devTod='{tod}'"); await pg.wait_for_timeout(900); await clean(pg)

PEAK=r'''async(ms)=>{const c=Sound.ctx,an=c.createAnalyser();an.fftSize=2048;Sound.speaker.out.connect(an);const b=new Float32Array(an.fftSize);
  let pk=0,sq=0,n=0;const t0=performance.now();while(performance.now()-t0<ms){an.getFloatTimeDomainData(b);for(const v of b){pk=Math.max(pk,Math.abs(v));sq+=v*v;n++}await new Promise(r=>setTimeout(r,20))}
  Sound.speaker.out.disconnect(an);return {peak:pk,rms:Math.sqrt(sq/n)}}'''

BOARD=r'''(()=>{const inst=['cozy_kit','sub_bass','marimba','musicbox','cozy_kit','flute','natural','kalimba','bouncy_beat','steel_drum','space_pad','synth_lead'];
  const tracks=inst.map((id,i)=>({inst:id,muted:false,len:16,events:[0,4,8,12].map(t=>({tick:t,note:i%4}))}));
  localStorage.setItem('echo-jampad-v1',JSON.stringify({v:2,bpm:100,bars:1,metronome:false,countIn:false,overdub:false,harmony:false,selectedInst:'cozy_kit',tracks}));})()'''

async def run_size(b,w,h):
  tag=f'{w}x{h}'; print('\n==',tag)
  ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True)
  pg=await ctx.new_page(); errs=[]
  pg.on('pageerror',lambda e: errs.append('pageerror: '+str(e)))
  pg.on('console',lambda m: errs.append('console: '+m.text) if m.type=='error' else None)
  await pg.add_init_script(path=os.path.join(HERE,'mic_mock.js')); await nocam(pg)
  await pg.goto(URL); await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')"); await pg.reload(); await pg.wait_for_timeout(1000)
  check(await pg.evaluate("!!window.Ambient"),f'{tag}: ambient.js loaded')
  o=await info(pg)
  check(not o['built'] and o['why']=='locked',f'{tag}: no soundscape before a user gesture ({o["why"]}, built={o["built"]})')
  await adopt(pg,'fox')
  await pg.mouse.click(w//2,h//2); await pg.wait_for_timeout(300)
  await fam(pg,'fox','day')
  got=await settle(pg,"Ambient.info().level>0.04",5000); o=await info(pg)
  check(got and o['key']=='meadow_day',f'{tag}: Meadow daytime soundscape plays on home after unlock ({o["key"]}, level {o["level"]:.3f})')
  check(o['level']<=o['target']+.001 and o['target']<=.08,f'{tag}: soundscape stays subtle (level {o["level"]:.3f} <= {o["target"]})')
  for kind,tod,want in [('owl','night','meadow_night'),('cat','day','meadow_day'),('lamb','day','farm_day'),('lamb','night','farm_night'),
                        ('otter','day','ocean_day'),('otter','evening','ocean_night'),('fox','night','meadow_night'),('fox','day','meadow_day')]:
    await fam(pg,kind,tod)
    got=await settle(pg,f"Ambient.info().key==='{want}'&&Ambient.info().level>0.04",5000); o=await info(pg)
    check(got,f'{tag}: {kind} / {tod} -> {want} (got {o["key"]}, level {o["level"]:.3f})')
  await pg.wait_for_timeout(2500); o=await info(pg)
  check(o['beds'].get('meadow_day',0)>.9,f'{tag}: active bed faded fully in ({o["beds"]})')

  # Jam Pad
  await pg.evaluate("__echo.openJamPad()"); await pg.wait_for_timeout(1200)
  got=await settle(pg,"Ambient.info().level<0.002",3000); o=await info(pg)
  check(got and o['why']=='away',f'{tag}: soundscape ducks to silence in Jam Pad ({o["why"]}, {o["level"]:.4f})')

  # ---- Jam Pad mix
  await quit(pg)
  await pg.evaluate(BOARD)
  await pg.evaluate("__echo.openJamPad()"); await pg.wait_for_timeout(1500)
  await pg.evaluate("JamAudio.ensureBus()")
  m=await pg.evaluate(r'''()=>{const B=JamAudio.bus,S=Sound.speaker;return {bus:!!B.busComp,thr:B.busComp&&B.busComp.threshold.value,ratio:B.busComp&&B.busComp.ratio.value,
    att:B.busComp&&B.busComp.attack.value,rel:B.busComp&&B.busComp.release.value,post:!!S,stage:JamAudio.STAGE,gain:JamAudio.GAIN}}''')
  check(m['bus'] and -30<=m['thr']<=-12 and 1.5<=m['ratio']<=4 and m['att']>=.005,f'{tag}: Jam Pad bus has a soft bus compressor (thr {m["thr"]:.1f} dB, ratio {m["ratio"]:.1f}, attack {m["att"]*1000:.0f} ms)')
  st=m['stage'] or {}
  eff={k:m['gain'][k]*st.get(k,1) for k in m['gain']}
  check(st and all(.5<=v<=1.05 for v in st.values()) and eff['sub_bass']>=eff['marimba']>eff['glockenspiel'] and eff['cozy_kit']>eff['synth_lead'] and eff['space_pad']<eff['marimba'],f'{tag}: per-role gain staging bounded; bass/drums weighted, bright bells/leads eased, pads soft ({ {k:round(v,3) for k,v in eff.items()} })')
  tr=await pg.evaluate("JamPad.state().tracks.filter(Boolean).length")
  check(tr==12,f'{tag}: 12 loops loaded on the board ({tr})')
  await pg.evaluate("JamPad.togglePlay()"); await pg.wait_for_timeout(800)
  pk=await pg.evaluate(PEAK,3000)
  check(pk['peak']<.99 and pk['rms']>.005,f'{tag}: 12 stacked loops stay clip-free and audible (peak {pk["peak"]:.3f}, rms {pk["rms"]:.3f})')
  red=await pg.evaluate("JamAudio.bus.busComp.reduction")
  check(red<=0 and red>-20,f'{tag}: bus compressor reduction is gentle ({red:.2f} dB)')

  # toggle while stopped: immediate smooth ramp
  await pg.evaluate("JamPad.togglePlay()"); await pg.wait_for_timeout(300)
  await pg.evaluate(r'''()=>{window.__g=[];const t0=performance.now();window.__gi=setInterval(()=>__g.push([performance.now()-t0,JamAudio.trackGain(2)]),5)}''')
  await pg.locator('.jp-pad[data-slot="2"]').click(); await pg.wait_for_timeout(250)
  g=await pg.evaluate("clearInterval(__gi);__g")
  vals=[x[1] for x in g if x[1] is not None]
  mid=[v for v in vals if .05<v<.95]
  muted=await pg.evaluate("JamPad.state().tracks[2].muted")
  check(muted and vals and vals[-1]<.01 and len(mid)>=2,f'{tag}: muting a loop ramps its track gain smoothly (mid-ramp samples {len(mid)}, end {vals[-1] if vals else None})')
  await pg.locator('.jp-pad[data-slot="2"]').click(); await pg.wait_for_timeout(250)
  g2=await pg.evaluate("JamAudio.trackGain(2)")
  check(g2 is not None and g2>.99,f'{tag}: unmuting ramps the track back up ({g2})')

  # toggle while playing: next-bar quantized, still ramped
  await pg.evaluate("JamPad.togglePlay()"); await pg.wait_for_timeout(500)
  await pg.evaluate(r'''()=>{window.__g=[];window.__gi=setInterval(()=>__g.push(JamAudio.trackGain(3)),5)}''')
  await pg.locator('.jp-pad[data-slot="3"]').click(); await pg.wait_for_timeout(3500)
  vals=[v for v in await pg.evaluate("clearInterval(__gi);__g") if v is not None]
  mid=[v for v in vals if .05<v<.95]
  check(vals and vals[-1]<.01 and len(mid)>=2,f'{tag}: next-bar mute while playing uses a smooth ramp (mid-ramp samples {len(mid)})')

  # Clear one pad (erase mode) fades that track
  await T(pg,'#jp-erase',200)
  await pg.locator('.jp-pad[data-slot="5"]').click(); await pg.wait_for_timeout(60)
  f=await pg.evaluate("JamAudio.fades")
  check(f and f[-1]['slots']==[5] and 120<=f[-1]['ms']<=180,f'{tag}: Clear on one pad runs a short fade ({f[-1] if f else None})')
  await pg.wait_for_timeout(400)
  # Clear all: fade the mix
  await pg.evaluate(r'''()=>{window.__c=[];window.__ci=setInterval(()=>__c.push(JamAudio.bus.clearG.gain.value),5)}''')
  await T(pg,'#jp-clearall',200); await T(pg,'#jp-clearall',250)
  c=await pg.evaluate("clearInterval(__ci);__c")
  f=await pg.evaluate("JamAudio.fades")
  left=await pg.evaluate("JamPad.state().tracks.filter(Boolean).length")
  midc=[v for v in c if .05<v<.95]
  check(f and f[-1]['slots']=='all' and 120<=f[-1]['ms']<=180 and left==0,f'{tag}: Clear all fades the mix out over {f[-1]["ms"] if f else None} ms and clears the loops ({left} left)')
  check(len(midc)>=3 and min(c)<.05,f'{tag}: Clear all fade is smooth, not a hard cut (mid-fade samples {len(midc)}, min {min(c):.3f})')
  await pg.wait_for_timeout(400)
  back=await pg.evaluate("JamAudio.bus.clearG.gain.value")
  check(back>.99,f'{tag}: mix level restored after the Clear fade ({back:.3f})')
  await quit(pg)
  got=await settle(pg,"Ambient.info().level>0.04",5000); o=await info(pg)
  check(got,f'{tag}: soundscape returns on home after Jam Pad ({o["level"]:.3f})')

  # Echo It Back + Sing it!
  await pg.evaluate("__echo.eib()"); await wait(pg,"window.EchoBack&&EchoBack.cur",15000); await pg.wait_for_timeout(800)
  got=await settle(pg,"Ambient.info().level<0.002",3000); o=await info(pg)
  check(got,f'{tag}: soundscape silent in Echo It Back ({o["why"]}, {o["level"]:.4f})')
  if await pg.locator('#eibmic').count():
    await T(pg,'#eibmic',300)
    if await pg.locator('#eibmicyes').count(): await T(pg,'#eibmicyes',300)
    live=await wait(pg,"MicListen.live",5000)
    o=await info(pg)
    check(live and o['level']<.002,f'{tag}: soundscape silent while the Sing it! mic is open (live={live}, {o["level"]:.4f})')
    await T(pg,'#eibmic',400)
  else: check(False,f'{tag}: Sing it! button present')
  await quit(pg)
  got=await settle(pg,"Ambient.info().level>0.04",5000)
  check(got,f'{tag}: soundscape returns on home after Echo It Back')

  # Song Jar
  await pg.evaluate("__echo.openSongJar()"); await pg.wait_for_timeout(600)
  got=await settle(pg,"Ambient.info().level<0.002",3000); o=await info(pg)
  check(got and o['why']=='songjar',f'{tag}: soundscape ducks while the Song Jar is open ({o["why"]})')
  await pg.evaluate("document.querySelectorAll('.sjwrap').forEach(e=>e.remove())"); await pg.keyboard.press('Escape')
  await quit(pg)
  got=await settle(pg,"Ambient.info().level>0.04",5000)
  check(got,f'{tag}: soundscape returns on home after the Song Jar')

  # mini-game (runner / dash / glide)
  await pg.evaluate("__echo.runGame()"); await pg.wait_for_timeout(1200)
  inGame=await pg.evaluate("!!document.getElementById('gs')")
  got=await settle(pg,"Ambient.info().level<0.002",3000); o=await info(pg)
  check(inGame and got,f'{tag}: soundscape silent in a mini-game ({o["why"]})')
  await quit(pg)
  got=await settle(pg,"Ambient.info().level>0.04",5000)
  check(got,f'{tag}: soundscape returns on home after the mini-game')

  # Sound.hold
  await pg.evaluate("Sound.hold(true)"); got=await settle(pg,"Ambient.info().level<0.002",2000); o=await info(pg)
  check(got and o['why']=='hold',f'{tag}: soundscape silent while Sound.hold is on ({o["why"]})')
  await pg.evaluate("Sound.hold(false)"); got=await settle(pg,"Ambient.info().level>0.04",5000)
  check(got,f'{tag}: soundscape returns after Sound.hold is released')

  # mute setting (Chirp sounds off)
  await pg.evaluate("__echo.state.voice=false"); got=await settle(pg,"Ambient.info().level<0.0005",1500); o=await info(pg)
  check(got and o['why']=='muted',f'{tag}: soundscape silent at once when sound is muted ({o["why"]}, {o["level"]:.4f})')
  await pg.evaluate("__echo.state.voice=true"); got=await settle(pg,"Ambient.info().level>0.04",5000)
  check(got,f'{tag}: soundscape returns when sound is unmuted')

  # hidden page
  await pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))")
  await pg.wait_for_timeout(100); o=await info(pg)
  check(o['level']<.0005 and o['why']=='hidden',f'{tag}: soundscape silent immediately when the page is hidden ({o["level"]:.4f})')
  await pg.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
  got=await settle(pg,"Ambient.info().level>0.04",5000)
  check(got,f'{tag}: soundscape returns when the page is shown again')

  check(not errs,f'{tag}: zero uncaught page/console errors {errs[:5]}')
  await ctx.close()

async def main():
  srv=RS(('127.0.0.1',PORT),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
  only=[s for s in SIZES if len(sys.argv)<2 or f'{s[0]}x{s[1]}' in sys.argv[1:]]
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',headless=True,args=['--headless=new','--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    for w,h in only: await run_size(b,w,h)
    await b.close()
  srv.shutdown()
  print(f'\n{ok}/{ok+len(bad)} passed')
  if bad: print('FAILED:'); [print('  ',m) for m in bad]; sys.exit(1)
asyncio.run(main())
