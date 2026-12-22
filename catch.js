// CatchEngine (games_v2 §3.3): Berry Catch / Starfall Catch. Pure + seeded. Field 180 UI px; spawn y 26, catch line y 236.
(function(W){
const TUN=(typeof GAMES_TUNING!=='undefined'?GAMES_TUNING:(typeof require!=='undefined'?require('./games_tuning.js'):null));
const F={W:180,Y0:26,LINE:236};
function rng(s){let a=s>>>0||1;return()=>{a^=a<<13;a>>>=0;a^=a>>17;a^=a<<5;a>>>=0;return a/4294967296}}
const stepVal=(t,n)=>{let v=t[0][1];for(const [k,x] of t)if(n>=k)v=x;return v};
// playtest: a smooth ramp. Every 5 catches the fall gets ~4 % faster and the gap ~4 % shorter, from the first catch;
// no simultaneous-item steps (the gap alone sets the density, capped by the level's top simul), so nothing jumps
function ramp(L,n){const k=Math.floor(n/5),top=L.simul[L.simul.length-1][1];return {fall:Math.min(L.fallCap,L.fall0*Math.pow(1.04,k)),int:Math.max(L.intMin,L.int0*Math.pow(.96,k)),simul:top,sway:stepVal(L.sway,n),dx:Math.min(L.dxMax,L.dx0+3*n)}}
const BIN=20;   // spawn "spots": 9 columns of 20 px; never 3 in a row from the same one
// Music School step 1: o.L = blended params (Difficulty.blend(CatchEngine.table(), dial)); without it, T.CATCH[level] as before
function table(T){T=T||TUN;const o={};for(const lv of ['easy','standard','bigkid'])o[lv]=Object.assign({},T.CATCH[lv],{head:HEAD[lv]});return o}
function create(o){const T=(o&&o.T)||TUN,level=o.level||'standard',L=(o&&o.L)||T.CATCH[level],r=rng(o.seed||1),P=T.CATCH_PICK;
  return {T,L,P,level,fam:o.fam||'slyte',lowfx:!!o.lowfx,r,t:0,x:90,tx:90,vx:0,turnGrace:0,items:[],n:0,streak:0,longest:0,golds:0,bonus:0,landed:0,lands:[],spawnT:.6,lastX:90,lastLand:0,nextGold:P.goldEvery[0]+Math.floor(r()*(P.goldEvery[1]-P.goldEvery[0]+1)),made:0,done:false,ev:[]}}
function landT(g,it){return g.t+(F.LINE-it.y)/it.v}
function spawn(g){const R=ramp(g.L,g.n),P=g.P;g.made++;const gold=g.made>=g.nextGold;if(gold)g.nextGold=g.made+P.goldEvery[0]+Math.floor(g.r()*(P.goldEvery[1]-P.goldEvery[0]+1));
  const v=R.fall*(gold?P.goldFall:1),tl=g.t+(F.LINE-F.Y0)/v;
  // fairness: reachable from the previous landing at echoV
  const prev=g.items.length?g.items.reduce((a,b)=>landT(g,b)>landT(g,a)?b:a):null,px=prev?prev.x:g.x,pt=prev?landT(g,prev):g.t;
  const reach=Math.max(0,g.L.echoV*(tl-pt-g.T.CATCH_FAIR.margin)*g.T.CATCH_FAIR.factor),dx=Math.min(R.dx,reach);
  const lo=Math.max(12,px-dx),hi=Math.min(F.W-12,px+dx),bin=v=>Math.floor(v/BIN),h=g.bins||(g.bins=[]),same=b=>h.length>=2&&h[h.length-1]===b&&h[h.length-2]===b;
  let x=lo+g.r()*(hi-lo);for(let t=0;t<6&&same(bin(x));t++)x=lo+g.r()*(hi-lo);   // uniform inside the reachable window (no clamping onto the edge)
  if(same(bin(x))){const b=bin(x),a=b*BIN-1,c=(b+1)*BIN;x=a>=lo?Math.max(lo,a-g.r()*Math.min(BIN,a-lo)):Math.min(hi,c+g.r()*Math.max(0,Math.min(BIN-1,hi-c)))}
  if(same(bin(x))){const b=bin(x),a=Math.max(12,b*BIN-1),c=Math.min(F.W-12,(b+1)*BIN);x=(b*BIN-1>=12&&(px-a<=c-px||(b+1)*BIN>F.W-12))?a:c}   // a tight window: step just over the spot edge
  h.push(bin(x));if(h.length>3)h.shift();
  const it={x,x0:x,y:F.Y0,v,gold,id:g.made,sway:g.lowfx?0:R.sway,ph:g.r()*6.28};g.items.push(it);g.ev.push({type:'spawn',gold});}
// LIST2 #4 (Daniel, Oct 26): smooth, free movement under the finger. The Echo follows its target with a critically damped spring
// (no snap, no stop-start when the finger turns), capped at FOLLOW.vMax, which is well above echoV (echoV still sets what the spawner
// treats as reachable, so fairness only gets easier). Any whole-pixel x in [EDGE, W-EDGE] can be reached: no columns, no grid.
const FOLLOW={omega:22,vMax:600,aMax:9000,EDGE:4};   // aMax: a turn eases through (~4 frames from full speed), never a snap
function follow(g,dt){const w=FOLLOW.omega,d=g.tx-g.x,v0=g.vx||0;
  if((d*v0<-4)||(Math.abs(d)>4&&Math.abs(v0)>30&&Math.sign(d)!==Math.sign(v0)))g.turnGrace=0.16;
  let a=w*w*d-2*w*v0;a=Math.max(-FOLLOW.aMax,Math.min(FOLLOW.aMax,a));
  let v=Math.max(-FOLLOW.vMax,Math.min(FOLLOW.vMax,v0+a*dt));
  if(v0*v<0&&Math.abs(v0)>20)g.turnGrace=0.16;
  let nx=g.x+v*dt;if((g.tx-nx)*d<0){nx=g.tx;v=0}   // never overshoot past the finger
  if(Math.abs(g.tx-nx)<.05&&Math.abs(v)<2){nx=g.tx;v=0}g.x=nx;g.vx=v}
function step(g,dt){if(g.done)return g;g.t+=dt;const L=g.L;
  const prevX=g.x;if(g.turnGrace>0)g.turnGrace=Math.max(0,g.turnGrace-dt);
  follow(g,dt);
  g.spawnT-=dt;const R=ramp(L,g.n);if(g.spawnT<=0&&g.items.length<R.simul){spawn(g);g.spawnT=R.int}
  const dxOff=g.headDX||0,baseR=g.bodyR||headR(g),turnPad=g.turnGrace>0?5:0;
  const loX=Math.min(prevX,g.x)+dxOff-baseR-turnPad,hiX=Math.max(prevX,g.x)+dxOff+baseR+turnPad;
  for(const it of g.items.slice()){it.y+=it.v*dt;
    if(!it.gold&&it.sway)it.x=Math.max(8,Math.min(F.W-8,it.x0+it.sway*Math.sin(it.ph+g.t*6.28*.6)*Math.min(1,(F.LINE-it.y)/60)));
    if(it.gold&&!g.lowfx)it.x=it.x0+((Math.floor(g.t*12/4)%2)?g.P.goldZig/2:-g.P.goldZig/2)*Math.min(1,(F.LINE-it.y)/60);
    const hy=g.headY==null?F.LINE:g.headY,bot=it.y+(hy<F.LINE?8:0),catchBot=g.headY==null?F.LINE+8:Math.min(F.LINE-2,hy+28);
    if(!it.miss&&bot>=hy&&it.y<=catchBot&&it.x>=loX&&it.x<=hiX){g.items.splice(g.items.indexOf(it),1);{g.n++;g.streak++;g.longest=Math.max(g.longest,g.streak);if(it.gold){g.golds++;g.bonus+=g.P.goldValue}
        g.ev.push({type:'catch',gold:it.gold,n:g.n,streak:g.streak});if(g.streak%10===0){g.bonus+=5;g.ev.push({type:'streak',n:g.streak})}}
      continue}
    if(it.y>catchBot)it.miss=true;
    if(it.y>=F.LINE){g.items.splice(g.items.indexOf(it),1);{g.landed++;g.streak=0;g.lands.push(it.x);g.ev.push({type:'land',x:it.x});
        if(g.landed>=L.grass){g.done=true;g.ev.push({type:'end',n:g.n,streak:g.longest,golds:g.golds});return g}}}}
  return g}
// playtest: only a hit on the Echo's head counts (head ~ basket width minus the item overhang)
const HEAD={easy:22,standard:16,bigkid:14};function headR(g){return (g.L.head!=null?g.L.head:(HEAD[g.level]||16))/2+g.L.magnet}
// success for the dial: caught / (caught + landed)
function success(g){const t=g.n+g.landed;return t?g.n/t:0}
function moveTo(g,x){g.tx=Math.max(FOLLOW.EDGE,Math.min(F.W-FOLLOW.EDGE,x))}
function nudge(g,dir){moveTo(g,g.x+dir*30)}
function score(g){return g.n}
function take(g){const e=g.ev;g.ev=[];return e}
W.CatchEngine={create,step,moveTo,nudge,take,score,ramp,F,landT,headR,FOLLOW,table,success,HEAD};if(typeof module!=='undefined')module.exports=W.CatchEngine})(typeof window!=='undefined'?window:globalThis);
