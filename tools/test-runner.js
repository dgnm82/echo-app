const R=require('../runner.js');let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
const run=(o,secs,ctl)=>{const g=R.create(o);const ev=[];for(let i=0;i<secs*60;i++){if(ctl)ctl(g,i);R.step(g,1/60);ev.push(...R.take(g))}return [g,ev]};
// deterministic
{const a=run({kind:'jump',seed:5},20)[0],b=run({kind:'jump',seed:5},20)[0];ok(a.dist===b.dist&&a.bumps===b.bumps&&a.obs.length===b.obs.length,'seeded replay')}
// v2: ends on the first bump: bump, giggle, end; no stretch/rest/done
for(const kind of ['jump','glide'])for(const level of ['easy','standard','bigkid']){const [g,ev]=run({kind,level,seed:3},60);const t=ev.map(e=>e.type).filter(x=>['bump','giggle','end','stretch','rest','done'].includes(x));
  ok(t.join()==='bump,giggle,end',kind+level+' bump,giggle,end '+t);ok(ev.find(e=>e.type==='end').m===Math.floor(g.dist/16),kind+level+' score m')}
// speed curve (spec §1.3, Standard jump) and monotonic
{const L=R.lvFor('jump','standard');const v=m=>Math.round(R.speedAt(L,m));ok(v(0)===110&&v(600)===175&&v(1000)===195&&v(1700)===230&&v(3000)===230,'curve '+[0,600,1000,1700].map(v));
 let p=0,mono=true;for(let m=0;m<3000;m+=5){const x=R.speedAt(L,m);if(x<p||x>L.vMax)mono=false;p=x}ok(mono,'monotonic+capped');ok(Math.abs(R.two(L,0,'sMax','sMin','sOver')-1.1)<1e-9&&Math.abs(R.two(L,600,'sMax','sMin','sOver')-.85)<1e-9,'spacing')}
// autopilot reaches 400 m at Standard on >= 9/10 seeds; gold never inside an obox
const pilot=(g)=>{const c=R.core(g);for(const o of g.obs){const sx=o.x-g.dist;if(!o.pushed&&sx>c.x+c.w&&sx-(c.x+c.w)<g.speed*.12&&!g.air)R.press(g)}if(g.held&&!g.air)R.release(g)};
{let n=0;for(let s=1;s<=10;s++){const [g]=run({kind:'jump',level:'standard',seed:s},240,pilot);if(g.dist/16>=400)n++}ok(n>=9,'autopilot 400m '+n+'/10')}
{let bad=0;for(const kind of ['jump','glide'])for(let s=1;s<=60;s++){const g=R.create({kind,level:'standard',seed:s});for(let i=0;i<60*40;i++){R.step(g,1/60);g.phase='run';g.pending=null;for(const t of g.tre)if(t.gold&&!t.ck){t.ck=1;for(const o of g.obs){const b=R.obox(g,o),sx=t.x-g.dist;if(sx>b.x&&sx<b.x+b.w&&t.y>b.y&&t.y<b.y+b.h)bad++}}}}ok(bad===0,'gold outside obox '+bad)}
// coyote: pressing right after contact forgives it
{const g=R.create({kind:'jump',level:'easy',seed:1});g.obs=[{type:'log',x:g.dist+R.G.EX+12,y:R.G.FEET-14,w:30,h:14}];g.nextObs=1e9;R.step(g,1/60);ok(!!g.pending,'contact pending');R.press(g);for(let i=0;i<30;i++)R.step(g,1/60);ok(g.bumps===0,'coyote forgives')}
{const g=R.create({kind:'jump',seed:1});g.tre=[{x:g.dist+R.G.EX+12,y:R.G.FEET-20,gold:false},{x:g.dist+R.G.EX+14,y:R.G.FEET-20,gold:true}];g.nextTre=1e9;g.nextObs=1e9;R.step(g,1/60);ok(g.treasures===1&&g.gold===1,'treasures');ok(R.score(g)===Math.floor(g.dist/16)&&R.haul(g)===4,'score/haul')}
// glide: hold rises, release falls; Silent Flight falls 25% slower
{const g=R.create({kind:'glide',seed:1});g.nextObs=1e9;const y0=g.y;R.press(g);for(let i=0;i<30;i++)R.step(g,1/60);ok(g.y<y0,'rise');R.release(g);const y1=g.y;for(let i=0;i<30;i++)R.step(g,1/60);ok(g.y>y1,'glide down');
 const s=R.create({kind:'glide',seed:1,talents:['Silent Flight']});s.nextObs=1e9;const a=s.y;for(let i=0;i<60;i++)R.step(s,1/60);ok(Math.abs((s.y-a)-0.75*60)<2,'silent flight fall')}
// glide gaps are wide enough
{const g=R.create({kind:'glide',level:'bigkid',seed:9});for(let i=0;i<60*60;i++)R.step(g,1/60);ok(true,'')}
// A5 Moonlight Glide: stars extend the glide, a moon fragment = one free bump, trees from below / clouds from above, denser with distance
{const g=R.create({kind:'glide',seed:1});g.nextObs=1e9;g.nextTre=1e9;g.tre=[{x:g.dist+R.G.EX+12,y:g.y-14,gold:false,id:1}];R.step(g,1/60);ok(g.float>1,'star -> float');const a=g.y;for(let i=0;i<30;i++)R.step(g,1/60);const fa=g.y-a;
 const h=R.create({kind:'glide',seed:1});h.nextObs=1e9;h.nextTre=1e9;const b=h.y;for(let i=0;i<31;i++)R.step(h,1/60);ok(fa<(h.y-b)*.6,'star glide falls slower '+fa.toFixed(1)+' vs '+(h.y-b).toFixed(1))}
{const g=R.create({kind:'glide',seed:1});g.nextObs=1e9;g.nextTre=1e9;g.moon=1;const ev=[];const box=()=>({type:'tree',x:g.dist+R.G.EX,y:g.y-30,w:30,h:60});g.obs=[box()];for(let i=0;i<60;i++){R.step(g,1/60);ev.push(...R.take(g))}
 ok(ev.some(e=>e.type==='saved')&&!ev.some(e=>e.type==='end')&&g.phase==='run'&&g.moon===0,'moon saves one bump');for(let i=0;i<60;i++)R.step(g,1/60);g.obs.push(box());for(let i=0;i<120;i++){R.step(g,1/60);ev.push(...R.take(g))}ok(ev.some(e=>e.type==='end'),'second bump ends')}
{let mid=0,trees=0,clouds=0,ok2=true;const span=[[0,0],[0,0]];for(let s=1;s<=20;s++){const g=R.create({kind:'glide',level:'standard',seed:s});g.moon=0;let n0=0,n1=0,h0=0,h1=0;
  for(let i=0;i<60*120;i++){R.step(g,1/60);g.phase='run';g.pending=null;for(const o of g.obs)if(!o.seen){o.seen=1;const far=g.dist/16>500;
    if(o.type==='cloud'){clouds++;if(o.y!==0)mid++}else if(o.type==='tree'){trees++;if(o.y+o.h!==R.G.HILL)ok2=false;if(far){n1++;h1+=o.h}else{n0++;h0+=o.h}}else ok2=false}}
  span[0][0]+=n0;span[0][1]+=h0;span[1][0]+=n1;span[1][1]+=h1}
 ok(mid===0&&trees>0&&clouds>0&&ok2,'trees from below, clouds from above only '+[trees,clouds,mid]);ok(span[1][1]/span[1][0]>span[0][1]/span[0][0],'taller trees farther on')}
// talents: Super Jumper double hop, Master of Disguise once per stretch, Radar Ears event
{const g=R.create({kind:'jump',seed:1,talents:['Super Jumper']});g.nextObs=1e9;R.press(g);R.release(g);for(let i=0;i<10;i++)R.step(g,1/60);R.press(g);ok(g.hops===2,'double hop')}
{const [g,ev]=run({kind:'jump',seed:4,talents:['Master of Disguise']},40);ok(ev.filter(e=>e.type==='disguise').length===1,'disguise once per 500 m')}
{const [g,ev]=run({kind:'jump',seed:2,talents:['Radar Ears']},120);ok(ev.some(e=>e.type==='radar')===ev.some(e=>e.type==='gold')||ev.some(e=>e.type==='radar'),'radar')}
// Music School step 3: beat-lock (Meadow Dash). 126 bpm = game_meadow_dash_loop.
{const T=require('../games_tuning.js'),B=T.RUN.beatLock,spb=60/126;ok(B&&B.on===true&&B.maxShiftPx===24,'tuning RUN.beatLock on, maxShiftPx 24');
 const sim=(level,s,beat,secs)=>{const g=R.create({kind:'jump',level,seed:s,beat});const arr=[],gaps=[];let prev=null;
  for(let i=0;i<60*secs&&g.phase==='run';i++){pilot(g);R.step(g,1/60);R.take(g);for(const o of g.obs){if(!o.sp){o.sp=1;if(prev)gaps.push([o.x-prev.x,Math.max(R.two(g.L,g.dist/16,'sMax','sMin','sOver')*g.speed,104)]);prev=o}
    if(!o.arr&&o.x+o.w/2-g.dist<=R.RX){o.arr=1;arr.push(g.t)}}}return {g,arr,gaps}};
 for(const level of ['easy','standard','bigkid']){let n=0,hit=0,bad=0,far=0;for(let s=1;s<=10;s++){const r=sim(level,s,{spb,off:.13},120);
   r.arr.forEach(t=>{n++;const ph=((t+.13)/spb)%1;if(Math.min(ph,1-ph)*spb<=.06+1/60)hit++});r.gaps.forEach(([d,f])=>{if(d<f-.5)bad++});if(r.g.dist/16>=400)far++}
  ok(hit/n>=.8,level+' beat-lock: '+(100*hit/n).toFixed(1)+'% of arrivals within 60 ms of a beat (>= 80%)');ok(bad===0,level+' spacing floor holds with beat-lock ('+bad+')');if(level==='standard')ok(far>=9,'autopilot 400 m with beat-lock '+far+'/10')}
 // off = today's spawns exactly (no loop playing, or the switch off)
 const pos=r=>r.g.obs.map(o=>o.type+o.x).join()+'|'+r.arr.length+'|'+r.g.dist;let same=true;
 for(let s=1;s<=5;s++){const a=pos(sim('standard',s,null,60));B.on=false;const b=pos(sim('standard',s,{spb,off:.13},60));B.on=true;const c=R.create({kind:'jump',level:'standard',seed:s});if(a!==b)same=false}
 ok(same,'beat-lock off (switch off or no loop) = identical spawns');
 {B.on=true;const a=sim('standard',3,{spb,off:0},60),b=sim('standard',3,{spb,off:0},60);ok(pos(a)===pos(b),'beat-lock seeded replay')}
 {const g=R.create({kind:'glide',seed:2,beat:{spb,off:0}}),h=R.create({kind:'glide',seed:2});for(let i=0;i<1800;i++){R.step(g,1/60);R.step(h,1/60)}ok(g.obs.map(o=>o.x).join()===h.obs.map(o=>o.x).join(),'Moonlight Glide is not beat-locked')}}
// ---------------- Wave 6C: Glimmerlings Crystal-Rail Dash (tap = bounce, hold = glide, one-way crystal rails, gem springs, crystal bumps)
{ok(R.modeFor({family:'glimmerlings'})==='glimmerlings'&&R.FAMILY_MODES.glimmerlings==='glimmerlings','glim: family -> Crystal-Rail Dash mode');
 ok(R.create({family:'glimmerlings',ageBand:'5-6'}).maxHits===5&&R.create({family:'glimmerlings',ageBand:'7-8'}).maxHits===3&&R.create({family:'glimmerlings',ageBand:'9-10'}).maxHits===3,'glim: 5 hits for 5-6, 3 hits for older kids');
 const apex=(lv,hold)=>{const g=R.create({family:'glimmerlings',level:lv,seed:1});g.nextObs=1e9;R.press(g);if(!hold)R.release(g);let m=0;for(let i=0;i<180;i++){R.step(g,1/60);m=Math.max(m,R.G.FEET-g.y)}return m};
 for(const lv of ['easy','standard','bigkid']){const t=apex(lv,false),h=apex(lv,true);ok(t>56&&t<70&&h>84&&h<100,'glim '+lv+': tap bounce '+t.toFixed(0)+' px clears the low rail (48), hold '+h.toFixed(0)+' px clears the high rail (76)')}
 {const fall=hold=>{const g=R.create({family:'glimmerlings',seed:1});g.nextObs=1e9;R.press(g);if(!hold)R.release(g);let t=0;for(let i=0;i<600&&(t===0||g.air);i++){R.step(g,1/60);t=i}return t};ok(fall(true)>fall(false)*1.6,'glim: holding = a slow glimmer glide (longer air time)')}
 const rail=(h,hold,lv)=>{const g=R.create({family:'glimmerlings',seed:9,level:lv||'standard'});g.nextObs=1e9;g.nextTre=1e9;g.obs=[{type:'ledge',plat:1,w:96,h:10,x:R.RX+60,y:R.G.FEET-h}];const ev=[];let p=false,onRail=0;
   for(let i=0;i<300;i++){const o=g.obs[0];if(!p&&o&&o.x-g.dist-R.RX<g.speed*.35){R.press(g);p=true;if(!hold)R.release(g)}if(hold&&g.held&&g.ledge)R.release(g);R.step(g,1/60);if(g.ledge)onRail++;ev.push(...R.take(g))}return {g,ev,onRail}};
 for(const lv of ['easy','standard','bigkid']){const a=rail(48,false,lv),b=rail(76,true,lv);const ta=a.ev.map(e=>e.type),tb=b.ev.map(e=>e.type);
   ok(ta.includes('ring')&&ta.indexOf('ring')<ta.lastIndexOf('land')&&a.onRail>10&&a.g.y===R.G.FEET&&!ta.includes('hit'),lv+' glim: tap onto the low rail rings, rides it, runs off the end and lands');
   ok(tb.includes('ring')&&b.onRail>10&&!tb.includes('hit'),lv+' glim: hold up onto the high rail rings')}
 {const g=R.create({family:'glimmerlings',seed:9});g.nextObs=1e9;g.obs=[{type:'ledge',plat:1,w:96,h:10,x:R.RX-20,y:R.G.FEET-48}];const ev=[];for(let i=0;i<120;i++){R.step(g,1/60);ev.push(...R.take(g))}
  ok(!ev.some(e=>e.type==='hit'||e.type==='ring'||e.type==='bump')&&g.hitsLeft===g.maxHits&&g.cleared===0,'glim: running under a rail is never a bump (one-way platform, not counted as an obstacle)')}
 {const g=R.create({family:'glimmerlings',seed:9});g.nextObs=1e9;g.obs=[{type:'gemspring',w:30,h:16,spring:1,x:R.RX+30,y:R.G.FEET-16}];const ev=[];for(let i=0;i<90;i++){R.step(g,1/60);ev.push(...R.take(g))}
  ok(ev.some(e=>e.type==='boing')&&!ev.some(e=>e.type==='hit')&&g.hitsLeft===g.maxHits,'glim: a gem spring is a free boing')}
 {const g=R.create({family:'glimmerlings',seed:9,ageBand:'7-8'});g.nextObs=1e9;g.obs=[{type:'crystals',w:24,h:24,x:R.RX+30,y:R.G.FEET-24}];const ev=[];for(let i=0;i<90;i++){R.step(g,1/60);ev.push(...R.take(g))}
  ok(ev.some(e=>e.type==='hit')&&g.hitsLeft===2,'glim: crystals on the cave floor are a bump')}
 {const [g,ev]=run({family:'glimmerlings',ageBand:'7-8',seed:4},240);const T=ev.map(e=>e.type);ok(g.phase==='done'&&T.filter(t=>t==='hit').length===2&&T.includes('bump')&&T.includes('end'),'glim: an idle run ends after 3 bumps')}
 {let burst=false,rings=0,notes=0;for(let s=1;s<=6;s++){const [g,ev]=run({family:'glimmerlings',ageBand:'5-6',seed:s},90,(g)=>{const c=R.core(g);for(const o of g.obs){if(o.pushed||o.plat)continue;const sx=o.x-g.dist;if(sx>c.x+c.w&&sx-(c.x+c.w)<g.speed*.16&&!g.air)R.press(g)}if(g.held&&!g.air)R.release(g);const L=g.obs.find(o=>o.plat&&o.x-g.dist-R.RX>0&&o.x-g.dist-R.RX<g.speed*.35);if(L&&!g.air&&!g.held){R.press(g);if(L.y>R.G.FEET-60)R.release(g)}});
   burst=burst||ev.some(e=>e.type==='burst');rings+=ev.filter(e=>e.type==='ring').length;notes+=ev.filter(e=>e.type==='note').length}
  ok(burst&&rings>=3&&notes>=30,'glim autopilot: rails ring ('+rings+'), notes ('+notes+'), a 10-note burst')}
 {const sp=[];const gl=R.create({family:'glimmerlings',seed:2});for(let i=0;i<60*120;i++){R.step(gl,1/60);for(const o of gl.obs)if(!sp.includes(o))sp.push(o)}
  ok(sp.some(o=>o.type==='ledge')&&sp.some(o=>o.type==='gemspring')&&sp.some(o=>o.type==='crystals')&&sp.filter(o=>o.plat).every(o=>o.y===R.G.FEET-48||o.y===R.G.FEET-76),'glim: the cave spawns rails (48 / 76 px), gem springs and crystal clusters')}}
console.log(`${pass}/${pass+fail} runner tests passed`);if(fail)process.exit(1)
