// Wave 5.2 "Sing it! 🎤": on-device mic listening for Echo It Back (singing + claps). wave5_music_design.md Pillar 1.
// 100% on the phone: getUserMedia -> MediaStreamAudioSourceNode -> AnalyserNode (a dead end: never connected to the speakers),
// plain DSP in this file. No recording, no upload, no speech recognition, nothing stored but the child's yes/no for the mic.
//   pitch: McLeod normalized square difference (NSDF) on a 2x-decimated 2048-sample window, parabolic peak, clarity 0..1
//   claps: a jump of > 8 dB in the >= 2 kHz band energy with a loud, unpitched frame (120 ms refractory)
//   notes: a steady voiced pitch held for the age band's hold time (120 / 150 / 160 ms); a dip in loudness or a pitch move of
//          more than ~0.8 semitone starts the next note. Each note is folded to the nearest pad (any octave, any key is fine).
(function(W){'use strict';
const ML={};
const HOLD={'5-6':120,'7-8':150,'9-10':160};
// ---------------------------------------------------------------- pure DSP (node-testable)
function rms(x){let s=0;for(let i=0;i<x.length;i++)s+=x[i]*x[i];return Math.sqrt(s/(x.length||1))}
function decimate2(x){const n=x.length>>1,o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=(x[2*i]+x[2*i+1])*.5;return o}
// McLeod pitch method. Returns {hz, clarity} (hz 0 = no pitch).
function pitch(x,sr,minHz,maxHz){minHz=minHz||90;maxHz=maxHz||1100;let buf=x,rate=sr;if(sr>30000){buf=decimate2(x);rate=sr/2}
  const n=buf.length,tMin=Math.max(2,Math.floor(rate/maxHz)),tMax=Math.min(n-2,Math.ceil(rate/minHz));if(tMax<=tMin+2)return {hz:0,clarity:0};
  const nsdf=new Float32Array(tMax+2);
  for(let t=0;t<=tMax+1;t++){let acf=0,m=0;for(let i=0;i<n-t;i++){const a=buf[i],b=buf[i+t];acf+=a*b;m+=a*a+b*b}nsdf[t]=m>0?2*acf/m:0}
  // key maxima: the highest point between each positive-going and negative-going zero crossing
  const peaks=[];let pos=false,best=-1;
  for(let t=1;t<=tMax;t++){if(nsdf[t-1]<=0&&nsdf[t]>0){pos=true;best=-1}else if(nsdf[t-1]>0&&nsdf[t]<=0){if(pos&&best>=tMin)peaks.push(best);pos=false}
    if(pos&&(best<0||nsdf[t]>nsdf[best]))best=t}
  if(pos&&best>=tMin)peaks.push(best);
  if(!peaks.length)return {hz:0,clarity:0};
  let top=0;peaks.forEach(t=>{if(nsdf[t]>top)top=nsdf[t]});
  const k=peaks.find(t=>nsdf[t]>=.9*top);
  const a=nsdf[k-1],b=nsdf[k],c=nsdf[k+1],d=a-2*b+c,sh=d?.5*(a-c)/d:0;   // parabolic interpolation
  const per=k+Math.max(-.5,Math.min(.5,sh));
  return {hz:rate/per,clarity:Math.max(0,Math.min(1,b))}}
const hzToMidi=hz=>69+12*Math.log2(hz/440);
// fold a sung pitch onto the nearest pad (pitch class first: any octave counts; a tiny octave-distance term breaks ties)
function nearestPad(midi,padMidis){let bi=-1,bd=1e9;padMidis.forEach((m,i)=>{const r=((midi-m)%12+12)%12,pc=Math.min(r,12-r),d=pc+Math.abs(Math.round((midi-m)/12))*.01;if(d<bd){bd=d;bi=i}});return bi}
// mean dB of the >= 2 kHz bins of an AnalyserNode frequency frame
function highDb(freq,sr,fft){const bin=sr/fft,from=Math.ceil(2000/bin);let s=0,n=0;for(let i=from;i<freq.length;i++){const v=freq[i];if(isFinite(v)){s+=Math.pow(10,v/10);n++}}return n?10*Math.log10(s/n+1e-12):-120}
// Frame tracker: push({t, rms, hz, clarity, hi}) -> events [{type:'note', midi, t} | {type:'clap', t}]
function tracker(o){o=o||{};const hold=o.hold||150,minClar=o.clarity||.8;let floor=o.floor||.004,cand=null,quiet=0,prevHi=null,lastClap=-1e9;
  const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s[s.length>>1]};
  return {get floor(){return floor},setFloor(v){floor=Math.max(.003,Math.min(.05,v||0))},reset(){cand=null;quiet=0;prevHi=null},
    push(f){const ev=[];const loud=f.rms>floor*2,voiced=loud&&f.clarity>=minClar&&f.hz>0;
      if(f.hi!=null){if(prevHi!=null&&f.hi-prevHi>8&&f.rms>floor*4&&f.clarity<.75&&f.t-lastClap>=120){lastClap=f.t;ev.push({type:'clap',t:f.t});cand=null}prevHi=f.hi}
      if(voiced){const m=hzToMidi(f.hz);quiet=0;
        if(!cand||Math.abs(m-med(cand.ms))>.8)cand={t0:f.t,ms:[m],sent:false};else cand.ms.push(m);
        if(!cand.sent&&f.t-cand.t0>=hold&&cand.ms.length>=3){cand.sent=true;ev.push({type:'note',midi:med(cand.ms.slice(1)),t:cand.t0})}}
      else if(++quiet>=2)cand=null;   // a dip splits "do do" into two notes
      return ev}}}
// ---------------------------------------------------------------- live mic (thin DOM layer)
// Dec 24 (Daniel): turning the mic on in Echo It Back could leave audio output silent. On iOS, opening the mic moves the page's
// audio session to play-and-record, and it can stay there after the mic stops (quieter output, sometimes the earpiece: WebKit
// bugs 236219, 295889). So once no mic stream of ours is open, the session goes back to 'playback' (navigator.audioSession, Safari
// 16.4+; guarded). Opening / closing the mic can also leave the shared playback context 'interrupted' or 'suspended': wake() resumes
// it (never when Sound.hold keeps it suspended on purpose).
let live=null,used=false;
function session(t){try{const a=W.navigator&&navigator.audioSession;if(a&&a.type!==t)a.type=t}catch(e){}}
function playbackBack(){if(!used||live&&live.stream)return;session('playback')}   // plain media playback again (full speaker level)
function wake(){const c=W.Sound&&Sound.ctx;if(!c||W.Sound.held||c.state==='running'||c.state==='closed')return;
  try{const p=c.resume();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
function released(){playbackBack();wake();setTimeout(()=>{playbackBack();wake()},350)}   // iOS finishes the route change a moment after the tracks stop
ML.supported=()=>{try{return !!(W.navigator&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia&&(W.AudioContext||W.webkitAudioContext))}catch(e){return false}};
// o: {band, gate()->bool (listen now?), onLevel(0..1), onPitch(midi|null), onNote(midi), onClap(), onStop(why)}
// resolves {ok:true} or {ok:false, why:'denied'|'missing'|'error'}. Never throws.
ML.start=function(o){o=o||{};ML.stop();
  if(!ML.supported())return Promise.resolve({ok:false,why:'missing'});
  try{if(W.Sound&&Sound.unlock)Sound.unlock()}catch(e){}
  const c=W.Sound&&Sound.ctx;if(!c)return Promise.resolve({ok:false,why:'missing'});
  try{if(c.state!=='running'){const p=c.resume();if(p&&p.catch)p.catch(()=>{})}}catch(e){}
  used=true;
  const me={o,stream:null,src:null,an:null,tm:0,tr:tracker({hold:HOLD[o.band]||150}),calib:[],frames:0,notes:0,claps:0};live=me;
  let req;try{req=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})}catch(e){req=Promise.reject(e)}
  return Promise.resolve(req).then(stream=>{
    if(live!==me){stream.getTracks().forEach(t=>t.stop());released();return {ok:false,why:'stopped'}}   // stopped while the permission prompt was up
    me.stream=stream;me.src=c.createMediaStreamSource(stream);me.an=c.createAnalyser();me.an.fftSize=2048;me.an.smoothingTimeConstant=0;
    me.src.connect(me.an);   // analysis only: the child's voice is never played or kept
    wake();
    const td=new Float32Array(me.an.fftSize),fq=new Float32Array(me.an.frequencyBinCount);let open=false;
    me.tm=setInterval(()=>{if(live!==me)return;me.an.getFloatTimeDomainData(td);const lv=rms(td),t=performance.now();me.frames++;
      const g=!!(o.gate&&o.gate());
      if(!g){me.calib.push(lv);if(me.calib.length>15)me.calib.shift();if(open){open=false;me.tr.reset();o.onPitch&&o.onPitch(null)}o.onLevel&&o.onLevel(0);return}
      if(!open){open=true;if(me.calib.length){const s=me.calib.slice().sort((a,b)=>a-b);me.tr.setFloor(s[s.length>>1])}me.tr.reset()}   // noise floor = the breath before the turn
      me.an.getFloatFrequencyData(fq);const p=pitch(td,c.sampleRate),hi=highDb(fq,c.sampleRate,me.an.fftSize);
      o.onLevel&&o.onLevel(Math.max(0,Math.min(1,(lv-me.tr.floor)/.12)));
      const voiced=lv>me.tr.floor*2&&p.clarity>=.8&&p.hz>0;o.onPitch&&o.onPitch(voiced?hzToMidi(p.hz):null);
      me.tr.push({t,rms:lv,hz:p.hz,clarity:p.clarity,hi}).forEach(e=>{if(e.type==='note'){me.notes++;o.onNote&&o.onNote(e.midi)}else{me.claps++;o.onClap&&o.onClap()}})},20);
    return {ok:true}
  },err=>{if(live===me)live=null;released();const n=err&&err.name||'';return {ok:false,why:/NotAllowed|Security|Permission/i.test(n)?'denied':/NotFound|Overconstrained|NotReadable/i.test(n)?'missing':'error'}})};
ML.stop=function(why){const me=live;live=null;if(!me)return;clearInterval(me.tm);
  try{if(me.src)me.src.disconnect()}catch(e){}try{if(me.an)me.an.disconnect()}catch(e){}
  const had=!!me.stream;if(me.stream)me.stream.getTracks().forEach(t=>{try{t.stop()}catch(e){}});
  if(had)released();else setTimeout(()=>{if(!live)wake()},0);   // a pending request restores the session when it settles
  if(me.o.onStop)try{me.o.onStop(why||'stop')}catch(e){}};
Object.defineProperty(ML,'live',{get:()=>!!(live&&live.stream)});
ML.stats=()=>live?{frames:live.frames,notes:live.notes,claps:live.claps,floor:live.tr.floor}:null;
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)ML.stop('hidden')});   // the mic never stays open in the background
Object.assign(ML,{HOLD,_pure:{rms,pitch,hzToMidi,nearestPad,highDb,tracker,decimate2}});
W.MicListen=ML;if(typeof module!=='undefined')module.exports=ML;
})(typeof window!=='undefined'?window:globalThis);
