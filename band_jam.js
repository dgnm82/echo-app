// Wave 5.1A (Band Jam): Dynamic Backing Bands on vendored Tone.js 15.1.22 (with Web Audio fallback).
// Keeps the child's exact melody notes intact (same steps/midis, order, and rhythm ratios); only tempo, instruments, and backing change.
// Connects every band voice into ToneVoices.bus() (shared warm low-pass -> Freeverb -> Limiter chain) and schedules on Music.seq
// (never Tone.Transport), supporting smooth next-bar style switching and clean stop().
(function(W){
const TPB=12;       // Echo It Back / Song v1 ticks per beat (quarter note)
const BAR_TICKS=48; // 4/4 bar = 4 beats = 48 ticks
const STYLES=[
  {id:'jazzy',     label:'Jazzy',     icon:'🎷'},
  {id:'classical', label:'Classical', icon:'🎻'},
  {id:'rocky',     label:'Rocky',     icon:'🥁'}
];
const STYLE_MAP=Object.fromEntries(STYLES.map(s=>[s.id,s]));
const DO_MIDI={slyte:62,twitchel:65,whimber:70,cloverkin:67,tidelings:62,glimmerlings:64};
const SCALE=[0,2,4,5,7,9,11]; // major scale semitones from do

// Diatonic step (0 = do, 7 = high do, -1 = low ti) -> MIDI note number for a family.
function stepToMidi(fam,s){
  if(W.EchoBack&&typeof W.EchoBack.midiOf==='function')return W.EchoBack.midiOf(fam,s);
  const root=DO_MIDI[fam]||65;
  const oct=Math.floor(s/7),deg=((s%7)+7)%7;
  return root+oct*12+SCALE[deg];
}
function midiToFreq(m){return 440*Math.pow(2,((m||60)-69)/12)}

// Normalize an Echo It Back tune ({n:[[deg,oct,ticks],...], bpm}) or Song v1 into {fam, bpm, notes:[{step,midi,tick,ticks}]}
function fromEib(fam,tune){
  if(!tune||!Array.isArray(tune.n)||!tune.n.length)return null;
  const bpm=Math.max(60,Math.min(160,Math.round(tune.bpm||100)));
  let tick=0;const notes=[];
  for(const x of tune.n){
    if(!x||!x[0]){tick+=Math.max(6,x&&x[2]?x[2]:TPB);continue}
    const s=(W.EchoBack&&W.EchoBack.step)?W.EchoBack.step(x):((x[0]-1)+(x[1]||0)*7);
    const midi=(W.EchoBack&&W.EchoBack.midiOfNote)?W.EchoBack.midiOfNote(fam,x):stepToMidi(fam,s);
    const dur=Math.max(6,Math.min(48,x[2]||TPB));
    notes.push({step:s,midi,tick,ticks:dur});
    tick+=dur;
  }
  return notes.length?{fam:fam||'twitchel',bpm,notes}:null;
}

// Normalize Song Jar steps ([0,2,4,...]) + optional ticks array + bpm into the common melody format
function fromSteps(fam,steps,bpm,ticksArr){
  if(!Array.isArray(steps)||!steps.length)return null;
  const b=Math.max(60,Math.min(160,Math.round(bpm||104)));
  let tick=0;const notes=[];
  for(let i=0;i<steps.length;i++){
    const s=steps[i]|0;
    const dur=Array.isArray(ticksArr)&&ticksArr[i]?Math.max(6,Math.min(48,ticksArr[i]|0)):TPB;
    notes.push({step:s,midi:stepToMidi(fam,s),tick,ticks:dur});
    tick+=dur;
  }
  return {fam:fam||'twitchel',bpm:b,notes};
}

// Diatonic chords in scale degrees (0=do..6=ti): I, IV, V, vi
const CHORDS={
  I: {root:0, triad:[0,2,4], seventh:[0,2,4,6]},
  IV:{root:3, triad:[3,5,7], seventh:[3,5,7,9]},
  V: {root:4, triad:[4,6,8], seventh:[4,6,8,10]},
  vi:{root:5, triad:[5,7,9], seventh:[5,7,9,11]}
};
const CHORD_ORDER=['I','IV','V','vi'];

function degOf(step){return ((step%7)+7)%7}

// Pick one pleasant chord per 4/4 bar from I, IV, V, vi based on the melody notes in that bar.
function pickChords(notes,bars){
  const out=[];
  for(let b=0;b<bars;b++){
    const lo=b*BAR_TICKS,hi=lo+BAR_TICKS;
    const barNotes=notes.filter(n=>n.tick>=lo&&n.tick<hi);
    let best='I',bestScore=-1;
    for(const name of CHORD_ORDER){
      const degs=new Set(CHORDS[name].triad.map(degOf));
      let sc=0;
      for(const n of barNotes){
        const inBar=n.tick-lo;
        const w=(inBar===0||inBar===24)?2:1; // strong beats 1 and 3 weigh more
        if(degs.has(degOf(n.step)))sc+=w;
      }
      // gentle tie-breaks: home I on bar 1 and last bar, V on penultimate bar
      if(b===0&&name==='I')sc+=.6;
      if(b===bars-1&&name==='I')sc+=.8;
      if(bars>=2&&b===bars-2&&name==='V')sc+=.35;
      if(sc>bestScore){bestScore=sc;best=name}
    }
    out.push(best);
  }
  return out;
}

// Swing helper for Jazzy: off-beat eighths (6, 18, 30, 42 ticks within a bar) shift slightly late (~0.6 ratio)
function tickToSec(tick,secPerTick,swing){
  if(!swing)return tick*secPerTick;
  const beat=Math.floor(tick/TPB),rem=tick-beat*TPB;
  if(rem===6)return (beat*TPB+7.2)*secPerTick;
  return tick*secPerTick;
}

// Pure planner: bandPlan(melody, styleId) -> { style, bpm, barSec, bars, totalSec, chords, events, melodyMidis }
// Guarantees melody events carry the child's exact notes (looped to >=2 bars if shorter so the band can groove).
function bandPlan(melody,styleId){
  if(!melody||!Array.isArray(melody.notes)||!melody.notes.length)return null;
  const style=STYLE_MAP[styleId]?styleId:'jazzy';
  const fam=melody.fam||'twitchel';
  const baseBpm=Math.max(60,Math.min(160,Math.round(melody.bpm||100)));
  const bpm=style==='jazzy'?Math.max(68,Math.round(baseBpm*.95))
    :style==='classical'?Math.max(64,Math.round(baseBpm*.9))
    :Math.min(150,Math.round(baseBpm*1.1));
  const secPerTick=60/bpm/TPB;
  const barSec=BAR_TICKS*secPerTick;
  const swing=style==='jazzy';

  // Compute raw span and pad/loop to at least 2 full 4/4 bars (so short 3-4 note tunes still groove nicely)
  const rawEnd=melody.notes.reduce((m,n)=>Math.max(m,n.tick+n.ticks),0);
  const rawBars=Math.max(1,Math.ceil(rawEnd/BAR_TICKS));
  const reps=rawBars<2?2:1;
  const bars=rawBars*reps;
  const totalSec=bars*barSec;

  const looped=[];
  for(let r=0;r<reps;r++){
    const off=r*rawBars*BAR_TICKS;
    melody.notes.forEach((n,idx)=>{
      looped.push({step:n.step,midi:n.midi,tick:n.tick+off,ticks:n.ticks,idx});
    });
  }

  const chords=pickChords(looped,bars);
  const events=[];
  const melodyMidis=melody.notes.map(n=>n.midi);

  // 1. Exact child melody notes
  for(const n of looped){
    const t=tickToSec(n.tick,secPerTick,swing);
    const dur=Math.max(.12,n.ticks*secPerTick*.92);
    events.push({t,bar:Math.floor(n.tick/BAR_TICKS),voice:'melody',midis:[n.midi],step:n.step,dur,vel:.88,idx:n.idx});
  }

  // 2. Style-specific backing per bar (low register so melody stays clear & sparkling on top)
  const rootMidi=stepToMidi(fam,0);
  const bassShift=rootMidi>=68?-24:-12;
  const chordShift=rootMidi>=68?-12:0;
  const chordMidi=(st,sh)=>stepToMidi(fam,st)+sh;

  for(let b=0;b<bars;b++){
    const bTick=b*BAR_TICKS;
    const ch=CHORDS[chords[b]];
    const nextCh=CHORDS[chords[(b+1)%bars]];

    if(style==='jazzy'){
      // Soft 7th chords on beats 2 & 4 (ticks 12 and 36)
      const chNotes=ch.seventh.map(st=>chordMidi(st,chordShift));
      [12,36].forEach(off=>{
        events.push({t:tickToSec(bTick+off,secPerTick,true),bar:b,voice:'jazzChord',midis:chNotes,dur:10*secPerTick,vel:.36});
      });
      // Walking bass in quarters (root, 3rd, 5th, approach to next root)
      const walkSteps=[ch.root,ch.triad[1],ch.triad[2],nextCh.root+(nextCh.root>ch.root?-1:1)];
      walkSteps.forEach((st,q)=>{
        events.push({t:tickToSec(bTick+q*12,secPerTick,false),bar:b,voice:'bass',midis:[chordMidi(st,bassShift)],dur:10.5*secPerTick,vel:.52});
      });
      // Brushed kit: soft kick on 1 & 3, swung brush ticks on beats & off-beat eighths
      [0,24].forEach(off=>events.push({t:tickToSec(bTick+off,secPerTick,false),bar:b,voice:'kick',midis:[36],dur:.12,vel:.34}));
      [0,12,18,24,36,42].forEach(off=>events.push({t:tickToSec(bTick+off,secPerTick,true),bar:b,voice:'brush',midis:[60],dur:.05,vel:off%12?0.24:0.18}));
    }else if(style==='classical'){
      // Gentle Alberti-style broken-chord arpeggios in eighths (low-high-mid-high)
      const [lo,mid,hi]=ch.triad.map(st=>chordMidi(st,chordShift));
      const pat=[lo,hi,mid,hi,lo,hi,mid,hi];
      pat.forEach((m,e)=>{
        events.push({t:tickToSec(bTick+e*6,secPerTick,false),bar:b,voice:'arp',midis:[m],dur:5.5*secPerTick,vel:e%4===0?.34:.24});
      });
      // Sustained warm bass root per bar (two half notes for gentle breath)
      [0,24].forEach(off=>{
        events.push({t:tickToSec(bTick+off,secPerTick,false),bar:b,voice:'bass',midis:[chordMidi(ch.root,bassShift)],dur:22*secPerTick,vel:.38});
      });
    }else{
      // Rocky: driving eighth-note bass roots, power-chord hits, kick 1&3, snare 2&4, hats on eighths
      const rootM=chordMidi(ch.root,bassShift);
      const fifthM=chordMidi(ch.triad[2],chordShift);
      const pow=[chordMidi(ch.root,chordShift),fifthM];
      [0,12,24,36].forEach(off=>{
        events.push({t:tickToSec(bTick+off,secPerTick,false),bar:b,voice:'rockChord',midis:pow,dur:8*secPerTick,vel:.38});
      });
      for(let e=0;e<8;e++){
        events.push({t:tickToSec(bTick+e*6,secPerTick,false),bar:b,voice:'bass',midis:[e===7?chordMidi(nextCh.root,bassShift):rootM],dur:4.8*secPerTick,vel:e%2===0?.55:.42});
        events.push({t:tickToSec(bTick+e*6,secPerTick,false),bar:b,voice:'hat',midis:[60],dur:.035,vel:e%2===0?.24:.15});
      }
      [0,24].forEach(off=>events.push({t:tickToSec(bTick+off,secPerTick,false),bar:b,voice:'kick',midis:[36],dur:.14,vel:.52}));
      [12,36].forEach(off=>events.push({t:tickToSec(bTick+off,secPerTick,false),bar:b,voice:'snare',midis:[40],dur:.1,vel:.42}));
    }
  }

  events.sort((a,b)=>a.t-b.t);
  return {style,fam,bpm,barSec,bars,totalSec,chords,events,melodyMidis};
}

// ---- Tone.js band instruments (lazy, routed into ToneVoices.bus()) ----
let bandSynths=null,bandBus=null;
function ensureSynths(){
  const TV=W.ToneVoices;
  if(!TV||typeof TV.bus!=='function'||typeof TV.tone!=='function')return null;
  const bus=TV.bus(),T=TV.tone();
  if(!bus||!T)return null;
  if(bandSynths&&bandBus===bus)return bandSynths;
  try{
    const hpBrush=new T.Filter({type:'highpass',frequency:4200,rolloff:-12}).connect(bus);
    const hpSnare=new T.Filter({type:'bandpass',frequency:1800,Q:.9}).connect(bus);
    bandSynths={
      bass:new T.MonoSynth({volume:-10,oscillator:{type:'triangle'},filter:{type:'lowpass',frequency:520,Q:1},
        envelope:{attack:.01,decay:.2,sustain:.55,release:.18},filterEnvelope:{attack:.01,decay:.15,sustain:.4,release:.15,baseFrequency:140,octaves:1.6}}).connect(bus),
      jazzChord:new T.PolySynth(T.Synth,{maxPolyphony:6,volume:-15,oscillator:{type:'triangle'},
        envelope:{attack:.015,decay:.28,sustain:.25,release:.25}}).connect(bus),
      arp:new T.PolySynth(T.Synth,{maxPolyphony:6,volume:-16,oscillator:{type:'triangle'},
        envelope:{attack:.008,decay:.22,sustain:.15,release:.22}}).connect(bus),
      rockChord:new T.PolySynth(T.Synth,{maxPolyphony:6,volume:-14,oscillator:{type:'sawtooth'},
        envelope:{attack:.006,decay:.18,sustain:.2,release:.14}}).connect(new T.Filter({type:'lowpass',frequency:2200,rolloff:-12}).connect(bus)),
      kick:new T.MembraneSynth({volume:-9,pitchDecay:.035,octaves:4,oscillator:{type:'sine'},
        envelope:{attack:.002,decay:.16,sustain:0,release:.08}}).connect(bus),
      snare:new T.NoiseSynth({volume:-14,noise:{type:'white'},envelope:{attack:.002,decay:.09,sustain:0,release:.04}}).connect(hpSnare),
      brush:new T.NoiseSynth({volume:-20,noise:{type:'pink'},envelope:{attack:.004,decay:.045,sustain:0,release:.02}}).connect(hpBrush),
      hat:new T.NoiseSynth({volume:-18,noise:{type:'white'},envelope:{attack:.001,decay:.03,sustain:0,release:.015}}).connect(hpBrush)
    };
    bandBus=bus;
    return bandSynths;
  }catch(e){return null}
}

// ---- Clean Web Audio fallback for backing voices when Tone.js isn't ready (?notone=1 or offline load failure) ----
function fallbackVoice(ev,when,volScale){
  const c=W.Sound&&W.Sound.ctx;if(!c)return null;
  const t0=Math.max(when||0,c.currentTime+.005);
  try{
    if(ev.voice==='kick'||ev.voice==='snare'||ev.voice==='brush'||ev.voice==='hat'){
      const o=c.createOscillator(),g=c.createGain();
      o.type=ev.voice==='kick'?'sine':'triangle';
      const f0=ev.voice==='kick'?110:ev.voice==='snare'?240:900;
      o.frequency.setValueAtTime(f0,t0);
      if(ev.voice==='kick')o.frequency.exponentialRampToValueAtTime(42,t0+.11);
      g.gain.setValueAtTime(Math.max(.001,ev.vel*volScale*.22),t0);
      g.gain.exponentialRampToValueAtTime(.0005,t0+Math.max(.04,ev.dur));
      o.connect(g);g.connect((W.Sound&&W.Sound.out)||c.destination);o.start(t0);o.stop(t0+Math.max(.05,ev.dur)+.02);
      return {stop(){try{o.stop()}catch(_){}}};
    }
    const nodes=[];
    for(const m of ev.midis){
      const o=c.createOscillator(),g=c.createGain();
      o.type=ev.voice==='rockChord'?'sawtooth':'triangle';
      o.frequency.setValueAtTime(midiToFreq(m),t0);
      const peak=Math.max(.001,ev.vel*volScale*(ev.voice==='bass'?.18:.09));
      g.gain.setValueAtTime(.0005,t0);
      g.gain.linearRampToValueAtTime(peak,t0+.012);
      g.gain.exponentialRampToValueAtTime(.0005,t0+Math.max(.08,ev.dur));
      o.connect(g);g.connect((W.Sound&&W.Sound.out)||c.destination);o.start(t0);o.stop(t0+Math.max(.09,ev.dur)+.02);
      nodes.push(o);
    }
    return {stop(){nodes.forEach(o=>{try{o.stop()}catch(_){}})}};
  }catch(e){return null}
}

function melodyVoiceFor(style){
  const active=(W.SongJar&&W.SongJar.activeVoice)?W.SongJar.activeVoice().id:'natural';
  if(style==='classical')return active==='natural'?'natural':'flute';
  if(style==='rocky')return 'marimba';
  return active==='natural'?'flute':active; // Jazzy: child's voice or Soft Flute
}

function musicAllowed(){
  if(W.Music&&typeof W.Music.enabled==='function'&&!W.Music.enabled())return false;
  return true;
}
function quietScale(){
  try{
    const st=W.__echo&&W.__echo.state;
    return st&&st.musicQuiet?0.45:1;
  }catch(e){return 1}
}

// ---- Playback controller with smooth next-bar style switching ----
let cur=null; // {tok, melody, style, plan, seqH, switchTm, endTm, opts, t0, pendingStyle}
let TOK=0;

function triggerEvent(ev,when,style,fam,vScale){
  if(!musicAllowed())return null;
  if(ev.voice==='melody'){
    const mv=melodyVoiceFor(style);
    if(mv==='natural'&&W.EchoBack&&typeof W.EchoBack.playNote==='function'){
      return W.EchoBack.playNote(fam,ev.step,{midi:ev.midis[0],vol:.88*vScale,when});
    }
    if(W.Music&&typeof W.Music.synthNote==='function'){
      return W.Music.synthNote(mv,ev.midis[0],{dur:ev.dur,vol:.75*vScale,when});
    }
    return fallbackVoice(ev,when,vScale);
  }
  const syn=ensureSynths();
  const c=W.Sound&&W.Sound.ctx;
  if(!syn||!c)return fallbackVoice(ev,when,vScale);
  const t0=Math.max(when||0,c.currentTime+.005);
  const vel=Math.max(.05,Math.min(1,ev.vel*vScale));
  try{
    if(ev.voice==='bass'){
      syn.bass.triggerAttackRelease(midiToFreq(ev.midis[0]),ev.dur,t0,vel);
    }else if(ev.voice==='jazzChord'||ev.voice==='arp'||ev.voice==='rockChord'){
      syn[ev.voice].triggerAttackRelease(ev.midis.map(midiToFreq),ev.dur,t0,vel);
    }else if(ev.voice==='kick'){
      syn.kick.triggerAttackRelease('C2',ev.dur,t0,vel);
    }else if(ev.voice==='snare'||ev.voice==='brush'||ev.voice==='hat'){
      syn[ev.voice].triggerAttackRelease(ev.dur,t0,vel);
    }
    return null;
  }catch(e){return fallbackVoice(ev,when,vScale)}
}

function scheduleFrom(state,plan,startBar,leadOverride){
  const tok=state.tok;
  const vScale=quietScale()*(state.opts&&state.opts.vol>0?Math.min(1,state.opts.vol):1);   // Wave 5.2: opts.vol (My music plays softly under a game)
  const barOffsetSec=startBar*plan.barSec;
  const remaining=plan.events.filter(e=>e.bar>=startBar);
  const evList=remaining.map(ev=>({
    t:Math.max(0,ev.t-barOffsetSec),
    fn:when=>{
      if(tok!==TOK||!cur||cur.tok!==tok)return null;
      const h=triggerEvent(ev,when,plan.style,plan.fam,vScale);
      if(ev.voice==='melody'&&state.opts&&state.opts.onNote){
        const fire=()=>{if(tok===TOK&&cur&&cur.tok===tok)state.opts.onNote(ev)};
        if(W.Music&&W.Music.cue)W.Music.cue(when,fire);else fire();
      }
      if(ev.voice==='kick'&&state.opts&&state.opts.onBeat){
        const fire=()=>{if(tok===TOK&&cur&&cur.tok===tok)state.opts.onBeat(ev)};
        if(W.Music&&W.Music.cue)W.Music.cue(when,fire);else fire();
      }
      return h;
    }
  }));
  const remSec=Math.max(.1,plan.totalSec-barOffsetSec);
  if(W.Music&&typeof W.Music.seq==='function'){
    state.seqH=W.Music.seq(evList,{lead:leadOverride!=null?leadOverride:.08});
    state.t0=state.seqH?state.seqH.t0:(W.Sound&&W.Sound.ctx?W.Sound.ctx.currentTime+.08:0);
    state.startBar=startBar;
  }else{
    state.seqH=null;
    state.t0=0;
    state.startBar=startBar;
    evList.forEach(e=>setTimeout(()=>{if(tok===TOK&&cur&&cur.tok===tok)e.fn(null)},e.t*1000));
  }
  clearTimeout(state.endTm);
  state.endTm=setTimeout(()=>{
    if(tok!==TOK||!cur||cur.tok!==tok)return;
    const opts=state.opts||{};
    if(opts.loop){
      const nextStyle=state.pendingStyle||state.style;
      state.pendingStyle=null;
      state.style=nextStyle;
      const nextPlan=bandPlan(state.melody,nextStyle);
      state.plan=nextPlan;
      if(opts.onStyle)opts.onStyle(nextStyle);
      scheduleFrom(state,nextPlan,0,.04);
    }else{
      const done=opts.onEnd;
      stop();
      if(done)done();
    }
  },Math.round((remSec+.25)*1000));
}

function stop(){
  TOK++;
  if(cur){
    clearTimeout(cur.switchTm);
    clearTimeout(cur.endTm);
    if(cur.seqH&&typeof cur.seqH.stop==='function'){try{cur.seqH.stop()}catch(_){}}
    const onStop=cur.opts&&cur.opts.onStop;
    cur=null;
    if(bandSynths){
      ['jazzChord','arp','rockChord'].forEach(k=>{try{bandSynths[k].releaseAll()}catch(_){}});
      try{bandSynths.bass.triggerRelease()}catch(_){}
    }
    if(onStop)try{onStop()}catch(_){}
  }
}

function play(melody,styleId,opts){
  opts=opts||{};
  const style=STYLE_MAP[styleId]?styleId:'jazzy';
  // Remember child's chosen style across Echoes
  try{if(W.__echo&&W.__echo.state){W.__echo.state.bandStyle=style;if(W.__echo.save)W.__echo.save()}}catch(_){}
  // Ensure ToneVoices starts on this user gesture if available
  if(W.ToneVoices){
    if(W.ToneVoices.state==='idle'&&typeof W.ToneVoices.load==='function')W.ToneVoices.load();
    if(typeof W.ToneVoices.start==='function')W.ToneVoices.start();
  }
  const plan=bandPlan(melody,style);
  if(!plan)return null;

  // If already playing the same melody with a different style, switch smoothly on the next bar!
  if(cur&&opts.smoothSwitch!==false&&sameMelody(cur.melody,melody)&&cur.style!==style){
    return switchStyle(style);
  }
  stop();
  const tok=++TOK;
  cur={tok,melody,style,plan,seqH:null,switchTm:null,endTm:null,opts,t0:0,startBar:0,pendingStyle:null};
  if(opts.onStyle)opts.onStyle(style);
  scheduleFrom(cur,plan,0,.08);
  return {style,plan,stop};
}

function sameMelody(a,b){
  if(!a||!b||a.fam!==b.fam||a.notes.length!==b.notes.length)return false;
  for(let i=0;i<a.notes.length;i++)if(a.notes[i].midi!==b.notes[i].midi)return false;
  return true;
}

// Smoothly switch to newStyle on the next bar line (zero overlap / zero runaway timers)
function switchStyle(newStyle){
  if(!cur||!STYLE_MAP[newStyle])return null;
  const state=cur;
  const tok=state.tok;
  try{if(W.__echo&&W.__echo.state){W.__echo.state.bandStyle=newStyle;if(W.__echo.save)W.__echo.save()}}catch(_){}
  const c=W.Sound&&W.Sound.ctx;
  const elapsed=c&&state.t0?Math.max(0,c.currentTime-state.t0):0;
  const curBarInRun=Math.floor(elapsed/state.plan.barSec);
  const nextBar=state.startBar+curBarInRun+1;
  const waitSec=Math.max(0,(curBarInRun+1)*state.plan.barSec-elapsed);

  state.pendingStyle=newStyle;
  if(state.opts&&state.opts.onStyle)state.opts.onStyle(newStyle);
  clearTimeout(state.switchTm);

  if(nextBar>=state.plan.bars){
    // On the last bar: if looping, the end handler picks up pendingStyle; otherwise restart immediately on next bar
    state.switchTm=setTimeout(()=>{
      if(tok!==TOK||!cur||cur.tok!==tok)return;
      if(state.seqH&&state.seqH.stop){try{state.seqH.stop()}catch(_){}}
      state.style=newStyle;state.pendingStyle=null;
      const np=bandPlan(state.melody,newStyle);state.plan=np;
      scheduleFrom(state,np,0,.03);
    },Math.max(20,Math.round(waitSec*1000)));
  }else{
    state.switchTm=setTimeout(()=>{
      if(tok!==TOK||!cur||cur.tok!==tok)return;
      if(state.seqH&&state.seqH.stop){try{state.seqH.stop()}catch(_){}}
      state.style=newStyle;state.pendingStyle=null;
      const np=bandPlan(state.melody,newStyle);state.plan=np;
      scheduleFrom(state,np,nextBar,.03);
    },Math.max(20,Math.round((waitSec-.04)*1000)));
  }
  return {style:newStyle,plan:bandPlan(state.melody,newStyle),stop};
}

function status(){
  return cur?{playing:true,style:cur.pendingStyle||cur.style,bars:cur.plan.bars,bpm:cur.plan.bpm}: {playing:false,style:null};
}

const BJ={STYLES,bandPlan,fromEib,fromSteps,play,switchStyle,stop,status,_pure:{stepToMidi,pickChords,bandPlan,fromEib,fromSteps}};
W.BandJam=BJ;
if(typeof module!=='undefined')module.exports=BJ;
})(typeof window!=='undefined'?window:globalThis);
