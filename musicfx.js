// MusicFX (Batch D, Oct 20): the music-first tweaks to existing pieces (audit_v1 Part A, approved by Daniel). Load after sound.js, before game.js.
// Self-wiring (no game.js hook): title glow + floating notes (main screen), home bond-glow beat pulse, cat meadow bell sway, postcard tune stamps
// and Memory Book sounds (event delegation). Hooked from game.js: Snack Catch tune, Cushion Tower beat sparkle, Den Dig / Yarn Tumble ladder,
// Cozy Pairs chimes, Meadow Dash ground pulse, petting hum, the real animal's home sound, the farewell play-off.
// Reduced motion = prefers-reduced-motion OR the Calm effects setting (S.lowfx): static glows, no floating notes, no sway, no pulse; sounds stay.
// Every entry point is a no-op if its data or art is missing, so a partial merge never throws.
(function(W){
const D=W.document,MFX={},RM=()=>{try{const S=W.__echo&&W.__echo.state;if(S&&S.lowfx)return true}catch(e){}return !!(W.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)};
let TUNES=null,TEMPO=null;
let READY=Promise.resolve();if(W.fetch&&D){READY=fetch('music/tunes.json').then(r=>r.json()).then(j=>{TUNES=j}).catch(()=>{});fetch('music/tempo.json').then(r=>r.json()).then(j=>{TEMPO=j}).catch(()=>{})}
const fam=f=>TUNES&&TUNES.families&&TUNES.families[f]||null;
const nfile=(f,n)=>'notes/'+f+'_'+String(n).replace('#','s');
// ---------------- pure helpers (unit-tested in node: tools/test-musicfx.js)
function beatAt(t,bpm,bpb,beats){const spb=60/bpm,b=Math.max(0,t)/spb,i=Math.floor(b);return {bpm,bpb,spb,beat:beats?i%beats:i,bar:Math.floor((beats?i%beats:i)/bpb),phase:b-i}}
function nearBeat(t,bpm,win){const spb=60/bpm,ph=(t/spb)%1,d=Math.min(ph,1-ph)*spb;return d<=Math.max(win||.09,.12*spb)}   // on the beat: within +-max(90 ms, 12 % of a beat)
function catchState(){return {i:0,songs:0}}
function catchStep(st,len){const i=st.i;st.i=(st.i+1)%len;const done=st.i===0;if(done)st.songs++;return {i,done,songs:st.songs}}   // a miss never calls this: the tune just waits
function ladderStep(st,len,n){const out=[];let top=false;for(let k=0;k<Math.max(1,n|0);k++){out.push(st.i);st.i++;if(st.i>=len){st.i=0;top=true;break}}return {steps:out,top}}
function hummRate(speed){return Math.max(.89,Math.min(1.12,.89+(.23*Math.min(1,speed/900))))}   // px/s -> playbackRate, about -2..+2 semitones, no target pitch
// ---------------- Music School step 3 (pure): songbook hooks for Catch / Dig floor / the growing song, the Stack ladder, the beat gates
// A songbook tune is a tunes.json "songbook" record (Song v2 echo = the real hook, child = Song v1 phrases). Nothing here makes up notes:
// with no shipped tunes every helper returns null/[] and the game keeps today's sound.
const TPB=12,HOOK_MS=8000;
// ONE phrase cut for every short excerpt (Catch hook + its hum, Dig floor) -> {n: the notes (rests inside kept), ticks, by}. Only ever between
// two notes: the last phrase end at or under maxMs (phrases: tools/songbook_src/phrase_ends.json, counted from the first note, so a pickup
// is inside) if it keeps at least half, else the last source bar line (bars:, the '|' in Cole's file, never a grid from tick 0) that falls
// between notes and keeps half, else the last note end. Whole ticks, so no float drift (an 8.00 s tune plays whole).
function cutAtPhrase(t,maxMs){const N=(t&&t.echo&&Array.isArray(t.echo.n))?t.echo.n:[];if(!N.length)return {n:[],ticks:0,by:'none'};
  const lim=(maxMs||HOOK_MS)*(t.echo.bpm||96)*TPB/60000+1e-6,E=[];let at=0;N.forEach(x=>{at+=x[2];E.push(at)});   // E[i] = the end of note i
  const fit=L=>L.filter(k=>k<=lim&&E.indexOf(k)>=0&&k>=lim/2).pop(),ph=fit(t.phrases||[]),bar=ph===undefined?fit(t.bars||[]):undefined;
  const k=at<=lim?at:ph!==undefined?ph:bar!==undefined?bar:Math.max(E[0],E.filter(k=>k<=lim).pop()||0),by=at<=lim?'end':ph!==undefined?'phrase':bar!==undefined?'bar':'note';
  let n=N.slice(0,E.indexOf(k)+1);while(n.length>1&&!n[n.length-1][0])n=n.slice(0,-1);return {n,ticks:n.reduce((a,x)=>a+x[2],0),by}}
function hookNotes(t,maxMs){return cutAtPhrase(t,maxMs).n.filter(x=>x[0])}   // the Catch hook: the 8 s phrase cut, rests dropped (one note per catch)
function openingNotes(t,maxMs){return hookNotes(t,maxMs||2600)}   // Dig floor: the first ~2.6 s of the hook
function catchOrder(tunes,heard,level){const L=(tunes||[]).slice(),H=(heard||[]).map(e=>e.id||e),lv=level||1;   // met tunes first (most recently met first), then the ones at the child's music level
  const met=H.map(id=>L.find(t=>t.id===id)).filter(Boolean),rest=L.filter(t=>H.indexOf(t.id)<0&&(t.min_ml||1)<=lv);return met.concat(rest)}
function growChoice(tunes,heard,pick){const L=tunes||[];if(!L.length)return null;if(pick){const p=L.find(t=>t.id===pick);if(p)return p}   // Cole's pick, else the most-met tune, else the first
  let best=null,bh=0;(heard||[]).forEach(e=>{const t=L.find(x=>x.id===e.id),h=(e.heard&&e.heard.h)||e.h||0;if(t&&h>bh){best=t;bh=h}});return best||L[0]}
function growPlan(t,stage,top){top=top||5;if(!t||!(stage>=2))return null;if(stage>=top)return {full:true,n:t.echo.n,bpm:t.echo.bpm};   // stage 2 = 1 phrase ... last stage = the whole approved phrase (Kai: A)
  const ph=(t.child||[]).slice(0,stage-1);if(!ph.length)return null;const n=[];ph.forEach((p,i)=>{if(i)n.push([0,0,6]);p.n.forEach(x=>n.push(x))});return {full:false,phrases:ph.length,n,bpm:(ph[0].bpm||t.echo.bpm)}}
function stackStep(k,len){return {i:((k%len)+len)%len,top:k>0&&k%len===0}}   // layer k plays ladder note k (wraps to the bottom after the top)
function noteCol(n){return n.startsWith('f#')?7:n.startsWith('bb')?8:'cdefgab'.indexOf(n[0])}   // the 9-column stack_note_sparkle.png order (echoback.js COLS9): c d e f g a b f# bb
function beatOn(b,tw,holdS){if(!b)return false;if(tw&&(b.beat%b.bpb)!==0)return false;return b.phase*b.spb<(holdS||.166)}   // day: every beat; twilight: beat 1 of each bar; 2 ticks
function swayFrame(b,tw,holdS){if(!beatOn(b,tw,holdS))return 0;const n=tw?Math.floor(b.beat/b.bpb):b.beat;return n%2?2:1}   // f1 then f2 on alternate beats (twilight: alternate bars)
function seqMs(n,bpm,minMs){const k=60000/(bpm||96)/TPB;return n.reduce((a,x)=>a+Math.max(minMs||0,x[2]*k),0)}
// Nov 3 (Daniel via Kai): the run's sky body pulses to the beat instead of the (off) dash. Same beat clock as drawRunPulse (MFX.beat()).
// env = 1 on the beat, easing out (quadratic) to 0 over SKY.ms; twilight loops: only beat 1 of each bar (beatOn's rule; the run loops are never twilight)
const SKY={scale:.05,glow:.3,ms:250,halo:1.6};
function skyEnv(b,P){P=P||SKY;if(!b)return 0;if(/twilight/.test(b.name||'')&&(b.beat%b.bpb)!==0)return 0;const t=b.phase*b.spb*1000;if(!(t>=0&&t<P.ms))return 0;const u=1-t/P.ms;return u*u}
MFX.SKY=SKY;
// Nov 4 (PLAN_MOTIF_HUMS_JINGLES.md): the family's 4-note motif (music/motif.json), built at runtime from the note samples. It plays ONLY in
// a hum, a jingle pre-roll (run_finale / memory_all_cleared / run_treasure_5) and just before the grow-up sting; never in a loop, a quote or a weave.
// Guards: context_guard (Wingsongs never in farewell / goodbye / release / playoff), warmup_guard (Purrlings never in a warm-up or right after its yay).
const MOTIF_WHERE=['hum','jingle','sting'];
function motifShape(m,shape,mult){const n=m.n.map(x=>[x[0],x[1],x[2]]);let o=n;
  if(shape==='fragment_tail')o=n.slice(0,3).concat([[1,0,n[n.length-1][2]]]);   // first 3 notes + do
  else if(shape==='rhythm_flip'){const t=n.map(x=>x[2]).reverse();o=n.map((x,i)=>[x[0],x[1],t[i]])}   // ticks reversed
  else if(shape==='full_do'){const z=n[n.length-1];o=(z[0]===1&&z[1]===0)?n:n.concat([[1,0,24]])}   // the full motif, ending on do (grow-up sting)
  return o.map(x=>[x[0],x[1],Math.max(1,Math.round(x[2]*(mult||1)))])}
function humShape(M,k){const R=(M&&M.hums&&M.hums.rotate)||['full'];return R[((k|0)%R.length+R.length)%R.length]}   // rotation k = 0,1,2,...: never the same shape twice in a row
function motifOk(M,f,where,ctx){if(!M||!M.families||!M.families[f]||MOTIF_WHERE.indexOf(where)<0)return false;const C=ctx||[];
  const g=M.context_guard&&M.context_guard[f];if(g&&(g.never_in||[]).some(c=>C.indexOf(c)>=0))return false;
  const w=M.warmup_guard;if(w&&(w.families||[]).indexOf(f)>=0&&(C.indexOf('warmup')>=0||C.indexOf('after_yay')>=0))return false;return true}
MFX._pure={beatAt,nearBeat,catchState,catchStep,ladderStep,hummRate,cutAtPhrase,hookNotes,openingNotes,catchOrder,growChoice,growPlan,stackStep,noteCol,beatOn,swayFrame,seqMs,skyEnv,motifShape,humShape,motifOk};
if(typeof module!=='undefined'){module.exports=MFX;return}
// ---------------- sound
function note(f,n,o){const M=W.Music;if(!M||!M.oneShot)return null;const TV=W.ToneVoices,tn=TV&&TV.native?TV.native():null,oo=Object.assign({vol:.5,duck:.75},o||{});if(tn){oo.out=tn;if(TV.notePlayed)TV.notePlayed()}return M.oneShot(nfile(f,n),oo)}
MFX.note=note;MFX.ok=f=>!!fam(f);   // tunes.json loaded and this family has data
MFX.beat=function(){const M=W.Music,c=M&&M.clock&&M.clock();if(!c||!TEMPO||!TEMPO[c.name])return null;const m=TEMPO[c.name];return Object.assign(beatAt(c.t,m.bpm,m.beatsPerBar,m.beats),{name:c.name,t:c.t})};
MFX.onBeatNow=function(){const M=W.Music,c=M&&M.clock&&M.clock();if(!c||!TEMPO||!TEMPO[c.name])return false;return nearBeat(c.t,TEMPO[c.name].bpm)};
function freeBeat(bpm,bpb){const t=performance.now()/1000;return Object.assign(beatAt(t,bpm,bpb,0),{free:true})}
// ---------------- A4 games
// Step 3: the Echo's songbook hooks. MFX.ctx (set by game.js) = {heard(fam) -> [{id,heard:{h,...}}], level() -> music level}.
MFX.ctx=MFX.ctx||{};const EBW=()=>W.EchoBack&&W.EchoBack.playNote&&W.EchoBack.midiOfNote?W.EchoBack:null;
function sbList(f){const E=EBW();try{return E&&E.ancientTunes?E.ancientTunes(f)||[]:[]}catch(e){return []}}
function ctxHeard(f){try{return (MFX.ctx.heard&&MFX.ctx.heard(f))||[]}catch(e){return []}}
function ctxLevel(){try{return (MFX.ctx.level&&MFX.ctx.level())||1}catch(e){return 1}}
function sbOrder(f){return catchOrder(sbList(f),ctxHeard(f),ctxLevel())}
function playSeq(f,n,bpm,o){const E=EBW();if(!E||!n||!n.length)return 0;o=o||{};const k=60000/(bpm||96)/TPB,mn=o.minMs||110;let t=o.delay||0;   // through EchoBack's sampler (3-voice cap, half-step samples)
  const ev=[];n.forEach(x=>{const d=Math.max(mn,x[2]*k);if(x[0]){const m=E.midiOfNote(f,x);ev.push({t:t/1000,fn:w=>{try{return E.playNote(f,0,{midi:m,vol:o.vol||.8,when:w})}catch(e){}}})}t+=d});
  const h=aseq(ev);if(o.timers&&h)o.timers.push({stop:()=>h.stop()});return t}   // Dec 13: audio clock; o.timers gets a {stop} handle (motifStop)
MFX.playSeq=playSeq;
let CT=catchState(),CS=null;   // CS: {order, k, tune, n, hum} when the family has shipped songbook tunes; null = today's family tune
MFX.catchStart=f=>{CT=catchState();CS=null;const L=f?sbOrder(f):[];if(L.length){const t=L[0];CS={f,order:L,k:0,tune:t,c:cutAtPhrase(t),hum:0};CS.n=CS.c.n.filter(x=>x[0])}return CS&&CS.tune.id};
MFX.catchHit=function(f){
  if(CS&&CS.f===f&&CS.n.length){if(performance.now()<CS.hum)return null;   // the Echo is humming the hook: the catch keeps today's sound
    const r=catchStep(CT,CS.n.length),x=CS.n[r.i],E=EBW();if(E)E.playNote(f,0,{midi:E.midiOfNote(f,x),vol:.65});r.tune=CS.tune.id;r.step=(x[0]-1)+7*(x[1]||0);
    if(r.done){const t=CS.tune,c=CS.c;setTimeout(()=>{const ms=E&&E.playEcho?E.playEcho(t.id,c.n):0;CS.hum=performance.now()+ms},380);CS.hum=performance.now()+400;r.hum=true;r.cut=c.ticks;   // a whole hook caught: the Echo hums that same cut, then the next tune
      CS.k=(CS.k+1)%CS.order.length;CS.tune=CS.order[CS.k];CS.c=cutAtPhrase(CS.tune);CS.n=CS.c.n.filter(x=>x[0]);CT=Object.assign(catchState(),{songs:r.songs})}
    return r}
  const F=fam(f);if(!F)return null;const c=F.catch,r=catchStep(CT,c.notes.length);note(f,c.notes[r.i],{vol:.5});r.step=MFX.stepOf(f,c.notes[r.i]);return r};   // {i,done,songs}
MFX.catchTune=()=>CS&&{id:CS.tune.id,i:CT.i,len:CS.n.length,humming:performance.now()<CS.hum};
let LD={i:0};MFX.digStart=()=>{LD={i:0}};
MFX.digClear=function(f,rows){const F=fam(f);if(!F)return null;const L=F.dig_ladder,r=ladderStep(LD,L.length,rows||1);
  const ev=[];r.steps.forEach((s,k)=>ev.push({t:k*.095,fn:w=>note(f,L[s],{vol:.5,when:w})}));if(r.top)ev.push({t:(r.steps.length*95+60)/1000,fn:w=>note(f,L[L.length-1],{vol:.4,rate:2,when:w})});aseq(ev);return r};   // top: an octave sparkle
let DF=0;MFX.digFloor=function(f,delay){const L=sbOrder(f);if(!L.length)return null;const t=L[DF++%L.length],n=openingNotes(t);if(!n.length)return null;   // a floor (3 rows): the opening of a family tune
  return {id:t.id,ms:playSeq(f,n,t.echo.bpm,{delay:delay||0,vol:.7})}};
// Stack (step 3): each layer = the next note up the family ladder; a trimmed layer slides one ladder step down; the end card plays the tower back
const SV=[];function capNote(f,n,o){const p=note(f,n,o);if(p&&p.then)p.then(src=>{if(!src)return;SV.push(src);while(SV.length>3){const v=SV.shift();try{v.stop()}catch(e){}}});return p}   // <= 3 voices
// Wave 5.2 (end-card replays + Save tune): a note name ('f#4', 'bb4') or a midi number -> the family's diatonic step (do 0, do' 7)
const PCN={c:0,d:2,e:4,f:5,g:7,a:9,b:11};
function nameMidi(n){const m=/^([a-g])(#|b)?(-?\d)$/.exec(String(n).toLowerCase());return m?(+m[3]+1)*12+PCN[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0):null}
MFX.stepOf=function(f,n){const E=W.EchoBack,midi=typeof n==='number'?n:nameMidi(n);if(midi==null||!E||!E.midiOf)return null;let best=null,bd=1e9;for(let s=-3;s<=10;s++){const d=Math.abs(E.midiOf(f,s)-midi);if(d<bd){bd=d;best=s}}return best};
// the first n ladder notes as steps (Stack layers / Dig rows climb this ladder)
MFX.ladderSteps=function(f,n){const F=fam(f),L=F&&F.dig_ladder;if(!L||!(n>0))return [];const out=[];for(let k=0;k<n;k++){const s=MFX.stepOf(f,L[k%L.length]);if(s!=null)out.push(s)}return out};
MFX.stackLadder=f=>{const F=fam(f);return F&&F.dig_ladder||null};
MFX.stackNote=function(f,k){const L=MFX.stackLadder(f);if(!L)return null;const r=stackStep(k,L.length),n=L[r.i];capNote(f,n,{vol:.45});return {i:r.i,note:n,col:noteCol(n),top:r.top}};
MFX.stackSlide=function(f,k){const L=MFX.stackLadder(f);if(!L)return null;const r=stackStep(k,L.length),lo=L[Math.max(0,r.i-1)];if(r.i===0)return null;aseq([{t:.09,fn:w=>capNote(f,lo,{vol:.3,when:w})}]);return {note:lo}};   // real notes only: the step below, softly
MFX.stackPlay=function(f,h,gap){const L=MFX.stackLadder(f);if(!L||!(h>0))return 0;const n=Math.min(h,24),g=gap||150;const ev=[];for(let k=0;k<n;k++)ev.push({t:k*g/1000,fn:w=>capNote(f,L[stackStep(k,L.length).i],{vol:.42,when:w})});aseq(ev);return n*g};
// Our song grew! (step 3): after the sting, the Echo plays its growing song: stage 2 = 1 phrase ... the last stage = the whole hook
MFX.growTune=f=>{const L=sbList(f);const B=W.EchoBack&&W.EchoBack.songbook&&W.EchoBack.songbook();return growChoice(L,ctxHeard(f),B&&B.grow&&B.grow[f])};
MFX.growSong=function(f,stage,o){const t=MFX.growTune(f),p=growPlan(t,stage,(o&&o.top)||5);if(!p||!p.n.length)return null;return {id:t.id,full:p.full,phrases:p.phrases||0,ms:playSeq(f,p.n,p.bpm,{delay:(o&&o.delay)||0,vol:.8,timers:MT})}};
// the family motif (pure rules above): MFX.motifCtx() = the contexts the guards read; every play is logged in MFX.motifLog (tests)
let MOT=null,PLAYOFF=0,HUMK=0,MT=[];if(W.fetch&&D)fetch('music/motif.json').then(r=>r.json()).then(j=>{MOT=j}).catch(()=>{});
MFX.setMotif=j=>{MOT=j||null;return MOT};MFX.motifLog=[];
MFX.motifCtx=function(){const c=[];try{if(MFX.ctx.farewell&&MFX.ctx.farewell())c.push('farewell','goodbye');if(MFX.ctx.release&&MFX.ctx.release())c.push('release')}catch(e){}
  if(PLAYOFF)c.push('playoff');const U=W.Warmup;if(U&&U.cur)c.push('warmup');const ms=(MOT&&MOT.warmup_guard&&MOT.warmup_guard.after_yay_ms)||0;if(U&&U.yayUntil&&performance.now()<U.yayUntil+ms)c.push('after_yay');return c};
function motifPlay(f,where,shape,mult,vol,delay){if(!motifOk(MOT,f,where,MFX.motifCtx()))return -1;const n=motifShape(MOT.families[f].motif,shape,mult),ms=playSeq(f,n,MOT.bpm||88,{vol,delay:delay||0,timers:MT});
  if(ms)MFX.motifLog.push({f,where,shape,ms,t:Math.round(performance.now())});return ms||-1}
const twilight=()=>{const M=W.Music,c=M&&M.clock&&M.clock();return !!(c&&/twilight/.test(c.name||''))};
MFX.hum=function(f){f=f||(MFX.ctx.fam&&MFX.ctx.fam());const sh=humShape(MOT,HUMK);const ms=motifPlay(f,'hum',sh,1,.6);if(ms>0)HUMK++;return ms>0?ms:0};
// a jingle / the grow-up sting with the motif just before it: play(name, o) = the game's SFX; returns the delay before the sfx starts (0 = no motif)
MFX.preroll=function(f,name,o,play){const J=(MOT&&MOT.jingles)||{},sting=/^bondup_sting_/.test(name||''),jin=(J.preroll||[]).indexOf(name)>=0;let ms=-1;
  if(sting)ms=motifPlay(f,'sting','full_do',1,.7);else if(jin)ms=motifPlay(f,'jingle','full',J.ticks_mult||.5,twilight()?.35:.7);   // twilight: -6 dB
  const d=ms>0?ms+(J.gap_ms||60):0;if(d)MT.push(setTimeout(()=>play(name,o),d));else play(name,o);return d};
// the motif belongs to its moment: a game opening (game.js gameShell) stops any motif notes, a pre-rolled sfx and the growing song still pending
MFX.motifStop=function(){MT.splice(0).forEach(x=>x&&x.stop?x.stop():clearTimeout(x))};
MFX.pairsFlip=function(f,item,second){const F=fam(f);const d=F&&F.pairs[item];if(!d)return null;return note(f,d[second?1:0],{vol:.4})};
// LIST2 #5: a card's own sound (both cards of a pair sound the same): a tune = its notes one after another, a pitch = one note
MFX.pairsData=f=>{const F=fam(f);return F&&F.pairs||null};
MFX.pairsSound=function(f,snd,o){if(!fam(f)||!snd||!snd.length)return null;o=o||{};const gap=o.gap||170;aseq(snd.map((n,k)=>({t:k*gap/1000,fn:w=>note(f,n,{vol:o.vol||.42,when:w})})));return snd.length*gap};
MFX.pairsMatch=function(f,item){const F=fam(f);const d=F&&F.pairs[item];if(!d)return null;note(f,d[0],{vol:.42});note(f,d[1],{vol:.42});return true};   // 2 voices: the chime rings together
// Cushion Tower beat sparkle: px/stack/beat_sparkle.png, 5 frames of 24x24, 2 ticks each; reduced motion: frame 2 held, no growth
const SPK=new Image();if(D)SPK.src='px/stack/beat_sparkle.png';
MFX.drawSparkle=function(cx,x,y,age,scale){if(!SPK.complete||!SPK.naturalWidth)return age<10;const k=scale||1,rm=RM(),f=rm?2:Math.floor(age/2);if(f>4||(rm&&age>9))return false;
  cx.drawImage(SPK,f*24,0,24,24,Math.round(x-12*k),Math.round(y-12*k),24*k,24*k);return true};
// Step 3 Cushion Tower note sparkle (Pixal, px/beat/): 9 columns (COLS order) x 3 frames of 16x16, ~1 tick each; reduced motion: the static frame for 400 ms
const NS=new Image(),NSS=new Image();if(D){NS.src='px/beat/stack_note_sparkle.png';NSS.src='px/beat/stack_note_sparkle_static.png'}
MFX.drawNoteSparkle=function(cx,col,x,y,ms){if(col<0)return false;const rm=RM(),im=rm?NSS:NS;if(!im.complete||!im.naturalWidth)return ms<400;
  if(rm){if(ms>=400)return false;cx.drawImage(im,col*16,0,16,16,Math.round(x-8),Math.round(y-8),16,16);return true}
  const f=Math.floor(ms/83);if(f>2)return false;cx.drawImage(im,col*16,f*16,16,16,Math.round(x-8),Math.round(y-8),16,16);return true};
// Meadow Dash: a gold dash in the foreground grass flashes on each beat (step 3: px/beat/run_beat_mark.png, 3 frames of 28x6, drawn AFTER the obstacles at 84,474). Off in reduced motion.
const BP=new Image();if(D)BP.src='px/beat/run_beat_mark.png';
MFX.runPulse=false;   // Meadow Dash beat mark: the one switch (false = off everywhere). Nov 3 (LIST #9): OFF. Its gold 28x6 dash flashes
// ~2x a second at (84,474), right at the Echo's front foot (sprite x 16-64, aura to 77, feet 470): that was the "blinking text cursor
// on the Echo". No DOM caret exists in any game (no input/contenteditable/focusable text, user-select:none everywhere: phone_nov3_test caret).
// Obstacles stay beat-locked (beatGrid); a beat cue that can't read as a caret belongs in the music plan (LIST #5).
MFX.drawRunPulse=function(cx,x,y,scale){if(!MFX.runPulse||RM()||!BP.complete||!BP.naturalWidth)return;const b=MFX.beat();if(!b)return;const f=b.phase<.15?0:b.phase<.3?1:b.phase<.45?2:-1;if(f<0)return;const k=scale||1;
  cx.drawImage(BP,f*28,0,28,6,Math.round(x-14*k),Math.round(y-3*k),28*k,6*k)};
// Nov 3 (Daniel via Kai): the sun (or moon) in the run sky pulses gently on the beat: a soft ~5% scale bump + a faint halo BEHIND it, easing back
// over 250 ms. The sprite itself is never tinted: the body is cut out of the sky art (its sky colour keyed out) and redrawn whole, a little bigger,
// over a separate radial glow. Off in reduced motion / Calm effects, like every beat visual. Only sky art listed in SKY_BODY has a body:
// meadow_sky (Meadow Dash: the sun); hill_sky (Moonlight Glide: stars only) and garden_sky (Twitchel's Meadow Dash) have none, so nothing pulses there.
MFX.skyPulse=true;   // the one switch
MFX.SKY_BODY={meadow_sky:{x:250,y:90,w:25,h:25,kind:'sun',rgb:'255,248,218'}};
const SKC={};function skyCut(im,r,key){if(SKC[key])return SKC[key];const c=D.createElement('canvas');c.width=r.w;c.height=r.h;const g=c.getContext('2d');g.drawImage(im,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
  const d=g.getImageData(0,0,r.w,r.h),p=d.data,k=[p[0],p[1],p[2]];for(let i=0;i<p.length;i+=4)if(p[i]===k[0]&&p[i+1]===k[1]&&p[i+2]===k[2])p[i+3]=0;g.putImageData(d,0,0);return SKC[key]=c}
MFX.skyLast=null;   // the last frame's pulse {t,beat,phase,spb,env,scale,glow,kind} (proof/test hook)
MFX.drawSkyPulse=function(cx,im){MFX.skyLast=null;if(!MFX.skyPulse||!im||!im.complete||!im.naturalWidth)return;const m=/([a-z_]+)\.png/.exec(im.src||''),r=m&&MFX.SKY_BODY[m[1]];if(!r)return;
  const b=MFX.beat(),e=RM()?0:skyEnv(b),s=1+SKY.scale*e,gl=SKY.glow*e;MFX.skyLast={t:b?b.t:null,beat:b?b.beat:null,phase:b?b.phase:null,spb:b?b.spb:null,name:b?b.name:null,env:e,scale:s,glow:gl,kind:r.kind};if(!(e>0))return;
  const X=r.x+r.w/2,Y=r.y+r.h/2,R=r.w/2*SKY.halo,G=cx.createRadialGradient(X,Y,r.w*.25,X,Y,R);G.addColorStop(0,`rgba(${r.rgb},${gl.toFixed(3)})`);G.addColorStop(1,`rgba(${r.rgb},0)`);
  cx.save();cx.fillStyle=G;cx.beginPath();cx.arc(X,Y,R,0,Math.PI*2);cx.fill();cx.restore();const w=r.w*s,h=r.h*s;cx.drawImage(skyCut(im,r,m[1]),X-w/2,Y-h/2,w,h)};
// Step 3 beat-lock: the playing loop's beat grid in game time (beat k at k*spb - off); null when no loop plays (= today's spawns)
MFX.beatGrid=function(gt){const b=MFX.beat();if(!b)return null;const off=((b.t-(gt||0))%b.spb+b.spb)%b.spb;return {spb:b.spb,off,bpm:b.bpm}};
// ---------------- A7 petting hum: one soft hum per ~1.1 s while stroking; pitch follows speed, no target
let hum={t:0,x:0,y:0,last:0,v:0};
MFX.petMove=function(ev,f){const now=performance.now();if(hum.t){const dt=Math.max(1,now-hum.t)/1000,d=Math.hypot(ev.clientX-hum.x,ev.clientY-hum.y);hum.v=hum.v*.7+.3*(d/dt)}
  hum.t=now;hum.x=ev.clientX;hum.y=ev.clientY;if(now-hum.last<1100)return;hum.last=now;const M=W.Music;if(M&&M.oneShot)M.oneShot('pet_hum_'+f,{vol:.35,rate:hummRate(hum.v),duck:.85})};
// ---------------- A5 the real animal's home sound (invite + first hello of the session)
let homeSaid=false;MFX.homeSound=function(animal,o){if(!TUNES){READY.then(()=>{if(TUNES)MFX.homeSound(animal,o)});return}if(!animal||!(TUNES.home_sounds||[]).includes(animal))return;   // home() can run before tunes.json lands
 if(o&&o.once){if(homeSaid)return;homeSaid=true}const M=W.Music;if(!M||!M.oneShot)return;
  const play=()=>M.oneShot('home_'+animal,{vol:.55,duck:.4,when:o&&o.when});if(play()===null&&o&&o.once&&D){const t0=Date.now();   // audio not unlocked yet (a fresh app open): the hello cue waits for the first tap, up to 20 s
    D.addEventListener('pointerdown',()=>setTimeout(()=>{if(Date.now()-t0<20000)play()},120),{capture:true,once:true,passive:true})}};
// ---------------- A9 farewell play-off: one tap = one note = one step; untouched, each note plays by itself after 1.6 s
MFX.playoff=function(o){PLAYOFF=1;return new Promise(res=>{const F=fam(o.fam);if(!F)return res(false);const P=F.playoff,el=o.tapEl||D.body;let i=0,t=null,done=false;
  const pop=()=>{if(!o.noteEl)return;const n=P.notes[i],c='cdefgab'.indexOf(n[0]),col=n==='c5'?7:n.startsWith('f#')?8:n.startsWith('bb')?9:c,e=D.createElement('i');e.className='mfx-pnote'+(RM()?' calm':'');
    e.style.backgroundPosition=`${-12*col}px 0`;const r=o.noteEl.getBoundingClientRect(),R=(o.tapEl||D.body).getBoundingClientRect(),z=(o.zoom||1);
    e.style.left=Math.round((r.left-R.left)/z+r.width/z/2-6)+'px';e.style.top=Math.round((r.top-R.top)/z-10)+'px';(o.tapEl||D.body).appendChild(e);setTimeout(()=>e.remove(),900)};
  const next=()=>{if(done)return;clearTimeout(t);note(o.fam,P.notes[i],{vol:.55});pop();try{o.onNote&&o.onNote(i)}catch(e){}i++;
    if(i>=P.notes.length){done=true;el.removeEventListener('pointerdown',next);setTimeout(()=>res(true),Math.round((P.beats[P.beats.length-1]||1)*500));return}
    t=setTimeout(next,(P.autoplay_after_s||1.6)*1000)};
  el.addEventListener('pointerdown',next);t=setTimeout(next,(P.autoplay_after_s||1.6)*1000)}).then(v=>{PLAYOFF=0;return v})};
// ---------------- A10 postcard tune stamps (+ A8 Memory Book sounds): event delegation, works on every screen that shows them
MFX.stampHTML=function(f,scene){const F=fam(f);if(!F||!F.postcards[scene])return '';return `<i class="pctune mfxsnd" role="button" aria-label="Play the postcard tune" data-tune="${f}:${scene}" style="background-image:url(px/pc_tune/${f}_${scene}.png)"></i>`};
MFX.sing=function(f){const F=fam(f),T=F&&F.catch;if(!T)return 0;let t=0;const spb=60/(T.bpm||100),ev=[];T.notes.forEach((n,k)=>{ev.push({t,fn:w=>note(f,n,{vol:.5,when:w})});t+=T.beats[k]*spb});aseq(ev);return t};
// Dec 13: tune notes on the audio clock (Music.seq), plain timers only without one
function aseq(ev){const M=W.Music;if(M&&M.seq)return M.seq(ev);ev.forEach(e=>setTimeout(()=>e.fn(null),e.t*1000));return null}   // E5 'Can you sing me your song?': the family tune
MFX.playTune=function(f,scene,el){const F=fam(f),T=F&&F.postcards[scene];if(!T)return;let t=0;const spb=60/(T.bpm||96);
  const ev=[];T.notes.forEach((n,k)=>{ev.push({t,fn:w=>note(f,n,{vol:.5,when:w})});t+=T.beats[k]*spb*.9});aseq(ev);if(el&&!RM()){el.classList.add('playing');setTimeout(()=>el.classList.remove('playing'),t*1000)}};
if(D)D.addEventListener('click',ev=>{const s=ev.target.closest&&ev.target.closest('[data-tune],[data-snd]');if(!s)return;
  if(s.dataset.tune){const [f,sc]=s.dataset.tune.split(':');MFX.playTune(f,sc,s);ev.stopPropagation();return}
  const v=s.dataset.snd;if(v&&W.Sound){if(v.startsWith('tune:')){const [_,f,sc]=v.split(':');MFX.playTune(f,sc,s)}else W.Sound.play(v,{vol:.6,gap:300})}},true);
// ---------------- self-wired visuals: one rAF loop
const TN=new Image(),G=[0,1,2,3].map(i=>{const m=new Image();if(D)m.src=`px/title/logo_glow5_${i}.png`;return m});if(D)TN.src='px/title/title_notes.png';
let title=null;   // {glow, cv, notes:[], last}
function titleTick(){const g=D.querySelector('.scene.ttl .oblogo-glow');if(!g){title=null;return}
  if(!title||title.glow!==g){title={glow:g,cv:null,notes:[],last:-1,seed:7};g.classList.add('g5');
    if(!RM()){const cv=D.createElement('canvas');cv.width=180;cv.height=120;cv.className='mfx-tnotes';cv.setAttribute('aria-hidden','true');g.parentNode.insertBefore(cv,g.nextSibling);title.cv=cv}}
  const rm=RM();g.classList.toggle('calm',rm);if(rm){g.dataset.f=0;if(title.cv){title.cv.remove();title.cv=null}return}
  const b=MFX.beat()||freeBeat(72,3);const alt=b.bar%2,on=b.phase<.34;g.dataset.f=(alt?2:0)+(on?1:0);   // 0 rest, 1 beat, 2 rest alt sparkles, 3 beat alt
  const cv=title.cv;if(!cv)return;const cx=cv.getContext('2d');cx.imageSmoothingEnabled=false;cx.clearRect(0,0,180,120);
  if(b.beat!==title.last){title.last=b.beat;if(title.notes.length<6){const s=title.seed=(title.seed*16807)%2147483647,side=s%3,x=side===0?8+s%20:side===1?150+s%22:30+s%120,y=side===2?14:30+s%30;
      title.notes.push({x,y,t0:performance.now(),g:[0,1,3][s%3],tint:(title.last%4),ph:s%6})}}
  const now=performance.now(),life=(b.spb||.83)*2.2*1000;title.notes=title.notes.filter(n=>now-n.t0<life);
  for(const n of title.notes){const u=(now-n.t0)/life,fade=u>.85?2:u>.7?1:0,x=Math.round(n.x+Math.sin(n.ph+u*6.28)*2),y=Math.round(n.y-u*26);
    if(TN.complete&&TN.naturalWidth)cx.drawImage(TN,(n.g*3+fade)*12,n.tint*12,12,12,x,y,12,12)}}
let pulse=null;function pulseTick(){const au=D.querySelector('#cr canvas.aura');if(!au||D.getElementById('gs')||D.querySelector('.bondup')){pulse=null;return}
  if(RM()){au.classList.remove('mfx-beat');return}const b=MFX.beat();if(!b){au.classList.remove('mfx-beat');return}au.classList.toggle('mfx-beat',b.phase<.3)}
// Step 3 beat at Home (Pixal/Kai, Nov 1): the Echo bobs 1 px on the beat (class beat on #cr, held 2 ticks, no easing) and the den flowers sway
// (px/beat/sway_<type>_<tod>.png, f1/f2 lean 1 px). Day loops: every beat. Twilight loops: beat 1 of each bar. Only at Home while a loop plays;
// off in reduced motion / Calm, any game, any modal or sheet, the bond-up scene and a nap. A tap on a flower wins (its strip plays, the sway waits).
const SWAY=/px\/scenes\/fx\/flower_(bellflower|sundaisy|starbloom|crocus|windowbox)_(day|twi)\.png/;
// the sway follows the art the hotspot SHOWS: flower_<type>_<tod>.png, or flower_bloom.png (the web's flower overlay = the sundaisy day strip, pixel-identical)
function swayOf(u){const m=SWAY.exec(u);if(m)return m[1]+'_'+m[2];return /px\/scenes\/fx\/flower_bloom\.png/.test(u)?'sundaisy_day':null}
function homeBeatOk(){if(!D.getElementById('feed')||D.getElementById('gs')||D.querySelector('.bondup,.full,.sheet,.lvmodal'))return false;
  try{const S=W.__echo&&W.__echo.state;if(S&&S.napUntil>Date.now())return false}catch(e){}return !RM()}
function swayEl(el,f){const o=el.dataset.swayOrig;if(!o)return;if(f){el.style.backgroundImage=`url(px/beat/sway_${el.dataset.swayArt}.png)`;el.style.backgroundPosition=`-${f*16}px 0px`;el.dataset.sway=f}
  else if(el.dataset.sway&&el.dataset.sway!=='0'){el.style.backgroundImage=`url(${o})`;el.style.backgroundPosition='0px 0px';el.dataset.sway='0'}}
function beatTick(){const cr=D.querySelector('#sc #cr'),spots=D.querySelectorAll('#sc .den-hotspot');const b=homeBeatOk()?MFX.beat():null;
  const tw=!!(b&&/twilight/.test(b.name||'')),on=beatOn(b,tw),f=b?swayFrame(b,tw):0,now=Date.now();
  if(cr){cr.classList.toggle('mfxb',!!b);cr.classList.toggle('beat',on)}
  spots.forEach(el=>{if(!el.dataset.swayOrig){const bg=el.style.backgroundImage||'',m=/url\(["']?([^"')]+)["']?\)/.exec(bg);const a=m&&swayOf(m[1]);if(!a)return;el.dataset.swayOrig=m[1];el.dataset.swayArt=a;el.dataset.sway='0'}
    if(el._swayHold>now){return}swayEl(el,f)})}
if(D)D.addEventListener('pointerdown',ev=>{const el=ev.target&&ev.target.closest&&ev.target.closest('.den-hotspot');if(!el||!el.dataset.swayOrig)return;el._swayHold=Date.now()+700;swayEl(el,0)},true);   // the tap strip (1,2,1,0 at 110 ms) plays on the real flower art
MFX._beatTick=beatTick;
let bell=null;function bellTick(){const sc=D.getElementById('sc');const st=sc&&(sc.getAttribute('style')||'');const m=st&&st.match(/twitchel_meadow_(day|twi)\.png/);
  if(!m||D.getElementById('gs')){if(bell&&bell.el)bell.el.remove();bell=null;return}
  if(!bell||!bell.el.isConnected||bell.band!==m[1]){if(bell&&bell.el)bell.el.remove();const e=D.createElement('i');e.className='mfx-bell';e.style.backgroundImage=`url(px/scenes/fx/twitchel_meadow_bell_${m[1]}.png)`;
    e.style.top=(sc.clientHeight-320+219)+'px';sc.appendChild(e);bell={el:e,band:m[1]}}
  if(RM()){bell.el.dataset.f=0;return}const b=MFX.beat();if(!b){bell.el.dataset.f=0;return}
  const inBar=(b.beat%b.bpb)+b.phase;bell.el.dataset.f=inBar<.17?1:inBar<.34?2:inBar<.5?1:0}   // a little swing + ting on each bar's downbeat
function loop(){try{titleTick()}catch(e){}try{pulseTick()}catch(e){}try{bellTick()}catch(e){}try{beatTick()}catch(e){}W.requestAnimationFrame(loop)}
if(D&&W.requestAnimationFrame)W.requestAnimationFrame(loop);
MFX.tunes=()=>TUNES;MFX.tempo=()=>TEMPO;MFX.reduced=RM;
W.MusicFX=MFX})(typeof window!=='undefined'?window:globalThis);
