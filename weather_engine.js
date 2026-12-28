// H9 (final): phone weather engine, fully offline. Weather comes only from the on-device season/date cycle:
//  - deterministic: local date + 6-hour block + month -> one of 6 cozy states (same device clock = same weather).
//  - Grown-Ups override: S.weatherOverride = 'auto' (default) | 'off' | 'clear' | 'cloudy' | 'rain' | 'snow' | 'fog' | 'storm'.
//  - it is the Echo's OWN world (its den / scene), never a claim about the child's weather. tools/test-no-weather.js keeps this file
//    and the app bundle free of any location or remote lookup.
//  - feeds ctx.weather to the dialogue (game.js Dialogue.ctx / needCtx, dialogue_engine resolveContext) and the Echo's weather
//    reactions (catch a flake, shake off water, cozy up).
//  - never touches character sprite pixels: one canvas layer behind the Echo (z-index 5), pointer-events none, whole pixels only.
//    Cloudy = sky layer inside the den above L0 (LIST2 #7: clouds behind the trees, props and the Echo).
(function(){'use strict';const W=typeof window!=='undefined'?window:globalThis;
const STATES=['clear','cloudy','rain','snow','fog','storm'];
const SEASON_W={   // weights per season (snow only in winter, Dec-Feb, matching game.js snowSeason())
  winter:{clear:.35,cloudy:.25,snow:.25,fog:.15},
  spring:{clear:.40,cloudy:.25,rain:.25,fog:.10},
  summer:{clear:.60,cloudy:.20,rain:.10,storm:.10},
  autumn:{clear:.35,cloudy:.30,rain:.20,fog:.15}};
const seasonOf=m=>m===11||m<=1?'winter':m<=4?'spring':m<=7?'summer':'autumn';
function h32(str){let h=2166136261>>>0;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h>>>0}
function seasonal(date){const d=date instanceof Date?date:new Date(date==null?Date.now():date),m=d.getMonth(),se=seasonOf(m),wts=SEASON_W[se];
  const key=`${d.getFullYear()}-${m+1}-${d.getDate()}|${Math.floor(d.getHours()/6)}`,u=(h32(key)%10000)/10000;let acc=0;
  for(const k of Object.keys(wts)){acc+=wts[k];if(u<acc)return {state:k,season:se,key}}return {state:'clear',season:se,key}}
function current(S,date){const ov=S&&S.weatherOverride;if(ov==='off')return {state:'off',src:'override'};
  if(ov&&ov!=='auto'&&STATES.includes(ov))return {state:ov,src:'override'};
  if(S&&S.weatherOn===false)return {state:'off',src:'flag'};
  const r=seasonal(date);return {state:r.state,season:r.season,src:'season'}}
// ---- dialogue + reactions (the Echo's own world)
const REACTIONS={snow:'catch_flake',rain:'shake_off',storm:'cozy_up',fog:'cozy_up'};
const API={STATES,SEASON_W,seasonOf,seasonal,current,REACTIONS,
  dialogueCtx(S,date){const c=current(S,date);return c.state==='off'?undefined:c.state},   // ctx.weather ('off' -> no weather talk)
  reactionFor(state){return REACTIONS[state]||null}};
// ---- renderer (weather visual upgrade, Dec 28): every state is readable at a glance and stays cozy for ages 5-10.
//  - sky mood: a stepped-pixel sky wash + a soft veil over the painted sun, on canvas.wx-sky INSIDE the den right above the L0 sky
//    (under the vista, trees, props and the Echo), so a foggy / cloudy / rainy / stormy day never looks bright and sunny.
//    Rain + storm also get their sky clouds there (behind the trees, like the cloudy sky). LIST2 #7 stays: the cloudy canvas.wx-layer is
//    still the first thing after L0.
//  - front: canvas.wx-layer (z 5, behind the Echo) keeps rain / snow / storm / fog in front of the scene: fog banks + low wisps,
//    angled raindrops + tiny ground splashes, multi-depth snowflakes.
//  - never touches character sprite pixels; whole pixels only; pointer-events none. lowFx / calm / reduced motion: fewer, still particles.
let raf=0,parts=[],cur=null,el=null,sky=null,lastT=0,host=null;
function lowFx(){try{const S=W.__echo&&W.__echo.state;return !!(S&&(S.lowfx||S.calm))||!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){return false}}
function rnd(seed){let a=seed>>>0||1;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
const R=Math.round,rgba=(col,a)=>'rgba('+col+','+(+a).toFixed(3)+')';
function isNight(){try{const w=host&&host.querySelector('.den-wrap,.room-wrap');return !!(w&&(w.dataset.scenery==='night'||w.dataset.tod==='starlight_night'))}catch(e){return false}}
// painted sun / moon discs in den-plane px (pixel.js DEN_SKY_BODY): the branch home has its sun / moon on the left
// painted sun / moon discs, in wx-sky canvas px. The canvas is lined up with #sc (like the cloudy layer), while the den planes sit
// same -8 offset, so plane px = canvas px. Meadow / farm / cove / cavern: sun plane (136,78); branch home: sun on the left (36,81).
function bodies(){const out=[];try{const w=host&&host.querySelector('.den-wrap');if(!w)return out;
  const left=w.dataset.set==='branch';out.push(left?{x:36,y:81,r:17}:{x:136,y:78,r:17})}catch(e){}return out}
function seed(state){const r=rnd(h32(state)),low=lowFx();parts=[];
  const N={clear:0,cloudy:low?5:7,rain:low?12:52,snow:low?14:54,fog:low?4:7,storm:low?14:70}[state]||0;
  for(let i=0;i<N;i++){
    if(state==='cloudy')parts.push({k:'cloud',x:r()*196,y:70+i*10+r()*6,w:30+r()*26,v:(i%2?1.6:2.6)+r()*1.2,d:i%2});
    else if(state==='fog')parts.push({k:'fog',x:r()*196,lane:i,n:N,w:80+r()*70,v:(i%2?1.8:3.2)+r()*1.5});
    else if(state==='snow'){const near=i%3===0;parts.push({k:'flake',x:r()*196,y:r()*336,v:near?16+r()*8:7+r()*6,ph:r()*6.28,near,sw:near?9:5})}
    else parts.push({k:'drop',x:r()*210,y:r()*336,v:state==='storm'?170+r()*70:105+r()*50,len:state==='storm'?5:4,ph:r()*6.28})}}
let skyClouds=[];   // rain / storm sky clouds live on the sky canvas (behind the trees)
function seedSky(state){const r=rnd(h32(state+'sky')),low=lowFx();skyClouds=[];if(state!=='rain'&&state!=='storm')return;
  const n=low?4:6;for(let i=0;i<n;i++)skyClouds.push({x:r()*196,y:72+i*9+r()*5,w:(state==='storm'?40:34)+r()*26,v:1.4+r()*1.6,d:i%2})}
function bands(cx,h,col,alphas){for(let i=0;i<alphas.length;i++){if(alphas[i]<=0)continue;cx.fillStyle=rgba(col,alphas[i]);cx.fillRect(0,i*h,196,h)}}
const SKY={fog:['222,218,232','118,122,156'],cloudy:['150,160,184','62,68,104'],rain:['92,108,140','40,48,84'],storm:['58,54,96','26,24,56'],snow:['176,194,224','70,82,124']};   // [day, night]
const WASH={
  fog:[.92,.92,.92,.92,.92,.92,.92,.92,.90,.86,.80,.72,.62,.52,.42,.32,.22,.14,.08],
  cloudy:[.80,.80,.80,.80,.80,.80,.80,.80,.76,.70,.62,.54,.44,.34,.24,.14],
  rain:[.84,.84,.84,.84,.84,.84,.84,.84,.80,.74,.66,.58,.48,.38,.28,.18],
  storm:[.88,.88,.88,.88,.88,.88,.88,.88,.84,.80,.74,.66,.58,.48,.38,.28,.18],
  snow:[.62,.62,.62,.62,.60,.58,.56,.54,.50,.46,.40,.34,.28,.20,.14]};
const NIGHT_K={fog:.62,cloudy:.7,rain:.75,storm:.7,snow:.7};   // night: softer wash, stars and moon stay readable, never a white haze
// Hide the painted sun without leaving a disc: over the sun (and its short rays) repaint the sky with exactly the colour the wash
// gives the plain sky there (plain sky colour blended with the wash band), fully opaque in the middle and stepping out at the rim.
// Night: the moon is only softened (partial), so the night sky stays readable.
const SKYROW=[[56,131,193,237],[60,135,195,237],[64,135,195,237],[68,138,197,238],[72,142,199,238],[76,145,201,239],[80,148,203,239],[84,152,205,240],[88,155,207,240],[92,159,209,241],[96,162,210,241],[100,166,212,241]];
const MOONROW=[[56,29,37,84],[60,30,38,86],[64,30,38,86],[68,31,40,88],[72,32,41,90],[76,33,42,92],[80,34,44,94],[84,35,45,96],[88,36,46,98],[92,37,48,100],[96,38,49,102],[100,39,51,104]];
function rowCol(T,y){let a=T[0],b=T[T.length-1];for(let i=0;i<T.length-1;i++){if(y>=T[i][0]&&y<=T[i+1][0]){a=T[i];b=T[i+1];break}}if(y<T[0][0])return T[0].slice(1);if(y>b[0])return b.slice(1);
  const f=b[0]===a[0]?0:(y-a[0])/(b[0]-a[0]);return [1,2,3].map(j=>a[j]+(b[j]-a[j])*f)}
function sunVeil(cx,st,night){const B=bodies();if(!B.length)return;const k=night?NIGHT_K[st]:1,wash=WASH[st],wc=SKY[st][night?1:0].split(',').map(Number);
  let img;try{img=cx.getImageData(0,0,196,336)}catch(e){return}const D=img.data;
  for(const b of B){const r=b.r+(night?2:6);
    for(let dy=-r;dy<=r;dy++){const y=b.y+dy;if(y<0||y>335)continue;const hw=R(Math.sqrt(Math.max(0,1-(dy/r)*(dy/r)))*r);if(hw<=0)continue;
      const band=Math.min(wash.length-1,Math.floor(y/8)),wa=Math.min(1,wash[band]*k);
      const base=rowCol(night?MOONROW:SKYROW,y),col=[0,1,2].map(j=>R(base[j]*(1-wa)+wc[j]*wa));
      for(let x=Math.max(0,b.x-hw);x<=Math.min(195,b.x+hw);x++){const i=(y*196+x)*4;
        const dEdge=Math.min(x-(b.x-hw),(b.x+hw)-x,dy+r,r-dy),rim=dEdge<2?1:dEdge<4?2:3;   // stepped rim 1..3
        const f=night?.55:1;   // daytime: fully opaque, so the canvas never holds premultiplied dark fringe pixels
        if(f>=1){for(let j=0;j<3;j++)D[i+j]=col[j];D[i+3]=255}
        else{for(let j=0;j<3;j++)D[i+j]=R(D[i+j]*(1-f)+col[j]*f);D[i+3]=R(D[i+3]+(255-D[i+3])*f)}}}}
  cx.putImageData(img,0,0)}
function puff(cx,x,y,w,col,shade,hi){x=R(x);y=R(y);w=R(w);const u=Math.max(2,R(w/9));   // stepped pixel cloud: wide base + two bumps
  cx.fillStyle=col;
  cx.fillRect(x,y+2*u,w,2*u);
  cx.fillRect(x+u,y+u,R(w*.42),u);cx.fillRect(x+R(w*.45),y,R(w*.36),2*u);
  cx.fillRect(x+u,y+4*u-1,w-2*u,1);
  cx.fillStyle=shade;cx.fillRect(x+u,y+4*u,w-2*u,u);cx.fillRect(x+2*u,y+5*u,w-4*u,Math.max(1,u-1));
  if(hi){cx.fillStyle=hi;cx.fillRect(x+R(w*.45)+u,y,R(w*.2),1);cx.fillRect(x+2*u,y+u,R(w*.18),1)}}
function drawSky(st,night,low){if(!sky||!sky.isConnected)return;const cx=sky.getContext&&sky.getContext('2d');if(!cx)return;cx.clearRect(0,0,196,336);
  if(!SKY[st])return;const col=SKY[st][night?1:0],k=night?NIGHT_K[st]:1;
  bands(cx,8,col,WASH[st].map(a=>a*k));
  sunVeil(cx,st,night,sky);
  const step=p=>{if(!low){p.x+=p.v/60;if(p.x>200)p.x=-p.w}};
  if(st==='cloudy'){for(const p of parts){if(p.k!=='cloud')continue;step(p);const far=p.d===0;
      if(night)puff(cx,p.x,p.y,p.w,far?'rgba(92,100,140,.80)':'rgba(112,120,160,.88)','rgba(52,58,96,.75)','rgba(150,158,196,.7)');
      else puff(cx,p.x,p.y,p.w,far?'rgba(214,218,230,.88)':'rgba(236,238,246,.95)','rgba(150,156,180,.85)','#FFFFFF');
      if(night)puff(cx,p.x-220,p.y,p.w,far?'rgba(92,100,140,.80)':'rgba(112,120,160,.88)','rgba(52,58,96,.75)',null);
      else puff(cx,p.x-220,p.y,p.w,far?'rgba(214,218,230,.88)':'rgba(236,238,246,.95)','rgba(150,156,180,.85)',null)}}
  for(const p of skyClouds){step(p);let c,s,h=null;
    if(st==='storm'){[c,s,h]=night?['rgba(52,48,88,.92)','rgba(30,28,60,.9)',null]:['rgba(104,100,140,.92)','rgba(62,58,98,.9)','rgba(140,136,176,.8)'];}
    else [c,s,h]=night?['rgba(76,86,124,.88)','rgba(44,52,88,.85)',null]:['rgba(176,186,206,.92)','rgba(112,124,150,.85)','rgba(214,222,236,.8)'];
    puff(cx,p.x,p.y,p.w,c,s,h);puff(cx,p.x-220,p.y,p.w,c,s,null)}}
// front canvas: lined up with #sc (top -8), so #sc y = canvas y - 8. Horizon / hills sit around #sc y 95..135, meadow floor below ~190.
function fogBank(cx,x,y,w,col,a){x=R(x);y=R(y);w=R(w);   // soft stepped-pixel mist ribbon: dense core, feathered stepped ends
  cx.fillStyle=rgba(col,a*.35);cx.fillRect(x+10,y-2,w-20,1);cx.fillRect(x+10,y+9,w-20,1);
  cx.fillStyle=rgba(col,a*.55);cx.fillRect(x+5,y-1,w-10,1);cx.fillRect(x+5,y+8,w-10,1);
  cx.fillStyle=rgba(col,a*.8);cx.fillRect(x+2,y,w-4,2);cx.fillRect(x+2,y+6,w-4,2);
  cx.fillStyle=rgba(col,a);cx.fillRect(x,y+2,w,4);
  cx.fillStyle=rgba(col,a*.6);cx.fillRect(x-4,y+3,4,2);cx.fillRect(x+w,y+3,4,2)}
function draw(dt){const alive=(el&&el.isConnected)||(sky&&sky.isConnected);if(!alive){stop();return}
  const st=cur&&cur.state,low=lowFx(),night=isNight();
  drawSky(st,night,low);
  if(!el||!el.isConnected)return;const cx=el.getContext&&el.getContext('2d');if(!cx)return;cx.clearRect(0,0,196,336);
  if(st==='fog'){const col=night?'150,156,190':'236,232,242';
    bands(cx,10,col,night?[.10,.10,.12,.14,.16,.18,.20,.20,.18,.14,.10,.06]:[.12,.12,.14,.16,.18,.20,.22,.22,.20,.16,.12,.07]);   // haze over sky + distant hills, thinning to the meadow
    for(const p of parts){if(p.k!=='fog')continue;if(!low){p.x+=p.v*dt;if(p.x>200)p.x=-p.w}
      const horizon=p.lane<p.n-2,y=horizon?104+p.lane*9:236+(p.lane-(p.n-2))*22;   // horizon banks, then two low-ground wisps
      const a=horizon?(night?.34:.62)-(p.lane%2)*.08:(night?.22:.40);
      fogBank(cx,p.x,y,p.w,col,a);fogBank(cx,p.x-216,y,p.w,col,a)}}
  else if(st==='rain'||st==='storm'){const storm=st==='storm';
    cx.fillStyle=storm?(night?'rgba(20,18,44,.22)':'rgba(40,36,76,.20)'):(night?'rgba(24,30,60,.14)':'rgba(70,86,120,.12)');cx.fillRect(0,0,196,336);   // cozy dim, never a flash
    const slant=storm?.38:.25;
    for(const p of parts){if(p.k!=='drop')continue;if(!low){p.y+=p.v*dt;p.x-=p.v*dt*slant;p.ph+=dt*3}
      if(p.y>330){p.y=-6;p.x=Math.random()*220}if(p.x<-6)p.x=204;
      const x=R(p.x),y=R(p.y);cx.fillStyle=night?(storm?'rgba(170,184,226,.70)':'rgba(176,196,232,.70)'):(storm?'rgba(206,220,244,.85)':'rgba(214,234,250,.9)');
      for(let j=0;j<p.len;j++)cx.fillRect(x-R(j*slant*1.2),y+j,1,1);
      cx.fillStyle=night?'rgba(220,228,250,.8)':'rgba(245,250,255,.95)';cx.fillRect(x,y,1,1);
      if(!low&&y>236&&y<318&&(p.ph|0)%2===0){const gy=Math.min(322,y+6);cx.fillStyle=night?'rgba(190,204,240,.45)':'rgba(226,240,252,.7)';cx.fillRect(x-3,gy,1,1);cx.fillRect(x+2,gy,1,1)}}}   // tiny meadow splashes
  else if(st==='snow'){for(const p of parts){if(p.k!=='flake')continue;if(!low){p.ph+=dt*(p.near?1.4:1.9);p.y+=p.v*dt;p.x+=Math.sin(p.ph)*p.sw*dt}
      if(p.y>336){p.y=-3;p.x=Math.random()*196}if(p.x<-3)p.x=198;if(p.x>199)p.x=-2;
      const x=R(p.x),y=R(p.y);
      if(p.near){cx.fillStyle=night?'rgba(150,166,214,.55)':'rgba(120,146,196,.55)';cx.fillRect(x-2,y-1,5,3);cx.fillRect(x-1,y-2,3,5);   // soft cool edge so white flakes read on the pale sky and grass
        cx.fillStyle=night?'#E6EBFF':'#FFFFFF';cx.fillRect(x-1,y,3,1);cx.fillRect(x,y-1,1,3)}
      else{cx.fillStyle=night?'rgba(150,166,214,.45)':'rgba(120,146,196,.45)';cx.fillRect(x-1,y-1,3,3);cx.fillStyle=night?'rgba(226,232,255,.95)':'#FFFFFF';cx.fillRect(x,y,1,1)}}}}
function loop(t){const dt=lastT?Math.min(.1,(t-lastT)/1000):1/60;lastT=t;draw(dt);if(((el&&el.isConnected)||(sky&&sky.isConnected))&&!lowFx())raf=W.requestAnimationFrame(loop);else raf=0}
function stop(){if(raf&&W.cancelAnimationFrame)W.cancelAnimationFrame(raf);raf=0}
function mountSky(scEl,state){sky=null;const wrap=scEl.querySelector('.den-wrap');if(!wrap||state==='off'||state==='clear')return;
  const top=-8;   // lined up with the den planes (left/top -8), so plane px = canvas px; the cloudy wx-layer stays #sc-lined as before
  sky=W.document.createElement('canvas');sky.className='wx-sky wx-sky-'+state;sky.width=196;sky.height=336;sky.setAttribute('aria-hidden','true');
  sky.style.cssText='position:absolute;left:-8px;top:'+top+'px;width:196px;height:336px;z-index:'+(state==='cloudy'?1:0)+';pointer-events:none;image-rendering:pixelated';
  const l0=wrap.querySelector('.den-l0'),cl=wrap.querySelector('canvas.wx-layer.wx-cloudy');
  if(cl)cl.after(sky);else if(l0)l0.after(sky);else wrap.appendChild(sky);seedSky(state)}
API.mount=function(scEl,opts){if(!scEl||!scEl.querySelector)return null;const S=(W.__echo&&W.__echo.state)||{};cur=current(S,opts&&opts.date);host=scEl;
  const old=scEl.querySelector('canvas.wx-layer');if(old)old.remove();scEl.querySelectorAll('canvas.wx-sky').forEach(e=>e.remove());sky=null;stop();scEl.dataset.weather=cur.state;
  if(cur.state==='off'||cur.state==='clear'){el=null;return null}   // clear: the den's own sunbeam/firefly motes already show it
  // LIST2 #7: clouds live in the sky. A cloudy sky goes INSIDE the den, right above the L0 sky plane (z 1, under the L1 vista, L2 trees +
  // props, L3 stage, the Echo and every prop), lined up with #sc (the den wrap sits DEN_OY px higher). Flat / indoor scenes have no
  // separate sky plane (the trees are baked into one picture), so no cloud bands are drawn there at all; the weather itself is unchanged.
  // Rain / snow / storm / fog fall or lie in front of the scene as before (z 5, still behind the Echo).
  let host2=scEl,z=5,top=-8;el=null;
  if(cur.state==='cloudy'){const wrap=scEl.querySelector('.den-wrap');if(wrap){host2=wrap;z=1;top=-8-(parseFloat(wrap.style.top||W.getComputedStyle(wrap).top)||0)}}
  if(cur.state!=='cloudy'||host2!==scEl){
    el=W.document.createElement('canvas');el.className='wx-layer wx-'+cur.state;el.width=196;el.height=336;el.setAttribute('aria-hidden','true');
    el.style.cssText='position:absolute;left:-8px;top:'+top+'px;width:196px;height:336px;z-index:'+z+';pointer-events:none;image-rendering:pixelated';
    if(host2!==scEl){const l0=host2.querySelector('.den-l0');if(l0&&l0.nextSibling)host2.insertBefore(el,l0.nextSibling);else host2.appendChild(el)}else scEl.appendChild(el)}
  mountSky(scEl,cur.state);
  seed(cur.state);lastT=0;draw(1/60);if(!lowFx()&&W.requestAnimationFrame)raf=W.requestAnimationFrame(loop);return el};
API.refresh=function(scEl){const S=(W.__echo&&W.__echo.state)||{},n=current(S);
  const skyGone=n.state!=='off'&&n.state!=='clear'&&scEl&&scEl.querySelector('.den-wrap')&&(!sky||!sky.isConnected);
  if(!cur||n.state!==cur.state||(n.state==='cloudy'&&(!el||!el.isConnected))||skyGone)return API.mount(scEl);return el};   // a re-mounted den drops its sky clouds
// Echo weather reactions (H9 final, the Echo's own world). Returns the reaction name or null. Gestures reuse existing frames.
API.react=function(state){const kind=API.reactionFor(state||(cur&&cur.state));if(!kind)return null;const doc=W.document;if(!doc)return kind;
  const sc=doc.getElementById&&doc.getElementById('sc'),pe=doc.querySelector&&doc.querySelector('#cr .px-echo'),A=W.Alive,low=lowFx();
  let x=90,y=210;try{if(sc&&pe){const R=sc.getBoundingClientRect(),z=R.width/180||1,r=pe.getBoundingClientRect();x=Math.round((r.left-R.left)/z+24);y=Math.round((r.top-R.top)/z+10)}}catch(e){}
  const dot=(cls,css,ms)=>{if(!sc||low)return;const e=doc.createElement('i');e.className='wxfx '+cls;e.style.cssText='position:absolute;width:2px;height:2px;pointer-events:none;z-index:31;'+css;sc.appendChild(e);setTimeout(()=>{try{e.remove()}catch(_){}},ms)};
  if(kind==='catch_flake'){dot('wxflake',`left:${x}px;top:${y-30}px;background:#fff`,900);try{A&&A.act&&A.act('lookup')}catch(e){}setTimeout(()=>{try{W.react&&W.react('excited')}catch(e){}},700)}
  else if(kind==='shake_off'){try{A&&A.act&&A.act('preen')}catch(e){}for(let i=0;i<6;i++)dot('wxdrop',`left:${x+(i%2?14:-14)+(i>>1)*3}px;top:${y+6+i*2}px;background:#B9DDF0`,600)}
  else if(kind==='cozy_up'){try{A&&A.act&&A.act('settle')}catch(e){}}
  API.lastReaction=kind;return kind};
W.WEATHER=API;if(typeof module!=='undefined')module.exports=API;
})();
