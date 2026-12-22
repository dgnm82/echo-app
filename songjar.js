// SongJar (Wave 2): persistent child musical collection across Echoes.
// Lives beside the Echo save (survives farewell / New Echo; cleared only on full "Start over").
// Basic notes in Echo It Back are never locked — the Song Jar adds fun extras:
//   1. Discovered 3-4 note musical phrases from games (immediately join Echo It Back's tune rotation).
//   2. Swappable instrument voices for Echo It Back (Echo's natural voice + 3 unlockable timbres).
// Phase 2 (Wave 4): bonus sparkle notes. Finding SPARKLE.need tunes unlocks extra high (do', re', mi') and low (low sol, low la, low ti)
// scale notes; the child can switch them on or off for Echo It Back in the Song Jar. The basic notes are always there either way.
(function(W){
const KEY='echo-songjar-v1';
const TPB=24;

// Instrument voices: Echo's natural voice is always unlocked; 3 extra timbres unlock via glowing notes.
const VOICES=[
  {id:'natural',  label:"Echo's Voice", short:'Echo',      icon:'🎵', need:0,  desc:'Your Echo singing along'},
  {id:'musicbox', label:'Music Box',    short:'Music Box', icon:'✨', need:10, desc:'Sparkly bell chimes'},
  {id:'marimba',  label:'Marimba',      short:'Marimba',   icon:'🪵', need:25, desc:'Warm wooden taps'},
  {id:'flute',    label:'Soft Flute',   short:'Flute',     icon:'🍃', need:45, desc:'Gentle breezy notes'}
];

// Curated real 3-4 note musical phrases (diatonic steps 0..5 so every pad tier can play them right away).
const PHRASES=[
  {id:'sunbeam',   title:'Sunbeam Hop',    steps:[0,2,4,2], bpm:104},
  {id:'clover',    title:'Clover Skip',    steps:[0,1,2,4], bpm:106},
  {id:'breeze',    title:'Meadow Breeze',  steps:[4,2,1,0], bpm:100},
  {id:'puddle',    title:'Puddle Splash',  steps:[2,4,5,4], bpm:108},
  {id:'starlight', title:'Starlight Step', steps:[0,2,4],   bpm:100},
  {id:'dewdrop',   title:'Dewdrop Bounce', steps:[4,3,2,4], bpm:106},
  {id:'acorn',     title:'Acorn Roll',     steps:[0,2,1,0], bpm:102},
  {id:'berry',     title:'Berry Pop',      steps:[2,3,4,2], bpm:108},
  {id:'firefly',   title:'Firefly Glow',   steps:[4,5,4,2], bpm:100},
  {id:'rainbow',   title:'Rainbow Arc',    steps:[0,2,4,5], bpm:104}
];

// Phase 2 bonus notes, as diatonic steps (do 0, do' 7, low sol -3). Only steps with a recorded note for that family.
const SPARKLE={need:3,label:'Sparkle Notes',
  high:{slyte:[7,8,9],twitchel:[7,8,9],whimber:[7,8]},
  low:{slyte:[-1],twitchel:[-3,-2,-1],whimber:[-3,-2,-1]}};
const sparkleSteps=fam=>((SPARKLE.high[fam]||[]).concat(SPARKLE.low[fam]||[])).sort((a,b)=>a-b);

const MAX_MY_TUNES=12;
function empty(){return {v:1,notes:0,voice:'natural',voices:['natural'],phrases:[],myTunes:[],sparkle:true}}

function voiceIds(){return VOICES.map(v=>v.id)}
function voiceById(id){return VOICES.find(v=>v.id===id)||VOICES[0]}
function phraseById(id){return PHRASES.find(p=>p.id===id)||null}

function normPhrase(p){
  if(!p||typeof p!=='object')return null;
  const base=p.id?phraseById(p.id):null;
  const steps=Array.isArray(p.steps)&&p.steps.length>=3?p.steps.map(x=>Math.max(-6,Math.min(13,x|0)))   // Wave 4: found tunes may use the bonus low / high sparkle notes
    :base?base.steps.slice():null;
  if(!steps)return null;
  return {
    id:String(p.id||(base&&base.id)||('p_'+steps.join('_'))),
    title:String(p.title||(base&&base.title)||'Meadow Tune'),
    steps,
    bpm:Math.max(60,Math.min(160,(p.bpm||(base&&base.bpm)||104)|0)),
    source:String(p.source||'Meadow Dash'),
    foundAt:typeof p.foundAt==='number'?p.foundAt:Date.now()
  };
}

function normMyTune(t,idx){
  if(!t||typeof t!=='object')return null;
  const steps=Array.isArray(t.steps)&&t.steps.length>=2?t.steps.slice(0,16).map(x=>Math.max(-6,Math.min(13,x|0))):null;
  if(!steps)return null;
  const ticks=Array.isArray(t.ticks)&&t.ticks.length===steps.length?t.ticks.map(x=>Math.max(6,Math.min(48,x|0))):steps.map(()=>12);
  return {
    id:String(t.id||('my_'+Date.now()+'_'+(idx||0))),
    title:String(t.title||('My Tune '+((idx||0)+1))),
    steps,
    ticks,
    bpm:Math.max(60,Math.min(160,(t.bpm||100)|0)),
    fam:String(t.fam||'twitchel'),
    savedAt:typeof t.savedAt==='number'?t.savedAt:Date.now()
  };
}

function repair(j){
  if(!j||typeof j!=='object')return empty();
  const notes=Math.max(0,Math.floor(+j.notes||0));
  const valid=new Set(voiceIds());
  const unlocked=new Set(['natural']);
  if(Array.isArray(j.voices))for(const id of j.voices)if(valid.has(id))unlocked.add(id);
  for(const v of VOICES)if(notes>=v.need)unlocked.add(v.id);
  const voices=VOICES.map(v=>v.id).filter(id=>unlocked.has(id));
  const voice=unlocked.has(j.voice)?j.voice:'natural';
  const seen=new Set(),phrases=[];
  if(Array.isArray(j.phrases)){
    for(const raw of j.phrases){
      const np=normPhrase(raw);
      if(np&&!seen.has(np.id)){seen.add(np.id);phrases.push(np)}
    }
  }
  const mySeen=new Set(),myTunes=[];
  if(Array.isArray(j.myTunes)){
    for(let i=0;i<j.myTunes.length&&myTunes.length<MAX_MY_TUNES;i++){
      const mt=normMyTune(j.myTunes[i],i);
      if(mt&&!mySeen.has(mt.id)){mySeen.add(mt.id);myTunes.push(mt)}
    }
  }
  return {v:1,notes,voice,voices,phrases,myTunes,sparkle:j.sparkle!==false};   // Phase 1 jars (no sparkle field) start with sparkle notes on
}

function storage(){try{return W.localStorage}catch(e){return null}}

function load(){
  const st=storage();let raw=null;
  try{raw=st?JSON.parse(st.getItem(KEY)||'null'):null}catch(e){}
  return repair(raw);
}

function save(jar){
  const clean=repair(jar);
  const st=storage();
  try{if(st)st.setItem(KEY,JSON.stringify(clean));return true}catch(e){return false}
}

function clear(){
  const st=storage();
  try{if(st)st.removeItem(KEY)}catch(e){}
}

function addNotes(count,source){
  const add=Math.max(0,Math.floor(+count||0));
  const jar=load();
  if(!add)return {added:0,total:jar.notes,unlockedVoices:[],jar};
  const before=new Set(jar.voices);
  jar.notes+=add;
  const newly=[];
  for(const v of VOICES){
    if(jar.notes>=v.need&&!before.has(v.id)){
      jar.voices.push(v.id);
      newly.push(v);
    }
  }
  const saved=repair(jar);
  save(saved);
  return {added:add,total:saved.notes,unlockedVoices:newly,jar:saved,source:source||''};
}

function discoverPhrase(opts){
  opts=opts||{};
  const jar=load();
  const have=new Set(jar.phrases.map(p=>p.id));
  let pick=null;
  if(opts.id){
    pick=phraseById(opts.id)||normPhrase(opts);
  }else if(Array.isArray(opts.steps)&&opts.steps.length>=3){
    pick=normPhrase(opts);
  }else{
    pick=PHRASES.find(p=>!have.has(p.id))||PHRASES[jar.phrases.length%PHRASES.length];
  }
  if(!pick)return {phrase:null,isNew:false,jar};
  const existing=jar.phrases.find(p=>p.id===pick.id);
  if(existing)return {phrase:existing,isNew:false,jar};
  const entry=normPhrase({
    id:pick.id,
    title:pick.title,
    steps:pick.steps,
    bpm:pick.bpm,
    source:opts.source||'Meadow Dash',
    foundAt:typeof opts.now==='number'?opts.now:Date.now()
  });
  jar.phrases.push(entry);
  const saved=repair(jar);
  save(saved);
  return {phrase:entry,isNew:true,jar:saved};
}

function unlockedVoices(jar){
  const j=jar?repair(jar):load();
  return VOICES.filter(v=>j.voices.includes(v.id));
}

function nextVoice(jar){
  const j=jar?repair(jar):load();
  return VOICES.find(v=>!j.voices.includes(v.id))||null;
}

function activeVoice(jar){
  const j=jar?repair(jar):load();
  return voiceById(j.voice);
}

function setVoice(id){
  const jar=load();
  if(!jar.voices.includes(id))return voiceById(jar.voice);
  jar.voice=id;
  save(jar);
  return voiceById(id);
}

function cycleVoice(){
  const jar=load();
  if(jar.voices.length<=1)return voiceById(jar.voice);
  const idx=jar.voices.indexOf(jar.voice);
  const next=jar.voices[(idx+1)%jar.voices.length];
  jar.voice=next;
  save(jar);
  return voiceById(next);
}

// ---- Phase 2: bonus sparkle notes (unlocked by finding tunes; never takes a basic note away)
function sparkleUnlocked(jar){const j=jar?repair(jar):load();return j.phrases.length>=SPARKLE.need}
function sparkleOn(jar){const j=jar?repair(jar):load();return j.phrases.length>=SPARKLE.need&&j.sparkle!==false}
function setSparkle(on){const jar=load();jar.sparkle=!!on;save(jar);return sparkleOn(jar)}
// the bonus steps to add beside the child's pads (none while locked or switched off)
function bonusPads(fam,basePads,jar){if(!sparkleOn(jar))return [];const have=new Set(basePads||[]);return sparkleSteps(fam).filter(s=>!have.has(s))}

// Convert a SongJar phrase to Echo It Back note tuples [[degree, oct, ticks], ...]
function toEibNotes(steps){
  return (steps||[]).map(s=>{
    const o=Math.floor(s/7),d=((s%7)+7)%7+1;
    return [d,o,TPB];
  });
}

// Return discovered phrases formatted as Echo It Back tunes that fit the given playable pads.
function eibTunes(pads,jar){
  const j=jar?repair(jar):load();
  const allow=Array.isArray(pads)&&pads.length?new Set(pads):null;
  const out=[];
  for(const p of j.phrases){
    if(allow&&!p.steps.every(s=>allow.has(s)))continue;
    out.push({
      id:'jar:'+p.id,
      title:p.title,
      n:toEibNotes(p.steps),
      bpm:p.bpm||104,
      jar:p
    });
  }
  return out;
}

// Helper for dev / testing: unlock all voices and optionally add sample phrases.
function unlockAll(withPhrases){
  const jar=load();
  jar.notes=Math.max(jar.notes,50);
  jar.voices=voiceIds();
  if(withPhrases){
    for(const p of PHRASES.slice(0,3)){
      if(!jar.phrases.some(x=>x.id===p.id))jar.phrases.push(normPhrase({id:p.id,title:p.title,steps:p.steps,bpm:p.bpm,source:'Meadow Dash'}));
    }
  }
  const saved=repair(jar);
  save(saved);
  return saved;
}

// Wave 5.1A: optional Save for child's invented "a new one" tunes (never auto-saved; survives cross-Echo farewells)
function myTunes(jar){const j=jar?repair(jar):load();return j.myTunes.slice()}
function saveMyTune(opts){
  opts=opts||{};
  const jar=load();
  const steps=Array.isArray(opts.steps)?opts.steps.slice(0,16).map(x=>Math.max(-6,Math.min(13,x|0))):[];
  if(steps.length<2)return {tune:null,isNew:false,jar};
  const key=steps.join(',');
  const existing=jar.myTunes.find(t=>t.steps.join(',')===key);
  if(existing)return {tune:existing,isNew:false,jar};
  const num=jar.myTunes.length+1;
  const entry=normMyTune({
    id:opts.id||('my_'+Date.now().toString(36)+'_'+Math.floor(Math.random()*1000)),
    title:opts.title||('My Tune '+num),
    steps,
    ticks:Array.isArray(opts.ticks)&&opts.ticks.length===steps.length?opts.ticks:steps.map(()=>12),
    bpm:opts.bpm||100,
    fam:opts.fam||'twitchel',
    savedAt:typeof opts.now==='number'?opts.now:Date.now()
  },jar.myTunes.length);
  jar.myTunes.unshift(entry);
  if(jar.myTunes.length>MAX_MY_TUNES)jar.myTunes.length=MAX_MY_TUNES;
  const saved=repair(jar);
  save(saved);
  return {tune:entry,isNew:true,jar:saved};
}
function removeMyTune(id){
  const jar=load();
  const before=jar.myTunes.length;
  jar.myTunes=jar.myTunes.filter(t=>t.id!==id);
  const saved=repair(jar);
  save(saved);
  return {removed:jar.myTunes.length<before,jar:saved};
}

const SJ={KEY,VOICES,PHRASES,SPARKLE,MAX_MY_TUNES,sparkleSteps,sparkleUnlocked,sparkleOn,setSparkle,bonusPads,empty,repair,load,save,clear,addNotes,discoverPhrase,myTunes,saveMyTune,removeMyTune,
  unlockedVoices,nextVoice,activeVoice,setVoice,cycleVoice,voiceById,phraseById,
  toEibNotes,eibTunes,unlockAll};

W.SongJar=SJ;
if(typeof module!=='undefined')module.exports=SJ;
})(typeof window!=='undefined'?window:globalThis);
