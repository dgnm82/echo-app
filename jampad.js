// Project Echo — 12-Pad Jam Pad (Live Loop Station)
// Two-zone portrait live looper: 3x4 12-pad loop grid + live playable instrument deck.
// All audio synthesizes via ToneVoices.bus() (vendored Tone.js 15.1.22) with a Web Audio fallback.
// Zero external audio files, invisible 1/16th quantization, and cross-Echo localStorage persistence.
(function(W){
const KEY='echo-jampad-v1';
const SLOTS=12;
const BEAT_TICKS=4;     // 4 sixteenth-notes per beat
const BAR_TICKS=16;     // 4 beats per bar
const LOOP_TICKS=32;    // 2 bars = 8 beats = 32 ticks
const TEMPOS=[
  {bpm:85,  label:'Slow',   icon:'🐢'},
  {bpm:100, label:'Cozy',   icon:'☀️'},
  {bpm:118, label:'Bouncy', icon:'⚡'}
];

// Major pentatonic across 2 octaves (diatonic steps: do, re, mi, sol, la, do', re', mi')
// Scale-locked so every combination of Deep Sub Bass + melody + drums sounds harmonious.
const NOTE_STEPS=[0,1,2,4,5,7,8,9];
const NOTE_LABELS=['Do','Re','Mi','Sol','La',"Do'","Re'","Mi'"];
const NOTE_COLORS=['#FF7B89','#FF9E64','#FFD166','#6EE7B7','#5CC8FF','#8B9BFF','#C084FC','#F472B6'];
const DO_MIDI={slyte:62,twitchel:65,whimber:70};
const SCALE=[0,2,4,5,7,9,11];

const INSTRUMENTS=[
  // Starter 6 (always free from day 1)
  {id:'cozy_kit',    name:'Cozy Kit',short:'Drums',      icon:'🥁', type:'drums',  starter:true, color:'#FF7B6B', glow:'rgba(255,123,107,.55)',
    pads:[{id:0,label:'Kick',icon:'🪘',color:'#FF7B6B'},{id:1,label:'Snare',icon:'🥁',color:'#FFB35C'},{id:2,label:'Hi-Hat',icon:'✨',color:'#5CC8FF'},{id:3,label:'Clap',icon:'👏',color:'#C084FC'}]},
  {id:'sub_bass',    name:'Deep Sub Bass',short:'Bass', icon:'🎸', type:'melody', starter:true, color:'#8B6BFF', glow:'rgba(139,107,255,.55)', octaveShift:-2},
  {id:'natural',     name:'Echo',short:'Echo',          icon:'🎵', type:'melody', starter:true, color:'#FFB84D', glow:'rgba(255,184,77,.55)',  octaveShift:0},
  {id:'musicbox',    name:'Music Box',short:'Box',     icon:'✨', type:'melody', starter:true, color:'#5CC8FF', glow:'rgba(92,200,255,.55)',  octaveShift:0},
  {id:'marimba',     name:'Marimba',short:'Marimba',       icon:'🪵', type:'melody', starter:true, color:'#F59E42', glow:'rgba(245,158,66,.55)',  octaveShift:0},
  {id:'flute',       name:'Flute',short:'Flute',         icon:'🍃', type:'melody', starter:true, color:'#52D69A', glow:'rgba(82,214,154,.55)',  octaveShift:0},
  // Bonus 7 (unlocked via Phase 1 game milestones in SongJar)
  {id:'bouncy_beat', name:'Bouncy Beat',short:'Bouncy',   icon:'🪘', type:'drums',  starter:false, color:'#FF964F', glow:'rgba(255,150,79,.55)',
    pads:[{id:0,label:'Boom',icon:'🟠',color:'#FF8A4C'},{id:1,label:'Pop',icon:'🫧',color:'#F472B6'},{id:2,label:'Shaker',icon:'🌾',color:'#FACC15'},{id:3,label:'Wood',icon:'🪵',color:'#4ADE80'}]},
  {id:'funky_clav',  name:'Funky Clav',short:'Clav',    icon:'🎹', type:'melody', starter:false, color:'#F065B8', glow:'rgba(240,101,184,.55)', octaveShift:0},
  {id:'kalimba',     name:'Kalimba',short:'Kalimba',       icon:'🌴', type:'melody', starter:false, color:'#3EC7B8', glow:'rgba(62,199,184,.55)',  octaveShift:0},
  {id:'steel_drum',  name:'Steel Drum',short:'Steel',    icon:'🏝️', type:'melody', starter:false, color:'#38BDF8', glow:'rgba(56,189,248,.55)',  octaveShift:0},
  {id:'space_pad',   name:'Space Pad',short:'Space',     icon:'🌌', type:'melody', starter:false, color:'#A78BFA', glow:'rgba(167,139,250,.55)', octaveShift:0},
  {id:'synth_lead',  name:'Synth Lead',short:'Lead',    icon:'⚡', type:'melody', starter:false, color:'#FACC15', glow:'rgba(250,204,21,.55)',  octaveShift:0},
  {id:'kit_808',     name:'808 Kit',short:'808',       icon:'🔊', type:'drums',  starter:false, color:'#F43F5E', glow:'rgba(244,63,94,.55)',
    pads:[{id:0,label:'808 Boom',icon:'💥',color:'#F43F5E'},{id:1,label:'Snare',icon:'⚡',color:'#FB923C'},{id:2,label:'Tight Hat',icon:'💫',color:'#38BDF8'},{id:3,label:'Cowbell',icon:'🔔',color:'#A78BFA'}]}
];
const INST_MAP=Object.fromEntries(INSTRUMENTS.map(x=>[x.id,x]));
const STARTER_IDS=INSTRUMENTS.filter(x=>x.starter).map(x=>x.id);

function instById(id){return INST_MAP[id]||INSTRUMENTS[0]}

function unlockedInstruments(){
  const bonus=new Set(W.SongJar&&W.SongJar.jamUnlocks?W.SongJar.jamUnlocks():[]);
  return INSTRUMENTS.filter(x=>x.starter||bonus.has(x.id));
}

function stepToMidi(fam,step,octShift){
  const root=DO_MIDI[fam]||65;
  const oct=Math.floor(step/7),deg=((step%7)+7)%7;
  return root+(oct+(octShift||0))*12+SCALE[deg];
}
function midiToFreq(m){return 440*Math.pow(2,((m||60)-69)/12)}

// ---- Persistence (echo-jampad-v1, survives reloads & farewell -> new Echo)
function emptyTrack(){return null}
function emptyState(){
  return {v:1,bpm:100,selectedInst:'cozy_kit',tracks:Array.from({length:SLOTS},emptyTrack)};
}
function normTrack(t){
  if(!t||typeof t!=='object'||!INST_MAP[t.inst]||!Array.isArray(t.events))return null;
  const events=[];
  const seen=new Set();
  for(const ev of t.events){
    if(!ev||typeof ev!=='object')continue;
    const tick=((ev.tick|0)%LOOP_TICKS+LOOP_TICKS)%LOOP_TICKS;
    const note=Math.max(0,Math.min(7,ev.note|0));
    const k=tick+':'+note;
    if(!seen.has(k)){seen.add(k);events.push({tick,note})}
  }
  if(!events.length)return null;
  events.sort((a,b)=>a.tick-b.tick||a.note-b.note);
  return {inst:t.inst,muted:!!t.muted,events};
}
function repair(raw){
  if(!raw||typeof raw!=='object')return emptyState();
  const bpm=[85,100,118].includes(+raw.bpm)?+raw.bpm:100;
  const unlocked=new Set(unlockedInstruments().map(x=>x.id));
  const selectedInst=unlocked.has(raw.selectedInst)?raw.selectedInst:'cozy_kit';
  const tracks=Array.from({length:SLOTS},(_,i)=>Array.isArray(raw.tracks)?normTrack(raw.tracks[i]):null);
  return {v:1,bpm,selectedInst,tracks};
}
function storage(){try{return W.localStorage}catch(e){return null}}
function load(){
  const st=storage();let raw=null;
  try{raw=st?JSON.parse(st.getItem(KEY)||'null'):null}catch(e){}
  return repair(raw);
}
function save(data){
  const clean=repair(data);
  const st=storage();
  try{if(st)st.setItem(KEY,JSON.stringify(clean));return true}catch(e){return false}
}
function clearStorage(){
  const st=storage();
  try{if(st)st.removeItem(KEY)}catch(e){}
}

// ---- Audio Engine (ToneVoices.bus() + Web Audio fallback)
const synthCache={tone:null,bus:null,nodes:{}};

function getCtx(){
  if(W.Sound&&W.Sound.ctx)return W.Sound.ctx;
  return null;
}

function ensureAudioReady(){
  if(W.Sound&&typeof W.Sound.unlock==='function'){try{W.Sound.unlock()}catch(e){}}
  if(W.ToneVoices){
    try{
      if(W.ToneVoices.state==='idle')W.ToneVoices.load();
      if(W.ToneVoices.state==='ready')W.ToneVoices.start();
    }catch(e){}
  }
}

function ensureToneNodes(){
  if(!W.ToneVoices||W.ToneVoices.state!=='ready')return null;
  const T=W.ToneVoices.tone&&W.ToneVoices.tone();
  const bus=W.ToneVoices.bus&&W.ToneVoices.bus();
  if(!T||!bus)return null;
  if(synthCache.tone===T&&synthCache.bus===bus&&synthCache.nodes.sub_bass)return synthCache.nodes;
  const N={};
  try{
    N.sub_bass=new T.PolySynth(T.Synth,{maxPolyphony:4,volume:-7,
      oscillator:{type:'triangle'},
      envelope:{attack:.012,decay:.32,sustain:.35,release:.22}}).connect(bus);
    N.funky_clav=new T.PolySynth(T.FMSynth,{maxPolyphony:6,volume:-9,
      harmonicity:2,modulationIndex:4.5,
      oscillator:{type:'sawtooth'},modulation:{type:'square'},
      envelope:{attack:.003,decay:.24,sustain:.05,release:.12},
      modulationEnvelope:{attack:.002,decay:.12,sustain:0,release:.08}}).connect(bus);
    N.kalimba=new T.PolySynth(T.FMSynth,{maxPolyphony:6,volume:-7,
      harmonicity:3.5,modulationIndex:2.2,
      oscillator:{type:'sine'},modulation:{type:'sine'},
      envelope:{attack:.002,decay:.55,sustain:0,release:.28},
      modulationEnvelope:{attack:.001,decay:.08,sustain:0,release:.08}}).connect(bus);
    N.steel_drum=new T.PolySynth(T.FMSynth,{maxPolyphony:6,volume:-8,
      harmonicity:2.01,modulationIndex:3.4,
      oscillator:{type:'sine'},modulation:{type:'triangle'},
      envelope:{attack:.003,decay:.45,sustain:.04,release:.24},
      modulationEnvelope:{attack:.002,decay:.14,sustain:0,release:.1}}).connect(bus);
    N.space_pad=new T.PolySynth(T.Synth,{maxPolyphony:6,volume:-11,
      oscillator:{type:'sine'},
      envelope:{attack:.14,decay:.35,sustain:.55,release:.65}}).connect(bus);
    N.synth_lead=new T.PolySynth(T.Synth,{maxPolyphony:6,volume:-10,
      oscillator:{type:'triangle'},
      envelope:{attack:.01,decay:.22,sustain:.35,release:.2}}).connect(bus);

    N.kick=new T.MembraneSynth({volume:-5,pitchDecay:.045,octaves:5,envelope:{attack:.002,decay:.28,sustain:0,release:.08}}).connect(bus);
    N.kick808=new T.MembraneSynth({volume:-4,pitchDecay:.06,octaves:6,envelope:{attack:.002,decay:.5,sustain:.04,release:.18}}).connect(bus);
    N.snare=new T.NoiseSynth({volume:-11,noise:{type:'white'},envelope:{attack:.002,decay:.15,sustain:0,release:.05}}).connect(bus);
    N.hat=new T.NoiseSynth({volume:-16,noise:{type:'white'},envelope:{attack:.001,decay:.045,sustain:0,release:.02}}).connect(bus);
    N.clap=new T.NoiseSynth({volume:-12,noise:{type:'pink'},envelope:{attack:.004,decay:.13,sustain:0,release:.06}}).connect(bus);
    N.perc=new T.MembraneSynth({volume:-9,pitchDecay:.02,octaves:2.2,envelope:{attack:.002,decay:.11,sustain:0,release:.04}}).connect(bus);
    N.wood=new T.Synth({volume:-11,oscillator:{type:'sine'},envelope:{attack:.001,decay:.055,sustain:0,release:.03}}).connect(bus);
    synthCache.tone=T;synthCache.bus=bus;synthCache.nodes=N;
    return N;
  }catch(e){return null}
}

// Web Audio fallback primitives (zero external audio files, works offline & ?notone=1)
function waOsc(freq,dur,type,vol,when,slideTo){
  const c=getCtx();if(!c)return;
  try{
    const t=Math.max(when||0,c.currentTime+.004);
    const o=c.createOscillator(),g=c.createGain();
    o.type=type||'sine';
    o.frequency.setValueAtTime(freq,t);
    if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo),t+Math.min(dur,.14));
    g.gain.setValueAtTime(0.0001,t);
    g.gain.linearRampToValueAtTime(vol||.22,t+.006);
    g.gain.exponentialRampToValueAtTime(0.0001,t+Math.max(.04,dur));
    o.connect(g);g.connect(c.destination);
    o.start(t);o.stop(t+Math.max(.05,dur)+.02);
  }catch(e){}
}
function waNoise(dur,vol,hpFreq,when){
  const c=getCtx();if(!c)return;
  try{
    const t=Math.max(when||0,c.currentTime+.004);
    const len=Math.max(256,Math.floor(c.sampleRate*dur));
    const buf=c.createBuffer(1,len,c.sampleRate);
    const d=buf.getChannelData(0);
    for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/(len*.35));
    const src=c.createBufferSource();src.buffer=buf;
    const f=c.createBiquadFilter();f.type=hpFreq>2500?'highpass':'bandpass';f.frequency.value=hpFreq||1800;
    const g=c.createGain();g.gain.setValueAtTime(vol||.18,t);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    src.connect(f);f.connect(g);g.connect(c.destination);
    src.start(t);
  }catch(e){}
}

function playWoodblock(accent,when){
  const N=ensureToneNodes();
  const f=accent?1180:840;
  if(N&&N.wood){
    try{N.wood.triggerAttackRelease(f,'32n',when||undefined,accent?.65:.4);return}catch(e){}
  }
  waOsc(f,.06,'sine',accent?.22:.14,when);
}

function triggerDrum(kitId,padIdx,when,gainScale){
  const N=ensureToneNodes();
  const sc=gainScale!=null?gainScale:1;
  const t=when||undefined;
  if(N){
    try{
      if(kitId==='cozy_kit'){
        if(padIdx===0){N.kick.triggerAttackRelease('C2','8n',t,.85*sc);return}
        if(padIdx===1){N.snare.triggerAttackRelease('16n',t,.75*sc);N.perc.triggerAttackRelease('D3','32n',t,.35*sc);return}
        if(padIdx===2){N.hat.triggerAttackRelease('32n',t,.6*sc);return}
        if(padIdx===3){N.clap.triggerAttackRelease('16n',t,.8*sc);return}
      }else if(kitId==='bouncy_beat'){
        if(padIdx===0){N.kick.triggerAttackRelease('E2','8n',t,.85*sc);return}
        if(padIdx===1){N.perc.triggerAttackRelease('G4','32n',t,.85*sc);return}
        if(padIdx===2){N.hat.triggerAttackRelease('16n',t,.55*sc);return}
        if(padIdx===3){N.wood.triggerAttackRelease(980,'32n',t,.8*sc);return}
      }else if(kitId==='kit_808'){
        if(padIdx===0){N.kick808.triggerAttackRelease('C1','4n',t,.92*sc);return}
        if(padIdx===1){N.snare.triggerAttackRelease('16n',t,.85*sc);N.perc.triggerAttackRelease('F3','32n',t,.4*sc);return}
        if(padIdx===2){N.hat.triggerAttackRelease('32n',t,.65*sc);return}
        if(padIdx===3){N.wood.triggerAttackRelease(560,'16n',t,.85*sc);N.wood.triggerAttackRelease(845,'32n',t,.45*sc);return}
      }
    }catch(e){}
  }
  if(padIdx===0)waOsc(kitId==='kit_808'?110:150,kitId==='kit_808'?.38:.2,'sine',.32*sc,when,kitId==='kit_808'?38:48);
  else if(padIdx===1){waNoise(.13,.2*sc,1800,when);waOsc(kitId==='bouncy_beat'?420:210,.08,'triangle',.16*sc,when)}
  else if(padIdx===2)waNoise(.05,.14*sc,5200,when);
  else if(kitId==='bouncy_beat'||kitId==='kit_808')waOsc(kitId==='kit_808'?560:920,.08,'square',.14*sc,when);
  else waNoise(.11,.18*sc,1400,when);
}

function triggerMelody(instId,padIdx,fam,when,gainScale){
  const inst=instById(instId);
  const step=NOTE_STEPS[Math.max(0,Math.min(NOTE_STEPS.length-1,padIdx|0))];
  const midi=stepToMidi(fam||'twitchel',step,inst.octaveShift||0);
  const sc=gainScale!=null?gainScale:1;

  if(instId==='natural'){
    if(W.EchoBack&&typeof W.EchoBack.playNote==='function'){
      try{W.EchoBack.playNote(fam||'twitchel',step,{vol:.58*sc,when,voice:'natural'});return}catch(e){}
    }
    if(W.Music&&W.Music.synthNote){
      try{W.Music.synthNote('marimba',midi,{vol:.45*sc,when,dur:.35});return}catch(e){}
    }
  }
  if(instId==='musicbox'||instId==='marimba'||instId==='flute'){
    if(W.ToneVoices&&W.ToneVoices.state==='ready'){
      const h=W.ToneVoices.synthNote(instId,midi,{vol:.48*sc,when,dur:instId==='flute'?.42:.5});
      if(h)return;
    }
    if(W.Music&&W.Music.synthNote){
      const h=W.Music.synthNote(instId,midi,{vol:.45*sc,when,dur:.42});
      if(h)return;
    }
  }

  const N=ensureToneNodes();
  const freq=midiToFreq(midi);
  if(N&&N[instId]){
    try{
      const dur=instId==='space_pad'?.65:instId==='sub_bass'?.38:.3;
      N[instId].triggerAttackRelease(freq,dur,when||undefined,Math.min(.9,.7*sc));
      return;
    }catch(e){}
  }
  const type=instId==='sub_bass'?'triangle':instId==='funky_clav'?'sawtooth':instId==='synth_lead'?'triangle':'sine';
  waOsc(freq,instId==='space_pad'?.55:.28,type,.22*sc,when);
}

function triggerSound(instId,padIdx,fam,when,gainScale){
  const inst=instById(instId);
  if(inst.type==='drums')triggerDrum(inst.id,padIdx,when,gainScale);
  else triggerMelody(inst.id,padIdx,fam,when,gainScale);
}

// ---- Active Session Controller
let cur=null;

function stop(){
  if(!cur)return;
  const s=cur;cur=null;
  s.alive=false;
  if(s.schedTimer)clearInterval(s.schedTimer);
  if(s.clearAllTm)clearTimeout(s.clearAllTm);
  if(s.lpTm)clearTimeout(s.lpTm);
  s.uiTimers.forEach(t=>clearTimeout(t));
  s.uiTimers.length=0;
  ['jp-tempo','jp-play'].forEach(id=>{const el=document.getElementById(id);if(el)el.remove()});
  if(s.root&&s.root.parentNode)s.root.remove();
}

function start(api){
  stop();
  api=api||{};
  const gs=api.gs;if(!gs)return;
  const fam=api.fam||'twitchel';
  const lowfx=!!api.lowfx;
  const data=load();
  const avail=unlockedInstruments();
  if(api.initialInst&&avail.some(x=>x.id===api.initialInst)){
    data.selectedInst=api.initialInst;
    save(data);
  }else if(!avail.some(x=>x.id===data.selectedInst)){
    data.selectedInst=avail[0].id;
  }

  const S={
    alive:true,
    gs,
    fam,
    lowfx,
    data,
    playing:false,
    eraseMode:false,
    clearAllArmed:false,
    clearAllTm:null,
    lpTm:null,
    uiTimers:[],
    schedTimer:null,
    tick:0,
    nextTickTime:0,
    loopStartTime:0,
    countInSlot:-1,
    countInLeft:0,
    recSlot:-1,
    recStartTick:0,
    recTicksDone:0,
    recEvents:[],
    recInst:data.selectedInst,
    pendingToggle:new Set(),
    root:null
  };
  cur=S;

  const tickDur=()=>60/(S.data.bpm*BEAT_TICKS);
  const nowTime=()=>{
    const c=getCtx();
    if(c&&c.state==='running')return c.currentTime;
    return performance.now()/1000;
  };

  function hasAnyTracks(){return S.data.tracks.some(Boolean)}
  function activeTrackCount(){return S.data.tracks.filter(t=>t&&!t.muted).length}

  // ---- Top bar controls (Tempo pill + Play/Pause button injected before #quit)
  const topBar=gs.parentNode&&gs.parentNode.querySelector('.top');
  const quitBtn=topBar&&topBar.querySelector('#quit');
  ['jp-tempo','jp-play'].forEach(id=>{const el=document.getElementById(id);if(el)el.remove()});

  const tempoBtn=document.createElement('button');
  tempoBtn.type='button';tempoBtn.id='jp-tempo';tempoBtn.className='jp-topbtn jp-tempo';
  const playBtn=document.createElement('button');
  playBtn.type='button';playBtn.id='jp-play';playBtn.className='jp-topbtn jp-play';

  if(topBar&&quitBtn){
    topBar.insertBefore(tempoBtn,quitBtn);
    topBar.insertBefore(playBtn,quitBtn);
  }

  function syncTopControls(){
    const t=TEMPOS.find(x=>x.bpm===S.data.bpm)||TEMPOS[1];
    tempoBtn.innerHTML='<span>'+t.icon+'</span><span>'+t.bpm+'</span>';
    tempoBtn.setAttribute('aria-label','Tempo: '+t.label+', '+t.bpm+' BPM. Tap to change');
    playBtn.innerHTML=S.playing?'⏸':'▶';
    playBtn.classList.toggle('on',S.playing);
    playBtn.setAttribute('aria-label',S.playing?'Pause loop':'Play loop');
  }

  // ---- Build two-zone portrait UI
  const root=document.createElement('div');
  root.className='jp-root'+(lowfx?' jp-lowfx':'');
  root.innerHTML=
    '<div class="jp-grid-zone">'+
      '<div class="jp-bar">'+
        '<div class="jp-status-wrap">'+
          (api.echo?'<div class="jp-dancer" id="jp-dancer" aria-hidden="true">'+api.echo+'</div>':'')+
          '<div class="jp-beats" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+
          '<span class="jp-status" id="jp-status">Tap a pad to record!</span>'+
        '</div>'+
        '<div class="jp-tools">'+
          '<button type="button" class="jp-tool" id="jp-erase" aria-pressed="false">🧹 Clear</button>'+
          '<button type="button" class="jp-tool jp-clearall" id="jp-clearall">Clear all</button>'+
        '</div>'+
        '<div class="jp-loop" id="jp-loop" aria-hidden="true"><i class="jp-loop-fill"></i>'+[0,1,2,3,4,5,6,7].map(b=>'<i class="jp-loop-beat'+(b===4?' bar2':'')+(b===0?' down':'')+'"></i>').join('')+'<i class="jp-loop-head"></i></div>'+
      '</div>'+
      '<div class="jp-grid" id="jp-grid" role="group" aria-label="12 loop track pads"></div>'+
    '</div>'+
    '<div class="jp-deck-zone">'+
      '<div class="jp-inst-strip" id="jp-inst-strip" role="tablist" aria-label="Instruments"></div>'+
      '<div class="jp-play-pads" id="jp-play-pads" role="group" aria-label="Playable instrument pads"></div>'+
    '</div>';
  gs.appendChild(root);
  S.root=root;

  const gridEl=root.querySelector('#jp-grid');
  const stripEl=root.querySelector('#jp-inst-strip');
  const deckEl=root.querySelector('#jp-play-pads');
  const statusEl=root.querySelector('#jp-status');
  const beatDots=[...root.querySelectorAll('.jp-beats i')];
  const loopEl=root.querySelector('#jp-loop');
  const loopFill=loopEl&&loopEl.querySelector('.jp-loop-fill');
  const loopHead=loopEl&&loopEl.querySelector('.jp-loop-head');
  const loopBeats=loopEl?[...loopEl.querySelectorAll('.jp-loop-beat')]:[];
  let loopRaf=0,loopBeat=-1;
  // Soft glowing 2-bar playhead: follows the audio clock smoothly across beats 1..8 (8 steps per loop when lowfx / reduced motion)
  function loopProgress(){
    const len=tickDur()*LOOP_TICKS;
    const e=nowTime()-S.loopStartTime;
    return e<=0?0:((e%len)+len)%len/len;
  }
  function drawLoop(p){
    if(!loopEl)return;
    const pct=(p*100).toFixed(2)+'%';
    loopFill.style.width=pct;loopHead.style.left=pct;
    const b=Math.min(7,Math.floor(p*8));
    if(b!==loopBeat){
      loopBeat=b;loopBeats.forEach((d,i)=>d.classList.toggle('on',i===b));loopEl.dataset.beat=String(b+1);
      if(window.PIXEL&&PIXEL.dance&&S.playing)PIXEL.dance('#jp-dancer .px-echo',b);   // Tier 2: the Echo dances to the beat while a loop plays
      if(!S.lowfx)gridEl.querySelectorAll('.jp-pad.playing,.jp-pad.recording').forEach(p=>{
        p.classList.remove('beat');void p.offsetWidth;p.classList.add('beat');
      });
    }
  }
  function loopFrame(){
    loopRaf=0;
    if(!S.alive||!S.playing||!loopEl)return;
    let p=loopProgress();
    if(S.lowfx)p=Math.floor(p*8)/8;
    drawLoop(p);
    loopRaf=requestAnimationFrame(loopFrame);
  }
  function startLoopUI(){
    if(!loopEl)return;
    loopEl.classList.add('on');
    if(!loopRaf)loopRaf=requestAnimationFrame(loopFrame);
  }
  function stopLoopUI(){
    if(loopRaf){cancelAnimationFrame(loopRaf);loopRaf=0}
    if(!loopEl)return;
    loopEl.classList.remove('on');loopBeat=-1;
    loopFill.style.width='0%';loopHead.style.left='0%';
    loopBeats.forEach(d=>d.classList.remove('on'));delete loopEl.dataset.beat;
  }
  const eraseBtn=root.querySelector('#jp-erase');
  const clearAllBtn=root.querySelector('#jp-clearall');

  function setStatus(msg){if(statusEl)statusEl.textContent=msg}

  function defaultStatus(){
    if(S.eraseMode)return 'Tap pad to clear';
    if(S.countInSlot>=0)return 'Get ready… '+Math.max(1,5-S.countInLeft);
    if(S.recSlot>=0)return 'Recording!';
    if(S.playing&&activeTrackCount()>0)return ''; // Daniel: no "Jamming!" label; the dancing Echo + beat dots show playback
    if(hasAnyTracks())return 'Tap ▶ to jam!';
    return 'Tap a pad!';
  }

  // ---- Render 12-pad loop grid
  function renderGrid(){
    const html=[];
    for(let i=0;i<SLOTS;i++){
      const tr=S.data.tracks[i];
      const isCount=S.countInSlot===i;
      const isRec=S.recSlot===i;
      const isPending=S.pendingToggle.has(i);
      const inst=isRec||isCount?instById(S.recInst):(tr?instById(tr.inst):null);
      let cls='jp-pad';
      let state='empty';
      if(isCount){cls+=' counting';state='counting'}
      else if(isRec){cls+=' recording';state='recording'}
      else if(tr&&!tr.muted){cls+=' playing';state='playing'}
      else if(tr&&tr.muted){cls+=' muted';state='muted'}
      else{cls+=' empty';state='empty'}
      if(isPending)cls+=' pending';
      if(S.eraseMode&&tr)cls+=' erasable';

      const style=inst?'--pc:'+inst.color+';--pg:'+inst.glow:'';
      let center='';
      if(isCount)center='<span class="jp-pad-big">'+Math.max(1,5-S.countInLeft)+'</span>';
      else if(isRec)center='<span class="jp-pad-ico">'+inst.icon+'</span><span class="jp-pad-rec">● REC</span>';
      else if(tr)center='<span class="jp-pad-ico">'+inst.icon+'</span><span class="jp-pad-lbl">'+(tr.muted?'Muted':(inst.short||inst.name.split(' ')[0]))+'</span>';
      else center='<span class="jp-pad-plus">+</span>';

      const prog=isRec?'<i class="jp-rec-bar" style="width:'+Math.min(100,Math.round((S.recTicksDone/LOOP_TICKS)*100))+'%"></i>':'';
      const aria=tr?'Pad '+(i+1)+': '+inst.name+', '+(tr.muted?'muted':'playing'):'Pad '+(i+1)+': empty, tap to record';
      html.push('<button type="button" class="'+cls+'" data-slot="'+i+'" data-state="'+state+'" style="'+style+'" aria-label="'+aria+'"><span class="jp-pad-num">'+(i+1)+'</span>'+center+prog+'</button>');
    }
    gridEl.innerHTML=html.join('');
    bindGridPads();
  }

  function updateRecProgress(){
    if(S.recSlot<0)return;
    const bar=gridEl.querySelector('.jp-pad[data-slot="'+S.recSlot+'"] .jp-rec-bar');
    if(bar)bar.style.width=Math.min(100,Math.round((S.recTicksDone/LOOP_TICKS)*100))+'%';
  }

  function pulseBeatUI(beatIdx){
    beatDots.forEach((d,idx)=>d.classList.toggle('on',idx===beatIdx));
    if(S.playing&&!S.lowfx){
      gridEl.querySelectorAll('.jp-pad.playing').forEach(p=>{
        p.classList.add('pulse');
        const t=setTimeout(()=>p.classList.remove('pulse'),120);
        S.uiTimers.push(t);
      });
    }
  }

  // ---- Render Instrument Selector Strip (ONLY unlocked instruments)
  function renderStrip(){
    const list=unlockedInstruments();
    stripEl.innerHTML=list.map(inst=>{
      const on=inst.id===S.data.selectedInst;
      return '<button type="button" class="jp-inst'+(on?' on':'')+'" data-inst="'+inst.id+'" style="--ic:'+inst.color+'" role="tab" aria-selected="'+(on?'true':'false')+'"><span class="jp-inst-ico">'+inst.icon+'</span><span>'+inst.name+'</span></button>';
    }).join('');
    stripEl.querySelectorAll('.jp-inst').forEach(btn=>{
      btn.onclick=()=>{
        ensureAudioReady();
        selectInstrument(btn.dataset.inst);
      };
    });
    const activeBtn=stripEl.querySelector('.jp-inst.on');
    if(activeBtn&&activeBtn.scrollIntoView){
      try{activeBtn.scrollIntoView({inline:'nearest',block:'nearest'})}catch(e){}
    }
  }

  // ---- Render Live Playable Deck (4 drum pads OR 8 scale-locked melody pads)
  function renderDeck(){
    const inst=instById(S.data.selectedInst);
    deckEl.className='jp-play-pads '+(inst.type==='drums'?'drums':'melody');
    if(inst.type==='drums'){
      deckEl.innerHTML=inst.pads.map((p,i)=>
        '<button type="button" class="jp-dpad" data-note="'+i+'" style="--dc:'+p.color+'" aria-label="'+p.label+'"><span class="jp-dpad-ico">'+p.icon+'</span><span class="jp-dpad-lbl">'+p.label+'</span></button>'
      ).join('');
    }else{
      deckEl.innerHTML=NOTE_STEPS.map((_,i)=>
        '<button type="button" class="jp-mpad" data-note="'+i+'" style="--mc:'+NOTE_COLORS[i]+'" aria-label="'+NOTE_LABELS[i]+'"><span class="jp-mpad-lbl">'+NOTE_LABELS[i]+'</span></button>'
      ).join('');
    }
    deckEl.querySelectorAll('button[data-note]').forEach(btn=>{
      btn.addEventListener('pointerdown',e=>{
        e.preventDefault();
        ensureAudioReady();
        const noteIdx=+btn.dataset.note;
        playDeckPad(noteIdx,btn);
      });
    });
  }

  function flashDeckPad(btn){
    if(!btn)return;
    btn.classList.add('hit');
    const t=setTimeout(()=>btn.classList.remove('hit'),150);
    S.uiTimers.push(t);
  }

  function playDeckPad(noteIdx,btn){
    const instId=S.recSlot>=0?S.recInst:S.data.selectedInst;
    triggerSound(instId,noteIdx,S.fam,undefined,1);
    flashDeckPad(btn);
    if(S.recSlot>=0){
      // Invisible quantization to nearest 1/16th tick within the 2-bar loop
      const td=tickDur();
      const elapsed=Math.max(0,nowTime()-S.loopStartTime);
      const rawTick=Math.round(elapsed/td);
      const qTick=((rawTick%LOOP_TICKS)+LOOP_TICKS)%LOOP_TICKS;
      if(!S.recEvents.some(ev=>ev.tick===qTick&&ev.note===noteIdx)){
        S.recEvents.push({tick:qTick,note:noteIdx});
      }
    }
  }

  function selectInstrument(id){
    const list=unlockedInstruments();
    if(!list.some(x=>x.id===id))return;
    S.data.selectedInst=id;
    save(S.data);
    renderStrip();
    renderDeck();
  }

  // ---- Transport & Lookahead Scheduler
  function startTransport(){
    if(S.playing)return;
    ensureAudioReady();
    S.playing=true;
    S.tick=0;
    const t0=nowTime()+.03;
    S.nextTickTime=t0;
    S.loopStartTime=t0;
    syncTopControls();
    setStatus(defaultStatus());
    if(!S.schedTimer){
      S.schedTimer=setInterval(schedulerStep,25);
    }
    startLoopUI();
  }

  function stopTransport(){
    S.playing=false;
    S.countInSlot=-1;
    S.countInLeft=0;
    if(S.recSlot>=0)finishRecording(true);
    S.pendingToggle.clear();
    if(S.schedTimer){clearInterval(S.schedTimer);S.schedTimer=null}
    beatDots.forEach(d=>d.classList.remove('on'));
    stopLoopUI();
    syncTopControls();
    renderGrid();
    setStatus(defaultStatus());
  }

  function finishRecording(cancelled){
    const slot=S.recSlot;
    if(slot<0)return;
    S.recSlot=-1;
    S.recTicksDone=0;
    if(!cancelled&&S.recEvents.length>0){
      const events=S.recEvents.slice().sort((a,b)=>a.tick-b.tick||a.note-b.note);
      S.data.tracks[slot]={inst:S.recInst,muted:false,events};
      save(S.data);
    }
    S.recEvents=[];
    renderGrid();
    setStatus(defaultStatus());
  }

  function schedulerStep(){
    if(!S.alive||!S.playing)return;
    const td=tickDur();
    const horizon=nowTime()+.1;
    const useAudioClock=!!(getCtx()&&getCtx().state==='running');

    while(S.nextTickTime<horizon){
      const t=S.nextTickTime;
      const audioWhen=useAudioClock?t:undefined;
      const curTick=S.tick;

      if(curTick===0)S.loopStartTime=t;

      // Apply next-bar quantized mute/unmute toggles at bar boundaries (tick 0 or 16)
      if(curTick%BAR_TICKS===0&&S.pendingToggle.size>0){
        let changed=false;
        S.pendingToggle.forEach(slot=>{
          const tr=S.data.tracks[slot];
          if(tr){tr.muted=!tr.muted;changed=true}
        });
        S.pendingToggle.clear();
        if(changed){save(S.data);renderGrid()}
      }

      // Beat pulse & count-in
      if(curTick%BEAT_TICKS===0){
        const beatIdx=(curTick/BEAT_TICKS)%4;
        pulseBeatUI(beatIdx);

        if(S.countInSlot>=0){
          playWoodblock(S.countInLeft===4,audioWhen);
          S.countInLeft--;
          if(S.countInLeft<=0){
            const target=S.countInSlot;
            S.countInSlot=-1;
            S.recSlot=target;
            S.recStartTick=curTick;
            S.recTicksDone=0;
            S.recEvents=[];
            S.loopStartTime=t-(curTick*td);
            renderGrid();
            setStatus(defaultStatus());
          }else{
            renderGrid();
            setStatus(defaultStatus());
          }
        }
      }

      // Play active loop tracks scheduled at curTick
      const activeCnt=activeTrackCount();
      const gainScale=activeCnt>=5?.62:activeCnt>=3?.78:1;
      for(let i=0;i<SLOTS;i++){
        const tr=S.data.tracks[i];
        if(!tr||tr.muted||i===S.recSlot)continue;
        for(const ev of tr.events){
          if(ev.tick===curTick){
            triggerSound(tr.inst,ev.note,S.fam,audioWhen,gainScale);
          }
        }
      }

      // Advance recording progress
      if(S.recSlot>=0){
        S.recTicksDone++;
        updateRecProgress();
        if(S.recTicksDone>=LOOP_TICKS){
          finishRecording(false);
        }
      }

      S.tick=(S.tick+1)%LOOP_TICKS;
      S.nextTickTime+=td;
    }
  }

  // ---- Pad tap & long-press handlers
  function onPadTap(slot){
    ensureAudioReady();
    if(S.eraseMode){
      if(S.data.tracks[slot]){
        clearSlot(slot);
      }
      S.eraseMode=false;
      eraseBtn.classList.remove('on');
      eraseBtn.setAttribute('aria-pressed','false');
      renderGrid();
      setStatus(defaultStatus());
      return;
    }

    if(S.recSlot===slot){
      finishRecording(false);
      return;
    }
    if(S.countInSlot===slot){
      S.countInSlot=-1;S.countInLeft=0;
      renderGrid();setStatus(defaultStatus());
      return;
    }

    const tr=S.data.tracks[slot];
    if(!tr){
      if(S.recSlot>=0)finishRecording(false);
      S.recInst=S.data.selectedInst;
      S.countInSlot=slot;
      S.countInLeft=4;
      if(!S.playing)startTransport();
      renderGrid();
      setStatus(defaultStatus());
      return;
    }

    if(S.playing){
      if(S.pendingToggle.has(slot))S.pendingToggle.delete(slot);
      else S.pendingToggle.add(slot);
      renderGrid();
    }else{
      tr.muted=!tr.muted;
      save(S.data);
      renderGrid();
      setStatus(defaultStatus());
    }
  }

  function clearSlot(slot){
    if(S.recSlot===slot)finishRecording(true);
    if(S.countInSlot===slot){S.countInSlot=-1;S.countInLeft=0}
    S.pendingToggle.delete(slot);
    S.data.tracks[slot]=null;
    save(S.data);
    renderGrid();
    setStatus(defaultStatus());
  }

  function clearAllTracks(){
    S.countInSlot=-1;S.countInLeft=0;
    if(S.recSlot>=0)finishRecording(true);
    S.pendingToggle.clear();
    S.data.tracks=Array.from({length:SLOTS},emptyTrack);
    save(S.data);
    renderGrid();
    setStatus(defaultStatus());
  }

  function bindGridPads(){
    gridEl.querySelectorAll('.jp-pad').forEach(pad=>{
      const slot=+pad.dataset.slot;
      let longPressed=false;
      pad.addEventListener('pointerdown',()=>{
        longPressed=false;
        if(S.lpTm)clearTimeout(S.lpTm);
        if(S.data.tracks[slot]&&!S.eraseMode){
          S.lpTm=setTimeout(()=>{
            longPressed=true;
            clearSlot(slot);
          },650);
        }
      });
      const cancelLP=()=>{if(S.lpTm){clearTimeout(S.lpTm);S.lpTm=null}};
      pad.addEventListener('pointerup',cancelLP);
      pad.addEventListener('pointerleave',cancelLP);
      pad.addEventListener('pointercancel',cancelLP);
      pad.onclick=()=>{
        if(longPressed){longPressed=false;return}
        onPadTap(slot);
      };
    });
  }

  // ---- Wire top & tool buttons
  tempoBtn.onclick=()=>{
    ensureAudioReady();
    const idx=TEMPOS.findIndex(x=>x.bpm===S.data.bpm);
    const next=TEMPOS[(idx+1)%TEMPOS.length];
    S.data.bpm=next.bpm;
    save(S.data);
    syncTopControls();
  };

  playBtn.onclick=()=>{
    ensureAudioReady();
    if(S.playing)stopTransport();
    else startTransport();
  };

  eraseBtn.onclick=()=>{
    S.eraseMode=!S.eraseMode;
    eraseBtn.classList.toggle('on',S.eraseMode);
    eraseBtn.setAttribute('aria-pressed',S.eraseMode?'true':'false');
    renderGrid();
    setStatus(defaultStatus());
  };

  clearAllBtn.onclick=()=>{
    if(!hasAnyTracks())return;
    if(!S.clearAllArmed){
      S.clearAllArmed=true;
      clearAllBtn.classList.add('armed');
      clearAllBtn.textContent='Clear all?';
      if(S.clearAllTm)clearTimeout(S.clearAllTm);
      S.clearAllTm=setTimeout(()=>{
        S.clearAllArmed=false;
        clearAllBtn.classList.remove('armed');
        clearAllBtn.textContent='Clear all';
      },3000);
      return;
    }
    if(S.clearAllTm)clearTimeout(S.clearAllTm);
    S.clearAllArmed=false;
    clearAllBtn.classList.remove('armed');
    clearAllBtn.textContent='Clear all';
    clearAllTracks();
  };

  S.selectInstrument=selectInstrument;
  S.clearSlot=clearSlot;
  S.clearAllTracks=clearAllTracks;
  S.togglePlay=()=>S.playing?stopTransport():startTransport();
  S.setBpm=bpm=>{if([85,100,118].includes(bpm)){S.data.bpm=bpm;save(S.data);syncTopControls()}};

  syncTopControls();
  renderGrid();
  renderStrip();
  renderDeck();
  setStatus(defaultStatus());
}

const JP={
  KEY,SLOTS,TEMPOS,INSTRUMENTS,STARTER_IDS,NOTE_STEPS,
  unlockedInstruments,load,save,clearStorage,start,stop,
  state:()=>cur?{
    playing:cur.playing,
    bpm:cur.data.bpm,
    selectedInst:cur.data.selectedInst,
    countInSlot:cur.countInSlot,
    recSlot:cur.recSlot,
    eraseMode:cur.eraseMode,
    tracks:cur.data.tracks.map(t=>t?{inst:t.inst,muted:t.muted,count:t.events.length}:null)
  }:null,
  selectInstrument:id=>cur&&cur.selectInstrument(id),
  clearSlot:i=>cur&&cur.clearSlot(i),
  clearAll:()=>cur&&cur.clearAllTracks(),
  togglePlay:()=>cur&&cur.togglePlay(),
  setBpm:b=>cur&&cur.setBpm(b)
};

W.JamPad=JP;
if(typeof module!=='undefined')module.exports=JP;
})(typeof window!=='undefined'?window:globalThis);
