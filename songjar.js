// SongJar (Wave 2 + Wave 5.2): persistent child musical collection across Echoes.
// Lives beside the Echo save (survives farewell / New Echo; cleared only on full "Start over").
// Basic notes and all 4 starter voices (Echo, Music Box, Marimba, Soft Flute) are free from day 1 in both Echo It Back and Jam Pad.
// Song Jar adds fun extras:
//   1. Discovered 3-4 note musical phrases from games (immediately join Echo It Back's tune rotation).
//   2. Swappable starter instrument voices (all 4 free from the start).
//   3. Bonus sparkle notes (Wave 4).
//   4. Saved "My tunes" from Echo It Back and Meadow Dash "Your run song".
//   5. Phase 1 Games-to-Music milestone unlocks for bonus Jam Pad instruments & drum kits.
(function(W){
const KEY='echo-songjar-v1';
const TPB=24;

// Starter instrument voices: all 4 are free from day 1 in both Echo It Back and Jam Pad.
const VOICES=[
  {id:'natural',  label:"Echo's Voice", short:'Echo',      icon:'🎵', need:0, desc:'Your Echo singing along'},
  {id:'musicbox', label:'Music Box',    short:'Music Box', icon:'✨', need:0, desc:'Sparkly bell chimes'},
  {id:'marimba',  label:'Marimba',      short:'Marimba',   icon:'🪵', need:0, desc:'Warm wooden taps'},
  {id:'flute',    label:'Soft Flute',   short:'Flute',     icon:'🍃', need:0, desc:'Gentle breezy notes'}
];

// Phase 1 Games-to-Music bonus Jam Pad instrument unlocks (carry across Echoes).
const JAM_UNLOCKS=[
  {id:'bouncy_beat', name:'Bouncy Beat', icon:'🪘', type:'drums',  check:s=>s.pairsBoards>=2},
  {id:'funky_clav',  name:'Funky Clav',  icon:'🎹', type:'melody', check:s=>s.linesRows>=6},
  {id:'kalimba',     name:'Kalimba',     icon:'🌴', type:'melody', check:s=>s.catchTotal>=30||s.catchGolden>=1},
  {id:'steel_drum',  name:'Steel Drum',  icon:'🏝️', type:'melody', check:s=>s.dashBursts>=1},
  {id:'space_pad',   name:'Space Pad',   icon:'🌌', type:'melody', check:s=>s.pairsListenBoards>=1},
  {id:'synth_lead',  name:'Synth Lead',  icon:'⚡', type:'melody', check:s=>s.catchBestStreak>=15},
  {id:'kit_808',     name:'808 Kit',     icon:'🔊', type:'drums',  check:s=>s.dashBursts>=5||s.dashBestDist>=300},
  // Phase 2 (Wave 5.2): Stack's bell, then the first song toy for earning sounds in 3 different games
  {id:'glockenspiel',name:'Glockenspiel',icon:'🔔', type:'melody', check:s=>s.stackPerfects>=10},
  {id:'echo_harmony',name:'Echo Harmony',icon:'✨', type:'toy',    check:(s,have)=>gamesOf(have)>=3}
];
// which game earns each sound (Echo Harmony counts different games, never sounds)
const UNLOCK_GAME={bouncy_beat:'pairs',space_pad:'pairs',funky_clav:'dig',kalimba:'catch',synth_lead:'catch',steel_drum:'run',kit_808:'run',glockenspiel:'stack'};
function gamesOf(have){return new Set([...(have||[])].map(id=>UNLOCK_GAME[id]).filter(Boolean)).size}

function emptyGameStats(){
  return {
    pairsBoards:0,
    pairsListenBoards:0,
    linesRows:0,
    catchTotal:0,
    catchGolden:0,
    catchBestStreak:0,
    dashBursts:0,
    dashBestDist:0,
    stackPerfects:0
  };
}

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


// Cohesion Phase 2 (Dec 25): every family has its own 10 found tunes, named with its own words. Steps stay on 0..5 (diatonic, like
// PHRASES) so every pad tier can play them; they sound in the family's own scale colour (FamilyMusic) through its own voice.
// Old saves keep their shared PHRASES (same ids); a found tune now remembers its family (fam) so it always plays in that family's voice.
const FAM_PHRASES={
  twitchel:[['purr_hop','Purr Hop',[0,2,4,2],104],['whisker_twirl','Whisker Twirl',[0,1,2,4],106],['sunny_nap','Sunny Nap',[4,2,1,0],96],
    ['yarn_roll','Yarn Roll',[2,3,4,2],108],['paw_pat','Paw Pat',[0,2,0,4],104],['tail_swish','Tail Swish',[4,3,2,4],106],
    ['kitten_pounce','Kitten Pounce',[0,4,2,5],110],['cozy_basket','Cozy Basket',[2,1,0,2],98],['moonbeam_stretch','Moonbeam Stretch',[0,2,3,5],100],['meow_song','Meow Song',[5,4,3,2],102]],
  whimber:[['feather_flutter','Feather Flutter',[0,2,4,5],108],['twig_hop','Twig Hop',[0,1,2,0],106],['sky_swoop','Sky Swoop',[5,4,2,0],104],
    ['nest_lullaby','Nest Lullaby',[2,1,0,1],96],['branch_bounce','Branch Bounce',[0,2,1,4],108],['dawn_chirp','Dawn Chirp',[4,5,4,2],110],
    ['breezy_glide','Breezy Glide',[0,2,3,4],100],['wing_wave','Wing Wave',[2,4,2,5],104],['cloud_hop','Cloud Hop',[0,4,5,4],106],['treetop_trill','Treetop Trill',[4,3,4,5],112]],
  slyte:[['moon_howl','Moon Howl',[0,4,5,4],96],['leaf_pounce','Leaf Pounce',[2,4,2,0],106],['twilight_trot','Twilight Trot',[0,2,3,4],104],
    ['fern_hollow','Fern Hollow',[4,2,1,0],100],['ember_glow','Ember Glow',[0,3,2,0],98],['pine_path','Pine Path',[0,1,2,4],104],
    ['fox_fire','Fox Fire',[2,3,4,5],110],['starry_sniff','Starry Sniff',[5,4,2,4],102],['cozy_den','Cozy Den',[4,3,2,0],96],['pawprint_dance','Pawprint Dance',[0,2,4,2],108]],
  cloverkin:[['barn_dance','Barn Dance',[0,2,4,2],110],['hay_hop','Hay Hop',[0,4,2,4],108],['clover_patch','Clover Patch',[2,4,5,4],104],
    ['puddle_stomp','Puddle Stomp',[0,2,0,2],106],['sunny_fence','Sunny Fence',[4,5,4,2],104],['duckling_waddle','Duckling Waddle',[2,1,2,0],100],
    ['apple_bounce','Apple Bounce',[0,2,3,4],108],['haystack_climb','Haystack Climb',[0,1,2,5],104],['rooster_call','Rooster Call',[4,4,5,4],112],['meadow_fiddle','Meadow Fiddle',[5,4,2,1],106]],
  tidelings:[['kelp_sway','Kelp Sway',[0,2,1,2],98],['shell_song','Shell Song',[2,4,2,0],102],['tide_roll','Tide Roll',[0,2,4,5],104],
    ['bubble_rise','Bubble Rise',[0,1,2,4],106],['wave_hug','Wave Hug',[4,2,4,5],100],['coral_hop','Coral Hop',[2,3,4,2],108],
    ['pebble_splash','Pebble Splash',[4,5,4,2],106],['moon_tide','Moon Tide',[5,4,2,0],96],['sandy_shore','Sandy Shore',[0,4,3,2],100],['starfish_twirl','Starfish Twirl',[2,4,5,4],104]],
  glimmerlings:[['crystal_chime','Crystal Chime',[0,4,5,4],100],['gem_sparkle','Gem Sparkle',[2,3,4,2],108],['drip_drop','Drip Drop',[4,2,4,2],104],
    ['glow_path','Glow Path',[0,2,4,5],104],['cave_echo','Cave Echo',[4,2,0,2],98],['prism_twinkle','Prism Twinkle',[0,3,4,5],110],
    ['moonstone_hum','Moonstone Hum',[2,1,0,1],96],['shimmer_steps','Shimmer Steps',[0,1,2,4],106],['lantern_glow','Lantern Glow',[4,5,4,2],102],['geode_lullaby','Geode Lullaby',[5,4,3,2],96]]
};
const FAM_LIST={};
for(const f in FAM_PHRASES)FAM_LIST[f]=FAM_PHRASES[f].map(([id,title,steps,bpm])=>({id:f+'_'+id,title,steps,bpm,fam:f}));
const ALL_PHRASES=PHRASES.concat(...Object.values(FAM_LIST));
function phrasesFor(fam){return fam&&FAM_LIST[fam]?FAM_LIST[fam].slice():PHRASES.slice()}

// Phase 2 bonus notes, as diatonic steps (do 0, do' 7, low sol -3). Only steps with a recorded note for that family.
const SPARKLE={need:3,label:'Sparkle Notes',
  high:{slyte:[7,8,9],twitchel:[7,8,9],whimber:[7,8],cloverkin:[7,8,9],tidelings:[7,8,9],glimmerlings:[7,8,9]},
  low:{slyte:[-1],twitchel:[-3,-2,-1],whimber:[-3,-2,-1],cloverkin:[-3,-2,-1],tidelings:[-3,-2,-1],glimmerlings:[-3,-2,-1]}};
const sparkleSteps=fam=>((SPARKLE.high[fam]||[]).concat(SPARKLE.low[fam]||[])).sort((a,b)=>a-b);

const MAX_MY_TUNES=12;
function empty(){
  return {
    v:1,
    notes:0,
    voice:'natural',
    voices:VOICES.map(v=>v.id),
    phrases:[],
    myTunes:[],
    sparkle:true,
    gameStats:emptyGameStats(),
    jamUnlocks:[],
    jamPending:[],
    myMusic:false,
    jamSongs:[]
  };
}

function voiceIds(){return VOICES.map(v=>v.id)}
function voiceById(id){return VOICES.find(v=>v.id===id)||VOICES[0]}
function phraseById(id){return ALL_PHRASES.find(p=>p.id===id)||null}
function jamUnlockInfo(id){return JAM_UNLOCKS.find(u=>u.id===id)||null}

function normPhrase(p){
  if(!p||typeof p!=='object')return null;
  const base=p.id?phraseById(p.id):null;
  const steps=Array.isArray(p.steps)&&p.steps.length>=3?p.steps.map(x=>Math.max(-6,Math.min(13,x|0)))
    :base?base.steps.slice():null;
  if(!steps)return null;
  return {
    id:String(p.id||(base&&base.id)||('p_'+steps.join('_'))),
    title:String(p.title||(base&&base.title)||'Meadow Tune'),
    steps,
    bpm:Math.max(60,Math.min(160,(p.bpm||(base&&base.bpm)||104)|0)),
    source:String(p.source||'Meadow Dash'),
    foundAt:typeof p.foundAt==='number'?p.foundAt:Date.now(),
    ...((p.fam||(base&&base.fam))?{fam:String(p.fam||base.fam)}:{})   // Cohesion P2: the family whose voice and scale the tune is in
  };
}

function normMyTune(t,idx){
  if(!t||typeof t!=='object')return null;
  const steps=Array.isArray(t.steps)&&t.steps.length>=2?t.steps.slice(0,24).map(x=>Math.max(-6,Math.min(13,x|0))):null;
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

function normGameStats(raw){
  const base=emptyGameStats();
  if(!raw||typeof raw!=='object')return base;
  for(const k of Object.keys(base)){
    base[k]=Math.max(0,Math.floor(+raw[k]||0));
  }
  return base;
}

// Saved Jam Pad jams (Dec 23): a deep-copied board snapshot {v:2,bpm,bars,tracks[12]} per song, kept in the Song Jar across Echoes.
const MAX_JAM_SONGS=12;
const JAM_INSTS=['cozy_kit','sub_bass','natural','musicbox','marimba','flute','bouncy_beat','funky_clav','kalimba','steel_drum','space_pad','synth_lead','kit_808','glockenspiel'];
const JAM_LENS=[32,64,128];
function normJamTrack(t){
  if(!t||typeof t!=='object'||!JAM_INSTS.includes(t.inst)||!Array.isArray(t.events))return null;
  const len=JAM_LENS.includes(t.len|0)?(t.len|0):32;
  const seen=new Set(),events=[];
  for(const ev of t.events){
    if(!ev||typeof ev!=='object')continue;
    const tick=((ev.tick|0)%len+len)%len,note=Math.max(0,Math.min(7,ev.note|0)),k=tick+':'+note;
    if(!seen.has(k)){seen.add(k);events.push({tick,note})}
  }
  if(!events.length)return null;
  events.sort((a,b)=>a.tick-b.tick||a.note-b.note);
  return {inst:t.inst,muted:!!t.muted,len,events};
}
function normJamBoard(b){
  b=b&&typeof b==='object'?b:{};
  const tracks=Array.from({length:12},(_,i)=>Array.isArray(b.tracks)?normJamTrack(b.tracks[i]):null);
  return {v:2,bpm:[85,100,118].includes(+b.bpm)?+b.bpm:100,bars:[2,4,8].includes(+b.bars)?+b.bars:4,tracks};
}
function jamSig(b){return JSON.stringify([b.bpm,b.bars,b.tracks])}
function jamTrackCount(song){return (song.tracks||[]).filter(Boolean).length}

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
  const gameStats=normGameStats(j.gameStats);
  const validJam=new Set(JAM_UNLOCKS.map(u=>u.id));
  const jamSet=new Set();
  if(Array.isArray(j.jamUnlocks))for(const id of j.jamUnlocks)if(validJam.has(id))jamSet.add(id);
  for(const u of JAM_UNLOCKS)if(u.check(gameStats,jamSet))jamSet.add(u.id);
  const jamUnlocks=JAM_UNLOCKS.map(u=>u.id).filter(id=>jamSet.has(id));
  const jamPending=Array.isArray(j.jamPending)?[...new Set(j.jamPending)].filter(id=>jamSet.has(id)):[];
  const jamSeen=new Set(),jamSongs=[];
  if(Array.isArray(j.jamSongs)){
    for(let i=0;i<j.jamSongs.length&&jamSongs.length<MAX_JAM_SONGS;i++){
      const raw=j.jamSongs[i];
      if(!raw||typeof raw!=='object')continue;
      const b=normJamBoard(raw);
      if(!b.tracks.some(Boolean))continue;
      const id=String(raw.id||('jam_'+i));
      if(jamSeen.has(id))continue;
      jamSeen.add(id);
      jamSongs.push(Object.assign({id,title:String(raw.title||('My Jam '+(i+1))),savedAt:typeof raw.savedAt==='number'?raw.savedAt:0},b));
    }
  }
  return {v:1,notes,voice,voices,phrases,myTunes,sparkle:j.sparkle!==false,gameStats,jamUnlocks,jamPending,myMusic:j.myMusic===true,jamSongs};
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
    const pool=phrasesFor(opts.fam);   // Cohesion P2: opts.fam = the Echo's family -> that family's own 10 tunes
    pick=pool.find(p=>!have.has(p.id))||pool[jar.phrases.length%pool.length];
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
    foundAt:typeof opts.now==='number'?opts.now:Date.now(),
    fam:pick.fam||opts.fam||undefined
  });
  jar.phrases.push(entry);
  const saved=repair(jar);
  save(saved);
  return {phrase:entry,isNew:true,jar:saved};
}

// Phase 1 Games-to-Music: update lifetime game stats and unlock any newly earned Jam Pad bonus instruments.
function recordGameStats(delta){
  delta=delta||{};
  const jar=load();
  const before=new Set(jar.jamUnlocks||[]);
  const gs=jar.gameStats||emptyGameStats();
  const addKeys=['pairsBoards','pairsListenBoards','linesRows','catchTotal','catchGolden','dashBursts','stackPerfects'];
  const maxKeys=['catchBestStreak','dashBestDist'];
  for(const k of addKeys){
    const v=Math.max(0,Math.floor(+delta[k]||0));
    if(v>0)gs[k]=(gs[k]||0)+v;
  }
  for(const k of maxKeys){
    const v=Math.max(0,Math.floor(+delta[k]||0));
    if(v>(gs[k]||0))gs[k]=v;
  }
  jar.gameStats=gs;
  const newlyUnlocked=[],have=new Set(before);
  for(const u of JAM_UNLOCKS){
    if(u.check(gs,have)&&!before.has(u.id)){
      jar.jamUnlocks.push(u.id);have.add(u.id);
      newlyUnlocked.push({id:u.id,name:u.name,icon:u.icon,type:u.type});
    }
  }
  // at most one "New sound unlocked!" per end card: the rest wait for the next end cards, in order (Phase 2)
  const queue=(jar.jamPending||[]).concat(newlyUnlocked.map(u=>u.id));
  const nextId=queue.shift()||null;jar.jamPending=queue;
  const saved=repair(jar);
  save(saved);
  const ni=nextId&&jamUnlockInfo(nextId);
  return {newlyUnlocked,next:ni?{id:ni.id,name:ni.name,icon:ni.icon,type:ni.type}:null,jamUnlocks:saved.jamUnlocks.slice(),gameStats:Object.assign({},saved.gameStats),jar:saved};
}

function jamUnlocks(jar){
  const j=jar?repair(jar):load();
  return (j.jamUnlocks||[]).slice();
}

function unlockJam(id){
  const info=jamUnlockInfo(id);
  if(!info)return false;
  const jar=load();
  if(!jar.jamUnlocks.includes(id))jar.jamUnlocks.push(id);
  save(jar);
  return true;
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
function bonusPads(fam,basePads,jar){if(!sparkleOn(jar))return [];const have=new Set(basePads||[]);return sparkleSteps(fam).filter(s=>!have.has(s))}

function toEibNotes(steps){
  return (steps||[]).map(s=>{
    const o=Math.floor(s/7),d=((s%7)+7)%7+1;
    return [d,o,TPB];
  });
}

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

// Wave 5.1A: optional Save for child's invented "a new one" tunes and Meadow Dash "Your run song"
function myTunes(jar){const j=jar?repair(jar):load();return j.myTunes.slice()}
function saveMyTune(opts){
  opts=opts||{};
  const jar=load();
  const steps=Array.isArray(opts.steps)?opts.steps.slice(0,24).map(x=>Math.max(-6,Math.min(13,x|0))):[];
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

// Phase 2 "🎶 My music": the child's newest saved tune or Jam Pad jam can play softly under Meadow Dash and Catch (off until chosen; remembered)
function myMusicSource(jar){const j=jar?repair(jar):load();const t=j.myTunes[0]||null,s=j.jamSongs[0]||null;
  if(t&&(!s||(t.savedAt||0)>=(s.savedAt||0)))return {kind:'tune',title:t.title,tune:JSON.parse(JSON.stringify(t))};
  return s?{kind:'jam',title:s.title,song:JSON.parse(JSON.stringify(s))}:null}
function myMusicOn(jar){const j=jar?repair(jar):load();return j.myMusic===true&&!!myMusicSource(j)}
function setMyMusic(on){const jar=load();jar.myMusic=!!on;save(jar);return myMusicOn()}
// Phase 2: found tunes that fit the child's pads come back as the visiting friend's phrase in Duet
function duetTunes(pads,jar){return eibTunes(pads,jar).map(t=>({id:t.id,title:t.title,steps:t.jar.steps.slice(),bpm:t.bpm}))}

function jamSongs(jar){const j=jar?repair(jar):load();return j.jamSongs.map(x=>JSON.parse(JSON.stringify(x)))}
// Save a Jam Pad board snapshot. The same unchanged jam (same tracks, mutes, bpm, bars) is never stored twice: it returns the existing song.
function saveJamSong(board,opts){
  opts=opts||{};
  const jar=load();
  const b=normJamBoard(board);
  if(!b.tracks.some(Boolean))return {song:null,isNew:false,jar};
  const sig=jamSig(b);
  const existing=jar.jamSongs.find(x=>jamSig(x)===sig);
  if(existing)return {song:JSON.parse(JSON.stringify(existing)),isNew:false,jar};
  let n=1;while(jar.jamSongs.some(x=>x.title==='My Jam '+n))n++;
  const entry=Object.assign({
    id:opts.id||('jam_'+Date.now().toString(36)+'_'+Math.floor(Math.random()*1000)),
    title:opts.title||('My Jam '+n),
    savedAt:typeof opts.now==='number'?opts.now:Date.now()
  },b);
  jar.jamSongs.unshift(entry);
  if(jar.jamSongs.length>MAX_JAM_SONGS)jar.jamSongs.length=MAX_JAM_SONGS;
  const saved=repair(jar);
  save(saved);
  return {song:JSON.parse(JSON.stringify(entry)),isNew:true,jar:saved};
}
function removeJamSong(id){
  const jar=load();
  const before=jar.jamSongs.length;
  jar.jamSongs=jar.jamSongs.filter(t=>t.id!==id);
  const saved=repair(jar);
  save(saved);
  return {removed:jar.jamSongs.length<before,jar:saved};
}

const SJ={KEY,VOICES,JAM_UNLOCKS,PHRASES,FAM_PHRASES:FAM_LIST,ALL_PHRASES,phrasesFor,SPARKLE,MAX_MY_TUNES,MAX_JAM_SONGS,sparkleSteps,sparkleUnlocked,sparkleOn,setSparkle,bonusPads,empty,repair,load,save,clear,addNotes,discoverPhrase,
  recordGameStats,jamUnlocks,jamUnlockInfo,unlockJam,UNLOCK_GAME,myMusicSource,myMusicOn,setMyMusic,duetTunes,
  myTunes,saveMyTune,removeMyTune,
  jamSongs,saveJamSong,removeJamSong,jamTrackCount,
  unlockedVoices,nextVoice,activeVoice,setVoice,cycleVoice,voiceById,phraseById,
  toEibNotes,eibTunes,unlockAll};

W.SongJar=SJ;
if(typeof module!=='undefined')module.exports=SJ;
})(typeof window!=='undefined'?window:globalThis);
