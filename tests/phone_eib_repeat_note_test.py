# Echo It Back: repeated taps of the SAME pad must each play the full note (Dec 28 flute clipping bug).
# Root cause: Tone's PolySynth.triggerRelease(pitch) releases the oldest unreleased voice of that pitch, not the note that
# scheduled it. EchoBack keeps the last 3 note handles and stop()s the oldest on every new note; for a Tone voice that handle's
# stop() released by pitch, so once that old note had already ended, the release landed on the newest note of the same pitch and
# cut it to ~15 ms. This test taps one real pad in Echo It Back (slow, medium and rapid repeats) on Flute, Music Box, Marimba and
# Echo's own voice, and checks every note's own voice is held for its intended duration (only the 3-voice cap may end an OLDER
# note early, and only while that older note is still sounding).
# Usage: python3 tests/phone_eib_repeat_note_test.py [base-url]   (default http://localhost:8796/)
import asyncio,sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8796/'
fails=[];oks=0
def check(c,m):
  global oks
  print(('ok   ' if c else 'FAIL ')+m)
  if c:oks+=1
  else:fails.append(m)
DUR={'flute':.55,'musicbox':1.0,'marimba':.45}   # tone_voices.js DUR
HOOK='''(()=>{
  if(window.__ev){__ev.length=0;return}
  window.__ev=[];
  const seen=new Set();
  for(const k of ['flute','musicbox','marimba']){let o=ToneVoices.synths[k].voice.prototype;
    while(o&&!Object.prototype.hasOwnProperty.call(o,'triggerAttack'))o=Object.getPrototypeOf(o);
    if(!o||seen.has(o))continue;seen.add(o);
    const ta=o.triggerAttack,tr=o.triggerRelease;
    const tag=v=>{for(const q of ['flute','musicbox','marimba'])if(ToneVoices.synths[q]._voices.includes(v))return q;return '?'};
    o.triggerAttack=function(n,t){__ev.push({k:'A',v:tag(this),id:this.__id||(this.__id=Math.random().toString(36).slice(2,7)),t:Tone.Time(t!=null?t:Sound.ctx.currentTime).toSeconds()});return ta.apply(this,arguments)};
    o.triggerRelease=function(t){__ev.push({k:'R',v:tag(this),id:this.__id,t:Tone.Time(t!=null?t:Sound.ctx.currentTime).toSeconds()});return tr.apply(this,arguments)};
  }
  const st=AudioBufferSourceNode.prototype.start,sp=AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start=function(w){this.__id=Math.random().toString(36).slice(2,7);__ev.push({k:'A',v:'natural',id:this.__id,t:w!=null?w:Sound.ctx.currentTime,dur:this.buffer?this.buffer.duration/(this.playbackRate.value||1):null});return st.apply(this,arguments)};
  AudioBufferSourceNode.prototype.stop=function(w){if(this.__id)__ev.push({k:'R',v:'natural',id:this.__id,t:w!=null?w:Sound.ctx.currentTime});return sp.apply(this,arguments)};
})()'''
def only_taps(ns,taps):
  out=[]
  for tp in taps:
    c=[m for m in ns if -.01<=m['t']-tp<.15 and m not in out]
    if c:out.append(c[0])
  return out
def notes(ev,voice):
  out=[];open_={}
  for e in ev:
    if e['v']!=voice:continue
    if e['k']=='A':
      n={'t':e['t'],'r':None,'dur':e.get('dur')}
      open_.setdefault(e['id'],[]).append(n);out.append(n)
    else:
      L=open_.get(e['id'])
      if L:L.pop(0)['r']=e['t']
  return out
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);pg=await ctx.new_page()
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-nosetup','1')");await pg.reload();await pg.wait_for_timeout(800)
    await pg.mouse.click(5,5);await pg.wait_for_timeout(1500)
    check(await pg.evaluate('ToneVoices.state')=='ready','Tone voices ready')
    await pg.evaluate('Music.stop&&Music.stop()')
    await pg.evaluate("""(async()=>{await EchoBack.ready;const gs=document.createElement('div');gs.id='gs';document.body.appendChild(gs);
      EchoBack.start({gs,fam:'slyte',tier:4,state:{}})})()""")
    for _ in range(60):   # wait until the Echo has sung its tune and it is the child's turn
      if await pg.evaluate("EchoBack.cur&&EchoBack.cur.phase==='child'"):break
      await pg.wait_for_timeout(250)
    await pg.wait_for_timeout(400)
    await pg.evaluate(HOOK)
    async def pad_xy():   # the pad rows are laid out again between rounds, so find the pad on every tap
      for _ in range(40):
        loc=pg.locator('.eibpad[data-pad="2"]').first
        box=await loc.bounding_box() if await loc.count() else None
        if box:return box['x']+box['width']/2,box['y']+box['height']/2
        await pg.wait_for_timeout(250)
      raise RuntimeError('pad 2 not on screen')
    async def child_turn():
      for _ in range(80):
        if await pg.evaluate("EchoBack.cur&&EchoBack.cur.phase==='child'"):return
        await pg.wait_for_timeout(250)
    async def taps(n,gap):
      await pg.evaluate('__ev.length=0;window.__taps=[]')
      for _ in range(n):
        x,y=await pad_xy()
        await pg.evaluate('__taps.push(Sound.ctx.currentTime)')
        await pg.touchscreen.tap(x,y);await pg.wait_for_timeout(gap)
      await pg.wait_for_timeout(2800)
      return await pg.evaluate("({taps:__taps,ev:__ev.map(e=>({k:e.k,v:e.v,id:e.id,t:e.t,dur:e.dur==null?null:e.dur}))})")
    for voice in ['flute','musicbox','marimba']:
      await pg.evaluate("SongJar.setVoice('%s')"%voice)
      for gap,n,label in [(700,6,'slow'),(350,8,'medium'),(120,10,'rapid')]:
        await child_turn()
        res=await taps(n,gap)
        ns=only_taps(notes(res['ev'],voice),res['taps'])
        held=[None if m['r'] is None else round(m['r']-m['t'],3) for m in ns]
        # A note ended early is fine only when the 3-voice cap stopped it: that happens as a LATER note starts.
        # The bug released the new note itself, i.e. at its own start (~15 ms).
        starts=[m['t'] for m in ns]
        bad_cap=[]
        for i,(m,h) in enumerate(zip(ns,held)):
          if h is None or h>=DUR[voice]-.03:continue
          if not any(abs(s-m['r'])<.04 for s in starts[i+1:]):bad_cap.append(h)
        bad_short=[h for h in held if h is None or h<=.1]
        check(len(ns)==n,f'{voice} {label} repeats ({gap} ms): {n} pad taps started {len(ns)} notes')
        check(not bad_short,f'{voice} {label} repeats ({gap} ms): no note cut short or left unreleased {held}')
        check(not bad_cap,f'{voice} {label} repeats ({gap} ms): every note held its full {DUR[voice]} s unless the 3-voice cap ended an older note {held} {bad_cap}')
        check(bool(held) and held[-1] is not None and held[-1]>=DUR[voice]-.03,f'{voice} {label} repeats ({gap} ms): the last tap rings its full {DUR[voice]} s {held[-1:]}')
    await pg.evaluate("SongJar.setVoice('natural')")
    for gap,n,label in [(350,8,'medium'),(120,10,'rapid')]:
      await child_turn()
      res=await taps(n,gap)
      ns=only_taps(notes(res['ev'],'natural'),res['taps'])
      held=[None if m['r'] is None else round(m['r']-m['t'],3) for m in ns]
      tiny=[h for h in held if h is not None and h<=.1]
      check(len(ns)==n,f'natural {label} repeats ({gap} ms): {n} pad taps started {len(ns)} notes')
      check(not tiny,f'natural {label} repeats ({gap} ms): no recorded note cut to a tiny fraction {held}')
    await pg.evaluate("SongJar.setVoice('flute')")
    await child_turn()
    await pg.evaluate('__ev.length=0')
    x,y=await pad_xy()
    await pg.touchscreen.tap(x,y);await pg.wait_for_timeout(80)
    await pg.evaluate('EchoBack.stop()')
    await pg.wait_for_timeout(300)
    ev=await pg.evaluate("__ev.map(e=>({k:e.k,v:e.v,id:e.id,t:e.t,dur:null}))")
    ns=notes(ev,'flute')
    check(len(ns)==1 and ns[0]['r'] is not None and ns[0]['r']-ns[0]['t']<.3,'leaving Echo It Back still stops a sounding flute note '+str([(round(m['t'],3),None if m['r'] is None else round(m['r'],3)) for m in ns]))
    check(not errs,f'no page errors {errs[:2]}')
    await b.close()
  print(f'{oks}/{oks+len(fails)} passed')
  print('PASS' if not fails else f'FAIL ({len(fails)})');sys.exit(1 if fails else 0)
asyncio.run(main())
