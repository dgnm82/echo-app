#!/usr/bin/env python3
"""Dec 24 mic audio-output fix: turning on "Sing it!" in Echo It Back could leave audio output silent / quiet on phones.
Simulates the mobile behaviour with tests/mic_mock.js plus:
  - navigator.audioSession (Safari 16.4+): getUserMedia moves it to 'play-and-record' and it stays there after the mic stops
  - opening / closing the mic leaves the shared playback AudioContext 'suspended' (stand-in for iOS 'interrupted')
Checks that playback comes back (context running, notes scheduled and the audio clock advancing) after enabling the mic,
during rounds, after turning it off, after a denied / delayed permission prompt, and after leaving Echo It Back.
Usage: python3 tests/phone_mic_audio_test.py [375x667]"""
import asyncio, os, sys, threading
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import types
_src=open(os.path.join(HERE,'phone_wave52_test.py')).read().split('\nasync def run_size(')[0]   # helpers only, not the Wave 5.2 run
W=types.ModuleType('w52'); W.__file__=os.path.join(HERE,'phone_wave52_test.py'); exec(compile(_src,W.__file__,'exec'),W.__dict__)
from playwright.async_api import async_playwright
PORT=8852; W.PORT=PORT; W.URL=f'http://127.0.0.1:{PORT}/index.html'
check=W.check

SIM=r'''(()=>{
  const S=window.__sess={type:'auto',log:[]};
  Object.defineProperty(navigator,'audioSession',{configurable:true,value:{get type(){return S.type},set type(v){S.log.push(v);S.type=v}}});
  const md=navigator.mediaDevices,gum=md.getUserMedia.bind(md);
  const M=window.__micMock; M.delay=0; M.suspendOnOpen=true; M.suspendOnClose=true;
  md.getUserMedia=async c=>{ if(M.delay) await new Promise(r=>setTimeout(r,M.delay));
    let st; try{ st=await gum(c) }catch(e){ throw e }
    S.type='play-and-record';                       // iOS: capture moves the session to play-and-record
    const susp=()=>{try{ if(window.Sound&&Sound.ctx&&Sound.ctx.state==='running') Sound.ctx.suspend() }catch(e){}};
    if(M.suspendOnOpen) susp();
    st.getAudioTracks().forEach(t=>{const stop=t.stop.bind(t); t.stop=()=>{stop(); if(M.suspendOnClose) susp()}});   // session stays play-and-record (the bug)
    return st };
})()'''

STATE=r'''async()=>{const c=Sound.ctx,t0=c.currentTime;await new Promise(r=>setTimeout(r,250));
  return {state:c.state,adv:c.currentTime-t0,sess:navigator.audioSession.type,held:Sound.held,live:MicListen.live,
    spk:Sound.speaker?Sound.speaker.out.gain.value:null,music:Music.level}}'''
NOTE=r'''async()=>{const c=Sound.ctx,n0=ToneVoices.info().played,p0=performance.now();EchoBack.playNote(FAMILIES.of(__echo.state.kind).id,EchoBack.cur?EchoBack.cur.pads[0]:0);
  await new Promise(r=>setTimeout(r,300));return {state:c.state}}'''

async def audio_ok(pg,label,want_sess='playback'):
  await pg.wait_for_timeout(450)   # the fix restores the session again 350 ms after the mic is released
  o=await pg.evaluate(STATE)
  check(o['state']=='running' and o['adv']>0.1,f'{label}: playback AudioContext running and clock advancing ({o["state"]}, +{o["adv"]:.2f}s)')
  check(not o['held'],f'{label}: Sound.hold is not stuck on')
  check(o['spk'] in (None,1) and (o['music'] is None or o['music']>0.5),f'{label}: speaker output gain {o["spk"]}, music level {o["music"]}')
  if want_sess: check(o['sess']==want_sess,f'{label}: audio session back to {want_sess} (is {o["sess"]})')
  return o

async def mic_on(pg):
  await W.T(pg,'#eibmic',300)
  if await pg.locator('#eibmicyes').count(): await W.T(pg,'#eibmicyes',300)
  return await W.wait(pg,"EchoBack.cur&&EchoBack.cur.micOn&&MicListen.live",5000)

async def run(b,w,h):
  tag=f'{w}x{h}'; print('\n==',tag)
  ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True)
  pg=await ctx.new_page(); errs=[]
  pg.on('pageerror',lambda e: errs.append(str(e)))
  pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
  await pg.add_init_script(path=os.path.join(HERE,'mic_mock.js')); await pg.add_init_script(SIM); await W.nocam(pg)
  await pg.goto(W.URL); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1200)
  await W.adopt(pg)
  o=await pg.evaluate(STATE); check(o['state']=='running',f'{tag}: audio running before the mic ({o["state"]})')

  # 1. enable the mic on the child turn: opening it suspends the context (simulated interruption)
  check(await W.eib_open(pg),f'{tag}: Echo It Back opens to a child turn')
  check(await mic_on(pg),f'{tag}: Sing it! turns the mic on')
  o=await pg.evaluate(STATE)
  check(o['state']=='running' and o['adv']>0.1,f'{tag}: after enabling the mic, playback context is running again ({o["state"]}, +{o["adv"]:.2f}s)')
  # 2. a round while the mic is on: the Echo sings the next tune (scheduled notes) and the clock keeps moving
  await pg.evaluate(NOTE)
  if await W.next_child(pg):
    o=await pg.evaluate(STATE); check(o['state']=='running' and o['adv']>0.1,f'{tag}: next round with the mic on, playback still running ({o["state"]})')
  else: check(False,f'{tag}: next child turn with mic on')
  # sung answer still detected (analyser path unchanged)
  await pg.wait_for_timeout(450)
  asked=await pg.evaluate("EchoBack.cur.asked.slice()"); t0=await pg.evaluate("EchoBack.cur.round.tunes")
  await W.sing_notes(pg,await pg.evaluate("FAMILIES.of(__echo.state.kind).id"),asked)
  check(await W.wait(pg,"EchoBack.cur.round.tunes>%d"%t0,6000),f'{tag}: sung tune still heard and judged with the mic on')

  # 3. turn the mic off: closing it suspends the context (simulated) and iOS leaves play-and-record
  await W.wait(pg,"EchoBack.cur&&EchoBack.cur.phase==='child'",20000)
  await W.T(pg,'#eibmic',300)
  check(not await pg.evaluate("MicListen.live"),f'{tag}: tapping the pill again stops the mic')
  await audio_ok(pg,f'{tag}: mic turned off')
  await pg.evaluate(NOTE); o=await pg.evaluate(STATE); check(o['state']=='running',f'{tag}: a pad note after mic off plays on a running context')

  # 4. denied permission
  await pg.evaluate("__micMock.mode='deny'")
  await W.T(pg,'#eibmic',600)
  check(not await pg.evaluate("MicListen.live||EchoBack.cur.micOn"),f'{tag}: denied permission keeps the mic off')
  await audio_ok(pg,f'{tag}: permission denied',want_sess=None)
  await pg.evaluate("__micMock.mode='ok'")

  # 5. leaving Echo It Back while the mic is on
  await W.quit(pg); await pg.evaluate("(()=>{const e=__echo.state.eib||{};delete e.micNoDay})()"); await pg.wait_for_timeout(300)
  check(await W.eib_open(pg),f'{tag}: Echo It Back reopens')
  if not await pg.evaluate("!!document.getElementById('eibmic')"):
    check(False,f'{tag}: mic pill after reload (micNoDay)')
  else:
    check(await mic_on(pg),f'{tag}: mic on again')
    await W.quit(pg)
    check(not await pg.evaluate("MicListen.live"),f'{tag}: leaving Echo It Back stops the mic')
    await audio_ok(pg,f'{tag}: left Echo It Back with mic on')
    await pg.evaluate("__echo.openJamPad()"); await W.wait(pg,"document.querySelector('.jp-mpad')",8000); await pg.wait_for_timeout(400)
    if await pg.locator('.jp-mpad').count():
      await pg.locator('.jp-mpad').first.tap(); await pg.wait_for_timeout(250)
      l=await pg.evaluate("(JamAudio.live||[]).slice(-1)[0]")
      check(bool(l),f'{tag}: Jam Pad tap after leaving plays ({l})')
    await audio_ok(pg,f'{tag}: Jam Pad after mic')
    await W.quit(pg)

  # 6. permission prompt answered late, after leaving Echo It Back
  check(await W.eib_open(pg),f'{tag}: Echo It Back opens for the delayed-permission case')
  await pg.evaluate("__micMock.delay=2500")
  await W.T(pg,'#eibmic',200)
  if await pg.locator('#eibmicyes').count(): await W.T(pg,'#eibmicyes',100)
  await W.quit(pg)
  await pg.wait_for_timeout(3500)
  check(not await pg.evaluate("MicListen.live"),f'{tag}: late permission answer after leaving does not open the mic')
  tr=await pg.evaluate("__micMock.dest.stream.getAudioTracks().map(t=>t.readyState)")
  check(all(t=='ended' for t in tr),f'{tag}: late stream is released {tr}')
  await audio_ok(pg,f'{tag}: late permission after leaving')
  await pg.evaluate("__micMock.delay=0")

  # 7. Sound.hold is respected: wake() never resumes a context held on purpose
  await pg.evaluate("Sound.hold(true);Sound.ctx.suspend()"); await pg.wait_for_timeout(200)
  await pg.evaluate("MicListen.stop()")
  await W.eib_open(pg); await pg.evaluate("MicListen.start({})"); await pg.wait_for_timeout(500); await pg.evaluate("MicListen.stop()")
  await pg.wait_for_timeout(500)
  st=await pg.evaluate("Sound.ctx.state"); check(st!='running',f'{tag}: Sound.hold(true) keeps the context suspended through mic start/stop ({st})')
  await pg.evaluate("Sound.hold(false)"); await pg.wait_for_timeout(300)
  real=[e for e in errs if 'favicon' not in e and 'TensorFlow Lite' not in e]
  check(not real,f'{tag}: 0 console errors {real[:5]}')
  await ctx.close()

async def main():
  srv=W.RS(('127.0.0.1',PORT),W.H); threading.Thread(target=srv.serve_forever,daemon=True).start()
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--headless=new','--autoplay-policy=no-user-gesture-required','--no-sandbox'])
    sizes=[(375,667),(390,844),(430,932)]
    for w,h in sizes:
      if len(sys.argv)>1 and f'{w}x{h}' not in sys.argv[1:]: continue
      await run(b,w,h)
    await b.close()
  srv.shutdown()
  print(f'\n{W.ok} passed, {len(W.bad)} failed')
  if W.bad: print('FAILED:',*W.bad,sep='\n  '); sys.exit(1)
  print('MIC AUDIO TEST PASSED')
asyncio.run(main())
