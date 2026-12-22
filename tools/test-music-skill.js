#!/usr/bin/env node
// Wave 5.1B quiet adaptive pacing: music_skill.js unit tests (repair, interval + rhythm recording, decay / improvement, weakest interval
// inside the scale, 1-in-3 cadence, store placement in echo-songbook-v1 progress[kid]). Usage: node tools/test-music-skill.js [repoDir]
const fs=require('fs'),path=require('path');const R=process.argv[2]||path.join(__dirname,'..');
const MS=require(path.join(R,'music_skill.js')),EB=require(path.join(R,'echoback.js'));
const T=JSON.parse(fs.readFileSync(path.join(R,'music/tunes.json'),'utf8'));EB.setData(T.echo_it_back,JSON.parse(fs.readFileSync(path.join(R,'music/instruments.json'),'utf8')));
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.log('FAIL',m)}};
const song=steps=>steps.map(s=>{const [d,o]=EB.fromStep(s);return [d,o,12]});
const P2=[0,1,2,4,5];   // tier 2 pads
// repair
ok(JSON.stringify(MS.repair(null))===JSON.stringify(MS.fresh()),'repair(null) = fresh');
{const r=MS.repair({v:1,iv:{'2':{n:5,ok:9},'0':{n:3,ok:1},'9':{n:2,ok:0},'x':{n:1},'-3':{n:'a',ok:1},'4':{n:4,ok:1}},rhy:{n:-1},att:'q'});
  ok(r.iv['2'].ok===5,'repair clamps ok <= n');ok(!('0' in r.iv)&&!('9' in r.iv)&&!('x' in r.iv)&&!('-3' in r.iv),'repair drops bad interval keys');
  ok(r.iv['4'].n===4&&r.rhy.n===0&&r.att===0,'repair keeps good entries, fixes bad numbers')}
// interval outcomes aligned by position
{const o=MS.intervalOutcomes(song([0,2,4,2]),[0,4,0,4]);ok(JSON.stringify(o)===JSON.stringify([[2,0],[2,0],[-2,0]]),'missed thirds counted as misses: '+JSON.stringify(o))}
{const o=MS.intervalOutcomes([0,2,2,4],[{s:0},{s:2},{s:2},{s:4}]);ok(o.length===2&&o.every(x=>x[1]===1),'repeated notes are not intervals; tap objects accepted')}
ok(MS.intervalOutcomes([0,2,4],[0]).every(x=>x[1]===0),'a short answer counts the missing intervals as misses');
ok(MS.intervalOutcomes([0,9],[0,1])[0][0]===7,'intervals clamp to an octave (7 steps)');
// weakest: needs >= 3 attempts and accuracy < 0.6
{let m=MS.fresh();ok(MS._pure.weakest(m,P2)===null,'no data -> null');
  for(let i=0;i<2;i++)m=MS._pure.record(m,song([0,2]),[0,0]);ok(MS._pure.weakest(m,P2)===null,'2 attempts -> not enough data yet');
  m=MS._pure.record(m,song([0,2]),[0,0]);ok(MS._pure.weakest(m,P2)===2,'3 missed up-a-third attempts -> weakest = 2 (got '+MS._pure.weakest(m,P2)+')');
  ok(MS._pure.weakest(m,[0,1])===null,'a weakest interval that does not fit the current scale is not returned');
  for(let i=0;i<6;i++)m=MS._pure.record(m,song([0,2,4,2]),[0,2,4,2]);
  ok(MS._pure.weakest(m,P2)===null,'improving on the third decays the weakness away: '+JSON.stringify(m.iv))}
{ // the single weakest among several
  let m=MS.fresh();for(let i=0;i<5;i++){m=MS._pure.record(m,song([0,1,2]),[0,1,2]);m=MS._pure.record(m,song([1,4,1]),[1,1,1]);m=MS._pure.record(m,song([0,2,0]),[0,2,0])}
  ok(MS._pure.weakest(m,P2)===3,'only the fourth (missed) is weak: '+MS._pure.weakest(m,P2));
  ok(MS._pure.weakest(m,[0,2,4])===null,'the fourth (3 steps) does not fit do-mi-sol pads -> null')}
// cadence
{const w=[...Array(12).keys()].map(i=>MS.shouldWeave(i));ok(w.filter(Boolean).length===4,'shouldWeave: 4 of 12 (~1 in 3)');
  ok(w.every((x,i)=>!(x&&w[i+1])),'shouldWeave: never two in a row')}
// rhythm
{let m=MS.fresh();const tg=song([0,2,4,2,0,2]);
  for(let i=0;i<3;i++)m=MS._pure.record(m,tg,[0,2,4,2,0],[0,500,1000,1500,2000]);ok(MS._pure.rhythmHint(m)==='steady','steady taps -> steady');
  m=MS.fresh();for(let i=0;i<3;i++)m=MS._pure.record(m,tg,[0,2,4,2,0],[0,1000,2000,3000,4000]);ok(MS._pure.rhythmHint(m)==='steady','a slower whole tune is not dragging');
  m=MS.fresh();for(let i=0;i<3;i++)m=MS._pure.record(m,tg,[0,2,4,2,0,2],[0,500,1000,1150,1650,1800]);ok(MS._pure.rhythmHint(m)==='rushed','bunched taps -> rushed (got '+MS._pure.rhythmHint(m)+')');
  m=MS.fresh();for(let i=0;i<3;i++)m=MS._pure.record(m,tg,[0,2,4,2,0,2],[0,500,1000,1900,2800,3300]);ok(MS._pure.rhythmHint(m)==='dragging','late taps -> dragging (got '+MS._pure.rhythmHint(m)+')');
  m=MS.fresh();m=MS._pure.record(m,tg,[0,2,4,2,0],[0,500,600]);ok(m.rhy.n===0,'timing count mismatch ignored')}
{ // asked long-short rhythm followed exactly
  const tg=[[1,0,18],[3,0,6],[5,0,12],[3,0,12]];let m=MS.fresh();for(let i=0;i<3;i++)m=MS._pure.record(m,tg,[0,2,4,2],[0,750,1000,1500]);
  ok(MS._pure.rhythmHint(m)==='steady','asked long-short followed -> steady (got '+MS._pure.rhythmHint(m)+')')}
// store: progress[kid].musicSkill in echo-songbook-v1, other children untouched
{const st={};global.localStorage={getItem:k=>k in st?st[k]:null,setItem:(k,v)=>{st[k]=String(v)},removeItem:k=>{delete st[k]}};
  st['echo-songbook-v1']=JSON.stringify({v:3,slots:6,songs:[],star:null,progress:{k1:{band:'7-8',len:5,roundsDone:3,seed:2},k2:{band:'5-6',len:3}}});
  MS.unbind();MS.recordAttempt(song([0,2,4]),[0,0,0],null,'k1');
  let b=JSON.parse(st['echo-songbook-v1']);ok(b.progress.k1.musicSkill&&b.progress.k1.musicSkill.att===1&&b.progress.k1.len===5,'recordAttempt stores musicSkill under progress[k1], keeps len');
  ok(!b.progress.k2.musicSkill,'other child untouched');
  const book=EB.Songbook.migrate(JSON.parse(st['echo-songbook-v1']));ok(book.progress.k1.musicSkill.att===1,'Songbook.migrate keeps musicSkill');
  // live round binding: writes go into the round's in-memory book and call its save
  let saved=0;const live=JSON.parse(st['echo-songbook-v1']);MS.bind(live,'k1',()=>{saved++;st['echo-songbook-v1']=JSON.stringify(live)});
  MS.recordAttempt(song([0,2,4]),[0,0,0]);ok(saved===1&&live.progress.k1.musicSkill.att===2&&JSON.parse(st['echo-songbook-v1']).progress.k1.musicSkill.att===2,'bound round: musicSkill saved with the round book');
  ok(MS.favorFor(P2)===null,'gen 0 -> no weave');MS.countGenerated();MS.countGenerated();ok(MS.favorFor(P2)===2,'gen 2 (3rd generated tune) -> weave the weakest third');
  ok(MS.weakestInterval(P2)===2,'weakestInterval reads the bound book');MS.unbind();
  // a progress record holding only musicSkill is filled in by Progress.get, keeping it
  const b2={v:3,slots:6,songs:[],star:null,progress:{k9:{musicSkill:MS.fresh()}}};const p=EB.Progress.get(b2,'k9','7-8');ok(p.len>=3&&p.musicSkill,'Progress.get fills a musicSkill-only record and keeps musicSkill');
  b2.progress.k1={band:'7-8',len:6,musicSkill:MS.fresh(),ml:p.ml};EB.Progress.reset(b2,'k1','5-6');ok(b2.progress.k1.musicSkill,'Progress.reset (age row) keeps musicSkill');
  delete global.localStorage}
// ~1 in 3 weaving, end to end through the real generator (mirrors echoback.js pickFavored + pick): the weakest interval is woven on
// every 3rd generated tune, and every tune stays strictly inside the unlocked pads
{const seqKey=n=>n.map(EB.step).join(',');
 const fav=(o,favor)=>{const last=o.lastSeq==null?null:String(o.lastSeq);
   for(let k=0;k<EB._pure.GEN_TRIES;k++){const t=o.gen(((o.seed>>>0)+Math.imul(k,0x9E3779B1))>>>0);if(seqKey(t.n)!==last&&MS.hasInterval(t.n,favor))return {tune:t,src:'gen',k}}return null};
 for(const [fam,tier,len] of [['slyte',2,6],['whimber',3,6],['twitchel',4,8]]){
  const pads=EB.padsFor(fam,tier);let m=MS.fresh();
  for(let i=0;i<4;i++){m=MS._pure.record(m,[0,1,2],[0,1,2]);m=MS._pure.record(m,[0,3,0],[0,0,0])}
  const w=MS._pure.weakest(m,pads);ok(w===3||w===-3,'generated-weave setup: weakest is the fourth ('+fam+' '+w+')');
  let gen=0,woven=0,withIv=0,base=0,baseWith=0,outside=0,seed=0,last=null,slotMiss=0;const flags=[];
  for(let i=0;i<60;i++){seed++;const sd=(seed*7919+3*104729+tier)>>>0;const o={hand:[],len,seen:[],lastSeq:last,seed:sd,gen:s=>EB.gen(fam,tier,len,s)};
   let res=null;const favor=w!=null&&MS.shouldWeave(gen)?w:null;if(favor!=null)res=fav(o,favor);
   if(!res)res=EB._pure.pickFresh(o);gen++;
   const n=res.tune.n.map(EB.step);last=seqKey(res.tune.n);const has=MS.hasInterval(n,w);flags.push(has?1:0);
   if(favor!=null){woven++;if(!has)slotMiss++}if(has)withIv++;if(!n.every(s=>pads.includes(s)))outside++}
  for(let i=0;i<60;i++){const t=EB.gen(fam,tier,len,(i*7919+7)>>>0);base++;if(MS.hasInterval(t.n.map(EB.step),w))baseWith++}
  console.log('  '+fam+' tier '+tier+': weave slots '+woven+'/60 (missed '+slotMiss+'), tunes with weak interval '+withIv+'/60 (unwoven baseline '+baseWith+'/'+base+'); '+flags.join(''));
  ok(woven===20,'every 3rd generated tune is a weave slot: '+woven+'/60');
  ok(slotMiss===0,'every weave-slot tune carries the weak interval');
  ok(withIv/60>=0.33,'~1 in 3 generated tunes carry the weak interval ('+withIv+'/60)');
  ok(withIv<48,'the weak interval is not in (almost) every tune ('+withIv+'/60)');
  ok(outside===0,'every generated tune stays inside the unlocked pads ('+fam+' tier '+tier+')')}
 // favorFor reads the counter: only on weave slots, and only inside the scale
 {const st={};global.localStorage={getItem:k=>k in st?st[k]:null,setItem:(k,v)=>{st[k]=String(v)},removeItem:k=>{delete st[k]}};
  let m=MS.fresh();for(let i=0;i<4;i++)m=MS._pure.record(m,[0,3,0],[0,0,0]);m.gen=2;
  st['echo-songbook-v1']=JSON.stringify({v:3,slots:6,songs:[],star:null,progress:{kid:{band:'7-8',len:6,musicSkill:m}}});MS.unbind();
  const f=MS.favorFor([0,1,2,4,5],'kid');ok(f===3||f===-3,'favorFor on weave slot returns the weak fourth ('+f+')');
  ok(MS.favorFor([0,1],'kid')===null,'favorFor never returns an interval outside the unlocked pads');
  MS.countGenerated('kid');ok(MS.favorFor([0,1,2,4,5],'kid')===null,'favorFor off the weave slot (gen 3) -> null');
  delete global.localStorage}}
// size
{let m=MS.fresh();for(let d=-7;d<=7;d++)if(d)m.iv[d]={n:100,ok:50};ok(JSON.stringify(m).length<1024,'musicSkill stays under 1 KB ('+JSON.stringify(m).length+' B)')}
console.log('music-skill: '+n+' checks, '+bad+' failed');process.exit(bad?1:0);
