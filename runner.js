// RunnerEngine (spec v0.6 §3 + Wave 2/4 family modes): one-button runners. Pure + seeded (replayable in tests).
// Family modes:
//   'purrling' (twitchel): momentum jump runner + musical phrase trails
//   'wingsong' (whimber):  Tiny Wings rolling hills — hold to dive down slopes for speed, release at crests to launch high
//   'howling'  (slyte):    Dragon Hills rolling earth — hold to burrow underground, release to burst upward into the sky
//   'cloverkin' (cloverkin): Farm Meadow Dash — tap = hop, tap again in the air = clover double-hop; hay bales are springy
//                           (land on or run into one = a free 'boing' that refreshes the double-hop and builds a combo); fences and puddles are the bumps
//   'tidelings' (tidelings): Current Glide — hold = swim up, let go = drift down to the seabed; a clam vent's bubble column is a free
//                           'whoosh' up (a boing); coral and kelp on the seabed and drifting jellyfish in open water are the bumps
//   'glimmerlings' (glimmerlings): Crystal-Rail Dash — tap = a big crystal bounce, hold = glimmer glide (rise higher, fall slowly);
//                           crystal-rail ledges are one-way platforms (land from above = a 'ring' note and a combo; run off the end = fall),
//                           a gem spring is a free 'boing', and crystal clusters on the cave floor are the bumps
// All 3 family modes have real run endings (5 hits for ageBand '5-6', 3 hits for '7-8'/'9-10'), brief invulnerability,
// musical note arcs, 10-note burst, and Song Jar tune discovery. World px: 360x640, 1 m = 16 px.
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
function phrasePool(fam){const J=(W.SongJar&&W.SongJar.PHRASES)?W.SongJar:SJ_REF;   // Cohesion P2: the family's own 10 found tunes
  if(fam&&J&&J.phrasesFor&&J.FAM_PHRASES&&J.FAM_PHRASES[fam])return J.FAM_PHRASES[fam];return (J&&J.PHRASES)||DEFAULT_PHRASES}
function lvFor(kind,level,o){const t=Object.assign({},((o&&o.T)||TUN).RUN[kind][level]);if(typeof t.hitE==='number')t.hitE=[t.hitE,t.hitE+.05];return Object.assign({},LV[kind][level],t)}
function speedAt(L,m){return m<=L.dKid?L.v0+(L.vKid-L.v0)*m/L.dKid:Math.min(L.vMax,L.vKid+L.creep*(m-L.dKid)/100)}
function two(L,m,a,b,c){const vAt=L.dKid+100*(L.vMax-L.vKid)/L.creep;if(m<=L.dKid)return L[a]+(L[b]-L[a])*m/L.dKid;const f=Math.min(1,(m-L.dKid)/(vAt-L.dKid));return L[b]+(L[c]-L[b])*f}
const G={W:360,FEET:470,EX:40,TOP:42,HILL:528,OWL:40,CORE:[26,22]};
// Crystal-Rail Dash (glimmerlings): a tap bounce peaks ~64 px (1.3x launch) so the low rail (48 px) is one tap; holding on the way up
// (gravity x0.7) peaks ~90 px for the high rail (76 px); holding on the way down is the glimmer glide (gravity x0.3, fall capped)
const GLIM_BOUNCE=1.3,GLIM_RISE=.7,GLIM_GLIDE=.3,GLIM_FALL=70,GLIM_LOW=48,GLIM_HIGH=76;
function rng(s){let a=s>>>0||1;return()=>{a^=a<<13;a>>>=0;a^=a>>17;a^=a<<5;a>>>=0;return a/4294967296}}
// Family runner mode dispatch: Purrling (twitchel), Wingsong (whimber = Tiny Wings), Howling (slyte = Dragon Hills)
const FAMILY_MODES={twitchel:'purrling',whimber:'wingsong',slyte:'howling',cloverkin:'cloverkin',tidelings:'tidelings',glimmerlings:'glimmerlings'};
function modeFor(o){if(!o)return 'classic';if(o.mode)return o.mode;if(o.purr)return 'purrling';if(o.family&&FAMILY_MODES[o.family])return FAMILY_MODES[o.family];return 'classic'}
// Rolling terrain height & slope for Wingsong (Tiny Wings) and Howling (Dragon Hills)
function terrainY(modeOrG,wx){
  const m=typeof modeOrG==='string'?modeOrG:(modeOrG&&modeOrG.mode)||'classic';
  if(m==='wingsong')return 455+58*Math.sin(wx*0.0085)+26*Math.sin(wx*0.017+1.1);
  if(m==='howling')return 415+30*Math.sin(wx*0.009)+14*Math.sin(wx*0.019+0.7);
  return G.FEET;
}
function terrainSlope(modeOrG,wx){
  const m=typeof modeOrG==='string'?modeOrG:(modeOrG&&modeOrG.mode)||'classic';
  if(m==='wingsong')return 58*0.0085*Math.cos(wx*0.0085)+26*0.017*Math.cos(wx*0.017+1.1);
  if(m==='howling')return 30*0.009*Math.cos(wx*0.009)+14*0.019*Math.cos(wx*0.019+0.7);
  return 0;
}
// Height -> diatonic scale step (0..6): higher in the air = higher pitch, ground/dip = step 0
function pitchForY(y,refY){const base=refY!=null?refY:G.FEET;const h=Math.max(0,base-y);return Math.max(0,Math.min(6,Math.round(h/(refY!=null?36:20))))}
function maxHitsFor(o){if(o&&o.maxHits!=null)return Math.max(1,o.maxHits|0);return (o&&o.ageBand==='5-6')?5:3}
// Music School step 1: o.L = blended params (Difficulty.blend(RunnerEngine.table(kind), dial)); without it, lvFor(kind, level) as before
function table(kind,o){const t={};for(const lv of ['easy','standard','bigkid'])t[lv]=lvFor(kind,lv,o);return t}
function create(o){o=o||{};const kind=o.kind||'jump',level=o.level||'standard',L=o.L||lvFor(kind,level,o),P=((o&&o.T)||TUN).PICKUPS;
  const family=o.family||null,mode=modeFor(o),purr=mode==='purrling',wings=mode==='wingsong',howl=mode==='howling',clover=mode==='cloverkin',tide=mode==='tidelings',glim=mode==='glimmerlings',musical=purr||wings||howl||clover||tide||glim;
  const maxHits=musical?maxHitsFor(o):1;
  const startY=wings?terrainY('wingsong',G.EX+12)-4:howl?terrainY('howling',G.EX+12):kind==='jump'?G.FEET:280;
  const g={T:(o&&o.T)||null,beat:o.beat||null,kind,level,family,mode,purr,wings,howl,clover,tide,glim,ledge:null,combo:0,apexT:-9,
    swim:tide?{up:L.launch*.78,sink:L.launch*.5,thrust:L.grav*1.4,drift:L.grav*.42}:null,boings:0,musical,ageBand:o.ageBand||'7-8',
    maxHits,hitsLeft:maxHits,L,r:rng(o.seed||1),talents:o.talents||[],evening:!!o.evening,t:0,dist:0,base:L.v0,mult:1,speed:L.v0,
    momentum:0,burstCount:0,bursts:0,notesCollected:0,phraseIdx:0,lastPhrase:null,apexSent:false,
    y:startY,vy:0,air:false,airT:0,burrowed:false,burrowDepth:0,onHill:wings||howl,lastGround:0,buffer:-9,hops:0,held:false,heldT:0,
    obs:[],tre:[],nextObs:G.W+150,nextTre:G.W+60,treasures:0,gold:0,bumps:0,cleared:0,stretchBumps:[0],stretch:0,stretchT:0,
    tumble:0,haul:0,float:0,moon:0,saved:0,streak:0,P,DM:((o&&o.T)||TUN).TALENTS.disguiseEveryM,disguiseAt:-1e9,grace:0,pending:null,disguised:false,disguiseUsed:-1,phase:'run',restT:0,ev:[],chimeT:0,best:o.best||0,nTre:0};
  return g}
const has=(g,t)=>g.talents.includes(t);
function core(g){const [w,h]=G.CORE,[sx,sy]=g.L.hitE,cx=G.EX+12;
  if(g.wings||g.howl)return {x:cx-w*sx/2,y:g.y-h*sy-4,w:w*sx,h:h*sy};
  const bot=g.kind==='jump'?g.y-3:g.y-10;return {x:cx-w*sx/2,y:bot-h*sy,w:w*sx,h:h*sy}}
function obox(g,o){const k=g.L.hitO,sx=o.x-g.dist;if(o.type==='clamvent')return {x:sx+5,y:o.y-96,w:o.w-10,h:o.h+96};   // the vent's bubble column (reaches up into open water)
  if(o.type==='puddle')return {x:sx+o.w*.25,y:o.y+o.h-3,w:o.w*.5,h:3};
  if(o.type==='stormcloud'||o.type==='fence'||o.type==='boulder'){return {x:sx+o.w*.18,y:o.y+o.h*.18,w:o.w*.64,h:o.h*.64}}
  const top=o.type==='branch'||o.top;return {x:sx+o.w*(1-k)/2,y:o.y+(top?0:o.h*(1-k)/3),w:o.w*k,h:top?o.h-o.h*(1-k)/3:o.h*(1-(1-k)/3)}}
const hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
function spawnObs(g,at){const r=g.r,L=g.L;
  if(g.wings){
    // Tiny Wings: storm-puffs floating in mid-air or perched near crests — dive under or soar over
    const hy=terrainY('wingsong',at+18);
    const high=r()<.55;
    const w=34,h=22;
    const y=high?Math.max(88,hy-125-Math.round(r()*75)):Math.max(110,hy-52-Math.round(r()*24));
    g.obs.push({type:'stormcloud',x:at,y,w,h});
    return;
  }
  if(g.howl){
    // Dragon Hills: surface fence/rock on the hill (burrow under or burst over!) OR deep underground boulder
    const hy=terrainY('howling',at+14);
    if(r()<.62){
      const w=26,h=22;
      g.obs.push({type:'fence',x:at,y:hy-h+2,w,h});
    }else{
      const w=24,h=22;
      g.obs.push({type:'boulder',x:at,y:hy+46+Math.round(r()*42),w,h});
    }
    return;
  }
  if(g.tide){const pick=r(),m=g.dist/16;let o;
    if(pick<.34)o={type:'clamvent',w:30,h:14,spring:1};else if(pick<.62||m<40)o={type:'coral',w:24,h:20};else if(pick<.82)o={type:'kelp',w:18,h:36};else o={type:'jelly',w:22,h:22,float:1};
    o.x=at;o.y=o.float?G.FEET-110-Math.round(r()*80):G.FEET-o.h;g.obs.push(o);
    if(o.spring&&m>=60&&r()<.35)g.obs.push({type:'kelp',w:18,h:36,x:at+86,y:G.FEET-36});   // a vent-then-kelp pair: whoosh over the kelp
    return}
  if(g.glim){const pick=r(),m=g.dist/16;let o;
    if(pick<.3)o={type:'gemspring',w:30,h:16,spring:1};else if(pick<.58&&m>=15)o={type:'ledge',w:96,h:10,plat:1};else o={type:'crystals',w:24,h:24};
    o.x=at;o.y=o.plat?G.FEET-(r()<.55?GLIM_LOW:GLIM_HIGH):G.FEET-o.h;g.obs.push(o);
    if(o.plat&&m>=50&&r()<.4)g.obs.push({type:'crystals',w:24,h:24,x:at+40,y:G.FEET-24});   // crystals under a rail: ride the rail over them
    return}
  if(g.clover){const pick=r(),m=g.dist/16;let o;
    if(pick<.46)o={type:'haybale',w:30,h:22,spring:1};else if(pick<.76||m<40)o={type:'fence',w:22,h:22};else o={type:'puddle',w:26,h:6};
    o.x=at;o.y=G.FEET-o.h;g.obs.push(o);
    if(o.spring&&m>=60&&r()<.35)g.obs.push({type:'fence',w:22,h:22,x:at+86,y:G.FEET-22});   // a bale-then-fence pair: boing over the fence
    return}
  if(g.kind==='jump'){const pick=r();let o;
    if(L.stack&&pick<.2)o={type:'logs',w:30,h:28};else if(pick<.45)o={type:'log',w:30,h:14};else if(pick<.75)o={type:'rock',w:20,h:12};else o={type:'puddle',w:26,h:6};
    o.x=at;o.y=G.FEET-o.h;g.obs.push(o);return}
  // glide (classic): trees rise from below at varying heights, cloud banks hang from above
  const m=g.dist/16,dens=Math.min(1,m/800),gap=Math.round(two(L,m,'gapMax','gapMin','gapOver')*G.OWL),span=G.HILL-G.TOP;
  const pGate=(L.gates?.3:.12)+.4*dens;
  const tree=(y)=>g.obs.push({type:'tree',x:at,y,w:30,h:G.HILL-y}),cloud=(h)=>g.obs.push({type:'cloud',top:1,x:at-7,y:0,w:44,h});
  if(r()<pGate){const c=60+Math.floor(r()*Math.max(1,span-gap-140));cloud(c);tree(c+gap);return}
  if(r()<.55){const h=Math.min(span-gap,Math.round(80+r()*(110+150*dens)));tree(G.HILL-h)}
  else{const h=Math.min(span-gap,Math.round(50+r()*(70+130*dens)));cloud(h)}}
// Musical phrase trail spawner for all 3 family modes (Purrling, Wingsong, Howling)
function spawnPhraseTrail(g,at){
  const pool=phrasePool(g.family);
  const pick=pool[(g.phraseIdx++)%pool.length];
  const steps=pick.steps;
  const dx=Math.round((g.wings||g.howl?32:28)+10*g.momentum);
  const lastIdx=steps.length-1;
  const under=g.howl&&g.r()<.32;   // Howling occasionally spawns an underground crystal-note vein
  for(let i=0;i<steps.length;i++){
    const s=steps[i],nx=at+i*dx;
    let ny;
    if(g.wings){
      const hy=terrainY('wingsong',nx);
      ny=Math.max(96,Math.min(hy-34,Math.round(hy-72-s*18)));
    }else if(g.howl){
      const hy=terrainY('howling',nx);
      ny=under?Math.round(hy+28+s*8):Math.max(110,Math.round(hy-48-s*17));
    }else if(g.tide){
      const arc=Math.sin(Math.PI*(i+.5)/steps.length);   // a gentle wave of notes in open water
      ny=Math.round(G.FEET-40-s*15-arc*28);
    }else if(g.glim){
      const arc=Math.sin(Math.PI*(i+.5)/steps.length);   // a sparkly arc of notes, up where a bounce and a glide reach
      ny=Math.round(G.FEET-30-s*12-arc*26);
    }else if(g.clover){
      const arc=Math.sin(Math.PI*(i+.5)/steps.length);   // a little rainbow of notes
      ny=Math.round(G.FEET-26-s*11-arc*22);
    }else{
      ny=Math.round(G.FEET-22-s*13);
    }
    // Keep note safely away from any obstacle directly at nx
    for(const o of g.obs){if(nx>=o.x-14&&nx<=o.x+o.w+14&&ny>=o.y-16&&ny<=o.y+o.h+16)ny=Math.max(76,o.y-24)}
    const isGold=(i===lastIdx&&(g.burstCount+steps.length>=10));
    g.tre.push({x:nx,y:ny,gold:isGold,id:++g.nTre,step:s,phraseId:pick.id,phraseTitle:pick.title,phraseSteps:steps,phraseBpm:pick.bpm,noteIdx:i,phraseLen:steps.length,under:!!under});
  }
  return (steps.length-1)*dx;
}
function spawnTre(g,at){
  if(g.musical)return spawnPhraseTrail(g,at);
  const gold=g.streak>=g.P.streakGlow||g.r()<1/g.P.goldEvery;let y;if(gold)g.streak=0;
  if(gold){const nx=g.obs.filter(o=>o.x>at-10).sort((a,b)=>a.x-b.x);const o=nx[0];
    if(g.kind==='jump'){const apex=g.L.launch*g.L.launch/(2*g.L.grav);at=o?o.x+o.w/2:at;y=Math.round(G.FEET-apex-4);if(o&&o.type==='logs')y-=12}
    else{const top=nx.find(q=>q.top||q.type==='branch'),bot=top&&nx.find(q=>(q.type==='tree'||q.type==='bush')&&Math.abs(q.x+q.w/2-(top.x+top.w/2))<12);if(top&&bot){at=top.x+top.w/2;y=Math.round((top.h+bot.y)/2)}else y=G.TOP+30+Math.floor(g.r()*(G.HILL-G.TOP-80));
      if(!bot&&g.obs.some(o=>Math.abs(o.x+o.w/2-at)<40))at+=60}
    g.tre.push({x:at,y,gold,id:++g.nTre});return 0}
  if(g.kind==='jump')y=G.FEET-(g.r()<.5?20:52);else y=G.TOP+30+Math.floor(g.r()*(G.HILL-G.TOP-80));
  if(g.obs.some(o=>Math.abs(o.x+o.w/2-at)<40))at+=60;g.tre.push({x:at,y,gold,id:++g.nTre});return 0}
const RX=G.EX+12;
function beatCfg(g){const T=g.T||TUN,b=T&&T.RUN&&T.RUN.beatLock;return b&&b.on?b:null}
function arrival(g,x){const L=g.L,d=x-g.dist-RX;if(d<=0)return g.t;const v0=Math.max(1,speedAt(L,g.dist/16)),v1=Math.max(1,speedAt(L,(g.dist+d)/16));return g.t+2*d/(v0+v1)}
function beatLock(g,o){const B=beatCfg(g),b=g.beat;if(!B||!b||!(b.spb>0))return 0;const max=B.maxShiftPx||24,c=o.x+o.w/2,ta=arrival(g,c),k=(ta+(b.off||0))/b.spb,
    v=Math.max(1,(c-g.dist-RX)/Math.max(.05,ta-g.t)),prev=g.obs.length>1?g.obs[g.obs.length-2]:null,floor=Math.max(two(g.L,g.dist/16,'sMax','sMin','sOver')*g.speed,104);
  const cand=[Math.round(k),Math.round(k)+(k-Math.round(k)>0?1:-1)].map(n=>(n*b.spb-(b.off||0)-ta)*v).filter(dx=>(dx<0?-dx<=max:dx<=Math.max(max,B.maxForwardPx||0))&&(!prev||o.x+dx-prev.x>=floor-1e-6));
  if(!cand.length)return 0;const dx=cand[0];o.x+=dx;o.beat=1;return dx}
function press(g){g.held=true;g.heldT=0;if(g.phase!=='run'||g.tumble>0)return;
  if(g.tide){if(g.pending){g.pending.o.passed=1;g.pending=null}g.ev.push({type:'stroke',step:pitchForY(g.y-30)});return}   // Current Glide: each press is a swim stroke
  if(g.wings||g.howl){if(g.pending){g.pending.o.passed=1;g.pending=null}return}
  if(g.kind==='glide'){if(g.pending){g.pending.o.passed=1;g.pending=null}return}
  const canCoyote=!g.air||(g.t-g.lastGround)<=g.L.coyote;
  if(g.pending){g.pending.o.passed=1;g.pending=null;jump(g);return}
  if(canCoyote&&g.hops===0)jump(g);else if(g.clover&&g.hops===1&&g.air){g.vy=-g.L.launch*(.86+.1*g.momentum);g.hops=2;g.apexSent=false;g.ev.push({type:'hop2',step:pitchForY(g.y-30),clover:true})}
  else if(has(g,'Super Jumper')&&g.hops===1){g.vy=-g.L.launch*.7;g.hops=2;g.ev.push({type:'hop2',step:pitchForY(g.y-24)})}else g.buffer=g.t}
function release(g){
  const wasHeld=g.held;g.held=false;
  if(!wasHeld||g.phase!=='run'||g.tumble>0)return;
  if(g.wings&&!g.air){
    // Tiny Wings release while riding a hill: launch upward with momentum!
    const slope=terrainSlope('wingsong',g.dist+RX);
    const launchBoost=slope<0?1.18:0.95;
    g.vy=-Math.min(480,(280+210*g.momentum)*launchBoost);
    g.air=true;g.airT=0;g.onHill=false;
    g.ev.push({type:'launch',step:pitchForY(g.y-48,460),momentum:g.momentum});
  }
}
function jump(g){
  const boost=g.glim?GLIM_BOUNCE+.08*g.momentum:g.purr||g.clover?(1+.14*g.momentum):1;
  g.vy=-g.L.launch*boost;g.air=true;g.airT=0;g.hops=1;g.apexSent=false;g.ledge=null;
  g.ev.push(g.purr||g.clover||g.glim?{type:'jump',step:pitchForY(g.y-36*boost),momentum:g.momentum}:{type:'jump'});
}
// Cloverkin: landing on (or running into) a hay bale bounces Echo up again: no bump, the double-hop comes back, the combo grows
function boing(g,o){o.boinged=1;o.boingT=g.t;g.combo++;g.boings++;g.momentum=Math.min(1,g.momentum+.1+.03*Math.min(4,g.combo));
  g.vy=-g.L.launch*(g.glim?GLIM_BOUNCE+.1:1)*Math.min(1.32,1.06+.06*g.combo);g.air=true;g.ledge=null;g.airT=0;g.hops=1;g.apexSent=false;if(g.pending&&g.pending.o===o)g.pending=null;
  g.ev.push({type:'boing',combo:g.combo,step:Math.min(6,1+g.combo),momentum:g.momentum})}
function bump(g,o){
  if(g.musical){
    g.bumps++;o.pushed=1;
    g.hitsLeft=Math.max(0,g.hitsLeft-1);
    if(g.hitsLeft>0){
      g.tumble=.35;g.grace=1.4;g.momentum=Math.max(0,g.momentum-.25);
      if(g.wings||g.howl||g.tide)g.vy=-90;
      g.ev.push({type:'hit',obs:o.type,hitsLeft:g.hitsLeft,maxHits:g.maxHits,momentum:g.momentum});
      return;
    }
    g.phase='end';g.tumble=.5;g.endT=0;
    g.ev.push({type:'bump',obs:o.type,hitsLeft:0,maxHits:g.maxHits});
    return;
  }
  if(g.kind==='glide'&&g.moon>0){g.moon=0;g.saved++;g.tumble=.5;g.grace=1.5;o.pushed=1;g.ev.push({type:'saved',obs:o.type});return}
  g.bumps++;g.phase='end';g.tumble=.5;g.endT=0;o.pushed=1;g.ev.push({type:'bump',obs:o.type})}
function step(g,dt){g.t+=dt;const L=g.L;
  if(g.phase==='done')return g;
  if(g.phase==='end'){g.endT+=dt;g.speed=Math.max(0,g.speed-g.base*dt/.5);g.dist+=g.speed*dt;
    if(g.wings||g.howl){const hy=terrainY(g,g.dist+RX);g.y+=(hy-g.y)*Math.min(1,dt*6)}
    else if(g.kind==='glide')g.y=Math.min(G.HILL-2,g.y+60*dt);
    else g.y=Math.min(G.FEET,g.y+Math.max(0,g.vy)*dt+120*dt);
    if(g.endT>=.5&&g.tumble>0){g.tumble=0;g.ev.push({type:'giggle'});g.phase='done';g.ev.push({type:'end',m:score(g),haul:haul(g)})}return g}
  g.base=speedAt(L,g.dist/16);
  if(g.purr){
    if(g.tumble<=0)g.momentum=Math.min(1,g.momentum+dt*.045);
    g.mult=1+.35*g.momentum;
    g.speed=Math.min(L.vMax*1.22,g.base*g.mult*(g.tumble>0?.78:1));
  }else if(g.clover||g.tide||g.glim){
    if(g.tumble<=0)g.momentum=Math.min(1,g.momentum+dt*.03);
    g.mult=1+.38*g.momentum;
    g.speed=Math.min(L.vMax*1.24,g.base*g.mult*(g.tumble>0?.78:1));
  }else if(g.wings){
    g.mult=1+.55*g.momentum;
    g.speed=Math.min(L.vMax*1.35,Math.max(L.v0*.85,g.base*g.mult)*(g.tumble>0?.78:1));
  }else if(g.howl){
    g.mult=1+.45*g.momentum;
    g.speed=Math.min(L.vMax*1.28,Math.max(L.v0*.9,g.base*g.mult)*(g.tumble>0?.78:1));
  }else{
    g.speed=g.base;
  }
  if(g.tumble>0)g.tumble=Math.max(0,g.tumble-dt);if(g.grace>0)g.grace-=dt;if(g.float>0)g.float=Math.max(0,g.float-dt);
  g.dist+=g.speed*dt;
  // physics
  if(g.wings){
    // Tiny Wings physics: hold = dive steeply down slopes to build speed; release at crests = launch high!
    if(g.held)g.heldT+=dt;
    const wx=g.dist+RX,hy=terrainY('wingsong',wx),slope=terrainSlope('wingsong',wx);
    const prevAir=g.air;
    if(g.air){
      const grav=g.held?1250:380;
      g.vy+=grav*dt;
      g.y+=g.vy*dt;
      g.airT+=dt;
      if(g.y<G.TOP+16){g.y=G.TOP+16;if(g.vy<0)g.vy=0}
      if(g.y>=hy){
        g.y=hy;g.air=false;g.onHill=true;g.lastGround=g.t;
        if(slope>0.08&&g.held){
          // Smooth dive landing onto a downslope converts vertical drop into huge momentum!
          g.momentum=Math.min(1,g.momentum+0.28+Math.min(0.25,Math.max(0,g.vy)/900));
          g.ev.push({type:'swoop',step:pitchForY(g.y,460),momentum:g.momentum});
        }else if(slope<-0.15&&g.vy>180){
          // Hitting an upslope steeply dampens momentum slightly
          g.momentum=Math.max(0.1,g.momentum-0.12);
        }
        g.vy=slope*g.speed;
      }
    }else{
      g.y=hy;g.onHill=true;g.lastGround=g.t;
      if(slope>0.02){
        // Going downhill: holding accelerates rapidly!
        g.momentum=Math.min(1,g.momentum+dt*(g.held?1.35:0.3)*Math.max(0.25,slope)*2.4);
      }else if(slope<-0.05){
        // Going uphill: releasing near crest launches high into the sky!
        if(!g.held&&g.momentum>0.15&&slope<-0.1){
          g.vy=Math.min(-260,slope*g.speed*1.5-(160+180*g.momentum));
          g.air=true;g.airT=0;g.onHill=false;
          g.ev.push({type:'launch',step:pitchForY(g.y-40,460),momentum:g.momentum});
        }else if(g.held){
          g.momentum=Math.max(0.18,g.momentum-dt*0.08);
        }
      }
      if(!g.air)g.vy=slope*g.speed;
    }
    if(g.air&&!g.held)g.momentum=Math.max(0.08,g.momentum-dt*0.04);
    if(prevAir&&!g.air)g.ev.push({type:'land',step:0});
  }else if(g.howl){
    // Dragon Hills physics: hold = burrow deep underground & charge; release = burst upward out of the earth!
    if(g.held)g.heldT+=dt;
    const wx=g.dist+RX,hy=terrainY('howling',wx);
    const wasBurrowed=g.burrowed;
    if(g.held){
      // Dig downward!
      const accel=g.y>=hy?980:1180;
      g.vy=Math.min(390,g.vy+accel*dt);
      g.y+=g.vy*dt;
      if(g.y>hy+4){
        g.burrowed=true;g.air=false;g.burrowDepth=g.y-hy;
        g.momentum=Math.min(1,g.momentum+dt*0.58);
        if(!wasBurrowed)g.ev.push({type:'dig',step:0,momentum:g.momentum});
        if(g.y>hy+122){g.y=hy+122;g.vy=0}
      }else{
        g.burrowed=false;g.air=g.y<hy-2;
      }
    }else{
      if(g.burrowed||g.y>hy+2){
        // Curve upward strongly underground to erupt out of the hill!
        g.vy=Math.max(-440,g.vy-1380*dt);
        g.y+=g.vy*dt;
        if(g.y<=hy){
          // ERUPT upward out of the earth!
          g.burrowed=false;g.burrowDepth=0;g.air=true;g.airT=0;
          g.vy=-Math.min(430,255+165*g.momentum);
          g.ev.push({type:'erupt',step:pitchForY(g.y-50,430),momentum:g.momentum});
        }else{
          g.burrowed=true;g.burrowDepth=g.y-hy;
        }
      }else{
        // Airborne or skimming the surface
        if(g.y<hy-1||g.vy<0){
          g.air=true;g.airT+=dt;
          g.vy+=620*dt;
          g.y+=g.vy*dt;
          if(g.y<G.TOP+18){g.y=G.TOP+18;if(g.vy<0)g.vy=0}
          if(g.y>=hy){
            g.y=hy;g.air=false;g.vy=0;g.lastGround=g.t;
            g.ev.push({type:'land',step:0});
          }
        }else{
          g.y=hy;g.air=false;g.vy=0;g.lastGround=g.t;
          g.momentum=Math.max(0.05,g.momentum-dt*0.08);
        }
      }
    }
  }else if(g.tide){if(g.held)g.heldT+=dt;
    // Current Glide: hold = swim up (thrust to a top swim speed), let go = drift down gently to the seabed; a whoosh (boing) eases off
    const S=g.swim,prevVy=g.vy;
    if(g.held&&g.tumble<=0)g.vy=g.vy<-S.up?g.vy+S.drift*dt:Math.max(-S.up,g.vy-S.thrust*dt);else g.vy=Math.min(S.sink,g.vy+S.drift*dt);
    g.y+=g.vy*dt;
    if(g.y<G.TOP+70){g.y=G.TOP+70;if(g.vy<0)g.vy=0}
    if(g.air&&prevVy<0&&g.vy>=0&&g.t-g.apexT>.35){g.apexT=g.t;g.ev.push({type:'apex',step:pitchForY(g.y),y:g.y})}
    if(g.y>=G.FEET){g.y=G.FEET;if(g.vy>0)g.vy=0;if(g.air){g.air=false;g.combo=0;g.ev.push({type:'land',step:0})}g.lastGround=g.t}
    else{if(!g.air){g.air=true;g.airT=0}g.airT+=dt}
  }else if(g.kind==='jump'){if(g.held)g.heldT+=dt;
    if(g.air){
      const prevVy=g.vy,prevY=g.y;
      const holdCut=g.glim?(g.held&&g.tumble<=0?(g.vy<0?GLIM_RISE:GLIM_GLIDE):1):g.purr||g.clover?(g.held&&g.airT<.24?.52:1):(L.hold&&g.held&&g.airT<.2?.55:1);
      const grav=L.grav*holdCut;g.vy+=grav*dt;if(g.glim&&g.held&&g.tumble<=0)g.vy=Math.min(g.vy,GLIM_FALL);g.y+=g.vy*dt;g.airT+=dt;
      if((g.purr||g.clover||g.glim)&&!g.apexSent&&prevVy<0&&g.vy>=0){g.apexSent=true;g.ev.push({type:'apex',step:pitchForY(g.y),y:g.y})}
      if(g.glim&&g.vy>0&&g.tumble<=0)for(const o of g.obs){if(!o.plat)continue;const sx=o.x-g.dist;   // Crystal-Rail Dash: land on a rail from above
        if(RX>=sx+2&&RX<=sx+o.w-2&&prevY<=o.y+1&&g.y>=o.y){g.y=o.y;g.air=false;g.vy=0;g.hops=0;g.lastGround=g.t;g.ledge=o;o.rung=1;o.ringT=g.t;g.combo++;
          g.momentum=Math.min(1,g.momentum+.06+.02*Math.min(4,g.combo));g.ev.push({type:'ring',combo:g.combo,step:Math.min(6,2+g.combo),momentum:g.momentum});
          if(g.t-g.buffer<=L.buffer){g.buffer=-9;jump(g)}break}}
      if(g.air&&g.y>=G.FEET){g.y=G.FEET;g.air=false;g.vy=0;g.hops=0;g.lastGround=g.t;
        if(g.purr||g.clover||g.glim)g.ev.push({type:'land',step:0});if(g.clover||g.glim)g.combo=0;
        if(g.t-g.buffer<=L.buffer){g.buffer=-9;jump(g)}}}
    else if(g.ledge){const o=g.ledge,sx=o.x-g.dist;   // riding a crystal rail; past its end = a gentle fall (a coyote bounce still works)
      if(RX>sx+o.w-2||g.obs.indexOf(o)<0){g.ledge=null;g.air=true;g.airT=0;g.vy=0;g.hops=0}else{g.y=o.y;g.lastGround=g.t}}
    else g.lastGround=g.t}
  else{if(g.tumble>0)g.vy=40;else g.vy=g.held?-L.rise:L.fall*(has(g,'Silent Flight')?.75:1)*(g.float>0?.4:1);
    g.y=Math.max(G.TOP,Math.min(G.HILL-2,g.y+g.vy*dt));if(g.held)g.ev.push({type:'flap'})}
  // spawn ahead (spacing in seconds at the current speed)
  const ahead=g.dist+G.W+40;while(g.nextObs<ahead){const n0=g.obs.length;spawnObs(g,g.nextObs);
    if(g.kind==='jump'&&!g.howl&&!g.wings&&g.obs.length>n0)g.nextObs+=beatLock(g,g.obs[g.obs.length-1]);
    const sp=two(L,g.dist/16,'sMax','sMin','sOver')*g.speed*(1+g.r()*.5);
    const dn=(g.kind==='glide'&&!g.wings)?1-.3*Math.min(1,g.dist/16/800):1;
    const minSp=g.wings||g.howl?190:(g.kind==='glide'?140*dn:104);
    g.nextObs+=Math.max(sp*dn*(g.wings||g.howl?1.25:1),minSp)}
  while(g.nextTre<ahead){const span=spawnTre(g,g.nextTre)||0;g.nextTre+=span+g.base*(g.P.treasureEvery[0]+g.r()*(g.P.treasureEvery[1]-g.P.treasureEvery[0]))}
  for(const o of g.obs)if(!o.counted&&!o.pushed&&!o.plat&&o.x+o.w-g.dist<G.EX){o.counted=1;g.cleared++}
  g.obs=g.obs.filter(o=>o.x-g.dist>-80);for(const t of g.tre)if(!t.got&&t.x-g.dist<=-40)g.streak=0;g.tre=g.tre.filter(t=>t.x-g.dist>-40&&!t.got);
  // talents that look ahead
  for(const t of g.tre)if(!t.cued&&t.x-g.dist<G.W+g.speed){t.cued=1;if(t.gold&&has(g,'Radar Ears'))g.ev.push({type:'radar'});if(has(g,'Super Radar Hearing'))g.ev.push({type:'chime',y:t.y})}
  if(L.cue)for(const o of g.obs)if(!o.cued&&g.kind==='jump'&&!g.howl&&o.x-g.dist-G.EX<g.speed*.8+40){o.cued=1;g.ev.push({type:'cue'})}
  // collisions
  const c=core(g);
  if(g.pending){g.pending.t-=dt;if(g.pending.t<=0){const o=g.pending.o;g.pending=null;bump(g,o);return g}}
  if(g.clover||g.tide||g.glim)for(const o of g.obs){if(!o.spring||o.boinged)continue;if(hit(c,obox(g,o))){boing(g,o);break}}
  if(!g.pending&&!(g.grace>0))for(const o of g.obs){if(o.pushed||o.passed||o.spring||o.plat)continue;if(hit(c,obox(g,o))){
      if(has(g,'Master of Disguise')&&g.dist/16-g.disguiseAt>=g.DM){g.disguiseAt=g.dist/16;o.passed=1;g.disguised=.8;g.ev.push({type:'disguise'});break}
      if(g.wings||g.howl||g.tide){bump(g,o);return g}
      g.pending={o,t:L.coyote};break}}
  if(g.disguised>0)g.disguised-=dt;
  const mag=L.magnet+(g.musical?14:0);for(const t of g.tre){const sx=t.x-g.dist;const tb={x:sx-8-mag/2,y:t.y-8-mag/2,w:16+mag,h:16+mag};if(hit(c,tb)){t.got=1;
    if(g.musical){
      g.notesCollected++;g.burstCount++;g.momentum=Math.min(1,g.momentum+.07);
      if(t.gold)g.gold++;else{g.treasures++;g.streak++}
      g.haul=haul(g);
      if(t.phraseId)g.lastPhrase={id:t.phraseId,title:t.phraseTitle,steps:t.phraseSteps,bpm:t.phraseBpm};
      const refY=g.wings?460:g.howl?430:G.FEET;
      g.ev.push({type:'note',step:t.step!=null?t.step:pitchForY(t.y,refY),gold:!!t.gold,n:g.notesCollected,burstCount:g.burstCount,phraseId:t.phraseId,phraseTitle:t.phraseTitle});
      if(g.burstCount>=10){
        g.burstCount=0;g.bursts++;g.momentum=Math.min(1,g.momentum+.18);
        const ph=g.lastPhrase||phrasePool(g.family)[(g.bursts-1)%phrasePool(g.family).length];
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
W.RunnerEngine={beatLock,arrival,RX,speedAt,two,lvFor,haul,create,step,press,release,score,take,core,obox,LV,G,table,success,modeFor,pitchForY,terrainY,terrainSlope,maxHitsFor,FAMILY_MODES,boing,DEFAULT_PHRASES}
if(typeof module!=='undefined')module.exports=W.RunnerEngine})(typeof window!=='undefined'?window:globalThis);
