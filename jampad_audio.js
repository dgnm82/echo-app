// Project Echo — Jam Pad sound engine (Dec 22, Daniel: "the real looper and hybrid").
// Every Jam Pad sound is a ready AudioBuffer: live taps start it at once (start(0): no look-ahead, no fetch, no decode on the tap),
// loop playback starts the same buffers at exact audio-clock times. Drums are 12 one-shots (audio/drums/<kit>_<pad>.mp3: MP3 plays
// on iPhone Safari, Android Chrome and desktop alike), decoded when Jam Pad opens. Melodic voices are rendered here into buffers
// (layered partials, attack transients, filtered detuned saws), one note at a time on demand and the rest in the background.
// Echo's own notes come from music/notes via Music.buffer (OGG, WAV fallback), preloaded on open.
// Master bus: 15 kHz low-pass (air for hats, cowbell, chimes) -> gentle warmth -> compressor, plus a soft reverb send.
(function(W){
const DRUM_KITS=['cozy_kit','bouncy_beat','kit_808'];
const GAIN={cozy_kit:.9,bouncy_beat:.9,kit_808:.92,natural:.7,sub_bass:.8,musicbox:.5,marimba:.62,flute:.5,funky_clav:.46,kalimba:.58,steel_drum:.52,space_pad:.36,synth_lead:.38,glockenspiel:.4};
const MAX_VOICES=40;
// Audio Polish (Dec 24): per-role gain staging on top of GAIN. Drums / bass keep their weight on small phone speakers (the shared
// 100 Hz high-pass already trims rumble), bright bells and leads sit a little back so melodies never pierce, pads stay soft underneath.
const STAGE={cozy_kit:.92,bouncy_beat:.92,kit_808:.9,sub_bass:.95,natural:1,marimba:.96,kalimba:.94,steel_drum:.92,funky_clav:.94,flute:.96,
  musicbox:.9,glockenspiel:.86,synth_lead:.9,space_pad:.95};
let ctx=null,bus=null,click=null,tracks={},fadeLog=[];
const drums={},drumLoad={};          // 'kit_pad' -> AudioBuffer / Promise
const notes={},noteLoad={};          // 'inst|midi' -> AudioBuffer ; Echo: 'natural|fam|step'
const voices=[];
const live=[];                       // last live taps: {inst, delayMs} (tests + bench)
let errors=0,metroCount=0;

function audible(){try{const S=W.__echo&&W.__echo.state;return !(S&&S.voice===false)}catch(e){return true}}

// ---------------------------------------------------------------- master bus
function irBuffer(c){
  const len=Math.floor(c.sampleRate*1.7),b=c.createBuffer(2,len,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let s=(ch+1)*9301,lp=0;
    for(let i=0;i<len;i++){s=(s*1664525+1013904223)>>>0;const n=s/2147483648-1;lp+=(n-lp)*.42;   // darker tail
      const t=i/c.sampleRate;d[i]=lp*Math.exp(-t/.42)*(t<.012?t/.012:1)}}
  return b;
}
function warmCurve(){const n=1024,c=new Float32Array(n),k=1.25,nk=Math.tanh(k);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.tanh(k*x)/nk}return c}
function ensureBus(){
  const c=W.Sound&&W.Sound.ctx;if(!c)return null;
  if(ctx===c&&bus)return bus;
  ctx=c;
  try{
    const input=c.createGain();input.gain.value=.82;
    const air=c.createBiquadFilter();air.type='lowpass';air.frequency.value=15000;air.Q.value=.5;
    const warm=c.createWaveShaper();warm.curve=warmCurve();try{warm.oversample='2x'}catch(e){}
    // Audio Polish (Dec 24): soft musical bus compressor on the mix, ahead of the existing bus compressor + the shared speaker soft-clip limiter,
    // so 6-12 stacked loops stay clear and warm instead of piling up.
    const busComp=c.createDynamicsCompressor();
    busComp.threshold.value=-20;busComp.knee.value=12;busComp.ratio.value=2.5;busComp.attack.value=.012;busComp.release.value=.24;
    const comp=c.createDynamicsCompressor();
    comp.threshold.value=-16;comp.knee.value=10;comp.ratio.value=3.5;comp.attack.value=.004;comp.release.value=.18;
    const out=c.createGain();out.gain.value=.95;
    const clearG=c.createGain();clearG.gain.value=1;   // Clear fade: short smooth fade-out of the whole mix
    const send=c.createGain();send.gain.value=.14;
    let verb=null;try{verb=c.createConvolver();verb.buffer=irBuffer(c)}catch(e){verb=null}
    input.connect(air);air.connect(warm);warm.connect(busComp);busComp.connect(comp);comp.connect(out);out.connect(clearG);clearG.connect((W.Sound&&W.Sound.outPost)||c.destination);   // Wave 5.2: into the shared phone-speaker finish (EQ + soft clip, no second compressor)
    if(verb){input.connect(send);send.connect(verb);verb.connect(busComp)}
    bus={input,air,warm,busComp,comp,out,clearG,send,verb};tracks={};fadeLog=[]
  }catch(e){bus=null;errors++}
  return bus;
}

// ---------------------------------------------------------------- drums (decoded MP3 one-shots)
function loadDrums(kits){
  const c=W.Sound&&W.Sound.ctx;if(!c)return Promise.resolve(false);
  const jobs=[];
  (kits||DRUM_KITS).forEach(k=>{for(let p=0;p<4;p++){const id=k+'_'+p;
    if(drums[id])continue;
    if(!drumLoad[id])drumLoad[id]=fetch('audio/drums/'+id+'.mp3').then(r=>{if(!r.ok)throw new Error('drum '+id+' '+r.status);return r.arrayBuffer()})
      .then(a=>new Promise((res,rej)=>c.decodeAudioData(a,res,rej))).then(b=>{drums[id]=b;return b})
      .catch(e=>{errors++;drumLoad[id]=null;console.warn(e&&e.message||e);return null});
    jobs.push(drumLoad[id])}});
  return Promise.all(jobs).then(()=>true);
}

// ---------------------------------------------------------------- melodic voices (rendered into buffers)
function rng(seed){let s=seed>>>0||1;return ()=>((s=(s*1664525+1013904223)>>>0)/2147483648-1)}
function biq(type,f,q,sr){   // RBJ biquad coefficients
  const w=2*Math.PI*Math.min(f,sr*.45)/sr,cs=Math.cos(w),al=Math.sin(w)/(2*q);let b0,b1,b2;
  if(type==='lp'){b0=(1-cs)/2;b1=1-cs;b2=(1-cs)/2}else if(type==='hp'){b0=(1+cs)/2;b1=-(1+cs);b2=(1+cs)/2}else{b0=al;b1=0;b2=-al}
  const a0=1+al;return [b0/a0,b1/a0,b2/a0,-2*cs/a0,(1-al)/a0];
}
function filt(x,type,f,q,sr,fOf){   // fOf(t): time-varying cutoff, coefficients refreshed every 32 samples
  let k=biq(type,f,q,sr),x1=0,x2=0,y1=0,y2=0;const y=new Float32Array(x.length);
  for(let i=0;i<x.length;i++){if(fOf&&(i&31)===0)k=biq(type,fOf(i/sr),q,sr);
    const v=k[0]*x[i]+k[1]*x1+k[2]*x2-k[3]*y1-k[4]*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}
  return y;
}
const sawCache={};
function sawTable(nh){if(sawCache[nh])return sawCache[nh];const N=2048,t=new Float32Array(N+1);
  for(let i=0;i<=N;i++){const x=i/N*2*Math.PI;let v=0;for(let k=1;k<=nh;k++)v+=Math.sin(k*x)/k;t[i]=v*.55}
  return sawCache[nh]=t}
function saw(out,f,sr,amp,ph,vibOf){   // band-limited saw (harmonics under 16 kHz) added into out
  const T=sawTable(Math.max(1,Math.min(60,Math.floor(16000/f))));let p=ph||0;
  for(let i=0;i<out.length;i++){const fi=vibOf?f*vibOf(i/sr):f;p+=fi/sr;p-=Math.floor(p);const x=p*2048,j=x|0;out[i]+=amp*(T[j]+(T[j+1]-T[j])*(x-j))}
}
function partials(out,f,sr,list,glide){   // list: [ratio, amp, decay s]
  for(const [r,a,d] of list){const fr=f*r;if(fr>sr*.45)continue;let ph=0;
    for(let i=0;i<out.length;i++){const t=i/sr;ph+=2*Math.PI*fr*(glide?glide(t):1)/sr;out[i]+=a*Math.sin(ph)*Math.exp(-t/d)}}
}
function noiseBurst(out,sr,seed,type,f,q,amp,decay,len){
  const r=rng(seed),n=Math.min(out.length,Math.floor(sr*(len||decay*8))),x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=r();
  const y=filt(x,type,f,q,sr);for(let i=0;i<n;i++)out[i]+=amp*y[i]*Math.exp(-i/sr/decay);
}
function envApply(out,sr,att,rel){   // attack ramp + release fade over the last rel seconds
  const a=Math.max(1,Math.floor(att*sr)),r=Math.max(1,Math.floor(rel*sr)),n=out.length;
  for(let i=0;i<a&&i<n;i++)out[i]*=i/a;
  for(let i=0;i<r&&i<n;i++)out[n-1-i]*=Math.pow(i/r,1.6);
}
const cents=c=>Math.pow(2,c/1200);
const VOICE={
  sub_bass(f,sr){const n=Math.floor(sr*.72),o=new Float32Array(n);
    partials(o,f,sr,[[1,1,.55],[2,.34,.4],[3,.12,.16],[4,.16,.028],[6,.07,.02]]);   // warm body + a short "knock" on the attack
    for(let i=0;i<n;i++){const t=i/sr;o[i]=Math.tanh(1.7*o[i]*(.6+.4*Math.exp(-t/.09)))/Math.tanh(1.7)}
    envApply(o,sr,.003,.08);return o},
  musicbox(f,sr){const n=Math.floor(sr*1.25),o=new Float32Array(n);
    partials(o,f,sr,[[1,1,.95],[3,.22,.22],[5.93,.13,.07],[9.12,.07,.03],[2.01,.12,.4]]);   // tine + inharmonic metallic ping
    noiseBurst(o,sr,7,'bp',6500,2,.18,.0016,.02);envApply(o,sr,.0008,.12);return o},
  marimba(f,sr){const n=Math.floor(sr*.85),o=new Float32Array(n);
    partials(o,f,sr,[[1,1,.42],[4,.3,.07],[9.95,.08,.018]]);   // tuned bar: 1 : 4 : 10
    noiseBurst(o,sr,11,'bp',1400,1.1,.4,.0035,.03);envApply(o,sr,.001,.1);return o},   // woody mallet click
  flute(f,sr){const n=Math.floor(sr*.78),o=new Float32Array(n),r=rng(23);let ph=0;
    for(let i=0;i<n;i++){const t=i/sr,v=1+.0045*Math.sin(2*Math.PI*5.1*t)*Math.min(1,Math.max(0,(t-.14)/.2));ph+=2*Math.PI*f*v/sr;
      const sus=.82+.18*Math.exp(-t/.06);o[i]=(Math.sin(ph)+.3*Math.sin(2*ph)+.1*Math.sin(3*ph)+.035*Math.sin(4*ph))*sus}
    const br=new Float32Array(n);for(let i=0;i<n;i++)br[i]=r();
    const b1=filt(br,'bp',f*2.2,1.3,sr),b2=filt(br,'bp',Math.min(9000,f*5),1.6,sr);
    for(let i=0;i<n;i++){const t=i/sr;o[i]+=.09*b1[i]+.45*b2[i]*Math.exp(-t/.028)}   // breath + chiff
    envApply(o,sr,.015,.14);return o},
  funky_clav(f,sr){const n=Math.floor(sr*.48),raw=new Float32Array(n);
    saw(raw,f*cents(-7),sr,.6,.1);saw(raw,f*cents(7),sr,.6,.6);
    const o=filt(raw,'lp',900,2.4,sr,t=>650+5600*Math.exp(-t/.065));
    for(let i=0;i<n;i++){const t=i/sr;o[i]=(o[i]+.32*Math.sin(2*Math.PI*f*.5*t))*Math.exp(-t/.17)}
    for(let i=0;i<n;i++)o[i]=Math.tanh(1.4*o[i]);
    envApply(o,sr,.002,.06);return o},
  kalimba(f,sr){const n=Math.floor(sr*1.05),o=new Float32Array(n);
    partials(o,f,sr,[[1,1,.6],[5.94,.2,.05],[12.1,.06,.014],[2,.06,.3]]);   // tine + metallic ping
    noiseBurst(o,sr,31,'lp',700,.8,.25,.006,.04);envApply(o,sr,.0008,.12);return o},   // thumb thud
  steel_drum(f,sr){const n=Math.floor(sr*.98),o=new Float32Array(n);
    const gl=t=>1+.018*Math.exp(-t/.012);
    partials(o,f,sr,[[1,1,.55],[1.004,.28,.5],[2,.55,.33],[3,.2,.2],[4.02,.14,.12],[5,.06,.07]],gl);   // harmonic pan shimmer (beating 2nd fundamental)
    envApply(o,sr,.003,.14);return o},
  space_pad(f,sr){const n=Math.floor(sr*1.7),raw=new Float32Array(n);
    saw(raw,f,sr,.42,.2,t=>1+.0025*Math.sin(2*Math.PI*.37*t));saw(raw,f*cents(-9),sr,.42,.5,t=>1+.0025*Math.sin(2*Math.PI*.29*t+1));
    saw(raw,f*cents(9),sr,.42,.8,t=>1+.0025*Math.sin(2*Math.PI*.43*t+2));
    for(let i=0;i<n;i++){const t=i/sr;raw[i]+=.3*Math.sin(2*Math.PI*f*.5*t)+.08*Math.sin(2*Math.PI*f*2*t)}
    const o=filt(raw,'lp',2200,.7,sr,t=>1700+1100*Math.exp(-t/.25));
    for(let i=0;i<n;i++){const t=i/sr;o[i]*=(t<1.05?.78+.22*Math.exp(-t/.2):(.78)*Math.exp(-(t-1.05)/.2))}
    envApply(o,sr,.022,.1);return o},
  glockenspiel(f,sr){const n=Math.floor(sr*1.4),o=new Float32Array(n);   // Wave 5.2 (Stack bonus): bright steel bars, 1 : 2.76 : 5.40 : 8.93
    partials(o,f,sr,[[1,1,.9],[2.76,.42,.22],[5.4,.2,.08],[8.93,.08,.03]]);
    noiseBurst(o,sr,41,'bp',5200,1.6,.22,.0012,.015);envApply(o,sr,.0006,.16);return o},   // light mallet tick
  synth_lead(f,sr){const n=Math.floor(sr*.62),raw=new Float32Array(n);
    saw(raw,f*cents(-6),sr,.55,.3);saw(raw,f*cents(6),sr,.55,.7);
    for(let i=0;i<n;i++)raw[i]+=.3*Math.sin(2*Math.PI*f*.5*i/sr);
    const o=filt(raw,'lp',2400,1.4,sr,t=>1500+3600*Math.exp(-t/.12));
    for(let i=0;i<n;i++){const t=i/sr;o[i]*=.72+.28*Math.exp(-t/.1)}
    envApply(o,sr,.004,.12);return o}
};
function renderNote(inst,midi){
  const c=W.Sound&&W.Sound.ctx;if(!c||!VOICE[inst])return null;
  const key=inst+'|'+midi;if(notes[key])return notes[key];
  try{
    const sr=c.sampleRate,f=440*Math.pow(2,(midi-69)/12),d=VOICE[inst](f,sr);
    let pk=0;for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>pk)pk=a}
    const g=pk>0?.85/pk:1;for(let i=0;i<d.length;i++)d[i]*=g;
    const b=c.createBuffer(1,d.length,sr);b.getChannelData(0).set(d);
    return notes[key]=b;
  }catch(e){errors++;return null}
}
let bgQueue=[],bgTm=0;
function renderLater(list){   // [[inst,midi],...] rendered a few at a time so the UI never stutters
  bgQueue.push(...list);
  if(bgTm)return;
  const step=()=>{bgTm=0;const t0=performance.now();
    while(bgQueue.length&&performance.now()-t0<12){const [i,m]=bgQueue.shift();renderNote(i,m)}
    if(bgQueue.length)bgTm=setTimeout(step,16)};
  bgTm=setTimeout(step,0);
}

// ---------------------------------------------------------------- Echo's own notes (samples)
function echoKey(fam,step){return 'natural|'+fam+'|'+step}
function loadEcho(fam,steps){
  const M=W.Music,EB=W.EchoBack;
  if(!M||!M.buffer||!EB||!EB.sampleOf)return Promise.resolve(false);
  return Promise.all(steps.map(s=>{const k=echoKey(fam,s);if(notes[k])return notes[k];if(noteLoad[k])return noteLoad[k];
    const name=EB.sampleOf(fam,s);if(!name)return null;
    return noteLoad[k]=M.buffer(name).then(b=>{if(b)notes[k]=b;else noteLoad[k]=null;return b||null}).catch(()=>{noteLoad[k]=null;return null})})).then(()=>true);
}

// ---------------------------------------------------------------- play
function bufferFor(inst,pad,o){
  if(DRUM_KITS.includes(inst))return drums[inst+'_'+pad]||null;
  if(inst==='natural')return notes[echoKey(o.fam,o.step)]||null;
  return renderNote(inst,o.midi);
}
// per-track gain: each loop slot owns a gain node (live taps / saved-song playback go straight to the bus)
const RAMP=.035;   // 35 ms click-free track toggle ramp
function trackNode(slot){
  const B=ensureBus();if(!B||slot==null||slot<0)return B?B.input:null;
  if(!tracks[slot]){const g=ctx.createGain();g.gain.value=1;g.connect(B.input);
    // a silent constant source keeps the track gain in the rendering graph, so its mute/unmute ramps run (and read back) even while no loop note is sounding
    try{const k=ctx.createConstantSource();k.offset.value=0;k.connect(g);k.start(0)}catch(e){}
    tracks[slot]={g,on:true}}
  return tracks[slot].g;
}
// setTrack(slot, on): smooth 25-45 ms ramp when a loop is muted / unmuted (tap, next-bar toggle, overdub un-mute)
function setTrack(slot,on,when){
  const B=ensureBus();if(!B)return;trackNode(slot);const T=tracks[slot];if(!T)return;
  on=!!on;if(T.on===on)return;T.on=on;
  const t=Math.max(ctx.currentTime,when||0),p=T.g.gain;
  try{p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);p.linearRampToValueAtTime(on?1:0,t+RAMP)}catch(e){p.value=on?1:0}
}
function resetTracks(){Object.keys(tracks).forEach(k=>{const T=tracks[k];T.on=true;try{const t=ctx.currentTime;T.g.gain.cancelScheduledValues(t);T.g.gain.setValueAtTime(1,t)}catch(e){T.g.gain.value=1}})}
// clearFade(slots, ms): ~150 ms smooth fade-out, silence what is ringing, then restore the level for the next loops.
// slots = list of loop slots (Clear one pad) or null (Clear all: the whole mix).
function clearFade(slots,ms){
  const B=ensureBus();if(!B)return 0;ms=Math.max(120,Math.min(180,ms||150));
  const t=ctx.currentTime,d=ms/1000;
  const list=slots==null?[B.clearG]:slots.map(s=>{trackNode(s);return tracks[s]&&tracks[s].g}).filter(Boolean);
  list.forEach(g=>{try{g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(g.gain.value,t);g.gain.linearRampToValueAtTime(0,t+d)}catch(e){}});
  const mine=voices.filter(v=>slots==null||slots.includes(v.slot));
  mine.forEach(v=>{try{v.s.stop(t+d+.01)}catch(e){}});
  fadeLog.push({slots:slots==null?'all':slots.slice(),ms,at:t});if(fadeLog.length>20)fadeLog.shift();
  setTimeout(()=>{if(ctx!==c0())return;const t2=ctx.currentTime;
    list.forEach(g=>{try{g.gain.cancelScheduledValues(t2);g.gain.setValueAtTime(0,t2);g.gain.linearRampToValueAtTime(1,t2+.03)}catch(e){g.gain.value=1}});
    if(slots!=null)slots.forEach(s=>{if(tracks[s])tracks[s].on=true});
  },ms+30);
  return ms;
}
function c0(){return W.Sound&&W.Sound.ctx}
function start(buf,gain,when,o){
  const c=ctx,B=ensureBus();if(!c||!B)return null;
  const s=c.createBufferSource(),g=c.createGain();
  s.buffer=buf;if(o&&o.rate&&o.rate!==1)s.playbackRate.value=o.rate;g.gain.value=gain;   // o.rate: Wave 6+ family-mode re-pitch of a recorded Echo note
  s.connect(g);g.connect(trackNode(o&&o.slot!=null?o.slot:null));
  const liveTap=!(when>c.currentTime);
  if(liveTap)s.start(0);else s.start(when);   // live tap: start(0) = this render quantum, no scheduling delay
  voices.push({s,g,slot:o&&o.slot!=null?o.slot:null});
  s.onended=()=>{const i=voices.findIndex(v=>v.s===s);if(i>=0)voices.splice(i,1);try{g.disconnect()}catch(e){}};
  while(voices.length>MAX_VOICES){const v=voices.shift();try{v.g.gain.setTargetAtTime(0,c.currentTime,.008);v.s.stop(c.currentTime+.05)}catch(e){}}
  return {at:liveTap?c.currentTime:when,live:liveTap};
}
// play(inst, pad, {fam, step, midi, when, gain}) -> {at, live} | null
function play(inst,pad,o){
  o=o||{};
  if(!audible())return null;
  const c=W.Sound&&W.Sound.ctx;if(!c)return null;
  if(c.state!=='running'){try{const p=c.resume();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
  ensureBus();
  const buf=bufferFor(inst,pad,o);if(!buf)return null;
  if(inst==='natural'&&W.FamilyMusic&&o.fam&&o.step!=null){const P=W.FamilyMusic.sample(o.fam,W.FamilyMusic.midi(o.fam,o.step));if(P&&P.rate!==1)o=Object.assign({},o,{rate:P.rate})}
  const r=start(buf,(GAIN[inst]||.6)*(STAGE[inst]==null?1:STAGE[inst])*(o.gain==null?1:o.gain),o.when,o);
  if(r&&r.live){live.push({inst,delayMs:Math.max(0,(r.at-c.currentTime)*1000)});if(live.length>60)live.shift()}
  return r;
}
let clickBuf={};
function metro(accent,when,vol){   // soft wood tick (pre-rendered), brighter on beat 1
  const c=W.Sound&&W.Sound.ctx;if(!c||!audible())return null;ensureBus();
  const k=accent?'a':'b';
  if(!clickBuf[k]||clickBuf[k].sampleRate!==c.sampleRate){const sr=c.sampleRate,n=Math.floor(sr*.07),o=new Float32Array(n);
    partials(o,accent?1760:1320,sr,[[1,.7,.018],[2.71,.25,.008]]);noiseBurst(o,sr,5,'bp',accent?3800:3000,1.5,.35,.0015,.01);envApply(o,sr,.0005,.01);
    const b=c.createBuffer(1,n,sr);b.getChannelData(0).set(o);clickBuf[k]=b}
  metroCount++;
  return start(clickBuf[k],(vol==null?.32:vol)*(accent?1:.75),when);
}
function stopAll(){const c=ctx;if(!c)return;voices.splice(0).forEach(v=>{try{v.g.gain.setTargetAtTime(0,c.currentTime,.01);v.s.stop(c.currentTime+.06)}catch(e){}});bgQueue=[];if(bgTm){clearTimeout(bgTm);bgTm=0}}

W.JamAudio={DRUM_KITS,GAIN,STAGE,setTrack,resetTracks,clearFade,trackGain:slot=>tracks[slot]?tracks[slot].g.gain.value:null,get fades(){return fadeLog.slice()},get trackStates(){return Object.fromEntries(Object.entries(tracks).map(([k,v])=>[k,{on:v.on,gain:v.g.gain.value}]))},ensureBus,loadDrums,loadEcho,renderNote,renderLater,play,metro,stopAll,
  hasBuffer:(inst,pad,o)=>!!bufferFor(inst,pad,o||{}),buffer:(inst,pad,o)=>bufferFor(inst,pad,o||{}),get metroCount(){return metroCount},
  get bus(){return bus},get live(){return live.slice()},get errors(){return errors},get voices(){return voices.length},
  drumsReady:()=>DRUM_KITS.every(k=>[0,1,2,3].every(p=>!!drums[k+'_'+p]))};
})(typeof window!=='undefined'?window:globalThis);
