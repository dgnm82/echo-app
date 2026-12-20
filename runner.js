// RunnerEngine (spec v0.6 §3 + Wave 2 family modes): one-button endless runners, no fail state. Pure + seeded (replayable in tests).
// Family modes: 'purrling' (twitchel, momentum jump runner + musical phrase trails, never ends in losing),
// with clean slots for 'wingsong' (Tiny Wings) and 'howling' (Dragon Hills) next. World px: 360x640, 1 m = 16 px.
(function(W){
const LV={
  jump:{easy:{v0:90,ramp:4,cap:120,space:1.6,launch:190,grav:475,coyote:.2,buffer:.2,hitE:[.5,.55],hitO:.5,magnet:24,cue:true,stretch:30},
        standard:{v0:110,ramp:6,cap:160,space:1.1,launch:234,grav:720,coyote:.12,buffer:.15,hitE:[.55,.6],hitO:.6,magnet:12,stretch:40},
        bigkid:{v0:130,ramp:8,cap:200,space:.8,launch:253,grav:844,coyote:.08,buffer:.1,hitE:[.6,.65],hitO:.7,magnet:0,stretch:50,stack:true,hold:true}},
  glide:{easy:{v0:80,ramp:4,cap:110,space:1.6,rise:100,fall:45,gap:2.6,coyote:.2,hitE:[.5,.55],hitO:.5,magnet:24,stretch:30},
        standard:{v0:100,ramp:6,cap:145,space:1.1,rise:130,fall:60,gap:2.2,coyote:.12,hitE:[.55,.6],hitO:.6,magnet:12,stretch:40,gates:true},
        bigkid:{v0:120,ramp:8,cap:180,space:.8,rise:160,fall:80,gap:1.8,coyote:.08,hitE:[.6,.65],hitO:.7,magnet:0,stretch:50,gates:true}}};
const TUN=(typeof GAMES_TUNING!=='undefined'?GAMES_TUNING:(typeof require!=='undefined'?require('./games_tuning.js'):null));
const SJ_REF=(typeof SongJar!=='undefined'?SongJar:(typeof require!=='undefined'?(()=>{try{return require('./songjar.js')}catch(e){return null}})():null));
const DEFAULT_PHRASES=[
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
function phrasePool(){return (W.SongJar&&W.SongJar.PHRASES)||(SJ_REF&&SJ_REF.PHRASES)||DEFAULT_PHRASES}
function lvFor(kind,level,o){const t=Object.assign({},((o&&o.T)||TUN).RUN[kind][level]);if(typeof t.hitE==='number')t.hitE=[t.hitE,t.hitE+.05];return Object.assign({},LV[kind][level],t)}
function speedAt(L,m){return m<=L.dKid?L.v0+(L.vKid-L.v0)*m/L.dKid:Math.min(L.vMax,L.vKid+L.creep*(m-L.dKid)/100)}
function two(L,m,a,b,c){const vAt=L.dKid+100*(L.vMax-L.vKid)/L.creep;if(m<=L.dKid)return L[a]+(L[b]-L[a])*m/L.dKid;const f=Math.min(1,(m-L.dKid)/(vAt-L.dKid));return L[b]+(L[c]-L[b])*f}
const G={W:360,FEET:470,EX:40,TOP:42,HILL:528,OWL:40,CORE:[26,22]};
function rng(s){let a=s>>>0||1;return()=>{a^=a<<13;a>>>=0;a^=a>>17;a^=a<<5;a>>>=0;return a/4294967296}}
// Family runner mode dispatch (Purrlings live now; Wingsongs Tiny Wings and Howlings Dragon Hills slot in here next)
const FAMILY_MODES={twitchel:'purrling'};
function modeFor(o){if(!o)return 'classic';if(o.mode)return o.mode;if(o.purr)return 'purrling';if(o.family&&FAMILY_MODES[o.family])return FAMILY_MODES[o.family];return 'classic'}
// Height -> diatonic scale step (0..6): higher in the air = higher pitch, ground/dip = step 0
function pitchForY(y){const h=Math.max(0,G.FEET-y);return Math.max(0,Math.min(6,Math.round(h/20)))}
// Music School step 1: o.L = blended params (Difficulty.blend(RunnerEngine.table(kind), dial)); without it, lvFor(kind, level) as before
function table(kind,o){const t={};for(const lv of ['easy','standard','bigkid'])t[lv]=lvFor(kind,lv,o);return t}
function create(o){o=o||{};const kind=o.kind||'jump',level=o.level||'standard',L=o.L||lvFor(kind,level,o),P=((o&&o.T)||TUN).PICKUPS;
  const family=o.family||null,mode=modeFor(o),purr=mode==='purrling';
  const g={T:(o&&o.T)||null,beat:o.beat||null,kind,level,family,mode,purr,L,r:rng(o.seed||1),talents:o.talents||[],evening:!!o.evening,t:0,dist:0,base:L.v0,mult:1,speed:L.v0,
    momentum:0,burstCount:0,bursts:0,notesCollected:0,phraseIdx:0,lastPhrase:null,apexSent:false,
    y:kind==='jump'?G.FEET:280,vy:0,air:false,airT:0,lastGround:0,buffer:-9,hops:0,held:false,heldT:0,
    obs:[],tre:[],nextObs:G.W+120,nextTre:G.W+60,treasures:0,gold:0,bumps:0,cleared:0,stretchBumps:[0],stretch:0,stretchT:0,
    tumble:0,haul:0,float:0,moon:0,saved:0,streak:0,P,DM:((o&&o.T)||TUN).TALENTS.disguiseEveryM,disguiseAt:-1e9,grace:0,pending:null,disguised:false,disguiseUsed:-1,phase:'run',restT:0,ev:[],chimeT:0,best:o.best||0,nTre:0};
  return g}
const has=(g,t)=>g.talents.includes(t);
function core(g){const [w,h]=G.CORE,[sx,sy]=g.L.hitE,cx=G.EX+12,bot=g.kind==='jump'?g.y-3:g.y-10;return {x:cx-w*sx/2,y:bot-h*sy,w:w*sx,h:h*sy}}   // anchored low: feet-level contact counts
function obox(g,o){const k=g.L.hitO,sx=o.x-g.dist;if(o.type==='puddle')return {x:sx+o.w*.25,y:o.y+o.h-3,w:o.w*.5,h:3};
  const top=o.type==='branch'||o.top;return {x:sx+o.w*(1-k)/2,y:o.y+(top?0:o.h*(1-k)/3),w:o.w*k,h:top?o.h-o.h*(1-k)/3:o.h*(1-(1-k)/3)}}
const hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
function spawnObs(g,at){const r=g.r,L=g.L;
  if(g.kind==='jump'){const pick=r();let o;
    if(L.stack&&pick<.2)o={type:'logs',w:30,h:28};else if(pick<.45)o={type:'log',w:30,h:14};else if(pick<.75)o={type:'rock',w:20,h:12};else o={type:'puddle',w:26,h:6};
    o.x=at;o.y=G.FEET-o.h;g.obs.push(o);return}
  // glide (batch A5): trees rise from below at varying heights, cloud banks hang from above; gates (both, with a clear gap) and
  // taller trees / deeper clouds the farther you go (dens 0 -> 1 over 800 m). Clouds never sit mid-air.
  const m=g.dist/16,dens=Math.min(1,m/800),gap=Math.round(two(L,m,'gapMax','gapMin','gapOver')*G.OWL),span=G.HILL-G.TOP;
  const pGate=(L.gates?.3:.12)+.4*dens;
  const tree=(y)=>g.obs.push({type:'tree',x:at,y,w:30,h:G.HILL-y}),cloud=(h)=>g.obs.push({type:'cloud',top:1,x:at-7,y:0,w:44,h});
  if(r()<pGate){const c=60+Math.floor(r()*Math.max(1,span-gap-140));cloud(c);tree(c+gap);return}
  if(r()<.55){const h=Math.min(span-gap,Math.round(80+r()*(110+150*dens)));tree(G.HILL-h)}
  else{const h=Math.min(span-gap,Math.round(50+r()*(70+130*dens)));cloud(h)}}
// Purrling Meadow Dash: spawn a real 3-4 note musical phrase arc in the air (pitch contour = visual height)
function spawnPurrPhrase(g,at){
  const pool=phrasePool();
  const pick=pool[(g.phraseIdx++)%pool.length];
  const steps=pick.steps;
  const dx=Math.round(28+10*g.momentum);   // wider spacing as Purrling builds pace
  const lastIdx=steps.length-1;
  for(let i=0;i<steps.length;i++){
    const s=steps[i],nx=at+i*dx;
    let ny=Math.round(G.FEET-22-s*13);
    // Keep note safely above any obstacle directly underneath
    for(const o of g.obs){if(nx>=o.x-12&&nx<=o.x+o.w+12)ny=Math.min(ny,o.y-22)}
    const isGold=(i===lastIdx&&(g.burstCount+steps.length>=10));
    g.tre.push({x:nx,y:ny,gold:isGold,id:++g.nTre,step:s,phraseId:pick.id,phraseTitle:pick.title,phraseSteps:steps,phraseBpm:pick.bpm,noteIdx:i,phraseLen:steps.length});
  }
  return (steps.length-1)*dx;
}
function spawnTre(g,at){
  if(g.purr)return spawnPurrPhrase(g,at);
  const gold=g.streak>=g.P.streakGlow||g.r()<1/g.P.goldEvery;let y;if(gold)g.streak=0;
  if(gold){const nx=g.obs.filter(o=>o.x>at-10).sort((a,b)=>a.x-b.x);const o=nx[0];
    if(g.kind==='jump'){const apex=g.L.launch*g.L.launch/(2*g.L.grav);at=o?o.x+o.w/2:at;y=Math.round(G.FEET-apex-4);if(o&&o.type==='logs')y-=12}
    else{const top=nx.find(q=>q.top||q.type==='branch'),bot=top&&nx.find(q=>(q.type==='tree'||q.type==='bush')&&Math.abs(q.x+q.w/2-(top.x+top.w/2))<12);if(top&&bot){at=top.x+top.w/2;y=Math.round((top.h+bot.y)/2)}else y=G.TOP+30+Math.floor(g.r()*(G.HILL-G.TOP-80));
      if(!bot&&g.obs.some(o=>Math.abs(o.x+o.w/2-at)<40))at+=60}
    g.tre.push({x:at,y,gold,id:++g.nTre});return 0}
  if(g.kind==='jump')y=G.FEET-(g.r()<.5?20:52);else y=G.TOP+30+Math.floor(g.r()*(G.HILL-G.TOP-80));
  // keep treasure away from obstacles
  if(g.obs.some(o=>Math.abs(o.x+o.w/2-at)<40))at+=60;g.tre.push({x:at,y,gold,id:++g.nTre});return 0}
// Music School step 3: beat-lock (Meadow Dash). g.beat = {spb, off} is set by the game each frame from the playing loop
// (beat k at game time k*spb - off); null = no loop playing = today's spawns. The obstacle's centre reaches the runner's
// centre (x EX+12) on the nearest beat, moved at most maxShiftPx; the shift never brings it closer to the previous
// obstacle than the spacing floor (max(spacing x speed, 104 px)). No random numbers are drawn, so off = today's spawns exactly.
const RX=G.EX+12;
function beatCfg(g){const T=g.T||TUN,b=T&&T.RUN&&T.RUN.beatLock;return b&&b.on?b:null}
function arrival(g,x){const L=g.L,d=x-g.dist-RX;if(d<=0)return g.t;const v0=Math.max(1,speedAt(L,g.dist/16)),v1=Math.max(1,speedAt(L,(g.dist+d)/16));return g.t+2*d/(v0+v1)}
function beatLock(g,o){const B=beatCfg(g),b=g.beat;if(!B||!b||!(b.spb>0))return 0;const max=B.maxShiftPx||24,c=o.x+o.w/2,ta=arrival(g,c),k=(ta+(b.off||0))/b.spb,
    v=Math.max(1,(c-g.dist-RX)/Math.max(.05,ta-g.t)),prev=g.obs.length>1?g.obs[g.obs.length-2]:null,floor=Math.max(two(g.L,g.dist/16,'sMax','sMin','sOver')*g.speed,104);
  const cand=[Math.round(k),Math.round(k)+(k-Math.round(k)>0?1:-1)].map(n=>(n*b.spb-(b.off||0)-ta)*v).filter(dx=>(dx<0?-dx<=max:dx<=Math.max(max,B.maxForwardPx||0))&&(!prev||o.x+dx-prev.x>=floor-1e-6));
  if(!cand.length)return 0;const dx=cand[0];o.x+=dx;o.beat=1;return dx}
function press(g){g.held=true;g.heldT=0;if(g.phase!=='run'||g.tumble>0)return;
  if(g.kind==='glide'){if(g.pending){g.pending.o.passed=1;g.pending=null}return}
  const canCoyote=!g.air||(g.t-g.lastGround)<=g.L.coyote;
  if(g.pending){g.pending.o.passed=1;g.pending=null;jump(g);return}             // pressed just after touching: the contact is forgiven
  if(canCoyote&&g.hops===0)jump(g);else if(has(g,'Super Jumper')&&g.hops===1){g.vy=-g.L.launch*.7;g.hops=2;g.ev.push({type:'hop2',step:pitchForY(g.y-24)})}else g.buffer=g.t}
function release(g){g.held=false}
function jump(g){
  const boost=g.purr?(1+.14*g.momentum):1;
  g.vy=-g.L.launch*boost;g.air=true;g.airT=0;g.hops=1;g.apexSent=false;
  g.ev.push(g.purr?{type:'jump',step:pitchForY(g.y-36*boost),momentum:g.momentum}:{type:'jump'});
}
function bump(g,o){
  if(g.purr){
    // Purrling Meadow Dash: a run NEVER ends in losing — soft bounce, momentum eases, keep running!
    g.bumps++;g.tumble=.35;g.grace=1.1;g.momentum=Math.max(0,g.momentum-.28);o.pushed=1;
    g.ev.push({type:'soft_bump',obs:o.type,momentum:g.momentum});
    return;
  }
  if(g.kind==='glide'&&g.moon>0){g.moon=0;g.saved++;g.tumble=.5;g.grace=1.5;o.pushed=1;g.ev.push({type:'saved',obs:o.type});return}   // A5: a moon fragment = one free bump, the glide goes on
  g.bumps++;g.phase='end';g.tumble=.5;g.endT=0;o.pushed=1;g.ev.push({type:'bump',obs:o.type})}
function step(g,dt){g.t+=dt;const L=g.L;
  if(g.phase==='done')return g;
  if(g.phase==='end'){g.endT+=dt;g.speed=Math.max(0,g.speed-g.base*dt/.5);g.dist+=g.speed*dt;if(g.kind==='glide')g.y=Math.min(G.HILL-2,g.y+60*dt);else{g.y=Math.min(G.FEET,g.y+Math.max(0,g.vy)*dt+120*dt)}
    if(g.endT>=.5&&g.tumble>0){g.tumble=0;g.ev.push({type:'giggle'});g.phase='done';g.ev.push({type:'end',m:score(g),haul:haul(g)})}return g}
  g.base=speedAt(L,g.dist/16);
  if(g.purr){
    if(g.tumble<=0)g.momentum=Math.min(1,g.momentum+dt*.045);
    g.mult=1+.35*g.momentum;
    g.speed=Math.min(L.vMax*1.22,g.base*g.mult*(g.tumble>0?.78:1));
  }else{
    g.speed=g.base;
  }
  if(g.tumble>0)g.tumble=Math.max(0,g.tumble-dt);if(g.grace>0)g.grace-=dt;if(g.float>0)g.float=Math.max(0,g.float-dt);
  g.dist+=g.speed*dt;
  // physics
  if(g.kind==='jump'){if(g.held)g.heldT+=dt;
    if(g.air){
      const prevVy=g.vy;
      const holdCut=g.purr?(g.held&&g.airT<.24?.52:1):(L.hold&&g.held&&g.airT<.2?.55:1);
      const grav=L.grav*holdCut;g.vy+=grav*dt;g.y+=g.vy*dt;g.airT+=dt;
      if(g.purr&&!g.apexSent&&prevVy<0&&g.vy>=0){g.apexSent=true;g.ev.push({type:'apex',step:pitchForY(g.y),y:g.y})}
      if(g.y>=G.FEET){g.y=G.FEET;g.air=false;g.vy=0;g.hops=0;g.lastGround=g.t;
        if(g.purr)g.ev.push({type:'land',step:0});
        if(g.t-g.buffer<=L.buffer){g.buffer=-9;jump(g)}}}
    else g.lastGround=g.t}
  else{if(g.tumble>0)g.vy=40;else g.vy=g.held?-L.rise:L.fall*(has(g,'Silent Flight')?.75:1)*(g.float>0?.4:1);   // A5: a star extends the glide (slow fall)
    g.y=Math.max(G.TOP,Math.min(G.HILL-2,g.y+g.vy*dt));if(g.held)g.ev.push({type:'flap'})}
  // spawn ahead (spacing in seconds at the current speed)
  const ahead=g.dist+G.W+40;while(g.nextObs<ahead){const n0=g.obs.length;spawnObs(g,g.nextObs);if(g.kind==='jump'&&g.obs.length>n0)g.nextObs+=beatLock(g,g.obs[g.obs.length-1]);const sp=two(L,g.dist/16,'sMax','sMin','sOver')*g.speed*(1+g.r()*.5),dn=g.kind==='glide'?1-.3*Math.min(1,g.dist/16/800):1;g.nextObs+=Math.max(sp*dn,g.kind==='glide'?140*dn:104)}   // A5: glide hazards get denser with distance
  while(g.nextTre<ahead){const span=spawnTre(g,g.nextTre)||0;g.nextTre+=span+g.base*(g.P.treasureEvery[0]+g.r()*(g.P.treasureEvery[1]-g.P.treasureEvery[0]))}
  for(const o of g.obs)if(!o.counted&&!o.pushed&&o.x+o.w-g.dist<G.EX){o.counted=1;g.cleared++}   // an obstacle met and got past (for the dial)
  g.obs=g.obs.filter(o=>o.x-g.dist>-80);for(const t of g.tre)if(!t.got&&t.x-g.dist<=-40)g.streak=0;g.tre=g.tre.filter(t=>t.x-g.dist>-40&&!t.got);
  // talents that look ahead
  for(const t of g.tre)if(!t.cued&&t.x-g.dist<G.W+g.speed){t.cued=1;if(t.gold&&has(g,'Radar Ears'))g.ev.push({type:'radar'});if(has(g,'Super Radar Hearing'))g.ev.push({type:'chime',y:t.y})}
  if(L.cue)for(const o of g.obs)if(!o.cued&&g.kind==='jump'&&o.x-g.dist-G.EX<g.speed*.8+40){o.cued=1;g.ev.push({type:'cue'})}
  // collisions
  const c=core(g);
  if(g.pending){g.pending.t-=dt;if(g.pending.t<=0){const o=g.pending.o;g.pending=null;bump(g,o);return g}}
  if(!g.pending&&!(g.grace>0))for(const o of g.obs){if(o.pushed||o.passed)continue;if(hit(c,obox(g,o))){
      if(has(g,'Master of Disguise')&&g.dist/16-g.disguiseAt>=g.DM){g.disguiseAt=g.dist/16;o.passed=1;g.disguised=.8;g.ev.push({type:'disguise'});break}
      g.pending={o,t:L.coyote};break}}
  if(g.disguised>0)g.disguised-=dt;
  const mag=L.magnet+(g.purr?12:0);for(const t of g.tre){const sx=t.x-g.dist;const tb={x:sx-8-mag/2,y:t.y-8-mag/2,w:16+mag,h:16+mag};if(hit(c,tb)){t.got=1;
    if(g.purr){
      g.notesCollected++;g.burstCount++;g.momentum=Math.min(1,g.momentum+.07);
      if(t.gold)g.gold++;else{g.treasures++;g.streak++}
      g.haul=haul(g);
      if(t.phraseId)g.lastPhrase={id:t.phraseId,title:t.phraseTitle,steps:t.phraseSteps,bpm:t.phraseBpm};
      g.ev.push({type:'note',step:t.step!=null?t.step:pitchForY(t.y),gold:!!t.gold,n:g.notesCollected,burstCount:g.burstCount,phraseId:t.phraseId,phraseTitle:t.phraseTitle});
      if(g.burstCount>=10){
        g.burstCount=0;g.bursts++;g.momentum=Math.min(1,g.momentum+.18);
        const ph=g.lastPhrase||phrasePool()[(g.bursts-1)%phrasePool().length];
        g.ev.push({type:'burst',bursts:g.bursts,totalNotes:g.notesCollected,phrase:{id:ph.id,title:ph.title,steps:ph.steps.slice(),bpm:ph.bpm}});
      }
    }else{
      if(t.gold){g.gold++;if(g.kind==='glide')g.moon=1}else{g.treasures++;g.streak++;if(g.kind==='glide')g.float=Math.min(3,g.float+1.2)}g.haul=haul(g);g.ev.push({type:t.gold?'gold':'treasure',n:g.treasures+g.gold})
    }}}
  return g}
function score(g){return Math.floor(g.dist/16)}
function haul(g){return g.treasures+3*g.gold}
// success for the dial: obstacles cleared / obstacles met (a bump or a moon-saved bump is met, not cleared)
function success(g){const met=g.cleared+g.bumps+g.saved;return met?g.cleared/met:1}
function take(g){const e=g.ev;g.ev=[];return e}
W.RunnerEngine={beatLock,arrival,RX,speedAt,two,lvFor,haul,create,step,press,release,score,take,core,obox,LV,G,table,success,modeFor,pitchForY,FAMILY_MODES,DEFAULT_PHRASES}
if(typeof module!=='undefined')module.exports=W.RunnerEngine})(typeof window!=='undefined'?window:globalThis);
