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
// ---- renderer, second pass (Dec 28): crafted weather that replaces the clear-day picture instead of sitting on top of it.
//  - sky mood: stepped-pixel sky wash + sun veil on canvas.wx-sky, right above the L0 sky (unchanged from the first pass, incl. the
//    left-tree margin fix).
//  - clouds: the clear-day clouds are painted on the L1 vista plane (day_L1_far / *_L1_clouds). In cloudy / rain / storm / snow / fog a
//    cloudless copy of that plane (div.wx-noclouds) fades in over it, and hand-shaded pixel clouds (canvas.wx-clouds, z 2: above the
//    vista, under the meadow, trees, props and the Echo) drift in its place. LIST2 #7: the cloudy canvas.wx-layer stays right after L0.
//  - fog: canvas.wx-fogbg (z 4, behind the trees) lays a pearl mist over the horizon, hills and hedge; the front canvas adds soft
//    dithered fog banks at three depths and low ground wisps.
//  - ground: canvas.wx-ground (z 4, behind the trees, bushes, flowers, the log and the Echo) holds rain puddles with ripple rings and
//    the snow blanket; canvas.wx-caps (z 8, still inside the den) dusts snow on the hill crests, tree canopies and bushes, and caps
//    the log from the front canvas where the log sits above the den.
//  - ground memory: snow cover / puddles linger after the weather clears and melt on the next app open (or after a real-time window).
//  - weather changes crossfade over ~1.8 s (WEATHER.instant = true snaps for tests).
const GKEY='echo-weather-ground-v1',SKEY='echo-weather-session',FADE_MS=1800,LINGER_MS=6*3600*1000;
let raf=0,parts=[],cur=null,el=null,sky=null,lastT=0,host=null;
let clouds=null,fogbg=null,ground=null,caps=null,noclouds=[],cloudParts=[],shownGround=null,shownState=null,gen=0,fadeTimers=[];
let capMask=null,capKey='',puddles=[];
function lowFx(){try{const S=W.__echo&&W.__echo.state;return !!(S&&(S.lowfx||S.calm))||!!(W.matchMedia&&W.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){return false}}
function rnd(seed){let a=seed>>>0||1;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
const R=Math.round,rgba=(col,a)=>'rgba('+col+','+(+a).toFixed(3)+')';
function isNight(){try{const w=host&&host.querySelector('.den-wrap,.room-wrap');return !!(w&&(w.dataset.scenery==='night'||w.dataset.tod==='starlight_night'))}catch(e){return false}}
function bodies(){const out=[];try{const w=host&&host.querySelector('.den-wrap');if(!w)return out;
  const left=w.dataset.set==='branch';out.push(left?{x:36,y:81,r:17}:{x:136,y:78,r:17})}catch(e){}return out}
function bands(cx,h,col,alphas){for(let i=0;i<alphas.length;i++){if(alphas[i]<=0)continue;cx.fillStyle=rgba(col,alphas[i]);cx.fillRect(0,i*h,196,h)}}
const SKY={fog:['222,218,232','118,122,156'],cloudy:['150,160,184','62,68,104'],rain:['92,108,140','40,48,84'],storm:['58,54,96','26,24,56'],snow:['176,194,224','70,82,124']};   // [day, night]
const WASH={
  fog:[.92,.92,.92,.92,.92,.92,.92,.92,.90,.86,.80,.72,.62,.52,.42,.32,.22,.14,.08],
  cloudy:[.80,.80,.80,.80,.80,.80,.80,.80,.76,.70,.62,.54,.44,.34,.24,.14],
  rain:[.84,.84,.84,.84,.84,.84,.84,.84,.80,.74,.66,.58,.48,.38,.28,.18],
  storm:[.88,.88,.88,.88,.88,.88,.88,.88,.84,.80,.74,.66,.58,.48,.38,.28,.18],
  snow:[.62,.62,.62,.62,.60,.58,.56,.54,.50,.46,.40,.34,.28,.20,.14]};
const NIGHT_K={fog:.62,cloudy:.7,rain:.75,storm:.7,snow:.7};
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
        const dEdge=Math.min(x-(b.x-hw),(b.x+hw)-x,dy+r,r-dy),rim=dEdge<2?1:dEdge<4?2:3;
        const f=night?.55:1;
        if(f>=1){for(let j=0;j<3;j++)D[i+j]=col[j];D[i+3]=255}
        else{for(let j=0;j<3;j++)D[i+j]=R(D[i+j]*(1-f)+col[j]*f);D[i+3]=R(D[i+3]+(255-D[i+3])*f)}}}}
  cx.putImageData(img,0,0)}
function drawSky(st,night){if(!sky||!sky.isConnected)return;const cx=sky.getContext&&sky.getContext('2d');if(!cx)return;cx.clearRect(0,0,196,336);
  if(!SKY[st])return;const col=SKY[st][night?1:0],k=night?NIGHT_K[st]:1;
  bands(cx,8,col,WASH[st].map(a=>a*k));
  sunVeil(cx,st,night)}

// ---- ground memory (localStorage, next to the saved game) -------------------------------------------------------------
let sess=null,fresh=true;
function session(){if(sess)return sess;try{sess=W.sessionStorage.getItem(SKEY);fresh=!sess;if(!sess){sess=Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);W.sessionStorage.setItem(SKEY,sess)}}catch(e){sess='nosession';fresh=false}return sess}
function loadG(){try{return JSON.parse(W.localStorage.getItem(GKEY)||'null')}catch(e){return null}}
function saveG(g){try{W.localStorage.setItem(GKEY,JSON.stringify(g))}catch(e){}}
// Returns the ground cover to show: 'snow' | 'puddles' | null. Updates the stored record.
function groundFor(state,now){now=now||Date.now();const sid=session();let g=loadG()||{ground:null,since:0,endedAt:0,sess:sid};
  const wet=state==='rain'||state==='storm',white=state==='snow';
  if(state==='off'){return null}
  if(white||wet){const want=white?'snow':'puddles';
    fresh=false;if(g.ground!==want||g.endedAt||g.sess!==sid){g={ground:want,since:now,endedAt:0,sess:sid};saveG(g)}
    return want}
  // not precipitating: lingering cover
  if(!g.ground){fresh=false;return null}
  const reopened=fresh&&g.sess!==sid;fresh=false;
  if(reopened){saveG({ground:null,since:0,endedAt:0,sess:sid});return null}   // app was closed and reopened: the meadow dried / melted
  if(!g.endedAt){g.endedAt=now;g.sess=sid;saveG(g)}
  if(now-g.endedAt>LINGER_MS){saveG({ground:null,since:0,endedAt:0,sess:sid});return null}   // real-time window passed
  g.sess=sid;saveG(g);return g.ground}
API.ground=function(){return shownGround};
API.groundRecord=loadG;
API.instant=false;

// ---- crafted clouds ---------------------------------------------------------------------------------------------------
// palettes: [bright rim, body, mid shadow, underside, outline]
const CPAL={
  cloudy:{day:[[255,255,255],[232,236,244],[206,213,228],[176,186,208],[140,151,180]],night:[[150,158,196],[112,120,160],[92,100,140],[70,76,116],[50,56,92]]},
  rain:{day:[[226,233,242],[186,197,216],[152,165,190],[118,132,162],[86,100,132]],night:[[120,132,170],[86,96,134],[68,78,116],[52,60,98],[38,44,78]]},
  storm:{day:[[170,168,206],[124,120,164],[96,92,136],[70,66,108],[44,40,78]],night:[[104,100,146],[74,70,114],[58,54,96],[44,40,78],[30,28,58]]},
  snow:{day:[[255,255,255],[238,243,250],[218,226,240],[194,206,228],[164,178,206]],night:[[160,170,210],[124,134,178],[104,114,158],[82,92,136],[60,68,108]]},
  fog:{day:[[250,249,252],[236,234,242],[222,220,232],[206,204,220],[190,188,208]],night:[[150,154,188],[128,132,168],[112,116,152],[96,100,136],[80,84,120]]}};
const SHAPES=[
  [[10,9,7,5],[19,6,8,6.5],[28,9,6,4.5],[19,11,16,3.5]],
  [[8,7,6,4.5],[15,5,6,5.5],[22,8,5,4],[14,9,12,3]],
  [[12,8,8,5],[22,5,7,6],[31,8,7,5],[38,10,5,3.5],[24,11,20,3.5]],
  [[7,7,5,4],[13,5,6,5],[20,7,5,4],[13,8.5,11,3]]];
const spriteCache={};
function cloudSprite(shape,palName,night,alpha){const key=shape+'|'+palName+'|'+(night?1:0)+'|'+alpha;if(spriteCache[key])return spriteCache[key];
  const lobes=SHAPES[shape],pal=CPAL[palName][night?'night':'day'];
  const minx=Math.floor(Math.min(...lobes.map(l=>l[0]-l[2])))-2,maxx=Math.ceil(Math.max(...lobes.map(l=>l[0]+l[2])))+3;
  const miny=Math.floor(Math.min(...lobes.map(l=>l[1]-l[3])))-2,maxy=Math.ceil(Math.max(...lobes.map(l=>l[1]+l[3])))+3;
  const w=maxx-minx,h=maxy-miny,base=Math.max(...lobes.map(l=>l[1]+l[3]));
  const inside=(x,y)=>{if(y+0.5>base+0.5)return false;for(const [cx,cy,rx,ry] of lobes){if(((x+0.5-cx)/rx)**2+((y+0.5-cy)/ry)**2<=1)return true}return false};
  const m=[];for(let y=0;y<h;y++){m.push([]);for(let x=0;x<w;x++)m[y].push(inside(x+minx,y+miny))}
  const c=W.document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d'),img=cx.createImageData(w,h),D=img.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!m[y][x])continue;
    const dn=y===h-1||!m[y+1][x],lf=x===0||!m[y][x-1],rt=x===w-1||!m[y][x+1];
    let d=0,yy=y;while(yy>0&&m[yy-1][x]){d++;yy--}
    let b=0;yy=y;while(yy<h-1&&m[yy+1][x]){b++;yy++}
    let col=pal[1];
    if(b<=1)col=pal[3];else if(b<=3)col=pal[2];
    if(d<=0&&!dn)col=pal[0];else if(d===1&&b>3&&(x%2===0||y%2===0))col=pal[0];
    if(dn||((lf||rt)&&b<=3))col=pal[4];
    const i=(y*w+x)*4;D[i]=col[0];D[i+1]=col[1];D[i+2]=col[2];D[i+3]=R(255*alpha)}
  cx.putImageData(img,0,0);spriteCache[key]=c;return c}
const CLOUD_LAYOUT={   // [shape, x, y, speed, far]
  cloudy:[[2,8,50,1.3,0],[0,78,66,1.9,1],[1,140,46,1.5,0],[3,40,92,2.3,1],[0,160,96,2.0,0]],
  rain:[[2,0,52,1.6,0],[0,70,64,2.2,1],[2,120,46,1.4,0],[1,30,94,2.4,1],[0,150,92,2.0,0]],
  storm:[[2,4,48,2.2,0],[0,64,60,2.8,1],[2,118,44,2.0,0],[1,24,92,3.0,1],[0,146,90,2.6,0]],
  snow:[[0,14,52,1.0,0],[1,92,66,1.4,1],[2,136,46,.9,0],[3,48,94,1.5,1]],
  fog:[[1,30,58,.6,1],[0,120,70,.5,1]]};
function seedClouds(state){cloudParts=[];const L=CLOUD_LAYOUT[state];if(!L)return;for(const [s,x,y,v,far] of L)cloudParts.push({s,x,y,v,far})}
function drawClouds(st,night,low,dt){if(!clouds||!clouds.isConnected)return;const cx=clouds.getContext('2d');cx.clearRect(0,0,196,336);
  const pal=CPAL[st]?st:null;if(!pal)return;
  for(const p of cloudParts){if(!low){p.x+=p.v*dt;if(p.x>200)p.x-=236}
    const a=st==='fog'?(night?.35:.5):(p.far?.86:1);
    const sp=cloudSprite(p.s,pal,night,a),sp2=p.x<0?sp:null;
    cx.drawImage(sp,R(p.x),p.y);cx.drawImage(sp,R(p.x)-236,p.y);if(sp2){} }}

// ---- clear-day cloud suppression ---------------------------------------------------------------------------------------
const noCloudCache={};
const CLOUD_BOX={day:[[25,42,52,53],[78,72,111,86],[144,105,173,118]],night:[[79,73,110,86],[145,105,172,117]]};
function cloudless(url,night,cb){const key=url+(night?'|n':'|d');if(noCloudCache[key]){cb(noCloudCache[key]);return}
  const im=new W.Image();im.onload=()=>{try{const c=W.document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');x.drawImage(im,0,0);
    for(const [x0,y0,x1,y1] of CLOUD_BOX[night?'night':'day'])x.clearRect(x0,y0,x1-x0+1,y1-y0+1);
    noCloudCache[key]=c.toDataURL();cb(noCloudCache[key])}catch(e){}};im.src=url}
function vistaPlanes(wrap){return [...wrap.querySelectorAll('.den-plane')].filter(p=>/L1_far|L1_clouds/.test(p.style.backgroundImage||p.dataset.wxbg||''))}
function bgUrl(p){const s=p.dataset.wxbg||p.style.backgroundImage||'';const m=/url\(["']?([^"')]+)["']?\)/.exec(s);return m?m[1]:null}
// The clear-day clouds are painted ON the vista plane, so a copy laid over it cannot hide them (they show through its cleared pixels).
// Instead the vista plane itself swaps to its cloudless copy (hills kept), and a small overlay holding only the old cloud pixels
// fades out on top, so the sunny clouds dissolve into the weather sky. Going back to clear fades them back in, then restores the plane.
const cloudOnlyCache={};
function cloudOnly(url,night,cb){const key=url+(night?'|n':'|d');if(cloudOnlyCache[key]){cb(cloudOnlyCache[key]);return}
  const im=new W.Image();im.onload=()=>{try{const c=W.document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const x=c.getContext('2d');
    for(const [x0,y0,x1,y1] of CLOUD_BOX[night?'night':'day'])x.drawImage(im,x0,y0,x1-x0+1,y1-y0+1,x0,y0,x1-x0+1,y1-y0+1);
    cloudOnlyCache[key]=c.toDataURL();cb(cloudOnlyCache[key])}catch(e){}};im.src=url}
function restorePlane(p){if(p.dataset.wxbg){p.style.backgroundImage=p.dataset.wxbg;delete p.dataset.wxbg}const d=p.nextElementSibling;if(d&&d.classList&&d.classList.contains('wx-noclouds'))d.remove()}
function syncNoClouds(wrap,hide,instant){if(!wrap)return;const night=isNight();
  const planes=[...wrap.querySelectorAll('.den-plane')].filter(p=>/L1_far|L1_clouds/.test(p.dataset.wxbg||p.style.backgroundImage||''));
  for(const p of planes){const url=p.dataset.wxbg||bgUrl(p);if(!url)continue;
    let d=p.nextElementSibling&&p.nextElementSibling.classList&&p.nextElementSibling.classList.contains('wx-noclouds')?p.nextElementSibling:null;
    if(hide){if(p.dataset.wxbg&&!d)continue;   // already cloudless
      if(!p.dataset.wxbg)p.dataset.wxbg=p.style.backgroundImage;
      cloudless(url,night,u=>{if(!p.dataset.wxbg)return;p.style.backgroundImage='url('+u+')'});
      if(instant){if(d)d.remove();continue}
      if(!d){d=W.document.createElement('div');d.className='wx-noclouds';d.setAttribute('aria-hidden','true');
        d.style.cssText='position:absolute;left:-8px;top:-8px;width:196px;height:336px;z-index:2;pointer-events:none;image-rendering:pixelated;background-repeat:no-repeat;background-size:196px 336px;opacity:1;transition:opacity '+FADE_MS+'ms ease';
        p.after(d)}
      d.style.transform=p.style.transform;const dd=d;cloudOnly(url,night,u=>{dd.style.backgroundImage='url('+u+')';void dd.offsetWidth;dd.style.opacity='0';fadeTimers.push(setTimeout(()=>{try{dd.remove()}catch(e){}},FADE_MS+60))})}
    else{if(!p.dataset.wxbg)continue;
      if(instant){restorePlane(p);continue}
      if(!d){d=W.document.createElement('div');d.className='wx-noclouds';d.setAttribute('aria-hidden','true');
        d.style.cssText='position:absolute;left:-8px;top:-8px;width:196px;height:336px;z-index:2;pointer-events:none;image-rendering:pixelated;background-repeat:no-repeat;background-size:196px 336px;opacity:0;transition:opacity '+FADE_MS+'ms ease';
        p.after(d)}
      d.style.transform=p.style.transform;const dd=d,pp=p;cloudOnly(url,night,u=>{dd.style.backgroundImage='url('+u+')';void dd.offsetWidth;dd.style.opacity='1';
        fadeTimers.push(setTimeout(()=>{if(pp.dataset.wxbg){pp.style.backgroundImage=pp.dataset.wxbg;delete pp.dataset.wxbg}try{dd.remove()}catch(e){}},FADE_MS+40))})}}}
// ---- fog ---------------------------------------------------------------------------------------------------------------
const BAYER=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];
// soft dithered fog bank: union of lumps, alpha falls off toward the edge and is dithered so the rim is feathered pixels, not a hard band
function fogLump(D,cx0,cy0,rx,ry,col,peak){const x0=Math.max(0,Math.floor(cx0-rx)),x1=Math.min(195,Math.ceil(cx0+rx)),y0=Math.max(0,Math.floor(cy0-ry)),y1=Math.min(335,Math.ceil(cy0+ry));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=(x+.5-cx0)/rx,dy=(y+.5-cy0)/ry,q=dx*dx+dy*dy;if(q>=1)continue;
    const f=Math.pow(1-q,.8),a=peak*f;const th=(BAYER[y&3][x&3]+.5)/16;
    // quantise to 4 alpha steps, dithering between steps
    const steps=5,v=a*steps,lo=Math.floor(v),frac=v-lo,lvl=(lo+(frac>th?1:0))/steps;if(lvl<=0)continue;
    const i=(y*196+x)*4,sa=lvl,da=D[i+3]/255,oa=sa+da*(1-sa);if(oa<=0)continue;
    for(let j=0;j<3;j++)D[i+j]=R((col[j]*sa+D[i+j]*da*(1-sa))/oa);D[i+3]=R(oa*255)}}
let fogBanks=[];
function seedFog(low){const r=rnd(77);fogBanks=[];const n=low?6:9;
  for(let i=0;i<n;i++){const depth=i%3;fogBanks.push({x:r()*196,depth,y:depth===0?150+r()*12:depth===1?182+r()*16:232+r()*40,w:70+r()*50,h:depth===2?9:13,v:(depth===0?.7:depth===1?1.3:2.0)*(i%2?.8:1),ph:r()*6.28})}}
function fogPut(D,x,y,col,a){if(a<=0)return;const th=(BAYER[y&3][x&3]+.5)/16,steps=16,v=Math.min(1,a)*steps,lo=Math.floor(v),lvl=(lo+((v-lo)>th?1:0))/steps;if(lvl<=0)return;
  const i=(y*196+x)*4,sa=lvl,da=D[i+3]/255,oa=sa+da*(1-sa);if(oa<=0)return;
  for(let j=0;j<3;j++)D[i+j]=R((col[j]*sa+D[i+j]*da*(1-sa))/oa);D[i+3]=R(oa*255)}
// rolling fog bank: a soft billow whose top edge is a row of rounded lobes and whose underside feathers out, so it reads as a cloud of mist, not a stripe
function fogBank(D,b,col,peak,t,low){const y=b.y+(low?0:Math.sin(t/3200+b.ph)*1.5);
  for(const ox of [0,-236,236]){const x0=b.x+ox;if(x0+b.w<0||x0-b.w>196)continue;
    const xa=Math.max(0,Math.floor(x0-b.w)),xb=Math.min(195,Math.ceil(x0+b.w));
    for(let x=xa;x<=xb;x++){const u=(x-x0)/b.w;if(Math.abs(u)>=1)continue;
      const env=Math.pow(1-u*u,.55);
      const lobes=.5+.5*Math.sin(x*.21+b.ph*2)+.25*Math.sin(x*.47-b.ph);
      const top=y-b.h*(.35+.65*Math.min(1,lobes))*env, bot=y+b.h*(.8+.3*Math.sin(x*.13+b.ph))*env;
      const ya=Math.max(0,Math.floor(top)),yb=Math.min(335,Math.ceil(bot));
      for(let yy=ya;yy<=yb;yy++){if(yy<top||yy>bot)continue;
        const up=(yy-top)/Math.max(1,y-top),dn=(bot-yy)/Math.max(1,bot-y);
        const f=yy<y?Math.pow(Math.max(0,up),.7):Math.pow(Math.max(0,dn),1.1);
        fogPut(D,x,yy,col,peak*f*env)}}}}
function drawFogBack(st,night,low,dt,t){if(!fogbg||!fogbg.isConnected)return;const cx=fogbg.getContext('2d');cx.clearRect(0,0,196,336);if(st!=='fog')return;
  const col=night?[150,154,190]:[238,235,244],bank=night?[172,176,208]:[250,249,253];
  const img=cx.createImageData(196,336),D=img.data;
  // continuous horizon-to-meadow mist: thickest over the distant hills, hedge and treeline, thinning gently toward the foreground grass
  for(let y=84;y<336;y++){let a;
    if(y<128)a=.18+(y-84)/44*.50;else if(y<206)a=.68+(y-128)/78*.06;else a=.74-(y-206)/130*.40;
    if(night)a*=.62;
    for(let x=0;x<196;x++){
      const wob=.045*Math.sin(x*.06+y*.09)+.035*Math.sin(x*.027-y*.045+1.7)+.02*Math.sin(x*.15+y*.03);
      fogPut(D,x,y,col,Math.max(0,a+wob))}}
  t=t||0;
  for(const b of fogBanks){if(!low){b.x+=b.v*(dt||0);if(b.x>216+b.w)b.x=-b.w-20}
    const peak=b.depth===0?(night?.22:.34):b.depth===1?(night?.24:.38):(night?.12:.20);
    fogBank(D,b,bank,peak,t,low)}
  cx.putImageData(img,0,0)}
// ---- ground: puddles + snow ---------------------------------------------------------------------------------------------
function sceneSet(){try{const w=host&&host.querySelector('.den-wrap');return w?{set:w.dataset.set||'meadow',night:w.dataset.scenery==='night'}:null}catch(e){return null}}
const imgCache={};
function loadImg(u,cb){let im=imgCache[u];if(im&&im.complete&&im.naturalWidth){cb(im);return}if(!im){im=imgCache[u]=new W.Image();im.src=u}
  im.addEventListener('load',()=>cb(im),{once:true})}
function planeFiles(){const s=sceneSet();if(!s)return null;const w=s.night?'night':'day',p=s.set==='meadow'?'':s.set+'_';
  if(s.set==='branch')return {set:'branch',night:s.night,far:'branch_'+w+'_L1_clouds',ground:'branch_'+w+'_L4_ground',trees:'branch_'+w+'_L3_tree',bushes:null,meadow:null};
  return {set:s.set,night:s.night,far:p+w+'_L1_far',meadow:p+w+'_L2_meadow',trees:p+w+'_L3_trees',bushes:p+w+'_L4_bushes',details:p+w+'_L5_details'}}
function pixels(im){const c=W.document.createElement('canvas');c.width=196;c.height=336;const x=c.getContext('2d');x.drawImage(im,0,0);return x.getImageData(0,0,196,336).data}
// classify ground: returns mask of pixels where puddles / snow may lie (grass, sand, moss, branch grass), per set
function groundMask(F,cb){const files=[F.far,F.meadow,F.ground,F.trees,F.bushes].filter(Boolean);let left=files.length;const got={};
  if(!left){cb(null);return}
  files.forEach(f=>loadImg('px/dens/scenery/'+f+'.png',im=>{got[f]=pixels(im);if(--left===0)done()}));
  function done(){const comp=new Uint8ClampedArray(196*336*4);const order=[F.far,F.meadow,F.ground,F.trees,F.bushes].filter(Boolean);
    // composite without sky: only these planes, so sky shows as transparent
    for(const f of order){const D=got[f];for(let i=0;i<D.length;i+=4){const a=D[i+3]/255;if(a<=0)continue;for(let j=0;j<3;j++)comp[i+j]=D[i+j]*a+comp[i+j]*(1-a);comp[i+3]=R(255*a+comp[i+3]*(1-a))}}
    const mask=new Uint8Array(196*336),tops=new Uint8Array(196*336),hills=new Uint8Array(196*336);
    for(let y=0;y<336;y++)for(let x=0;x<196;x++){const i=(y*196+x)*4;if(comp[i+3]<200)continue;const r=comp[i],g=comp[i+1],b=comp[i+2];
      let ok=false;
      if(F.set==='cove'){ok=(r>200&&g>170&&b<215&&r>b+20)}   // sand only, never the sea or lagoon
      else if(F.set==='cavern'){ok=(b>r&&b>g-10&&r>110&&y>236)||(g>r&&g>b-20&&y>236)}   // cavern floor, below the reflecting pool
      else {ok=(g>r+12&&g>b+12&&y>=168)   // grass
        ||((F.set==='meadow'||F.set==='farm')&&y>=160&&y<194&&g>r+20&&b>r+20&&Math.abs(g-b)<30&&b>170)}   // the pale distant meadow + hedge band
      if(ok)mask[y*196+x]=1}
    // top-edge caps: hills (far plane), trees, bushes
    const capSrc=[F.far,F.trees,F.bushes].filter(Boolean);
    for(const f of capSrc){const D=got[f];const isFar=f===F.far;
      for(let y=1;y<336;y++)for(let x=0;x<196;x++){const i=(y*196+x)*4;if(D[i+3]<120)continue;if(D[i-196*4+3]>=120)continue;
        if(isFar&&y<140)continue;   // skip nothing: clouds are already above; hills start ~160
        if(isFar&&y>192)continue;
        const r=D[i],g=D[i+1],b=D[i+2];if(isFar&&!(g>r))continue;   // hill tops are green/teal, not trunks
        (isFar?hills:tops)[y*196+x]=1}}
    // the far plane ends a couple of rows above the meadow plane; that seam shows the sky through. Under snow, fill the seam
    // (never over a trunk) so the snow cover runs unbroken from the distant meadow to the foreground.
    if(F.set==='meadow'||F.set==='farm'){for(let y=190;y<196;y++)for(let x=0;x<196;x++){const i=(y*196+x)*4;
      if(comp[i+3]>=200)continue;let near=false;for(let d=1;d<=3&&!near;d++){if((y-d>=0&&mask[(y-d)*196+x])||(y+d<336&&mask[(y+d)*196+x]))near=true}
      if(near)mask[y*196+x]=1}}
    cb({mask,tops,hills})}}
const PUDDLES={meadow:[[10,268,28,9],[50,300,34,11],[128,262,22,7],[150,318,30,9],[24,326,22,7],[96,330,26,8]],
  farm:[[10,268,28,9],[50,300,34,11],[128,262,22,7],[150,318,30,9],[24,326,22,7],[96,330,26,8]],
  cove:[[30,214,26,8],[120,220,24,7],[40,318,32,9],[128,326,28,8]],
  cavern:[[22,286,28,9],[120,300,30,9],[64,322,26,8]],
  branch:[[20,300,30,9],[110,312,32,10],[60,326,24,7]]};
function drawPuddle(cx,p,night,ripple,t,mask){const {x,y,w,h}=p;const cx0=x+w/2,cy0=y+h/2;
  const rim=night?'rgba(52,78,70,.95)':'rgba(78,126,84,.95)',rimLo=night?'rgba(40,62,60,.95)':'rgba(62,106,74,.95)';
  const water=night?'rgba(70,86,130,.95)':'rgba(104,132,172,.95)',lite=night?'rgba(104,120,166,.95)':'rgba(150,178,214,.95)',deep=night?'rgba(54,66,108,.95)':'rgba(82,108,150,.95)';
  const glint=night?'rgba(200,210,240,.9)':'rgba(240,248,255,.98)';
  const inside=(px,py,rx,ry)=>{const dx=(px+.5-cx0)/rx,dy=(py+.5-cy0)/ry;return dx*dx+dy*dy<=1};
  for(let py=y;py<y+h;py++)for(let px=x;px<x+w;px++){if(px<0||px>195||py<0||py>335)continue;if(!inside(px,py,w/2,h/2))continue;
    if(mask&&!mask[py*196+px])continue;
    let col;
    if(!inside(px,py,w/2-1,h/2-1))col=py<cy0?rim:rimLo;
    else if(py<y+h*0.42)col=lite;else if(py>y+h*0.8)col=deep;else col=water;
    cx.fillStyle=col;cx.fillRect(px,py,1,1)}
  // sky glints
  cx.fillStyle=glint;const gx=R(x+w*0.26),gy=R(y+h*0.36);for(let i=0;i<Math.max(2,R(w/7));i++){if(inside(gx+i,gy,w/2-1,h/2-1)&&(!mask||mask[gy*196+gx+i]))cx.fillRect(gx+i,gy,1,1)}
  const gx2=R(x+w*0.66),gy2=R(y+h*0.62);if(inside(gx2,gy2,w/2-1,h/2-1)&&(!mask||mask[gy2*196+gx2]))cx.fillRect(gx2,gy2,1,1);
  if(ripple){const ph=((t/1000)*(p.sp||.8)+(p.ph||0))%1;const rr=1+ph*(w/2-2);const a=(1-ph)*.9;
    cx.fillStyle=night?'rgba(190,200,236,'+a.toFixed(2)+')':'rgba(226,238,252,'+a.toFixed(2)+')';
    const ry=rr*(h/w);
    for(let k=0;k<28;k++){const an=k/28*6.283;const px=R(cx0+Math.cos(an)*rr),py=R(cy0+Math.sin(an)*ry);if(px<x+1||px>x+w-2||py<y+1||py>y+h-2)continue;if(!inside(px,py,w/2-1.5,h/2-1.2))continue;if(k%2&&ph<.5)continue;cx.fillRect(px,py,1,1)}}}
function drawSnowGround(cx,F,M,night){const mask=M.mask;const snow=night?[214,222,244]:[242,246,252],shade=night?[184,194,226]:[216,226,242],edge=night?[160,172,210]:[196,210,232],hi=[255,255,255];
  const top={meadow:168,farm:168,cove:208,cavern:262,branch:284}[F.set]||168;
  const img=cx.createImageData(196,336),D=img.data;
  const put=(x,y,c,a)=>{const i=(y*196+x)*4;D[i]=c[0];D[i+1]=c[1];D[i+2]=c[2];D[i+3]=a==null?255:a};
  const r=rnd(9);
  // snow lies on every ground pixel of the mask (the mask already follows the grass / sand silhouette), so the cover starts at the
  // far edge of the meadow instead of a straight line across it; each patch gets a soft shaded rim where the ground begins
  for(let x=0;x<196;x++){
    for(let y=Math.max(0,top);y<336;y++){if(!mask[y*196+x])continue;
      const rim=y===0||!mask[(y-1)*196+x];
      const far=Math.max(0,Math.min(1,(206-y)/38));   // distant meadow: a touch thinner, so a hint of grass shows through
      let c=rim?edge:snow;
      put(x,y,c,rim?225:R(246-far*46))}}
  // drift shading: soft blue bands following the ground, and sparkle pixels
  for(let i=0;i<46;i++){const x=R(r()*190),y=R(top+10+r()*(330-top));if(y>335)continue;if(!mask[y*196+x]||D[(y*196+x)*4+3]<200)continue;
    const len=3+R(r()*6);for(let k=0;k<len;k++){const xx=x+k;if(xx>195||!mask[y*196+xx])break;if(D[(y*196+xx)*4+3]<200)break;put(xx,y,shade,246)}
    if(y+1<336&&mask[(y+1)*196+x+1])put(Math.min(195,x+1),y+1,shade,246)}
  for(let i=0;i<26;i++){const x=R(r()*195),y=R(top+6+r()*(332-top));if(y>335)continue;if(D[(y*196+x)*4+3]<200)continue;put(x,y,hi,255)}
  cx.putImageData(img,0,0)}
function paintCaps(cx,arr,night,depth){const img=cx.createImageData(196,336),D=img.data;const snow=night?[222,228,246]:[248,251,255],shade=night?[186,196,228]:[214,224,242];
  for(let y=1;y<336;y++)for(let x=0;x<196;x++){if(!arr[y*196+x])continue;
    for(let d=0;d<depth;d++){const yy=y+d;if(yy>335)break;const i=(yy*196+x)*4;const c=d<depth-1?snow:shade;D[i]=c[0];D[i+1]=c[1];D[i+2]=c[2];D[i+3]=d<depth-1?240:170}}
  cx.putImageData(img,0,0)}
function drawCaps(F,M,night){if(!caps||!caps.isConnected)return;const cx=caps.getContext('2d');cx.clearRect(0,0,196,336);if(!M)return;paintCaps(cx,M.tops,night,3)}
function drawLogCaps(cx,night){try{const home=host.querySelector('.home');if(!home)return;const hr=home.getBoundingClientRect(),fr=el.getBoundingClientRect();if(!hr.width)return;
  const s=fr.width/196||1;const x0=R((hr.left-fr.left)/s),y0=R((hr.top-fr.top)/s),w=R(hr.width/s);
  cx.fillStyle=night?'rgba(222,228,246,.95)':'rgba(248,251,255,.96)';
  for(let x=x0+2;x<x0+w-2;x++){const y=y0+1+R(Math.sin(x*.5)*0.8);cx.fillRect(x,y,1,2);if(x%5===0)cx.fillRect(x,y+2,1,1)}
  cx.fillStyle=night?'rgba(186,196,228,.9)':'rgba(214,224,242,.95)';for(let x=x0+3;x<x0+w-3;x+=2)cx.fillRect(x,y0+3,1,1)}catch(e){}}

// ---- particles ----------------------------------------------------------------------------------------------------------
function seed(state){const r=rnd(h32(state)),low=lowFx();parts=[];
  const N={clear:0,cloudy:0,rain:low?12:52,snow:low?14:54,fog:0,storm:low?14:70}[state]||0;
  for(let i=0;i<N;i++){
    if(state==='snow'){const near=i%3===0;parts.push({k:'flake',x:r()*196,y:r()*336,v:near?16+r()*8:7+r()*6,ph:r()*6.28,near,sw:near?9:5})}
    else parts.push({k:'drop',x:r()*210,y:r()*336,v:state==='storm'?170+r()*70:105+r()*50,len:state==='storm'?5:4,ph:r()*6.28})}}

let clock=0;
function draw(dt){const alive=(el&&el.isConnected)||(sky&&sky.isConnected)||(ground&&ground.isConnected)||(clouds&&clouds.isConnected);if(!alive){stop();return}
  const st=shownState||(cur&&cur.state),low=lowFx(),night=isNight();clock+=dt*1000;
  drawSky(st,night);
  drawClouds(st,night,low,dt);
  drawFogBack(st,night,low,dt,clock);
  if(ground&&ground.isConnected){const gx=ground.getContext('2d');gx.clearRect(0,0,196,336);
    if(capMask){if(shownGround==='puddles'){const rip=st==='rain'||st==='storm';for(const p of puddles)drawPuddle(gx,p,night,rip&&!low,clock,capMask.mask)}
      else if(shownGround==='snow'){drawSnowGround(gx,planeFiles(),capMask,night);const hc=document.createElement('canvas');hc.width=196;hc.height=336;paintCaps(hc.getContext('2d'),capMask.hills,night,3);gx.drawImage(hc,0,0)}}}
  if(caps&&caps.isConnected&&shownGround!=='snow'){caps.getContext('2d').clearRect(0,0,196,336)}
  if(caps&&caps.isConnected&&shownGround==='snow'&&capMask)drawCaps(planeFiles(),capMask,night);
  if(!el||!el.isConnected)return;const cx=el.getContext&&el.getContext('2d');if(!cx)return;cx.clearRect(0,0,196,336);
  if(st==='fog'){}   // fog banks live on wx-fogbg, behind the trees
  else if(st==='rain'||st==='storm'){const storm=st==='storm';
    cx.fillStyle=storm?(night?'rgba(20,18,44,.22)':'rgba(40,36,76,.20)'):(night?'rgba(24,30,60,.14)':'rgba(70,86,120,.12)');cx.fillRect(0,0,196,336);
    const slant=storm?.38:.25;
    for(const p of parts){if(p.k!=='drop')continue;if(!low){p.y+=p.v*dt;p.x-=p.v*dt*slant;p.ph+=dt*3}
      if(p.y>330){p.y=-6;p.x=Math.random()*220}if(p.x<-6)p.x=204;
      const x=R(p.x),y=R(p.y);cx.fillStyle=night?(storm?'rgba(170,184,226,.70)':'rgba(176,196,232,.70)'):(storm?'rgba(206,220,244,.85)':'rgba(214,234,250,.9)');
      for(let j=0;j<p.len;j++)cx.fillRect(x-R(j*slant*1.2),y+j,1,1);
      cx.fillStyle=night?'rgba(220,228,250,.8)':'rgba(245,250,255,.95)';cx.fillRect(x,y,1,1);
      if(!low&&y>236&&y<318&&(p.ph|0)%2===0){const gy=Math.min(322,y+6);cx.fillStyle=night?'rgba(190,204,240,.45)':'rgba(226,240,252,.7)';cx.fillRect(x-3,gy,1,1);cx.fillRect(x+2,gy,1,1)}}}
  else if(st==='snow'){for(const p of parts){if(p.k!=='flake')continue;if(!low){p.ph+=dt*(p.near?1.4:1.9);p.y+=p.v*dt;p.x+=Math.sin(p.ph)*p.sw*dt}
      if(p.y>336){p.y=-3;p.x=Math.random()*196}if(p.x<-3)p.x=198;if(p.x>199)p.x=-2;
      const x=R(p.x),y=R(p.y);
      if(p.near){cx.fillStyle=night?'rgba(150,166,214,.55)':'rgba(120,146,196,.55)';cx.fillRect(x-2,y-1,5,3);cx.fillRect(x-1,y-2,3,5);
        cx.fillStyle=night?'#E6EBFF':'#FFFFFF';cx.fillRect(x-1,y,3,1);cx.fillRect(x,y-1,1,3)}
      else{cx.fillStyle=night?'rgba(150,166,214,.45)':'rgba(120,146,196,.45)';cx.fillRect(x-1,y-1,3,3);cx.fillStyle=night?'rgba(226,232,255,.95)':'#FFFFFF';cx.fillRect(x,y,1,1)}}}
  if(shownGround==='snow')drawLogCaps(cx,night);
  // keep cloudless overlays locked to the drifting vista plane
  try{const wrap=host&&host.querySelector('.den-wrap');if(wrap)for(const p of vistaPlanes(wrap)){const d=p.nextElementSibling;if(d&&d.classList.contains('wx-noclouds'))d.style.transform=p.style.transform}}catch(e){}}
function loop(t){const dt=lastT?Math.min(.1,(t-lastT)/1000):1/60;lastT=t;draw(dt);if(anyAlive()&&!lowFx())raf=W.requestAnimationFrame(loop);else raf=0}
function anyAlive(){return !!((el&&el.isConnected)||(sky&&sky.isConnected)||(ground&&ground.isConnected)||(clouds&&clouds.isConnected)||(fogbg&&fogbg.isConnected))}
function stop(){if(raf&&W.cancelAnimationFrame)W.cancelAnimationFrame(raf);raf=0}
function mkCanvas(cls,z){const c=W.document.createElement('canvas');c.className=cls;c.width=196;c.height=336;c.setAttribute('aria-hidden','true');
  c.style.cssText='position:absolute;left:-8px;top:-8px;width:196px;height:336px;z-index:'+z+';pointer-events:none;image-rendering:pixelated';return c}
function fadeIn(node,instant){if(!node)return;if(instant){node.style.opacity='1';return}node.style.opacity='0';node.style.transition='opacity '+FADE_MS+'ms ease';void node.offsetWidth;node.style.opacity='1'}
function fadeOutRemove(node,instant){if(!node)return;if(instant||!node.isConnected){try{node.remove()}catch(e){}return}node.style.transition='opacity '+FADE_MS+'ms ease';node.style.opacity='0';fadeTimers.push(setTimeout(()=>{try{node.remove()}catch(e){}},FADE_MS+60))}

function mountSky(scEl,state,instant){sky=null;const wrap=scEl.querySelector('.den-wrap');if(!wrap||state==='off'||state==='clear'||!SKY[state])return null;
  sky=mkCanvas('wx-sky wx-sky-'+state,state==='cloudy'?1:0);
  const l0=wrap.querySelector('.den-l0'),cl=wrap.querySelector('canvas.wx-layer.wx-cloudy');
  if(cl)cl.after(sky);else if(l0)l0.after(sky);else wrap.appendChild(sky);fadeIn(sky,instant);return sky}

function ensureGroundMasks(cb){const F=planeFiles();if(!F){cb(null);return}const key=F.set+(F.night?'n':'d');if(capMask&&capKey===key){cb(capMask);return}
  groundMask(F,M=>{capMask=M;capKey=key;cb(M)})}

API.mount=function(scEl,opts){if(!scEl||!scEl.querySelector)return null;const S=(W.__echo&&W.__echo.state)||{};const prevState=shownState;cur=current(S,opts&&opts.date);host=scEl;
  const instant=!!(API.instant||(opts&&opts.instant)||prevState==null||lowFx());
  const wrap=scEl.querySelector('.den-wrap');
  const state=cur.state;
  scEl.dataset.weather=state;
  const g=groundFor(state);
  // collect old nodes for crossfade
  const oldSky=[...scEl.querySelectorAll('canvas.wx-sky')],oldFront=[...scEl.querySelectorAll('canvas.wx-layer')],oldClouds=[...scEl.querySelectorAll('canvas.wx-clouds')],oldFog=[...scEl.querySelectorAll('canvas.wx-fogbg')];
  const oldGround=[...scEl.querySelectorAll('canvas.wx-ground')],oldCaps=[...scEl.querySelectorAll('canvas.wx-caps')];
  const sameState=prevState===state&&oldSky.length+oldFront.length>=0;
  stop();
  // front layer
  el=null;
  let host2=scEl,z=5,top=-8;
  const wantFront=state!=='off'&&(state!=='clear'||g==='snow');
  if(state==='cloudy'){if(wrap){host2=wrap;z=1;top=-8-(parseFloat(wrap.style.top||W.getComputedStyle(wrap).top)||0)}}
  if(wantFront&&(state!=='cloudy'||host2!==scEl)){
    el=W.document.createElement('canvas');el.className='wx-layer wx-'+state;el.width=196;el.height=336;el.setAttribute('aria-hidden','true');
    el.style.cssText='position:absolute;left:-8px;top:'+top+'px;width:196px;height:336px;z-index:'+z+';pointer-events:none;image-rendering:pixelated';
    if(host2!==scEl){const l0=host2.querySelector('.den-l0');if(l0&&l0.nextSibling)host2.insertBefore(el,l0.nextSibling);else host2.appendChild(el)}else scEl.appendChild(el);
    fadeIn(el,instant)}
  const newSky=(state!=='off'&&state!=='clear')?mountSky(scEl,state,instant):null;
  sky=newSky;
  // clouds canvas above the vista
  clouds=null;
  const wantClouds=wrap&&['cloudy','rain','storm','snow','fog'].includes(state);
  if(wantClouds){clouds=mkCanvas('wx-clouds wx-clouds-'+state,2);const f1=wrap.querySelector('.den-f1,.den-l1');if(f1)f1.after(clouds);else wrap.appendChild(clouds);fadeIn(clouds,instant);seedClouds(state)}
  fogbg=null;
  if(wrap&&state==='fog'){fogbg=mkCanvas('wx-fogbg',4);const f2=wrap.querySelector('.den-f2,.den-l2');if(f2)f2.after(fogbg);else wrap.appendChild(fogbg);fadeIn(fogbg,instant);seedFog(lowFx())}
  // ground
  const prevGround=shownGround;
  ground=null;caps=null;
  if(wrap&&g&&state!=='off'){
    const f2=wrap.querySelector('.den-f2,.den-l2');
    ground=mkCanvas('wx-ground wx-ground-'+g,4);if(fogbg)fogbg.after(ground);else if(f2)f2.after(ground);else wrap.appendChild(ground);
    if(g==='snow'){caps=mkCanvas('wx-caps',8);const f5=wrap.querySelector('.den-f5,.den-f4,.den-l4')||wrap.querySelector('.den-f3');if(f5)f5.after(caps);else wrap.appendChild(caps)}
    const set=sceneSet();puddles=(PUDDLES[set&&set.set]||PUDDLES.meadow).map((a,i)=>({x:a[0],y:a[1],w:a[2],h:a[3],ph:i*.37,sp:.55+(i%3)*.15}));
    ensureGroundMasks(()=>{});
    if(!(prevGround===g&&!instant&&false)){fadeIn(ground,instant||prevGround===g);if(caps)fadeIn(caps,instant||prevGround===g)}
  }
  shownGround=g&&state!=='off'?g:null;shownState=state;
  // retire old nodes
  const fresh=[sky,el,clouds,fogbg,ground,caps];
  for(const n of [...oldSky,...oldFront,...oldClouds,...oldFog])if(!fresh.includes(n))fadeOutRemove(n,instant);
  for(const n of [...oldGround,...oldCaps])if(!fresh.includes(n))fadeOutRemove(n,instant||prevGround===shownGround);
  if(wrap)syncNoClouds(wrap,!!wantClouds,instant);
  seed(state);lastT=0;draw(1/60);if(!lowFx()&&W.requestAnimationFrame)raf=W.requestAnimationFrame(loop);return el};

API.refresh=function(scEl){const S=(W.__echo&&W.__echo.state)||{},n=current(S);
  const wrap=scEl&&scEl.querySelector('.den-wrap');
  const lost=wrap&&shownState!=null&&((shownState!=='off'&&shownState!=='clear'&&(!sky||!sky.isConnected))||(shownGround&&(!ground||!ground.isConnected))||(['cloudy','rain','storm','snow','fog'].includes(shownState)&&(!clouds||!clouds.isConnected)));
  const g=groundFor(n.state);
  if(!cur||n.state!==cur.state||lost||(g||null)!==(shownGround||null))return API.mount(scEl);return el};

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
