// Light sound layer (Cole's samples, sfx/*.mp3, all same-origin; no network beyond the app itself).
// Echo lines -> species chirps chosen by expression; care actions and key UI moments -> sfx. Respects the
// "Chirp sounds" toggle (S.voice). Web Audio, unlocked on the first tap (iOS). Not the full step-7 sound system.
(function(){
const W=window,BASE='sfx/';
const CORE=['ui_tap','ui_back','ui_panel_open','bond_meter_tick','care_feed_eat','care_pet_sparkle','care_nap_tuck'];
const V2MOODS=['happy','curious','sleepy','shy','silly','excited','sad_gentle'];
const FS=k=>{const F=W.FAMILIES;if(!F)return k==='owl'||k==='whimber'?'whimber':'slyte';const v=(F.of(k).sound||{}).voice;return v?v.split('_<')[0]:F.idOf(k)};   // kind or id -> voice prefix (manifest sound.voice '<prefix>_<mood>_<1-3>')
const SPECIES=k=>{const s=FS(k);const v=[];V2MOODS.forEach(m=>[1,2,3].forEach(i=>v.push(s+'_'+m+'_'+i)));const F=W.FAMILIES,lc=F?Object.values((F.of(k).sound||{}).lookChirps||{}).map(c=>c.sample):[];return [...v,s+'_pet_motif',s+'_arrival',s+'_release',...lc]};   // + per-look samples (manifest sound.lookChirps)
// sound v2: Whimber's own takes of a few shared sounds (Slyte uses the plain name)
const OWLVAR=new Set(['memory_card_flip','memory_card_flip_2nd','memory_flip_back','memory_card_flip_whimber','memory_pair_found_whimber','ui_tap_whimber','run_treasure_1_whimber','whimber_night_vision_glint','ui_panel_close','memory_pair_found','ui_tap','run_treasure_1']);
const LATER=['blocks_move','blocks_rotate','blocks_land','blocks_row_glow','blocks_floor_done','memory_card_flip','bondup_sting_slyte','bondup_sting_whimber','run_treasure_1','run_treasure_5','run_tumble_boop','run_gold','run_finale','run_hop_1','run_hop_2','run_hop_3','run_flap_1','run_flap_2','run_flap_3','whimber_radar_hearing_chime','memory_pair_found','memory_all_cleared','slyte_radar_ears_twinkle',];
// expression -> chirp mood (happy / curious / sleepy); sad and wistful use the soft sleepy chirp
const MOOD={happy:'happy',delighted:'happy',proud:'happy',love:'happy',eating:'happy',excited:'excited',giggling:'silly',
  curious:'curious',thinking:'curious',surprised:'curious',concentrating:'curious',neutral:'curious',shy:'shy',
  sleepy:'sleepy',sad:'sad_gentle',wistful:'sad_gentle'};   // sound v2 voice moods (Slyte v2.1 calm, Whimber v2)
const lastVar={};
let ctx=null,buf={},loading={},unlocked=false,last={},voiceNode=null;
function on(){try{const S=W.__echo&&W.__echo.state;if(S&&S.voice===false)return false;const v=document.getElementById('voice');if(v&&!S)return v.checked}catch(e){}return true}
// ---- Wave 5.2: one phone-speaker finish at the very end of every sound path (the user's ears hear tiny phone speakers first).
// in (sfx, music loops, Band Jam fallback) -> glue compressor -> post; post (buses that already have their own compressor / limiter:
// Jam Pad, ToneVoices) -> 100 Hz high-pass (tiny speakers rattle below it) -> -1.5 dB boxy dip at 320 Hz -> +2 dB presence at 2.8 kHz
// -> soft clip (linear below -3 dBFS, smooth knee above: never a hard digital clip, no look-ahead so taps stay instant) -> speakers.
// Nothing from the mic is ever connected here (mic analysis is a dead-end AnalyserNode).
let spk=null;
function softClipCurve(){const n=2049,c=new Float32Array(n),t=.7;for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);c[i]=a<=t?x:Math.sign(x)*(t+(1-t)*Math.tanh((a-t)/(1-t)))}return c}
function speaker(c){if(spk&&spk.ctx===c)return spk;spk=null;
  try{const glue=c.createDynamicsCompressor();glue.threshold.value=-10;glue.knee.value=10;glue.ratio.value=3;glue.attack.value=.003;glue.release.value=.22;
    const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=100;hp.Q.value=.707;
    const box=c.createBiquadFilter();box.type='peaking';box.frequency.value=320;box.Q.value=1;box.gain.value=-1.5;
    const pres=c.createBiquadFilter();pres.type='peaking';pres.frequency.value=2800;pres.Q.value=.8;pres.gain.value=2;
    const clip=c.createWaveShaper();clip.curve=softClipCurve();clip.oversample='none';
    const out=c.createGain();out.gain.value=1;
    glue.connect(hp);hp.connect(box);box.connect(pres);pres.connect(clip);clip.connect(out);out.connect(c.destination);
    spk={ctx:c,input:glue,post:hp,glue,hp,box,pres,clip,out}}catch(e){spk=null}
  return spk}
function spkIn(){const s=ctx&&speaker(ctx);return s?s.input:ctx.destination}
function spkPost(){const s=ctx&&speaker(ctx);return s?s.post:ctx.destination}
function ac(){if(!ctx){const C=W.AudioContext||W.webkitAudioContext;if(!C)return null;try{ctx=new C({latencyHint:'interactive'})}catch(e){ctx=new C()}
  try{ctx.addEventListener('statechange',()=>{if(ctx.state!=='running')setTimeout(revive,0)})}catch(e){}speaker(ctx);toneInit(ctx)}return ctx}
// ---- Tone engine (phone_infra plan section 4, steps 1-2), behind S.toneEngine (default off). Test hook: ?tone=1 in the URL.
// Decided once, when the AudioContext is made (first tap). Off: Tone.js is never loaded (loading it makes an AudioContext of its own)
// and every path below is the old one. On: vendor/tone-15.1.22.min.js (MIT) is loaded, Tone.setContext(ctx) shares this one
// context (Tone's own throwaway context is closed), and three buses are made: master -> destination, music (loops; ducking
// lives on its gain) and sfx (chirps, one-shots, tune notes; never ducked, as before) both into master.
const TONE_SRC='vendor/tone-15.1.22.min.js';   // version in the file name = its cache-bust (the file never changes in place)
const TE={on:false,ready:null,T:null,bus:null};
function toneWanted(){try{const S=W.__echo&&W.__echo.state;if(S&&S.toneEngine===true)return true}catch(e){}try{return /[?&]tone=1(&|$)/.test(W.location.search)}catch(e){return false}}
function toneInit(c){if(!toneWanted()||typeof document==='undefined')return;TE.on=true;
  TE.ready=new Promise(res=>{W.TONE_SILENCE_LOGGING=true;const el=document.createElement('script');el.src=TONE_SRC;
    el.onload=()=>{try{const T=W.Tone;T.setContext(c,true);const master=new T.Gain(1).connect(spkIn()),music=new T.Gain(1).connect(master),sfx=new T.Gain(1).connect(master);
      TE.T=T;TE.bus={master,music,sfx};res(TE)}catch(e){console.warn('tone engine off:',e);TE.on=false;res(null)}};
    el.onerror=()=>{console.warn('tone engine off: '+TONE_SRC+' did not load');TE.on=false;res(null)};document.head.appendChild(el)})}
function sfxOut(){return TE.on&&TE.bus?TE.bus.sfx.input:spkIn()}   // where one-shots go (flag off: the speaker finish, then the speakers)
// Audio comes back after an interruption (iOS 'interrupted' by a call / Siri / lock screen; 'suspended' after a background tab on
// iOS + Android). Tried on statechange, visibilitychange (shown) and focus; some browsers only allow resume() inside a user gesture,
// so every tap tries again too (gesture fallback). The app never suspends the context on purpose; if it ever does, set Sound.hold(true).
let held=false,revs=0;
function revive(gesture){const c=ctx;if(!c||!unlocked||held||c.state==='running'||c.state==='closed')return;if(!gesture&&document.hidden)return;
  revs++;try{if(gesture){const s=c.createBufferSource();s.buffer=c.createBuffer(1,1,22050);s.connect(c.destination);s.start(0)}}catch(e){}
  try{const p=c.resume();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(!document.hidden)revive()});
W.addEventListener('focus',()=>revive());W.addEventListener('pageshow',()=>revive());
['pointerdown','touchend','keydown'].forEach(ev=>W.addEventListener(ev,()=>revive(true),{capture:true,passive:true}));
function load(n){if(buf[n]||loading[n]||!ac())return loading[n];
  loading[n]=fetch(BASE+n+'.mp3').then(r=>{if(!r.ok)throw new Error('sfx '+n+' '+r.status);return r.arrayBuffer()})
    .then(a=>new Promise((res,rej)=>ctx.decodeAudioData(a,res,rej))).then(b=>{buf[n]=b;return b}).catch(e=>{console.warn(e.message||e);loading[n]=null});return loading[n]}
function preload(kind){[...CORE,...SPECIES(kind)].forEach(load);setTimeout(()=>{LATER.forEach(load);const F=W.FAMILIES;if(F)F.order.forEach(f=>F[f].music&&load(F[f].music.bondup_sting))},1500)}
function unlock(){if(unlocked)return;const c=ac();if(!c)return;unlocked=true;
  try{const s=c.createBufferSource();s.buffer=c.createBuffer(1,1,22050);s.connect(c.destination);s.start(0)}catch(e){}
  if(c.state!=='running'&&c.state!=='closed')c.resume();const S=W.__echo&&W.__echo.state;preload(S&&S.kind)}
['pointerdown','touchend','keydown'].forEach(ev=>W.addEventListener(ev,unlock,{capture:true,passive:true}));
function play(n,o){o=o||{};try{const S=W.__echo&&W.__echo.state;const sv=S&&W.FAMILIES&&FAMILIES.of(S.kind).sound.sfxVariant;if(sv&&OWLVAR.has(n))n=n+'_'+sv}catch(e){}if(!on()||!unlocked||!ctx)return false;const now=performance.now();if(last[n]&&now-last[n]<(o.gap||60))return false;last[n]=now;
  const b=buf[n];if(!b){load(n);return false}
  const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.playbackRate.value=o.rate||1;g.gain.value=o.vol==null?.8:o.vol;s.connect(g);let out=g;if(o.pan&&ctx.createStereoPanner){const pn=ctx.createStereoPanner();pn.pan.value=Math.max(-1,Math.min(1,o.pan));g.connect(pn);out=pn}out.connect(sfxOut());s.start(0);
  if(o.voice){try{voiceNode&&voiceNode.stop()}catch(e){}voiceNode=s}return true}
function chirp(text,kind,expr){
  const sp=FS(kind);let m=MOOD[expr]||null;const t=String(text||'');
  if(!m)m=/\?/.test(t)?'curious':/(sleep|nap|yawn|rest|…$|zz)/i.test(t)?'sleepy':/!/.test(t)?'happy':'curious';
  const pet=W.Dialogue&&Dialogue.persona&&Dialogue.persona.petPhrase&&t.startsWith(Dialogue.persona.petPhrase);
  let i=1+Math.floor(Math.random()*3);if(i===lastVar[m])i=i%3+1;lastVar[m]=i;
  let lk=null;try{const F=W.FAMILIES,S=W.__echo&&W.__echo.state,c=F&&S&&S.g&&((F.of(kind).sound||{}).lookChirps||{})[S.g.look];if(c&&!pet&&c.moods.includes(m)&&Math.random()<c.chance&&buf[c.sample])lk=c.sample}catch(e){}   // e.g. the lion's silly little roar (lion look only)
  const nm=lk||(pet?sp+'_pet_motif':sp+'_'+m+'_'+i),ok=play(nm,{voice:true,vol:.7,gap:120});if(ok&&W.Music)Music.talk(buf[nm]?buf[nm].duration:.6);return ok}
// Dec 13: dev-only sound timing bench (Playtest tools > Sound timing). One tap = one short click started at once (start(0), like a
// live pad tap). Per tap: event -> handler delay, the audio queue to the start (getOutputTimestamp), baseLatency + outputLatency.
const pct=(a,q)=>{if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.floor(q*(b.length-1)+.5))]};
function bench(){const rows=[];return {rows,
  tap(evT){const c=ac();if(!c)return null;if(c.state!=='running'){revive(true);return null}const h=performance.now(),t=c.currentTime;
    const o=c.createOscillator(),g=c.createGain();o.frequency.value=880;g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);o.connect(g);g.connect(c.destination);o.start(0);o.stop(t+.08);
    let ts=null;try{ts=c.getOutputTimestamp&&c.getOutputTimestamp()}catch(e){}
    const input=evT!=null&&evT>0?Math.max(0,h-evT):0,heard=ts&&ts.performanceTime>0?ts.contextTime+(h-ts.performanceTime)/1000:null;
    const queue=heard!=null?Math.max(0,(t-heard)*1000):null,base=(c.baseLatency||0)*1000,out=(c.outputLatency||0)*1000,q=128/c.sampleRate*1000;
    const r={input,queue,base,out,est:input+q+Math.max(queue||0,base+out)};rows.push(r);return r},
  stats(){const k=['est','input','queue','base','out'],o={n:rows.length};k.forEach(x=>{const a=rows.map(r=>r[x]).filter(v=>v!=null);o[x]={p50:pct(a,.5),p95:pct(a,.95)}});return o}}}
const BENCH_NOTES='What this measures: the time from the tap event to the click starting in the browser (event delay + one audio block + the audio queue) plus the output delay the browser reports (baseLatency + outputLatency). '+
  'What it cannot measure: the touch screen delay before the browser gets the tap, and the real speaker / Bluetooth / audio hardware delay when the browser reports it wrong (many report 0 or a guess). '+
  'For a true tap-to-sound number, record the tap and the click with an outside mic (or a loopback cable into another device) and measure the gap between the two peaks.';
// Cohesion P4: a warm sustained held note (Harmonies Play harmony): soft triangle + sine through a low-pass, gentle attack; stop() fades
// it out with a smooth release. Silent while Music is off (S.music === false) or while Sound.hold keeps the context suspended.
// One held note at a time.
let DRONE=null;
function droneStop(d,rel){d=d||DRONE;if(!d||d.stopped)return;d.stopped=true;if(DRONE===d)DRONE=null;const t=d.c.currentTime;rel=rel==null?.35:rel;
  try{d.g.gain.cancelScheduledValues(t);d.g.gain.setTargetAtTime(0,t,Math.max(.01,rel/3));d.os.forEach(o=>o.stop(t+rel+.05))}catch(e){}}
function drone(midi,o){o=o||{};droneStop(DRONE,.12);const c=ac();if(!c)return null;let muted=false,quiet=1;try{const S=W.__echo&&W.__echo.state;muted=!!(S&&S.music===false);quiet=S&&S.musicQuiet?.5:1}catch(e){}
  if(held||muted)return {silent:true,get on(){return false},stop(){}};
  if(c.state!=='running')revive();
  const t=c.currentTime,f=440*Math.pow(2,(midi-69)/12),g=c.createGain(),lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=Math.min(2400,f*5);lp.Q.value=.5;
  const tri=c.createOscillator();tri.type='triangle';tri.frequency.value=f;const sin=c.createOscillator();sin.type='sine';sin.frequency.value=f;const sg=c.createGain();sg.gain.value=.6;
  const sub=c.createOscillator();sub.type='sine';sub.frequency.value=f/2;const bg=c.createGain();bg.gain.value=.25;   // a soft octave below for warmth
  tri.connect(lp);sin.connect(sg);sg.connect(lp);sub.connect(bg);bg.connect(lp);lp.connect(g);g.connect(spkIn());
  const vol=(o.vol==null?.16:o.vol)*quiet;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+(o.attack||.35));
  const os=[tri,sin,sub];os.forEach(x=>x.start(t));const d={c,g,os,stopped:false};DRONE=d;
  return {silent:false,get on(){return !d.stopped},stop(rel){droneStop(d,rel)}}}
W.Sound={get ctx(){return ctx},get out(){return ctx?spkIn():null},get outPost(){return ctx?spkPost():null},get speaker(){return ctx?speaker(ctx):null},bench,BENCH_NOTES,hold(v){held=!!v;if(!held)revive()},get held(){return held},get revives(){return revs},play,dur:n=>buf[n]?buf[n].duration:null,chirp,preload,unlock,get unlocked(){return unlocked},drone,droneStop:()=>droneStop(),get droneOn(){return !!DRONE&&!DRONE.stopped},get loaded(){return Object.keys(buf)},MOOD};
// ---- Music v2 (sound_design/v2): gapless loops (OGG Vorbis, sample-exact; 8-bit WAV fallback if OGG can't be decoded), never MP3.
// Home: bg_<echo>_day / _twilight (evening + night), 4 s crossfade on change; games: their own theme. Ducks -6 dB under Echo voices.
const Music=(function(){const LEAD=.05,LOOK=.15,TICK=25;let cur=null,want=null,mbuf={},mload={},master=null,duckT=null,ducked=false,out=false;
  const enabled=()=>{try{const S=W.__echo&&W.__echo.state;return on()&&!(S&&S.music===false)}catch(e){return on()}};
  const vf=()=>{try{const S=W.__echo&&W.__echo.state;return S&&S.musicQuiet?.5:1}catch(e){return 1}};   // Batch D A11: Grown-ups corner "Quieter music" (loops + tune notes at half level)
  function get(n){if(mbuf[n]){if(LOOP(n))keep(n);return Promise.resolve(mbuf[n])}if(mload[n])return mload[n];
    const dec=ext=>fetch('music/'+n+'.'+ext).then(r=>{if(!r.ok)throw new Error('music '+n+' '+r.status);return r.arrayBuffer()}).then(a=>new Promise((res,rej)=>ctx.decodeAudioData(a,res,rej)));
    return mload[n]=dec('ogg').catch(()=>dec('wav')).then(b=>{mbuf[n]=b;if(LOOP(n))keep(n);return b}).catch(e=>{console.warn(e.message||e);mload[n]=null})}
  // Dec 13: decoded loops are big (~1-7 MB each, 40 of them); keep the playing + wanted loop and the KEEP most recently used ones,
  // drop the rest (fetched + decoded again on demand). A playing source holds its own buffer, so the current song never gaps.
  const KEEP=3,LOOP=n=>/_loop$/.test(n);let lru=[];
  function keep(n){lru=lru.filter(x=>x!==n);lru.push(n);const pin=new Set([cur&&cur.n,want]);let extra=lru.filter(x=>!pin.has(x));
    while(extra.length>KEEP){const x=extra.shift();lru=lru.filter(y=>y!==x);delete mbuf[x];delete mload[x]}}
  function bus(){if(!master){if(TE.on&&TE.bus)master=TE.bus.music.input;else{master=ctx.createGain();master.gain.value=1;master.connect(spkIn())}}return master}   // Tone on: the music bus gain (native GainNode inside Tone.Gain), so ducking ramps it exactly as before
  function set(n){want=n;if(!unlocked||!ctx||!enabled()){stopAll();return}if(cur&&cur.n===n)return;
    (TE.on?TE.ready.then(()=>get(n)):get(n)).then(b=>{if(!b||want!==n||(cur&&cur.n===n))return;if(TE.on&&TE.T)return toneLoop(n,b);const t=ctx.currentTime,s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.loop=true;s.loopStart=0;s.loopEnd=b.duration;
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.32*vf(),t+(cur?4:1.2));s.connect(g);g.connect(bus());s.start(t);
      if(cur){const o=cur;o.g.gain.cancelScheduledValues(t);o.g.gain.setValueAtTime(o.g.gain.value,t);o.g.gain.linearRampToValueAtTime(0,t+4);setTimeout(()=>{try{o.s.stop()}catch(e){}},4200)}
      cur={n,s,g,t0:t}})}   // t0: the loop's sample 0 on the audio clock (Batch D beat clock)
  // Tone on: the same loop as a Tone.Player (our decoded buffer, no second decode) into a per-loop fade gain -> music bus. The
  // Transport starts with the first loop and takes the loop's bpm (music/tempo.json); tp0 = the Transport time of the loop's sample 0.
  function toneLoop(n,b){const T=TE.T,t=ctx.currentTime,p=new T.Player(new T.ToneAudioBuffer(b)),g=ctx.createGain();p.loop=true;p.loopStart=0;p.loopEnd=b.duration;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.32*vf(),t+(cur?4:1.2));p.connect(g);g.connect(bus());p.start(t);
    const tr=T.getTransport();if(tr.state!=='started')tr.start(t);try{const m=W.MusicFX&&MusicFX.tempo&&MusicFX.tempo();if(m&&m[n]){tr.bpm.setValueAtTime(m[n].bpm,t);tr.timeSignature=m[n].beatsPerBar}}catch(e){}
    if(cur){const o=cur;o.g.gain.cancelScheduledValues(t);o.g.gain.setValueAtTime(o.g.gain.value,t);o.g.gain.linearRampToValueAtTime(0,t+4);setTimeout(()=>loopEnd(o),4200)}
    cur={n,s:p,g,t0:t,tp0:tr.getSecondsAtTime(t),tone:true}}
  function loopEnd(o){try{o.s.stop()}catch(e){}if(o.tone)try{o.s.dispose()}catch(e){}}
  function stopAll(){if(cur){if(cur.tone)loopEnd(cur);else try{cur.s.stop()}catch(e){}cur=null}}
  function level(v,sec){if(!master)return;const t=ctx.currentTime;master.gain.cancelScheduledValues(t);master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(v,t+(sec||.15))}
  function band(){const h=new Date().getHours();return h>=17||h<6?'twilight':'day'}
  // AudioOut: the small backend-neutral interface from the plan (so a native tap path can plug in later). trigger = a one-shot at an
  // audio-clock time, loop = the background loop, clock = position in it. Latency hooks: latency / audioAt are Music's own; probe()
  // reports what the platform says about output delay; mark(label) logs a tap or event against the audio clock (last 200).
  const marks=[];
  W.AudioOut={get backend(){return TE.on&&TE.T?'tone':'webaudio'},get ready(){return TE.on?TE.ready:Promise.resolve(null)},get buses(){return TE.bus},
    trigger(id,o){o=o||{};return W.Music.oneShot(id,{when:o.when,vol:o.gain,rate:o.rate})},
    loop(n){if(n==null)W.Music.stop();else set(n)},
    clock(){return W.Music.clock()},
    get latency(){return W.Music.latency},set latency(v){W.Music.latency=+v||0},
    audioAt(ms){return W.Music.audioAt(ms)},
    probe(){const c=ctx;if(!c)return null;let ts=null;try{ts=c.getOutputTimestamp&&c.getOutputTimestamp()}catch(e){}
      return {state:c.state,rate:c.sampleRate,base:c.baseLatency||0,out:c.outputLatency||0,lookAhead:TE.T?TE.T.getContext().lookAhead:0,now:c.currentTime,ts:ts&&{ctx:ts.contextTime,perf:ts.performanceTime},calib:W.Music.latency||0}},
    mark(label,ms){const c=ctx,at=ms==null?performance.now():ms,m={label,perf:at,ctx:c?c.currentTime:null,heard:c?W.Music.audioAt(at):null};marks.push(m);if(marks.length>200)marks.shift();return m},
    get marks(){return marks.slice()}};
  return {
    home(kind,tier){const F=W.FAMILIES;let n=F?F.of(kind).music.home.replace('<band>',band()):`bg_${FS(kind)}_${band()}_loop`;
      if(tier>=1&&tier<=3)n=n.replace(/_loop$/,'_t'+Math.floor(tier)+'_loop');set(n)},   // Batch D A6: bond tier 1-3 -> fewer layers (music/bg_<fam>_<band>_t<n>_loop); 4+ = the full loop
    game(name){set(`game_${name}_loop`)},
    title(){set('title_welcome_loop')},   // onboarding §4: first-run title -> welcome -> name -> age (C major, neutral)
    talk(sec){sec=sec||.6;(this.ducks=this.ducks||[]).push({to:.65,ms:Math.round(sec*1000)});if(!master||out)return;level(.65,.06);clearTimeout(duckT);duckT=setTimeout(()=>{if(!out)level(1,.2)},sec*1000)},   // ~35% duck for the chirp's length, short fades (both Echoes)
    get level(){return master?master.gain.value:1},
    duck(v){out=!!v;level(v?0:1,v?.5:1.5)},   // bond-up: fade out, come back after
    once(n,vol){if(!unlocked||!ctx||!enabled())return;level(.15,.4);get(n).then(b=>{if(!b)return level(1,1);const s=ctx.createBufferSource(),g=ctx.createGain();   // C2: one-shot goodbye melody, home loop ducked
      s.buffer=b;g.gain.value=vol||.6;s.connect(g);g.connect(sfxOut());s.start(ctx.currentTime+.05);s.onended=()=>level(1,1.5)}).catch(()=>level(1,1))},
    refresh(){if(!enabled())stopAll();else{if(cur){const t=ctx.currentTime;cur.g.gain.cancelScheduledValues(t);cur.g.gain.setValueAtTime(cur.g.gain.value,t);cur.g.gain.linearRampToValueAtTime(.32*vf(),t+.3)}if(want)set(want)}},
    clock(){if(!cur||!ctx||cur.t0==null)return null;const L=cur.s.buffer.duration;
      if(cur.tone){const T=TE.T,x=T.getTransport().getSecondsAtTime(T.immediate())-cur.tp0;return {name:cur.n,t:(x%L+L)%L}}   // Tone on: a shim over Transport time (immediate(): no look-ahead)
      return {name:cur.n,t:((ctx.currentTime-cur.t0)%L+L)%L}},   // Batch D: position in the playing loop (s)
    oneShot(n,o){o=o||{};if(!unlocked||!ctx||!enabled())return null;return get(n).then(b=>{if(!b)return null;const s=ctx.createBufferSource(),g=ctx.createGain();   // Batch D: tune notes, hums, home sounds
      s.buffer=b;s.playbackRate.value=o.rate||1;g.gain.value=(o.vol==null?.5:o.vol)*vf();s.connect(g);g.connect(o.out||sfxOut());s.start(o.when!=null?Math.max(o.when,ctx.currentTime):ctx.currentTime+.01);   // o.when: a time on the audio clock (Music.seq)
      
      if(o.duck&&!out){level(o.duck,.05);clearTimeout(duckT);duckT=setTimeout(()=>{if(!out)level(1,.25)},Math.min(1200,b.duration*1000/(o.rate||1)))}return s}).catch(()=>null)},
    buffer(n){if(!ctx)return Promise.resolve(null);return get(n).then(b=>b||null,()=>null)},   // Dec 22 Jam Pad v2: a decoded sample (same cache + OGG->WAV fallback as oneShot), for preloading
    // Wave 2: clean Web Audio instrument timbres for Song Jar swappable voices (respects S.music + S.musicQuiet)
    synthNote(voiceId,midi,o){o=o||{};if(!unlocked||!ctx||!enabled())return null;
      const t0=o.when!=null?Math.max(o.when,ctx.currentTime):ctx.currentTime+.01;
      const freq=440*Math.pow(2,((midi||60)-69)/12);
      const gainBase=(o.vol==null?.5:o.vol)*vf();
      const outG=ctx.createGain(),flt=ctx.createBiquadFilter(),oscs=[];
      outG.connect(flt);flt.connect(sfxOut());
      let dur=.65;
      if(voiceId==='musicbox'){
        dur=.75;flt.type='lowpass';flt.frequency.setValueAtTime(5200,t0);
        outG.gain.setValueAtTime(.0001,t0);outG.gain.linearRampToValueAtTime(.55*gainBase,t0+.004);
        outG.gain.exponentialRampToValueAtTime(.0008,t0+dur);
        [[1,1],[2,.35],[3,.12]].forEach(([m,a])=>{const osc=ctx.createOscillator(),g=ctx.createGain();
          osc.type='sine';osc.frequency.setValueAtTime(freq*m,t0);g.gain.setValueAtTime(a,t0);
          osc.connect(g);g.connect(outG);osc.start(t0);osc.stop(t0+dur+.02);oscs.push(osc)});
      }else if(voiceId==='marimba'){
        dur=.36;flt.type='lowpass';flt.frequency.setValueAtTime(2800,t0);
        outG.gain.setValueAtTime(.0001,t0);outG.gain.linearRampToValueAtTime(.7*gainBase,t0+.003);
        outG.gain.exponentialRampToValueAtTime(.0008,t0+dur);
        [[1,1,'sine',dur],[4,.22,'triangle',.06]].forEach(([m,a,tp,d])=>{const osc=ctx.createOscillator(),g=ctx.createGain();
          osc.type=tp;osc.frequency.setValueAtTime(freq*m,t0);g.gain.setValueAtTime(a,t0);
          g.gain.exponentialRampToValueAtTime(.0008,t0+d);osc.connect(g);g.connect(outG);osc.start(t0);osc.stop(t0+d+.02);oscs.push(osc)});
      }else{ // soft flute
        dur=.58;flt.type='lowpass';flt.frequency.setValueAtTime(2200,t0);
        outG.gain.setValueAtTime(.0001,t0);outG.gain.linearRampToValueAtTime(.48*gainBase,t0+.045);
        outG.gain.setValueAtTime(.42*gainBase,t0+.22);outG.gain.exponentialRampToValueAtTime(.0008,t0+dur);
        [[1,1,'triangle'],[2,.16,'sine']].forEach(([m,a,tp])=>{const osc=ctx.createOscillator(),g=ctx.createGain();
          osc.type=tp;osc.frequency.setValueAtTime(freq*m,t0);g.gain.setValueAtTime(a,t0);
          osc.connect(g);g.connect(outG);osc.start(t0);osc.stop(t0+dur+.02);oscs.push(osc)});
      }
      return Promise.resolve({stop(){oscs.forEach(osc=>{try{osc.stop()}catch(_){}})}})},
    stop(){want=null;stopAll()},
    // Cohesion P2: a soft hand-off into a music mode: the loop fades out over sec (default .9 s) instead of a hard stop; playing / clock()
    // read as stopped at once, so nothing else waits on it, and a new loop started meanwhile fades in on its own gain.
    fade(sec){want=null;const o=cur;cur=null;if(!o||!ctx)return;const d=Math.max(.05,sec||.9),t=ctx.currentTime;
      try{o.g.gain.cancelScheduledValues(t);o.g.gain.setValueAtTime(o.g.gain.value,t);o.g.gain.linearRampToValueAtTime(0,t+d)}catch(e){}
      setTimeout(()=>{if(o.tone)loopEnd(o);else try{o.s.stop()}catch(e){}},d*1000+120)},
    // Dec 13: tunes are timed on the audio clock, not setTimeout. seq([{t:sec,fn(when)}]) calls fn ~LOOK s ahead of each note
    // with its exact start time (pass it as o.when); a busy main thread only shifts a note if it blocks longer than LOOK.
    // cue(when,fn): a visual cue fired when the audio clock reaches 'when'. No context yet (locked): plain timers, fn(null).
    seq(evs,o){o=o||{};const L=evs.slice().sort((a,b)=>a.t-b.t),c=ctx;
      if(!c||!unlocked||c.state==='closed'){const ts=L.map(e=>setTimeout(()=>{try{e.fn(null)}catch(_){}},e.t*1000));return {t0:null,srcs:[],stop(){ts.forEach(clearTimeout)}}}
      const t0=c.currentTime+(o.lead==null?LEAD:o.lead),srcs=[];let i=0,tm=null,off=false;
      const tick=()=>{if(off)return;const hz=c.currentTime+LOOK;while(i<L.length&&t0+L[i].t<hz){const e=L[i++];try{const p=e.fn(t0+e.t);if(p&&p.then)p.then(x=>{if(x){if(off){try{x.stop()}catch(_){}}else srcs.push(x)}}).catch(()=>{})}catch(_){}}if(i<L.length)tm=setTimeout(tick,TICK)};
      tick();return {t0,srcs,stop(){off=true;clearTimeout(tm);srcs.splice(0).forEach(x=>{try{x.stop()}catch(_){}})}}},
    cue(when,fn){if(when==null||!ctx)return fn();const go=()=>{const d=(when-ctx.currentTime)*1000;if(d>4&&ctx.state==='running')setTimeout(go,Math.min(d,250));else fn()};go()},
    get now(){return ctx?ctx.currentTime:null},
    // a performance.now() timestamp (a tap) on the audio clock, minus the calibration offset Music.latency (s, default 0):
    // getOutputTimestamp pairs the time being heard with performance time; without it, currentTime is the fallback.
    audioAt(ms){if(!ctx)return null;let ts=null;try{ts=ctx.getOutputTimestamp&&ctx.getOutputTimestamp()}catch(e){}
      const a=ts&&ts.performanceTime>0?ts.contextTime+(ms-ts.performanceTime)/1000:ctx.currentTime-(performance.now()-ms)/1000;return a-(Music.latency||0)},
    latency:0,
    prime(L){if(!unlocked||!ctx||!enabled())return Promise.resolve([]);return Promise.all([...new Set(L||[])].map(n=>get(n)))},   // Nov 3 (LIST #11): fetch + decode one-shots before a tune is scheduled
    get playing(){return cur&&cur.n},get buffers(){return mbuf}}})();
W.Music=Music;W.addEventListener('pointerdown',()=>setTimeout(()=>{if(want_())Music.refresh()},50),{capture:true,passive:true});
function want_(){return true}
// route the existing chirp hook (pixel.js) to real sounds; the 'echo-chirp' event still fires
if(W.Chirp){const base=W.Chirp.play.bind(W.Chirp);W.Chirp.play=function(text,kind,expr){base(text,kind);try{if(text!=='*')chirp(text,kind,expr||W.Chirp.nextExpr);W.Chirp.nextExpr=null}catch(e){}}}
})();
