# Phone audio phase 1 (Dec 13): 1 audio comes back after an interruption (statechange / visibility / focus + tap fallback);
# 2 tunes on the audio clock (Music.seq) + taps mapped to audio time (Music.audioAt, Music.latency hook);
# 3 dev-only sound timing bench; 4 decoded music loops freed (LRU).
# Usage: python3 tests/phone_audio_phase1_test.py [base-url]
import asyncio,sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8765/'
fails=[]
def check(c,m):
  print(('ok   ' if c else 'FAIL ')+m)
  if not c:fails.append(m)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=user-gesture-required']);errs=[]
    pg=await b.new_page(**p.devices['iPhone 13']);pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.evaluate("localStorage.clear();localStorage.setItem('echo-nosetup','1')");await pg.reload();await pg.wait_for_timeout(500)
    await pg.mouse.click(5,5);await pg.wait_for_timeout(400)
    check(await pg.evaluate("Sound.unlocked&&Sound.ctx.state==='running'"),'1: unlocked + running after the first tap')
    # an interruption: the context is suspended from outside (iOS 'interrupted' / background) -> statechange brings it back
    await pg.evaluate("Sound.ctx.suspend()");await pg.wait_for_timeout(600)
    check(await pg.evaluate("Sound.ctx.state")=='running','1: resumes by itself after an outside suspend (statechange)')
    # the app holding the context on purpose: no auto-resume, not even on focus / a tap
    await pg.evaluate("Sound.hold(true);Sound.ctx.suspend()");await pg.wait_for_timeout(300)
    await pg.evaluate("window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'))");await pg.mouse.click(5,5);await pg.wait_for_timeout(300)
    check(await pg.evaluate("Sound.ctx.state")=='suspended','1: stays suspended while held on purpose')
    await pg.evaluate("Sound.hold(false)");await pg.wait_for_timeout(400)
    check(await pg.evaluate("Sound.ctx.state")=='running','1: resumes when the hold ends')
    # focus / visibility / tap paths each call resume (counted), resume rejected or not
    n0=await pg.evaluate("Sound.revives");await pg.evaluate("Sound.hold(true);Sound.ctx.suspend()");await pg.wait_for_timeout(200)
    await pg.evaluate("Sound.hold(false)");await pg.wait_for_timeout(300)
    await pg.evaluate("Sound.hold(true);Sound.ctx.suspend().then(()=>{Sound.hold(false)})");await pg.wait_for_timeout(100)
    await pg.evaluate("Sound.ctx.suspend()");await pg.wait_for_timeout(50);await pg.evaluate("window.dispatchEvent(new Event('focus'))");await pg.mouse.click(5,5);await pg.wait_for_timeout(400)
    check(await pg.evaluate(f"Sound.revives>{n0}+1&&Sound.ctx.state==='running'"),'1: focus / tap paths resume too')
    # 2: a family tune is scheduled on the audio clock: every note starts at its intended time even with a busy main thread
    r=await pg.evaluate("""(async()=>{const J=await (await fetch('music/tunes.json')).json(),f=Object.keys(J.families).find(k=>J.families[k].catch),T=J.families[f].catch,spb=60/(T.bpm||100);
      MusicFX.sing(f);await new Promise(r=>setTimeout(r,T.beats.reduce((a,b)=>a+b,0)*spb*1000+800));   // samples decoded
      const st=[],o=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(w){if(!this.loop)st.push(Math.max(w||0,this.context.currentTime));return o.apply(this,arguments)};
      const busy=setInterval(()=>{const e=performance.now()+35;while(performance.now()<e);},45);const d=MusicFX.sing(f);await new Promise(r=>setTimeout(r,d*1000+600));clearInterval(busy);AudioBufferSourceNode.prototype.start=o;
      let t=0;const want=T.beats.map(b=>{const x=t;t+=b*spb;return x});return {n:want.length,got:st.length,err:Math.max(...want.map((w,i)=>Math.abs((st[i]-st[0])-w)*1000))}})()""")
    check(r['got']>=r['n'] and r['err']<2,f"2: tune notes on the audio clock under a busy main thread (max error {r['err']:.2f} ms, {r['got']}/{r['n']} notes)")
    check(await pg.evaluate("Music.latency===0&&typeof Music.audioAt(performance.now())==='number'"),'2: tap -> audio-clock mapping with a latency offset hook (default 0)')
    # 4: decoded loops are freed (LRU of 3 + the playing one); the playing loop is never dropped and keeps running
    r=await pg.evaluate("""(async()=>{Music.title();for(let i=0;i<40&&Music.playing!=='title_welcome_loop';i++)await new Promise(r=>setTimeout(r,100));
      const c0=Music.clock().t,L=['day','day_t1','day_t2','day_t3','twilight','twilight_t1'].map(x=>'bg_slyte_'+x+'_loop');
      for(const n of L)await Music.prime([n]);const loops=Object.keys(Music.buffers).filter(n=>/_loop$/.test(n));
      const back=await Music.prime([L[0]]);return {playing:Music.playing,loops,cur:loops.includes('title_welcome_loop'),moved:Music.clock().t!==c0,reload:!!(back[0]&&back[0].duration)}})()""")
    check(r['playing']=='title_welcome_loop' and r['cur'] and r['moved'],'4: the playing loop stays decoded and keeps playing')
    check(len(r['loops'])<=4,f"4: at most 3 other loops stay decoded ({len(r['loops'])}: {r['loops']})")
    check(r['reload'],'4: a dropped loop is fetched + decoded again on demand')
    # 3: dev-only sound timing bench (Playtest tools > Sound timing): median + p95, honest notes, kid text rules
    src=await pg.evaluate("fetch('game.js').then(r=>r.text())")
    check('id="b15">Sound timing' in src and "querySelector('#b15').onclick=()=>{cl();soundBench()}" in src,'3: Playtest tools has a Sound timing button')
    await pg.evaluate("window.__B=__echo.soundBench()");await pg.wait_for_timeout(200)
    for _ in range(12):await pg.evaluate("document.querySelector('#lt').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))");await pg.wait_for_timeout(120)   # the panel can sit outside the test viewport
    txt=await pg.locator('#lr').inner_text();notes=await pg.evaluate("Sound.BENCH_NOTES")
    check('12 taps' in txt and 'median' in txt and 'p95' in txt,'3: reports median + p95 ('+txt[:120]+')')
    check('outside mic' in notes and 'cannot measure' in notes,'3: notes say what a browser cannot measure (outside mic / loopback)')
    low=(txt+' '+notes+' '+await pg.locator('.full').last.inner_text()).lower()
    check(not any(w in low for w in ['bond','secret song','parent','grown-up']),'3: bench text follows the kid text rules')
    st=await pg.evaluate("__B.stats()");print('     bench (headless, no real speaker):',{k:st[k] for k in ['n','est','input','queue','base','out']})
    await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")
    # follow-up (Dec 13): the other musical sequences schedule on the audio clock too: each note's start vs its intended time, busy main thread
    r=await pg.evaluate("""(async()=>{const J=await (await fetch('music/tunes.json')).json(),f=Object.keys(J.families)[0],F=J.families[f],P=F.pairs;
      const two=Object.values(P).find(v=>Array.isArray(v)&&v.length===2)||['d5','a5'],TPB=(window.EchoBack&&EchoBack.data&&EchoBack.data.tpb)||12;
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      MusicFX.digStart();
      await wait(300);
      const cases={
        arpeggio:{go:()=>{MusicFX.digStart();MusicFX.digClear(f,4)},want:k=>{const w=[];for(let i=0;i<4;i++)w.push(i*95);return w}},
        pairsSound:{go:()=>MusicFX.pairsSound(f,two.concat(two)),want:()=>[0,170,340,510]},
        stackPlay:{go:()=>MusicFX.stackPlay(f,6),want:()=>[0,1,2,3,4,5].map(k=>k*150)}};
      for(const k in cases){try{cases[k].go()}catch(e){}}await wait(3000);
      const out={};for(const k in cases){const st=[],o=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(w){if(!this.loop)st.push(Math.max(w||0,this.context.currentTime));return o.apply(this,arguments)};
        const busy=setInterval(()=>{const e=performance.now()+35;while(performance.now()<e);},45);cases[k].go();await wait(3000);clearInterval(busy);AudioBufferSourceNode.prototype.start=o;
        const want=cases[k].want();const err=want.map((w,i)=>st[i]==null?1e9:Math.abs((st[i]-st[0])-w/1000)*1000);
        out[k]={n:st.length,want:want.length,err:Math.max(...err)}}
      return out})()""")
    for k,v in r.items():
      check(v['n']>=v['want'] and v['err']<2,f"fu1: {k} notes on the audio clock under a busy main thread ({v['n']}/{v['want']} notes, max error {v['err']:.2f} ms)")
    check(not errs,'no page errors '+str(errs[:2]))
    await b.close()
  print('PASS' if not fails else 'FAIL '+str(len(fails)));sys.exit(1 if fails else 0)
asyncio.run(main())
