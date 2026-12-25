// Graphics pass 3 (Dec 23): seasonal atmosphere on Home, interactive night fireflies, pitch-reactive note trails.
// Self-contained and self-wiring (no game.js hook): watches #app for the Home scene and mounts its layers there.
//  - Season comes from the local date only (month): spring Mar-May petals, summer Jun-Aug golden motes (daytime),
//    autumn Sep-Nov pixel leaves, winter Dec-Feb snow sparkles. Offline, no network.
//  - Twilight / night: a few glowing fireflies drift over the meadow grass, below the sky stars. Tapping one bursts a warm
//    golden sparkle, plays a soft high pentatonic chime (when sound is on) and makes an idle Echo perk up.
//  - Reduced motion / Calm effects (lowFx): a few still particles, no drift, no bursts.
// Layers sit inside #sc under the Echo (z 1), speech bubbles (z 50) and every button, with pointer-events none
// (only the fireflies themselves take taps).
(function(W){'use strict';
const D=W.document;if(!D)return;
const SEASONS=['winter','spring','summer','autumn'];
const seasonOfMonth=m=>m===11||m<=1?'winter':m<=4?'spring':m<=7?'summer':'autumn';
const S_=()=>(W.__echo&&W.__echo.state)||null;
function lowFx(){try{const S=S_();return !!(S&&(S.lowfx||S.calm))||!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){return false}}
let seasonOv=null,nightOv=null;
function season(date){if(seasonOv)return seasonOv;const S=S_(),d=date instanceof Date?date:new Date(Date.now()+((S&&S.clockOffset)||0));return seasonOfMonth(d.getMonth())}

// ---------------- Home layers
let sc=null,cv=null,cx=null,parts=[],flies=[],flyWrap=null,raf=0,lastT=0,mode='',timer=0,flyTaps=0,lastFly=null;
const homeOn=s=>!!(s&&D.getElementById('feed')&&s.querySelector('.den-wrap,.room-wrap'));
function wrapOf(s){return s.querySelector('.den-wrap,.room-wrap')}
function isNight(s){if(nightOv!=null)return nightOv;const w=wrapOf(s);return !!(w&&(w.dataset.scenery==='night'||w.dataset.tod==='cozy_dusk'||w.dataset.tod==='starlight_night'))}
function isDusk(s){const w=wrapOf(s);return !!(w&&w.dataset.tod==='cozy_dusk'&&w.dataset.scenery!=='night')}

const COUNT={spring:9,summer:8,autumn:8,winter:12};
// Wave 6B: the Tidelings cove (den data-set 'cove') adds its own sea life on top of the season: lagoon bubbles rising to the
// surface, sun glints shimmering on the water and, at night, teal bioluminescent motes breathing in the lagoon (#sc px y 170..240)
const LAG_TOP=170,LAG_BOT=240;let sea=[],seaOn=false;
function seedSea(night){sea=[];if(!seaOn)return;const low=lowFx();
  for(let i=0;i<(low?2:6);i++)sea.push({k:'b',x:6+Math.random()*168,y:LAG_TOP+Math.random()*(LAG_BOT-LAG_TOP),vy:-(5+Math.random()*5),ph:Math.random()*6.28,r:i%3?1:2});
  for(let i=0;i<(low?3:10);i++)sea.push({k:'g',x:4+Math.random()*170,y:LAG_TOP+3+Math.random()*(LAG_BOT-LAG_TOP-8),ph:Math.random()*6.28,w:2+(i%2)});
  if(night)for(let i=0;i<(low?3:9);i++)sea.push({k:'n',x:6+Math.random()*168,y:LAG_TOP+6+Math.random()*(LAG_BOT-LAG_TOP-10),vx:(Math.random()-.5)*3,ph:Math.random()*6.28})}
function drawSea(dt,night){const low=lowFx();
  for(const p of sea){if(!low){p.ph+=dt*(p.k==='g'?2.4:1.6);if(p.k==='b'){p.y+=p.vy*dt;p.x+=Math.sin(p.ph)*2*dt;if(p.y<LAG_TOP){p.y=LAG_BOT;p.x=6+Math.random()*168}}
      if(p.k==='n'){p.x+=p.vx*dt;if(p.x<4||p.x>176)p.vx=-p.vx}}
    const x=Math.round(p.x),y=Math.round(p.y);
    if(p.k==='b'){cx.globalAlpha=night?.55:.8;cx.fillStyle=night?'#BFF6FF':'#FFFFFF';   // bubble ring
      if(p.r>1){cx.fillRect(x,y-1,2,1);cx.fillRect(x,y+2,2,1);cx.fillRect(x-1,y,1,2);cx.fillRect(x+2,y,1,2);cx.fillRect(x,y,1,1)}else{cx.fillRect(x,y,2,2);cx.globalAlpha*=.6;cx.fillStyle='#7FD8F0';cx.fillRect(x+1,y+1,1,1)}}
    else if(p.k==='g'){const a=Math.max(0,Math.sin(p.ph));if(a<.15)continue;cx.globalAlpha=(night?.35:.85)*a;cx.fillStyle=night?'#CFE6FF':'#FFFFFF';cx.fillRect(x,y,p.w,1)}   // water shimmer glint
    else{const a=.45+.55*(.5+.5*Math.sin(p.ph));cx.globalAlpha=a*.5;cx.fillStyle='#3FF2D8';cx.fillRect(x-1,y-1,4,4);cx.globalAlpha=a;cx.fillStyle='#C8FFF6';cx.fillRect(x,y,2,2)}}   // bioluminescence
  cx.globalAlpha=1}
// Wave 6C: the Glimmerlings cavern (den data-set 'cavern') is indoors, so the season's weather stays outside: instead, soft glow
// motes drift up through the cave, prism glints twinkle on the crystal walls (#sc y 40..150) and light shimmers on the reflecting
// pool (#sc y 155..175); at night the motes glow brighter and the night sparks become crystal sparks
const POOL_TOP=155,POOL_BOT=175,CAVE_C=['#9FF0E8','#D8B8FF','#FFC8E4'],PRISM=['#FFD6F4','#C9F6FF','#FFF3B0','#D8FFE6','#E6D8FF'];let cave=[],caveOn=false;
function seedCave(night){cave=[];if(!caveOn)return;const low=lowFx();
  for(let i=0;i<(low?3:(night?9:7));i++)cave.push({k:'m',x:6+Math.random()*168,y:30+Math.random()*220,vy:-(2+Math.random()*3),ph:Math.random()*6.28,c:CAVE_C[i%3]});
  for(let i=0;i<(low?2:6);i++)cave.push({k:'p',x:8+Math.random()*164,y:40+Math.random()*110,ph:Math.random()*6.28,c:PRISM[i%PRISM.length]});
  for(let i=0;i<(low?2:7);i++)cave.push({k:'g',x:30+Math.random()*120,y:POOL_TOP+3+Math.random()*(POOL_BOT-POOL_TOP-6),ph:Math.random()*6.28,w:2+(i%2)})}
function drawCave(dt,night){const low=lowFx();
  for(const p of cave){if(!low){p.ph+=dt*(p.k==='p'?1.3:p.k==='g'?2.2:1.5);if(p.k==='m'){p.y+=p.vy*dt;p.x+=Math.sin(p.ph)*2.5*dt;if(p.y<24){p.y=250;p.x=6+Math.random()*168}}}
    const x=Math.round(p.x),y=Math.round(p.y);
    if(p.k==='m'){const a=.45+.55*(.5+.5*Math.sin(p.ph*1.4));cx.globalAlpha=a*(night?.55:.35);cx.fillStyle=p.c;cx.fillRect(x-1,y-1,4,4);cx.globalAlpha=a*(night?1:.8);cx.fillStyle=night?'#FFFFFF':p.c;cx.fillRect(x,y,2,2)}   // glow mote
    else if(p.k==='p'){const a=Math.sin(p.ph);if(a<.2)continue;cx.globalAlpha=(night?.75:.95)*a;cx.fillStyle=p.c;   // prism glint: a little four-point twinkle
      cx.fillRect(x,y-2,1,5);cx.fillRect(x-2,y,5,1);cx.fillStyle='#FFFFFF';cx.fillRect(x,y,1,1)}
    else{const a=Math.max(0,Math.sin(p.ph));if(a<.15)continue;cx.globalAlpha=(night?.45:.8)*a;cx.fillStyle=night?'#CFE6FF':'#FFFFFF';cx.fillRect(x,y,p.w,1)}}   // pool shimmer
  cx.globalAlpha=1}
function seedParts(se,night){
  seedSea(night);seedCave(night);
  parts=[];const low=lowFx();let n=caveOn?0:(COUNT[se]||0);   // the cavern shows cave motes instead of the season's weather
  if(se==='summer'&&night)n=0;            // summer motes are sunlit: daytime only
  if(low)n=Math.min(n,3);
  for(let i=0;i<n;i++){
    const p={x:Math.random()*180,y:Math.random()*318,ph:Math.random()*6.28,i};
    if(se==='spring'){p.vy=5+Math.random()*4;p.vx=3+Math.random()*4;p.c=i%3===0?'#FFD6E8':i%3===1?'#FFC1DC':'#FFE6F1'}
    else if(se==='summer'){p.vy=-(2+Math.random()*3);p.vx=(Math.random()-.5)*2;p.c=i%2?'#FFE39A':'#FFF3C4'}
    else if(se==='autumn'){p.vy=7+Math.random()*5;p.vx=4+Math.random()*5;p.c=['#E8913A','#C8452E','#F2C14E','#D9712F'][i%4]}
    else{p.vy=6+Math.random()*5;p.vx=(Math.random()-.5)*3;p.c=night?'#E6EEFF':'#FFFFFF'}
    parts.push(p)}
}
function drawParts(dt,se,night){
  if(!cx)return;cx.clearRect(0,0,180,320);const low=lowFx();
  for(const p of parts){
    if(!low){p.ph+=dt*1.7;
      p.y+=p.vy*dt;p.x+=(p.vx+Math.sin(p.ph)*(se==='autumn'?5:se==='spring'?3:1.5))*dt;
      if(p.y>320){p.y=-3;p.x=Math.random()*180}if(p.y<-4){p.y=318;p.x=Math.random()*180}
      if(p.x>182)p.x=-2;if(p.x<-3)p.x=181}
    const x=Math.round(p.x),y=Math.round(p.y);
    if(se==='spring'){cx.globalAlpha=night?.6:.9;cx.fillStyle=p.c;const h=Math.sin(p.ph*2)>0;   // blossom petal: 3x2, tumbling
      if(h){cx.fillRect(x,y,3,2);cx.fillStyle='#FFF0F6';cx.fillRect(x+1,y,1,1)}else{cx.fillRect(x,y,2,3)}}
    else if(se==='summer'){const tw=.55+.45*(.5+.5*Math.sin(p.ph*1.5));cx.globalAlpha=low?.7:tw;   // warm sunlit mote with a soft halo
      cx.fillStyle='rgba(255,214,120,.45)';cx.fillRect(x-1,y-1,4,4);cx.fillStyle=p.c;cx.fillRect(x,y,2,2)}
    else if(se==='autumn'){cx.globalAlpha=night?.7:.95;cx.fillStyle=p.c;const f=(p.ph*1.3|0)%3;   // pixel leaf: 4x3 with a stem, tumbling
      if(f===0){cx.fillRect(x,y,4,2);cx.fillRect(x+1,y+2,1,1)}else if(f===1){cx.fillRect(x,y,2,4);cx.fillRect(x+2,y+1,1,2)}else{cx.fillRect(x,y,3,3);cx.fillRect(x+3,y+3,1,1)}}
    else{const tw=.65+.35*(.5+.5*Math.sin(p.ph*2.2));cx.globalAlpha=low?.8:tw;   // snow sparkle: a soft plus with a pale blue edge so it reads on sky and grass
      cx.fillStyle=night?'rgba(200,214,255,.55)':'rgba(120,150,200,.38)';cx.fillRect(x-1,y-1,p.i%3===0?4:3,p.i%3===0?4:3);
      cx.fillStyle=p.c;if(p.i%3===0){cx.fillRect(x,y-1,1,3);cx.fillRect(x-1,y,3,1)}else cx.fillRect(x,y,2,2)}
  }
  cx.globalAlpha=1;
  if(sea.length)drawSea(dt,night);
  if(cave.length)drawCave(dt,night);
}

// fireflies: positions in #sc px, on the grass beside the Echo.
// Keep every firefly's 22px tap box reachable: beside the Echo (x 66..114), above the dock (y ~250) and above a
// Home chat choice panel (top ~220), and inside the 180px scene.
const FLY_N=5,FLY_TOP=160,FLY_BOT=196,FLY_SIZE=22;
const FLY_BANDS=[[2,64-FLY_SIZE],[116,178-FLY_SIZE]];   // [lo, hi] for the left edge: left and right of the Echo
function mountFlies(on){
  if(!on){if(flyWrap){flyWrap.remove();flyWrap=null}flies=[];return}
  if(flyWrap&&flyWrap.parentNode===sc)return;
  flyWrap=D.createElement('div');flyWrap.className='g3flies'+(seaOn?' sea':caveOn?' cave':'');flyWrap.setAttribute('aria-hidden','false');
  flies=[];
  for(let i=0;i<FLY_N;i++){
    const b=D.createElement('button');b.type='button';b.className='g3fly';b.tabIndex=-1;b.setAttribute('aria-label','Firefly '+(i+1));
    const [lo,hi]=FLY_BANDS[i%2];const f={el:b,x:lo+Math.random()*(hi-lo),y:FLY_TOP+Math.random()*(FLY_BOT-FLY_TOP),
      ph:Math.random()*6.28,ph2:Math.random()*6.28,vx:(Math.random()-.5)*5,vy:(Math.random()-.5)*3,lo,hi};
    b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();tapFly(f)});
    b.addEventListener('click',e=>{e.stopPropagation()});
    flyWrap.appendChild(b);flies.push(f);placeFly(f);
  }
  sc.appendChild(flyWrap);
}
function placeFly(f){f.el.style.left=Math.round(f.x)+'px';f.el.style.top=Math.round(f.y)+'px';
  f.el.style.setProperty('--g',(0.55+0.45*(0.5+0.5*Math.sin(f.ph*1.4))).toFixed(2))}
function stepFlies(dt){if(lowFx())return;for(const f of flies){f.ph+=dt*1.6;f.ph2+=dt*1.1;
  f.x+=(f.vx+Math.sin(f.ph*.9)*3)*dt;f.y+=(f.vy+Math.cos(f.ph2*1.3)*2)*dt;
  if(f.x<f.lo){f.x=f.lo;f.vx=Math.abs(f.vx)}if(f.x>f.hi){f.x=f.hi;f.vx=-Math.abs(f.vx)}
  if(f.y<FLY_TOP){f.y=FLY_TOP;f.vy=Math.abs(f.vy)}if(f.y>FLY_BOT){f.y=FLY_BOT;f.vy=-Math.abs(f.vy)}
  placeFly(f)}}

function fam(){try{const S=S_(),k=S&&S.kind;return k==='owl'||k==='whimber'?'whimber':k==='cat'||k==='twitchel'?'twitchel':k==='lamb'||k==='cloverkin'?'cloverkin':k==='otter'||k==='tidelings'?'tidelings':k==='axolotl'||k==='glimmerlings'?'glimmerlings':'slyte'}catch(e){return 'slyte'}}
function chime(k){
  try{const M=W.Music;if(!M||!M.oneShot)return false;const f=fam(),H=W.ENV_HOTSPOTS;
    const names={slyte:['e5','f#5','a5'],whimber:['f5','g5','bb5'],twitchel:['e5','g5','a5'],cloverkin:['d5','e5','g5'],tidelings:['d5','e5','f#5'],glimmerlings:['e5','f#5','b5']}[f];
    const nm=names[k%names.length];
    let sp=H&&H.closestSample?H.closestSample(f,nm):{sample:'notes/'+f+'_'+nm.replace('#','s'),rate:1};
    return !!M.oneShot(sp.sample,{vol:.3,rate:sp.rate||1})}catch(e){return false}   // oneShot returns null while music is muted
}
function burst(x,y){
  if(!sc)return;const low=lowFx(),n=low?0:7;
  const core=D.createElement('i');core.className='g3burst'+(low?' calm':'');core.style.left=(x-9)+'px';core.style.top=(y-9)+'px';sc.appendChild(core);setTimeout(()=>core.remove(),low?450:700);
  for(let i=0;i<n;i++){const a=i/n*6.283+.3,r=9+(i%2)*4,s=D.createElement('i');s.className='g3spark';
    s.style.cssText='left:'+(x-1)+'px;top:'+(y-1)+'px;--sx:'+Math.round(Math.cos(a)*r)+'px;--sy:'+Math.round(Math.sin(a)*r-3)+'px;background:'+(i%2?'#FFF6C4':'#FFD86B');
    sc.appendChild(s);setTimeout(()=>s.remove(),720)}
}
function perk(){
  try{const cr=D.getElementById('cr'),S=S_();if(!cr||cr.classList.contains('asleep'))return false;
    if(S&&S.napUntil&&S.napUntil>Date.now())return false;
    const L=W.__echo&&W.__echo.living;if(L&&L.st&&L.st!=='present')return false;
    if(W.PIXEL&&PIXEL.react)PIXEL.react('excited');
    if(!lowFx()){cr.classList.remove('g3hop');void cr.offsetWidth;cr.classList.add('g3hop');setTimeout(()=>cr.classList.remove('g3hop'),620)}
    return true}catch(e){return false}
}
function tapFly(f){
  flyTaps++;const x=f.x+11,y=f.y+11;
  burst(x,y);const sounded=chime(flyTaps);const hopped=perk();
  f.el.classList.remove('lit');void f.el.offsetWidth;f.el.classList.add('lit');setTimeout(()=>f.el.classList.remove('lit'),700);
  lastFly={x:Math.round(x),y:Math.round(y),sounded,hopped,at:Date.now()};
}

function ensureCanvas(){
  if(cv&&cv.parentNode===sc)return;
  cv=D.createElement('canvas');cv.className='g3season';cv.width=180;cv.height=320;cv.setAttribute('aria-hidden','true');
  cx=cv.getContext('2d');sc.appendChild(cv);
}
function sync(){
  timer=0;const s=D.getElementById('sc');
  if(!homeOn(s)){unmount();return}
  const w=wrapOf(s),night=isNight(s),se=season(),key=[se,night?'n':'d',lowFx()?'l':'a',w.dataset.set||'',w.className].join('|');
  if(s!==sc||key!==mode){
    if(s!==sc){unmount();sc=s}
    mode=key;seaOn=w.dataset.set==='cove';caveOn=w.dataset.set==='cavern';ensureCanvas();seedParts(se,night&&!isDusk(s));
    cv.dataset.season=se;cv.dataset.night=night?'1':'0';
    mountFlies(night&&!w.classList.contains('room-wrap'));
    drawParts(0,se,night);
  }
  if(!raf&&!lowFx()&&W.requestAnimationFrame){lastT=0;raf=W.requestAnimationFrame(loop)}
}
function loop(t){raf=0;if(!sc||!sc.isConnected||!cv||cv.parentNode!==sc){return}
  const dt=lastT?Math.min(.1,(t-lastT)/1000):1/60;lastT=t;
  const night=cv.dataset.night==='1';drawParts(dt,cv.dataset.season,night);stepFlies(dt);
  if(!lowFx())raf=W.requestAnimationFrame(loop)}
function unmount(){
  if(cv)cv.remove();if(flyWrap)flyWrap.remove();cv=cx=flyWrap=null;flies=[];parts=[];sc=null;mode='';
  if(raf&&W.cancelAnimationFrame)W.cancelAnimationFrame(raf);raf=0}
function schedule(){if(!timer)timer=setTimeout(sync,30)}
new MutationObserver(schedule).observe(D.body||D.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['data-tod','data-scenery','class']});
schedule();

// ---------------- pitch-reactive note trails
// trail(padEl, t): t = 0 (lowest note) .. 1 (highest). Higher notes start higher, rise further and glow brighter;
// lower notes stay warmer and closer to the pad. The trail floats up from the top edge of the tapped pad.
const TRAIL_COLORS=['#FF9E64','#FFB36B','#FFD166','#8FE3A8','#6ED3F0','#9FB4FF','#C9A0FF','#F2A6E0'];
let trailCount=0,lastTrail=null;
function trail(pad,t,color){
  try{if(!pad||!pad.getBoundingClientRect)return null;t=Math.max(0,Math.min(1,+t||0));
    const host=pad.closest('#gs')||pad.parentNode;if(!host)return null;
    const hr=host.getBoundingClientRect(),pr=pad.getBoundingClientRect(),k=(hr.width/(host.offsetWidth||hr.width))||1;
    const x=(pr.left+pr.width/2-hr.left)/k,y=(pr.top-hr.top)/k;
    const low=lowFx(),e=D.createElement('i');
    e.className='g3trail'+(low?' calm':'');e.setAttribute('aria-hidden','true');e.textContent=t>.66?'♪':t>.33?'♩':'♪';
    const col=color||TRAIL_COLORS[Math.round(t*(TRAIL_COLORS.length-1))];
    const rise=Math.round(10+t*22),lift=Math.round(t*6);
    e.style.cssText='left:'+Math.round(x)+'px;top:'+Math.round(y-lift)+'px;color:'+col+';--rise:'+rise+'px;--glow:'+(2+Math.round(t*5))+'px;opacity:'+(0.75+t*0.25).toFixed(2);
    host.appendChild(e);trailCount++;lastTrail={t:+t.toFixed(2),rise,color:col,calm:low};
    setTimeout(()=>e.remove(),low?600:1350);return e}catch(err){return null}
}

// ---------------- beat glow pulse helper (Band Jam / saved jam playback in the Song Jar)
function pulse(el){if(!el||lowFx())return;el.classList.remove('g3beat');void el.offsetWidth;el.classList.add('g3beat')}

W.GFX3={SEASONS,seasonOfMonth,season,lowFx,trail,pulse,
  setSeason(s){seasonOv=SEASONS.includes(s)?s:null;mode='';sync();return season()},
  setNight(v){nightOv=v==null?null:!!v;mode='';sync();return nightOv},
  refresh(){mode='';sync()},
  state(){return {season:season(),mounted:!!(cv&&cv.isConnected),particles:parts.length,sea:sea.length,cave:cave.length,night:!!(cv&&cv.dataset.night==='1'),
    fireflies:flies.filter(f=>f.el.isConnected).map(f=>({x:Math.round(f.x+11),y:Math.round(f.y+11)})),flyTaps,lastFly,trailCount,lastTrail,lowFx:lowFx()}},
  tapFirefly(i){const f=flies[i||0];if(!f)return null;tapFly(f);return lastFly}};
})(typeof window!=='undefined'?window:globalThis);
