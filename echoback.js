// Echo It Back (Batch F = music Part B piece 1, phone). The Echo sings a tiny tune, the child sings it back on the pads.
// No fail state, ever: same -> sparkle + "Same! Again?"; close -> small sparkle + "Close! Like this:" and the Echo plays it again,
// warmly and a little slower; anything else -> the Echo copies the child back ("Ooh, a new one! My turn:"). Matching compares
// the degree order only (timing is shown at T4 but never matched): EchoBack.matchTune(asked, answered) -> 'same'|'close'|'new'.
// Data (no tune or timbre lives in code): music/tunes.json echo_it_back (degrees per tier), music/instruments.json (instruments).
// Locks for pieces 2-3 (Zane): Song v1 = degree + octave + ticks with a version field (EchoBack.Song, 2 bytes a note when packed);
// the Songbook store 'echo-songbook-v1' is separate from the Echo save (schema + load/save only; nothing writes it yet);
// PadInput tracks one pad per pointerId (several fingers, slide-to-next-pad) with a 3-voice cap; instruments come from data.
// Batch G (v2): a round is 5 matches (same or close; a miss neither counts nor resets); 10 tunes without 5 = "Let's rest our ears!".
// Start length by age band, ramp after a round with all 5 matched first try, cap 16, then a little faster each round. Past 8 notes the tune
// is 4-note phrases (ABA / AABA) echoed phrase by phrase. Tunes come from a seeded scale walk (gen) unless a hand-written tier tune has the
// exact length. All numbers live in music/tunes.json echo_it_back.v2. Progress is per child in the Songbook store (v:2, silent v1 migration).
// Music School step 1 (Nov 1): store v:3 adds progress[kid].ml (MusicLevel, musiclevel.js; silent v1/v2 -> v3 migration, nothing lost).
// The start length, the ramp band, the pads (music level OR song stage, whichever gives more; never fa/ti in Phase 1) and the solfege
// labels come from ml.level. The length steps up after a round with success >= 0.85 (matches / tunes), and steps down 1 after < 0.65
// or a soft stop (never below 3). The band is only the reading band now: it no longer resets the length (only the grown-ups age row does).
(function(W){'use strict';
const ML=(typeof MusicLevel!=='undefined'?MusicLevel:(W.MusicLevel||(typeof require!=='undefined'?require('./musiclevel.js'):null)));
const EB={title:'Echo It Back',v:2};const MAJ=[0,2,4,5,7,9,11],TPB=12;
const SHARP=['c','c#','d','d#','e','f','f#','g','g#','a','a#','b'],FLAT=['c','db','d','eb','e','f','gb','g','ab','a','bb','b'];
const COLS=['c','d','e','f','g','a','b','c5','f#','bb'];   // sprite columns (px/eib/pads.png + px/notes/notes_shaped.png, Pixal Nov 1): C red ... B violet, C5 high do (pink hexagon), then F#, Bb
const COLS9=['c','d','e','f','g','a','b','f#','bb'];        // the older 9-column sheets (px/eib/hold.png, px/warmup/copy_pads.png, px/beat/stack_note_sparkle.png): no C5 column
let DATA=null,INST=null;
// ---------------------------------------------------------------- pure core (tools/test-echoback.js)
const step=x=>Array.isArray(x)?(x[0]-1)+7*(x[1]||0):x;            // [degree 1-7, octave, ticks] -> diatonic step (do 0, do' 7, low sol -3)
const fromStep=s=>{const o=Math.floor(s/7);return [s-7*o+1,o]};
const norm=a=>(a||[]).map(step);
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const sgn=x=>x>0?1:x<0?-1:0;
const contour=a=>a.slice(1).map((x,i)=>sgn(x-a[i])).join();
function matchTune(asked,answered){const A=norm(asked),B=norm(answered);
  if(!B.length)return 'new';if(eq(A,B))return 'same';
  if(B.length===A.length){let d=0;for(let i=0;i<A.length;i++)if(A[i]!==B[i])d++;if(d===1||(A.length>1&&contour(A)===contour(B)))return 'close'}   // one note off / right shape
  if(B.length===A.length+1)for(let i=0;i<B.length;i++)if(eq(A,B.slice(0,i).concat(B.slice(i+1))))return 'close';   // one extra or repeated note
  return 'new'}
const doMidi=fam=>((DATA&&DATA.do_midi)||{slyte:62,whimber:70,twitchel:65,cloverkin:67,tidelings:62,glimmerlings:64})[fam];
const FM=()=>W.FamilyMusic||null;   // Wave 6+: the family's own mode (family_music.js); absent = plain major, exactly as before
function midiOf(fam,s){const F6=FM();if(F6)return F6.midi(fam,s);const [d,o]=fromStep(s);return doMidi(fam)+MAJ[d-1]+12*o}
const midiOfNote=(fam,x)=>{const m=doMidi(fam)+MAJ[x[0]-1]+12*(x[1]||0)+(x[3]||0),F6=FM();return F6&&!x[3]?F6.colourMidi(fam,m):m};   // a Song v2 note [degree, octave, ticks, acc]; Wave 6+: diatonic notes take the family mode   // a Song v2 note [degree, octave, ticks, acc]
const fileOfMidi=(fam,m)=>spell(fam,m).replace('#','s');
function spell(fam,m){return (fam==='slyte'?SHARP:FLAT)[((m%12)+12)%12]+(Math.floor(m/12)-1)}   // tunes.json style: f#4, bb4
const nameOf=(fam,s)=>spell(fam,midiOf(fam,s));
const fileOf=(fam,s)=>{const F6=FM(),P=F6&&F6.sample(fam,midiOf(fam,s));return P?P.name.split('_').pop():nameOf(fam,s).replace('#','s')};   // music/notes/<fam>_<file> (Wave 6+: the recording actually used for this pad)                   // music/notes/<fam>_<file>
const colOf=n=>{if(n==='c5')return 7;const k=n.replace(/\d+$/,'');const i=COLS.indexOf(k);return i>=0?i:COLS.indexOf(k[0])};   // octave-5 C = its own column; every other C = do's
const colOf9=n=>{const k=n.replace(/\d+$/,'');const i=COLS9.indexOf(k);return i>=0?i:COLS9.indexOf(k[0])};
function padsFor(fam,tier,data){const D=data||DATA,t=Math.max(1,Math.min(4,tier|0)),out=[];
  for(let i=1;i<=t;i++){const L=(i===4&&D.unlock_t4&&D.unlock_t4[fam])||D.unlock[String(i)];for(const p of L)out.push(step(p))}
  return out.sort((a,b)=>a-b)}
function tunesFor(fam,tier,data){const D=data||DATA,t=Math.max(1,Math.min(4,tier|0));const T=D.tiers.find(x=>x.tier===t);return T.tunes.filter(u=>!u.fams||u.fams.includes(fam))}
// ---------------------------------------------------------------- v2 (Batch G): lengths, ramp, phrases, generator, tempo (all pure)
const V2=d=>(d||DATA).v2;
const startLen=(band,d)=>{const V=V2(d);return V.start[band]||V.start['7-8']};
function rampLen(len,band,d){const V=V2(d);for(const [upTo,st] of (V.ramp[band]||V.ramp['7-8']))if(len<upTo)return Math.min(upTo,len+st);return Math.min(V.max_len,len)}
function phrasesFor(len,d){const V=V2(d);if(len<V.phrase_from)return null;const shape=len<=12?V.shapes['12']:V.shapes['16'],nA=shape.split('A').length-1;
  for(let a=V.phrase_len;a>=2;a--){const b=len-nA*a;if(b>=2&&b<=V.phrase_len)return {shape,sizes:[...shape].map(l=>l==='A'?a:b),labels:[...shape]}}return null}
function rng(seed){let a=(seed>>>0)||1;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
// seeded scale walk over the tier's pads: a window of <= 4 neighbouring pads around do.
// H16: varied contours (ascending, descending, arch, valley/pendulum, leap-and-step, free walk) and a home ending on ANY stable degree
// of the window (do, mi, sol or la), not only do-with-mi-before-it; B phrases still end open (never on do).
const STABLE=x=>[0,2,4,5].includes(((x%7)+7)%7);
const CONTOURS=['walk','asc','desc','arch','valley','leap'];
function gen(fam,tier,len,seed,d){const D=d||DATA,V=V2(D),r=rng(seed),pads=padsFor(fam,tier,D),i0=pads.indexOf(0),w=Math.min(V.max_distinct,pads.length);
  const lo=Math.max(0,i0-w+1),hi=Math.min(i0,pads.length-w),ws=lo+Math.floor(r()*(hi-lo+1)),pool=pads.slice(ws,ws+w),d0=pool.indexOf(0),top=pool.length-1;
  const near=i=>pool[i>0&&(i>=top||r()<.5)?i-1:i+1];
  const cl=i=>Math.max(0,Math.min(top,i));
  function shape(n,kind,from){const ix=[from];const st=()=>1+(r()<.3?1:0);
    for(let k=1;k<n;k++){const i=ix[k-1],half=k<Math.ceil(n/2);let j;
      if(kind==='asc')j=i>=top?cl(i-1):i+st();
      else if(kind==='desc')j=i<=0?cl(i+1):i-st();
      else if(kind==='arch')j=half?(i>=top?cl(i-1):i+st()):(i<=0?cl(i+1):i-st());
      else if(kind==='valley')j=half?(i<=0?cl(i+1):i-st()):(i>=top?cl(i-1):i+st());
      else if(kind==='leap')j=k===1?(i+2<=top?i+2+(r()<.4&&i+3<=top?1:0):cl(i-2)):(ix[1]>ix[0]?i-1:i+1);
      else{const M=[-1,1,-1,1,0,2,-2];do{j=i+M[Math.floor(r()*M.length)]}while(top>0&&cl(j)===i&&k>1&&ix[k-1]===ix[k-2]);}
      ix.push(cl(j))}
    return ix.map(i=>pool[i])}
  function walk(n,home,from){const kind=CONTOURS[Math.floor(r()*CONTOURS.length)];
    const start=kind==='asc'||kind==='arch'?Math.floor(r()*Math.max(1,Math.ceil((top+1)/2))):kind==='desc'||kind==='valley'?top-Math.floor(r()*Math.max(1,Math.ceil((top+1)/2))):from;
    let o=shape(n,kind,cl(start));
    if(home){if(!STABLE(o[n-1])){const pi=pool.indexOf(o[n-1]),c=pool.map((x,i)=>[Math.abs(i-pi),i,x]).filter(z=>STABLE(z[2])).sort((a,b)=>a[0]-b[0]||(r()<.5?-1:1));if(c.length)o[n-1]=c[0][2]}}
    else if(o[n-1]===0)o[n-1]=near(d0);
    if(n>=2&&top>0&&o.every(x=>x===o[0]))o[0]=near(pool.indexOf(o[0]));
    if(home&&!STABLE(o[n-1]))o[n-1]=0;
    return o}
  const P=phrasesFor(len,D);let steps,phrases=null;
  if(!P)steps=walk(len,true,Math.floor(r()*pool.length));
  else{const A=walk(P.sizes[P.labels.indexOf('A')],true,Math.floor(r()*pool.length));let B,g=0;
    do{B=walk(P.sizes[P.labels.indexOf('B')],false,pool.indexOf(near(d0)))}while(g++<8&&eq(B,A.slice(0,B.length)));
    steps=[];phrases=[];P.labels.forEach(l=>{const q=l==='A'?A:B;phrases.push([steps.length,steps.length+q.length]);steps.push(...q)})}
  const ticks=steps.map(()=>TPB);
  if(tier>=4&&len<=V.rhythm_shown_to)for(let i=0;i<len-2;i++)if(r()<.2){ticks[i]=18;ticks[i+1]=6;i++}   // long-short, shown never matched
  const s=Song.fromSteps(V.tempo.bpm,steps,ticks);return Object.assign(s,{id:'g'+seed,phrases,labels:P?P.labels:null})}
// H16 dedupe core (pure, deterministic, mirrored by eib_core.c pick_fresh()):
//  key = normalized diatonic steps joined by ','; a candidate is fresh when key != lastSeq and key is not in the round's seen list.
//  1) hand-written tunes of exactly this length that are fresh, in file order; choose index floor(rng(seed)() * count).
//  2) else the generator at seeds seed + k*0x9E3779B1 (mod 2^32), k = 0..GEN_TRIES-1: first fresh tune wins.
//  3) else (tiny pools only) the first generated tune with key != lastSeq from k = GEN_TRIES..GEN_TRIES+FALLBACK_TRIES-1
//     (round repeat allowed, back-to-back never); last resort: the k=0 tune.
const GEN_TRIES=64,FALLBACK_TRIES=192;
const seqKey=n=>norm(n).join(',');
function pickFresh(o){const seen=new Set(o.seen||[]),last=o.lastSeq==null?null:String(o.lastSeq),fresh=k=>k!==last&&!seen.has(k);
  const H=(o.hand||[]).filter(u=>u.n.length===o.len&&fresh(seqKey(u.n)));
  if(H.length){const r=rng(o.seed>>>0);return {tune:H[Math.floor(r()*H.length)],src:'hand',k:-1}}
  const sd=k=>((o.seed>>>0)+Math.imul(k,0x9E3779B1))>>>0;
  for(let k=0;k<GEN_TRIES;k++){const t=o.gen(sd(k));if(fresh(seqKey(t.n)))return {tune:t,src:'gen',k}}
  for(let k=GEN_TRIES;k<GEN_TRIES+FALLBACK_TRIES;k++){const t=o.gen(sd(k));if(seqKey(t.n)!==last)return {tune:t,src:'fallback',k}}
  return {tune:o.gen(sd(0)),src:'last_resort',k:0}}
// simulate rounds exactly like start() does (used by tests + vector export): returns [[keys of round 1], [keys of round 2], ...]
function simulateRounds(o){const out=[];let last=o.lastSeq||null,seed=o.seed0||0;const tunes=tunesFor(o.fam,o.tier,o.data);
  for(let r=0;r<o.rounds;r++){const seen=[];for(let i=0;i<(o.perRound||5);i++){seed++;const s=(seed*7919+(o.kid||'kid').length*104729+o.tier)>>>0;
      const res=pickFresh({hand:tunes,len:o.len,seen,lastSeq:last,seed:s,gen:sd=>gen(o.fam,o.tier,o.len,sd,o.data)});const k=seqKey(res.tune.n);seen.push(k);last=k}
    out.push(seen)}
  return out}
// ---------------------------------------------------------------- Ancient Echoes (Music School step 2; pure, tools/test-songbook.js)
// music/tunes.json "songbook": {v:1, slyte:[tune], whimber:[...], twitchel:[...]}; tune = {id, title, composer, home, meter, bpm, mood, skills,
// echo: Song v2 (the real hook the Echo sings), child: [Song v1 phrases on the family pads], min_ml, icon, prov, prov_status}.
// Only prov_status "ok" tunes ever play (build_songbook.py holds back edition_check; test-songbook.js fails if one ships).
let SB=null;
function sbTunes(fam,sb){const B=sb||SB;const L=(B&&Array.isArray(B[fam]))?B[fam]:[];return L.filter(t=>t&&t.id&&t.prov_status==='ok'&&Song.valid(t.echo)&&Array.isArray(t.child)&&t.child.length&&t.child.every(Song.valid))}
const sbById=(id,sb)=>{const B=sb||SB;if(!B)return null;for(const f of ['slyte','whimber','twitchel','cloverkin','tidelings','glimmerlings'])for(const t of sbTunes(f,B))if(t.id===id)return Object.assign({fam:f},t);return null};
// the child's part, cut to the length they're on: the first `len` notes of the allowed phrases joined (ML: songbook.phrases, max_distinct).
// <= 8 notes: one tune; longer: phrase by phrase at the child phrase boundaries. null = not for this child yet.
function sbChild(t,len,lv,lim){lim=lim||{max_distinct:4,phrases:1};if(!t||(t.min_ml||1)>lv)return null;const P=t.child.slice(0,Math.max(1,lim.phrases|0));
  const all=[],bounds=[];P.forEach(ph=>{bounds.push([all.length,all.length+ph.n.length]);all.push(...ph.n)});const n=all.slice(0,Math.max(3,len|0));if(n.length<3)return null;
  const cut=bounds.map(([a,b])=>[a,Math.min(b,n.length)]).filter(([a,b])=>b>a);
  if(cut.some(([a,b])=>new Set(n.slice(a,b).map(x=>step(x))).size>Math.min(4,lim.max_distinct||4)))return null;
  const phrased=n.length>8&&cut.length>1;return {n:n.map(x=>[x[0],x[1],x[2]]),phrases:phrased?cut:null,labels:phrased?cut.map((z,i)=>String.fromCharCode(65+i)):null}}
// which tune: allowed at this level, least heard first, never the same tune twice in a row (when there is another), seeded among ties
function sbPick(o){const L=sbTunes(o.fam,o.sb).filter(t=>sbChild(t,o.len,o.lv,o.lim));if(!L.length)return null;const met=o.met||{},h=t=>(met[t.id]&&met[t.id].h)||0;
  let C=L.length>1&&o.last?L.filter(t=>t.id!==o.last):L;const lo=Math.min(...C.map(h));C=C.filter(t=>h(t)===lo);return C[Math.floor(rng((o.seed>>>0)||1)()*C.length)]}
// where in the round (0-based tune index): a seeded position, never the first tune. k slots (a chosen tune: 2) are distinct.
function sbSlots(seed,round,k){const r=rng((seed>>>0)||1),out=[];k=Math.min(k||1,Math.max(1,round-1));while(out.length<k){const i=1+Math.floor(r()*(round-1));if(!out.includes(i))out.push(i)}return out.sort((a,b)=>a-b)}
// the Echo version, cut at a note boundary to at most 8 s
function sbEchoNotes(song){return song.n.slice()}   // an Ancient Echo (EIB intro + replay, Memory Book) = the whole approved phrase, never cut (Daniel)
// heard / matched (ml.met[id] = {h: times heard, m: 1 after the first match, o: order first heard, l: last heard, f: family})
function sbHeard(ml,t,fam){ml.met=ml.met||{};ml.metN=(ml.metN|0)+1;const e=ml.met[t.id]||(ml.met[t.id]={h:0,m:0,o:ml.metN,f:fam});const first=!e.h;e.h++;e.l=ml.metN;return first}
const sbList=(ml,fam)=>Object.keys((ml&&ml.met)||{}).map(id=>Object.assign({id},ml.met[id])).filter(e=>e.h>0&&(!fam||e.f===fam)&&sbById(e.id)).sort((a,b)=>a.o-b.o);
const bpmAt=(step,bpm0,d)=>{const T=V2(d).tempo;return Math.min(T.bpm_max,Math.round(bpm0*(1+T.step*Math.min(T.max_steps,step||0))))};
const noteMs=(ticks,bpm,d)=>Math.max(V2(d).tempo.min_note_ms,ticks*60000/bpm/TPB);
const matchPhrased=rs=>rs.includes('new')?'new':rs.includes('close')?'close':'same';
// progress (per child, in the Songbook store): {band, len, roundsDone, tempoStep, speedRounds, seed}
const Progress={
  // the child's age band lives here too (Kai, Batch G): a changed age sets the length to that band's start, up or down
  // Nov 1: a new child starts at the music level's length (neutral ML2 = 4 notes until the warm-up sets it). The band passed in is the
  // reading band; it is remembered but never moves the length (only setBand, from the grown-ups age row, does).
  get(b,kid,band,d){b.progress=b.progress||{};let p=b.progress[kid];
    if(!p||p.len==null){const keep=p&&p.musicSkill,m=ML?ML.fresh():null;p=b.progress[kid]={band,len:m?ML.eibStartLen(m.level):startLen(band,d),roundsDone:0,tempoStep:0,speedRounds:0,seed:0};if(m)p.ml=m;if(keep)p.musicSkill=keep}   // Wave 5.1B: a record holding only musicSkill is filled in, keeping it
    if(ML)p.ml=ML.repair(p.ml);if(band&&!p.band)p.band=band;return p},
  setBand(p,band,d){p.band=band;p.len=startLen(band,d);p.tempoStep=0;p.grew=0;return p},
  reset(b,kid,band,d){const o=(b.progress||{})[kid]||{};(b.progress=b.progress||{})[kid]={band,len:startLen(band,d),roundsDone:o.roundsDone||0,tempoStep:0,speedRounds:o.speedRounds||0,seed:o.seed||0};if(o.ml)b.progress[kid].ml=o.ml;if(o.musicSkill)b.progress[kid].musicSkill=o.musicSkill;return b.progress[kid]},   // the music level is kept (+ Wave 5.1B musicSkill)
  // a finished round (Nov 1 / LIST2 #6): success = matches / tunes. >= 0.85 at the saved length (not a "little one") steps up
  // (+len below 16 via the ramp, +tempo at 16); < 0.65 (or a soft stop) takes a tempo step back, or 1 note off when there is no tempo
  // step to give back (never below min_len). o.success missing (old callers): perfect = 1, otherwise a hold.
  finish(p,o,band,d){const V=V2(d),was=p.len;p.grew=0;
    const s=typeof o.success==='number'?o.success:o.soft?0:o.perfect?1:.7,stepK=ML?ML.eibStep(s,!!o.soft):(o.soft?'down':o.perfect?'up':'hold');
    const down=()=>{if((p.tempoStep||0)>0)p.tempoStep--;else if(p.len>V.min_len){p.len--;p.grew=-1}};
    if(o.soft){down();return p}
    p.roundsDone=(p.roundsDone||0)+1;if(p.tempoStep>0)p.speedRounds=(p.speedRounds||0)+1;
    if(stepK==='up'&&o.played===p.len&&!o.little){if(p.len<V.max_len){p.len=rampLen(p.len,band,d);p.grew=p.len-was}else p.tempoStep=Math.min(V.tempo.max_steps,(p.tempoStep||0)+1)}
    else if(stepK==='down')down();
    return p}};
function stickersFor(played,speedRounds,has,d){const out=[],S=V2(d).stickers;
  const L=S.find(x=>x.len&&x.len<=played&&!has(x.title));if(L)out.push(L.title);
  for(const x of S)if(x.speed_rounds&&speedRounds>=x.speed_rounds&&!has(x.title))out.push(x.title);return out}
// ---------------------------------------------------------------- Song v1 (lock 1) + Songbook store (lock 2, v:2 adds per-child progress)
// Song v2 (Music School step 2): v1 + an optional 4th element acc (-1/0/+1, the Echo's half-steps in the Ancient Echoes).
// Still 2 bytes a note: b0 = degree | (octave+1)<<3 | (acc+1)<<6 in v2 (v1 keeps the top 2 bits 0, so every v1 pack is unchanged).
// Child phrases stay v1. Song.valid accepts v1 and v2.
const Song={v:1,tpb:TPB,
  make:(bpm,n)=>({v:1,bpm:bpm|0,tpb:TPB,n:n.map(x=>[x[0]|0,x[1]|0,Math.max(1,Math.min(255,x[2]|0))])}),
  make2:(bpm,n)=>({v:2,bpm:bpm|0,tpb:TPB,n:n.map(x=>{const y=[x[0]|0,x[1]|0,Math.max(1,Math.min(255,x[2]|0))];if(x[3])y.push(Math.max(-1,Math.min(1,x[3]|0)));return y})}),
  fromSteps:(bpm,steps,ticks)=>Song.make(bpm,steps.map((s,i)=>{const [d,o]=fromStep(s);return [d,o,(ticks&&ticks[i])||TPB]})),
  valid:s=>!!s&&(s.v===1||s.v===2)&&s.tpb===TPB&&s.bpm>=40&&s.bpm<=200&&Array.isArray(s.n)&&s.n.every(x=>Array.isArray(x)&&(x.length===3||(s.v===2&&x.length===4&&[-1,0,1].includes(x[3])))&&x[0]>=0&&x[0]<=7&&x[1]>=-1&&x[1]<=2&&x[2]>=1&&x[2]<=255),
  // 2 bytes a note (ESP32 /songbook.bin): b0 = degree | (octave+1)<<3, b1 = ticks; 4-byte header v, bpm, count lo, count hi
  pack(s){const b=new Uint8Array(4+2*s.n.length);b[0]=s.v;b[1]=s.bpm;b[2]=s.n.length&255;b[3]=s.n.length>>8;
    s.n.forEach((x,i)=>{b[4+2*i]=(x[0]&7)|(((x[1]+1)&7)<<3)|(s.v===2?((((x[3]||0)+1)&3)<<6):0);b[5+2*i]=x[2]});return b},
  unpack(b){const n=[],len=b[2]|(b[3]<<8),v2=b[0]===2;for(let i=0;i<len;i++){const x=b[4+2*i],y=[x&7,((x>>3)&7)-1,b[5+2*i]];if(v2){const a=((x>>6)&3)-1;if(a)y.push(a)}n.push(y)}return {v:b[0],bpm:b[1],tpb:TPB,n}}};
const Songbook={KEY:'echo-songbook-v1',   // key kept from v1 (store v:3 inside); beside the Echo save: survives a release and a new Echo; only "Start over" (erase all) removes it
  schema:{v:3,slots:6,songs:'[{id, made: ms, fam, inst, song: Song v1}] (at most slots)',star:'song id | null (Echo\'s Song, piece 3)',
    progress:'{[child id]: {band, len, roundsDone, tempoStep, speedRounds, seed, ml}} (reading band + Echo It Back v2 + music level)',
    ml:"{v:1, level:1-5, src:'prior'|'warmup'|'seed', warm:{at, r:{copy,beat,pitch,rhythm}}|null, dial:{catch,stack,run,dig: 0-2}, win:{<game>:[last 4 success 0-1]}, set:{}, met:{}, missions:{}, up, sessions}"},
  empty:()=>({v:3,slots:6,songs:[],star:null,progress:{}}),
  // v1 -> v3: songs kept, empty progress. v2 -> v3: every child's progress kept; ml seeded from the EIB length (and the band's dial).
  migrate(j){if(!j||typeof j!=='object'||!Array.isArray(j.songs))return null;
    if(j.v===1)return Object.assign({},j,{v:3,progress:{}});
    if(j.v===2||j.v===3){const P=j.progress&&typeof j.progress==='object'?j.progress:{};
      for(const k in P){const p=P[k];if(!p||typeof p!=='object'){delete P[k];continue}if(ML&&!ML.valid(p.ml))p.ml=ML.seed(p.len,p.band)}
      return Object.assign(j,{v:3,progress:P})}
    return null},
  load(){let j=null;try{j=JSON.parse(localStorage.getItem(Songbook.KEY)||'null')}catch(e){}const was=j&&j.v,raw=JSON.stringify(j);let m=null;try{m=Songbook.migrate(j)}catch(e){m=null}if(!m)return Songbook.empty();if(was!==3||JSON.stringify(m)!==raw)Songbook.save(m);return m},
  save(b){try{localStorage.setItem(Songbook.KEY,JSON.stringify(b));return true}catch(e){return false}},
  clear(){try{localStorage.removeItem(Songbook.KEY)}catch(e){}}};
// ---------------------------------------------------------------- data
EB.ready=(W.fetch&&W.document)?Promise.all([fetch('music/tunes.json').then(r=>r.json()).then(j=>{DATA=j.echo_it_back||null;SB=j.songbook||null}),
  fetch('music/instruments.json').then(r=>r.json()).then(j=>{INST=j})]).catch(()=>{}):Promise.resolve();
EB.setData=(eib,inst)=>{DATA=eib;if(inst)INST=inst};
EB.setSongbook=sb=>{SB=sb||null;return SB};EB.songbook=()=>SB;
// ---------------------------------------------------------------- voices (cap from instruments.json, 3 on the speaker)
const voices=[];
const instOf=o=>(INST&&INST.instruments&&INST.instruments[(o&&o.inst)||INST.default])||{sample:'notes/{fam}_{note}',gain:.5};
const sampleOf=(fam,s,o)=>{const I=instOf(o);if(!I.sample)return null;const P=samplePlan(fam,s,o);return P?P.name:I.sample.replace('{fam}',fam).replace('{note}',o&&o.midi!=null?fileOfMidi(fam,o.midi):fileOf(fam,s))};
// Wave 6+: {name, rate} of the recording for this note. rate 1 when the pitch is recorded; otherwise the nearest recording, re-pitched.
function samplePlan(fam,s,o){const F6=FM();if(!F6)return null;const m=o&&o.midi!=null?o.midi:midiOf(fam,s);return F6.sample(fam,m)}
const rateOf=(fam,s,o)=>{const P=samplePlan(fam,s,o);return P?P.rate:1};
function play(fam,s,o){o=o||{};if(!W.Music)return;const I=instOf(o);
  const cap=(INST&&INST.voices)||3;
  const vid=o.voice||(W.SongJar&&SongJar.activeVoice().id)||'natural';
  let p=null;
  if(vid!=='natural'&&Music.synthNote){
    const m=o.midi!=null?o.midi:midiOf(fam,s);
    p=Music.synthNote(vid,m,{vol:(o.vol||1)*(I.gain||.5),when:o.when});
  }else if(Music.oneShot&&I.sample){
    const TV=W.ToneVoices,tn=TV&&TV.native?TV.native():null;   // Wave 4.1: Echo's own notes share the warm Tone chain (reverb + limiter) when it is ready
    const rt=rateOf(fam,s,o);p=Music.oneShot(sampleOf(fam,s,o),tn?{vol:(o.vol||1)*(I.gain||.5),when:o.when,out:tn,rate:rt}:{vol:(o.vol||1)*(I.gain||.5),when:o.when,rate:rt});if(tn&&TV.notePlayed)TV.notePlayed();
  }else return;
  if(p&&p.then)p.then(src=>{if(!src)return;voices.push(src);while(voices.length>cap){const v=voices.shift();try{v.stop()}catch(e){}}
    src.onended=()=>{const i=voices.indexOf(src);if(i>=0)voices.splice(i,1)}});return p}
// Nov 3 (LIST #11): a tune is scheduled only once its note samples are decoded. Music.oneShot fetches a sample the first time it
// is asked for and starts it when it lands, so a tune with notes never heard before (an Ancient Echo's first intro: half-steps and
// octaves outside the pads) started late and bunched up, i.e. sounded rushed; a replay (all cached) was fine. Never waits > 2.5 s.
const echoSamples=(fam,notes)=>notes.filter(x=>x[0]).map(x=>sampleOf(fam,0,{midi:midiOfNote(fam,x)})).filter(Boolean);
const padSamples=(fam,notes)=>notes.map(x=>sampleOf(fam,step(x))).filter(Boolean);
function whenLoaded(list){if(!W.Music||!Music.prime||!list.length)return Promise.resolve();return Promise.race([Music.prime(list).catch(()=>{}),new Promise(r=>setTimeout(r,2500))])}
// Nov 3 (LIST #11): an Ancient Echo's one tempo, from its score: the intro (Echo version + the child's part), the round-end duet and the
// Memory Book replay all read sbBpm. The round speed-up (bpmAt / tempoStep) is for the generated tunes only.
const sbBpm=t=>(t&&t.echo&&t.echo.bpm)||(t&&t.bpm)||96;
// Wave 1 (Dec 19): the Ancient Echo sings its whole hook (sbEchoNotes, never cut), which uses notes outside the child's pads:
// higher / lower scale notes and half-steps. ancStage lists those as guest notes for a small row shown only while it sings, placed by pitch
// (midi) so the child sees where each one is. A guest = {key:'m<midi>', midi, name}. The child's own part (sbChild) is always diatonic, and
// needPads adds any of its notes missing from the base pads, so every note the child is asked to play stays on a playable pad.
function ancStage(fam,echoNotes,playPads){const seen=new Map();
  for(const x of echoNotes||[]){if(!x[0])continue;if(!x[3]&&playPads.includes(step(x)))continue;const m=midiOfNote(fam,x);if(!seen.has(m))seen.set(m,{key:'m'+m,midi:m,name:spell(fam,m)})}
  return [...seen.values()].sort((a,b)=>a.midi-b.midi)}
// the groove: one soft beat per quarter note at bpm (half-time above 132 so fast Ancient Echoes stay gentle); beat 1 of each bar is the
// bass note (do, an octave down), the others a lighter tick. Pure: [{t (s), bass}]
function groovePlan(bpm,beats){const b=bpm>132?bpm/2:bpm,q=60/b,out=[];for(let i=0;i<beats;i++)out.push({t:i*q,bass:i%4===0});return out}
const HARM_TOP={whimber:6,twitchel:9,cloverkin:9,tidelings:9,glimmerlings:9};   // highest step whose third above (step+2) has a sample in music/notes (slyte: all)
const sbTune=(t,c)=>({id:'anc:'+t.id,n:c.n,phrases:c.phrases,labels:c.labels,bpm:sbBpm(t),ancient:t});   // the round's Ancient Echo tune (pure: tools/test-songbook.js)
// ---------------------------------------------------------------- PadInput (lock 3): several fingers, one live pad per pointer
function PadInput(root,opt){const live=new Map(),doc=root.ownerDocument||document;
  const padAt=(x,y)=>{const el=doc.elementFromPoint(x,y),p=el&&el.closest?el.closest('[data-pad]'):null;return p&&root.contains(p)?p:null};
  const id=p=>+p.dataset.pad;
  const down=e=>{const p=padAt(e.clientX,e.clientY);if(!p)return;e.preventDefault();if(live.has(e.pointerId))opt.up(id(live.get(e.pointerId)),e.pointerId);live.set(e.pointerId,p);opt.down(id(p),e.pointerId)};
  const move=e=>{const was=live.get(e.pointerId);if(!was)return;const p=padAt(e.clientX,e.clientY);if(p&&p!==was){opt.up(id(was),e.pointerId);live.set(e.pointerId,p);opt.down(id(p),e.pointerId)}};
  const up=e=>{const was=live.get(e.pointerId);if(!was)return;live.delete(e.pointerId);opt.up(id(was),e.pointerId)};
  const key=e=>{const p=e.target&&e.target.closest&&e.target.closest('[data-pad]');if(!p||!(e.key==='Enter'||e.key===' '))return;e.preventDefault();opt.down(id(p),'k');setTimeout(()=>opt.up(id(p),'k'),150)};
  root.addEventListener('pointerdown',down);W.addEventListener('pointermove',move);W.addEventListener('pointerup',up);W.addEventListener('pointercancel',up);root.addEventListener('keydown',key);
  return {live,off(){root.removeEventListener('pointerdown',down);W.removeEventListener('pointermove',move);W.removeEventListener('pointerup',up);W.removeEventListener('pointercancel',up);root.removeEventListener('keydown',key);live.clear()}}}
// ---------------------------------------------------------------- the game
let TOK=0,cur=null;
const msPerTick=bpm=>60000/bpm/TPB;
const SOLN=['do','re','mi','fa','sol','la','ti'];
// Wave 4: octaves. do' / re' / mi' (a dot above, like solfege) for the octave above, low sol, / low la, / low ti, (a dot below) for the octave below.
const octOf=s=>Math.floor(s/7);
const solOf=s=>SOLN[((s%7)+7)%7]+(octOf(s)>0?"'".repeat(octOf(s)):octOf(s)<0?','.repeat(-octOf(s)):'');
const octCls=s=>octOf(s)>0?' hi':octOf(s)<0?' lo':'';
const octMark=s=>octOf(s)>0?'<b class="eiboct" aria-hidden="true"></b>':octOf(s)<0?'<b class="eiboct lo" aria-hidden="true"></b>':'';
const octWord=s=>octOf(s)>0?' high':octOf(s)<0?' low':'';
function noteHTML(fam,s,ticks,cls){const n=nameOf(fam,s);return `<i class="eibn${ticks>=18?' long':ticks<=6?' short':''}${octCls(s)}${cls?' '+cls:''}" style="--c:${colOf(n)};--h:${colOf9(n)}" data-note="${n}" data-step="${s}" data-sol="${solOf(s)}">${octMark(s)}</i>`}
// LIST2 #3 (Daniel, Oct 28): a row longer than 4 notes splits into two even rows (6 = 3+3, 8 = 4+4, odd: the top row gets the extra one);
// 4 or fewer stay on one row. Same rule for the length dots on the start tiles. rowCols(n) = columns of the grid.
const rowCols=n=>n>4?Math.ceil(n/2):Math.max(1,n);
function layoutRow(row,n){row.classList.toggle('two',n>4);row.style.setProperty('--cols',rowCols(n));fitRow(row)}
// Wave 4: held notes carry a tail (margin-right), so 4 held notes were wider than the 180px screen and the centred row spilled off the left edge.
// Measure the row's real content width (tails included) and step the note size down (--ns / short notes / tails) until it fits with room to spare.
const FIT_STEPS=[[null,false],[26,false],[22,false],[20,true],[18,true],[16,true],[14,true],[12,true]];
function rowSpan(row){let l=Infinity,r=-Infinity;for(const e of row.children){const b=e.getBoundingClientRect();if(!b.width)continue;l=Math.min(l,b.left);r=Math.max(r,b.right+(e.classList.contains('long')?(parseFloat(getComputedStyle(e).marginRight)||0)*b.width/e.offsetWidth:0))}return r>l?r-l:0}
function fitRow(row){if(!row||!row.children.length||typeof row.getBoundingClientRect!=='function')return 0;const strip=row.parentElement;if(!strip)return 0;
  row.classList.remove('fit','fitshort');row.style.removeProperty('--ns');row.style.removeProperty('--hs');
  const avail=strip.getBoundingClientRect().width-6;if(!(avail>0))return 0;let k=0;
  while(k<FIT_STEPS.length-1&&rowSpan(row)>avail){k++;const [ns,sh]=FIT_STEPS[k];row.classList.add('fit');row.classList.toggle('fitshort',sh);row.style.setProperty('--ns',ns+'px');row.style.setProperty('--hs',Math.round(ns*.7)+'px')}
  row.dataset.fit=k;return k}
// Nov 3 (LIST #1): the pads are one even row (--n equal shares), 6px labels once there are more than 6 pads (crowd), an even 2-row grid past 8
function padsLayout(box,n){box.style.setProperty('--n',n);box.style.setProperty('--pc',Math.ceil(n/2));box.classList.toggle('crowd',n>6);box.classList.toggle('two',n>8)}
const dotsHTML=n=>`<span class="eibdots" style="--n:${rowCols(n)}">${'<i></i>'.repeat(n)}</span>`;   // lengths are dots, never numbers
// api: {gs, fam, tier, lowfx, state, save, line, talk, react, band, kid, mode:'play'|'invite', color, hasSticker(t), onSticker(t,{fam,song}), onTune(r), onRound(info), onDone(finished)}
// ---------------------------------------------------------------- Song Highway (Jan 1 music overhaul): Echo It Back becomes a Guitar Hero-style lane game.
// Colored note gems stream down one lane per pad toward a glowing hit line right above the pads, in time with a soft backing groove.
// No fail state and no score: a hit bursts, floats a warm word and lifts the Stage Vibe; a miss or a wrong pad only ripples the lane.
// Halfway, an "Echo Break": the Echo sings a 3-5 note hook and the child echoes it by ear (matchTune + MusicSkill, as before), then the finale.
// api.tune (a Song, {n}, {steps} or a step array) or api.firstJar ('jar:<id>') picks the opening track.
const SH_HEX=['#FF6B6B','#FFA94D','#FFD43B','#69DB7C','#4DABF7','#748FFC','#DA77F2','#FF9AC8','#F783AC','#B197FC'];
const SH_WORDS=['Sweet!','Groove!','Sparkle!','Nice!','Yes!'];
const SH_WIN=0.24;          // generous hit window (s)
const SH_TRAVEL=2.1;        // seconds a gem takes to fall from the top to the hit line
function shNotesOf(t){if(!t)return null;let n=null,bpm=100;
  if(Array.isArray(t))n=t;
  else if(Array.isArray(t.n)){n=t.n;bpm=t.bpm||bpm}
  else if(Array.isArray(t.steps)){n=t.steps;bpm=t.bpm||bpm;if(Array.isArray(t.ticks))n=t.steps.map((s,i)=>[s,t.ticks[i]])}
  else if(t.song)return shNotesOf(t.song);
  if(!n)return null;
  const out=n.map(x=>{if(Array.isArray(x)){if(x.length>=3)return {s:step(x),k:x[2]||TPB,rest:!x[0]};return {s:x[0]|0,k:x[1]||TPB}}return {s:x|0,k:TPB}}).filter(x=>!x.rest);
  return out.length?{notes:out,bpm:Math.max(60,Math.min(140,bpm|0))}:null}
// ---- Song Highway v2 (Jan 2): recognizable public-domain melodies. Steps are diatonic (do 0, re 1, mi 2, fa 3, sol 4, la 5, ti 6,
// do' 7, low sol -3); each note is [step, ticks] at 12 ticks a quarter, null = a rest. Phrases follow the song's own lines, so a
// shorter song for a newer player is whole lines of the real tune. They sound in major (play midi), whatever the family's mode.
const Q=12,H=24,E=6,DH=36,W_=48;
const SH_CLASSICS=[
  {id:'mary',title:'Mary Had a Little Lamb',bpm:108,hook:[2,1,0,1,2],phrases:[
    [[2,Q],[1,Q],[0,Q],[1,Q],[2,Q],[2,Q],[2,H]],[[1,Q],[1,Q],[1,H],[2,Q],[4,Q],[4,H]],
    [[2,Q],[1,Q],[0,Q],[1,Q],[2,Q],[2,Q],[2,Q],[2,Q]],[[1,Q],[1,Q],[2,Q],[1,Q],[0,W_]]]},
  {id:'twinkle',title:'Twinkle Twinkle',bpm:100,hook:[0,0,4,4,5],phrases:[
    [[0,Q],[0,Q],[4,Q],[4,Q],[5,Q],[5,Q],[4,H]],[[3,Q],[3,Q],[2,Q],[2,Q],[1,Q],[1,Q],[0,H]],
    [[4,Q],[4,Q],[3,Q],[3,Q],[2,Q],[2,Q],[1,H]],[[4,Q],[4,Q],[3,Q],[3,Q],[2,Q],[2,Q],[1,H]],
    [[0,Q],[0,Q],[4,Q],[4,Q],[5,Q],[5,Q],[4,H]],[[3,Q],[3,Q],[2,Q],[2,Q],[1,Q],[1,Q],[0,H]]]},
  {id:'ode',title:'Ode to Joy',bpm:112,hook:[2,2,3,4,4],phrases:[
    [[2,Q],[2,Q],[3,Q],[4,Q],[4,Q],[3,Q],[2,Q],[1,Q]],[[0,Q],[0,Q],[1,Q],[2,Q],[2,Q+E],[1,E],[1,H]],
    [[2,Q],[2,Q],[3,Q],[4,Q],[4,Q],[3,Q],[2,Q],[1,Q]],[[0,Q],[0,Q],[1,Q],[2,Q],[1,Q+E],[0,E],[0,H]]]},
  {id:'frere',title:'Frère Jacques',bpm:108,hook:[0,1,2,0],phrases:[
    [[0,Q],[1,Q],[2,Q],[0,Q]],[[0,Q],[1,Q],[2,Q],[0,Q]],[[2,Q],[3,Q],[4,H]],[[2,Q],[3,Q],[4,H]],
    [[4,E],[5,E],[4,E],[3,E],[2,Q],[0,Q]],[[4,E],[5,E],[4,E],[3,E],[2,Q],[0,Q]],[[0,Q],[-3,Q],[0,H]],[[0,Q],[-3,Q],[0,H]]]},
  {id:'jingle',title:'Jingle Bells',bpm:120,hook:[2,2,2,2,2],phrases:[
    [[2,Q],[2,Q],[2,H],[2,Q],[2,Q],[2,H]],[[2,Q],[4,Q],[0,Q+E],[1,E],[2,W_]],
    [[3,Q],[3,Q],[3,Q+E],[3,E],[3,Q],[2,Q],[2,Q],[2,E],[2,E]],[[2,Q],[1,Q],[1,Q],[2,Q],[1,H],[4,H]]]},
  {id:'row',title:'Row Your Boat',bpm:108,hook:[0,0,0,1,2],phrases:[
    [[0,Q],[0,Q],[0,Q+E],[1,E],[2,Q]],[[2,Q+E],[1,E],[2,Q+E],[3,E],[4,H]],
    [[7,E],[7,E],[7,E],[4,E],[4,E],[4,E],[2,E],[2,E],[2,E],[0,E],[0,E],[0,E]],[[4,Q+E],[3,E],[2,Q+E],[1,E],[0,H]]]},
  {id:'london',title:'London Bridge',bpm:112,hook:[4,5,4,3,2],phrases:[
    [[4,Q+E],[5,E],[4,Q],[3,Q],[2,Q],[3,Q],[4,H]],[[1,Q],[2,Q],[3,H]],[[2,Q],[3,Q],[4,H]],
    [[4,Q+E],[5,E],[4,Q],[3,Q],[2,Q],[3,Q],[4,H]],[[1,Q],[4,H],[2,Q],[0,H]]]},
  {id:'saints',title:'When the Saints',bpm:112,hook:[0,2,3,4],phrases:[
    [[0,Q],[2,Q],[3,Q],[4,DH],[0,Q],[2,Q],[3,Q],[4,DH]],[[0,Q],[2,Q],[3,Q],[4,H],[2,H],[0,H],[2,H]],[[1,W_]],
    [[2,Q],[2,Q],[1,Q],[0,H],[0,Q],[2,Q],[4,Q],[4,Q],[4,E],[3,DH]],[[2,Q],[3,Q],[4,H],[2,H],[0,H],[1,H],[0,W_]]]},
  {id:'macdonald',title:'Old MacDonald',bpm:116,hook:[0,0,0,4,5],phrases:[
    [[0,Q],[0,Q],[0,Q],[4,Q],[5,Q],[5,Q],[4,H]],[[2,Q],[2,Q],[1,Q],[1,Q],[0,H],[null,H]],
    [[4,E],[4,E],[4,Q],[4,E],[4,E],[4,Q],[5,Q],[5,Q],[5,Q],[5,Q]],[[0,Q],[0,Q],[0,Q],[4,Q],[5,Q],[5,Q],[4,H]]]},
  {id:'hotcross',title:'Hot Cross Buns',bpm:104,hook:[2,1,0],phrases:[
    [[2,Q],[1,Q],[0,H]],[[2,Q],[1,Q],[0,H]],[[0,E],[0,E],[0,E],[0,E],[1,E],[1,E],[1,E],[1,E]],[[2,Q],[1,Q],[0,H]]]},
  {id:'clair',title:'Au Clair de Lune',bpm:100,hook:[0,0,0,1,2],phrases:[
    [[0,Q],[0,Q],[0,Q],[1,Q],[2,H],[1,H]],[[0,Q],[2,Q],[1,Q],[1,Q],[0,H],[null,H]],
    [[1,Q],[1,Q],[1,Q],[1,Q],[-3,H],[-3,H]],[[1,Q],[0,Q],[-1,Q],[-2,Q],[-3,W_]],
    [[0,Q],[0,Q],[0,Q],[1,Q],[2,H],[1,H]],[[0,Q],[2,Q],[1,Q],[1,Q],[0,H],[null,H]]]}
];
const SH_CLASSIC_GROUP='Classic Songs';
// highway notes a song aims for at this music level (the Echo Break hook comes on top of these)
function shTargetNotes(level){level=level|0;return level<=2?8:level<=4?14:24}
function shClassicNotes(c){const out=[];c.phrases.forEach(ph=>ph.forEach(([st,k])=>out.push({s:st==null?0:st,k,rest:st==null})));return out}
function start(api){stop();
  const fam=api.fam,tier=Math.max(1,Math.min(4,api.tier|0)),RM=!!api.lowfx,st=api.state||{},band=api.band||'7-8',kid=api.kid||'kid';
  st.rounds=st.rounds||0;st.heard=st.heard||[];
  const book=Songbook.load(),P=Progress.get(book,kid,band);Songbook.save(book);
  const MS=W.MusicSkill||null;if(MS)MS.bind(book,kid,()=>Songbook.save(book));
  const lvl=P.ml?P.ml.level:2,ptier=ML?Math.min(4,ML.padsTier(lvl,tier)):tier,sol=ML?ML.solfege(lvl):'none';
  const tok=++TOK,timers=new Set(),later=(ms,f)=>{const t=setTimeout(()=>{timers.delete(t);if(tok===TOK)f()},ms);timers.add(t);return t};
  let pads=padsFor(fam,ptier);
  if(W.SongJar&&SongJar.bonusPads)pads=[...new Set(pads.concat(SongJar.bonusPads(fam,pads)))].sort((a,b)=>a-b);
  const basePads=pads.slice();
  const LIM=(ML&&ML.data.levels[String(lvl)]&&ML.data.levels[String(lvl)].songbook)||{max_distinct:4,phrases:1};
  const hexOf=s=>SH_HEX[colOf(nameOf(fam,s))%SH_HEX.length];
  const padsHTML=L=>L.map((s,i)=>{const n=nameOf(fam,s);return '<button class="eibpad'+octCls(s)+'" data-pad="'+s+'"'+(sol!=='none'?' data-sol="'+solOf(s)+'"':'')+' style="--c:'+colOf(n)+';--i:'+i+';--sh:'+hexOf(s)+'" aria-label="Note '+n.replace(/\d/,'').toUpperCase().replace('#',' sharp').replace(/^(.)B$/,'$1 flat')+octWord(s)+'">'+octMark(s)+'</button>'}).join('');

  // ---- tracks: Family Song (a generated hook in the family key), Ancient Echoes the child has found, My Tunes from the Song Jar
  const seed0=(Math.imul((P.seed||0)+1,2654435761)^Math.imul((P.roundsDone||0)+1,40503))>>>0;
  // classic songs: the whole melody, phrase by phrase; the opening song rotates with the rounds played so each visit brings a new classic
  const classicTracks=()=>SH_CLASSICS.map(c=>({kind:'family',classic:c,label:SH_CLASSIC_GROUP,title:c.title,src:{notes:shClassicNotes(c),bpm:c.bpm}}));
  const famTrack=()=>{const L=classicTracks();return L[(P.roundsDone||0)%L.length]};
  function ancientTracks(){let H=[];try{H=EB.ancientHeard(kid)||[]}catch(e){H=[]}   // every Ancient Echo this child has found, across families (current family first, like Jam Pad)
    H=H.filter(t=>t&&t.fam===fam).concat(H.filter(t=>t&&t.fam!==fam));
    return H.map(t=>{const c=sbChild(t,Math.max(6,P.len||6),lvl,LIM)||sbChild(t,8,1,{max_distinct:7,phrases:2});const n=c?c.n:(t.echo&&t.echo.n);const src=shNotesOf({n,bpm:sbBpm(t)});
      return src?{kind:'ancient',label:'Ancient Echoes',title:t.title||'Ancient Echo',src,anc:t}:null}).filter(Boolean)}
  function myTracks(){const out=[];if(!W.SongJar)return out;
    try{(SongJar.myTunes?SongJar.myTunes():[]).forEach(t=>{const src=shNotesOf(t);if(src)out.push({kind:'mine',label:'My Tunes',title:t.title||'My Tune',src})})}catch(e){}
    try{(SongJar.eibTunes?SongJar.eibTunes(null):[]).forEach(t=>{const src=shNotesOf(t);if(src&&!out.some(o=>o.jar===t.id))out.push({kind:'mine',label:'My Tunes',title:t.title||'Found tune',src,jar:t.id})})}catch(e){}
    return out}
  const tracks=()=>classicTracks().concat(ancientTracks(),myTracks());
  let track=null;
  const given=shNotesOf(api.tune);
  if(given)track={kind:'given',label:api.tune&&api.tune.title||'Your Tune',title:api.tune&&api.tune.title||'Your Tune',src:given,jar:api.tune&&typeof api.tune.id==='string'?api.tune.id:null};
  else if(W.SongJar&&api.firstJar){const j=myTracks().find(t=>t.jar===api.firstJar);if(j)track=j}
  api.firstJar=null;
  if(!track)track=famTrack();

  // ---- DOM
  const root=document.createElement('div');root.className='eib sh'+(RM?' rm':'')+(sol!=='none'?' solpads':'');root.id='eib';if(api.color)api.gs.style.setProperty('--ec',api.color);
  root.innerHTML='<div class="sh-top"><div class="sh-pickwrap"><button type="button" class="sh-pill" id="shpick" aria-haspopup="listbox" aria-expanded="false"></button><div class="sh-menu" id="shmenu" role="listbox" hidden></div></div>'+
    '</div>'+
    '<div class="sh-stage"><div class="sh-vibe" id="shvibe" role="img" aria-label="Stage vibe"><i></i><i></i><i></i><i></i><i></i></div><canvas class="sh-canvas" aria-hidden="true"></canvas><div class="sh-banner" id="shbanner" hidden></div><div class="sh-break" id="shbreak" hidden aria-live="polite"></div></div>'+
    '<div class="eibpads" role="group" aria-label="Notes">'+padsHTML(pads)+'</div>';
  api.gs.appendChild(root);api.gs.classList.add('shstage');if(RM)api.gs.classList.add('eibrm');
  const prevVoice=document.getElementById('eibvoice');if(prevVoice)prevVoice.remove();
  const voiceBtn=document.createElement('button');voiceBtn.className='eibvoice';voiceBtn.id='eibvoice';voiceBtn.type='button';voiceBtn.hidden=true;
  const topBar=api.gs.parentNode&&api.gs.parentNode.querySelector('.top'),quitBtn=topBar&&topBar.querySelector('#quit');
  if(topBar&&quitBtn)topBar.insertBefore(voiceBtn,quitBtn);else root.appendChild(voiceBtn);
  function syncVoiceBtn(){if(!voiceBtn||!W.SongJar)return;const U=SongJar.unlockedVoices();if(U.length<=1){voiceBtn.hidden=true;return}
    const v=SongJar.activeVoice();voiceBtn.hidden=false;voiceBtn.innerHTML='<span class="eibvi">'+v.icon+'</span><span>'+v.short+'</span>';
    voiceBtn.setAttribute('aria-label','Instrument voice: '+v.label+'. Tap to switch')}
  syncVoiceBtn();voiceBtn.onclick=()=>{if(!W.SongJar)return;SongJar.cycleVoice();syncVoiceBtn();play(fam,4,{vol:.75})};
  const padBox=root.querySelector('.eibpads'),cv=root.querySelector('.sh-canvas'),stage=root.querySelector('.sh-stage'),pill=root.querySelector('#shpick'),menu=root.querySelector('#shmenu'),
    vibe=root.querySelector('#shvibe'),banner=root.querySelector('#shbanner'),breakRow=root.querySelector('#shbreak');
  padsLayout(padBox,pads.length);
  const padEl=s=>padBox.querySelector('[data-pad="'+s+'"]');
  const echoEl=()=>document.getElementById('cr');
  const say=(k,ms,x)=>{const l=api.line&&api.line(k,x);if(l)api.talk(l,ms||2200)};
  const talk=(t,ms)=>{if(api.talk)api.talk(t,ms||1800)};

  // ---- song clock: audio clock when it runs, otherwise the performance clock
  const AC=()=>{const M=W.Music;return M&&typeof M.now==='number'&&M.now>0?M.now:null};
  let wall0=performance.now(),aud0=AC();
  const now=()=>{const a=AC();if(a!=null&&aud0!=null)return a-aud0;return (performance.now()-wall0)/1000};

  // ---- chart
  const nearestPad=s=>{if(pads.includes(s))return s;let b=pads[0];for(const p of pads)if(Math.abs(p-s)<Math.abs(b-s))b=p;return b};
  let chart=[],beat=0.6,songEnd=0,breakAt=0,breakDone=false,phase='intro',hits=0,streak=0,bestStreak=0,judged=0,fx=[],words=[],ripples=[],raf=0,grooveH=null,lastBeat=-1,doneSent=false;
  let asked=[],answer=[],hook=[],retried=false,echoRes=null;
  let encorePool=[],encores=0,encoreChecked=false,baseNotes=0;
  const nNotes=ph=>ph.filter(x=>!x.rest).length;
  // split a list of phrases into the opening (before the Echo Break) and the finale, near half the notes, on a phrase line
  function splitPhrases(phs){const tot=phs.reduce((a,p)=>a+nNotes(p),0);let acc=0,cut=1;
    for(let i=0;i<phs.length-1;i++){acc+=nNotes(phs[i]);cut=i+1;if(acc>=tot/2)break}
    if(phs.length<2){const p=phs[0]||[],h=Math.ceil(p.length/2);return [p.slice(0,h),p.slice(h)]}
    return [phs.slice(0,cut).flat(),phs.slice(cut).flat()]}
  function buildChart(tr){
    beat=Math.max(0.46,Math.min(0.8,60/tr.src.bpm));
    const target=shTargetNotes(lvl);let A,B,hookSrc;
    encorePool=[];encores=0;encoreChecked=false;
    if(tr.classic){const c=tr.classic,phs=c.phrases.map(ph=>ph.map(([st,k])=>({s:st==null?0:st,k,rest:st==null})));
      const take=[];let n=0,i=0;
      if(lvl<=2){take.push(phs[0]);i=1}   // newer players: the first line of the song, split around the Echo Break
      else{const goal=lvl<=4?target:22;while(i<phs.length&&(n<goal||!take.length)&&!(lvl<=4&&take.length>=2)){take.push(phs[i]);n+=nNotes(phs[i]);i++}}
      [A,B]=splitPhrases(take);
      for(;i<phs.length;i++)encorePool.push(phs[i]);
      if(!encorePool.length)encorePool=phs.slice(Math.max(0,phs.length-2));   // the whole song was played: an encore repeats its last lines
      hookSrc=c.hook.map(x=>nearestPad(x));
    }else{const N=tr.src.notes.map(x=>({s:nearestPad(x.s),k:x.k||TPB}));
      const seq=[];let guard=0;while(seq.length<target+8&&guard++<12)seq.push(...N);
      const main=seq.slice(0,target);const h=Math.ceil(main.length/2);A=main.slice(0,h);B=main.slice(h);
      encorePool=[seq.slice(target,target+8)];
      hookSrc=N.slice(0,Math.max(3,Math.min(5,N.length))).map(x=>x.s);
    }
    chart=[];let t=2.2;
    const add=(arr,sec)=>arr.forEach(x=>{const d=beat*(x.k||TPB)/TPB;if(!x.rest)chart.push({s:x.s,t,dur:d,sec,state:'wait'});t+=d});
    add(A,'a');breakAt=chart.length;t+=beat*1.5;add(B,'b');songEnd=t+beat*2;
    breakDone=false;hits=0;streak=0;judged=0;baseNotes=chart.length;
    hook=hookSrc.slice(0,5);
    if(hook.length<3){while(hook.length<3)hook.push(hook[hook.length-1]||pads[0])}
  }
  // a kid who is hitting (nearly) every note gets up to 2 more verses before the finale
  function maybeEncore(){if(encores>=2||!encorePool.length)return false;
    const acc=chart.length?hits/chart.length:0;if(!(acc>=0.85||streak>=chart.length-1))return false;
    const ph=encorePool.shift();if(!ph||!nNotes(ph))return false;
    encores++;let t=Math.max(songEnd,songT()+SH_TRAVEL+0.6);
    ph.forEach(x=>{const d=beat*(x.k||TPB)/TPB;if(!x.rest)chart.push({s:nearestPad(x.s),t,dur:d,sec:'e',state:'wait'});t+=d});
    songEnd=t+beat*2;
    showBanner(encores===1?'🔥 Encore verse!':'Keep going!','encore');later(1800,()=>{if(phase==='highway'&&!banner.hidden&&/Encore verse|Keep going/.test(banner.textContent))hideBanner()});
    dance('sh-dance');return true}
  // ---- backing groove on the audio clock
  const seqs=[];
  function grooveStart(){grooveStop();const M=W.Music;if(!M||!M.seq)return;const ev=[],total=songEnd+70,t0=songT();let i=0;   // beats are on the song clock, so a resume after the Echo Break stays in time
    for(let t=2.2-beat*4;t<total;t+=beat,i++){if(t<t0-0.01)continue;const bi=((i%4)+4)%4;ev.push({t:t-t0,fn:w=>{if(tok!==TOK||phase==='done')return null;
      if(bi===0||bi===2)play(fam,0,{vol:.16,when:w});else play(fam,4,{vol:.07,when:w});
      if(streak>=4&&bi%2===1)play(fam,2,{vol:.05,when:w});
      return null}})}
    grooveH=M.seq(ev.map(e=>({t:e.t,fn:e.fn})));if(grooveH)seqs.push(grooveH)}
  function grooveStop(){if(grooveH){try{grooveH.stop()}catch(e){}grooveH=null}}

  // ---- layout: lanes line up with the pads
  let LW=0,LH=0,lanes=[],hitY=0,bandH=52;   // v2: a tall, luminous target band, lifted off the bottom
  const ctx=cv.getContext('2d');
  function layout(){const r=cv.getBoundingClientRect(),s=cv.offsetWidth?r.width/cv.offsetWidth:1;LW=cv.offsetWidth;LH=cv.offsetHeight;const dpr=Math.min(3,W.devicePixelRatio||1);
    if(cv.width!==Math.round(LW*dpr)||cv.height!==Math.round(LH*dpr)){cv.width=Math.round(LW*dpr);cv.height=Math.round(LH*dpr)}
    ctx.setTransform(dpr,0,0,dpr,0,0);
    lanes=[...padBox.querySelectorAll('.eibpad')].map(p=>{const b=p.getBoundingClientRect();return {s:+p.dataset.pad,x:(b.left+b.width/2-r.left)/s,w:b.width/s,top:(b.top-r.top)/s}});
    hitY=LH*0.76;bandH=Math.max(48,Math.min(56,LH*0.15))}   // v2: hit band ~76% down, 48-56 px tall, open runway below it
  const laneOf=s=>lanes.find(l=>l.s===s)||lanes[0];

  // ---- drawing
  function rr(x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
  function draw(tn){layout();const Wt=LW,H=LH;ctx.clearRect(0,0,Wt,H);
    // twilight stage
    const bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#1e1736');bg.addColorStop(1,'#2d2152');ctx.fillStyle=bg;ctx.fillRect(0,0,Wt,H);
    const gl=ctx.createRadialGradient(Wt/2,H*0.05,4,Wt/2,H*0.05,Wt*0.7);gl.addColorStop(0,'rgba(255,226,150,'+(0.16+0.18*vibeLevel())+')');gl.addColorStop(1,'rgba(255,226,150,0)');ctx.fillStyle=gl;ctx.fillRect(0,0,Wt,H);
    // starlight
    ctx.fillStyle='rgba(255,255,255,.55)';for(let i=0;i<22;i++){const x=(i*53.7)%Wt,y=(i*31.3+ (RM?0:tn*4))%(H*0.9);const tw=RM?.6:.45+.4*Math.sin(tn*1.7+i);ctx.globalAlpha=tw*.7;ctx.fillRect(x,y,1.2,1.2)}ctx.globalAlpha=1;
    // lanes
    const shimmer=streak>=4;
    lanes.forEach((l,i)=>{const lw=Math.max(10,l.w*1.25),x0=l.x-lw/2;const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(255,255,255,.02)');g.addColorStop(1,'rgba(255,255,255,.09)');
      ctx.fillStyle=g;ctx.fillRect(x0,0,lw,H);   // lanes run on past the lifted band into the runway below
      ctx.strokeStyle=shimmer?'rgba(255,236,170,'+(0.45+0.25*Math.sin(tn*5+i))+')':'rgba(200,190,255,.28)';ctx.lineWidth=shimmer?1.6:1;ctx.beginPath();ctx.moveTo(x0,0);ctx.lineTo(x0,H);ctx.moveTo(x0+lw,0);ctx.lineTo(x0+lw,H);ctx.stroke();
      });
    // beat lines drifting down with the song
    if(beat>0){const t=songT();for(let k=Math.floor(t/beat)-1;k<t/beat+SH_TRAVEL/beat+1;k++){const bt=2.2-beat*4+k*beat;const y=yOf(bt,t);if(y<0||y>hitY)continue;ctx.strokeStyle='rgba(255,255,255,.07)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(Wt,y);ctx.stroke()}}
    // hit band: a soft luminous ribbon showing the whole roomy hit window, with glowing edges and a crisp bright centre line
    const bTop=hitY-bandH/2,bBot=hitY+bandH/2;
    const bgd=ctx.createLinearGradient(0,bTop,0,bBot);bgd.addColorStop(0,'rgba(255,214,120,0)');bgd.addColorStop(.22,'rgba(255,214,120,.16)');bgd.addColorStop(.5,'rgba(255,241,184,.30)');bgd.addColorStop(.78,'rgba(255,214,120,.16)');bgd.addColorStop(1,'rgba(255,214,120,0)');
    ctx.fillStyle=bgd;ctx.fillRect(0,bTop,Wt,bandH);
    const eg=ctx.createLinearGradient(0,0,Wt,0);eg.addColorStop(0,'rgba(255,226,150,0)');eg.addColorStop(.5,'rgba(255,226,150,.75)');eg.addColorStop(1,'rgba(255,226,150,0)');
    ctx.fillStyle=eg;ctx.fillRect(0,bTop+bandH*.14,Wt,1.2);ctx.fillRect(0,bBot-bandH*.14-1.2,Wt,1.2);
    const hg=ctx.createLinearGradient(0,0,Wt,0);hg.addColorStop(0,'rgba(255,236,170,0)');hg.addColorStop(.5,'#FFF1B8');hg.addColorStop(1,'rgba(255,236,170,0)');
    ctx.save();ctx.shadowColor='#FFD166';ctx.shadowBlur=RM?0:10;ctx.fillStyle=hg;ctx.fillRect(0,hitY-1.4,Wt,2.8);ctx.restore();
    // lane target frames, drawn over the band: tall rounded frames that fill the target zone, tinted with the pad colour
    lanes.forEach(l=>{const c=hexOf(l.s),gemW=Math.max(9,l.w*.92);let pitch=Infinity;lanes.forEach(o=>{if(o!==l)pitch=Math.min(pitch,Math.abs(o.x-l.x))});
      const laneW=isFinite(pitch)?pitch:l.w*1.25,rw=Math.min(gemW*1.08,laneW*0.84),rh=bandH*0.84;
      ctx.save();ctx.globalAlpha=.22;ctx.fillStyle=c;rr(l.x-rw/2,hitY-rh/2,rw,rh,Math.min(rw,rh)*.42);ctx.fill();ctx.globalAlpha=.95;ctx.strokeStyle=c;ctx.lineWidth=2;rr(l.x-rw/2,hitY-rh/2,rw,rh,Math.min(rw,rh)*.42);ctx.stroke();ctx.restore()});
    // gems
    const t=songT();
    chart.forEach(n=>{if(n.state==='hit'||pauseAt!=null)return;const y=yOf(n.t,t);if(y<-20||y>H+20)return;const l=laneOf(n.s);if(!l)return;const c=hexOf(n.s),gw=Math.max(9,l.w*.92),gh=gw*.72;
      if(n.dur>=beat*1.5){const y2=yOf(n.t+n.dur*.8,t);ctx.fillStyle=c;ctx.globalAlpha=.55;rr(l.x-gw*.16,Math.max(-10,y2),gw*.32,y-y2,gw*.16);ctx.fill();ctx.globalAlpha=1}
      ctx.save();if(n.state==='miss')ctx.globalAlpha=.35;ctx.shadowColor=c;ctx.shadowBlur=RM?0:8;
      const g=ctx.createLinearGradient(0,y-gh/2,0,y+gh/2);g.addColorStop(0,'#ffffff');g.addColorStop(.25,c);g.addColorStop(1,c);
      ctx.fillStyle=g;rr(l.x-gw/2,y-gh/2,gw,gh,gh*.45);ctx.fill();ctx.shadowBlur=0;ctx.lineWidth=1.2;ctx.strokeStyle='rgba(40,26,70,.75)';ctx.stroke();
      ctx.fillStyle='rgba(255,255,255,.75)';rr(l.x-gw*.3,y-gh*.32,gw*.6,gh*.18,gh*.09);ctx.fill();ctx.restore()});
    // ripples on missed lanes
    ripples=ripples.filter(r=>tn-r.at<0.7);ripples.forEach(r=>{const l=laneOf(r.s);if(!l)return;const k=(tn-r.at)/0.7;ctx.strokeStyle=hexOf(r.s);ctx.globalAlpha=1-k;ctx.lineWidth=2;ctx.beginPath();ctx.arc(l.x,hitY,4+k*l.w*1.1,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1});
    // hit rings + particles
    fx=fx.filter(f=>tn-f.at<(f.kind==='confetti'?2.2:0.6));fx.forEach(f=>{const age=tn-f.at;
      if(f.kind==='confetti'){f.p.forEach(p=>{const x=p.x*Wt+p.vx*age*Wt,y=p.y*H+p.vy*age*H+age*age*H*.25;ctx.globalAlpha=Math.max(0,1-age/2.2);ctx.fillStyle=p.c;ctx.save();ctx.translate(x,y);ctx.rotate(age*p.r);ctx.fillRect(-1.6,-1,3.2,2);ctx.restore()});ctx.globalAlpha=1;return}
      const l=laneOf(f.s);if(!l)return;const k=age/0.6;ctx.strokeStyle='#FFF6D0';ctx.globalAlpha=1-k;ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(l.x,hitY,l.w*.4+k*l.w*1.2,0,Math.PI*2);ctx.stroke();
      f.p.forEach(p=>{const x=l.x+Math.cos(p.a)*p.v*k*l.w*1.6,y=hitY+Math.sin(p.a)*p.v*k*l.w*1.6+k*k*6;ctx.fillStyle=p.c;ctx.globalAlpha=1-k;ctx.beginPath();ctx.arc(x,y,1.8*(1-k*.5),0,Math.PI*2);ctx.fill()});ctx.globalAlpha=1});
    // streak fireflies
    if(streak>=8&&!RM){for(let i=0;i<14;i++){const x=(i*37.1+Math.sin(tn*.8+i)*6)%Wt,y=H-((tn*22+i*47)%(H+10));ctx.fillStyle='rgba(255,226,130,'+(0.45+0.4*Math.sin(tn*3+i))+')';ctx.beginPath();ctx.arc(x,y,1.6,0,Math.PI*2);ctx.fill()}}
    // floating words
    words=words.filter(w=>tn-w.at<0.9);words.forEach(w=>{const l=laneOf(w.s)||{x:Wt/2};const k=(tn-w.at)/0.9;ctx.globalAlpha=1-k;ctx.font='bold 9px Fredoka, system-ui, sans-serif';ctx.textAlign='center';
      ctx.lineWidth=2.5;ctx.strokeStyle='rgba(30,20,54,.8)';const x=Math.max(16,Math.min(Wt-16,l.x)),y=hitY-12-k*18;ctx.strokeText(w.text,x,y);ctx.fillStyle=w.c||'#FFF1B8';ctx.fillText(w.text,x,y);ctx.globalAlpha=1});
  }
  let pauseAt=null,pausedFor=0;
  const songT=()=>{const n=now();return (pauseAt!=null?pauseAt:n)-pausedFor};
  const yOf=(nt,t)=>hitY-(nt-t)/SH_TRAVEL*hitY;
  const vibeLevel=()=>Math.min(1,(hits/Math.max(1,chart.length))*0.6+Math.min(streak,10)/10*0.4);
  function paintVibe(){const v=vibeLevel(),n=vibe.children.length;vibe.style.setProperty('--v',v.toFixed(2));[...vibe.children].forEach((z,i)=>z.classList.toggle('on',v*(n+.2)>i+0.5));vibe.classList.toggle('hot',streak>=4);vibe.classList.toggle('gold',streak>=8);
    root.classList.toggle('sh-streak4',streak>=4);root.classList.toggle('sh-streak8',streak>=8)}
  let frames=0;
  function frame(){if(tok!==TOK){raf=0;return}raf=requestAnimationFrame(frame);frames++;const tn=now();
    if(phase==='highway')tick(tn);
    draw(tn);
    // Echo bounces on the beat
    const e=echoEl();if(e&&!RM&&beat>0){const b=Math.floor((songT()+beat*4)/beat);if(b!==lastBeat){lastBeat=b;if(phase==='highway'||phase==='intro'){e.classList.remove('sh-beat');void e.offsetWidth;e.classList.add('sh-beat')}}}}
  function tick(tn){const t=songT();
    chart.forEach(n=>{if(n.state==='wait'&&t>n.t+SH_WIN){n.state='miss';judged++;streak=0;ripples.push({s:n.s,at:tn});paintVibe()}});
    if(!breakDone&&chart.slice(0,breakAt).every(n=>n.state!=='wait')&&t>chart[breakAt-1].t+SH_WIN+0.3)return startBreak();
    if(breakDone&&chart.every(n=>n.state!=='wait')&&t>songEnd-beat*1.2&&!encoreChecked){encoreChecked=true;if(maybeEncore())encoreChecked=false}
    if(breakDone&&chart.every(n=>n.state!=='wait')&&t>songEnd)return finale()}

  // ---- hits
  function burst(s,tn){const p=[];for(let i=0;i<(RM?4:12);i++)p.push({a:Math.random()*Math.PI*2,v:.4+Math.random()*.8,c:i%3?hexOf(s):'#FFF6D0'});fx.push({kind:'burst',s,at:tn,p})}
  function confetti(tn){const p=[],cols=SH_HEX.concat(['#FFF1B8']);for(let i=0;i<(RM?12:60);i++)p.push({x:Math.random(),y:-.05-Math.random()*.2,vx:(Math.random()-.5)*.12,vy:.15+Math.random()*.2,r:(Math.random()-.5)*8,c:cols[i%cols.length]});fx.push({kind:'confetti',at:tn,p})}
  function dance(cls){const e=echoEl();if(!e||RM)return;e.classList.remove('eibhit','sh-dance');void e.offsetWidth;e.classList.add(cls||'eibhit');later(520,()=>e.classList.remove('eibhit','sh-dance'))}
  const playN=(s,o)=>{if(track&&track.classic&&FM()){o=Object.assign({},o||{});if(o.midi==null)o.midi=FM().majorMidi(fam,s)}return play(fam,s,o)};
  function highwayTap(s){const tn=now(),t=songT();let best=null,bd=1e9;
    chart.forEach(n=>{if(n.state!=='wait'||n.s!==s)return;const d=Math.abs(n.t-t);if(d<bd){bd=d;best=n}});
    playN(s,{vol:best&&bd<=SH_WIN?1:.55});
    if(best&&bd<=SH_WIN){best.state='hit';hits++;judged++;streak++;bestStreak=Math.max(bestStreak,streak);burst(s,tn);words.push({s,text:streak>=8?'Sparkle!':SH_WORDS[(hits+streak)%SH_WORDS.length],at:tn});dance(streak>=4?'sh-dance':'eibhit');
      if(streak>=8)play(fam,harmStep(s),{vol:.35});
      if(W.PIXEL&&W.PIXEL.react&&!RM)W.PIXEL.react('sing')}
    else{streak=0;let tgt=null,td=1e9;chart.forEach(n=>{if(n.state!=='wait')return;const d=Math.abs(n.t-t);if(d<td){td=d;tgt=n}});
      ripples.push({s:tgt?tgt.s:s,at:tn})}
    paintVibe()}
  const harmStep=s=>{const F6=FM();if(F6)return F6.harmStep(fam,s,null);return pads.includes(s+2)?s+2:s-2};

  // ---- Echo Break
  function showBanner(text,cls){banner.hidden=false;banner.className='sh-banner'+(cls?' '+cls:'');banner.textContent=text}
  function hideBanner(){banner.hidden=true}
  function startBreak(){phase='tobreak';breakDone=true;pauseAt=now();grooveStop();root.classList.add('sh-inbreak');
    showBanner('Your turn! Echo it!','gold');   // the banner says it; no second copy in the speech bubble
    later(900,singHook)}
  function singHook(){if(phase!=='tobreak'&&phase!=='retry')return;phase='listen';breakRow.hidden=false;renderBreak();padBox.classList.add('listen');
    const e=echoEl();if(e)e.classList.add('eibsing');const gap=Math.max(420,beat*1000*0.9);
    hook.forEach((s,i)=>later(500+i*gap,()=>{if(phase!=='listen')return;playN(s,{vol:.9});const p=padEl(s);if(p){p.classList.add('on','sh-ripple');later(Math.min(380,gap*.8),()=>p.classList.remove('on','sh-ripple'))}
      if(W.PIXEL&&W.PIXEL.react&&!RM)W.PIXEL.react('sing');const m=breakRow.children[i];if(m)m.classList.add('sung')}));
    later(500+hook.length*gap+250,()=>{if(phase!=='listen')return;if(e)e.classList.remove('eibsing');phase='echo';answer=[];padBox.classList.remove('listen');padBox.classList.add('turn');renderBreak();
      idleT=later(9000,()=>{if(phase==='echo'&&!answer.length)endBreak('skip')})})}
  let idleT=null,gapT=null;
  function renderBreak(){breakRow.innerHTML=hook.map((s,i)=>'<i class="sh-bn'+(i<answer.length?' got':'')+'" style="--sh:'+hexOf(i<answer.length?answer[i]:s)+'"></i>').join('')}
  function echoTap(s){playN(s);if(phase!=='echo')return;clearTimeout(idleT);answer.push(s);renderBreak();dance('eibhit');clearTimeout(gapT);
    if(answer.length>=hook.length)gapT=later(650,judgeEcho)}
  function judgeEcho(){if(phase!=='echo')return;phase='judge';padBox.classList.remove('turn');
    const r=matchTune(hook,answer);echoRes=r;asked=hook.slice();
    if(MS)try{MS.recordAttempt(hook,answer.slice(),answer.map((_,i)=>i*beat*1000))}catch(e){}
    api.onTune&&api.onTune(r);
    if(r==='same'||r==='close'){api.react&&api.react('happy');return encore()}
    if(!retried){retried=true;showBanner('Almost! Listen again','');talk('Almost! Listen again.',1600);phase='retry';later(1200,singHook);return}
    talk('Great singing! Here comes the finale!',1800);later(900,()=>endBreak('go'))}
  function encore(){showBanner('Encore!','encore');confetti(now());dance('sh-dance');api.react&&api.react('delighted');
    hook.forEach((s,i)=>later(i*140,()=>play(fam,harmStep(s),{vol:.4})));later(1500,()=>endBreak('go'))}
  function endBreak(){hideBanner();breakRow.hidden=true;root.classList.remove('sh-inbreak');padBox.classList.remove('listen','turn');
    pausedFor+=now()-pauseAt;pauseAt=null;phase='highway';grooveStart()}

  // ---- finale
  function finale(){phase='done';grooveStop();confetti(now());dance('sh-dance');showBanner('You rocked the stage!','encore');api.react&&api.react('delighted');
    st.rounds++;api.save&&api.save();
    const succ=chart.length?hits/chart.length:0;try{if(ML&&P.ml)ML.report(P.ml,'eib',succ)}catch(e){}
    P.roundsDone=(P.roundsDone||0)+1;Songbook.save(book);
    api.onRound&&api.onRound({finished:true,highway:true,hits,notes:chart.length});
    later(2600,()=>{hideBanner();if(doneSent)return;doneSent=true;api.onDone&&api.onDone(true)})}

  // ---- track picker
  function paintPill(){pill.innerHTML='<span class="sh-pico">🎵</span><span class="sh-ptitle"></span><span class="sh-pcaret">▾</span>';pill.querySelector('.sh-ptitle').textContent=track.title;
    pill.setAttribute('aria-label','Song: '+track.title+'. Tap to pick another song')}
  function openMenu(){const T=tracks();menu.innerHTML='';const groups=[['family',SH_CLASSIC_GROUP],['ancient','Ancient Echoes'],['mine','My Tunes']];
    groups.forEach(([k,lab])=>{const L=T.filter(t=>t.kind===k);if(!L.length)return;const h=document.createElement('div');h.className='sh-mgroup';h.textContent=lab;menu.appendChild(h);
      L.forEach(t=>{const b=document.createElement('button');b.type='button';b.className='sh-mitem'+(t===track||t.title===track.title&&t.kind===track.kind?' on':'');b.setAttribute('role','option');b.textContent=t.title;b.onclick=e=>{e.stopPropagation();closeMenu();loadTrack(t)};menu.appendChild(b)})});
    menu.hidden=false;pill.setAttribute('aria-expanded','true')}
  function closeMenu(){menu.hidden=true;pill.setAttribute('aria-expanded','false')}
  pill.onclick=e=>{e.stopPropagation();if(menu.hidden)openMenu();else closeMenu()};
  const docTap=e=>{if(e.target&&e.target.closest&&e.target.closest('.sh-pickwrap'))return;closeMenu()};document.addEventListener('pointerdown',docTap);   // a tap on a song in the picker must reach it
  function loadTrack(t){track=t;paintPill();resetSong()}
  function resetSong(){grooveStop();hideBanner();breakRow.hidden=true;root.classList.remove('sh-inbreak');pauseAt=null;pausedFor=0;wall0=performance.now();aud0=AC();
    fx=[];words=[];ripples=[];retried=false;answer=[];phase='intro';
    // make sure every note of the track is on a pad (before the chart maps notes onto pads)
    const need=[...new Set(track.src.notes.map(x=>x.s))].filter(s=>!basePads.includes(s));const L=[...new Set(basePads.concat(need))].sort((a,b)=>a-b);
    if(L.length!==pads.length||L.some((s,i)=>s!==pads[i])){pads=L;padBox.innerHTML=padsHTML(pads);padsLayout(padBox,pads.length)}
    buildChart(track);
    chart.forEach(n=>n.s=nearestPad(n.s));hook=hook.map(nearestPad);
    paintVibe();grooveStart();later(2200,()=>{if(phase==='intro')phase='highway'})}

  // ---- input
  function padDown(s){const p=padEl(s);if(p)p.classList.add('on');
    if(phase==='highway')highwayTap(s);
    else if(phase==='echo'||phase==='listen'||phase==='tobreak'||phase==='retry')echoTap(s);
    else playN(s,{vol:.7})}
  const input=PadInput(padBox,{down(s){padDown(s)},up(s){const p=padEl(s);if(p)setTimeout(()=>p.classList.remove('on'),120)}});

  function cleanup(){timers.forEach(t=>clearTimeout(t));timers.clear();clearTimeout(idleT);clearTimeout(gapT);if(raf)cancelAnimationFrame(raf);raf=0;seqs.splice(0).forEach(h=>{try{h.stop()}catch(e){}});grooveH=null;
    document.removeEventListener('pointerdown',docTap);api.gs.classList.remove('shstage','eibrm');const e=echoEl();if(e)e.classList.remove('sh-beat','sh-dance','eibhit','eibsing')}

  cur={root,input,api,cleanup,highway:true,get pads(){return pads},get phase(){return phase==='echo'?'child':phase},get asked(){return asked},get tune(){return {n:track.src.notes.map(x=>{const [d,o]=fromStep(x.s);return [d,o,x.k]}),bpm:track.src.bpm,id:track.jar||track.title}},
    get round(){return {matches:hits,tunes:1,len:hook.length}},get track(){return track},get chart(){return chart},get hits(){return hits},get streak(){return streak},get frames(){return frames},get songTime(){return songT()},
    get breakResult(){return echoRes},get hook(){return hook},get level(){return lvl},get encores(){return encores},get baseNotes(){return baseNotes},get hitBand(){layout();return {hitY,h:LH,band:bandH}},loadTrack,grooveLog:[],get grooveOn(){return !!grooveH},fitRows:()=>{},stage:false,micOn:false,progress:P,phraseIdx:-1,finish:()=>{}};
  paintPill();resetSong();raf=requestAnimationFrame(frame);
  if(!st.heard.length)st.heard=basePads.slice();api.save&&api.save();
  talk('Tap each color when it reaches the glowing line!',2600);
  return cur}
function startClassic(api){stop();const fam=api.fam,tier=Math.max(1,Math.min(4,api.tier|0)),RM=!!api.lowfx,st=api.state||{},V=DATA.v2,band=api.band||'7-8',kid=api.kid||'kid';
  st.rounds=st.rounds||0;st.heard=st.heard||[];
  const book=Songbook.load(),P=Progress.get(book,kid,band);Songbook.save(book);
  const MS=W.MusicSkill||null;if(MS)MS.bind(book,kid,()=>Songbook.save(book));   // Wave 5.1B: quiet adaptive pacing writes musicSkill into this round's book
  const lvl=P.ml?P.ml.level:2,ptier=ML?Math.min(4,ML.padsTier(lvl,tier)):tier,sol=ML?ML.solfege(lvl):'none',SOL=ML?ML.data.solfege:[];   // pads: music level OR song stage, whichever gives more
  const tok=++TOK,later=(ms,f)=>{const t=tok;return setTimeout(()=>{if(t===TOK)f()},ms)};
  // Dec 13: round notes on the audio clock (Music.seq). Notes are handed to the clock up to 150 ms ahead, so a note whose sing
  // was stopped / replaced meanwhile is silenced when it is handed over (alive) or by stop() (SEQS). Visuals via Music.cue.
  const aseq=(ev,alive)=>{ev.forEach(e=>{const f=e.fn;e.fn=w=>{if(!alive())return null;return f(w)}});const M=W.Music,h=M&&M.seq?M.seq(ev):(ev.forEach(e=>setTimeout(()=>e.fn(null),e.t*1000)),null);if(h)ESEQS.push(h);return h},
    acue=(w,f)=>{if(W.Music&&Music.cue)Music.cue(w,()=>{if(tok===TOK)f()});else if(tok===TOK)f()};
  let pads=padsFor(fam,ptier);const tunes=tunesFor(fam,ptier);
  if(W.SongJar&&SongJar.bonusPads)pads=[...new Set(pads.concat(SongJar.bonusPads(fam,pads)))].sort((a,b)=>a-b);   // Wave 4 Song Jar Phase 2: switched-on sparkle notes
  const basePads=pads.slice();
  const LIM=(ML&&ML.data.levels[String(lvl)]&&ML.data.levels[String(lvl)].songbook)||{max_distinct:4,phrases:1};   // Ancient Echoes: what this music level copies
  const padsHTML=L=>L.map((s,i)=>{const n=nameOf(fam,s);return `<button class="eibpad${octCls(s)}" data-pad="${s}"${sol!=='none'?` data-sol="${solOf(s)}"`:''} style="--c:${colOf(n)};--i:${i}" aria-label="Note ${n.replace(/\d/,'').toUpperCase().replace('#',' sharp').replace(/^(.)B$/,'$1 flat')}${octWord(s)}">${octMark(s)}</button>`}).join('');
  const root=document.createElement('div');root.className='eib'+(RM?' rm':'')+(sol!=='none'?' solpads':'')+(sol==='pads+strip'?' solstrip':'');root.id='eib';if(api.color)api.gs.style.setProperty('--ec',api.color);
  root.innerHTML=`<div class="eibmid">
      <div class="eibbeads" aria-hidden="true">${'<i></i>'.repeat(V.round)}</div>
      <div class="eibjartag" id="eibjartag" hidden></div>
      <div class="eibstrip" aria-live="polite"><div class="eibslots" aria-hidden="true"></div><div class="eibrow eibask" aria-label="The Echo's tune"></div><div class="eibdiv" aria-hidden="true"><span>Echo</span><i></i><span>You</span></div><div class="eibrow eibans" aria-label="Your tune"></div><i class="eibspark"></i><i class="eibpuff"></i></div>
      <div class="eibsavewrap" id="eibsavewrap" hidden><button type="button" class="eibsave" id="eibsave">✨ Save tune</button></div>
      <div class="eibband" id="eibband" hidden role="group" aria-label="Play with a band"></div>
    </div>
    <div class="eibmicbar" id="eibmicbar" hidden></div>
    <div class="eibpads listen" role="group" aria-label="Notes">${padsHTML(pads)}</div>
    <div class="eibtiles" hidden></div><i class="eibflo" hidden aria-hidden="true"></i>`;
  api.gs.appendChild(root);if(RM)api.gs.classList.add('eibrm');
  const prevVoice=document.getElementById('eibvoice');if(prevVoice)prevVoice.remove();
  const voiceBtn=document.createElement('button');voiceBtn.className='eibvoice';voiceBtn.id='eibvoice';voiceBtn.type='button';voiceBtn.hidden=true;
  const topBar=api.gs.parentNode&&api.gs.parentNode.querySelector('.top'),quitBtn=topBar&&topBar.querySelector('#quit');
  if(topBar&&quitBtn)topBar.insertBefore(voiceBtn,quitBtn);else root.appendChild(voiceBtn);
  const ask=root.querySelector('.eibask'),ans=root.querySelector('.eibans'),padBox=root.querySelector('.eibpads'),spark=root.querySelector('.eibspark'),
    beads=[...root.querySelectorAll('.eibbeads i')],slots=root.querySelector('.eibslots'),puff=root.querySelector('.eibpuff'),tiles=root.querySelector('.eibtiles'),
    jarTag=root.querySelector('#eibjartag'),saveWrap=root.querySelector('#eibsavewrap'),saveBtn=root.querySelector('#eibsave'),bandBar=root.querySelector('#eibband');
  let saveHideTm=null;
  function hideSave(){clearTimeout(saveHideTm);saveHideTm=null;if(saveWrap)saveWrap.hidden=true;if(saveBtn){saveBtn.disabled=false;saveBtn.classList.remove('saved');saveBtn.textContent='✨ Save tune';saveBtn.onclick=null}}
  function showSave(steps,cp){if(!saveWrap||!saveBtn||!W.SongJar||!SongJar.saveMyTune||!steps||steps.length<2)return;
    clearTimeout(saveHideTm);saveBtn.disabled=false;saveBtn.classList.remove('saved');saveBtn.textContent='✨ Save tune';saveWrap.hidden=false;
    saveBtn.onclick=()=>{const ticks=cp&&Array.isArray(cp.n)?cp.n.map(x=>x[2]||TPB):steps.map(()=>TPB);
      SongJar.saveMyTune({steps:steps.slice(),ticks,bpm:(cp&&cp.bpm)||100,fam});
      saveBtn.disabled=true;saveBtn.classList.add('saved');saveBtn.textContent='Saved in Jar! ✓';
      saveHideTm=later(1800,hideSave)}}
  function showRoundEndBand(t){if(!bandBar||!W.BandJam||!t)return;
    const mel=BandJam.fromEib(fam,t);if(!mel)return;
    const btns=BandJam.STYLES.map(s=>`<button type="button" class="bjbtn" data-bj="${s.id}" aria-pressed="false"><span>${s.icon}</span><span>${s.label}</span></button>`).join('');
    bandBar.innerHTML=`<div class="eibband-row">${btns}</div><button type="button" class="eibdone" id="eibdone">Done</button>`;
    bandBar.hidden=false;
    const sync=active=>bandBar.querySelectorAll('[data-bj]').forEach(b=>{const on=b.dataset.bj===active;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')});
    const noteEls=()=>[...ask.children];
    bandBar.querySelectorAll('[data-bj]').forEach(b=>b.onclick=()=>{
      const stId=b.dataset.bj,curSt=BandJam.status();
      if(curSt.playing&&curSt.style===stId){BandJam.stop();sync(null);return}
      BandJam.play(mel,stId,{
        onStyle:s=>sync(s),
        onNote:ev=>{const els=noteEls();els.forEach(z=>z.classList.remove('lit'));if(els[ev.idx])els[ev.idx].classList.add('lit');if(ev.step!=null)light(ev.step,260);if(W.PIXEL&&W.PIXEL.react&&!RM)W.PIXEL.react('sing')},
        onBeat:()=>{const e=echoEl();if(W.GFX3)GFX3.pulse(root);   // pass 3: Band Jam beat glow
        if(!e||RM)return;e.classList.remove('eibhit');void e.offsetWidth;e.classList.add('eibhit');later(260,()=>e.classList.remove('eibhit'))},
        onStop:()=>{sync(null);noteEls().forEach(z=>z.classList.remove('lit'))},
        onEnd:()=>{sync(null);noteEls().forEach(z=>z.classList.remove('lit'))}
      });
    });
    const db=bandBar.querySelector('#eibdone');
    if(db)db.onclick=()=>{BandJam.stop();phase='done';api.onDone&&api.onDone(true)};
  }
  function syncVoiceBtn(){if(!voiceBtn||!W.SongJar)return;const U=SongJar.unlockedVoices();if(U.length<=1){voiceBtn.hidden=true;return}
    const v=SongJar.activeVoice();voiceBtn.hidden=false;voiceBtn.innerHTML=`<span class="eibvi">${v.icon}</span><span>${v.short}</span>`;
    voiceBtn.setAttribute('aria-label','Instrument voice: '+v.label+'. Tap to switch')}
  syncVoiceBtn();
  if(voiceBtn)voiceBtn.onclick=()=>{if(!W.SongJar)return;SongJar.cycleVoice();syncVoiceBtn();play(fam,4,{vol:.75})};
  padsLayout(padBox,pads.length);const padEl=s=>padBox.querySelector(`[data-pad="${s}"]`);
  const light=(s,ms)=>{const p=padEl(s);if(!p)return;p.classList.add('on');setTimeout(()=>p.classList.remove('on'),ms||260)};
  const say=(k,ms,x)=>{const l=api.line&&api.line(k,x);if(l)api.talk(l,ms||2200)};   // x = {ancient: tune} for eib_ancient_* (the shell adds eib_band + the spoken title)
  const echoEl=()=>document.getElementById('cr');const saveBook=()=>Songbook.save(book);
  // ---- Ancient Echoes: the flourish over the Echo's head, the Echo version (real notes, half-steps included), the pads a tune needs
  const flo=root.querySelector('.eibflo');
  function flourish(){const e=echoEl(),g=api.gs.getBoundingClientRect();if(e){const a=e.getBoundingClientRect();flo.style.left=(a.left-g.left+a.width/2)+'px';flo.style.top=(a.top-g.top)+'px'}
    flo.hidden=false;flo.className='eibflo'+(RM?' static':'');void flo.offsetWidth;flo.classList.add('go');later(RM?1000:600,()=>{flo.hidden=true;flo.classList.remove('go')})}
  // Wave 1: while the Ancient Echo sings, its notes outside the child's pads appear as a small guest row (placed by pitch) and light up
  // with each note; the row goes away before the Echo hands back the child's part, which only uses the playable pads.
  let stageOn=false;
  const guestOct=m=>{const d=midiOf(fam,0);return m>=d+12?' hi':m<d?' lo':''};   // guests are placed by midi: an octave up from do, or below do
  function showStage(notes){const G=ancStage(fam,notes,pads);stageOn=true;root.classList.add('ancsong');if(!G.length)return;
    const all=pads.map(s=>({midi:midiOf(fam,s),s})).concat(G.map(g=>({midi:g.midi,g})));all.sort((a,b)=>a.midi-b.midi);
    padsLayout(padBox,all.length);padBox.classList.add('stage');
    padBox.innerHTML=all.map((z,i)=>z.g?`<i class="eibpad guest${guestOct(z.g.midi)}" data-guest="${z.g.key}" style="--c:${colOf(z.g.name)};--i:${i}" aria-hidden="true">${guestOct(z.g.midi)===' hi'?octMark(7):guestOct(z.g.midi)===' lo'?octMark(-1):''}</i>`
      :padsHTML([z.s])).join('')}
  function hideStage(){if(!stageOn)return;stageOn=false;root.classList.remove('ancsong');if(padBox.classList.contains('stage')){padBox.classList.remove('stage');setPads(pads.slice())}}
  function lightEcho(x,ms){const s=step(x);if(!x[3]&&padEl(s))return light(s,ms);
    const g=padBox.querySelector(`[data-guest="m${midiOfNote(fam,x)}"]`);if(!g)return;g.classList.add('on');setTimeout(()=>g.classList.remove('on'),ms||260)}
  function singEcho(at,done){groovePause();const song=at.echo,notes=sbEchoNotes(song);phase='echo';padBox.classList.add('listen');padBox.classList.remove('turn');ask.innerHTML='';ans.innerHTML='';   // Wave 4: the backing beat rests while the Ancient Echo sings its own rhythm
    showStage(notes);const tk=TOK;whenLoaded(echoSamples(fam,notes)).then(()=>{if(tk===TOK)singEchoNow(at,notes,()=>{hideStage();done&&done()})})}
  function singEchoNow(at,notes,done){const k=msPerTick(sbBpm(at)),e=echoEl();if(e)e.classList.add('eibsing');
    let t=300;const my=++singing;const ev=[];notes.forEach(x=>{const d=Math.max(V.tempo.min_note_ms,x[2]*k);if(x[0])ev.push({t:t/1000,fn:w=>{const p=play(fam,0,{midi:midiOfNote(fam,x),when:w});acue(w,()=>{if(my!==singing)return;if(W.PIXEL&&W.PIXEL.react&&!RM)W.PIXEL.react('sing');
      lightEcho(x,Math.min(420,d*.8))});return p}});t+=d});aseq(ev,()=>my===singing&&tok===TOK);
    later(t+300,()=>{if(my===singing){const e2=echoEl();if(e2)e2.classList.remove('eibsing')}done&&done()});return t}
  function setPads(L){pads=L;padsLayout(padBox,L.length);padBox.innerHTML=padsHTML(L)}
  function needPads(list){const need=new Set();list.forEach(c=>c.n.forEach(x=>need.add(step(x))));const L=[...new Set(basePads.concat([...need]))].sort((a,b)=>a-b);if(L.length!==pads.length||L.some((x,i)=>x!==pads[i]))setPads(L);return need}
  let phase='echo',tune=null,asked=[],answer=[],gapT=null,waitT=null,idles=0,retried=false,lastId=null,n=0,singing=0,R=null,curNotes=[],ph=-1,pres=[];
  // H16: never the same note sequence back-to-back (st.lastSeq, kept across rounds) or twice in one round (R.seen); spec + vectors:
  // phone_app_review/h16_eib_dedupe_spec.md, host/eib_dedupe_vectors.json (shared with eib_core.c)
  // Wave 5.1B: ~1 in 3 generated tunes quietly carries the child's one weakest interval (only inside the current pads, same length,
  // same generator). Same dedupe rules as pickFresh; if no fresh candidate has the interval within GEN_TRIES, the normal pick stands.
  function pickFavored(o,favor){const seen=new Set(o.seen||[]),last=o.lastSeq==null?null:String(o.lastSeq),fresh=k=>k!==last&&!seen.has(k);
    if((o.hand||[]).some(u=>u.n.length===o.len&&fresh(seqKey(u.n))))return null;   // a hand-written tune of this length plays as before
    for(let k=0;k<GEN_TRIES;k++){const t=o.gen(((o.seed>>>0)+Math.imul(k,0x9E3779B1))>>>0);if(fresh(seqKey(t.n))&&MS.hasInterval(t.n,favor))return {tune:t,src:'gen',k}}
    return null}
  const favorPads=()=>pads.filter(s=>basePads.includes(s));   // the child's own current pads (never an Ancient Echo's guest notes)
  function pick(len){P.seed=(P.seed||0)+1;saveBook();const seed=(P.seed*7919+kid.length*104729+ptier)>>>0;
    const o={hand:tunes,len,seen:R?R.seen:[],lastSeq:st.lastSeq||null,seed,gen:sd=>gen(fam,ptier,len,sd)};
    let res=null;const favor=MS?MS.favorFor(favorPads()):null;if(favor!=null)res=pickFavored(o,favor);
    if(!res)res=pickFresh(o);
    if(MS&&res.src!=='hand')MS.countGenerated();
    const k=seqKey(res.tune.n);if(R)R.seen.push(k);st.lastSeq=k;lastId=res.tune.id;api.save&&api.save();return res.tune}
  function sing(notes,bpm,done,o){o=o||{};if(o.row!==ans)grooveResume();phase=o.phase||'echo';   // the Echo's own (child-part) tune keeps the beat; the Echo copying the child back keeps it too
    padBox.classList.add('listen');padBox.classList.remove('turn');const tk=TOK;
    whenLoaded(padSamples(fam,notes)).then(()=>{if(tk===TOK)singNow(notes,bpm,done,o)})}
  function singNow(notes,bpm,done,o){const k=msPerTick(bpm)*(o.slow?1.15:1);
    const row=o.row||ask;row.classList.toggle('many',notes.length>V.rhythm_shown_to);layoutRow(row,notes.length);row.innerHTML=notes.map(x=>noteHTML(fam,step(x),notes.length>V.rhythm_shown_to?TPB:x[2])).join('');fitRow(row);const els=[...row.children];
    const e=echoEl();if(e)e.classList.add('eibsing');let t=350;const my=++singing;
    const ev=[];notes.forEach((x,i)=>{const s=step(x),d=Math.max(V.tempo.min_note_ms,x[2]*k);ev.push({t:t/1000,fn:w=>{const p=play(fam,s,{vol:o.soft?.8:1,when:w});acue(w,()=>{if(my!==singing)return;if(W.PIXEL&&W.PIXEL.react&&!RM)W.PIXEL.react('sing');light(s,Math.min(420,d*.8));els.forEach(z=>z.classList.remove('lit'));if(els[i])els[i].classList.add('lit')});return p}});t+=d});aseq(ev,()=>my===singing&&tok===TOK);
    later(t+250,()=>{if(my===singing){els.forEach(z=>z.classList.remove('lit'));const e2=echoEl();if(e2)e2.classList.remove('eibsing')}done&&done()})}
  function yourTurn(){grooveResume();if(micOn){groovePause();micFrom=Date.now()+350}phase='child';answer=[];ans.innerHTML='';ans.classList.remove('many');layoutRow(ans,asked.length);padBox.classList.remove('listen');padBox.classList.add('turn');if(ph<=0)say('eib_your_turn',1500);
    clearTimeout(waitT);waitT=later(DATA.timing.answer_wait_ms,idle)}
  function idle(){if(phase!=='child'||answer.length)return;idles++;
    if(idles===1){say('eib_again',2000);later(1300,()=>sing(curNotes,tune.bpm,yourTurn,{slow:true,soft:true}))}
    else{say('eib_rest',3000)}}   // after that the Echo just waits: no reminders; any tap is an answer
  function copyBack(a,bpm){const k=msPerTick(bpm);const ticks=a.map((x,i)=>i<a.length-1?Math.max(6,Math.min(24,Math.round((a[i+1].t-x.t)/k/6)*6)):TPB);return Song.fromSteps(bpm,a.map(x=>x.s),ticks)}
  function sparkle(size){spark.className='eibspark '+size;void spark.offsetWidth;spark.classList.add('go');setTimeout(()=>{spark.className='eibspark'},RM?500:900)}
  // ---- a tune: whole (<= 8 notes) or phrase by phrase (> 8)
  function finish(){clearTimeout(gapT);clearTimeout(waitT);if(phase!=='child'||!answer.length)return;phase='react';padBox.classList.remove('turn');
    const r=matchTune(asked,answer.map(a=>a.s));idles=0;st.last={tune:tune.id,r};
    if(MS)try{MS.recordAttempt(curNotes,answer.map(a=>a.s),answer.map(a=>a.t))}catch(e){}   // Wave 5.1B: every completion / retry, never shown
    if(tune.phrases)return phraseDone(r);
    if(retried){if(r==='same'){sparkle('big');say('eib_same');if(tune.ancient&&R.pendingAnc)R.pendingAnc.matched=true;
        if(!(tune.ancient&&R.pendingAnc))return duetPayoff(tune,()=>later(300,nextTune))}later(r==='same'?2400:700,nextTune);return}   // the one more go after a close is just for fun
    n++;st.rounds++;tuneDone(r);
    if(r==='same'){sparkle('big');api.react&&api.react('happy');say('eib_same');if(tune.ancient)later(2600,nextTune);else later(900,()=>duetPayoff(tune,()=>later(300,nextTune)))}
    else if(r==='close'){sparkle('small');say('eib_close',1800);later(1400,()=>sing(tune.n,tune.bpm,()=>{retried=true;asked=norm(tune.n);yourTurn()},{slow:true,soft:true}))}
    else{api.react&&api.react('delighted');say('eib_new',1800);const ansSteps=answer.map(a=>a.s);const cp=copyBack(answer,tune.bpm);cur.lastCopy=cp;showSave(ansSteps,cp);later(1400,()=>sing(cp.n,cp.bpm,()=>later(900,nextTune),{row:ans}))}}
  function phraseDone(r){pres.push(r);const sl=slots.children[ph];if(sl)sl.classList.add('done');
    if(r==='new'){api.react&&api.react('delighted');say('eib_new',1800);const cp=copyBack(answer,tune.bpm);cur.lastCopy=cp;n++;st.rounds++;tuneDone('new');later(1400,()=>sing(cp.n,cp.bpm,()=>later(900,nextTune),{row:ans}));return}   // a new bit ends this tune (no step up)
    const go=()=>{if(ph+1<tune.phrases.length)later(300,()=>phrase(ph+1));else{const m=matchPhrased(pres);n++;st.rounds++;tuneDone(m);sparkle('big');api.react&&api.react('happy');say('eib_same');if(tune.ancient)later(2600,nextTune);else later(900,()=>duetPayoff(tune,()=>later(300,nextTune)))}};
    if(r==='close'){sparkle('small');say('eib_close',1800);later(1400,()=>sing(curNotes,tune.bpm,go,{slow:true,soft:true}))}   // the one slip a phrase: hear it again, then on
    else{sparkle('small');go()}}
  function phrase(i){ph=i;const [a,b]=tune.phrases[i],L=tune.labels;curNotes=tune.n.slice(a,b);asked=norm(curNotes);ans.innerHTML='';
    [...slots.children].forEach((z,j)=>z.classList.toggle('cur',j===i));
    const rep=L.indexOf(L[i])<i,beat=60000/tune.bpm*V.breath_beats;
    const goSing=()=>sing(curNotes,tune.bpm,yourTurn);
    if(i===0)return goSing();
    puff.classList.remove('go');void puff.offsetWidth;puff.classList.add('go');   // a 1-beat breath (and a breath puff) between phrases
    if(rep&&!st.saidBack){st.saidBack=1;api.save&&api.save();say('eib_comes_back',1800);later(Math.max(beat,1500),goSing)}else later(beat,goSing)}
  function tuneDone(r){api.onTune&&api.onTune(r);if(tune&&tune.ancient)R.pendingAnc={t:tune.ancient,matched:r!=='new',first:tune.first};
    if(r!=='new'){R.matches++;R.missRun=0;R.last=tune;beads.forEach((b,i)=>b.classList.toggle('on',i<R.matches))}
    else{R.perfect=false;R.missRun++;if(R.missRun>=V.eased_after_misses&&R.len>V.min_len){R.len--;R.eased=true;R.missRun=0;R.sayLittle=true}}}   // 2 misses in a row: one note shorter (this round only)
  // after an Ancient Echo: a match -> the Echo sings the whole hook again with the pads glowing; the first time -> it joins Ancient Echoes
  function ancEpilogue(a,next){padBox.querySelectorAll('.need').forEach(z=>z.classList.remove('need'));
    if(a.matched){if(P.ml&&P.ml.met&&P.ml.met[a.t.id])P.ml.met[a.t.id].m=1;saveBook()}
    const go=()=>{if(a.first){flourish();say('eib_ancient_collection',2400,{ancient:a.t});later(2600,next)}else next()};
    if(a.matched){root.classList.add('duet');padBox.classList.add('duet');later(400,()=>singEcho(a.t,()=>{root.classList.remove('duet');padBox.classList.remove('duet');go()}))}else go()}
  function ancTune(a){const t=a.t,c=a.c;let first=false;if(P.ml){first=sbHeard(P.ml,t,fam);saveBook()}api.onAncient&&api.onAncient({id:t.id,first});
    return Object.assign(sbTune(t,c),{first})}
  function nextTune(){if(R.pendingAnc){const a=R.pendingAnc;R.pendingAnc=null;return ancEpilogue(a,nextTune)}
    if(R.matches>=V.round)return roundEnd();if(R.tunes>=V.soft_stop_tunes)return softStop();
    R.tunes++;retried=false;ph=-1;pres=[];hideStage();if(jarTag){jarTag.hidden=true;jarTag.textContent=''}
    const A=R.anc&&R.anc[R.tunes-1];
    if(A){tune=ancTune(A);grooveAt(tune.bpm);const k=seqKey(tune.n);R.seen.push(k);st.lastSeq=k;st.lastAnc=A.t.id;lastId=tune.id;api.save&&api.save();ans.innerHTML='';slots.innerHTML=tune.phrases?tune.labels.map(()=>'<i></i>').join(''):'';
      const need=new Set(tune.n.map(x=>step(x))),markNeed=()=>padBox.querySelectorAll('.eibpad').forEach(z=>z.classList.toggle('need',need.has(+z.dataset.pad)));markNeed();
      flourish();say('eib_ancient_echo',2200,{ancient:A.t});
      return later(1500,()=>singEcho(A.t,()=>{markNeed();say('eib_my_turn',1400);if(tune.phrases)return later(900,()=>phrase(0));curNotes=tune.n;asked=norm(tune.n);later(700,()=>sing(tune.n,tune.bpm,yourTurn))}))}
    const J=R.jar&&R.jar[R.tunes-1];
    const t=J||pick(R.len);tune=Object.assign({},t,{bpm:bpmAt(P.tempoStep,t.bpm)});
    if(J&&jarTag){jarTag.hidden=false;jarTag.textContent='🎵 Found tune: '+J.title}
    grooveAt(tune.bpm);ans.innerHTML='';
    slots.innerHTML=tune.phrases?tune.labels.map((l,i)=>`<i class="${tune.labels.indexOf(l)<i?'rep':''}"></i>`).join(''):'';
    let k='eib_my_turn';if(R.tunes===1&&R.intro)k=R.intro;else if(R.sayLittle){R.sayLittle=false;k='eib_little'}
    if(tune.phrases&&!st.saidBreath){st.saidBreath=1;api.save&&api.save();k='eib_breath'}
    say(k,1600);if(tune.phrases)return later(1500,()=>phrase(0));
    curNotes=tune.n;asked=norm(tune.n);later(900,()=>sing(tune.n,tune.bpm,yourTurn))}
  // ---- round end: the duet (last matched tune, pads + Echo lit), "Five! We sang five!", progress, stickers, then Home
  function roundEnd(){grooveStop();hideSave();phase='end';const t=R.last,was=P.len;padBox.classList.add('duet');root.classList.add('duet');
    sing(t.n,t.bpm,()=>{phase='end';padBox.classList.remove('duet');root.classList.remove('duet');api.react&&api.react('delighted');say('eib_five',2400);
      const succ=R.tunes?R.matches/R.tunes:0;Progress.finish(P,{perfect:R.perfect&&!R.eased,played:R.played,little:R.little,success:succ},ML?ML.rampBand(lvl):band);
      if(ML&&P.ml)ML.eibRound(P.ml,P.len,succ);
      const got=stickersFor(t.n.length,P.speedRounds||0,api.hasSticker||(()=>true));saveBook();
      got.forEach(title=>api.onSticker&&api.onSticker(title,{fam,song:Song.make(t.bpm,t.n)}));
      const lines=[];if(got.length)lines.push('eib_sticker');if(was<V.max_len&&P.len>=V.max_len)lines.push('eib_sixteen');
      api.onRound&&api.onRound({finished:true,perfect:R.perfect,len:R.played,grew:P.grew||0,stickers:got});
      let w=2600;lines.forEach(k=>{later(w,()=>say(k,2400));w+=2600});if(W.BandJam){later(400,()=>showRoundEndBand(t))}else{later(w,()=>{phase='done';api.onDone&&api.onDone(true)})}},{phase:'end'})}
  function softStop(){grooveStop();hideSave();phase='end';say('eib_rest_ears',2400);Progress.finish(P,{soft:true},band);if(ML&&P.ml)ML.report(P.ml,'eib',R.tunes?R.matches/R.tunes:0);saveBook();
    api.onRound&&api.onRound({finished:true,soft:true});later(2600,()=>{phase='done';api.onDone&&api.onDone(true)})}   // counts as finished, takes one speed step back
  function planAnc(len,chosen){const out={};if(!SB)return out;const seed=(Math.imul((P.seed||0)+1,2654435761)^Math.imul((P.roundsDone||0)+1,40503)^(kid.length*97+lvl))>>>0;   // P.seed is NOT advanced: the tune picker's seeds (and the firmware vectors) stay as they were
    let t=null;if(chosen){const c=sbById(chosen);t=c&&c.fam===fam&&sbChild(c,len,lvl,LIM)?c:null}
    if(!t&&!chosen)t=sbPick({fam,len,lv:lvl,lim:LIM,met:P.ml&&P.ml.met,last:st.lastAnc,seed});
    if(!t)return out;const c=sbChild(t,len,lvl,LIM);sbSlots(seed^0x5bd1e995,V.round,chosen?2:1).forEach(i=>{out[i]={t,c}});needPads([c]);return out}
  function newRound(len,little,chosen){tiles.hidden=true;tiles.innerHTML='';if(pads.length!==basePads.length)setPads(basePads.slice());
    R={len,played:len,little,seen:[],matches:0,tunes:0,missRun:0,perfect:!little,eased:false,last:null,sayLittle:false,anc:null,pendingAnc:null,
      intro:P.tempoStep>0?'eib_zippy':little?'eib_little':P.grew>=2?'eib_more2':P.grew===1?'eib_more1':null};
    beads.forEach(b=>b.classList.remove('on'));
    // the new-note intro only counts the child's own pads (an Ancient Echo's extra pads are just for that tune)
    const own=basePads;R.anc=planAnc(len,chosen);
    R.jar={};
    // Cohesion P2: "Sing it back to me?" from a game's end card opens the round with that exact found tune (api.firstJar = 'jar:<id>').
    // A tune that needs a note the child's pads don't have yet gets it for this round only (like an Ancient Echo's extra pads).
    const fj=W.SongJar&&api.firstJar?SongJar.eibTunes(null).find(t=>t.id===api.firstJar):null;api.firstJar=null;
    if(fj){if(R.anc)delete R.anc[0];R.jar[0]=fj;const L=[...new Set(pads.concat(fj.n.map(x=>step(x))))].sort((a,b)=>a-b);if(L.length!==pads.length)setPads(L)}
    else if(W.SongJar){const jt=SongJar.eibTunes(basePads);   // only tunes whose notes are all on the current pads (sparkle notes included only while switched on)
      if(jt.length){
      const slot=[1,2,0,3,4].find(i=>!(R.anc&&R.anc[i]));
      if(slot!=null)R.jar[slot]=jt[(P.roundsDone||0)%jt.length]}}
    // opening: hello the first time; a new note (tier unlock) is played once on its own before the first tune
    const fresh=own.filter(s=>!st.heard.includes(s));
    if(!st.heard.length){st.heard=own.slice();say('eib_hello',2600);later(2200,nextTune)}
    else if(fresh.length){st.heard=st.heard.concat(fresh);say('eib_new_note',2200);let t=900;const ev=[];fresh.forEach(s=>{ev.push({t:t/1000,fn:w=>{const p=play(fam,s,{when:w});acue(w,()=>light(s,500));return p}});t+=700});aseq(ev,()=>true);later(t+700,nextTune)}
    else nextTune();api.save&&api.save()}
  // start tiles (from the Play list, once a round has been sung): big "Same as last time" (default) + small "A little one" (-2, this round only)
  function showTiles(){const lit=Math.max(V.min_len,P.len-V.little_minus);phase='tiles';
    tiles.innerHTML=`<button class="eibtile big" id="eibsame" aria-label="Same as last time">${dotsHTML(P.len)}<span>Same as last time</span></button>`+
      (lit<P.len?`<button class="eibtile small" id="eiblittle" aria-label="A little one">${dotsHTML(lit)}<span>A little one</span></button>`:'');
    // Ancient Echoes tile: only once this family has a heard tune; up to 4 of the most recently heard icons, filling from the left (no empty wells)
    const heard=sbList(P.ml,fam).sort((a,b)=>b.l-a.l).slice(0,4).map(e=>sbById(e.id)).filter(t=>t&&sbChild(t,P.len,lvl,LIM));
    if(heard.length)tiles.insertAdjacentHTML('afterbegin',`<div class="eibanc" role="group" aria-label="${api.ancTitle||'Ancient Echoes'}">${heard.map((t,i)=>`<button class="eibanci" data-anc="${t.id}" style="--k:${i};background-image:url(${t.icon})" aria-label="${t.title}"></button>`).join('')}</div>`);
    tiles.hidden=false;tiles.querySelector('#eibsame').onclick=()=>newRound(P.len,false);const b=tiles.querySelector('#eiblittle');if(b)b.onclick=()=>newRound(lit,true);
    tiles.querySelectorAll('[data-anc]').forEach(z=>z.onclick=()=>{z.classList.add('on');later(180,()=>newRound(P.len,false,z.dataset.anc))})}
  // ---- Wave 1: a steady, gentle backing groove for the round. Soft low notes (the family's own samples, an octave down with playbackRate .5)
  // on the audio clock (Music.seq), one beat a quarter note at the round's tempo. oneShot already follows Music on/off and Quieter music.
  // It starts with the first tune, follows each tune's tempo, and stops at the round end, the soft stop and exit (stop() ends every ESEQS handle).
  let GH=null,gBpm=0,gWant=0,gPaused=false;const GLOG=[];   // GLOG: groove start/stop times (s, performance clock) for tests / screenshots
  const glog=(ev,bpm)=>GLOG.push({ev,bpm,t:Math.round(performance.now())});
  function grooveStop(){if(!GH)return;try{GH.stop()}catch(e){}GH=null;gBpm=0;glog('stop')}
  let gBeat=0;
  // Wave 6+: on the 3rd beat of each bar the light tick becomes the family's own colour tone (Lydian 4th, Dorian minor 3rd, Mixolydian flat 7th), very soft
  function grooveColour(w){const F6=FM();if(!F6||!F6.colourNote||!W.Music||!Music.oneShot)return null;const P=F6.sample(fam,F6.colourNote(fam,0));
    return Music.oneShot(P.name,{vol:.07,when:w,rate:.5*P.rate})}
  function grooveNote(bass,w){if(!W.Music||!Music.oneShot)return null;const b=gBeat++%4;if(!bass&&b===2&&FM()&&FM().colourNote)return grooveColour(w);const smp=sampleOf(fam,bass?0:4);if(!smp)return null;
    return Music.oneShot(smp,{vol:bass?.2:.1,when:w,rate:.5*rateOf(fam,bass?0:4)})}
  // Wave 4: pause / resume around the Ancient Echo's melody. Paused, grooveAt only remembers the tempo; resume starts it again.
  function groovePause(){gPaused=true;if(GH){grooveStop();glog('pause')}}
  function grooveResume(){if(!gPaused)return;gPaused=false;glog('resume');if(gWant&&phase!=='end'&&phase!=='done')grooveAt(gWant)}
  function grooveAt(bpm){gWant=bpm;if(gPaused)return;if(GH&&gBpm===bpm)return;grooveStop();gBpm=bpm;gBeat=0;
    const M=W.Music,plan=groovePlan(bpm,Math.ceil(600/(60/(bpm>132?bpm/2:bpm))));   // up to 10 min of beats; stopped earlier by the round
    const ev=plan.map(b=>({t:b.t,fn:w=>tok===TOK?grooveNote(b.bass,w):null}));
    GH=M&&M.seq?M.seq(ev):null;if(GH)ESEQS.push(GH);glog('start',bpm)}
  // a correct tap: the Echo sings back happily and gives a little bounce (no bounce with reduced motion / low FX)
  function hitReact(){if(W.PIXEL&&W.PIXEL.react&&!RM)W.PIXEL.react('sing');const e=echoEl();if(!e||RM)return;
    e.classList.remove('eibhit');void e.offsetWidth;e.classList.add('eibhit');later(420,()=>e.classList.remove('eibhit'))}
  // ---- Wave 1: the duet payoff. After a matched tune the Echo sings it once more together with the child's notes, a third above (harmony),
  // over the groove, with the pads glowing and a sparkle; ~2-4 s, then on.
  const harmOf=s=>{const F6=FM();if(F6)return F6.harmStep(fam,s,HARM_TOP[fam]==null?null:HARM_TOP[fam]);return s+2<=(HARM_TOP[fam]==null?99:HARM_TOP[fam])?s+2:s-2};   // Wave 6+: the family's own harmony interval (third, or fifth for Howlings / Tidelings); before: a third above, or a third below when that note has no sample (the top pads)
  function duetPayoff(t,done){const notes=t.n,bpm=t.bpm,k=msPerTick(bpm);phase='react';
    root.classList.add('duet');padBox.classList.add('duet');flourish();sparkle('big');
    const row=ask;row.classList.toggle('many',notes.length>V.rhythm_shown_to);layoutRow(row,notes.length);row.innerHTML=notes.map(x=>noteHTML(fam,step(x),notes.length>V.rhythm_shown_to?TPB:x[2])).join('');fitRow(row);const els=[...row.children];
    const e=echoEl();if(e)e.classList.add('eibsing');let tt=250;const my=++singing;const ev=[];
    const raw=notes.map(x=>Math.max(V.tempo.min_note_ms,x[2]*k)),sum=raw.reduce((a,b)=>a+b,0),sc=sum>3400?3400/sum:1;   // a long tune is sung a little quicker so the payoff stays within ~4 s
    notes.forEach((x,i)=>{const s=step(x),d=Math.max(90,raw[i]*sc);
      ev.push({t:tt/1000,fn:w=>{const p=play(fam,s,{when:w});play(fam,harmOf(s),{vol:.55,when:w});
        acue(w,()=>{if(my!==singing)return;if(W.PIXEL&&W.PIXEL.react&&!RM)W.PIXEL.react('sing');light(s,Math.min(420,d*.8));els.forEach(z=>z.classList.remove('lit'));if(els[i])els[i].classList.add('lit')});return p}});tt+=d});
    aseq(ev,()=>my===singing&&tok===TOK);
    later(Math.max(tt+300,2000),()=>{if(my===singing){els.forEach(z=>z.classList.remove('lit'));const e2=echoEl();if(e2)e2.classList.remove('eibsing')}
      root.classList.remove('duet');padBox.classList.remove('duet');done&&done()})}
  function padDown(s,sung){if(!sung)play(fam,s);const p=padEl(s);if(p){p.classList.add('on');if(sung)later(300,()=>p.classList.remove('on'))}if(p&&W.GFX3)GFX3.trail(p,(s+3)/12);   // sung notes (Wave 5.2) land like taps, silently: the Echo never plays while the mic listens   // pass 3: pitch-reactive note trail
      if(phase!=='child')return;if(!answer.length)hideSave();if(answer.length<asked.length&&asked[answer.length]===s)hitReact();answer.push({s,t:Date.now()});layoutRow(ans,Math.max(asked.length,answer.length));ans.insertAdjacentHTML('beforeend',noteHTML(fam,s,TPB,'lit'));fitRow(ans);const kids=ans.children;if(kids.length>1)kids[kids.length-2].classList.remove('lit');
      clearTimeout(waitT);clearTimeout(gapT);
      if(answer.length>=asked.length+DATA.timing.extra_notes)return finish();
      gapT=later(eq(asked,answer.map(a=>a.s))?900:DATA.timing.answer_gap_ms,finish)}
  const input=PadInput(padBox,{down(s){padDown(s,false)},
    up(s){const p=padEl(s);if(p)setTimeout(()=>p.classList.remove('on'),120)}});
  // ---- Wave 5.2 "Sing it! 🎤": sing (or hum) the tune back; the pads always stay. On-device only (mic_listen.js); the mic listens
  // only on the child's turn, after a short breath, with the groove resting, so the Echo's own notes never land in the "You" row.
  const micBar=root.querySelector('#eibmicbar'),MLx=W.MicListen,today=()=>new Date().toDateString();
  let micOn=false,micFrom=0,micPad=null,ring=null;
  const micOk=()=>!!(MLx&&MLx.supported()&&st.micNoDay!==today());
  function ringEl(){if(ring&&ring.isConnected)return ring;ring=document.createElement('i');ring.className='eibmicring'+(RM?' rm':'');ring.setAttribute('aria-hidden','true');api.gs.appendChild(ring);placeRing();return ring}
  function placeRing(){const e=echoEl();if(!ring||!e)return;const g=api.gs.getBoundingClientRect(),a=e.getBoundingClientRect(),s=api.gs.offsetWidth?g.width/api.gs.offsetWidth:1;
    const d=Math.max(a.width,a.height)/s*.92;ring.style.width=ring.style.height=d+'px';ring.style.left=((a.left-g.left+a.width/2)/s-d/2)+'px';ring.style.top=((a.top-g.top+a.height/2)/s-d/2)+'px'}
  function micPadOff(){if(micPad){micPad.classList.remove('micsing');micPad=null}}
  function micRender(mode){if(!micBar)return;if(!micOk()&&!micOn){micBar.hidden=true;micBar.innerHTML='';return}micBar.hidden=false;
    if(mode==='ask'){micBar.innerHTML='<button type="button" class="eibmic yes" id="eibmicyes">Yes, listen!</button><button type="button" class="eibmic no" id="eibmicno">Use the pads</button>';
      micBar.querySelector('#eibmicyes').onclick=()=>{st.micOk=true;api.save&&api.save();micStart()};
      micBar.querySelector('#eibmicno').onclick=()=>{api.talk&&api.talk("Okay! Let's play on the pads.",1800);micRender()};return}
    micBar.innerHTML='<button type="button" class="eibmic'+(micOn?' on':'')+'" id="eibmic" aria-pressed="'+(micOn?'true':'false')+'">'+(micOn?'🎤 I\'m listening!':'Sing it! 🎤')+'</button>';
    micBar.querySelector('#eibmic').onclick=()=>{if(micOn)return micEnd();if(!st.micOk){api.talk&&api.talk('Can I listen to your singing? Your voice stays right here on this phone.',4200);return micRender('ask')}micStart()}}
  function micStart(){if(!MLx)return micRender();const b=micBar&&micBar.querySelector('button');if(b)b.disabled=true;
    MLx.start({band,gate:()=>micOn&&phase==='child'&&Date.now()>=micFrom,
      onLevel:v=>{if(ring)ring.style.setProperty('--lv',v.toFixed(3))},
      onPitch:m=>{if(m==null)return micPadOff();const i=MLx._pure.nearestPad(m,pads.map(s=>midiOf(fam,s))),p=i>=0?padEl(pads[i]):null;if(p!==micPad){micPadOff();if(p){p.classList.add('micsing');micPad=p}}},
      onNote:m=>{if(phase!=='child')return;const i=MLx._pure.nearestPad(m,pads.map(s=>midiOf(fam,s)));if(i>=0)padDown(pads[i],true)},
      onClap:()=>{const r=ringEl();r.classList.remove('clap');void r.offsetWidth;r.classList.add('clap');if(W.GFX3&&!RM)GFX3.pulse(root);
        const e=echoEl();if(e&&!RM){e.classList.remove('eibhit');void e.offsetWidth;e.classList.add('eibhit');later(420,()=>e.classList.remove('eibhit'))}},
      onStop:why=>{if(!micOn)return;micOn=false;micPadOff();if(ring)ring.remove();ring=null;root.classList.remove('micon');micRender()}
    }).then(r=>{if(tok!==TOK)return MLx.stop('exit');
      if(!r.ok){st.micNoDay=today();api.save&&api.save();micOn=false;micRender();api.talk&&api.talk("That's okay! Let's play on the pads.",2400);return}
      micOn=true;root.classList.add('micon');ringEl();micRender();
      if(phase==='child'){groovePause();micFrom=Date.now()+350}})}
  function micEnd(){micOn=false;micPadOff();if(MLx)MLx.stop('off');if(ring)ring.remove();ring=null;root.classList.remove('micon');grooveResume();micRender()}
  micRender();

  cur={root,input,api,get pads(){return pads},get phase(){return phase},get asked(){return asked},get tune(){return tune},get round(){return R},get grooveLog(){return GLOG},get grooveOn(){return !!GH},get groovePaused(){return gPaused},fitRows:()=>{fitRow(ask);fitRow(ans)},get stage(){return stageOn},get micOn(){return micOn},get progress(){return P},get phraseIdx(){return ph},get voice(){return W.SongJar?SongJar.activeVoice().id:'natural'},syncVoice:syncVoiceBtn,finish,lastCopy:null};
  if(api.mode==='invite'||!P.roundsDone||api.firstJar)newRound(P.len,false);else showTiles();
  api.save&&api.save();return cur}
// grown-ups + age band hooks (game.js) and the Memory Book sticker tune
EB.progressFor=(kid,band)=>{const b=Songbook.load(),p=Progress.get(b,kid,band);Songbook.save(b);return p};
EB.setBand=(kid,band)=>{const b=Songbook.load();b.progress=b.progress||{};Progress.setBand(Progress.get(b,kid,band),band);Songbook.save(b);return b.progress[kid]};   // grown-ups age row only
EB.bandOf=kid=>{const p=(Songbook.load().progress||{})[kid];return p&&p.band||null};
EB.resetProgress=(kid,band)=>{const b=Songbook.load(),p=Progress.reset(b,kid,band);Songbook.save(b);return p};
// the child's music level (game.js, warmup.js): read, or change and save in one go. fn(ml, progress) may return a replacement record.
EB.mlFor=(kid,band)=>{const b=Songbook.load(),p=Progress.get(b,kid,band);Songbook.save(b);return p.ml};
EB.withMl=(kid,fn,band)=>{const b=Songbook.load(),p=Progress.get(b,kid,band);const r=fn(p.ml,p);if(r&&typeof r==='object'&&r.v===1)p.ml=r;Songbook.save(b);return p.ml};
// the warm-up result also sets the first Echo It Back length while the child has not sung a round yet
EB.applyWarmup=(kid,r,at,o)=>EB.withMl(kid,(m,p)=>{const n=ML.applyWarmup(m,r,at,o);if(!p.roundsDone&&!(o&&o.keep))p.len=ML.eibStartLen(n.level);return n});
// an existing save without a warm-up: seed the level from its EIB length (or the band's start length when it never played)
EB.seedMl=(kid,band)=>{const b=Songbook.load();b.progress=b.progress||{};let p=b.progress[kid];
  if(!p){p=b.progress[kid]={band,len:startLen(band||'7-8'),roundsDone:0,tempoStep:0,speedRounds:0,seed:0}}
  if(ML&&(!ML.valid(p.ml)||(p.ml.src==='prior'&&!p.ml.warm)))p.ml=ML.seed(p.len,band||p.band);Songbook.save(b);return p.ml};
EB.playNote=(fam,s,o)=>play(fam,s,o);
EB.sampleOf=(fam,s)=>sampleOf(fam,s,{});   // Dec 22 Jam Pad v2: the music/ sample name of an Echo note (preloaded as a buffer)
// Ancient Echoes for game.js (Memory Book page): the heard tunes (order heard), the shipped tunes of a family, and the Echo version
EB.ancientHeard=(kid,fam)=>{const b=Songbook.load(),p=(b.progress||{})[kid];return sbList(p&&p.ml,fam).map(e=>Object.assign(sbById(e.id),{heard:e}))};
EB.ancientTunes=fam=>sbTunes(fam);
EB.playEcho=(id,cut)=>{const t=sbById(id);if(!t)return 0;const k=msPerTick(sbBpm(t)),N=cut||sbEchoNotes(t.echo);   // cut: the Catch hum's phrase cut (musicfx cutAtPhrase)
  let ms=0;const at=[];N.forEach(x=>{at.push(ms);ms+=Math.max(V2().tempo.min_note_ms,x[2]*k)});
  whenLoaded(echoSamples(t.fam,N)).then(()=>audioSeq(N.map((x,i)=>x[0]&&{t:at[i]/1000,fn:w=>play(t.fam,0,{midi:midiOfNote(t.fam,x),vol:.8,when:w})})));return ms};   // Nov 3: same tempo (sbBpm) + samples first, like the intro
EB.playSong=(fam,song)=>{if(!Song.valid(song))return 0;const k=msPerTick(song.bpm);let t=0;const ev=[];song.n.forEach(x=>{if(x[0]){const s=step(x);ev.push({t:t/1000,fn:w=>play(fam,s,{vol:.8,when:w})})}t+=Math.max(DATA?V2().tempo.min_note_ms:120,x[2]*k)});audioSeq(ev);return t};
// Dec 13: notes on the audio clock (Music.seq), setTimeout only when there is no audio clock (tests in node, locked audio)
let ESEQS=[];   // running round sequences (audio clock), silenced by stop()
function audioSeq(ev){ev=ev.filter(Boolean);if(W.Music&&Music.seq)return Music.seq(ev);ev.forEach(e=>setTimeout(()=>e.fn(null),e.t*1000));return null}
function stop(){TOK++;if(W.BandJam)try{BandJam.stop()}catch(e){}if(W.MicListen)W.MicListen.stop('exit');{const rg=typeof document!=='undefined'&&document.querySelector('.eibmicring');if(rg)rg.remove()}ESEQS.splice(0).forEach(h=>{try{h.stop()}catch(e){}});
  const vb=typeof document!=='undefined'&&document.getElementById('eibvoice');if(vb)vb.remove();
  if(W.MusicSkill)W.MusicSkill.unbind();
  if(cur&&cur.cleanup)try{cur.cleanup()}catch(e){}
  if(cur){cur.input.off();if(cur.root.parentNode)cur.root.remove();cur=null}voices.splice(0).forEach(v=>{try{v.stop()}catch(e){}})}
// ---------------------------------------------------------------- the Echo-started invite: a note chip by the Echo, gone after 10 s, never repeated
function invite(host,onYes,o){if(!host)return null;o=o||{};const b=document.createElement('button');b.className='eibinv'+(o.lowfx?' rm':'');b.setAttribute('aria-label','Sing with me');
  host.appendChild(b);const ms=(DATA&&DATA.timing.invite_fade_ms)||10000;let done=false;
  const t=setTimeout(()=>{if(done)return;done=true;b.classList.add('fade');setTimeout(()=>b.remove(),o.lowfx?0:600)},ms);
  b.onclick=e=>{e.stopPropagation();if(done)return;done=true;clearTimeout(t);b.remove();onYes&&onYes()};return b}
Object.assign(EB,{start,stop,invite,noteHTML,matchTune,padsFor,tunesFor,nameOf,fileOf,colOf,colOf9,midiOf,step,fromStep,Song,Songbook,PadInput,Progress,gen,
  sbTunes,sbById,sbChild,sbPick,sbSlots,sbEchoNotes,sbHeard,ancStage,groovePlan,sbList,sbBpm,sbTune,midiOfNote,fileOfMidi,
  solOf,octOf,_pure:{solOf,octOf,rowCols,padsLayout,matchTune,contour,norm,step,fromStep,spell,padsFor,tunesFor,Song,startLen,rampLen,phrasesFor,gen,bpmAt,noteMs,matchPhrased,Progress,stickersFor,rng,seqKey,pickFresh,simulateRounds,STABLE,CONTOURS,GEN_TRIES,FALLBACK_TRIES}});
Object.defineProperties(EB,{cur:{get:()=>cur},data:{get:()=>DATA},inst:{get:()=>INST}});   // live getters (Object.assign would copy today's value)
W.EchoBack=EB;if(typeof module!=='undefined')module.exports=EB;
})(typeof window!=='undefined'?window:globalThis);
