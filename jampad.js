// Project Echo — 12-Pad Jam Pad (Live Loop Station)
// Two-zone portrait live looper: 3x4 12-pad loop grid + live playable instrument deck.
// v2 (Dec 22, Daniel: "the real looper and hybrid"): every sound is a ready AudioBuffer from JamAudio (jampad_audio.js), so a pad tap
// starts sound at once; loops are 2 / 4 / 8 bars (default 4), recording starts at once (or on the next bar line while loops play),
// optional 3-2-1 count-in, soft metronome click while recording, Overdub (layer onto a loop) and Undo (the last pass).
// Invisible 1/16th quantization and cross-Echo localStorage persistence (schema v2; v1 2-bar loops load as 2-bar tracks).
(function(W){
const KEY='echo-jampad-v1';   // storage slot kept; the schema version lives inside (v:2)
const SCHEMA=2;
const SLOTS=12;
const BEAT_TICKS=4;     // 4 sixteenth-notes per beat
const BAR_TICKS=16;     // 4 beats per bar
const BAR_OPTS=[2,4,8];
const DEFAULT_BARS=4;
const LEN_OPTS=BAR_OPTS.map(b=>b*BAR_TICKS);
const V1_LEN=32;        // schema v1: every loop was 2 bars
const UNDO_MAX=20;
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
const DO_MIDI={slyte:62,twitchel:65,whimber:70,cloverkin:67,tidelings:62,glimmerlings:64};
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
    pads:[{id:0,label:'808 Boom',icon:'💥',color:'#F43F5E'},{id:1,label:'Snare',icon:'⚡',color:'#FB923C'},{id:2,label:'Tight Hat',icon:'💫',color:'#38BDF8'},{id:3,label:'Cowbell',icon:'🔔',color:'#A78BFA'}]},
  // Phase 2 (Wave 5.2): Stack's 10 perfect drops
  {id:'glockenspiel',name:'Glockenspiel',short:'Glock',  icon:'🔔', type:'melody', starter:false, color:'#FDE68A', glow:'rgba(253,230,138,.6)',  octaveShift:1}
];
// Phase 2 song toy "Echo Harmony" (earned in 3 different games): the Echo hums a soft third above every melody note (a third below on
// the top notes with no sample: same limits as the Echo It Back duet payoff). Off until the child switches it on; never shown before earned.
const HARM_TOP={whimber:6,twitchel:9,cloverkin:9,tidelings:9,glimmerlings:9};
const harmStep=(fam,s)=>{const F6=W.FamilyMusic;if(F6)return F6.harmStep(fam,s,HARM_TOP[fam]==null?null:HARM_TOP[fam]);return s+2<=(HARM_TOP[fam]==null?99:HARM_TOP[fam])?s+2:s-2};   // Wave 6+: family harmony interval
const harmonyEarned=()=>!!(W.SongJar&&W.SongJar.jamUnlocks&&W.SongJar.jamUnlocks().includes('echo_harmony'));
const INST_MAP=Object.fromEntries(INSTRUMENTS.map(x=>[x.id,x]));
const STARTER_IDS=INSTRUMENTS.filter(x=>x.starter).map(x=>x.id);

function instById(id){return INST_MAP[id]||INSTRUMENTS[0]}

function unlockedInstruments(){
  const bonus=new Set(W.SongJar&&W.SongJar.jamUnlocks?W.SongJar.jamUnlocks():[]);
  return INSTRUMENTS.filter(x=>x.starter||bonus.has(x.id));
}

function stepToMidi(fam,step,octShift){
  const F6=W.FamilyMusic;   // Wave 6+: the family's own mode
  if(F6)return F6.midi(fam,step)+(octShift||0)*12;
  const root=DO_MIDI[fam]||65;
  const oct=Math.floor(step/7),deg=((step%7)+7)%7;
  return root+(oct+(octShift||0))*12+SCALE[deg];
}
function midiToFreq(m){return 440*Math.pow(2,((m||60)-69)/12)}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// ---- Persistence (survives reloads & farewell -> new Echo)
function emptyState(){
  return {v:SCHEMA,bpm:100,bars:DEFAULT_BARS,metronome:true,countIn:false,overdub:false,harmony:false,selectedInst:'cozy_kit',tracks:Array.from({length:SLOTS},()=>null)};
}
function normTrack(t,legacy){
  if(!t||typeof t!=='object'||!INST_MAP[t.inst]||!Array.isArray(t.events))return null;
  const len=!legacy&&LEN_OPTS.includes(t.len|0)?(t.len|0):V1_LEN;
  const events=[];
  const seen=new Set();
  for(const ev of t.events){
    if(!ev||typeof ev!=='object')continue;
    const tick=((ev.tick|0)%len+len)%len;
    const note=clamp(ev.note|0,0,7);
    const k=tick+':'+note;
    if(!seen.has(k)){seen.add(k);events.push({tick,note})}
  }
  if(!events.length)return null;
  events.sort((a,b)=>a.tick-b.tick||a.note-b.note);
  return {inst:t.inst,muted:!!t.muted,len,events};
}
function repair(raw){
  if(!raw||typeof raw!=='object')return emptyState();
  const legacy=!(+raw.v>=2);
  const bpm=[85,100,118].includes(+raw.bpm)?+raw.bpm:100;
  const bars=BAR_OPTS.includes(+raw.bars)?+raw.bars:DEFAULT_BARS;
  const unlocked=new Set(unlockedInstruments().map(x=>x.id));
  const selectedInst=unlocked.has(raw.selectedInst)?raw.selectedInst:'cozy_kit';
  const tracks=Array.from({length:SLOTS},(_,i)=>Array.isArray(raw.tracks)?normTrack(raw.tracks[i],legacy):null);
  return {v:SCHEMA,bpm,bars,metronome:raw.metronome===undefined?true:!!raw.metronome,countIn:!!raw.countIn,overdub:!!raw.overdub,harmony:!!raw.harmony,selectedInst,tracks};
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

// ---- Audio (JamAudio buffers; live taps start(0), loop hits start at their audio-clock time)
function getCtx(){return W.Sound&&W.Sound.ctx||null}
function ensureAudioReady(){
  if(W.Sound&&typeof W.Sound.unlock==='function'){try{W.Sound.unlock()}catch(e){}}
  const c=getCtx();
  if(c&&c.state!=='running'){try{const p=c.resume();if(p&&p.catch)p.catch(()=>{})}catch(e){}}
  if(W.JamAudio)W.JamAudio.ensureBus();
  if(cur&&!cur.prepared&&c){cur.prepared=true;prepareAudio(cur.fam,cur.data.selectedInst)}
}
function noteOpts(instId,padIdx,fam){
  const inst=instById(instId);
  const step=NOTE_STEPS[clamp(padIdx|0,0,NOTE_STEPS.length-1)];
  return {fam:fam||'twitchel',step,midi:stepToMidi(fam||'twitchel',step,inst.octaveShift||0)};
}
// mix headroom by number of sounding loops: 1-2 full, then eases down smoothly (3 -> .87, 6 -> .68, 12 -> .52), never below .5
const mixScale=n=>n<=2?1:Math.max(.5,Math.pow(2/n,.38));
function triggerSound(instId,padIdx,fam,when,gainScale,slot){
  if(!W.JamAudio)return null;
  const inst=instById(instId);
  const o=inst.type==='drums'?{}:noteOpts(inst.id,padIdx,fam);
  o.when=when;o.gain=gainScale!=null?gainScale:1;if(slot!=null)o.slot=slot;
  const r=W.JamAudio.play(inst.id,padIdx,o);   // the tapped sound first (zero-latency path), the hum after it
  if(inst.type==='melody'&&cur&&cur.harmonyOk&&cur.data.harmony){const hs=harmStep(o.fam,o.step);
    W.JamAudio.play('natural',padIdx,{fam:o.fam,step:hs,midi:stepToMidi(o.fam,hs,0),when,gain:.42*o.gain,slot:o.slot})}
  return r;
}
// Jam Pad open: decode the 12 drum one-shots, preload Echo's notes, render the selected instrument now and the rest in the background
function prepareAudio(fam,selected){
  const A=W.JamAudio;if(!A||!getCtx())return;
  A.loadDrums();
  A.loadEcho(fam,[...new Set(NOTE_STEPS.concat(NOTE_STEPS.map(s=>harmStep(fam,s))))]);   // + Echo Harmony hum notes
  const mel=INSTRUMENTS.filter(x=>x.type==='melody'&&x.id!=='natural');
  const now=[],later=[];
  mel.forEach(inst=>NOTE_STEPS.forEach((_,i)=>{const m=noteOpts(inst.id,i,fam).midi;(inst.id===selected?now:later).push([inst.id,m])}));
  now.forEach(([i,m])=>A.renderNote(i,m));
  A.renderLater(later);
}

// ---- Active Session Controller
let cur=null;

function stop(){
  if(!cur)return;
  const s=cur;cur=null;
  s.alive=false;clearTimeout(s.colourTm);
  if(s.schedTimer)clearInterval(s.schedTimer);
  if(s.clearAllTm)clearTimeout(s.clearAllTm);
  if(s.lpTm)clearTimeout(s.lpTm);
  if(s.loopRaf)cancelAnimationFrame(s.loopRaf);
  s.uiTimers.forEach(t=>clearTimeout(t));
  s.uiTimers.length=0;
  if(W.JamAudio)W.JamAudio.stopAll();
  ['jp-tempo','jp-play','jp-save'].forEach(id=>{const el=document.getElementById(id);if(el)el.remove()});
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
  if(api.initialInst==='echo_harmony'&&harmonyEarned()){data.harmony=true;save(data)}   // "Try in Jam Pad" from the song toy's end card
  if(api.initialInst&&avail.some(x=>x.id===api.initialInst)){
    data.selectedInst=api.initialInst;
    save(data);
  }else if(!avail.some(x=>x.id===data.selectedInst)){
    data.selectedInst=avail[0].id;
  }

  const S={
    alive:true,gs,fam,lowfx,data,
    playing:false,
    clockCtx:false,   // transport runs on the audio clock (true) or performance.now (audio not running yet)
    abs:0,            // next absolute 1/16 tick to schedule (negative = count-in)
    nextTickTime:0,
    t0:0,             // time of absolute tick 0
    arm:null,         // {slot,len,inst,overdub,early:[]}: starts on the next bar line (or after the count-in)
    rec:null,         // {slot,len,inst,overdub,startAbs,events,base,ending}
    undo:[],
    eraseMode:false,
    clearAllArmed:false,clearAllTm:null,lpTm:null,
    uiTimers:[],schedTimer:null,loopRaf:0,
    pendingToggle:new Set(),
    prepared:false,
    harmonyOk:harmonyEarned(),
    root:null
  };
  cur=S;
  ensureAudioReady();   // also decodes / renders every Jam Pad sound (once the audio context exists)

  const tickDur=()=>60/(S.data.bpm*BEAT_TICKS);
  const nowTime=()=>{
    const c=getCtx();
    if(S.clockCtx&&c)return c.currentTime;
    return performance.now()/1000;
  };
  const rawAbs=()=>(nowTime()-S.t0)/tickDur();
  function later(fn,ms){
    const t=setTimeout(()=>{const i=S.uiTimers.indexOf(t);if(i>=0)S.uiTimers.splice(i,1);if(S.alive)fn()},Math.max(0,ms|0));
    S.uiTimers.push(t);
  }
  const atTime=(t,fn)=>later(fn,(t-nowTime())*1000);

  function hasAnyTracks(){return S.data.tracks.some(Boolean)}
  function activeTrackCount(){return S.data.tracks.filter(t=>t&&!t.muted).length}
  function loopTicks(){   // what the playhead strip shows: the chosen length or the longest loop
    let L=S.data.bars*BAR_TICKS;
    S.data.tracks.forEach(t=>{if(t&&t.len>L)L=t.len});
    if(S.rec&&S.rec.len>L)L=S.rec.len;
    if(S.arm&&S.arm.len>L)L=S.arm.len;
    return L;
  }
  const deckInst=()=>S.rec?S.rec.inst:S.arm?S.arm.inst:S.data.selectedInst;

  // ---- Top bar controls (Tempo pill + Play/Pause button injected before #quit)
  const topBar=gs.parentNode&&gs.parentNode.querySelector('.top');
  const quitBtn=topBar&&topBar.querySelector('#quit');
  ['jp-tempo','jp-play','jp-save'].forEach(id=>{const el=document.getElementById(id);if(el)el.remove()});

  const tempoBtn=document.createElement('button');
  tempoBtn.type='button';tempoBtn.id='jp-tempo';tempoBtn.className='jp-topbtn jp-tempo';
  const playBtn=document.createElement('button');
  playBtn.type='button';playBtn.id='jp-play';playBtn.className='jp-topbtn jp-play';
  // Save sits in the top bar before Done: the status bar (Clear + Clear all) has no room for it on 375x667.
  const saveBtn=document.createElement('button');
  saveBtn.type='button';saveBtn.id='jp-save';saveBtn.className='jp-topbtn jp-save';saveBtn.textContent='Save';

  if(topBar&&quitBtn){
    topBar.insertBefore(tempoBtn,quitBtn);
    topBar.insertBefore(playBtn,quitBtn);
    topBar.insertBefore(saveBtn,quitBtn);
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
          '<span class="jp-status" id="jp-status">Tap a pad!</span>'+
        '</div>'+
        '<div class="jp-tools">'+
          '<button type="button" class="jp-tool" id="jp-erase" aria-pressed="false">🧹 Clear</button>'+
          '<button type="button" class="jp-tool jp-clearall" id="jp-clearall">Clear all</button>'+
        '</div>'+
        '<div class="jp-loop" id="jp-loop" aria-hidden="true"><i class="jp-loop-fill"></i><span class="jp-loop-marks"></span><i class="jp-loop-head"></i></div>'+
      '</div>'+
      '<div class="jp-ctrls" role="group" aria-label="Loop controls">'+
        '<button type="button" class="jp-ctl jp-bars" id="jp-bars"></button>'+
        '<button type="button" class="jp-ctl" id="jp-metro" aria-label="Click: a soft tick while you record">🥢 Click</button>'+
        '<button type="button" class="jp-ctl" id="jp-count" aria-label="Count-in: 3-2-1 before recording">3-2-1</button>'+
        '<button type="button" class="jp-ctl" id="jp-overdub" aria-label="Overdub: tap a loop to add more to it">➕ Overdub</button>'+
        '<button type="button" class="jp-ctl jp-undo" id="jp-undo" aria-label="Undo the last recording">↩️ Undo</button>'+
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
  const loopEl=root.querySelector('#jp-loop');
  const loopFill=loopEl.querySelector('.jp-loop-fill');
  const loopHead=loopEl.querySelector('.jp-loop-head');
  const loopMarks=loopEl.querySelector('.jp-loop-marks');
  const barsBtn=root.querySelector('#jp-bars');
  const metroBtn=root.querySelector('#jp-metro');
  const countBtn=root.querySelector('#jp-count');
  const overdubBtn=root.querySelector('#jp-overdub');
  const undoBtn=root.querySelector('#jp-undo');
  const eraseBtn=root.querySelector('#jp-erase');
  const clearAllBtn=root.querySelector('#jp-clearall');

  // ---- Playhead strip: one mark per beat, a taller line on each bar
  let marksFor=0,loopBeat=-1,beatMarks=[];
  function renderMarks(){
    const L=loopTicks();if(L===marksFor)return;marksFor=L;
    const beats=L/BEAT_TICKS,html=[];
    for(let b=0;b<beats;b++){
      const bar=b%4===0&&b>0,left=((b+.5)/beats*100).toFixed(3);
      html.push(bar?'<i class="jp-loop-bar" style="left:'+(b/beats*100).toFixed(3)+'%"></i>':'');
      html.push('<i class="jp-loop-beat'+(b===0?' down':'')+'" style="left:'+left+'%"></i>');
    }
    loopMarks.innerHTML=html.join('');
    beatMarks=[...loopMarks.querySelectorAll('.jp-loop-beat')];
    loopBeat=-1;
  }
  function drawLoop(){
    renderMarks();
    const L=loopTicks(),a=rawAbs();
    const p=a<0?0:((a%L)+L)%L/L;
    const q=S.lowfx?Math.floor(p*L/BEAT_TICKS)/(L/BEAT_TICKS):p;
    const pct=(q*100).toFixed(2)+'%';
    loopFill.style.width=pct;loopHead.style.left=pct;
    const b=a<0?-1:Math.min(beatMarks.length-1,Math.floor(p*beatMarks.length));
    if(b!==loopBeat){
      loopBeat=b;beatMarks.forEach((d,i)=>d.classList.toggle('on',i===b));
      if(b>=0)loopEl.dataset.beat=String(b+1);else delete loopEl.dataset.beat;
    }
    if(S.rec){
      const bar=gridEl.querySelector('.jp-pad[data-slot="'+S.rec.slot+'"] .jp-rec-bar');
      if(bar)bar.style.width=clamp(Math.round((a-S.rec.startAbs)/S.rec.len*100),0,100)+'%';
    }
  }
  function loopFrame(){
    S.loopRaf=0;
    if(!S.alive||!S.playing)return;
    drawLoop();
    S.loopRaf=requestAnimationFrame(loopFrame);
  }
  function startLoopUI(){
    loopEl.classList.add('on');
    if(!S.loopRaf)S.loopRaf=requestAnimationFrame(loopFrame);
  }
  function stopLoopUI(){
    if(S.loopRaf){cancelAnimationFrame(S.loopRaf);S.loopRaf=0}
    loopEl.classList.remove('on');loopBeat=-1;
    loopFill.style.width='0%';loopHead.style.left='0%';
    beatMarks.forEach(d=>d.classList.remove('on'));delete loopEl.dataset.beat;
  }

  function setStatus(msg){if(statusEl)statusEl.textContent=msg}
  function countLeft(){return clamp(Math.ceil(-rawAbs()/BEAT_TICKS),1,4)}
  function defaultStatus(){
    if(S.eraseMode)return 'Tap to clear';
    if(S.arm&&S.playing&&S.abs<=0)return 'Get ready… '+countLeft();
    if(S.arm)return 'Get ready…';
    if(S.rec)return S.rec.overdub?'Adding on!':'Recording!';
    if(S.playing&&activeTrackCount()>0)return ''; // Daniel: no "Jamming!" label; the dancing Echo + beat dots show playback
    if(hasAnyTracks())return S.data.overdub?'Pick a loop!':'Tap ▶ to jam!';
    return 'Tap a pad!';
  }

  // ---- Loop controls row
  function syncCtrls(){
    barsBtn.innerHTML='🔁 <b>'+S.data.bars+'</b> bars';
    barsBtn.setAttribute('aria-label','Loop length: '+S.data.bars+' bars. Tap to change');
    [[metroBtn,S.data.metronome],[countBtn,S.data.countIn],[overdubBtn,S.data.overdub]].forEach(([b,on])=>{
      b.classList.toggle('on',!!on);b.setAttribute('aria-pressed',on?'true':'false');
    });
    const canUndo=!!(S.rec||S.arm||S.undo.length);
    undoBtn.disabled=!canUndo;undoBtn.classList.toggle('off',!canUndo);
  }

  // ---- Render 12-pad loop grid
  function renderGrid(){
    const html=[];
    const counting=S.arm&&S.playing&&S.abs<=0;
    for(let i=0;i<SLOTS;i++){
      const tr=S.data.tracks[i];
      const isArm=!!(S.arm&&S.arm.slot===i);
      const isRec=!!(S.rec&&S.rec.slot===i);   // incl. the few ms between a take's last step and its commit
      const isPending=S.pendingToggle.has(i);
      const inst=isRec?instById(S.rec.inst):isArm?instById(S.arm.inst):(tr?instById(tr.inst):null);
      let cls='jp-pad';
      let state='empty';
      if(isArm&&counting){cls+=' counting armed';state='counting'}
      else if(isArm){cls+=' armed';state='armed'}
      else if(isRec){cls+=' recording'+(S.rec.overdub?' overdub':'');state=S.rec.overdub?'overdubbing':'recording'}
      else if(tr&&!tr.muted){cls+=' playing';state='playing'}
      else if(tr&&tr.muted){cls+=' muted';state='muted'}
      else{cls+=' empty';state='empty'}
      if(isPending)cls+=' pending';
      if(S.eraseMode&&tr)cls+=' erasable';
      if(S.data.overdub&&tr&&!isRec&&!isArm&&!S.eraseMode)cls+=' layerable';

      const style=inst?'--pc:'+inst.color+';--pg:'+inst.glow:'';
      let center='';
      if(isArm&&counting)center='<span class="jp-pad-big">'+countLeft()+'</span>';
      else if(isArm)center='<span class="jp-pad-ico">'+inst.icon+'</span><span class="jp-pad-rec">Ready</span>';
      else if(isRec)center='<span class="jp-pad-ico">'+inst.icon+'</span><span class="jp-pad-rec">'+(S.rec.overdub?'+ REC':'● REC')+'</span>';
      else if(tr)center='<span class="jp-pad-ico">'+inst.icon+'</span><span class="jp-pad-lbl">'+(tr.muted?'Muted':(inst.short||inst.name.split(' ')[0]))+'</span>';
      else center='<span class="jp-pad-plus">+</span>';
      const lenTag=tr&&!isRec&&!isArm?'<span class="jp-pad-len">'+(tr.len/BAR_TICKS)+'</span>':'';

      const prog=isRec?'<i class="jp-rec-bar" style="width:0%"></i>':'';
      const aria=tr?'Pad '+(i+1)+': '+inst.name+', '+(tr.len/BAR_TICKS)+' bars, '+(tr.muted?'muted':'playing'):'Pad '+(i+1)+': empty, tap to record';
      html.push('<button type="button" class="'+cls+'" data-slot="'+i+'" data-state="'+state+'" style="'+style+'" aria-label="'+aria+'"><span class="jp-pad-top"><span class="jp-pad-num">'+(i+1)+'</span>'+lenTag+'</span><span class="jp-pad-mid">'+center+'</span>'+prog+'</button>');
    }
    gridEl.innerHTML=html.join('');
    bindGridPads();
    syncCtrls();
    if(S.playing)drawLoop();
  }
  function syncSave(){
    const can=hasAnyTracks()&&!!W.SongJar&&!!W.SongJar.saveJamSong;
    saveBtn.disabled=!can;saveBtn.classList.toggle('off',!can);
    saveBtn.setAttribute('aria-label',can?'Save this jam to the Song Jar':'Save: record a loop first');
  }
  function refresh(){renderGrid();setStatus(defaultStatus());syncSave()}

  // ---- Save to the Song Jar (a deep-copied snapshot; the active board is untouched)
  let savedTm=null;
  function saveToJar(){
    if(!W.SongJar||!W.SongJar.saveJamSong)return null;
    if(S.rec&&!S.rec.ending)commitRec(false);   // keep a take that is still being recorded
    if(!hasAnyTracks()){syncSave();return null}
    const res=W.SongJar.saveJamSong(JSON.parse(JSON.stringify(S.data)));
    if(!res||!res.song)return null;
    setStatus('Saved!');
    saveBtn.classList.add('saved');
    if(savedTm)clearTimeout(savedTm);
    savedTm=setTimeout(()=>{savedTm=null;saveBtn.classList.remove('saved');if(S.alive&&statusEl.textContent==='Saved!')setStatus(defaultStatus())},1800);
    S.uiTimers.push(savedTm);
    return res;
  }
  saveBtn.onclick=()=>{ensureAudioReady();const r=saveToJar();if(r&&api.onSaved)later(()=>{try{api.onSaved(r)}catch(e){}},900)};   // Cohesion P2: a saved jam ends on the shared music end card
  S.saveToJar=saveToJar;

  function onBeat(a){
    if(a<0){refresh();return}   // count-in numbers 4-3-2-1
    if(W.PIXEL&&PIXEL.dance&&S.playing)PIXEL.dance('#jp-dancer .px-echo',(a/BEAT_TICKS)%8);   // the Echo dances to the beat while a loop plays
    if(!S.lowfx)gridEl.querySelectorAll('.jp-pad.playing,.jp-pad.recording').forEach(p=>{
      p.classList.remove('beat');void p.offsetWidth;p.classList.add('beat');
    });
    if(!S.lowfx&&S.playing&&hasAnyTracks()){const z=root.querySelector('.jp-grid-zone');if(z){z.classList.remove('g3stagebeat');void z.offsetWidth;z.classList.add('g3stagebeat')}}   // pass 3: the stage breathes with the beat
  }

  // ---- Render Instrument Selector Strip (ONLY unlocked instruments)
  function renderStrip(){
    const list=unlockedInstruments();
    const toy=S.harmonyOk?'<button type="button" class="jp-inst jp-toy'+(S.data.harmony?' on':'')+'" data-toy="echo_harmony" aria-pressed="'+(S.data.harmony?'true':'false')+'"><span class="jp-inst-ico">✨</span><span>Echo Harmony</span></button>':'';
    const drop=dropTunes().length||ancientTunes().length?'<button type="button" class="jp-inst jp-droptune" id="jp-droptune" aria-haspopup="dialog"><span class="jp-inst-ico">🎶</span><span>Drop in a tune</span></button>':'';
    stripEl.innerHTML=drop+toy+list.map(inst=>{
      const on=inst.id===S.data.selectedInst;
      return '<button type="button" class="jp-inst'+(on?' on':'')+'" data-inst="'+inst.id+'" style="--ic:'+inst.color+'" role="tab" aria-selected="'+(on?'true':'false')+'"><span class="jp-inst-ico">'+inst.icon+'</span><span>'+inst.name+'</span></button>';
    }).join('');
    const db=stripEl.querySelector('#jp-droptune');if(db)db.onclick=()=>{ensureAudioReady();openTuneSheet()};
    const tb=stripEl.querySelector('[data-toy]');
    if(tb)tb.onclick=()=>{ensureAudioReady();S.data.harmony=!S.data.harmony;save(S.data);renderStrip();
      if(S.data.harmony&&W.JamAudio){const hs=harmStep(S.fam,4);W.JamAudio.play('natural',0,{fam:S.fam,step:hs,midi:stepToMidi(S.fam,hs,0),gain:.5})}};
    stripEl.querySelectorAll('.jp-inst[data-inst]').forEach(btn=>{
      btn.onclick=()=>{
        ensureAudioReady();
        selectInstrument(btn.dataset.inst);
      };
    });
    const activeBtn=stripEl.querySelector('.jp-inst[data-inst].on');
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
        playDeckPad(+btn.dataset.note,btn);   // sound first, bookkeeping after
        if(api.onNote)try{api.onNote()}catch(_){}   // game.js: Play-need credit once the child has really jammed
      });
    });
  }

  function flashDeckPad(btn){
    if(!btn)return;
    btn.classList.add('hit');
    later(()=>btn.classList.remove('hit'),150);
  }

  function playDeckPad(noteIdx,btn){
    triggerSound(deckInst(),noteIdx,S.fam,undefined,1);
    const c=getCtx();if(c&&c.state!=='running')ensureAudioReady();
    flashDeckPad(btn);
    if(btn&&instById(deckInst()).type==='melody'&&W.GFX3)GFX3.trail(btn,noteIdx/7,NOTE_COLORS[clamp(noteIdx|0,0,7)]);   // pass 3: pitch trail (melodic pads only)
    captureTap(noteIdx);
  }

  // Soft 1/16 quantization. Taps up to an 8th note before the start of a pass land on its first step (early count-in taps are kept).
  function captureTap(noteIdx){
    if(!S.playing)return;
    const q=Math.round(rawAbs());
    const add=(list,tick)=>{if(!list.some(ev=>ev.tick===tick&&ev.note===noteIdx))list.push({tick,note:noteIdx})};
    const r=S.rec;
    if(r){
      const end=r.startAbs+r.len;
      if(q<r.startAbs-2||q>end||(r.ending&&q>=end))return;
      const qc=q<r.startAbs?r.startAbs:q>=end?r.startAbs:q;
      add(r.events,((qc%r.len)+r.len)%r.len);
      return;
    }
    if(S.arm){
      const nb=S.abs<=0?0:Math.ceil(q/BAR_TICKS)*BAR_TICKS;
      if(nb-q>=0&&nb-q<=2)add(S.arm.early,((nb%S.arm.len)+S.arm.len)%S.arm.len);
    }
  }

  function selectInstrument(id){
    const list=unlockedInstruments();
    if(!list.some(x=>x.id===id))return;
    // a pass that already has notes (or an Overdub) keeps its instrument: one instrument per loop pad
    if((S.rec&&(S.rec.overdub||S.rec.events.length))||(S.arm&&S.arm.overdub))return;
    if(S.rec)S.rec.inst=id;
    if(S.arm)S.arm.inst=id;
    S.data.selectedInst=id;
    save(S.data);
    if(W.JamAudio){
      const inst=instById(id);
      if(inst.type==='melody'&&inst.id!=='natural')NOTE_STEPS.forEach((_,i)=>W.JamAudio.renderNote(inst.id,noteOpts(inst.id,i,S.fam).midi));
    }
    renderStrip();
    renderDeck();
    if(S.rec||S.arm)renderGrid();
  }

  // ---- Transport & look-ahead scheduler (audio-clock times; 25 ms timer, 100 ms horizon)
  function startTransport(preTicks){
    if(S.playing)return;
    ensureAudioReady();
    const c=getCtx();
    S.clockCtx=!!(c&&c.state==='running');
    S.playing=true;
    const pre=preTicks|0;
    const t0=nowTime()+.03;
    S.abs=-pre;
    S.nextTickTime=t0;
    S.t0=t0+pre*tickDur();
    syncTopControls();
    if(!S.schedTimer)S.schedTimer=setInterval(schedulerStep,25);
    schedulerStep();
    startLoopUI();
    refresh();
  }

  function stopTransport(){
    S.playing=false;
    S.arm=null;
    if(S.rec)commitRec(false);   // keep what was played (Undo takes it back)
    S.pendingToggle.clear();
    if(S.schedTimer){clearInterval(S.schedTimer);S.schedTimer=null}
    stopLoopUI();
    syncTopControls();
    refresh();
  }

  function beginRec(a,t){
    const A=S.arm;S.arm=null;
    const tr=S.data.tracks[A.slot];
    S.rec={slot:A.slot,len:A.len,inst:A.inst,overdub:A.overdub&&!!tr,startAbs:a,events:A.early.slice(),
      base:A.overdub&&tr?JSON.parse(JSON.stringify(tr)):null,ending:false};
    atTime(t,refresh);
  }

  function pushUndo(slot,prev){
    S.undo.push({slot,prev:prev?JSON.parse(JSON.stringify(prev)):null});
    if(S.undo.length>UNDO_MAX)S.undo.shift();
  }

  function commitRec(cancel){
    const r=S.rec;if(!r)return;
    S.rec=null;
    if(!cancel&&r.events.length){
      const tr=S.data.tracks[r.slot];
      if(r.overdub){
        if(tr&&tr.inst===r.inst){
          pushUndo(r.slot,r.base);
          const seen=new Set(tr.events.map(e=>e.tick+':'+e.note));
          r.events.forEach(e=>{const k=e.tick+':'+e.note;if(!seen.has(k)){seen.add(k);tr.events.push({tick:e.tick,note:e.note})}});
          tr.events.sort((a,b)=>a.tick-b.tick||a.note-b.note);
        }
      }else{
        pushUndo(r.slot,tr);
        S.data.tracks[r.slot]={inst:r.inst,muted:false,len:r.len,events:r.events.slice().sort((a,b)=>a.tick-b.tick||a.note-b.note)};
      }
      save(S.data);
    }
    refresh();
  }

  function schedulerStep(){
    if(!S.alive||!S.playing)return;
    const td=tickDur();
    const now=nowTime();
    const horizon=now+.1;
    while(S.nextTickTime<horizon){
      const t=S.nextTickTime;
      const when=S.clockCtx?t:undefined;
      const a=S.abs;

      // next-bar quantized mute/unmute toggles
      if(a>=0&&a%BAR_TICKS===0&&S.pendingToggle.size>0){
        let changed=false;
        S.pendingToggle.forEach(slot=>{const tr=S.data.tracks[slot];if(tr){tr.muted=!tr.muted;changed=true;if(W.JamAudio&&W.JamAudio.setTrack)W.JamAudio.setTrack(slot,!tr.muted,when)}});
        S.pendingToggle.clear();
        if(changed){save(S.data);atTime(t,refresh)}
      }
      // an armed pad starts recording on the next bar line (beat 1), or right after the count-in
      if(S.arm&&!S.rec&&a>=0&&a%BAR_TICKS===0)beginRec(a,t);
      // one pass done: the pad keeps looping; the take is committed just after its last step has sounded
      if(S.rec&&!S.rec.ending&&a>=S.rec.startAbs+S.rec.len){
        S.rec.ending=true;
        const rr=S.rec;
        atTime(t+.02,()=>{if(S.rec===rr)commitRec(false)});
      }
      // beats: count-in + metronome click, beat UI
      if(a%BEAT_TICKS===0){
        const counting=a<0;
        const recOn=S.rec&&!S.rec.ending&&a>=S.rec.startAbs;
        const accent=((a%BAR_TICKS)+BAR_TICKS)%BAR_TICKS===0;
        if(W.JamAudio&&(counting||(S.data.metronome&&(recOn||S.arm))))W.JamAudio.metro(accent,when,counting?.42:.3);
        atTime(t,()=>onBeat(a));
      }
      // loop playback
      if(a>=0){
        const activeCnt=activeTrackCount();
        const gainScale=mixScale(activeCnt);
        for(let i=0;i<SLOTS;i++){
          const tr=S.data.tracks[i];
          if(tr&&!tr.muted){
            const tk=a%tr.len;
            for(const ev of tr.events)if(ev.tick===tk)triggerSound(tr.inst,ev.note,S.fam,when,gainScale,i);
          }
          const r=S.rec;
          if(r&&r.slot===i&&a>=r.startAbs+r.len){   // a finished take plays on before its commit lands
            const tk=a%r.len;
            for(const ev of r.events)if(ev.tick===tk)triggerSound(r.inst,ev.note,S.fam,when,gainScale,i);
          }
        }
      }
      S.abs++;
      S.nextTickTime+=td;
    }
  }

  // ---- Arming: an empty pad records a new loop; with Overdub on, a filled pad gets a layer
  function armSlot(slot,overdub){
    if(S.rec)commitRec(false);
    const tr=S.data.tracks[slot];
    if(overdub&&!tr)overdub=false;
    if(overdub){
      if(tr.muted){tr.muted=false;save(S.data);if(W.JamAudio&&W.JamAudio.setTrack)W.JamAudio.setTrack(slot,true)}
      S.pendingToggle.delete(slot);
      if(S.data.selectedInst!==tr.inst){S.data.selectedInst=tr.inst;save(S.data);renderStrip();renderDeck()}
    }
    S.arm={slot,len:overdub?tr.len:S.data.bars*BAR_TICKS,inst:overdub?tr.inst:S.data.selectedInst,overdub,early:[]};
    if(!S.playing)startTransport(S.data.countIn?BAR_TICKS:0);   // stopped: record now (or after a 4-beat count-in)
    refresh();
  }

  // ---- Pad tap & long-press handlers
  function onPadTap(slot){
    ensureAudioReady();
    if(S.eraseMode){
      if(S.data.tracks[slot]||(S.rec&&S.rec.slot===slot)||(S.arm&&S.arm.slot===slot))clearSlot(slot);
      S.eraseMode=false;
      eraseBtn.classList.remove('on');
      eraseBtn.setAttribute('aria-pressed','false');
      refresh();
      return;
    }
    if(S.rec&&S.rec.slot===slot){
      if(!S.rec.ending)commitRec(false);   // finish this take early
      return;
    }
    if(S.arm&&S.arm.slot===slot){   // tap again: not now
      S.arm=null;
      if(S.playing&&S.abs<=0&&!hasAnyTracks())stopTransport();
      refresh();
      return;
    }
    const tr=S.data.tracks[slot];
    if(!tr){armSlot(slot,false);return}
    if(S.data.overdub){armSlot(slot,true);return}

    if(S.playing){
      if(S.pendingToggle.has(slot))S.pendingToggle.delete(slot);
      else S.pendingToggle.add(slot);
      renderGrid();
    }else{
      tr.muted=!tr.muted;
      if(W.JamAudio&&W.JamAudio.setTrack)W.JamAudio.setTrack(slot,!tr.muted);
      save(S.data);
      refresh();
    }
  }

  function clearSlot(slot){
    if(S.rec&&S.rec.slot===slot){S.rec=null}
    if(S.arm&&S.arm.slot===slot)S.arm=null;
    S.pendingToggle.delete(slot);
    S.undo=S.undo.filter(u=>u.slot!==slot);
    S.data.tracks[slot]=null;
    if(W.JamAudio&&W.JamAudio.clearFade)W.JamAudio.clearFade([slot],150);   // Audio Polish: short smooth fade instead of a hard cut
    save(S.data);
    refresh();
  }

  function clearAllTracks(){
    S.arm=null;S.rec=null;
    S.pendingToggle.clear();
    S.undo=[];
    S.data.tracks=Array.from({length:SLOTS},()=>null);
    if(W.JamAudio&&W.JamAudio.clearFade)W.JamAudio.clearFade(null,150);   // Audio Polish: ~150 ms fade-out of the mix
    save(S.data);
    refresh();
  }

  function undo(){
    if(S.rec){commitRec(true);setStatus('Undone!');return true}
    if(S.arm){S.arm=null;refresh();return true}
    const u=S.undo.pop();if(!u)return false;
    S.data.tracks[u.slot]=u.prev?JSON.parse(JSON.stringify(u.prev)):null;
    S.pendingToggle.delete(u.slot);
    save(S.data);
    refresh();
    setStatus('Undone!');
    return true;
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

  // ---- Wire top, control & tool buttons
  function setBpm(bpm){
    if(![85,100,118].includes(bpm))return;
    if(S.playing){const n=60/(bpm*BEAT_TICKS);S.t0=S.nextTickTime-S.abs*n}   // keep the playhead where it is
    S.data.bpm=bpm;save(S.data);syncTopControls();
  }
  tempoBtn.onclick=()=>{
    ensureAudioReady();
    const idx=TEMPOS.findIndex(x=>x.bpm===S.data.bpm);
    setBpm(TEMPOS[(idx+1)%TEMPOS.length].bpm);
  };
  playBtn.onclick=()=>{
    ensureAudioReady();
    if(S.playing)stopTransport();
    else startTransport(0);
  };
  function setBars(b){
    if(!BAR_OPTS.includes(b))return;
    S.data.bars=b;save(S.data);
    if(S.arm&&!S.arm.overdub)S.arm.len=b*BAR_TICKS;
    syncCtrls();
    if(S.playing)drawLoop();
  }
  barsBtn.onclick=()=>{ensureAudioReady();setBars(BAR_OPTS[(BAR_OPTS.indexOf(S.data.bars)+1)%BAR_OPTS.length])};
  const toggle=k=>()=>{S.data[k]=!S.data[k];save(S.data);refresh()};
  metroBtn.onclick=toggle('metronome');
  countBtn.onclick=toggle('countIn');
  overdubBtn.onclick=toggle('overdub');
  undoBtn.onclick=()=>{ensureAudioReady();undo()};

  eraseBtn.onclick=()=>{
    S.eraseMode=!S.eraseMode;
    eraseBtn.classList.toggle('on',S.eraseMode);
    eraseBtn.setAttribute('aria-pressed',S.eraseMode?'true':'false');
    refresh();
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

  // ---- Cohesion P2: "Drop in a tune". The child's saved and found tunes (api.tunes, newest first; game.js reads them from the Song Jar)
  // drop straight into the first empty loop as a melody track in the family's own instrument voice, repeated to fill the loop, so it
  // loops with their groove. Notes snap to Jam Pad's scale-locked pads (do re mi sol la), so it always fits the other loops. Undo
  // takes it back out. No tunes yet = no button (nothing locked or greyed out).
  function dropTunes(){return (Array.isArray(api.tunes)?api.tunes:[]).filter(t=>t&&Array.isArray(t.steps)&&t.steps.length>=2).slice(0,6)}
  // Ancient Echoes this child has met (api.ancientTunes, from game.js; met only, current family first). Never the ones not found yet.
  function ancientTunes(){return (Array.isArray(api.ancientTunes)?api.ancientTunes:[]).filter(t=>t&&t.ancient&&Array.isArray(t.notes)&&t.notes.filter(x=>x&&x[0]).length>=2)}
  const sigInst=()=>{const v=W.FamilyMusic&&W.FamilyMusic.prof(fam)&&W.FamilyMusic.prof(fam).voice;return INST_MAP[v]?v:'musicbox'};
  // An Ancient Echo's whole sung hook -> a Jam Pad melody track. Song v2 notes [degree 1-7, octave, ticks, half-steps] at tpb 12 become
  // Jam Pad ticks (4 a beat); rests (degree 0) leave a gap. Jam Pad's pads are the pentatonic do re mi sol la (2 octaves), so each note
  // moves to the nearest pad by pitch, folded by octaves into the pads' range so low / high hooks keep their shape. A hook longer than
  // the longest loop (8 bars) is gently slowed to fit, so none of it is cut off.
  const JP_SEMI=NOTE_STEPS.map(s=>SCALE[((s%7)+7)%7]+12*Math.floor(s/7));
  function ancientPad(x){let m=SCALE[clamp((x[0]|0)-1,0,6)]+12*(x[1]|0)+(x[3]|0);const lo=JP_SEMI[0],hi=JP_SEMI[JP_SEMI.length-1];
    while(m<lo)m+=12;while(m>hi)m-=12;let b=0;JP_SEMI.forEach((p,i)=>{if(Math.abs(p-m)<Math.abs(JP_SEMI[b]-m))b=i});return b}
  function ancientTrack(t){
    const tpb=t.tpb>0?t.tpb:12,k=BEAT_TICKS/tpb,on=[];let pos=0;
    t.notes.forEach(x=>{if(!Array.isArray(x))return;if(x[0])on.push({at:pos,note:ancientPad(x)});pos+=Math.max(0,+x[2]||0)});
    if(on.length<2||!(pos>0))return null;
    const MAX=LEN_OPTS[LEN_OPTS.length-1];let one=Math.max(1,Math.round(pos*k));const fit=one>MAX?MAX/one:1;one=Math.min(MAX,Math.round(one*fit));
    const base=[],used=new Set();
    on.forEach(e=>{let tk=Math.min(one-1,Math.round(e.at*k*fit));while(used.has(tk+':'+e.note)&&tk<one-1)tk++;if(used.has(tk+':'+e.note))return;used.add(tk+':'+e.note);base.push({tick:tk,note:e.note})});   // only the same note twice on one tick is nudged
    const want=S.data.bars*BAR_TICKS,len=one<=want?want:(LEN_OPTS.find(L=>L>=one)||MAX);
    const events=[];for(let at=0;at===0||at+one<=len;at+=one)base.forEach(e=>{if(at+e.tick<len)events.push({tick:at+e.tick,note:e.note})});
    return normTrack({inst:sigInst(),muted:false,len,events});
  }
  function tuneTrack(t){
    if(t&&t.ancient)return ancientTrack(t);
    const idx=s=>{let b=0;NOTE_STEPS.forEach((p,i)=>{if(Math.abs(p-s)<Math.abs(NOTE_STEPS[b]-s))b=i});return b};
    const steps=t.steps.slice(0,16).map(x=>x|0);
    const tk=Array.isArray(t.ticks)&&t.ticks.length>=steps.length?t.ticks.slice(0,steps.length).map(x=>clamp(Math.round((x|0)/6),2,8)):steps.map(()=>BEAT_TICKS);   // Song Jar ticks are 24 a beat
    const one=tk.reduce((a,b)=>a+b,0),want=S.data.bars*BAR_TICKS,len=one<=want?want:(LEN_OPTS.find(L=>L>=one)||LEN_OPTS[LEN_OPTS.length-1]);
    const events=[];for(let at=0;at===0||at+one<=len;at+=one){let x=at;steps.forEach((s,i)=>{if(x<len)events.push({tick:x,note:idx(s)});x+=tk[i]})}
    return normTrack({inst:sigInst(),muted:false,len,events});
  }
  function dropTune(t){if(!t)return -1;closeTuneSheet();
    const slot=S.data.tracks.findIndex((x,i)=>!x&&!(S.rec&&S.rec.slot===i)&&!(S.arm&&S.arm.slot===i));
    if(slot<0){setStatus('All 12 loops are full! Clear one first.');return -1}
    const tr=tuneTrack(t);if(!tr)return -1;
    pushUndo(slot,null);S.data.tracks[slot]=tr;save(S.data);
    const inst=instById(tr.inst);if(W.JamAudio&&W.JamAudio.renderNote&&getCtx())NOTE_STEPS.forEach((_,i)=>{try{W.JamAudio.renderNote(inst.id,noteOpts(inst.id,i,fam).midi)}catch(e){}});
    S.dropped={slot,title:String(t.title||'Your tune'),inst:tr.inst,len:tr.len,count:tr.events.length};
    if(!S.playing)startTransport(0);
    refresh();setStatus('🎶 '+S.dropped.title+' is looping!');
    const p=gridEl.querySelector('[data-slot="'+slot+'"]');if(p&&!S.lowfx){p.classList.remove('jp-dropin');void p.offsetWidth;p.classList.add('jp-dropin')}
    later(()=>{if(statusEl.textContent.indexOf('is looping')>0)setStatus(defaultStatus())},2600);
    return slot}
  function closeTuneSheet(){const sh=root.querySelector('.jp-tunesheet');if(sh)sh.remove()}
  function openTuneSheet(){closeTuneSheet();const J=dropTunes(),A=ancientTunes();if(!J.length&&!A.length)return;
    const L=J.concat(A),heads=J.length&&A.length;
    const dots=t=>(t.ancient?t.notes.filter(x=>Array.isArray(x)&&x[0]).map(x=>NOTE_STEPS[ancientPad(x)]):t.steps).slice(0,8).map(s=>{const i=NOTE_STEPS.reduce((b,p,k)=>Math.abs(p-s)<Math.abs(NOTE_STEPS[b]-s)?k:b,0);return '<i style="background:'+NOTE_COLORS[i]+'"></i>'}).join('');
    const row=(t,i)=>'<button type="button" class="jp-ts-tune'+(t.ancient?' ancient':'')+'" data-ti="'+i+'"'+(t.ancient?' data-anc="'+String(t.id||'').replace(/[^\w-]/g,'')+'"':'')+'><span class="jp-ts-t">'+String(t.title||(t.ancient?'Ancient Echo':'Your tune')).replace(/[<>&]/g,'')+'</span><span class="jp-ts-d">'+dots(t)+'</span></button>';
    const sh=document.createElement('div');sh.className='jp-tunesheet';sh.setAttribute('role','dialog');sh.setAttribute('aria-label','Drop in a tune');
    sh.innerHTML='<div class="jp-ts-top"><b>Drop in a tune</b><button type="button" class="jp-ts-x" aria-label="Close">✕</button></div><div class="jp-ts-list">'+
      (heads?'<div class="jp-ts-h">Your tunes</div>':'')+J.map((t,i)=>row(t,i)).join('')+
      (A.length?'<div class="jp-ts-h jp-ts-ha"><i class="jp-ts-star" aria-hidden="true">✦</i>Ancient Echoes</div>':'')+A.map((t,i)=>row(t,J.length+i)).join('')+'</div>';
    root.appendChild(sh);   // over the whole Jam Pad, so the child's tunes and found Ancient Echoes fit on small phones
    sh.querySelector('.jp-ts-x').onclick=closeTuneSheet;
    sh.querySelectorAll('[data-ti]').forEach(b=>b.onclick=()=>dropTune(L[+b.dataset.ti]))}
  S.dropTune=dropTune;S.openTuneSheet=openTuneSheet;

  S.selectInstrument=selectInstrument;
  S.clearSlot=clearSlot;
  S.clearAllTracks=clearAllTracks;
  S.togglePlay=()=>S.playing?stopTransport():startTransport(0);
  S.setBpm=setBpm;
  S.setBars=setBars;
  S.undoPass=undo;
  S.set=(k,v)=>{if(['metronome','countIn','overdub'].includes(k)){S.data[k]=!!v;save(S.data);refresh()}};
  S.rawAbs=rawAbs;

  syncTopControls();
  renderStrip();
  renderDeck();
  refresh();
  // Wave 6+: a soft hello in the family's own scale colour (its colour tone), once when Jam Pad opens
  if(api.dropTune)later(()=>dropTune(api.dropTune),650);   // Cohesion P2: "Drop it in Jam Pad!" from a game's end card
  S.colourTm=setTimeout(()=>{if(!S.alive||!W.FamilyMusic||!W.FamilyMusic.colourNote||!W.EchoBack)return;const m=W.FamilyMusic.colourNote(fam,0);if(m!=null)try{W.EchoBack.playNote(fam,0,{midi:m,vol:.35})}catch(e){}},450);
}

// ---- Saved-jam playback for the Song Jar (no Jam Pad screen needed)
// Plays a saved board's unmuted tracks with their own instruments at its saved bpm, starting on the next downbeat, for 'loops'
// full passes of the longest loop (default 2), then stops by itself. stopSong() ends it early (Stop, another song, closing the jar).
let song=null;
function songLoopTicks(b){let L=b.bars*BAR_TICKS;b.tracks.forEach(t=>{if(t&&t.len>L)L=t.len});return L}
function stopSong(){
  if(!song)return;
  const P=song;song=null;
  clearInterval(P.timer);clearTimeout(P.endTm);
  if(W.JamAudio)W.JamAudio.stopAll();
  if(P.onStop)try{P.onStop(P.why||'stop')}catch(e){}
}
async function playSong(board,opts){
  opts=opts||{};
  stopSong();
  const b=repair(Object.assign({v:SCHEMA},board||{}));
  if(!b.tracks.some(t=>t&&!t.muted))return false;
  if(W.Sound&&typeof W.Sound.unlock==='function'){try{W.Sound.unlock()}catch(e){}}
  const c=getCtx();if(!c)return false;
  if(c.state!=='running'){try{await c.resume()}catch(e){}}
  const A=W.JamAudio;if(!A)return false;
  A.ensureBus();
  const fam=opts.fam||'twitchel';
  const jobs=[A.loadDrums()];
  b.tracks.forEach(t=>{
    if(!t)return;
    const inst=instById(t.inst);
    if(inst.id==='natural')jobs.push(A.loadEcho(fam,NOTE_STEPS));
    else if(inst.type==='melody')NOTE_STEPS.forEach((_,i)=>A.renderNote(inst.id,noteOpts(inst.id,i,fam).midi));
  });
  const P={timer:null,endTm:null,onStop:opts.onStop,onBeat:opts.onBeat,why:null,fam};
  song=P;
  await Promise.all(jobs.map(j=>Promise.resolve(j).catch(()=>null)));
  if(song!==P)return false;
  if(c.state!=='running')return (stopSong(),false);
  const td=60/(b.bpm*BEAT_TICKS),L=songLoopTicks(b),loops=Math.max(1,opts.loops||2);
  const active=b.tracks.filter(t=>t&&!t.muted).length,gain=mixScale(active)*(opts.gain>0?Math.min(1,opts.gain):1);   // opts.gain: My music under a game
  const t0=c.currentTime+.08;
  let abs=0,next=t0,beat=-1;
  const step=()=>{
    if(song!==P)return;
    const horizon=c.currentTime+.1;
    while(next<horizon&&abs<L*loops){
      for(let i=0;i<SLOTS;i++){
        const tr=b.tracks[i];
        if(tr&&!tr.muted){const tk=abs%tr.len;for(const ev of tr.events)if(ev.tick===tk)triggerSound(tr.inst,ev.note,fam,next,gain)}
      }
      if(abs%BEAT_TICKS===0&&P.onBeat){const bb=abs/BEAT_TICKS;setTimeout(()=>{if(song===P&&bb!==beat){beat=bb;try{P.onBeat(bb)}catch(e){}}},Math.max(0,(next-c.currentTime)*1000))}
      abs++;next+=td;
    }
    if(abs>=L*loops){
      clearInterval(P.timer);
      P.endTm=setTimeout(()=>{if(song===P){P.why='end';song=null;if(P.onStop)try{P.onStop('end')}catch(e){}}},Math.max(0,(next+.6-c.currentTime)*1000));
    }
  };
  P.timer=setInterval(step,25);
  step();
  return true;
}
function loadSong(board){   // put a saved jam's tracks, bpm and bars on the active board (loop options stay as they are)
  const b=repair(Object.assign({v:SCHEMA},board||{}));
  const d=load();
  d.tracks=b.tracks;d.bpm=b.bpm;d.bars=b.bars;
  return save(d);
}

const JP={
  KEY,SCHEMA,SLOTS,TEMPOS,INSTRUMENTS,STARTER_IDS,NOTE_STEPS,BAR_OPTS,
  unlockedInstruments,load,save,clearStorage,repair,start,stop,
  state:()=>cur?{
    playing:cur.playing,
    bpm:cur.data.bpm,
    bars:cur.data.bars,
    metronome:cur.data.metronome,
    countIn:cur.data.countIn,
    overdub:cur.data.overdub,
    selectedInst:cur.data.selectedInst,
    countInSlot:cur.arm&&cur.playing&&cur.abs<=0?cur.arm.slot:-1,
    armSlot:cur.arm?cur.arm.slot:-1,
    recSlot:cur.rec?cur.rec.slot:-1,
    recOverdub:!!(cur.rec&&cur.rec.overdub),
    recLen:cur.rec?cur.rec.len:0,
    undoDepth:cur.undo.length,
    eraseMode:cur.eraseMode,
    tracks:cur.data.tracks.map(t=>t?{inst:t.inst,muted:t.muted,len:t.len,count:t.events.length}:null),
    dropped:cur.dropped||null
  }:null,
  dropTune:t=>cur&&cur.dropTune?cur.dropTune(t):-1,
  openTuneSheet:()=>cur&&cur.openTuneSheet&&cur.openTuneSheet(),
  selectInstrument:id=>cur&&cur.selectInstrument(id),
  clearSlot:i=>cur&&cur.clearSlot(i),
  clearAll:()=>cur&&cur.clearAllTracks(),
  togglePlay:()=>cur&&cur.togglePlay(),
  setBpm:b=>cur&&cur.setBpm(b),
  setBars:b=>cur&&cur.setBars(b),
  undo:()=>cur&&cur.undoPass(),
  setOption:(k,v)=>cur&&cur.set(k,v),
  position:()=>cur&&cur.playing?cur.rawAbs():null,
  saveToJar:()=>cur&&cur.saveToJar?cur.saveToJar():null,
  playSong,stopSong,loadSong,songPlaying:()=>!!song,
  ready:id=>{   // every pad of an instrument has its buffer (drums decoded, Echo's notes preloaded, voices rendered)
    if(!cur||!W.JamAudio)return false;
    const inst=instById(id),n=inst.type==='drums'?4:8;
    for(let i=0;i<n;i++){if(!W.JamAudio.hasBuffer(inst.id,i,inst.type==='drums'?{}:noteOpts(inst.id,i,cur.fam)))return false}
    return true;
  }
};

W.JamPad=JP;
if(typeof module!=='undefined')module.exports=JP;
})(typeof window!=='undefined'?window:globalThis);
