// Wave 4.1 (Tone.js voice upgrade): warm Tone.js instrument voices for Echo's musical notes.
// Loads vendor/tone-15.1.22.min.js (MIT, already in the repo) on the first tap and shares the app's one AudioContext (Sound.ctx)
// through Tone.setContext, so Tone.start() runs inside that gesture and iOS / Android unlock audio on the very first tap.
// Chain: each voice -> gentle low-pass -> dry + light Freeverb (wet ~0.15) -> Tone.Limiter(-3) -> speakers.
// Voices (Song Jar ids, unchanged): natural = Echo's own recorded notes, played through the same warm chain; musicbox, marimba, flute =
// Tone.PolySynth timbres (voice-capped). Music.synthNote tries ToneVoices first and keeps its old Web Audio synth as the fallback;
// if Tone.js fails to load or throws, every note plays exactly as before (old path), with no console errors.
(function(W){
const SRC='vendor/tone-15.1.22.min.js';
const TV={state:'idle',T:null,input:null,synths:{},played:{},errors:0,wet:.15};
let loading=null,retried=false;
function ctx(){return W.Sound&&W.Sound.ctx}
function wanted(){try{return !/[?&]notone=1(&|$)/.test(W.location.search)}catch(e){return true}}   // ?notone=1: test hook for the fallback path
function load(){if(loading||!wanted()||typeof document==='undefined')return loading;const c=ctx();if(!c)return null;TV.state='loading';
  return loading=new Promise(res=>{const go=()=>{try{setup(c);TV.state='ready'}catch(e){TV.state='failed';TV.why=String(e&&e.message||e)}res(TV.state==='ready')};
    if(W.Tone)return go();
    W.TONE_SILENCE_LOGGING=true;const el=document.createElement('script');el.src=SRC;el.onload=go;
    el.onerror=()=>{TV.state='failed';TV.why=SRC+' did not load';res(false)};document.head.appendChild(el)})}
function setup(c){const T=W.Tone;if(!T||!T.PolySynth)throw new Error('Tone missing');
  const raw=T.getContext().rawContext||T.getContext()._context;if(raw!==c)T.setContext(c,true);   // share the app context; close Tone's own
  try{T.getContext().lookAhead=.02}catch(e){}   // short look-ahead: pad taps stay snappy, scheduled tunes stay sample-accurate
  const lim=new T.Limiter(-3);const post=W.Sound&&W.Sound.outPost;if(post)lim.connect(post);else lim.toDestination();   // Wave 5.2: the shared phone-speaker finish
  const tone=new T.Filter({type:'lowpass',frequency:6500,rolloff:-12,Q:.5});
  const dry=new T.Gain(1),wet=new T.Gain(TV.wet);
  let verb=null;try{verb=new T.Freeverb({roomSize:.62,dampening:3600});verb.wet.value=1}catch(e){verb=null}
  tone.connect(dry);dry.connect(lim);if(verb){tone.connect(verb);verb.connect(wet);wet.connect(lim)}
  const input=new T.Gain(1).connect(tone);
  const P=(voice,vol)=>new T.PolySynth(T.Synth,Object.assign({volume:vol,maxPolyphony:8},voice)).connect(input);
  TV.synths={
    // Music Box: tine-like FM ping (slightly inharmonic partial) with a delicate crystalline decay
    musicbox:new T.PolySynth(T.FMSynth,{maxPolyphony:8,volume:-3,harmonicity:3.01,modulationIndex:6,
      oscillator:{type:'sine'},modulation:{type:'sine'},
      envelope:{attack:.002,decay:1.1,sustain:0,release:.6},modulationEnvelope:{attack:.002,decay:.16,sustain:0,release:.2}}).connect(input),
    // Marimba: warm woody mallet, a soft 4th-partial knock that dies almost at once, quick natural decay
    marimba:new T.PolySynth(T.FMSynth,{maxPolyphony:8,volume:-2,harmonicity:4,modulationIndex:1.4,
      oscillator:{type:'sine'},modulation:{type:'triangle'},
      envelope:{attack:.002,decay:.42,sustain:0,release:.22},modulationEnvelope:{attack:.001,decay:.045,sustain:0,release:.05}}).connect(input),
    // Soft Flute: breathy triangle with a gentle attack, light sustain and a slow shallow vibrato
    flute:(()=>{const v=new T.Vibrato({frequency:4.8,depth:.07,wet:.6}).connect(input);
      return new T.PolySynth(T.Synth,{maxPolyphony:8,volume:-12,oscillator:{type:'triangle'},
        envelope:{attack:.05,decay:.16,sustain:.62,release:.26}}).connect(v)})()};
  TV.T=T;TV.input=input;TV.nodes={lim,tone,dry,wet,verb}}
function start(){const T=TV.T;if(!T||(W.Sound&&Sound.held))return;   // Sound.hold(true): the app holds the context suspended on purpose, so a tap must not resume it (Tone.start() resumes the shared context)
  try{const p=T.start();if(p&&p.catch)p.catch(()=>{})}catch(e){}
  const c=ctx();if(c&&c.state!=='running'&&!(W.Sound&&Sound.held)){try{const p=c.resume();if(p&&p.catch)p.catch(()=>{})}catch(e){}}}
function gesture(){if(!wanted())return;if(TV.state==='idle'||(TV.state==='failed'&&!retried&&!TV.T&&ctx())){if(TV.state==='failed')retried=true;load()}
  if(TV.state==='ready')start()}
if(typeof W.addEventListener==='function')['pointerdown','touchend','keydown'].forEach(ev=>W.addEventListener(ev,gesture,{capture:true,passive:true}));
const DUR={musicbox:1.0,marimba:.45,flute:.55};
// voice ownership: _triggerAttack runs when the attack actually starts (synchronously or from Tone's clock), and pushes one
// _activeVoices entry per note that got a voice, in note order. Hand each new entry to the next pending note of this synth.
function ownVoices(s){if(s.__own)return s.__own;const own=s.__own={pending:[]},orig=s._triggerAttack;
  s._triggerAttack=function(notes,time,vel){const n0=this._activeVoices.length;const r=orig.call(this,notes,time,vel);
    const added=this._activeVoices.slice(n0);for(let i=0;i<notes.length;i++){const note=own.pending.shift();if(!note)continue;const e=added[i];
      if(!e){note.end=true;continue}   // dropped: maxPolyphony exceeded
      note.entry=e;if(note.stopAt!=null)releaseOwn(note,note.stopAt)}
    return r};
  return own}
function releaseOwn(note,when){const e=note.entry;if(!e||e.released)return;e.released=true;try{e.voice.triggerRelease(when)}catch(_){}}
// synthNote(voiceId,midi,o): returns a Promise of {stop} like the old synth, or null when the engine is not ready (caller falls back)
function synthNote(voiceId,midi,o){o=o||{};const s=TV.synths[voiceId];if(TV.state!=='ready'||!s)return null;const c=ctx();if(!c)return null;
  try{const t0=Math.max(o.when!=null?o.when:0,c.currentTime+.005),f=440*Math.pow(2,((midi||60)-69)/12);
    const dur=Math.max(.08,o.dur||DUR[voiceId]||.6),vel=Math.max(.05,Math.min(1,(o.vol==null?.5:o.vol)*1.5));
    // Each note keeps its own PolySynth voice. Tone's triggerAttackRelease / triggerRelease(pitch) pair a release with the oldest
    // unreleased voice of that pitch, not with the note that scheduled it, so an earlier same-pitch note that was stopped early
    // (EchoBack's 3-voice cap) or given a different duration leaves a release that cuts a newer repeat of the same note short.
    const own=ownVoices(s),note={entry:null,end:null,stopAt:null};
    own.pending.push(note);
    s.triggerAttack(f,t0,vel);TV.played[voiceId]=(TV.played[voiceId]||0)+1;
    s.context.setTimeout(()=>{note.end=true;releaseOwn(note,t0+dur)},Math.max(0,t0+dur-s.context.now()));
    return Promise.resolve({stop(when){if(note.end)return;note.end=true;const w=when!=null?when:c.currentTime;if(note.entry)releaseOwn(note,w);else note.stopAt=w}})}
  catch(e){TV.errors++;return null}}
// native(): the native AudioNode Echo's recorded notes connect to (null = not ready, caller keeps the old output)
function native(){if(TV.state!=='ready'||!TV.input)return null;try{return TV.input.input||TV.input}catch(e){return null}}
function notePlayed(){TV.played.natural=(TV.played.natural||0)+1}
function bus(){return TV.state==='ready'&&TV.input?TV.input:null}
function tone(){return TV.state==='ready'&&TV.T?TV.T:null}
TV.load=load;TV.synthNote=synthNote;TV.native=native;TV.notePlayed=notePlayed;TV.start=start;TV.bus=bus;TV.tone=tone;
TV.info=()=>({state:TV.state,why:TV.why||null,context:ctx()?ctx().state:null,toneContext:(()=>{try{return TV.T?TV.T.getContext().state:null}catch(e){return null}})(),
  shared:(()=>{try{return !!TV.T&&(TV.T.getContext().rawContext||TV.T.getContext()._context)===ctx()}catch(e){return false}})(),
  voices:Object.keys(TV.synths),played:Object.assign({},TV.played),errors:TV.errors,wet:TV.wet});
W.ToneVoices=TV;
// Music.synthNote: Tone voice when ready, else the original Web Audio synth (same signature, same return)
if(W.Music&&W.Music.synthNote){const old=W.Music.synthNote;W.Music.synthNote=function(voiceId,midi,o){
  if(TV.state==='ready'&&TV.synths[voiceId]){const h=synthNote(voiceId,midi,o);if(h)return h}
  return old.call(W.Music,voiceId,midi,o)};W.Music.synthNoteLegacy=old}
})(typeof window!=='undefined'?window:globalThis);
