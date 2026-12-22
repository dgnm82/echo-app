// Wave 5.1B: quiet adaptive pacing for Echo It Back (design: Wave 5 Pillar 4). Never shown to the child: no scores, labels or UI.
// musicSkill lives in the Songbook store 'echo-songbook-v1' at progress[kid].musicSkill (design 5.1): the store sits beside the
// Echo save, so it carries across a farewell / new Echo with no carry-over change, and Songbook.migrate keeps unknown progress fields.
// (echoback.js Progress.reset keeps it when the grown-ups age row resets the length.)
// One child per device, like the Song Jar. Schema (v1, well under 1 KB):
//   {v:1, iv:{<signed diatonic steps, -7..7>: {n, ok}}, rhy:{n, early, late}, att:<attempts>, since:<attempts since last decay>, gen:<generated tunes>, last:<ms>}
// Interval keys are steps on the scale (1 = a step, 2 = a third, 3 = a fourth, 4 = a fifth, 7 = an octave), signed by direction.
// Counts are floats: every attempt decays all counts a little (DECAY), so recent play weighs more and improvement shows quickly.
(function(W){'use strict';
const KEY='echo-songbook-v1';
const DECAY=0.97, ROUND_EVERY=10, ROUND_DECAY=0.9;       // per-attempt decay + the spec's x0.9 every 10 rounds (attempts)
const MIN_N=2.5, WEAK_BELOW=0.6;                            // "tricky": at least 3 attempts and accuracy under 0.6
const RUSH=0.7, DRAG=1.4, RHY_MIN=4, RHY_SHARE=0.4;       // rhythm: gap ratio vs the child's own median tempo; needs RHY_MIN gaps
const WEAVE_EVERY=3;                                     // ~1 in 3 generated tunes
const num=x=>typeof x==='number'&&isFinite(x)&&x>=0?x:0;
const clampIv=d=>Math.max(-7,Math.min(7,d|0));
const r3=x=>Math.round(x*1000)/1000;
function fresh(){return {v:1,iv:{},rhy:{n:0,early:0,late:0},att:0,since:0,gen:0,last:0}}
function repair(m){const o=fresh();if(!m||typeof m!=='object')return o;
  if(m.iv&&typeof m.iv==='object')for(const k in m.iv){const d=+k,e=m.iv[k];if(!Number.isInteger(d)||d===0||d<-7||d>7||!e||typeof e!=='object')continue;
    const n=num(e.n),ok=Math.min(n,num(e.ok));if(n>0)o.iv[k]={n:r3(n),ok:r3(ok)}}
  if(m.rhy&&typeof m.rhy==='object'){o.rhy={n:num(m.rhy.n),early:num(m.rhy.early),late:num(m.rhy.late)}}
  o.att=num(m.att)|0;o.since=num(m.since)|0;o.gen=num(m.gen)|0;o.last=num(m.last);return o}
// ---- note helpers: a note is a step number, a Song note [degree 1-7, octave, ticks] or a tap {s, t}
const isSong=x=>Array.isArray(x);
const st=x=>isSong(x)?(x[0]-1)+7*(x[1]||0):(x&&typeof x==='object'?x.s:x);
const steps=a=>(a||[]).map(st).filter(x=>typeof x==='number'&&isFinite(x));
const ticksOf=a=>(a||[]).map(x=>isSong(x)?(x[2]||12):12);
function decayAll(m,f){for(const k in m.iv){m.iv[k].n=r3(m.iv[k].n*f);m.iv[k].ok=r3(m.iv[k].ok*f)}m.rhy.n=r3(m.rhy.n*f);m.rhy.early=r3(m.rhy.early*f);m.rhy.late=r3(m.rhy.late*f)}
// intervals of the asked phrase, aligned with the child's answer by position (like matchTune)
function intervalOutcomes(target,played){const A=steps(target),B=steps(played),out=[];
  for(let i=1;i<A.length;i++){const d=A[i]-A[i-1];if(!d)continue;   // repeated notes are not an interval
    const ok=i<B.length&&(B[i]-B[i-1])===d;out.push([clampIv(d),ok?1:0])}
  return out}
// rhythm: gaps between the child's taps vs the asked note lengths, scaled to the child's own median tempo (a slower whole tune is not "late")
function rhythmOutcomes(target,played,timings){const T=(timings&&timings.length?timings:(played||[]).map(x=>x&&typeof x==='object'?x.t:null));
  const A=steps(target);if(!T.length||T.length!==A.length||T.some(t=>typeof t!=='number'))return [];
  const tk=ticksOf(target),ratio=[];for(let i=0;i+1<A.length;i++){const g=T[i+1]-T[i];if(!(g>0))return [];ratio.push(g/(tk[i]||12))}
  if(ratio.length<2)return [];const s=ratio.slice().sort((a,b)=>a-b),med=s.length%2?s[(s.length-1)/2]:(s[s.length/2-1]+s[s.length/2])/2;if(!(med>0))return [];
  return ratio.map(r=>{const q=r/med;return q<RUSH?'early':q>DRAG?'late':'steady'})}
function record(m,target,played,timings,now){m=repair(m);
  decayAll(m,DECAY);m.att++;m.since++;if(m.since>=ROUND_EVERY){decayAll(m,ROUND_DECAY);m.since=0}
  for(const [d,ok] of intervalOutcomes(target,played)){const e=m.iv[d]||(m.iv[d]={n:0,ok:0});e.n=r3(e.n+1);e.ok=r3(e.ok+ok)}
  for(const o of rhythmOutcomes(target,played,timings)){m.rhy.n=r3(m.rhy.n+1);if(o==='early')m.rhy.early=r3(m.rhy.early+1);else if(o==='late')m.rhy.late=r3(m.rhy.late+1)}
  m.last=now||Date.now();return m}
const acc=e=>e&&e.n>0?e.ok/e.n:1;
// the one weakest interval that fits inside availableScale (two scale notes exactly that many steps apart); null until enough data
function weakest(m,scale){m=repair(m);const S=steps(scale),fits=d=>!S.length||S.some(a=>S.includes(a+d));
  let best=null;for(const k in m.iv){const d=+k,e=m.iv[k];if(e.n<MIN_N-1e-6||acc(e)>=WEAK_BELOW||!fits(d))continue;
    if(!best||acc(e)<acc(m.iv[best])-1e-9||(Math.abs(acc(e)-acc(m.iv[best]))<=1e-9&&e.n>m.iv[best].n))best=d}
  return best}
const shouldWeave=i=>(((i|0)%WEAVE_EVERY)+WEAVE_EVERY)%WEAVE_EVERY===WEAVE_EVERY-1;   // generated tune #2, 5, 8, ... (0-based): never two in a row
function rhythmHint(m){m=repair(m);const r=m.rhy;if(r.n<RHY_MIN)return 'steady';
  if(r.early/r.n>=RHY_SHARE&&r.early>r.late*1.5)return 'rushed';if(r.late/r.n>=RHY_SHARE&&r.late>r.early*1.5)return 'dragging';return 'steady'}
const hasInterval=(notes,d)=>{const A=steps(notes);for(let i=1;i<A.length;i++)if(A[i]-A[i-1]===d)return true;return false};
// ---- store access (browser). A live round hands in its in-memory book so its own saves never overwrite musicSkill.
let live=null;   // {book, save, kid}: a live round's in-memory book, so its own saves never overwrite musicSkill
let lastKid=null;
const readBook=()=>{try{const j=JSON.parse(localStorage.getItem(KEY)||'null');return j&&typeof j==='object'?j:null}catch(e){return null}};
// which child: the bound round's kid, else the last bound kid, else the only child in the store, else 'kid'
function kidOf(b,kid){if(kid)return kid;if(live)return live.kid;if(lastKid)return lastKid;const P=(b&&b.progress)||{};const ks=Object.keys(P);return ks.length===1?ks[0]:'kid'}
function slot(b,kid,create){b.progress=b.progress||{};const k=kidOf(b,kid);let p=b.progress[k];if(!p){if(!create)return null;p=b.progress[k]={}}return p}
const current=(kid)=>{const b=live?live.book:readBook();const p=slot(b||{},kid,false);return repair(p&&p.musicSkill)};
function withBook(fn,kid){if(live){const p=slot(live.book,kid,true);p.musicSkill=fn(repair(p.musicSkill));live.save();return p.musicSkill}
  if(typeof localStorage==='undefined')return fn(fresh());
  const b=readBook()||{v:3,slots:6,songs:[],star:null,progress:{}};const p=slot(b,kid,true);const m=fn(repair(p.musicSkill));p.musicSkill=m;
  try{localStorage.setItem(KEY,JSON.stringify(b))}catch(e){}return m}
const MS={
  KEY,fresh,repair,intervalOutcomes,rhythmOutcomes,hasInterval,
  bind(book,kid,save){live=book?{book,kid:kid||'kid',save:save||(()=>{})}:null;if(live)lastKid=live.kid},
  unbind(){live=null},
  get:current,
  recordAttempt(target,played,timings,kid){return withBook(m=>record(m,target,played,timings),kid)},
  weakestInterval(scale,kid){return weakest(current(kid),scale)},
  shouldWeave,
  rhythmHint(kid){return rhythmHint(current(kid))},
  // peek at the interval to weave into the next generated tune (null = none), WITHOUT advancing the 1-in-3 counter
  favorFor(scale,kid){const m=current(kid);const w=weakest(m,scale);return w!=null&&shouldWeave(m.gen)?w:null},
  // count one generated tune (only tunes that came from the generator), so hand-written / Ancient / Song Jar tunes never shift the cadence
  countGenerated(kid){return withBook(m=>{m.gen++;return m},kid).gen},
  _pure:{record,weakest,rhythmHint,shouldWeave,steps}};
W.MusicSkill=MS;if(typeof module!=='undefined')module.exports=MS;
})(typeof window!=='undefined'?window:globalThis);
