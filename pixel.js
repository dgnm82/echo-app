// Pixel-art runtime (style guide v1): one virtual pixel grid per screen, integer device-pixel scaling,
// 12 fps sprite clock (1 tick = 83 ms), Slyte sprite sheets baked by tools/bake_pixel.py, chirp hook.
(function(){
const W=window, TICK=83, N=48, Img=typeof Image!=='undefined'?Image:function(){};
const PAL0=['mint-teal','violet-rose','sunset-gold','rose-sapphire','teal-gold','sky-periwinkle'];   // seeded pick (existing saves keep their colour)
const PAL=PAL0.concat(['dusk-plum','cocoa-cream','ember-russet','snow-blush','moon-lilac','sunset-gold-solid','mint-teal-solid','sky-periwinkle-solid','violet-rose-solid','rose-sapphire-solid']);   // + origin v0.3 colours (tools/bake_origin_palettes.py)
const POWL0=['lilac-night','sky-teal','plum-blush','mint-aurora','peach-dusk'];
const POWL=POWL0.concat(['crow-dusk','wren-cocoa','robin-ember','dove-mist','sun-finch','mint-aurora-solid','peach-dusk-solid']);   // Whimber: the 5 POWL ramps (guide §6)
const PTWIT=['dusk-plum','moon-lilac','ember-russet','sunset-gold-solid','snow-blush','cocoa-cream','tan-sand','mint-teal-solid','rose-sapphire-solid','violet-rose-solid'];
const LOOKS_FB={
  slyte:{look_base:'fox',look_default:'howling',looks:['fox','dog','wolf','howling','coyote']},
  whimber:{look_base:'owl',look_default:'wingsong',looks:['owl','wingsong','duck','dove','pigeon','crow','eagle','chicken','gull'],games:{style:'sky'}},
  twitchel:{look_base:'cat',look_default:'cat',looks:['cat','lion','tiger','leopard','cheetah','snowleopard','lynx']},
  cloverkin:{look_base:'lamb',look_default:'lamb',looks:['lamb','piglet','highland_cow','pony','goat','bunny','donkey']},
  tidelings:{look_base:'sea_otter',look_default:'sea_otter',looks:['sea_otter','seal','dolphin','sea_turtle','penguin','octopus','seahorse','hermit_crab']},
  glimmerlings:{look_base:'glow_axolotl',look_default:'glow_axolotl',looks:['glow_axolotl','crystal_bat','gem_gecko','crystal_hedgehog','quartz_mole','glow_beetle','opal_snail','lumen_moth']}
};
const FR={idle:[0,1,2,3,4,5],blink:6,ear1:7,ear2:8,tail1:9,tail2:10,happy:11,eat1:12,eat2:13,pet1:14,pet2:15,cur1:16,cur2:17,shy1:18,shy2:19,sl1:20,sl2:21,nap1:22,nap2:23,sad:24,sur:25,think:26,gig:27};
const EXPR={neutral:0,happy:FR.happy,delighted:FR.gig,excited:FR.gig,giggling:FR.gig,love:FR.pet2,proud:FR.happy,eating:FR.eat1,curious:FR.cur1,thinking:FR.think,concentrating:FR.think,shy:FR.shy1,sleepy:FR.sl1,sad:FR.sad,wistful:FR.sad,surprised:FR.sur,sing:FR.happy};
// expression -> looping frame sequence [[column, ticks],...]; loop = index the loop restarts from (guide 9.2 timings)
const F_=FR,SEQ={happy:[[F_.happy,8],[F_.gig,4]],delighted:[[F_.gig,3],[F_.happy,5]],love:[[F_.pet2,6],[F_.pet1,6]],excited:[[F_.gig,2],[F_.happy,2]],
  giggling:[[F_.gig,2],[F_.happy,2]],proud:[[F_.happy,10],[F_.gig,4]],eating:[[F_.eat1,2],[F_.eat2,2],[F_.eat1,2],[F_.eat2,4]],
  curious:[[F_.cur1,2],[F_.cur2,3],[F_.cur1,3],[F_.cur2,2]],thinking:[[F_.think,8],[F_.cur1,4]],concentrating:[[F_.think,10],[F_.blink,2]],
  shy:[[F_.shy1,3],[F_.shy2,3],[F_.shy1,4],[F_.shy2,4]],sleepy:{s:[[F_.sl1,4],[F_.sl1,4],[F_.sl2,4],[F_.nap1,6],[F_.nap2,6]],loop:3},
  sad:[[F_.sad,10],[F_.sl1,4]],wistful:[[F_.sad,8],[F_.sl1,6]],surprised:[[F_.sur,8],[F_.cur1,2]],sing:[[F_.happy,2],[F_.gig,2],[F_.happy,2],[F_.gig,2]]};
// RFRAMES (column arrays) & REACT ([[col, ticks],...]) for one-shot care/game reactions
const RFRAMES={
  happy:[5,6,5,6],
  excited:[7,8,7,8],
  delighted:[7,8,7,8,5,6,7,8],
  sing:[5,6,5,6],
  pet:[F_.pet1,F_.pet2,F_.pet1,F_.pet2],
  eat:[F_.eat1,F_.eat2,F_.eat1,F_.eat2],
  sad:[F_.sad],
  sleepy:[F_.sl1,F_.sl2],
  curious:[F_.cur1,F_.cur2,F_.cur1,F_.cur2]
};
const REACT={eat:[[F_.eat1,2],[F_.eat2,2],[F_.eat1,2],[F_.eat2,2],[F_.happy,4]],pet:[[F_.pet1,2],[F_.pet2,3],[F_.pet1,3],[F_.pet2,4]],
  happy:[[F_.happy,2],[F_.gig,2],[F_.happy,2],[F_.gig,4]],excited:[[F_.gig,2],[F_.happy,2],[F_.gig,2],[F_.happy,2]],
  delighted:[[F_.gig,2],[F_.happy,2],[F_.gig,2],[F_.happy,2],[F_.gig,2],[F_.happy,2]],
  sing:[[F_.happy,2],[F_.gig,2],[F_.happy,2],[F_.gig,2]],
  curious:[[F_.cur1,2],[F_.cur2,3],[F_.cur1,2]],
  sleepy:[[F_.sl1,4],[F_.sl2,6]],sad:[[F_.sad,10]]};
const IDLE_T=[3,2,2,2,2,2];               // guide §9.2 idle loop ticks
function rng(s){let a=s>>>0||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// seeded variation within the guide: palette (6 ramps) + fluff preset (0-3); explicit fluff (0..3) is always honored
function pals(sp){const F=W.FAMILIES,f=F&&F[sp];return f&&f.palettes?[f.palettes,f.palettes]:sp==='twitchel'?[PTWIT,PTWIT]:sp==='whimber'?[POWL,POWL0]:[PAL,PAL0]}
function variant(seed,sp,pal,fluff){
  if(seed&&typeof seed==='object'){if(pal==null)pal=seed.pal;if(fluff==null)fluff=seed.fluff;seed=seed.seed}
  const r=rng((seed||1)^0x9e37),[P,P0]=pals(sp),p=P0[Math.floor(r()*P0.length)],f0=Math.floor(r()*4);
  const f=(fluff!==''&&fluff!=null&&typeof fluff!=='boolean'&&Number.isInteger(+fluff)&&+fluff>=0&&+fluff<=3)?(+fluff):f0;
  return {pal:pal&&P.includes(pal)?pal:p,fluff:f};
}
function stageFromBond(bond){const f=Math.max(0,Math.min(1,(bond||0)/500));return f<.25?1:f<.5?2:f<.75?3:4}
function stageNow(){try{const S=W.__echo&&W.__echo.state;if(!S)return 1;if(S.released)return 4;if(S.releasePath)return 5;return stageFromBond(S.bond)}catch(e){return 1}}
// Families v1 looks: g.look picks px/<sprite>_<look>_<pal>_f<fl>.png when it is a BUILT look (FAMILIES[f].looks) other than
// the family's base look (fox / owl / cat = base sheets). Never strips a valid g.look because of a missing pal argument.
function lookOf(sp,g,pal){
  const F=W.FAMILIES,f=(F&&F[sp])||LOOKS_FB[sp],l=g&&g.look;
  pal=pal||(g&&g.pal)||variant(g&&g.seed,sp,g&&g.pal,g&&g.fluff).pal;
  if(!f||!l||l===f.look_base||!(f.looks||[]).includes(l))return null;
  if(g&&g.pal&&!(pals(sp)[0]||[]).includes(g.pal))return null;
  return l;
}
const MISS={},PRE={};
function probe(url,fb){if(url===fb||MISS[url]!=null)return;MISS[url]=1;const im=new Img();im.onload=()=>{MISS[url]=0};
  im.onerror=()=>{MISS[url]=2;try{document.querySelectorAll('.px-echo').forEach(el=>{for(const k of ['_base']){if(el[k]&&el[k].includes(url))el[k]=el[k].split(url).join(fb)}if(el.style.backgroundImage.includes(url))el.style.backgroundImage=el.style.backgroundImage.split(url).join(fb)})}catch(e){}};im.src=url+'.png'}
function sheetBase(sp,g){const v=variant(g&&g.seed,sp,g&&g.pal,g&&g.fluff),l=lookOf(sp,g,v.pal),fb=`px/${sp}_${v.pal}_f${v.fluff}`,u=l&&MISS[`px/${sp}_${l}_${v.pal}_f${v.fluff}`]!==2?`px/${sp}_${l}_${v.pal}_f${v.fluff}`:fb;if(l)probe(u,fb);return {v,u}}
function sheet(sp,g,st){const {u}=sheetBase(sp,g);return `${u}${st===1?'_light':''}.png`}
function poseSheet(baseSheet,pose){
  const b=String(baseSheet||'');
  if(!pose||pose==='home')return b;
  if(/^(ev|sleep|walk|fly)$/.test(pose)){
    if(/(_f\d+)(?:_(?:light|ev|sleep|walk|fly))?(\.png["'\)]*)$/.test(b))
      return b.replace(/(_f\d+)(?:_(?:light|ev|sleep|walk|fly))?(\.png["'\)]*)$/,'$1_'+pose+'$2');
    return b.replace(/(?:_(?:light|ev|sleep|walk|fly))?(\.png["'\)]*)$/,'_'+pose+'$1');
  }
  return b;
}
function runFrames(sp,g){
  sp=sp||'slyte';g=g||{};
  const F=W.FAMILIES,f=(F&&(F[sp]||(F.of&&F.of(sp))))||LOOKS_FB[sp]||LOOKS_FB.slyte,base=f.look_base||(sp==='whimber'?'owl':sp==='twitchel'?'cat':'fox');
  const PL=pals(sp)[0];const v=variant(g.seed,sp,g.pal,g.fluff);let pal=v.pal;if(!PL.includes(pal))pal=PL[0];
  const lk=lookOf(sp,g,pal)||(g.look&&(f.looks||[]).includes(g.look)?g.look:null)||base;
  const isBase=lk===base;
  const sh=sheet(sp,Object.assign({},g,{pal,fluff:v.fluff}));
  return {pal,look:lk,fluff:v.fluff,pd:`run/${!isBase&&lk?lk+'/':''}${pal}/`,pdLook:`run/${lk}/${pal}/`,fly:poseSheet(sh,'fly'),row:0,sk:'stage4'};
}
function label(sp,g){const F=W.FAMILIES;return String((g&&g.name)||(F&&F[sp]&&F[sp].label)||'').replace(/"/g,'')}
function preloadPose(s,p){
  const pu=poseSheet(s,p);if(!pu||PRE[pu])return pu;PRE[pu]=1;
  const im=new Img();
  if(p==='sleep'){
    const fb=s.replace(/_f\d+(_light)?\.png$/,'_sleep.png');
    im.onerror=()=>{MISS[pu]=2;if(fb!==pu){const im2=new Img();im2.src=fb}};
  }
  im.src=pu;return pu;
}
function echo(sp,g,stage,fly,expr){
  const F=W.FAMILIES,f=(F&&F[sp])||LOOKS_FB[sp],isSky=sp==='whimber'||!!fly||!!(f&&f.games&&f.games.style==='sky'),cls=isSky?'owl':'fox';
  const {u,v}=sheetBase(sp,g),lt=stage===1;stage=stage||stageNow();
  const s=`${u}${lt?'_light':''}.png`,ex=expr||(g&&g.expr)||'neutral';
  preloadPose(s,'ev');preloadPose(s,'sleep');preloadPose(s,isSky?'fly':'walk');
  return `<div class="echo-svg px-echo ${cls}" role="img" aria-label="${label(sp,g)}" data-expr="${ex}" data-stage="${stage}" ${gAttr(lt,v)} style="background-image:url(${s})">${lt?'':AURA_CV}</div>`;
}
function whimber(g,stage,expr){return echo('whimber',g,stage,true,expr)}
function slyte(g,stage,expr){return echo('slyte',g,stage,false,expr)}
// ---- glow v1.1 (handoff/glow_v1.md §2): the Echo keeps its origin colour; bond grows an aura in its OWN colour (G1..G5).
let AURA=null,LASTLV=0;const AURA_CV='<canvas class="aura" width="74" height="65" aria-hidden="true"></canvas>';
try{fetch('px/aura.json').then(r=>r.json()).then(j=>{AURA=j;document.querySelectorAll('.px-echo').forEach(e=>{e._ak=null;auraDraw(e)})}).catch(()=>{})}catch(e){}
function glowLevel(bond,ready){if(ready)return 5;const b=bond||0;return b>=370?4:b>=210?3:b>=70?2:1}
function lowFxNow(){try{const S=W.__echo&&W.__echo.state;return !!(S&&(S.lowfx||S.calm))||!!(W.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){return false}}
function curGlow(){try{return (W.__echo&&W.__echo.glow)?W.__echo.glow():1}catch(e){return 1}}
function gAttr(lt,v){return lt?'data-light="1" data-glow="0"':`data-glow="${curGlow()}" data-pal="${v.pal}" data-fluff="${v.fluff}"`}
const IMG={};function img(u){let i=IMG[u];if(!i){i=IMG[u]=new Img();i.onload=()=>document.querySelectorAll('.px-echo').forEach(e=>{e._ak=null;auraDraw(e)});i.src=u}return i}
function dilate(a,w,h,n){const dist=new Uint8Array(w*h).fill(99);let cur=new Uint8Array(w*h);for(let i=0;i<w*h;i++)if(a[i]){cur[i]=1;dist[i]=0}
  for(let s=1;s<=n;s++){const nx=new Uint8Array(cur);for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(cur[y*w+x])continue;let on=0;
      for(let b=-1;b<=1&&!on;b++)for(let c=-1;c<=1&&!on;c++){if(s%2===0&&b&&c)continue;const X=x+c,Y=y+b;if(X>=0&&Y>=0&&X<w&&Y<h&&cur[Y*w+X])on=1}
      if(on){nx[y*w+x]=1;dist[y*w+x]=s}}cur=nx}return dist}
const hex=c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16),255];
const ACACHE={};
function aura(im,sx,sy,level,pal,o,lowfxArg){
  if(typeof level==='string'&&(typeof pal==='number'||pal==null)){
    const pTmp=level,lvTmp=pal||1;
    o=typeof o==='number'?{phase:lowfxArg?0:(o%2),seed:(W.__echo&&W.__echo.state&&W.__echo.state.g&&W.__echo.state.g.seed)||1}:(o||{});
    level=lvTmp;pal=pTmp;
  }
  o=o||{};if(!AURA||!im||!im.complete||!im.naturalWidth||!level)return null;const sw=o.sw||N,sh=o.sh||N,k=sh/48;
  const L=AURA.levels[level],RO=AURA.roles[pal]||AURA.roles[Object.keys(AURA.roles)[0]],ph=o.phase||0;
  const bands=o.bands||L.bands.map(([w,r,d],i,A)=>[Math.max(1,Math.round(w*k)),r,(level===5&&ph&&i===A.length-1)?6:d]);
  const R=bands.reduce((a,b)=>a+b[0],0),P=o.bands?Math.max(R+1,7):Math.round(13*k),PB=o.bands?Math.max(2,Math.round(P/3)):Math.round(4*k),w=sw+2*P,h=sh+P+PB;
  const key=[im.src,sx,sy,sw,sh,level,pal,ph,o.ring==null?'':o.ring,o.seed||0,o.bands?'s':''].join('|');if(ACACHE[key])return ACACHE[key];
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.drawImage(im,sx,sy,sw,sh,P,P,sw,sh);
  const d0=x.getImageData(0,0,w,h),a=new Uint8Array(w*h);for(let i=0;i<w*h;i++)a[i]=d0.data[i*4+3]?1:0;
  const dist=dilate(a,w,h,R),out=x.createImageData(w,h),D=out.data,col={rim:hex(RO.rim[level-1]),glow:hex(RO.glow)},B4=AURA.bayer4,lim=o.ring==null?R:o.ring;
  for(let y=0;y<h;y++)for(let X=0;X<w;X++){const dd=dist[y*w+X];if(!dd||dd===99||dd>lim)continue;let acc=0;
    for(const [bw,r,den] of bands){acc+=bw;if(dd<=acc){if(B4[y%4][X%4]<den){const q=(y*w+X)*4,cc=col[r];D[q]=cc[0];D[q+1]=cc[1];D[q+2]=cc[2];D[q+3]=255}break}}}
  if(!o.bands&&(o.ring==null||o.ring>=R)){const r=rng((o.seed||1)+level+(ph?2:0)),sp=hex(AURA.spark);
    for(let i=0;i<L.sparkles;i++){const X=2+Math.floor(r()*(w-4)),y=2+Math.floor(r()*(h*.75-2));if(a[y*w+X])continue;const put=(px,py,cc)=>{if(a[py*w+px])return;const q=(py*w+px)*4;D[q]=cc[0];D[q+1]=cc[1];D[q+2]=cc[2];D[q+3]=255};
      put(X,y,sp);if(L.cross&&i%2===0)for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]])put(X+u,y+v,col.rim)}}
  x.putImageData(out,0,0);ACACHE[key]=c;return c}
function auraDraw(el,colOverride,rowOverride,sheetOverride){
  if(!el)return;
  const bgStr=sheetOverride||(el.style&&el.style.backgroundImage)||'';
  const m=/url\("?([^")]+)"?\)/.exec(bgStr);
  const sheetUrl=sheetOverride&&!m?sheetOverride:(m&&m[1])||bgStr;
  const bp=((el.style&&el.style.backgroundPosition)||'0px 0px').split(' ').map(v=>-parseInt(v)||0);
  const sx=colOverride!=null?colOverride*N:(bp[0]||0),sy=rowOverride!=null?rowOverride*N:(bp[1]||0);
  el._auraSheet=sheetUrl;el._auraCol=sx/N;el._auraRow=sy/N;
  el._auraSyncCount=(el._auraSyncCount||0)+1;
  const cv=el.querySelector?el.querySelector(':scope>canvas.aura'):null;if(!cv)return;
  const ds=el.dataset||{},lv=+ds.glow||0,lowfx=lowFxNow();
  if(el._ev&&el._ev.kind==='arrival'||ds.light){if(el._ak!=='none'){cv.getContext('2d').clearRect(0,0,74,65);el._ak='none'}return}
  const R=AURA?AURA.radius[lv]||0:0;if(el._lv==null)el._lv=Math.min(lv,LASTLV||lv);LASTLV=Math.max(LASTLV||0,lv);if(lv>el._lv){el._ring=lowfx?null:(AURA?AURA.radius[el._lv]||0:0);el._lv=lv;el._rk=0}
  if(el._ring!=null&&++el._rk>=2){el._rk=0;el._ring++;if(el._ring>=R)el._ring=null}
  const ph=lv===5&&!lowfx?((Date.now()/3000|0)%2):0;if(!sheetUrl)return;
  const key=[sheetUrl,sx,sy,lv,ph,el._ring].join('|');el._auraKey=key;if(key===el._ak)return;
  const c=aura(img(sheetUrl),sx,sy,lv,ds.pal,{phase:ph,ring:el._ring,seed:(W.__echo&&W.__echo.state&&W.__echo.state.g&&W.__echo.state.g.seed)||1});
  const x=cv.getContext('2d');x.clearRect(0,0,74,65);if(c)x.drawImage(c,0,0);el._ak=c?key:null;
}
const auraSync=auraDraw;
// ---- 12 fps clock: idle loop + random blink / ear flick / tail flick, expression overrides
const EV={arrival:{row:0,t:[1,1,1,1,1,1,1,1,1,1,1,3,2,2,6]},release:{row:1,t:[3,2,1,1,1,1,1,2,1,1,2,3,3]}};
function event(el,kind,cb){if(!el)return;const e=EV[kind];if(el.dataset&&el.dataset.light){el.style.backgroundImage=el.style.backgroundImage.replace('_light.png','.png');delete el.dataset.light;el._base=null}if(!el._base)el._base=el.style.backgroundImage;
  el._ev={kind,row:e.row,t:e.t,i:0,k:0,cb};el.style.backgroundImage=poseSheet(el._base,'ev');evStep(el)}
function evStep(el){const v=el._ev;el.style.backgroundPosition=`${-v.i*N}px ${-v.row*N}px`;el._col='ev'+v.row+':'+v.i;auraSync(el,v.i,v.row);
  if(++v.k>=v.t[v.i]){v.k=0;v.i++;if(v.i>=v.t.length){el._ev=null;if(v.kind==='release'){el.style.visibility='hidden'}else{el.style.backgroundImage=el._base;auraSync(el,0,0)}
    try{v.cb&&v.cb()}catch(e){console.error(e)}}}}
function step(el){if(!el)return;if(el._ev)return evStep(el);if(el._sleep)return sleepStep(el);if(el._wake)return wakeStep(el);if(el._walk)return walkStep(el);if(el._fly)return flyStep(el);if(el._dance){if(Date.now()>el._dance.until)danceStop(el);else return danceStep(el)}
  const ds=el.dataset||{},st=+ds.stage||1;
  const attrEx=(el.getAttribute&&el.getAttribute('data-expr'))||ds.expr;
  if(el._expr===undefined)el._expr=attrEx||'neutral';
  else if(attrEx)el._expr=attrEx;
  const ex=el._expr||'neutral';
  let s=el._s;
  if(!s){s=el._s={i:0,hold:0,q:[],nb:rand(24,72),ne:rand(48,108),nt:rand(60,120),t:0}}
  s.t++;let col;
  if(s.nq==null)s.nq=rand(T2.qMin,T2.qMax);
  if(--s.nq<=0){s.nq=rand(T2.qMin,T2.qMax);if(!s.q.length&&t2QuirkOk(el)){s.q.push(...T2.quirk.map(x=>x.slice()));el.dataset.t2quirk=String((+el.dataset.t2quirk||0)+1)}}
  if(s.ex!==ex){s.ex=ex;s.si=0;s.sh=0}
  const sq=SEQ[ex];
  if(s.q.length){const [c,n]=s.q[0];col=c;if(--s.q[0][1]<=0)s.q.shift()}
  else if(sq){const L=sq.s||sq,lp=sq.loop||0;col=L[s.si][0];if(++s.sh>=L[s.si][1]){s.sh=0;s.si++;if(s.si>=L.length)s.si=lp}}
  else if(ex&&ex!=='neutral'&&EXPR[ex]!=null){col=EXPR[ex]}
  else{ const sleepy=ds.sleepy==='1';
        if(--s.nb<=0){const b=el.classList&&el.classList.contains('owl')&&(s.alt=!s.alt)?FR.think:FR.blink;
          if(sleepy)s.q.push([FR.blink,6],[FR.sl1,3]);
          else if(Math.random()<.15)s.q.push([FR.blink,2],[FR.idle[0],2],[FR.blink,2]);
          else s.q.push([b,2]);s.nb=rand(24,72)}
        if(--s.ne<=0){s.q.push([FR.ear1,2],[FR.ear2,2]);s.ne=rand(48,108)}
        if(--s.nt<=0){s.q.push([FR.tail1,2],[FR.tail2,2],[FR.tail1,1]);s.nt=rand(60,120)}
        if(++s.hold>=IDLE_T[s.i]*(sleepy?1.4:1)){s.hold=0;s.i=(s.i+1)%6}col=FR.idle[s.i]}
  if(ds.light&&(!ex||ex==='neutral'))col=FR.idle[s.i];
  el.style.backgroundPosition=`${-col*N}px 0px`;el._col=col;auraSync(el,col,0);if(el._pinFeet)el._pinFeet()}
const rand=(a,b)=>a+Math.floor(Math.random()*(b-a));
// ---- Tier 2 (Dec 22): family idle quirks + dance-to-the-beat frames baked by tools/bake_tier2.py as appended home-sheet columns 28..33
// (28..31 family quirk: Purrlings biscuits, Wingsongs head tilt, Howlings tail chase; 32 paws/wings up + happy eyes, 33 swaying happy).
const T2={quirk:[[28,3],[29,3],[28,2],[29,3],[30,3],[31,3],[30,2],[31,3]],qMin:110,qMax:210,danceUp:[[32,2],[33,2]],danceSway:[[33,2],[32,2]]};
function t2HomeSheet(el){const b=el.style.backgroundImage||'';return /_f\d\.png/.test(b)&&!/_light\.png/.test(b)}
function t2QuirkOk(el){if(lowFxNow()||!t2HomeSheet(el))return false;const cr=el.parentElement;if(!cr||cr.id!=='cr'||!el.closest('#sc'))return false;
  if(cr.classList.contains('lvmoving')||cr.classList.contains('asleep'))return false;return ['neutral','curious','ok'].includes(el._expr||'neutral')}
// dance: called on each beat by Jam Pad / Band Jam / Duet. Up on the beat, sway between beats; stops by itself shortly after the last beat.
function dance(target,beat){
  const els=typeof target==='string'?[...document.querySelectorAll(target)]:(target&&target.length!=null&&!target.style?[...target]:[target]);
  for(const el of els){if(!el||el._ev||el._sleep||el._wake||el._walk||el._fly||lowFxNow()||!t2HomeSheet(el))continue;
    const first=!el._dance;el._dance={b:beat==null?((el._dance?el._dance.b+1:0)):beat,k:0,until:Date.now()+2600};
    if(first){el.classList.add('t2dance');if(el._s)el._s.q=[]}
    clearTimeout(el._danceT);el._danceT=setTimeout(()=>danceStop(el),2700)}
}
function danceStop(el){if(!el||!el._dance)return;el._dance=null;el.classList.remove('t2dance','t2up','t2sway');if(el._s)el._s.q=[]}
function danceStep(el){const d=el._dance,up=(d.b%2)===0,seq=up?T2.danceUp:T2.danceSway;
  const col=seq[Math.floor(d.k/2)%2][0];d.k++;el.style.backgroundPosition=`${-col*N}px 0px`;el._col='t2d'+col;auraSync(el,col,0);
  el.classList.toggle('t2up',up);el.classList.toggle('t2sway',!up)}
setInterval(()=>document.querySelectorAll('.px-echo').forEach(step),TICK);
// ---- integer scaling: 180x320 virtual phone screen (the CORE: every tap target and UI lives here), largest whole device-pixel multiple.
// Phone graphics (Dec 13): the core sits centred in the safe area when it fits (notch / home indicator), and the bars around it are
// filled by the BLEED: the same scene background layers drawn at the same whole-number scale, real overhang art first, then mirrored
// outward (sky up, ground down, sides out). The bleed is decoration only (pointer-events:none, behind the core).
const VW=180,VH=320;
function fit(){const sc=document.getElementById('screen');if(!sc)return;const d=W.devicePixelRatio||1,R=document.documentElement.style,ins=safeInsets();
  // the screen is the whole SAFE rect: k = largest whole device-pixel multiple at which the 180x320 core fits it; any rows left over (tall phones, iPads)
  // become EXT extra virtual rows. In stretch mode (screens with a header) the header sits on the real top edge, the dock / controls on the real bottom edge,
  // and the scene (kept at its designed size, so every tap target keeps its size) sits between them; the EXT rows between header and scene are scene art (the bleed).
  const aw=innerWidth-ins.l-ins.r,ah=innerHeight-ins.t-ins.b,k=Math.max(1,Math.floor(Math.min(aw*d/VW,ah*d/VH)));
  // Games fill the phone's width: the whole-number scale leaves narrow side bars that the bleed paints as flat row colours (smeared edges).
  // While a game (#gs) is up, scale so the 180 px core spans the full width, as long as the 320 px core still fits the height (tablets keep the bars).
  let s=k/d;const gw=innerWidth/VW;GS=!!document.getElementById('gs');GF=!!document.getElementById('gs')&&gw>s&&innerHeight/gw>=VH;if(GF)s=gw;
  const E=Math.max(0,Math.min(EXT_MAX,Math.floor(ah/s)-VH)),cw=VW*s,ch=(VH+E)*s;
  const x=Math.round((ins.l+(aw-cw)/2)*d)/d,y=Math.round((ins.t+(ah-ch)/2)*d)/d;
  sc.style.height=(VH+E)+'px';sc.style.transform=`translate(${x}px,${y}px) scale(${s})`;sc.dataset.k=k;R.setProperty('--px-k',k);R.setProperty('--px-ext',E+'px');R.setProperty('--px-off',(E>>1)+'px');BL.e=E;stretchSet();
  // the part of each safe-area inset that still falls inside the screen, in virtual px (0 unless the core could not fit the safe rect)
  const o=(v,g)=>Math.max(0,Math.ceil((v-g)/s))+'px';
  R.setProperty('--px-safe-t',o(ins.t,y));R.setProperty('--px-safe-b',o(ins.b,innerHeight-y-ch));R.setProperty('--px-safe-l',o(ins.l,x));R.setProperty('--px-safe-r',o(ins.r,innerWidth-x-cw));
  bleedFit(x,y,s,d,k)}
const EXT_MAX=120;let GF=false,GS=false;
// a game starts / ends without a resize: re-fit when #gs appears or goes away
if(typeof MutationObserver!=='undefined'&&typeof document!=='undefined')new MutationObserver(()=>{if(!!document.getElementById('gs')!==GS)fit()}).observe(document.documentElement,{childList:true,subtree:true});
// stretch mode: the screen has a header (.top) -> header pinned top, dock/controls pinned bottom, scene between. Others (title, onboarding panels): the 180x320 art is centred.
function stretchSet(){const sc=document.getElementById('screen'),app=document.getElementById('app');if(!sc||!app)return;
  const on=BL.e>0&&[].some.call(app.children,c=>c.classList&&c.classList.contains('top'));if(sc.classList.contains('stretch')!==on){sc.classList.toggle('stretch',on);bleedSoon(0)}}
function safeInsets(){try{let p=document.getElementById('pxsafe');if(!p){p=document.createElement('div');p.id='pxsafe';
  p.style.cssText='position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';document.body.appendChild(p)}
  const c=getComputedStyle(p),f=v=>parseFloat(v)||0;return {t:f(c.paddingTop),r:f(c.paddingRight),b:f(c.paddingBottom),l:f(c.paddingLeft)}}catch(e){return {t:0,r:0,b:0,l:0}}}
function safeBottom(){return safeInsets().b}
// ---- the bleed: an extended virtual screen (EW x EH >= 180x320) on one pixel canvas, same k, same pixel grid as the core
const BL={ext:null,x:0,y:0,s:1,ox:0,oy:0,ew:VW,eh:VH,e:0,img:{},t:0,sig:''};
function bleedFit(x,y,s,d,k){let c=document.getElementById('pxbleed');if(!c){c=document.createElement('canvas');c.id='pxbleed';c.setAttribute('aria-hidden','true');document.body.insertBefore(c,document.body.firstChild)}
  const ox=Math.ceil(x/s),oy=Math.ceil(y/s),ew=ox+VW+Math.ceil((innerWidth-x-VW*s)/s),eh=oy+VH+BL.e+Math.ceil((innerHeight-y-(VH+BL.e)*s)/s);
  Object.assign(BL,{x,y,s,ox,oy,ew,eh});c.width=ew;c.height=eh;c.style.width=ew+'px';c.style.height=eh+'px';
  c.style.transform=`translate(${x-ox*s}px,${y-oy*s}px) scale(${s})`;document.documentElement.style.setProperty('--px-vw',ew);document.documentElement.style.setProperty('--px-vh',eh);
  BL.sig='';bleedSoon(0);buSync()}
function bleedSoon(ms){if(ms==null&&BL.t)return;clearTimeout(BL.t);BL.t=setTimeout(()=>{BL.t=0;bleedDraw()},ms==null?150:ms)}   // throttled: busy games still get redrawn
function bleedImg(u){let i=BL.img[u];if(!i){i=BL.img[u]=new Image();i.onload=()=>{BL.sig='';bleedSoon()};i.src=u}return i.complete&&i.naturalWidth?i:null}
// full-width background layers of the current scene (not UI, not sprites, not canvases), in paint order
function bleedLayers(){const sc=document.getElementById('screen'),app=document.getElementById('app');if(!sc||!app)return [];const sr=sc.getBoundingClientRect(),s=BL.s,L=[];
  [...app.querySelectorAll('*'),...sc.querySelectorAll(':scope>canvas.bondup')].forEach(e=>{if(e.closest('.book,.full,.top,.dock,.choices'))return;const cv=e.tagName==='CANVAS';if(cv&&(e.matches('.den-motes,.wx-layer,.wx-sky,.wx-clouds,.wx-fogbg,.wx-ground,.wx-caps,.g3season,[class*=mfx]')||!e.width))return;   // weather particles (rain/snow/fog/storm), the weather sky wash (.wx-sky) and the pass-3 seasonal atmosphere canvas (.g3season) are overlays, not the scene background: they must not switch the bleed to flat mode
    const r=e.getBoundingClientRect();if(r.width<sr.width*.9||r.height<sr.height*(cv?.5:.25))return;
    const c=getComputedStyle(e),tint=e.classList.contains('den-tint');if(c.visibility==='hidden'||c.display==='none'||+c.opacity===0||(!cv&&!tint&&c.backgroundImage==='none'))return;
    L.push({cv:cv?(e._bars||e):null,tint:tint?c.backgroundColor:null,fg:e.classList.contains('den-l4'),ext:e.id==='sc'||!!e.closest('#sc'),x:(r.left-sr.left)/s,y:(r.top-sr.top)/s,w:r.width/s,h:r.height/s,bi:c.backgroundImage,bs:c.backgroundSize,bp:c.backgroundPosition,bc:c.backgroundColor,op:+c.opacity,node:e})});return L}
// L4 foreground corner canopies are overhangs cut by the top edge of the 180x320 art. On short screens that edge hides behind the header, so they read as
// canopy hanging in from above. On tall screens the den top (8px above the wrap, which starts 57px above #sc) drops below the header, and the overhangs show
// whole as leafy chunks floating in the top corners, apart from the trees. Then leave them out (the DOM plane is clipped the same way, pixel.css .px-l4cut).
const L4CUT={on:false,rows:26};
function l4CutSync(){const w=document.querySelector('.den-wrap'),hd=document.querySelector('#screen .top');let on=false;
  if(w&&hd&&w.querySelector('.den-l4')){const wr=w.getBoundingClientRect(),s=wr.width/180;on=wr.top>=hd.getBoundingClientRect().bottom-0.5}
  if(on!==L4CUT.on){L4CUT.on=on;document.documentElement.classList.toggle('px-l4cut',on);BL.sig=''}}
function l4Crop(g,im,dx,dy,dw,dh){const cut=Math.round(L4CUT.rows*dh/im.naturalHeight);if(cut<dh)g.drawImage(im,0,L4CUT.rows,im.naturalWidth,im.naturalHeight-L4CUT.rows,dx,dy+cut,dw,dh-cut)}
// The home scene's art is cut flat at its top edge (corner canopies, the tall trunk, the sky bands). On tall phones the extra rows expose that edge, so each cut
// column is continued upward: the sky repeats its top band, a canopy keeps its silhouette and leaf texture, a trunk keeps its bark. Procedural: the art files are not touched.
// Per column: tile the first P opaque rows (P even, so a dither keeps its parity) that are free of a strong edge (so a cloud or a canopy edge is never repeated).
function bleedTopExt(g,im,dx,dy,dw,dh){if(dy<=0)return;const key=im.src+'|'+dw+'x'+dh+'|'+dy,E=BL.ext||(BL.ext={});let b=E[key];
  if(!b){const SC=Math.min(dh,64),t=document.createElement('canvas');t.width=dw;t.height=SC;const tg=t.getContext('2d');tg.imageSmoothingEnabled=false;tg.drawImage(im,0,0,dw,dh);const D=tg.getImageData(0,0,dw,SC).data;
    const hh=dy+8,out=new ImageData(dw,hh),O=out.data,lum=i=>(D[i]*3+D[i+1]*6+D[i+2])/10;
    for(let x=0;x<dw;x++){let r0=0;while(r0<8&&!D[(r0*dw+x)*4+3])r0++;if(r0>=8)continue;let run=0;while(r0+run<SC&&D[((r0+run)*dw+x)*4+3])run++;
      const maxP=run>=48?24:Math.min(24,Math.floor(run*.6));let P=1,lo=1e9,hi=-1;for(let p=0;p<maxP;p++){const v=lum(((r0+p)*dw+x)*4);lo=Math.min(lo,v);hi=Math.max(hi,v);if(hi-lo>70)break;P=p+1}
      if(P>2&&(P&1))P--;
      for(let j=1;j<=dy+r0;j++){const sr=r0+(P-1-((j-1)%P)),si=(sr*dw+x)*4,di=((dy+r0-j)*dw+x)*4;O[di]=D[si];O[di+1]=D[si+1];O[di+2]=D[si+2];O[di+3]=D[si+3]}}
    b=document.createElement('canvas');b.width=dw;b.height=hh;b.getContext('2d').putImageData(out,0,0);E[key]=b}
  g.drawImage(b,dx,0)}
function bleedPaint(g,l){const X=BL.ox+l.x,Y=BL.oy+l.y;g.globalAlpha=l.op;
  if(l.tint){g.globalAlpha=1;return true}   // the time-of-day tint is laid over the finished picture (bleedDraw), so the extra rows match the den
  if(l.cv){try{g.drawImage(l.cv,Math.round(X),Math.round(Y),Math.round(l.w),Math.round(l.h))}catch(e){}g.globalAlpha=1;return true}   // a game's own canvas (Catch/Run/Stack sky + ground)
  if(l.bc&&l.bc!=='rgba(0, 0, 0, 0)'&&l.bc!=='transparent'){g.fillStyle=l.bc;g.fillRect(Math.round(X),Math.round(Y),Math.round(l.w),Math.round(l.h))}
  if(/^linear-gradient/.test(l.bi)){const st=[...l.bi.matchAll(/(rgba?\([^)]*\))\s*([\d.]+)(%|px)?/g)];if(st.length&&!/deg|to (left|right|top)/.test(l.bi)){
      const gr=g.createLinearGradient(0,Y,0,Y+l.h);st.forEach(m=>{const v=m[3]==='px'?(+m[2])/l.h:(+m[2])/100;gr.addColorStop(Math.min(1,Math.max(0,v)),m[1])});g.fillStyle=gr;g.fillRect(Math.round(X),Math.round(Y),Math.round(l.w),Math.round(l.h))}
    g.globalAlpha=1;return true}
  const us=[...l.bi.matchAll(/url\("?([^")]+)"?\)/g)].map(m=>m[1]).reverse(),sz=l.bs.split(','),ps=l.bp.split(',');let ok=true;
  us.forEach((u,i)=>{const im=bleedImg(u);if(!im){ok=false;return}const j=us.length-1-i,S=(sz[j]||sz[0]).trim(),P=(ps[j]||ps[0]).trim().split(/\s+/);
    let w=im.naturalWidth,h=im.naturalHeight;const a=S.split(/\s+/);
    if(S==='cover'||S==='contain'){const f=(S==='cover'?Math.max:Math.min)(l.w/w,l.h/h);w*=f;h*=f}
    else if(S!=='auto'&&S!=='auto auto'){const dim=(v,full,nat,other)=>v==='auto'?null:/%$/.test(v)?full*parseFloat(v)/100:parseFloat(v);const W2=dim(a[0],l.w),H2=dim(a[1]||'auto',l.h);
      if(W2!=null&&H2!=null){w=W2;h=H2}else if(W2!=null){h=h*W2/w;w=W2}else if(H2!=null){w=w*H2/h;h=H2}}
    const pos=(v,free)=>/%$/.test(v||'0%')?free*parseFloat(v||'0')/100:parseFloat(v)||0;
    const dx=Math.round(X+pos(P[0],l.w-w)),dy=Math.round(Y+pos(P[1]||'50%',l.h-h));
    // Scenery planes drift sideways by up to 3 art px. The bleed copies that shift, so a plane edge can pull away
    // from the layer behind it and leave a vertical seam in the side margin: page plum where nothing was painted
    // (the dark line), or the sky/snow/water behind showing through a cliff (the pale line). Paint the same plane
    // once at its resting position (left:-8px) first, then the shifted copy on top, so the union covers both edges.
    if(l.node&&l.node.classList&&l.node.classList.contains('den-plane')){const dw=Math.round(w),dh=Math.round(h),bx=Math.round(BL.ox-8);
      if(bx!==dx)g.drawImage(im,bx,dy,dw,dh)}
    if(l.fg&&L4CUT.on){l4Crop(g,im,dx,dy,Math.round(w),Math.round(h))}else{g.drawImage(im,dx,dy,Math.round(w),Math.round(h));if(l.ext)bleedTopExt(g,im,dx,dy,Math.round(w),Math.round(h))}});
g.globalAlpha=1;return ok}
// Weather visual upgrade (Dec 28): #sc clips its children, so the den sky above #sc and the side margins are the bleed picture.
// Paint the weather sky wash (canvas.wx-sky, lined up with the den planes) onto the bleed too, continuing its top row upward and its
// side columns outward, so a foggy / rainy sky reaches the top of a tall phone instead of stopping at a sunny band.
function wxBleedSig(){const k=document.querySelector('canvas.wx-sky'),f=document.querySelector('#sc>canvas.wx-layer'),gd=document.querySelector('.den-wrap canvas.wx-ground,.den-wrap canvas.wx-clouds,.den-wrap .wx-noclouds');if(!k&&!f&&!gd)return '';
  const r=(k||f||document.querySelector('.den-wrap canvas.wx-ground,.den-wrap canvas.wx-clouds')||document.body).getBoundingClientRect(),tick=(f||document.querySelector('.den-wrap canvas.wx-ground,.den-wrap canvas.wx-clouds,.den-wrap .wx-noclouds'))?Math.floor(Date.now()/450):0;   // front weather drifts, so the margin copy refreshes a few times a second
  return '|wx'+(k?k.className:'')+','+(f?f.className:'')+','+Math.round(r.top)+','+Math.round(r.left)+','+tick}
// The sky wash is painted in its own place in the layer order (right above L0), never over the finished picture: the den planes are
// 196 px wide, so the left tree reaches into the side margins, and a wash laid over the finished bleed drew a tinted strip across its canopy.
function wxBleedSky(g,E){const sc=document.getElementById('screen'),k=document.querySelector('canvas.wx-sky');if(!sc||!k)return;const sr=sc.getBoundingClientRect(),s=E.s||1;
  const r=k.getBoundingClientRect(),x=Math.round(E.ox+(r.left-sr.left)/s),y=Math.round(E.oy+(r.top-sr.top)/s),w=Math.round(r.width/s),h=Math.round(r.height/s);
  if(!(w>0&&h>0))return;try{g.drawImage(k,x,y,w,h)}catch(e){return}
  if(y>0)g.drawImage(k,0,0,k.width,1,x,0,w,y);
  if(x>0)g.drawImage(k,0,0,1,k.height,0,y,x,h);
  if(x+w<E.ew)g.drawImage(k,k.width-1,0,1,k.height,x+w,y,E.ew-x-w,h);
  if(y>0&&x>0)g.drawImage(k,0,0,1,1,0,0,x,y);
  if(y>0&&x+w<E.ew)g.drawImage(k,k.width-1,0,1,1,x+w,0,E.ew-x-w,y)}
function wxBleedPaint(g,E){const sc=document.getElementById('screen');if(!sc)return;const sr=sc.getBoundingClientRect(),s=E.s||1;
  const put=(k,extend)=>{const r=k.getBoundingClientRect(),x=Math.round(E.ox+(r.left-sr.left)/s),y=Math.round(E.oy+(r.top-sr.top)/s),w=Math.round(r.width/s),h=Math.round(r.height/s);
    if(!(w>0&&h>0))return;try{g.drawImage(k,x,y,w,h)}catch(e){return}
    if(!extend)return;
    if(y>0)g.drawImage(k,0,0,k.width,1,x,0,w,y);
    if(x>0)g.drawImage(k,0,0,1,k.height,0,y,x,h);
    if(x+w<E.ew)g.drawImage(k,k.width-1,0,1,k.height,x+w,y,E.ew-x-w,h);
    if(y>0&&x>0)g.drawImage(k,0,0,1,1,0,0,x,y);
    if(y>0&&x+w<E.ew)g.drawImage(k,k.width-1,0,1,1,x+w,0,E.ew-x-w,y)};
  // Front weather (fog haze + banks, rain/storm dim) is clipped by #sc, so the narrow side margins stayed brighter than the meadow.
  // Copy that front canvas onto the bleed, then restore the bleed inside #sc so only the margins (and anything the front canvas covers outside #sc) change.
  const f=document.querySelector('#sc>canvas.wx-layer');if(!f)return;
  const core=document.getElementById('sc')||sc,cr=core.getBoundingClientRect();
  const cx=Math.round(E.ox+(cr.left-sr.left)/s),cy=Math.round(E.oy+(cr.top-sr.top)/s),cw=Math.round(cr.width/s),ch=Math.round(cr.height/s);
  const keep=document.createElement('canvas');keep.width=E.ew;keep.height=E.eh;keep.getContext('2d').drawImage(g.canvas,0,0);
  put(f,false);   // never stretch the front canvas: its top row holds raindrops / flakes, and repeating them upward draws streaks
  if(cw>0&&ch>0)g.drawImage(keep,cx,cy,cw,ch,cx,cy,cw,ch)}
// Second weather pass: the crafted clouds, fog veil, ground puddles / snow and snow caps are canvases inside the den (kept out of
// bleedLayers so they never switch the bleed to flat mode). Each is painted right before the first layer that follows it in the DOM,
// and its edge columns continue into the side margins, so the margins match the den (clouds behind the trees, snow behind the trunks).
let WXD=[],WXDONE=null;
function wxBleedDenBefore(g,E,node){if(!WXD.length)return;const sc=document.getElementById('screen'),sr=sc.getBoundingClientRect(),s=E.s||1;
  for(const k of WXD){if(WXDONE.has(k))continue;if(node&&!(k.compareDocumentPosition(node)&4))continue;WXDONE.add(k);
    const op=+getComputedStyle(k).opacity;if(!(op>0))continue;const r=k.getBoundingClientRect(),x=Math.round(E.ox+(r.left-sr.left)/s),y=Math.round(E.oy+(r.top-sr.top)/s),w=Math.round(r.width/s),h=Math.round(r.height/s);
    if(!(w>0&&h>0))continue;g.globalAlpha=op;try{g.drawImage(k,x,y,w,h);
      if(x>0)g.drawImage(k,0,0,1,k.height,0,y,x,h);
      if(x+w<E.ew)g.drawImage(k,k.width-1,0,1,k.height,x+w,y,E.ew-x-w,h)}catch(e){}g.globalAlpha=1}}
// Drift can leave a transparent vertical gap in the bleed (the page plum shows through) between the mirrored margin and the scenery.
// Fill any transparent run that has painted pixels on both sides of the same row. Runs that reach the canvas edge are left alone.
function bleedFillGaps(g,E){const im=g.getImageData(0,0,E.ew,E.eh),D=im.data,W=E.ew,H=E.eh;let changed=false;
  const A=(x,y)=>D[(y*W+x)*4+3]>=250;
  for(let y=0;y<H;y++){let x=0;while(x<W){if(A(x,y)){x++;continue}const x0=x;while(x<W&&!A(x,y))x++;const x1=x-1;
    if(x0>0&&x<W){const si=(y*W+x0-1)*4;for(let k=x0;k<=x1;k++){const di=(y*W+k)*4;D[di]=D[si];D[di+1]=D[si+1];D[di+2]=D[si+2];D[di+3]=255}changed=true}}}
  if(changed)g.putImageData(im,0,0)}
function bleedDraw(){const c=document.getElementById('pxbleed');if(!c||document.hidden)return;l4CutSync();bleedStrips();const L=bleedLayers(),sig=JSON.stringify(L.map(l=>[l.cv?'cv'+Math.floor(Date.now()/1900):0,l.bi,l.bs,l.bp,l.bc,Math.round(l.x),Math.round(l.y),Math.round(l.w),Math.round(l.h)]))+BL.e+BL.ew+'x'+BL.eh+wxBleedSig();
  if(sig===BL.sig)return;const g=c.getContext('2d'),E=BL;g.imageSmoothingEnabled=false;g.clearRect(0,0,E.ew,E.eh);let ok=true;const wk=document.querySelector('canvas.wx-sky');let wkDone=false;WXD=[...document.querySelectorAll('.den-wrap canvas.wx-clouds,.den-wrap canvas.wx-fogbg,.den-wrap canvas.wx-ground,.den-wrap canvas.wx-caps')];WXDONE=new Set();   // the sky wash sits right above the L0 sky, under the vista, trees and props
  L.forEach(l=>{wxBleedDenBefore(g,E,l.node);if(wk&&!wkDone&&l.node&&(wk.compareDocumentPosition(l.node)&4)){wkDone=true;wxBleedSky(g,E,true)}if(!bleedPaint(g,l))ok=false});if(wk&&!wkDone)wxBleedSky(g,E,true);wxBleedDenBefore(g,E,null);if(ok)BL.sig=sig;
  // Stack/Catch paint their sky on the first animation frame, after the bleed has already copied the new canvas.
  // That first copy is still transparent, so the dusk .bg (#7A5592) shows through and its top row is repeated into the
  // tall-phone gap between the header and #gs: a solid purple band above the sky. Canvas pixels are not part of the
  // signature, so the bleed kept that band until the next ~2s refresh. If a game canvas is still transparent at the top,
  // drop the signature and redraw shortly, once the game has painted its sky.
  if(L.some(l=>{if(!l.cv||!l.cv.getContext)return false;try{return l.cv.getContext('2d').getImageData((l.cv.width/2)|0,0,1,1).data[3]<250}catch(e){return false}})){BL.sig='';if(!BL.blankT){BL.blankT=setTimeout(()=>{BL.blankT=0;bleedSoon(0)},40)}}
  if(!L.length)return;
  // content box: first/last painted row & column through the screen's middle, then extend outward to the canvas edges
  const D=g.getImageData(0,0,E.ew,E.eh).data,A=(x,y)=>D[(y*E.ew+x)*4+3]>0,mx=E.ox+(VW>>1),my=E.oy+((VH+E.e)>>1);
  let T=0,B=E.eh-1,Lf=0,Rt=E.ew-1;while(T<E.eh-1&&!A(mx,T))T++;while(B>T&&!A(mx,B))B--;while(Lf<E.ew-1&&!A(Lf,my))Lf++;while(Rt>Lf&&!A(Rt,my))Rt--;
  const t=document.createElement('canvas');t.width=E.ew;t.height=E.eh;const tg=t.getContext('2d');tg.drawImage(c,0,0);
  const flat=L.some(l=>l.cv||/^linear-gradient/.test(l.bi)),tint=()=>{const q=L.find(l=>l.tint);if(q&&!L.some(l=>l.cv&&l.cv.isBars)){g.globalAlpha=1;g.fillStyle=q.tint;g.fillRect(0,0,E.ew,E.eh)}};
  if(flat){
    // Game canvases / gradient skies: the bars follow the scene's own vertical gradient. Above the picture: its top row repeated upward; below: its bottom row downward
    // (inside the core columns). The side bars take each row's MEDIAN colour over the middle of the picture (so a prop or the Echo sprite is never copied into a bar), and
    // a dark band that sits between two stretches of sky (a treeline row) is bridged, so the bars read sky above and ground below with no band in the middle.
    const cvs=L.filter(l=>l.cv);if(cvs.length){T=Math.max(0,Math.round(E.oy+Math.min(...cvs.map(l=>l.y))));B=Math.min(E.eh-1,Math.round(E.oy+Math.max(...cvs.map(l=>l.y+l.h)))-1)}
    const x0=E.ox,x1=E.ox+VW,H=B-T+1,at=(x,y)=>(y*E.ew+x)*4,lum=c=>(c[0]*3+c[1]*6+c[2])/10,M=[];
    for(let y=T;y<=B;y++){const c=[0,1,2].map(j=>{const a=[];for(let x=x0+20;x<x1-20;x++)if(D[at(x,y)+3])a.push(D[at(x,y)+j]);a.sort((p,q)=>p-q);return a.length?a[a.length>>1]:0});M.push(c)}
    const L0=lum(M[Math.min(2,H-1)]);
    for(let y=0;y<H;){if(lum(M[y])<L0*.7){let z=y;while(z<H&&lum(M[z])<L0*.7)z++;
        if(y>0&&z<H&&lum(M[y-1])>=L0*.88&&lum(M[z])>=L0*.88){for(let q=y;q<z;q++){const f=(q-y+1)/(z-y+1);M[q]=[0,1,2].map(j=>Math.round(M[y-1][j]*(1-f)+M[z][j]*f))}}y=z}else y++}
    const G=M.map(c=>`rgb(${c[0]},${c[1]},${c[2]})`);
    if(T>0)g.drawImage(t,x0,T,VW,1,x0,0,VW,T);if(B<E.eh-1){g.fillStyle=G[H-1];g.fillRect(x0,B+1,VW,E.eh-1-B)}   // below the picture: its ground colour (a replicated flower row would streak)
    for(let y=0;y<E.eh;y++){g.fillStyle=G[Math.min(H-1,Math.max(0,y-T))];g.fillRect(0,y,x0,1);g.fillRect(x1,y,E.ew-x1,1)}
    tint();wxBleedPaint(g,E);bleedFillGaps(g,E);return}
  // art scenes: mirror outward (sky up, ground down, sides out)
  const mir=(vert)=>{tg.clearRect(0,0,E.ew,E.eh);tg.drawImage(c,0,0);
    if(vert){for(let y=T-1,i=0;y>=0;y--,i++)g.drawImage(t,0,T+(i%(B-T+1)),E.ew,1,0,y,E.ew,1);
      // Wave 3 (Dec 20): while a choice panel lifts the home scene (chipLift), the gap below the lifted scene is deep, and mirroring the
      // whole picture downward brought the trees and sky back as a vertical repeat behind the panel. Below a lifted scene, continue only
      // the bottom ground band (ping-pong over its last rows), so the grass just carries on.
      const lift=(document.getElementById('sc')||{dataset:{}}).dataset.lift|0,band=Math.min(12,B-T+1);
      for(let y=B+1,i=0;y<E.eh;y++,i++){const k=i%(2*band),src=lift>0?B-(k<band?k:2*band-1-k):B-(i%(B-T+1));g.drawImage(t,0,src,E.ew,1,0,y,E.ew,1)}}
    else{for(let x=Lf-1,i=0;x>=0;x--,i++)g.drawImage(t,Lf+(i%(Rt-Lf+1)),0,1,E.eh,x,0,1,E.eh);
      for(let x=Rt+1,i=0;x<E.ew;x++,i++)g.drawImage(t,Rt-(i%(Rt-Lf+1)),0,1,E.eh,x,0,1,E.eh)}};
  if(T>0||B<E.eh-1)mir(true);if(Lf>0||Rt<E.ew-1)mir(false);tint();wxBleedPaint(g,E);bleedFillGaps(g,E)}
// the safe-area strips: where the screen has a header / dock, its colour continues into the notch / home-indicator inset (no scene art above the header or below the buttons)
function bleedStrips(){const sc=document.getElementById('screen');if(!sc)return;const mk=id=>{let e=document.getElementById(id);if(!e){e=document.createElement('div');e.id=id;e.setAttribute('aria-hidden','true');
    e.style.cssText='position:fixed;pointer-events:none;display:none';const cv=document.getElementById('pxbleed');cv.parentNode.insertBefore(e,cv.nextSibling)}return e},T=mk('pxst'),Bm=mk('pxsb');
  const stretch=sc.classList.contains('stretch'),s=BL.s,cw=VW*s,ch=(VH+BL.e)*s,cx=BL.x+cw/2;
  const col=y=>{try{for(const e of document.elementsFromPoint(cx,y)){const h=e.closest&&e.closest('.top,.dock,.choices');if(h){const b=getComputedStyle(h).backgroundColor;if(b&&!/rgba\(.*, 0\)|transparent/.test(b))return b}}}catch(_){}return null};
  const put=(e,c,top,h)=>{if(c&&h>.5){e.style.cssText=`position:fixed;pointer-events:none;left:${BL.x}px;width:${cw}px;top:${top}px;height:${h}px;background:${c}`}else e.style.display='none'};
  const q=1/(window.devicePixelRatio||1);   // each strip tucks one device pixel under the header / dock (fractional scales round the screen's edge, which would show a 1px seam of scene art)
  // the cream top strip spans the whole viewport width and runs from the top edge down to the bottom of the header, so the cream banner reaches both screen edges
  // (behind the header it is hidden by the header's own cream); it is only as tall as the header plus the real notch inset
  const hd=stretch&&document.querySelector('#app>.top'),tc=hd&&col(BL.y+s*.5),hr=hd&&hd.getBoundingClientRect();
  // z-index 1: on short phones the den art reaches up past the header into the notch inset and would paint over the strip; the strip is clipped to everything
  // except the header's own rectangle, so the header and its buttons stay untouched on top
  if(tc&&hr.bottom>.5){const hb=hr.bottom;T.style.cssText=`position:fixed;pointer-events:none;z-index:1;left:0;width:100%;top:0;height:${hb}px;background:${tc};box-sizing:border-box;border-bottom:${s}px solid ${getComputedStyle(hd).borderBottomColor};clip-path:polygon(0 0,100% 0,100% 100%,${hr.right}px 100%,${hr.right}px ${hr.top}px,${hr.left}px ${hr.top}px,${hr.left}px 100%,0 100%)`}else T.style.display='none';put(Bm,stretch&&col(BL.y+ch-s*.5),BL.y+ch-q,innerHeight-BL.y-ch+q)}
// The friendship celebration (a 180x320 canvas that dims and zooms itself) is handled like a game canvas: bleedLayers hands it to the bleed, whose bars follow its own picture
// (top row up, ground colour down, per-row median at the sides), so dim and zoom reach the screen edges. bondup.js fires 'bondframe' after each frame to repaint the bars.
function buSync(){const sc=document.getElementById('screen');if(!sc)return;const on=!!sc.querySelector('canvas.bondup'),R=document.documentElement;if(R.classList.contains('bu-on')!==on){R.classList.toggle('bu-on',on);bleedSoon(0)}}
addEventListener('bondframe',()=>{BL.sig='';bleedDraw()});
function bleedWatch(){const app=document.getElementById('app');if(!app||app._bleedMo)return;new MutationObserver(buSync).observe(document.getElementById('screen'),{childList:true});new MutationObserver(stretchSet).observe(app,{childList:true});app._bleedMo=new MutationObserver(()=>bleedSoon());
  app._bleedMo.observe(app,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});setInterval(()=>bleedSoon(0),2000)}   // den/title layers shift slowly: re-check now and then (redraws only when a layer changed)
function wrap(){if(document.getElementById('screen')||!document.getElementById('app'))return;const sc=document.createElement('div');sc.id='screen';
  ['app','overlay','toast'].forEach(id=>{const e=document.getElementById(id);if(e)sc.appendChild(e)});document.body.appendChild(sc);fit();bleedWatch()}
// portrait lock: the installed web app asks for portrait (manifest.webmanifest); where the browser allows it, lock too (no-op elsewhere)
try{const so=screen.orientation;if(so&&so.lock)so.lock('portrait').catch(()=>{})}catch(e){}
addEventListener('resize',fit);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wrap);else wrap();
// ---- Echoes don't talk: they chirp. Sound comes later; this is the hook.
W.Chirp={enabled:true,last:null,play(text,kind){this.last={text:String(text),kind,at:Date.now()};
  try{W.dispatchEvent(new CustomEvent('echo-chirp',{detail:this.last}))}catch(e){}}};
function queue(el,seq,add){if(!el||el._ev)return;if(!el._s)step(el);if(!el._s)return;const q=seq.map(x=>x.slice());el._s.q=add?el._s.q.concat(q):q}
// v1.1 F1: Whimber flap cycle, px/whimber_<pal>_f<fl>_fly.png (strips _light before _fly.png so Stage 1 never 404s)
function fly(el,on){if(!el||el._ev||(el.classList&&!el.classList.contains('owl')))return;if(!el._base)el._base=el.style.backgroundImage;
  if(on&&!el._fly){el._fly={i:0,k:0};el.style.backgroundImage=poseSheet(el._base,'fly');flyStep(el)}
  else if(!on&&el._fly){el._fly=null;el.style.backgroundImage=el._base;if(el._s)el._s.q=[];auraSync(el,0,0)}}
function flyStep(el){const f=el._fly;el.style.backgroundPosition=`${-f.i*N}px 0px`;el._col='fly'+f.i;auraSync(el,f.i,0);if(++f.k>=2){f.k=0;f.i=(f.i+1)%4}}
// sleep_poses v2: side-on sleep sheet preserving _f0.._f3 via poseSheet(el._base, 'sleep') with fallback probe to _sleep.png
function applySleepSheet(el){
  const s=poseSheet(el._base,'sleep'),fb=String(el._base||'').replace(/_f\d+(_light)?(\.png["'\)]*)$/,'_sleep$2');
  const m=/url\("?([^")]+)"?\)/.exec(s),u=m?m[1]:s;
  if(MISS[u]===2){el.style.backgroundImage=fb;return}
  el.style.backgroundImage=s;
  if(u&&fb!==s&&MISS[u]==null){MISS[u]=1;const im=new Img();im.onload=()=>{MISS[u]=0};im.onerror=()=>{MISS[u]=2;if(el&&(el._sleep||el._wake))el.style.backgroundImage=fb};im.src=u}
}
function sleep(el,on){if(!el||el._ev)return;if(!el._base)el._base=el.style.backgroundImage;
  if(on&&!el._sleep){if(el._fly)fly(el,false);danceStop(el);el._sleep={i:0,k:0,st:rand(72,120)};
    if(!lowFxNow()&&t2HomeSheet(el)&&el.closest&&el.closest('#sc'))el._sleep.doze=[[FR.sl1,2],[FR.nap1,1]];   // Tier 2: drowsy sit, then an eyes-shut nod, then the curled sleep pose
    else applySleepSheet(el);sleepStep(el)}
  else if(!on&&el._sleep){el._sleep=null;el.style.backgroundImage=el._base;if(el._s)el._s.q=[];auraSync(el,0,0)}}
// wander v1: side-on walk sheet ..._walk.png (13 cols)
const WALK={walk:[[0,2],[1,2],[2,2],[3,2],[4,2],[5,2]],trot:[[6,1],[7,1],[8,1],[9,1]],pounce:[[10,6],[11,6],[12,3]]};
function walk(el,mode){if(!el||el._ev)return;if(mode&&el.classList&&el.classList.contains('owl'))return;   // Wingsongs fly / hop and have no _walk sheet: never swap a sky sprite onto a missing walk sheet
  if(!el._base)el._base=el.style.backgroundImage;if(el._wake){el._wake=null;el.style.backgroundImage=el._base}
  if(mode){if(el._sleep)sleep(el,false);const lo=lowFxNow()&&mode!=='pounce';el._walk={m:lo?'walk':mode,i:0,k:0,slow:lo};el.style.backgroundImage=poseSheet(el._base,'walk');walkStep(el)}
  else if(el._walk){el._walk=null;el.style.backgroundImage=el._base;if(el._s)el._s.q=[];auraSync(el,0,0)}}
function walkStep(el){const w=el._walk,L=WALK[w.m]||WALK.walk,[c,h]=L[Math.min(w.i,L.length-1)];el.style.backgroundPosition=`${-c*N}px 0px`;el._col='walk'+c;auraSync(el,c,0);
  if(++w.k>=(w.slow?3:h)){w.k=0;w.i++;if(w.i>=L.length)w.i=w.m==='pounce'?L.length-1:0}}
// wake: the sleep pose played in reverse (2 -> 1 -> 0, then stir 3), then the home sheet. lowFx: instant swap
function wake(el,cb){if(!el){cb&&cb();return}if(!el._base)el._base=el.style.backgroundImage;const was=!!el._sleep;el._sleep=null;
  if(!was||lowFxNow()){el._wake=null;el.style.backgroundImage=el._base;if(el._s)el._s.q=[];auraSync(el,0,0);cb&&cb();return}
  applySleepSheet(el);el._wake={q:[[2,3],[1,3],[0,3],[3,4]],i:0,k:0,cb};wakeStep(el)}
function wakeStep(el){const w=el._wake,[c,h]=w.q[w.i];el.style.backgroundPosition=`${-c*N}px 0px`;el._col='sl'+c;auraSync(el,c,0);
  if(++w.k>=h){w.k=0;w.i++;if(w.i>=w.q.length){el._wake=null;el.style.backgroundImage=el._base;if(el._s)el._s.q=[];auraSync(el,0,0);if(!lowFxNow()&&t2HomeSheet(el)&&el._s)el._s.q=[[FR.blink,3],[FR.cur1,2]];   // Tier 2: wake settle, a slow blink then a little look-around before idle
    const cb=w.cb;cb&&cb()}}}
const SLP=[0,1,2,1];function sleepStep(el){const z=el._sleep;
  if(z.doze){const [c,h]=z.doze[0];el.style.backgroundPosition=`${-c*N}px 0px`;el._col=c;auraSync(el,c,0);z.doze[0]=[c,h-1];if(h-1<=0){z.doze.shift();if(!z.doze.length){z.doze=null;applySleepSheet(el)}}return}let col=lowFxNow()?0:SLP[z.i];if(!lowFxNow()){if(--z.st<=0&&z.k===0){z.stir=4;z.st=rand(72,120)}if(z.stir>0){z.stir--;col=3}else if(++z.k>=7){z.k=0;z.i=(z.i+1)%4}}
  el.style.backgroundPosition=`${-col*N}px 0px`;el._col='sl'+col;auraSync(el,col,0)}
function blink(el,slow){queue(el,[[FR.blink,slow?5:2]],true)}
function react(el,kind){
  if(typeof el==='string'&&kind===undefined){kind=el;try{el=document.querySelector('#cr .px-echo')||document.querySelector('.px-echo')}catch(e){el=null}}
  if(!el||el._ev)return;
  const r=REACT[kind]||(RFRAMES[kind]?RFRAMES[kind].map(c=>[c,2]):null);
  if(!r)return;
  if(!el._s)step(el);
  if(!el._s)return;   // asleep/waking since load: step() never built _s (the wake pose owns the sprite); skip, never throw (Whimber found-nap bubble)
  el._s.q=r.map(x=>Array.isArray(x)?x.slice():[x,2]);
  el._lastReact=kind;
}
// pixel icons (16x16, guide 8).
const EMO={'🎀':'bow','🔔':'bell','🧶':'yarn','🌞':'sunny_puff','🟣':'plum','🥭':'mango','🍑':'peach','🎃':'pumpkin_soup','🍞':'toast','🥒':'cucumber','🌻':'seeds','🌸':'flower','🪨':'pebble','📜':'scroll','🐾':'stamp_paw','🍂':'glowleaf','💫':'starfeather','🥄':'spoon','🐈':'cat','🐋':'whale','🏡':'house','🐉':'dragon','🎈':'balloon','✦':'sparkle','🍎':'apple','🫐':'berry','🍯':'honey','🌰':'nut','🐟':'fish','🥓':'meat','💧':'water','✋':'hand','🌙':'moon','🌲':'tree','🤗':'heart','💗':'heart','❤️':'heart','📖':'book',
  '✕':'close','🌟':'sticker','🍓':'strawberry','🥞':'pancakes','✨':'sparkle','♪':'note','💎':'gem','💬':'talk','👍':'yes','👂':'ear','🙂':'smile','😂':'laugh','😄':'laugh','🤪':'silly','😮':'wow','🤔':'question','⏰':'later','👋':'hand','😊':'smile','🎵':'echoback','⭐':'sticker','🏠':'house','🕳️':'dig','🪺':'weave','🤫':'smile','👃':'nose','🍃':'leaf','🪶':'feather','😌':'proud','😢':'sad','😮':'wow','📬':'mail_open','📪':'mail_closed','🖼️':'postcard','✉️':'postcard','⏩':'skip','🌿':'leaf','🦊':'sticker','▶':'skip','🌼':'sparkle','🍂':'leaf','🎹':'jampad','🎶':'duet'};
const INT={yes:'yes',no:'no',unsure:'question',listen:'ear',nod:'smile',giggle:'laugh',ask_more:'talk',later:'later',wow:'wow',silly:'silly'};
const ICON_FILE={dig:'dig/icon',weave:'weave/icon',feed:'icon_feed',play:'icon_play',pet:'icon_pet',sleep:'icon_sleep'};
function iconName(emoji,intent){const e=String(emoji||'').trim();return EMO[e]||EMO[e.replace(/\uFE0F/g,'')]||INT[intent]||'talk'}
function icon(name){const u=`px/${ICON_FILE[name]||'i_'+name}.png`;return `<i class="pxi" data-icon="${name}" style="background-image:url(${u})${ICON_FB[name]?`,url(px/${ICON_FB[name]}.png)`:''}"></i>`}
const ICON_FB={echoback:'i_note'};
try{const pr=new Img();pr.onload=()=>{delete ICON_FB.echoback};pr.src='px/i_echoback.png'}catch(e){}   // art landed: no fallback layer under it   // H12: Cole's px/i_echoback.png sits on top; i_note shows until it lands (never the talk bubble)

// =========================================================================
// Deliverable 3: window.DEN (PIXEL.den) — 5-Layer Gyroscope Parallax & ToD
// Aligned 1:1 with Pixal's /workspace/echo/ios_design/parallax_dens_config.json
// =========================================================================
const DEN_CFG={"_schema": "echo-ios-parallax-dens-v1", "_version": "1.0.0", "_pillars": {"target_ages": ["5-6", "7-8", "9-10"], "narrator": false, "kid_picks_age": true, "real_musical_notes_only": true, "offline_100_percent": true, "zero_analytics_or_sdks": true, "character_sprite_lock": "Cole owns 100% of the 20 animal character sprites (48x48 @ 12fps, #3B2A5C/#24162C plum-ink outline). Parallax layers and shaders NEVER alter character sprite pixels."}, "viewport": {"logical_width_px": 180, "logical_height_px": 320, "parallax_canvas_width_px": 196, "parallax_canvas_height_px": 336, "bleed_margin_px": 8, "sprite_clock_fps": 12, "sprite_tick_ms": 83, "environment_clock_fps": 60, "pro_motion_fps": 120, "plum_ink_hex": "#3B2A5C", "deep_ink_hex": "#24162C", "cream_card_hex": "#FFF6E6"}, "gyroscope_parallax": {"input_source": "CoreMotion CMDeviceMotion (attitude.pitch, attitude.roll) / Web DeviceOrientationEvent fallback", "reference_frame": "Neutral handheld reading posture: pitch0 = +35 deg from horizontal, roll0 = 0 deg", "recenter_behavior": "Auto-recenter reference quaternion over 1.5s exponential moving average on scene enter or after 4s of static rest", "clamp_pitch_deg": [-12.0, 12.0], "clamp_roll_deg": [-12.0, 12.0], "spring_physics": {"model": "critically_damped_second_order", "natural_frequency_rad_s": 14.0, "damping_ratio_zeta": 1.0, "step_equation": "a = omega_n^2 * (target - x) - 2 * zeta * omega_n * v"}, "accessibility_bypass": {"respects_prefers_reduced_motion": true, "respects_echo_calm_effects_lowfx": true, "grown_ups_toggle_key": "S.gyroParallax", "fallback_offset_px": [0, 0]}, "depth_planes": [{"layer_id": "L0", "name": "Far Sky Dome & Celestial Bodies", "z_index": 0, "depth_z": -1.0, "max_offset_art_px": {"dx": 1.0, "dy": 0.5}, "deg_to_px_factor": {"x": 0.083, "y": 0.042}, "invert_direction": true, "description": "Sky gradient LUT, sun/moon disc, twinkling starfield, high cirrus wisps"}, {"layer_id": "L1", "name": "Distant Vista (Hills / Canopy / Rooftops)", "z_index": 2, "depth_z": -0.65, "max_offset_art_px": {"dx": 2.5, "dy": 1.5}, "deg_to_px_factor": {"x": 0.208, "y": 0.125}, "invert_direction": true, "description": "Silhouetted ridgelines, distant forest boughs, or attic dormer skyline + drifting 2-layer clouds"}, {"layer_id": "L2", "name": "Mid-Den Architecture & Bond-Grown Props", "z_index": 4, "depth_z": -0.25, "max_offset_art_px": {"dx": 4.0, "dy": 2.5}, "deg_to_px_factor": {"x": 0.333, "y": 0.208}, "invert_direction": true, "description": "Hollow log / ancient tree trunk / sunlit attic rafters + 5 interactive bond-grown keepsake props"}, {"layer_id": "L3", "name": "Stage Floor & Character Safe-Anchor Plane", "z_index": 10, "depth_z": 0.0, "max_offset_art_px": {"dx": 5.5, "dy": 3.0}, "deg_to_px_factor": {"x": 0.458, "y": 0.25}, "invert_direction": false, "character_locked_to_plane": true, "description": "Ground moss, sturdy perch branch, or braided attic rug. Cole's 48x48 sprite + 74x65 aura canvas anchor directly to L3 coordinates so feet never slide."}, {"layer_id": "L4", "name": "Foreground Framing Vignette & Ambient Motes", "z_index": 18, "depth_z": 0.45, "max_offset_art_px": {"dx": 8.0, "dy": 4.5}, "deg_to_px_factor": {"x": 0.667, "y": 0.375}, "invert_direction": false, "pointer_events": "none", "keep_out_zone_art_px": {"x": [24, 156], "y": [56, 284]}, "description": "Corner-only framing ferns, hanging vine bells, or sunbeam dust motes. Center stage and dock are 100% unobstructed."}]}, "time_of_day_presets": {"morning_dew": {"id": "morning_dew", "label": "Morning Dew", "local_hours": "06:00-10:59", "sky_gradient_hex": ["#FFD6B8", "#FFE8C8", "#C8ECF0"], "ambient_tint_rgba": [255, 232, 210, 0.14], "directional_light_hex": "#FFF2CE", "shadow_tint_hex": "#5E4B7A", "character_rim_boost": 0.1, "character_sprite_tint_mix": 0.0, "weather_motes": {"type": "dew_sparkles", "max_count": 8, "lowfx_count": 0, "speed_px_s": [3.0, 6.0], "colors_hex": ["#FFFDF6", "#FFE8A8", "#B8F4E8"]}, "shader_uniforms": {"u_timePhase": 0.0, "u_warmth": 0.35, "u_bloomIntensity": 0.22, "u_lanternGlow": 0.0, "u_spriteProtect": 1.0}}, "sunny_afternoon": {"id": "sunny_afternoon", "label": "Sunny Afternoon", "local_hours": "11:00-16:59", "sky_gradient_hex": ["#A9DAF0", "#C9E9F6", "#F1EFD9"], "ambient_tint_rgba": [255, 252, 235, 0.06], "directional_light_hex": "#FFFDF2", "shadow_tint_hex": "#4A3B68", "character_rim_boost": 0.05, "character_sprite_tint_mix": 0.0, "weather_motes": {"type": "sunbeam_dandelion_motes", "max_count": 6, "lowfx_count": 0, "speed_px_s": [2.0, 4.5], "colors_hex": ["#FFFDF0", "#FFD86B", "#E8F8D8"]}, "shader_uniforms": {"u_timePhase": 0.33, "u_warmth": 0.15, "u_bloomIntensity": 0.18, "u_lanternGlow": 0.0, "u_spriteProtect": 1.0}}, "cozy_dusk": {"id": "cozy_dusk", "label": "Cozy Dusk (Golden Hour)", "local_hours": "17:00-19:59", "sky_gradient_hex": ["#7A5592", "#C8769E", "#F7B79A", "#FFE4A8"], "ambient_tint_rgba": [247, 178, 122, 0.18], "directional_light_hex": "#FFD27A", "shadow_tint_hex": "#3B2A5C", "character_rim_boost": 0.22, "character_sprite_tint_mix": 0.0, "weather_motes": {"type": "golden_leaves_and_motes", "max_count": 10, "lowfx_count": 0, "speed_px_s": [4.0, 8.0], "colors_hex": ["#FFD27A", "#F4A078", "#FFE9B8"]}, "shader_uniforms": {"u_timePhase": 0.67, "u_warmth": 0.65, "u_bloomIntensity": 0.32, "u_lanternGlow": 0.65, "u_spriteProtect": 1.0}}, "starlight_night": {"id": "starlight_night", "label": "Starlight Night", "local_hours": "20:00-05:59", "sky_gradient_hex": ["#1F183B", "#2E2452", "#4B3B78"], "ambient_tint_rgba": [75, 63, 140, 0.2], "directional_light_hex": "#FFE29A", "shadow_tint_hex": "#24162C", "character_rim_boost": 0.3, "character_sprite_tint_mix": 0.0, "night_rule": "Night NEVER locks a child out; warm den lanterns and fireflies light the stage so care and games work any hour.", "weather_motes": {"type": "twilight_fireflies_and_stars", "max_count": 12, "lowfx_count": 4, "speed_px_s": [1.5, 3.5], "colors_hex": ["#FFD27A", "#8EEBC8", "#C9A8FF", "#FFF6E6"]}, "shader_uniforms": {"u_timePhase": 1.0, "u_warmth": -0.2, "u_bloomIntensity": 0.4, "u_lanternGlow": 1.0, "u_spriteProtect": 1.0}}}, "dens": {"moss_hollow": {"den_id": "moss_hollow", "title": "Moss Hollow", "family_id": "slyte", "family_label": "Howlings", "animals": ["dog", "fox", "wolf", "coyote"], "musical_key": "D major pentatonic", "do_midi": 62, "scale_notes": [{"note": "d4", "scientific": "D4", "midi": 62, "hz": 293.66, "degree": 1, "octave": 0}, {"note": "e4", "scientific": "E4", "midi": 64, "hz": 329.63, "degree": 2, "octave": 0}, {"note": "f#4", "scientific": "F#4", "midi": 66, "hz": 369.99, "degree": 3, "octave": 0}, {"note": "a4", "scientific": "A4", "midi": 69, "hz": 440.0, "degree": 5, "octave": 0}, {"note": "b4", "scientific": "B4", "midi": 71, "hz": 493.88, "degree": 6, "octave": 0}, {"note": "d5", "scientific": "D5", "midi": 74, "hz": 587.33, "degree": 1, "octave": 1}], "base_palette_16": ["#3B2A5C", "#B9DDF0", "#D3EAF0", "#FFF6D6", "#A8CFA0", "#8CCB7E", "#6DB274", "#4E8A5A", "#FFD86B", "#E6AE7C", "#B0744E", "#86573F", "#FF9EC0", "#F2DDB4", "#FFF3C8", "#FFFFFF"], "safe_stage_anchors": {"primary_stage_feet_xy": [90, 256], "sprite_top_left_xy": [66, 208], "sprite_box_wh": [48, 48], "aura_canvas_offset_xy": [-13, -13], "aura_canvas_wh": [74, 65], "home_prop_xy": [100, 219], "home_prop_wh": [84, 46], "nap_bed_xy": [112, 262], "nap_sink_offset_xy": [6, 1], "wander_waypoints": [{"id": "stage", "kind": "ground", "xy": [90, 256], "face": "front"}, {"id": "log_mouth", "kind": "ground", "xy": [112, 262], "face": "left"}, {"id": "leaf_pile", "kind": "prop", "xy": [35, 262], "face": "right"}, {"id": "flower_patch", "kind": "ground", "xy": [50, 290], "face": "right"}, {"id": "moon_rock", "kind": "prop", "xy": [21, 236], "face": "up"}]}, "layers": {"L0": {"svg": "layers/moss_hollow_L0_sky.svg", "png": "layers/moss_hollow_L0_sky.png", "elements": ["sky_gradient", "sun_moon_disc", "star_cluster", "high_clouds"]}, "L1": {"svg": "layers/moss_hollow_L1_vista.svg", "png": "layers/moss_hollow_L1_vista.png", "elements": ["distant_pine_ridge", "rolling_meadow_hills", "low_drifting_clouds", "sunbeam_shafts"]}, "L2": {"svg": "layers/moss_hollow_L2_mid.svg", "png": "layers/moss_hollow_L2_mid.png", "elements": ["ancient_mossy_hollow_log", "fern_archway", "moon_rock_ledge", "bond_props_anchor"]}, "L3": {"svg": "layers/moss_hollow_L3_stage.svg", "png": "layers/moss_hollow_L3_stage.png", "elements": ["soft_clover_stage_floor", "stepping_pebbles", "clover_flower_patch", "character_ground_shadow"]}, "L4": {"svg": "layers/moss_hollow_L4_fg.svg", "png": "layers/moss_hollow_L4_fg.png", "elements": ["top_left_fern_frond", "top_right_oak_bough", "bottom_corner_blackberry_bramble", "floating_spore_motes"]}}, "bond_grown_props": [{"stage": 1, "bond_min": 0, "prop_id": "moss_leaf_cushion", "label": "Mossy Leaf Cushion", "layer": "L2", "xy": [114, 246], "hitbox_wh": [28, 22], "tap_animation": "cushion_puff_3f_12fps + 2 floating leaf motes", "musical_chime": {"notes": ["d4", "a4"], "midi": [62, 69], "hz": [293.66, 440.0], "instrument": "xylophone"}, "haptic_id": "prop_soft_thump"}, {"stage": 2, "bond_min": 70, "prop_id": "blackberry_wicker_basket", "label": "Blackberry Wicker Basket", "layer": "L2", "xy": [36, 248], "hitbox_wh": [26, 24], "tap_animation": "basket_rock_4f_12fps + berry sparkle pop", "musical_chime": {"notes": ["e4", "f#4", "a4"], "midi": [64, 66, 69], "hz": [329.63, 369.99, 440.0], "instrument": "xylophone"}, "haptic_id": "prop_wicker_click"}, {"stage": 3, "bond_min": 140, "prop_id": "origin_painted_pebble", "label": "Painted Origin Pebble", "layer": "L3", "xy": [62, 268], "hitbox_wh": [22, 22], "color_source": "S.g.pal (invited animal's origin colour chip)", "tap_animation": "pebble_glow_pulse + origin colour note ring", "musical_chime": {"notes": ["f#4", "b4", "d5"], "midi": [66, 71, 74], "hz": [369.99, 493.88, 587.33], "instrument": "musicbox"}, "haptic_id": "note_pad_transient"}, {"stage": 4, "bond_min": 290, "prop_id": "acorn_amber_lantern", "label": "Acorn Amber Lantern", "layer": "L2", "xy": [154, 212], "hitbox_wh": [24, 28], "tap_animation": "lantern_swing_6f + warm radial light boost (+0.25 u_lanternGlow for 3s)", "musical_chime": {"notes": ["a4", "b4", "d5"], "midi": [69, 71, 74], "hz": [440.0, 493.88, 587.33], "instrument": "bells"}, "haptic_id": "prop_bell_ting"}, {"stage": 5, "bond_min": 440, "prop_id": "hollow_branch_windchime", "label": "Songleaf Branch Wind-Chime", "layer": "L2", "xy": [28, 174], "hitbox_wh": [30, 32], "tap_animation": "chime_sway_8f + NoteFX.burst(8) in Echo's own tints", "musical_chime": {"mode": "play_latest_songbook_or_default", "store_key": "echo-songbook-v1", "fallback_notes": ["d4", "f#4", "a4", "b4", "d5"], "fallback_midi": [62, 66, 69, 71, 74], "fallback_hz": [293.66, 369.99, 440.0, 493.88, 587.33], "instrument": "bells"}, "haptic_id": "prop_windchime_cascade"}]}, "starlight_canopy": {"den_id": "starlight_canopy", "title": "Starlight Canopy", "family_id": "whimber", "family_label": "Wingsongs", "animals": ["owl", "bird", "duck", "dove", "pigeon", "crow", "eagle", "chicken", "gull"], "musical_key": "B-flat major pentatonic", "do_midi": 70, "scale_notes": [{"note": "f4", "scientific": "F4", "midi": 65, "hz": 349.23, "degree": 5, "octave": -1}, {"note": "g4", "scientific": "G4", "midi": 67, "hz": 392.0, "degree": 6, "octave": -1}, {"note": "bb4", "scientific": "Bb4", "midi": 70, "hz": 466.16, "degree": 1, "octave": 0}, {"note": "c5", "scientific": "C5", "midi": 72, "hz": 523.25, "degree": 2, "octave": 0}, {"note": "d5", "scientific": "D5", "midi": 74, "hz": 587.33, "degree": 3, "octave": 0}, {"note": "f5", "scientific": "F5", "midi": 77, "hz": 698.46, "degree": 5, "octave": 0}, {"note": "g5", "scientific": "G5", "midi": 79, "hz": 783.99, "degree": 6, "octave": 0}, {"note": "bb5", "scientific": "Bb5", "midi": 82, "hz": 932.33, "degree": 1, "octave": 1}], "base_palette_16": ["#3B2A5C", "#2E2452", "#4B3F8C", "#BFE0EE", "#C9A8FF", "#8FD3FF", "#8EEBC8", "#FFD27A", "#8A6F5A", "#A08670", "#B49A7A", "#6DB274", "#FF8FB8", "#FFF6E6", "#EBD7BC", "#FFFFFF"], "safe_stage_anchors": {"primary_stage_feet_xy": [90, 190], "ground_stage_feet_xy": [90, 256], "sprite_top_left_xy": [66, 142], "sprite_box_wh": [48, 48], "aura_canvas_offset_xy": [-13, -13], "aura_canvas_wh": [74, 65], "home_prop_xy": [116, 89], "home_prop_wh": [64, 112], "nap_bed_xy": [148, 156], "nap_sink_offset_xy": [7, 4], "wander_waypoints": [{"id": "stage", "kind": "perch", "xy": [90, 190], "face": "front"}, {"id": "branch_tip", "kind": "perch", "xy": [24, 187], "face": "right"}, {"id": "lantern", "kind": "perch", "xy": [54, 190], "face": "front"}, {"id": "hollow_sill", "kind": "prop", "xy": [148, 156], "face": "left"}, {"id": "low_branch", "kind": "perch", "xy": [100, 250], "face": "right"}, {"id": "canopy_top", "kind": "perch", "xy": [100, 111], "face": "up"}]}, "layers": {"L0": {"svg": "layers/starlight_canopy_L0_sky.svg", "png": "layers/starlight_canopy_L0_sky.png", "elements": ["nebula_sky_dome", "crescent_moon_or_sun", "constellation_twinkles", "aurora_ribbon"]}, "L1": {"svg": "layers/starlight_canopy_L1_vista.svg", "png": "layers/starlight_canopy_L1_vista.png", "elements": ["distant_treetop_sea", "cloud_banks_below", "far_hilltop_silhouette"]}, "L2": {"svg": "layers/starlight_canopy_L2_mid.svg", "png": "layers/starlight_canopy_L2_mid.png", "elements": ["great_oak_trunk_and_hollow_door", "upper_rafter_boughs", "bond_props_anchor"]}, "L3": {"svg": "layers/starlight_canopy_L3_stage.svg", "png": "layers/starlight_canopy_L3_stage.png", "elements": ["main_perch_bough_y190", "hollow_sill_ledge_y156", "lower_mossy_root_y256", "perch_contact_shadow"]}, "L4": {"svg": "layers/starlight_canopy_L4_fg.svg", "png": "layers/starlight_canopy_L4_fg.png", "elements": ["top_canopy_leaf_curtain", "hanging_star_vines", "drifting_feather_and_star_motes"]}}, "bond_grown_props": [{"stage": 1, "bond_min": 0, "prop_id": "woven_twig_nest_cushion", "label": "Woven Twig & Moss Nest", "layer": "L3", "xy": [144, 152], "hitbox_wh": [28, 22], "tap_animation": "nest_fluff_bounce_3f + soft feather float", "musical_chime": {"notes": ["bb4", "f5"], "midi": [70, 77], "hz": [466.16, 698.46], "instrument": "flute"}, "haptic_id": "prop_soft_thump"}, {"stage": 2, "bond_min": 70, "prop_id": "dewdrop_leaf_cup", "label": "Dewdrop Leaf Cup", "layer": "L3", "xy": [32, 182], "hitbox_wh": [24, 24], "tap_animation": "water_ripple_ring_4f + silver dropletplink", "musical_chime": {"notes": ["c5", "d5", "f5"], "midi": [72, 74, 77], "hz": [523.25, 587.33, 698.46], "instrument": "musicbox"}, "haptic_id": "note_pad_transient"}, {"stage": 3, "bond_min": 140, "prop_id": "origin_plume_keepsake", "label": "Glowing Origin Plume", "layer": "L2", "xy": [118, 126], "hitbox_wh": [24, 26], "color_source": "S.g.pal (invited bird's origin colour chip)", "tap_animation": "feather_sway_5f + shimmer note rise", "musical_chime": {"notes": ["d5", "g5", "bb5"], "midi": [74, 79, 82], "hz": [587.33, 783.99, 932.33], "instrument": "flute"}, "haptic_id": "prop_feather_flutter"}, {"stage": 4, "bond_min": 290, "prop_id": "starlight_bough_lantern", "label": "Starlight Bough Lantern", "layer": "L3", "xy": [54, 186], "hitbox_wh": [24, 28], "tap_animation": "lantern_pendulum_6f + starlight halo bloom", "musical_chime": {"notes": ["f5", "g5", "bb5"], "midi": [77, 79, 82], "hz": [698.46, 783.99, 932.33], "instrument": "bells"}, "haptic_id": "prop_bell_ting"}, {"stage": 5, "bond_min": 440, "prop_id": "celestial_shell_windchime", "label": "Star-Glass Canopy Chime", "layer": "L2", "xy": [42, 118], "hitbox_wh": [32, 32], "tap_animation": "chime_sparkle_cascade_8f + NoteFX.burst(8)", "musical_chime": {"mode": "play_latest_songbook_or_default", "store_key": "echo-songbook-v1", "fallback_notes": ["bb4", "c5", "d5", "f5", "bb5"], "fallback_midi": [70, 72, 74, 77, 82], "fallback_hz": [466.16, 523.25, 587.33, 698.46, 932.33], "instrument": "bells"}, "haptic_id": "prop_windchime_cascade"}]}, "sunbeam_attic": {"den_id": "sunbeam_attic", "title": "Sunbeam Attic", "family_id": "twitchel", "family_label": "Purrlings", "animals": ["cat", "lion", "tiger", "leopard", "cheetah", "snowleopard", "lynx"], "musical_key": "F major pentatonic", "do_midi": 65, "scale_notes": [{"note": "f4", "scientific": "F4", "midi": 65, "hz": 349.23, "degree": 1, "octave": 0}, {"note": "g4", "scientific": "G4", "midi": 67, "hz": 392.0, "degree": 2, "octave": 0}, {"note": "a4", "scientific": "A4", "midi": 69, "hz": 440.0, "degree": 3, "octave": 0}, {"note": "c5", "scientific": "C5", "midi": 72, "hz": 523.25, "degree": 5, "octave": 0}, {"note": "d5", "scientific": "D5", "midi": 74, "hz": 587.33, "degree": 6, "octave": 0}, {"note": "f5", "scientific": "F5", "midi": 77, "hz": 698.46, "degree": 1, "octave": 1}], "base_palette_16": ["#3B2A5C", "#AA7650", "#C9A3B4", "#FFF6E6", "#E8C394", "#E39A52", "#D9622B", "#86573F", "#FFB89A", "#FFB8C8", "#FFD27A", "#8EEBC8", "#B8B4C8", "#8C7CC4", "#EBD7BC", "#FFFFFF"], "safe_stage_anchors": {"primary_stage_feet_xy": [90, 256], "sprite_top_left_xy": [66, 208], "sprite_box_wh": [48, 48], "aura_canvas_offset_xy": [-13, -13], "aura_canvas_wh": [74, 65], "home_prop_xy": [78, 225], "home_prop_wh": [72, 40], "nap_bed_xy": [112, 262], "nap_sink_offset_xy": [6, 1], "wander_waypoints": [{"id": "stage", "kind": "ground", "xy": [90, 256], "face": "front"}, {"id": "basket_door", "kind": "ground", "xy": [112, 262], "face": "left"}, {"id": "sunbeam_patch", "kind": "ground", "xy": [48, 268], "face": "right"}, {"id": "window_nook", "kind": "prop", "xy": [30, 228], "face": "up"}, {"id": "yarn_corner", "kind": "prop", "xy": [146, 262], "face": "left"}]}, "layers": {"L0": {"svg": "layers/sunbeam_attic_L0_sky.svg", "png": "layers/sunbeam_attic_L0_sky.png", "elements": ["arched_dormer_window_sky", "drifting_clouds_or_moon", "distant_star_twinkles"]}, "L1": {"svg": "layers/sunbeam_attic_L1_vista.svg", "png": "layers/sunbeam_attic_L1_vista.png", "elements": ["cozy_gable_rooftops", "treetop_crown_outside_window", "diagonal_sunbeam_light_shafts"]}, "L2": {"svg": "layers/sunbeam_attic_L2_mid.svg", "png": "layers/sunbeam_attic_L2_mid.png", "elements": ["warm_timber_attic_rafters", "window_seat_sill", "bookshelf_nook", "cozy_woven_basket_back", "bond_props_anchor"]}, "L3": {"svg": "layers/sunbeam_attic_L3_stage.svg", "png": "layers/sunbeam_attic_L3_stage.png", "elements": ["braided_oval_rag_rug", "warm_sunbeam_floor_pool", "honey_pine_floorboards", "character_ground_shadow"]}, "L4": {"svg": "layers/sunbeam_attic_L4_fg.svg", "png": "layers/sunbeam_attic_L4_fg.png", "elements": ["hanging_ribbon_and_purr_bells", "potted_ivy_corner_tendrils", "floating_sunbeam_dust_sparkles"]}}, "bond_grown_props": [{"stage": 1, "bond_min": 0, "prop_id": "quilted_sunbeam_cushion", "label": "Quilted Sunbeam Cushion", "layer": "L3", "xy": [44, 258], "hitbox_wh": [30, 22], "tap_animation": "biscuit_knead_ squish_4f + warm heart puff", "musical_chime": {"notes": ["f4", "c5"], "midi": [65, 72], "hz": [349.23, 523.25], "instrument": "piano"}, "haptic_id": "prop_soft_purr_pulse"}, {"stage": 2, "bond_min": 70, "prop_id": "origin_yarn_spool", "label": "Origin-Tinted Yarn Spool", "layer": "L3", "xy": [146, 260], "hitbox_wh": [24, 24], "color_source": "S.g.pal (invited cat's origin colour chip)", "tap_animation": "yarn_roll_bounce_5f + ribbon curl", "musical_chime": {"notes": ["g4", "a4", "c5"], "midi": [67, 69, 72], "hz": [392.0, 440.0, 523.25], "instrument": "xylophone"}, "haptic_id": "note_pad_transient"}, {"stage": 3, "bond_min": 140, "prop_id": "window_storybook_stack", "label": "Window Nook Picture Books", "layer": "L2", "xy": [28, 222], "hitbox_wh": [26, 24], "tap_animation": "page_flutter_4f + musical clef sparkle", "musical_chime": {"notes": ["a4", "c5", "d5"], "midi": [69, 72, 74], "hz": [440.0, 523.25, 587.33], "instrument": "musicbox"}, "haptic_id": "prop_page_riffle"}, {"stage": 4, "bond_min": 290, "prop_id": "attic_paper_star_lantern", "label": "Warm Paper-Star Lantern", "layer": "L2", "xy": [148, 136], "hitbox_wh": [26, 28], "tap_animation": "star_lantern_sway_6f + golden sunbeam warm boost", "musical_chime": {"notes": ["c5", "d5", "f5"], "midi": [72, 74, 77], "hz": [523.25, 587.33, 698.46], "instrument": "bells"}, "haptic_id": "prop_bell_ting"}, {"stage": 5, "bond_min": 440, "prop_id": "rafter_ribbon_bell_carillon", "label": "Ribbon & Purr-Bell Carillon", "layer": "L2", "xy": [42, 122], "hitbox_wh": [34, 30], "tap_animation": "bell_ribbon_dance_8f + NoteFX.burst(8)", "musical_chime": {"mode": "play_latest_songbook_or_default", "store_key": "echo-songbook-v1", "fallback_notes": ["f4", "g4", "a4", "c5", "f5"], "fallback_midi": [65, 67, 69, 72, 77], "fallback_hz": [349.23, 392.0, 440.0, 523.25, 698.46], "instrument": "bells"}, "haptic_id": "prop_windchime_cascade"}]}}, "window_DEN_contract": {"_note": "1:1 compatibility block for Jay's window.DEN / PIXEL.den hook in sprite_unification_and_parallax_plan_jay.md", "dom_structure": {"back_container": "#den.den-parallax (contains .den-layer.den-l0, .den-l1, .den-l2)", "character_plane": "#cr (.creature > .px-echo + canvas.aura), .hb/.hgi, .lvprop, .alfx (z-index 10..30, depth 0.70)", "front_container": "#den-fg.den-fg (contains .den-layer.den-l3, .den-l4)", "depths": {"L0": 0.0, "L1": 0.2, "L2": 0.45, "character_stage": 0.7, "L3": 0.9, "L4": 1.15}, "max_shift_art_px": {"maxShiftX": 7, "maxShiftY": 4}}, "scene_id_to_den": {"meadow": "moss_hollow", "stream": "moss_hollow", "stone": "moss_hollow", "garden": "moss_hollow", "branch": "starlight_canopy", "roof": "starlight_canopy", "cloud": "starlight_canopy", "top": "starlight_canopy", "cushion": "sunbeam_attic", "window": "sunbeam_attic", "yarn": "sunbeam_attic", "shelf": "sunbeam_attic"}, "tod_lighting": {"dawn": {"preset_id": "morning_dew", "ambient": "rgba(255, 196, 168, 0.14)", "multiply": "rgba(74, 52, 96, 0.10)", "rim": "#FFD6A5", "motes": "warm"}, "day": {"preset_id": "sunny_afternoon", "ambient": "rgba(255, 248, 224, 0.00)", "multiply": "rgba(0, 0, 0, 0.00)", "rim": "#FFF6E6", "motes": "pollen"}, "dusk": {"preset_id": "cozy_dusk", "ambient": "rgba(247, 168, 90, 0.18)", "multiply": "rgba(59, 42, 92, 0.22)", "rim": "#F7A85A", "motes": "amber"}, "night": {"preset_id": "starlight_night", "ambient": "rgba(122, 90, 200, 0.12)", "multiply": "rgba(30, 22, 56, 0.45)", "rim": "#9AD1D4", "motes": "firefly"}}, "layer_assets_by_den": {"moss_hollow": {"L0": "/workspace/echo/ios_design/layers/moss_hollow_L0_sky.png", "L1": "/workspace/echo/ios_design/layers/moss_hollow_L1_vista.png", "L2": "/workspace/echo/ios_design/layers/moss_hollow_L2_mid.png", "L3": "/workspace/echo/ios_design/layers/moss_hollow_L3_stage.png", "L4": "/workspace/echo/ios_design/layers/moss_hollow_L4_fg.png"}, "starlight_canopy": {"L0": "/workspace/echo/ios_design/layers/starlight_canopy_L0_sky.png", "L1": "/workspace/echo/ios_design/layers/starlight_canopy_L1_vista.png", "L2": "/workspace/echo/ios_design/layers/starlight_canopy_L2_mid.png", "L3": "/workspace/echo/ios_design/layers/starlight_canopy_L3_stage.png", "L4": "/workspace/echo/ios_design/layers/starlight_canopy_L4_fg.png"}, "sunbeam_attic": {"L0": "/workspace/echo/ios_design/layers/sunbeam_attic_L0_sky.png", "L1": "/workspace/echo/ios_design/layers/sunbeam_attic_L1_vista.png", "L2": "/workspace/echo/ios_design/layers/sunbeam_attic_L2_mid.png", "L3": "/workspace/echo/ios_design/layers/sunbeam_attic_L3_stage.png", "L4": "/workspace/echo/ios_design/layers/sunbeam_attic_L4_fg.png"}}}};
DEN_CFG.dens.canopy_observatory=DEN_CFG.dens.starlight_canopy;
DEN_CFG.dens.sunlit_attic=DEN_CFG.dens.sunbeam_attic;

// =========================================================================
// H8: real-time local clock + solar time of day, 100% offline (no location is ever requested).
// Base table (equinox, spec): Dawn 05:30-07:30, Morning 07:30-11:30, Afternoon 11:30-16:30, Golden Dusk 16:30-19:30, Night 19:30-05:30.
// Seasonal shift from the date + device clock + time zone only: dawn earlier / dusk later in summer, the reverse in winter
// (+/- SEASON_AMP_H at the solstices, cosine over the year; southern-hemisphere time zones flip the sign).
// =========================================================================
const SOLAR=(function(){
  const BASE={sunrise:6.5,sunset:18.0,dawn0:5.5,dawn1:7.5,noonEnd:11.5,dusk0:16.5,dusk1:19.5},SEASON_AMP_H=1.0;
  const PHASE_PRESET={dawn:'morning_dew',morning:'morning_dew',afternoon:'sunny_afternoon',dusk:'cozy_dusk',night:'starlight_night'};
  const PHASE_TOD={dawn:'morning',morning:'morning',afternoon:'day',dusk:'evening',night:'night'};
  const SOUTH=/^(Australia\/|Antarctica\/|Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Apia|Noumea|Efate)|America\/(Argentina|Santiago|Sao_Paulo|Montevideo|Asuncion|La_Paz|Lima|Punta_Arenas)|Africa\/(Johannesburg|Maputo|Harare|Windhoek|Gaborone|Maseru|Mbabane|Lusaka|Blantyre)|Indian\/(Mauritius|Reunion|Antananarivo))/;
  function hemi(tz){try{tz=tz||Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){tz=tz||''}return SOUTH.test(tz)?-1:1}
  function hoursOf(d){return d.getHours()+d.getMinutes()/60+d.getSeconds()/3600}
  function doyOf(d){return Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(d.getFullYear(),0,0))/864e5)}   // DST-safe
  // hours of extra evening light today (+ summer, - winter), 0 at the equinoxes; date + time zone only
  function seasonShift(d,tz){return Math.round(12*SEASON_AMP_H*hemi(tz)*Math.cos(2*Math.PI*(doyOf(d)-172)/365.25))/12}   // whole 5-minute steps: exactly 0 around the equinoxes
  function table(d,tz){const k=seasonShift(d,tz);return {sunrise:BASE.sunrise-k,sunset:BASE.sunset+k,dawn0:BASE.dawn0-k,dawn1:BASE.dawn1-k,noonEnd:BASE.noonEnd,dusk0:BASE.dusk0+k,dusk1:BASE.dusk1+k,shift:k}}
  function at(date,tz){
    const d=date instanceof Date?date:new Date(date==null?Date.now():date),h=hoursOf(d),T=table(d,tz);
    const phase=h>=T.dawn0&&h<T.dawn1?'dawn':h>=T.dawn1&&h<T.noonEnd?'morning':h>=T.noonEnd&&h<T.dusk0?'afternoon':h>=T.dusk0&&h<T.dusk1?'dusk':'night';
    // sun arc sunrise->sunset, moon arc sunset->sunrise (#sc coords: x 14..166, y 22 high .. 92 low)
    const day=T.sunset-T.sunrise,ts=(h-T.sunrise)/day,night=24-day,tm=(((h-T.sunset)%24)+24)%24/night;
    const arc=t=>({x:Math.round(14+152*t),y:Math.round(92-70*Math.sin(Math.PI*Math.max(0,Math.min(1,t))))});
    const sunUp=ts>=0&&ts<=1;
    const blend=phase==='dawn'?(h-T.dawn0)/(T.dawn1-T.dawn0):phase==='dusk'?(h-T.dusk0)/(T.dusk1-T.dusk0):0;
    return {hours:+h.toFixed(3),phase,preset:PHASE_PRESET[phase],tod:PHASE_TOD[phase],src:'clock',shift:T.shift,sunrise:+T.sunrise.toFixed(3),sunset:+T.sunset.toFixed(3),dusk:+T.dusk0.toFixed(3),night:+T.dusk1.toFixed(3),
      sunUp,sun:sunUp?arc(ts):null,moon:sunUp?null:arc(tm),blend:+Math.max(0,Math.min(1,blend)).toFixed(3),variant:(phase==='dusk'||phase==='night')?'twi':'day'};
  }
  return {at,seasonShift,table,hemi,BASE,SEASON_AMP_H,PHASE_PRESET,PHASE_TOD};
})();
W.SOLAR=SOLAR;
// Sprite native facing: side-on rigs face RIGHT; chicken, dove, pigeon and duck sprites face LEFT natively (one-sided tail on the
// image right, Cole's H18 audit). flipFor(look,dir) -> true when the sprite must be mirrored to face its motion (dir>0 = right).
const LEFT_NATIVE=['chicken','dove','pigeon','duck'];
function nativeDir(look){return LEFT_NATIVE.includes(String(look||'').toLowerCase())?-1:1}
function flipFor(look,dir){return !!dir&&Math.sign(dir)!==nativeDir(look)}
W.SPRITE_FACING={LEFT_NATIVE,nativeDir,flipFor};

const DEN=(function(){
  const V=DEN_CFG.viewport, G=DEN_CFG.gyroscope_parallax, PRESETS=DEN_CFG.time_of_day_presets, DENS=DEN_CFG.dens;
  // Wave 6: the Cloverkin farm home (parallax_dens_config sunny_clover_barn) shows the layered 'farm' scenery set below
  if(!DENS.sunny_clover_barn)DENS.sunny_clover_barn=Object.assign({},DENS.moss_hollow,{den_id:'sunny_clover_barn',title:'Sunny Clover Barn',family_id:'cloverkin',family_label:'Cloverkin',musical_key:'G major pentatonic'});
  // Wave 6B: the Tidelings ocean home (glowing_tidepool_cove) shows the layered 'cove' scenery set (sand, lagoon, cliffs, lighthouse)
  if(!DENS.glowing_tidepool_cove)DENS.glowing_tidepool_cove=Object.assign({},DENS.moss_hollow,{den_id:'glowing_tidepool_cove',title:'Glowing Tidepool Cove',family_id:'tidelings',family_label:'Tidelings',musical_key:'D major pentatonic'});
  // Wave 6C: the Glimmerlings cave home (crystal_cavern) shows the layered 'cavern' scenery set (crystal walls, skylight, pool, moss)
  if(!DENS.crystal_cavern)DENS.crystal_cavern=Object.assign({},DENS.moss_hollow,{den_id:'crystal_cavern',title:'Crystal Cavern',family_id:'glimmerlings',family_label:'Glimmerlings',musical_key:'E Lydian'});
  const PLANES={};G.depth_planes.forEach(p=>{PLANES[p.layer_id]=p});
  // Wave 2 scenery (Pixal's approved day + true-night home mockups, Dec 20): the two meadow dens show the new layered art.
  // Each entry: [file, data-layer, z-index, parallax plane, drift amplitude in art px]. Painted back to front.
  const SCENERY_DENS={moss_hollow:'meadow',sunbeam_attic:'meadow',starlight_canopy:'branch',sunny_clover_barn:'farm',glowing_tidepool_cove:'cove',crystal_cavern:'cavern'};
  // Wave 3: the Wingsong tree-branch home (starlight_canopy) and the house cat's indoor sunbeam room get their own layered sets
  // in the same Wave 2 style (px/dens/scenery/branch_*, room_*; generated by tools/scenery_wave3.py).
  const SCENERY={
    day:[['day_L0_sky','L0',0,'L0',0],['day_L1_far','F1',1,'L1',1],['day_L2_meadow','F2',3,'L2',1],['day_L3_trees','F3',5,'L2',2],['day_L4_bushes','F4',6,'L3',2],['day_L5_details','F5',7,'L3',3]],
    night:[['night_L0_sky','L0',0,'L0',0],['night_L1_far','F1',1,'L1',1],['night_L2_meadow','F2',3,'L2',1],['night_L3_trees','F3',5,'L2',2],['night_L4_bushes','F4',6,'L3',2],['night_L5_details','F5',7,'L3',3],['night_L6_fireflies','FF',17,'L3',2]]
  };
  // Wave 6: the Cloverkin farm = the meadow set with a red barn, apple trees, a windmill, hay bales, a fence and clover tufts
  // (tools/make_cloverkin_art.py); its L0 sky, stars and fireflies are the meadow's own, so NIGHT_STARS and the sun / moon disc line up.
  const FARM=w=>SCENERY[w].map(r=>[r[0].startsWith('night_L6')?r[0]:'farm_'+r[0]].concat(r.slice(1)));
  // Wave 6B: the Tidelings cove = the meadow skies (so NIGHT_STARS and the sun / moon disc line up) over a sea, a lighthouse islet,
  // sand + lagoon, two cliffs and tide-pool rocks (tools/make_tidelings_art.py); its night L6 layer is bioluminescent motes, so it is prefixed too
  const COVE=w=>SCENERY[w].map(r=>['cove_'+r[0]].concat(r.slice(1)));
  // Wave 6C: the Glimmerlings cavern = the meadow skies seen through a round skylight (so NIGHT_STARS and the sun / moon disc line up; the
  // night stars are crystal glints on the cave wall), crystal pillars, a reflecting pool and moss (tools/make_glimmerlings_art.py); night L6 = glow motes
  const CAVERN=w=>SCENERY[w].map(r=>['cavern_'+r[0]].concat(r.slice(1)));
  const SCENERY_SETS={meadow:SCENERY,farm:{day:FARM('day'),night:FARM('night')},cove:{day:COVE('day'),night:COVE('night')},cavern:{day:CAVERN('day'),night:CAVERN('night')},
    branch:{
      day:[['branch_day_L0_sky','L0',0,'L0',0],['branch_day_L1_clouds','F1',1,'L1',1],['branch_day_L2_far','F2',3,'L1',1],['branch_day_L3_tree','F3',5,'L2',2],['branch_day_L4_ground','F4',6,'L3',2]],
      night:[['branch_night_L0_sky','L0',0,'L0',0],['branch_night_L1_clouds','F1',1,'L1',1],['branch_night_L2_far','F2',3,'L1',1],['branch_night_L3_tree','F3',5,'L2',2],['branch_night_L4_ground','F4',6,'L3',2]]
    },
    room:{
      day:[['room_day_L0_window','L0',0,'L0',0],['room_day_L1_room','F3',5,'L2',0]],
      night:[['room_night_L0_window','L0',0,'L0',0],['room_night_L1_room','F3',5,'L2',0]]
    }};
  // the house cat's room (scene ids sunbeam_room / twitchel_sunbeam_room); the library and other indoor scenes keep their baked art
  const ROOM_SCENES={sunbeam_room:1,twitchel_sunbeam_room:1};
  // visible night stars in L0 plane px [x,y,big] (tools/scenery_stars.py); #sc px = plane x - 8, plane y - 65
  const BRANCH_NIGHT_STARS=[[1, 85, 0], [1, 96, 0], [1, 125, 0], [5, 21, 0], [9, 7, 0], [9, 79, 0], [10, 31, 0], [12, 61, 0], [18, 97, 0], [19, 18, 0], [21, 29, 0], [27, 132, 0], [28, 29, 0], [31, 20, 0], [32, 5, 0], [38, 28, 0], [42, 9, 1], [42, 109, 0], [45, 102, 0], [45, 139, 0], [57, 118, 0], [58, 134, 0], [64, 81, 0], [65, 117, 1], [65, 140, 0], [66, 75, 0], [67, 17, 0], [67, 24, 1], [69, 73, 0], [73, 5, 0], [73, 124, 0], [75, 90, 0], [79, 14, 0], [83, 88, 0], [99, 97, 0], [101, 98, 0], [102, 30, 0], [103, 121, 0], [105, 23, 0], [119, 138, 0], [122, 85, 0], [126, 9, 1], [182, 11, 0], [182, 33, 0], [192, 137, 1]];
  const ROOM_NIGHT_STARS=[[31, 124, 0], [32, 151, 0], [33, 112, 0], [35, 140, 0], [38, 150, 0], [49, 107, 0], [57, 150, 0], [59, 156, 0], [60, 112, 0], [63, 124, 0], [66, 141, 0], [68, 104, 0], [70, 150, 0], [75, 129, 0]];
  const NIGHT_STARS=[[5,21,0],[9,7,0],[10,31,0],[10,54,0],[12,61,0],[21,29,0],[23,45,0],[24,63,0],[28,29,0],[32,5,0],[38,28,0],[39,50,0],[42,9,1],[43,33,1],[47,51,0],[49,39,0],[52,60,0],[52,70,0],[57,118,0],[58,63,0],[58,134,0],[64,81,0],[66,57,0],[66,75,0],[67,24,1],[70,62,1],[73,5,0],[73,38,0],[73,124,0],[75,90,0],[77,112,1],[79,14,0],[79,59,0],[81,35,0],[83,88,0],[84,109,0],[85,46,0],[86,39,0],[90,60,0],[97,45,0],[101,98,0],[102,30,0],[103,121,0],[105,23,0],[105,60,0],[117,96,0],[119,138,0],[126,9,1],[126,120,0],[132,18,0],[134,52,0],[144,102,1],[144,113,0],[150,118,0],[160,52,0],[160,74,0],[162,135,0],[167,24,0],[168,83,0],[172,45,0],[182,11,0],[182,33,0],[185,66,0],[187,41,0],[190,54,0],[192,137,1],[195,48,0]];
  const FAM_TO_DEN={slyte:'moss_hollow',fox:'moss_hollow',whimber:'starlight_canopy',owl:'starlight_canopy',twitchel:'sunbeam_attic',cat:'sunbeam_attic',cloverkin:'sunny_clover_barn',lamb:'sunny_clover_barn',tidelings:'glowing_tidepool_cove',otter:'glowing_tidepool_cove',glimmerlings:'crystal_cavern',axolotl:'crystal_cavern'};
  const SCENE_TO_DEN={
    clearing:'moss_hollow',grove:'moss_hollow',meadow:'moss_hollow',stream:'moss_hollow',stone:'moss_hollow',garden:'moss_hollow',
    branch:'starlight_canopy',library:'starlight_canopy',hilltop:'starlight_canopy',roof:'starlight_canopy',cloud:'starlight_canopy',top:'starlight_canopy',canopy_observatory:'starlight_canopy',
    twitchel_wild_clearing:'sunbeam_attic',wild_clearing:'sunbeam_attic',twitchel_sunbeam_room:'sunbeam_attic',sunbeam_room:'sunbeam_attic',twitchel_grove:'sunbeam_attic',twitchel_meadow:'sunbeam_attic',twitchel_garden:'sunbeam_attic',window:'sunbeam_attic',yarn:'sunbeam_attic',shelf:'sunbeam_attic',sunlit_attic:'sunbeam_attic'
  };
  const st={
    pitch0:35.0,
    roll0:0.0,
    targetPitch:0.0,
    targetRoll:0.0,
    pitch:0.0,
    roll:0.0,
    vPitch:0.0,
    vRoll:0.0,
    restSec:0.0,
    presetId:'sunny_afternoon',
    denId:'moss_hollow',
    layerImgs:{},
    moteParticles:[]
  };
  function isBypassed(){
    try{
      const S=W.__echo&&W.__echo.state;
      if(S&&(S.lowfx||S.calm||S.gyroParallax===false))return true;
      if(W.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return true;
    }catch(e){}
    return false;
  }
  function presetForHour(h){
    if(typeof h==='string'){
      if(PRESETS[h])return PRESETS[h];
      const map={morning:'morning_dew',dawn:'morning_dew',day:'sunny_afternoon',afternoon:'sunny_afternoon',evening:'cozy_dusk',dusk:'cozy_dusk',twi:'cozy_dusk',night:'starlight_night'};
      if(map[h])return PRESETS[map[h]];
    }
    if(h==null||Number.isNaN(+h)){
      try{
        const S=W.__echo&&W.__echo.state;
        if(S&&S.devTod)return presetForHour(S.devTod);
        const nowMs=Date.now()+((S&&S.clockOffset)||0);
        return PRESETS[SOLAR.at(nowMs).preset];   // H8: real local clock, solar phase table
      }catch(e){h=12}
    }
    h=((+h%24)+24)%24;
    if(h>=6&&h<=10)return PRESETS.morning_dew;
    if(h>=11&&h<=16)return PRESETS.sunny_afternoon;
    if(h>=17&&h<=19)return PRESETS.cozy_dusk;
    return PRESETS.starlight_night;
  }
  function setPreset(idOrHour){
    const p=presetForHour(idOrHour);
    st.presetId=p.id;
    try{
      const sc=document.getElementById('sc');
      if(sc)applyPresetToDom(sc,p);
    }catch(e){}
    return p;
  }
  function denFor(famOrScene,sceneId){
    if(famOrScene&&DENS[famOrScene])return DENS[famOrScene];
    if(famOrScene==='twitchel'||famOrScene==='cat')return DENS.sunbeam_attic;
    if(famOrScene==='cloverkin'||famOrScene==='lamb')return DENS.sunny_clover_barn;   // Wave 6: every Cloverkin place is on the farm (borrowed scene ids)
    if(famOrScene==='tidelings'||famOrScene==='otter')return DENS.glowing_tidepool_cove;   // Wave 6B: every Tidelings place is by the sea
    if(famOrScene==='glimmerlings'||famOrScene==='axolotl')return DENS.crystal_cavern;   // Wave 6C: every Glimmerlings place is in the cave
    if(sceneId&&SCENE_TO_DEN[sceneId])return DENS[SCENE_TO_DEN[sceneId]];
    if(famOrScene&&SCENE_TO_DEN[famOrScene])return DENS[SCENE_TO_DEN[famOrScene]];
    if(famOrScene&&FAM_TO_DEN[famOrScene])return DENS[FAM_TO_DEN[famOrScene]];
    return DENS.moss_hollow;
  }
  function layerUrl(denOrId,layerId){
    const d=typeof denOrId==='string'?denFor(denOrId):denOrId||DENS.moss_hollow;
    const L=d&&d.layers&&d.layers[layerId];
    if(!L||!L.png)return '';
    return 'px/dens/'+L.png;
  }
  function recenter(){
    st.pitch0=35.0;st.roll0=0.0;
    st.targetPitch=0.0;st.targetRoll=0.0;
    st.pitch=0.0;st.roll=0.0;
    st.vPitch=0.0;st.vRoll=0.0;
    st.restSec=0.0;
    syncDom();
  }
  function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v))}
  function setTilt(pitchDeg,rollDeg,opts){
    opts=opts||{};
    if(isBypassed()){
      st.targetPitch=0;st.targetRoll=0;st.pitch=0;st.roll=0;st.vPitch=0;st.vRoll=0;
      syncDom();
      return {pitch:0,roll:0};
    }
    let dp=+(pitchDeg||0),dr=+(rollDeg||0);
    if(opts.raw||Math.abs(dp)>25){
      if(opts.dt){
        const moved=Math.hypot(dp-(st.pitch0+st.targetPitch),dr-(st.roll0+st.targetRoll));
        if(moved<0.35)st.restSec+=opts.dt;else st.restSec=0;
        if(st.restSec>=4.0||opts.recenter){
          const alpha=1-Math.exp(-opts.dt/1.5);
          st.pitch0+=alpha*(dp-st.pitch0);
          st.roll0+=alpha*(dr-st.roll0);
        }
      }
      dp=dp-st.pitch0;
      dr=dr-st.roll0;
    }
    st.targetPitch=clamp(dp,G.clamp_pitch_deg[0],G.clamp_pitch_deg[1]);
    st.targetRoll=clamp(dr,G.clamp_roll_deg[0],G.clamp_roll_deg[1]);
    return {targetPitch:st.targetPitch,targetRoll:st.targetRoll};
  }
  function stepSpring(dtSec){
    const dt=Math.max(0,+(dtSec||1/60));
    if(isBypassed()||dt===0){
      if(isBypassed()){st.pitch=0;st.roll=0;st.vPitch=0;st.vRoll=0;st.targetPitch=0;st.targetRoll=0}
      syncDom();
      return {pitch:st.pitch,roll:st.roll,vPitch:st.vPitch,vRoll:st.vRoll};
    }
    const w=G.spring_physics.natural_frequency_rad_s; // 14.0 rad/s, zeta = 1.0 critically damped
    const sub=Math.max(1,Math.ceil(dt/(1/120))),h=dt/sub;
    for(let i=0;i<sub;i++){
      const aR=w*w*(st.targetRoll-st.roll)-2*w*st.vRoll;
      st.vRoll+=aR*h;st.roll+=st.vRoll*h;
      const aP=w*w*(st.targetPitch-st.pitch)-2*w*st.vPitch;
      st.vPitch+=aP*h;st.pitch+=st.vPitch*h;
    }
    if(Math.abs(st.targetRoll-st.roll)<1e-4&&Math.abs(st.vRoll)<1e-4){st.roll=st.targetRoll;st.vRoll=0}
    if(Math.abs(st.targetPitch-st.pitch)<1e-4&&Math.abs(st.vPitch)<1e-4){st.pitch=st.targetPitch;st.vPitch=0}
    syncDom();
    return {pitch:st.pitch,roll:st.roll,vPitch:st.vPitch,vRoll:st.vRoll};
  }
  function offsetForLayer(layerId){
    const P=PLANES[layerId];
    if(!P||isBypassed())return {dx:0,dy:0};
    const sign=P.invert_direction?-1:1;
    const rawX=sign*st.roll*P.deg_to_px_factor.x;
    const rawY=sign*st.pitch*P.deg_to_px_factor.y;
    const dx=clamp(rawX,-P.max_offset_art_px.dx,P.max_offset_art_px.dx);
    const dy=clamp(rawY,-P.max_offset_art_px.dy,P.max_offset_art_px.dy);
    return {dx:+(dx.toFixed(3))||0,dy:+(dy.toFixed(3))||0};
  }
  function applyPresetToDom(sc,p){
    if(!sc||!p)return;
    sc.dataset.todPreset=p.id;
    sc.dataset.spriteProtect=String(p.shader_uniforms.u_spriteProtect);
    if(sc.style&&sc.style.setProperty){
      sc.style.setProperty('--tod-sky-top',p.sky_gradient_hex[0]);
      sc.style.setProperty('--tod-sky-mid',p.sky_gradient_hex[1]);
      sc.style.setProperty('--tod-sky-bot',p.sky_gradient_hex[p.sky_gradient_hex.length-1]);
      const a=p.ambient_tint_rgba;
      sc.style.setProperty('--tod-ambient-rgba',`rgba(${a[0]},${a[1]},${a[2]},${a[3]})`);
      sc.style.setProperty('--tod-lantern-alpha',String(p.shader_uniforms.u_lanternGlow));
    }
    const tint=sc.querySelector?sc.querySelector('.den-tint'):null;
    if(tint&&tint.style){
      const scWrap=sc.querySelector?sc.querySelector('.den-scenery'):null;
      const a=p.ambient_tint_rgba;
      if(scWrap)tint.style.background=(scWrap.dataset&&scWrap.dataset.scenery==='day'&&p.id==='cozy_dusk')?`rgba(${a[0]},${a[1]},${a[2]},${a[3]})`:'transparent';
      else tint.style.background=`rgba(${a[0]},${a[1]},${a[2]},${a[3]})`;
    }
  }
  // Tier 1: a slow, calm side-to-side drift per scenery layer (whole art px, farther layers move less), frozen when motion is reduced
  let driftT=0;
  function driftFor(el){
    const a=+el.dataset.amp||0;
    if(!a||isBypassed())return [0,0];
    return [+(a*Math.sin(driftT/1000*6.283/18+a*1.7)).toFixed(2),0];
  }
  function syncDom(scEl){
    try{
      const sc=scEl||(typeof document!=='undefined'&&document.getElementById?document.getElementById('sc'):null);
      if(!sc)return;
      const o3=offsetForLayer('L3');
      if(sc.style&&sc.style.setProperty){
        sc.style.setProperty('--den-l3-x',`${o3.dx}px`);
        sc.style.setProperty('--den-l3-y',`${o3.dy}px`);
        sc.style.setProperty('--gyro-x',String(isBypassed()?0:+(st.roll/12).toFixed(4)));
        sc.style.setProperty('--gyro-y',String(isBypassed()?0:+(st.pitch/12).toFixed(4)));
      }
      if(sc.querySelectorAll){
        sc.querySelectorAll('.den-plane').forEach(el=>{
          const lid=el.dataset&&el.dataset.layer;
          if(!lid)return;
          const par=el.dataset.par;
          const o=offsetForLayer(par||lid),dr=par?driftFor(el):[0,0];
          el.style.transform=`translate3d(${o.dx+dr[0]}px,${o.dy+dr[1]}px,0)`;
        });
      }
    }catch(e){}
  }
  // PM (Oct 25, Kai: home grounding Option A): the den art is 180x320 bg coords like the scene art, which #sc shows bottom-anchored
  // (#sc y = bg y - 57, game.js SC_OY). Mount the den at top:-57 so its lawn lines up with the waypoints the Echo stands on.
  const DEN_OY=57;
  function html(sc,fam,todPreset){
    const scId=typeof sc==='string'?sc:(sc&&sc.id)||'clearing';
    const d=denFor(fam,scId);
    const p=presetForHour(todPreset);
    st.denId=d.den_id;st.presetId=p.id;
    const a=p.ambient_tint_rgba,rgba=`rgba(${a[0]},${a[1]},${a[2]},${a[3]})`;
    if(st.room)return sceneryHTML(p.id==='starlight_night'?'night':'day',rgba,'room').replace('class="den-wrap','class="room-wrap den-wrap-room');
    const sw=sceneryWhen(d.den_id,p.id);
    if(sw)return sceneryHTML(sw,rgba,SCENERY_DENS[d.den_id]);
    const planeHTML=lid=>{
      const P=PLANES[lid],u=layerUrl(d,lid),o=offsetForLayer(lid);
      return `<div class="den-plane den-${lid.toLowerCase()} ios-parallax-layer ios-layer-${lid}" data-layer="${lid}" data-depth="${P.depth_z}" style="left:-8px;top:-8px;width:196px;height:336px;z-index:${P.z_index};pointer-events:none;background-image:url(${u});transform:translate3d(${o.dx}px,${o.dy}px,0)"></div>`;
    };
    return `<div class="den-wrap ios-den-stage" data-den="${d.den_id}" data-tod="${p.id}" data-sprite-protect="1" style="position:absolute;left:0;top:${-DEN_OY}px;width:180px;height:320px;overflow:hidden;pointer-events:none;z-index:0">`+
      planeHTML('L0')+planeHTML('L1')+planeHTML('L2')+planeHTML('L3')+
      `<div class="den-tint" data-sprite-protect="1" style="position:absolute;left:-8px;top:-8px;width:196px;height:336px;z-index:12;pointer-events:none;background:${rgba}"></div>`+
      `<canvas class="den-motes" width="196" height="336" aria-hidden="true" style="position:absolute;left:-8px;top:-8px;width:196px;height:336px;z-index:16;pointer-events:none"></canvas>`+
      planeHTML('L4')+
      `</div>`;
  }
  function sceneryWhen(denId,presetId){return SCENERY_DENS[denId]?(presetId==='starlight_night'?'night':'day'):null}
  function sceneryList(set,when){return SCENERY_SETS[set][when]}
  function sceneryHTML(when,rgba,set){
    set=set||'meadow';
    const planes=sceneryList(set,when).map(([f,lid,z,par,amp])=>{
      const o=offsetForLayer(par);
      return `<div class="den-plane den-sc den-${lid.toLowerCase()}${lid==='FF'?' den-flies':''}" data-layer="${lid}" data-par="${par}" data-amp="${amp}" style="z-index:${z};background-image:url(px/dens/scenery/${f}.png);transform:translate3d(${o.dx}px,${o.dy}px,0)"></div>`;
    }).join('');
    // Tier 1 night sky: soft moonlight halo + 9 twinkling tappable musical night stars aligned to NIGHT_STARS
    let nightBits='';
    if(when==='night'&&set!=='room'){
      const moonXY=set==='branch'?[28,16]:[128,13];
      nightBits+=`<div class="den-moon-glow" aria-hidden="true" style="left:${moonXY[0]-22}px;top:${moonXY[1]+DEN_OY-22}px"></div>`;
      const starSrc=set==='branch'?BRANCH_NIGHT_STARS:NIGHT_STARS;
      const pickIdx=set==='branch'?[16,20,24,27,31,34,36,41,44]:[18,21,30,34,40,45,48,51,58];
      pickIdx.forEach((idx,k)=>{
        const p=starSrc[idx];if(!p)return;
        const sx=p[0]-8,sy=p[1]-65,wy=p[1]-8,isBig=p[2]||k===1||k===2||k===7;
        const dur=(2.4+(k%5)*0.45).toFixed(2),del=(-(k*0.63)).toFixed(2);
        nightBits+=`<span class="den-night-star${isBig?' big':''}" data-star-idx="${idx}" data-sx="${sx}" data-sy="${sy}" role="button" tabindex="0" aria-label="Musical star ${k+1}" style="left:${sx}px;top:${wy}px;--tw-dur:${dur}s;--tw-del:${del}s"></span>`;
      });
    }
    // the mockups carry their own lighting, so no ambient tint over them (night stays the approved true night); dusk keeps its warm wash
    return `<div class="den-wrap ios-den-stage den-scenery" data-den="${st.denId}" data-tod="${st.presetId}" data-scenery="${when}" data-set="${set}" data-sprite-protect="1" style="position:absolute;left:0;top:${-DEN_OY}px;width:180px;height:320px;overflow:hidden;pointer-events:none;z-index:0">`+
      planes+nightBits+
      `<div class="den-tint" data-sprite-protect="1" style="position:absolute;left:-8px;top:-8px;width:196px;height:336px;z-index:12;pointer-events:none;background:${when==='day'&&st.presetId==='cozy_dusk'?rgba:'transparent'}"></div>`+
      `<canvas class="den-motes" width="196" height="336" aria-hidden="true" style="position:absolute;left:-8px;top:-8px;width:196px;height:336px;z-index:16;pointer-events:none"></canvas>`+
      `</div>`;
  }
  function mount(scEl,opts){
    if(!scEl)return null;
    opts=opts||{};
    const fam=opts.fam||(W.__echo&&W.__echo.state&&W.__echo.state.kind)||'slyte';
    const scId=opts.sceneId||(scEl.className&&(/sc-([a-z0-9_]+)/.exec(scEl.className)||[])[1])||'clearing';
    const p=presetForHour(opts.tod);
    const d=denFor(fam,scId);
    const existing=scEl.querySelector?scEl.querySelector('.den-wrap'):null;
    if(existing)existing.remove();
    const oldRoom=scEl.querySelector?scEl.querySelector('.room-wrap'):null;if(oldRoom)oldRoom.remove();
    // indoor scenes (sunbeam room, basket room, library, window, shelf) keep their own baked room art: the den layer sets are all
    // outdoor (the 'sunbeam_attic' planes are a sky + trees + grass placeholder) and would paint a meadow over the house cat's room
    st.room=false;
    try{if(W.ENV_HOTSPOTS&&W.ENV_HOTSPOTS.isIndoor&&W.ENV_HOTSPOTS.isIndoor(scId,fam)){
      const old=scEl.querySelector?scEl.querySelector('.room-wrap'):null;if(old)old.remove();
      // Wave 3: the house cat's sunbeam room gets its own layered room scenery (window sky behind the room); other indoor scenes keep their baked art
      if(!ROOM_SCENES[scId]||opts.flat){st.denId=null;return null}
      st.room=true;st.denId=null;st.presetId=p.id;
      if(scEl.insertAdjacentHTML)scEl.insertAdjacentHTML('afterbegin',html(scId,fam,p.id));
      syncDom(scEl);live(scEl);
      return scEl.querySelector?scEl.querySelector('.room-wrap'):null}}catch(e){if(st.room)throw e}
    st.denId=d.den_id;st.presetId=p.id;
    if(scEl.insertAdjacentHTML)scEl.insertAdjacentHTML('afterbegin',html(scId,fam,p.id));
    applyPresetToDom(scEl,p);
    syncDom(scEl);
    // Preload layer images for compositeBack
    ['L0','L1','L2','L3','L4'].forEach(lid=>{
      const u=layerUrl(d,lid);
      if(u&&!st.layerImgs[u]){const im=new Img();im.src=u;st.layerImgs[u]=im}
    });
    drawMotes(scEl,p);
    live(scEl);
    return scEl.querySelector?scEl.querySelector('.den-wrap'):null;
  }
  // H6: the den is alive by default: DeviceOrientation -> critically damped spring (60fps rAF) + drifting motes.
  // iOS asks for motion permission on the first tap (no prompt otherwise). lowFx / reduced motion / S.gyroParallax===false: static.
  let gyroWired=false,loopOn=false,lastT=0,motes=[];
  function wireGyro(){
    if(gyroWired||typeof W.addEventListener!=='function')return;gyroWired=true;
    const onOri=e=>{if(e.beta==null)return;const now=Date.now(),dt=lastT?Math.min(.1,(now-lastT)/1000):1/60;setTilt(e.beta,e.gamma,{raw:true,dt})};
    const DOE=W.DeviceOrientationEvent;
    if(DOE&&typeof DOE.requestPermission==='function'){
      const ask=()=>{W.removeEventListener('pointerdown',ask,true);DOE.requestPermission().then(r=>{if(r==='granted')W.addEventListener('deviceorientation',onOri)}).catch(()=>{})};
      W.addEventListener('pointerdown',ask,true);
    }else if(DOE)W.addEventListener('deviceorientation',onOri);
  }
  function seedMotes(p){
    const wm=p&&p.weather_motes;motes=[];if(!wm)return;
    const isNight=p.id==='starlight_night';
    const n=lowFxNow()?wm.lowfx_count:Math.max(wm.max_count,isNight?14:14),r=rng(p.id.length*131+n);
    if(isNight){
      for(let i=0;i<n;i++){
        const fly=i<10;
        const sp=fly?(2.2+r()*3.0):(1.4+r()*1.8);
        motes.push({
          kind:fly?'firefly':'mote',
          x:14+r()*168,y:fly?(142+r()*124):(68+r()*72),
          vx:(r()-.5)*sp,vy:fly?((r()-.5)*sp*.6):(-sp*.25),
          ph:r()*6.28,ph2:r()*6.28,
          c:fly?(i%2?'#FFE875':'#FFF7BC'):'#DCE6FF',
          big:fly&&i%3===0
        });
      }
      return;
    }
    const dayColors=['#FFF6C4','#FFEAA0','#A8DF8E','#C4ECAA','#FFD6E5'];
    for(let i=0;i<n;i++){
      const petal=i%3===0;
      const sp=wm.speed_px_s[0]+r()*(wm.speed_px_s[1]-wm.speed_px_s[0]);
      motes.push({
        kind:petal?'petal':'mote',
        x:10+r()*174,y:64+r()*196,
        vx:petal?(2.4+r()*2.8):((r()-.5)*sp*.7),
        vy:petal?(2.2+r()*2.6):(-sp*(.22+r()*.32)),
        ph:r()*6.28,ph2:r()*6.28,
        c:petal?dayColors[2+(i%3)]:dayColors[i%2],
        big:i%4===0
      });
    }
  }
  function stepMotes(cv,dt){
    const cx=cv.getContext&&cv.getContext('2d');if(!cx)return;cx.clearRect(0,0,196,336);
    for(const m of motes){
      m.ph+=dt*(m.kind==='firefly'?1.6:2.0);m.ph2=(m.ph2||0)+dt*1.1;
      if(m.kind==='firefly'){
        m.x+=(m.vx+Math.sin(m.ph*.9)*2.6)*dt;
        m.y+=(m.vy+Math.cos(m.ph2*1.3)*1.8)*dt;
        if(m.y<132)m.y=266;if(m.y>272)m.y=138;if(m.x<8)m.x=186;if(m.x>188)m.x=10;
        const glow=0.35+0.65*(0.5+0.5*Math.sin(m.ph*1.4));
        const rx=Math.round(m.x),ry=Math.round(m.y);
        cx.fillStyle=`rgba(255,232,122,${(glow*0.28).toFixed(2)})`;
        cx.fillRect(rx-2,ry-2,m.big?6:5,m.big?6:5);
        cx.fillStyle=`rgba(255,246,188,${(glow*0.58).toFixed(2)})`;
        cx.fillRect(rx-1,ry-1,m.big?4:3,m.big?4:3);
        cx.fillStyle=m.c;
        cx.fillRect(rx,ry,m.big?2:1,m.big?2:1);
      }else if(m.kind==='petal'){
        m.x+=(m.vx+Math.sin(m.ph)*2.2)*dt;
        m.y+=m.vy*dt;
        if(m.y>274){m.y=66;m.x=8+((m.x+53)%176)}
        if(m.x>190)m.x=6;if(m.x<4)m.x=188;
        cx.fillStyle=m.c;
        const horiz=Math.sin(m.ph*2)>0;
        cx.fillRect(Math.round(m.x),Math.round(m.y),horiz?2:1,horiz?1:2);
      }else{
        m.x+=(m.vx+Math.sin(m.ph)*1.1)*dt;m.y+=m.vy*dt;
        if(m.y<64)m.y=262;if(m.x<4)m.x=188;if(m.x>190)m.x=6;
        if(Math.sin(m.ph*1.7)>-.55){cx.fillStyle=m.c;const s=m.big?2:1;cx.fillRect(Math.round(m.x),Math.round(m.y),s,s)}
      }
    }
  }
  function live(scEl){
    if(typeof W.requestAnimationFrame!=='function')return false;
    wireGyro();seedMotes(PRESETS[st.presetId]);st.liveEl=scEl;
    if(loopOn)return true;loopOn=true;lastT=0;
    const tick=t=>{const el=st.liveEl;if(!el||!el.isConnected||!el.querySelector('.den-wrap,.room-wrap')){loopOn=false;return}
      const dt=lastT?Math.min(.1,(t-lastT)/1000):1/60;lastT=t;
      if(!isBypassed())stepSpring(dt);
      if(!isBypassed()&&el.querySelector('.den-scenery')){driftT=t;syncDom(el)}
      const cv=el.querySelector('canvas.den-motes');if(cv&&!lowFxNow())stepMotes(cv,dt);
      W.requestAnimationFrame(tick)};
    W.requestAnimationFrame(tick);return true;
  }
  function drawMotes(scEl,preset){
    try{
      const cv=scEl&&scEl.querySelector?scEl.querySelector('canvas.den-motes'):null;
      if(!cv||!cv.getContext)return;
      const cx=cv.getContext('2d');cx.clearRect(0,0,196,336);
      const p=preset||presetForHour(st.presetId),wm=p.weather_motes;
      if(!wm)return;
      const n=lowFxNow()?wm.lowfx_count:wm.max_count;
      const r=rng(p.id.length*97+n);
      for(let i=0;i<n;i++){
        const x=12+Math.floor(r()*172),y=16+Math.floor(r()*240);
        cx.fillStyle=wm.colors_hex[i%wm.colors_hex.length];
        cx.fillRect(x,y,i%3===0?2:1,i%3===0?2:1);
      }
    }catch(e){}
  }
  function compositeBack(cx,scEl,org){   // org: the den wrap's top-left in the canvas (default: #sc-space, wrap at 0,-DEN_OY)
    if(!cx)return false;const ox=org?org.x:0,oy=org?org.y:-DEN_OY;
    const d=DENS[st.denId]||DENS.moss_hollow;
    let drew=false;
    const sw=st.room?(st.presetId==='starlight_night'?'night':'day'):sceneryWhen(d.den_id,st.presetId);
    if(sw){sceneryList(st.room?'room':SCENERY_DENS[d.den_id],sw).forEach(([f,lid,,par])=>{if(lid==='FF')return;const u='px/dens/scenery/'+f+'.png';let im=st.layerImgs[u];
        if(!im){im=st.layerImgs[u]=new Img();im.src=u}
        if(im.complete&&im.naturalWidth){const o=offsetForLayer(par);cx.drawImage(im,Math.round(ox-8+o.dx),Math.round(oy-8+o.dy),196,336);drew=true}});
      return drew}
    ['L0','L1','L2','L3'].forEach(lid=>{
      const u=layerUrl(d,lid),im=st.layerImgs[u];
      if(im&&im.complete&&im.naturalWidth){
        const o=offsetForLayer(lid);
        cx.drawImage(im,Math.round(ox-8+o.dx),Math.round(oy-8+o.dy),196,336);
        drew=true;
      }
    });
    return drew;
  }
  return {
    config:DEN_CFG,
    schema:DEN_CFG,
    viewport:V,
    gyroscope:G,
    presets:PRESETS,
    dens:DENS,
    planes:PLANES,
    state:st,
    isBypassed,
    presetForHour,
    setPreset,
    denFor,
    layerUrl,
    recenter,
    setTilt,
    stepSpring,
    offsetForLayer,
    html,
    mount,
    drawMotes,
    compositeBack,DEN_OY,
    syncDom,nightStars:NIGHT_STARS,branchNightStars:BRANCH_NIGHT_STARS,roomNightStars:ROOM_NIGHT_STARS,
    flatArt:(fam,sceneId,tod)=>{try{const sid=String(sceneId||''),night=['evening','night'].includes(String(tod))||tod==='starlight_night';
      if(ROOM_SCENES[sid])return 'px/dens/scenery/flat_room_'+(night?'night':'day')+'.png';
      if(W.ENV_HOTSPOTS&&W.ENV_HOTSPOTS.isIndoor&&W.ENV_HOTSPOTS.isIndoor(sid,fam))return null;
      const set=SCENERY_DENS[denFor(fam,sid).den_id];return set?'px/dens/scenery/flat_'+set+'_'+(night?'night':'day')+'.png':null}catch(e){return null}},
    live,
    solar:()=>SOLAR.at(Date.now()+(((W.__echo&&W.__echo.state)||{}).clockOffset||0))
  };
})();
W.DEN=DEN;

// =========================================================================
// Deliverable 4: Interactive Environment Hotspots on Home/Care Stage
// =========================================================================
const DEFAULT_HOTSPOTS={"_schema": "echo-scenes-hotspots-v1", "_version": "2.0.0", "_owner": "Pixal (iOS UI & Environment Designer) — shared across iOS/Web (Jay) and Handheld Firmware (Zane)", "scales": {"slyte": ["d4", "e4", "f#4", "a4", "b4", "d5", "e5", "f#5", "a5"], "whimber": ["f4", "g4", "bb4", "c5", "d5", "f5", "g5", "bb5"], "twitchel": ["f4", "g4", "a4", "c5", "d5", "f5", "g5", "a5"], "cloverkin": ["g4", "a4", "b4", "d5", "e5", "g5"], "tidelings": ["d4", "e4", "f#4", "a4", "b4", "d5"], "glimmerlings": ["e4", "f#4", "g#4", "a#4", "b4", "c#5", "e5"]}, "fx_particle_sheet": {"path": "px/scenes/fx/fx_musical_notes_pollen.png", "cell_wh": [16, 16], "cells": ["note_eighth_gold", "note_beamed_rose", "note_star_lilac", "pollen_burst_1", "pollen_burst_2", "petal_twinkle"]}, "scenes": {"clearing": [{"id": "clearing_flower_1", "label": "Meadow Bellflower Cluster", "hh_label": "Blossom Bush Bellflowers", "kind": "flower", "wp": "flower_patch", "x": 42, "y": 276, "w": 18, "h": 18, "phone": {"x": 42, "y": 276, "w": 18, "h": 18}, "hh": {"x": 8, "y": 27, "w": 8, "h": 8}, "hh_120x160": {"x": 32, "y": 102, "w": 14, "h": 14}, "notes": ["d4", "f#4"], "scientific_pitches": ["D4", "F#4"], "midi": [62, 66], "hz": [293.66, 369.99], "degrees": [1, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "clearing_flower_2", "label": "Golden Sun-Daisy Patch", "kind": "flower", "wp": "flower_patch", "x": 76, "y": 292, "w": 16, "h": 16, "phone": {"x": 76, "y": 292, "w": 16, "h": 16}, "hh": {"x": 28, "y": 28, "w": 8, "h": 8}, "hh_120x160": {"x": 56, "y": 103, "w": 14, "h": 14}, "notes": ["f#4", "a4"], "scientific_pitches": ["F#4", "A4"], "midi": [66, 69], "hz": [369.99, 440.0], "degrees": [3, 5], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "clearing_mushroom", "label": "Mossy Fairy-Ring Mushrooms", "hh_label": "Oak Root Blooms", "kind": "mushroom", "wp": "leaf_pile", "x": 117, "y": 292, "w": 16, "h": 12, "phone": {"x": 117, "y": 292, "w": 16, "h": 12}, "hh": {"x": 6, "y": 52, "w": 8, "h": 8}, "hh_120x160": {"x": 8, "y": 105, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [5, 8], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_day": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_twi": "px/scenes/fx/prop_mushroom_ring_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "clearing_bell", "label": "Hollow Log Song-Bell & Blooms", "hh_label": "Oak Trunk Bell", "kind": "bell", "wp": "log_mouth", "x": 132, "y": 228, "w": 16, "h": 16, "phone": {"x": 132, "y": 228, "w": 16, "h": 16}, "hh": {"x": 46, "y": 28, "w": 8, "h": 8}, "hh_120x160": {"x": 103, "y": 103, "w": 14, "h": 14}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "grove": [{"id": "grove_mushroom_1", "label": "Hollow Log Spotted Mushrooms", "kind": "mushroom", "wp": "log_peek", "x": 48, "y": 284, "w": 16, "h": 16, "phone": {"x": 48, "y": 284, "w": 16, "h": 16}, "hh": {"x": 15, "y": 53, "w": 8, "h": 8}, "hh_120x160": {"x": 11, "y": 107, "w": 14, "h": 14}, "notes": ["d4", "a4"], "scientific_pitches": ["D4", "A4"], "midi": [62, 69], "hz": [293.66, 440.0], "degrees": [1, 5], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_day": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_twi": "px/scenes/fx/prop_mushroom_ring_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "grove_flower_1", "label": "Autumn Crocus Cluster", "kind": "flower", "wp": "leaf_pile", "x": 72, "y": 276, "w": 16, "h": 16, "phone": {"x": 72, "y": 276, "w": 16, "h": 16}, "hh": {"x": 26, "y": 28, "w": 8, "h": 8}, "hh_120x160": {"x": 36, "y": 104, "w": 14, "h": 14}, "notes": ["e4", "f#4"], "scientific_pitches": ["E4", "F#4"], "midi": [64, 66], "hz": [329.63, 369.99], "degrees": [2, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "grove_bough", "label": "Russet Maple Leaf Pile", "hh_label": "Fence Bellflowers", "kind": "bough", "wp": "leaf_pile", "x": 124, "y": 258, "w": 18, "h": 16, "phone": {"x": 124, "y": 258, "w": 18, "h": 16}, "hh": {"x": 2, "y": 46, "w": 8, "h": 8}, "hh_120x160": {"x": 68, "y": 104, "w": 14, "h": 14}, "notes": ["a4", "b4"], "scientific_pitches": ["A4", "B4"], "midi": [69, 71], "hz": [440.0, 493.88], "degrees": [5, 6], "key": "D major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "grove_lantern", "label": "Amber Acorn Post Lantern", "kind": "lantern", "wp": "lantern", "x": 156, "y": 228, "w": 16, "h": 18, "phone": {"x": 156, "y": 228, "w": 16, "h": 18}, "hh": {"x": 50, "y": 44, "w": 8, "h": 9}, "hh_120x160": {"x": 105, "y": 104, "w": 14, "h": 16}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "meadow": [{"id": "meadow_flower_1", "label": "West Hillside Bellflowers", "kind": "flower", "wp": "flowers", "x": 38, "y": 276, "w": 16, "h": 16, "phone": {"x": 38, "y": 276, "w": 16, "h": 16}, "hh": {"x": 13, "y": 50, "w": 8, "h": 8}, "hh_120x160": {"x": 16, "y": 107, "w": 14, "h": 14}, "notes": ["d4", "f#4"], "scientific_pitches": ["D4", "F#4"], "midi": [62, 66], "hz": [293.66, 369.99], "degrees": [1, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "meadow_flower_2", "label": "Center Meadow Sun-Daisies", "hh_label": "Little Tree Daisies", "kind": "flower", "wp": "flowers", "x": 96, "y": 290, "w": 16, "h": 16, "phone": {"x": 96, "y": 290, "w": 16, "h": 16}, "hh": {"x": 30, "y": 50, "w": 7, "h": 7}, "hh_120x160": {"x": 37, "y": 103, "w": 14, "h": 14}, "notes": ["f#4", "a4"], "scientific_pitches": ["F#4", "A4"], "midi": [66, 69], "hz": [369.99, 440.0], "degrees": [3, 5], "key": "D major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "meadow_flower_3", "label": "East Starlight Wildflowers", "kind": "flower", "wp": "flowers", "x": 136, "y": 278, "w": 16, "h": 16, "phone": {"x": 136, "y": 278, "w": 16, "h": 16}, "hh": {"x": 38, "y": 50, "w": 7, "h": 7}, "hh_120x160": {"x": 85, "y": 104, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [5, 8], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "meadow_bell", "label": "Pennant Signpost Chime", "hh_label": "Big Oak Bell", "kind": "bell", "wp": "tall_grass", "x": 152, "y": 214, "w": 16, "h": 18, "phone": {"x": 152, "y": 214, "w": 16, "h": 18}, "hh": {"x": 46, "y": 36, "w": 8, "h": 8}, "hh_120x160": {"x": 106, "y": 103, "w": 14, "h": 14}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "branch": [{"id": "branch_bough", "label": "Canopy Leafy Twig Cluster", "kind": "bough", "wp": "branch_tip", "x": 16, "y": 172, "w": 16, "h": 16, "phone": {"x": 16, "y": 172, "w": 16, "h": 16}, "hh": {"x": 4, "y": 46, "w": 8, "h": 8}, "hh_120x160": {"x": 10, "y": 74, "w": 14, "h": 14}, "notes": ["c5", "d5"], "scientific_pitches": ["C5", "D5"], "midi": [72, 74], "hz": [523.25, 587.33], "degrees": [2, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "branch_flower_1", "label": "Mossy Root Star-Blooms", "kind": "flower", "wp": "grass_l", "x": 52, "y": 284, "w": 16, "h": 16, "phone": {"x": 52, "y": 284, "w": 16, "h": 16}, "hh": {"x": 20, "y": 50, "w": 8, "h": 8}, "hh_120x160": {"x": 32, "y": 108, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "branch_flower_2", "label": "East Lawn Moon-Bellflowers", "hh_label": "Moss Ledge Bellflowers", "kind": "flower", "wp": "grass_r", "x": 96, "y": 296, "w": 16, "h": 16, "phone": {"x": 96, "y": 296, "w": 16, "h": 16}, "hh": {"x": 37, "y": 48, "w": 8, "h": 8}, "hh_120x160": {"x": 70, "y": 108, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}], "library": [{"id": "library_lantern", "label": "Rafter Reading Star-Lantern", "kind": "lantern", "wp": "lantern", "x": 26, "y": 120, "w": 16, "h": 18, "phone": {"x": 26, "y": 120, "w": 16, "h": 18}, "hh": {"x": 8, "y": 22, "w": 8, "h": 9}, "hh_120x160": {"x": 16, "y": 92, "w": 14, "h": 16}, "notes": ["bb4", "f5"], "scientific_pitches": ["Bb4", "F5"], "midi": [70, 77], "hz": [466.16, 698.46], "degrees": [1, 5], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "library_bell", "label": "Celestial Brass Mobile & Window", "kind": "bell", "wp": "window_sill", "x": 120, "y": 122, "w": 16, "h": 16, "phone": {"x": 120, "y": 122, "w": 16, "h": 16}, "hh": {"x": 28, "y": 14, "w": 8, "h": 8}, "hh_120x160": {"x": 82, "y": 88, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "library_flower", "label": "Window-Sill Starlight Planter", "kind": "flower", "wp": "window_sill", "x": 76, "y": 280, "w": 16, "h": 16, "phone": {"x": 76, "y": 280, "w": 16, "h": 16}, "hh": {"x": 22, "y": 20, "w": 8, "h": 8}, "hh_120x160": {"x": 52, "y": 76, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "library_mushroom", "label": "Storybook Nook Chime Trinket", "kind": "mushroom", "wp": "book_stack", "x": 138, "y": 274, "w": 16, "h": 16, "phone": {"x": 138, "y": 274, "w": 16, "h": 16}, "hh": {"x": 46, "y": 36, "w": 8, "h": 8}, "hh_120x160": {"x": 106, "y": 102, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}], "hilltop": [{"id": "hilltop_flower_1", "label": "West Crest Starlight Blooms", "kind": "flower", "wp": "blanket", "x": 20, "y": 288, "w": 16, "h": 16, "phone": {"x": 20, "y": 288, "w": 16, "h": 16}, "hh": {"x": 5, "y": 44, "w": 6, "h": 6}, "hh_120x160": {"x": 3, "y": 106, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "hilltop_flower_2", "label": "Picnic Blanket Bellflowers", "hh_label": "Hedge Bellflowers", "kind": "flower", "wp": "blanket", "x": 98, "y": 294, "w": 16, "h": 16, "phone": {"x": 98, "y": 294, "w": 16, "h": 16}, "hh": {"x": 26, "y": 38, "w": 8, "h": 8}, "hh_120x160": {"x": 50, "y": 105, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "hilltop_bough", "label": "Gnarled Hilltop Blossom Bough", "kind": "bough", "wp": "tree_branch", "x": 32, "y": 180, "w": 16, "h": 16, "phone": {"x": 32, "y": 180, "w": 16, "h": 16}, "hh": {"x": 6, "y": 22, "w": 8, "h": 8}, "hh_120x160": {"x": 20, "y": 80, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "hilltop_lantern", "label": "Log Bench Moss & Star Chime", "hh_label": "Oak Tree Lantern", "kind": "lantern", "wp": "bench", "x": 126, "y": 236, "w": 16, "h": 18, "phone": {"x": 126, "y": 236, "w": 16, "h": 18}, "hh": {"x": 46, "y": 46, "w": 8, "h": 9}, "hh_120x160": {"x": 102, "y": 104, "w": 14, "h": 16}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "twitchel_grove": [{"id": "tw_grove_flower_1", "label": "Sunbeam Grove Daisy Patch", "kind": "flower", "wp": "leaf_pile", "x": 50, "y": 278, "w": 16, "h": 16, "phone": {"x": 50, "y": 278, "w": 16, "h": 16}, "hh": {"x": 16, "y": 54, "w": 7, "h": 7}, "hh_120x160": {"x": 11, "y": 107, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_grove_bough", "label": "Autumn Leaf & Yarn Pile", "hh_label": "Fence Bellflowers", "kind": "bough", "wp": "leaf_pile", "x": 124, "y": 258, "w": 18, "h": 16, "phone": {"x": 124, "y": 258, "w": 18, "h": 16}, "hh": {"x": 2, "y": 46, "w": 8, "h": 8}, "hh_120x160": {"x": 68, "y": 104, "w": 14, "h": 14}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "tw_grove_lantern", "label": "Warm Grove Post Lantern", "kind": "lantern", "wp": "lantern", "x": 156, "y": 228, "w": 16, "h": 18, "phone": {"x": 156, "y": 228, "w": 16, "h": 18}, "hh": {"x": 50, "y": 44, "w": 8, "h": 9}, "hh_120x160": {"x": 105, "y": 104, "w": 14, "h": 16}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "tw_grove_mushroom", "label": "Peek-Box Clover & Blooms", "hh_label": "Picket Fence Blooms", "kind": "mushroom", "wp": "log_peek", "x": 74, "y": 282, "w": 16, "h": 16, "phone": {"x": 74, "y": 282, "w": 16, "h": 16}, "hh": {"x": 25, "y": 54, "w": 7, "h": 7}, "hh_120x160": {"x": 36, "y": 104, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}], "twitchel_meadow": [{"id": "tw_meadow_flower_1", "label": "West Meadow Rose-Bellflowers", "kind": "flower", "wp": "flowers", "x": 38, "y": 276, "w": 16, "h": 16, "phone": {"x": 38, "y": 276, "w": 16, "h": 16}, "hh": {"x": 13, "y": 50, "w": 7, "h": 7}, "hh_120x160": {"x": 2, "y": 106, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_meadow_flower_2", "label": "Sunbeam Patch Daisies", "kind": "flower", "wp": "flowers", "x": 94, "y": 290, "w": 16, "h": 16, "phone": {"x": 94, "y": 290, "w": 16, "h": 16}, "hh": {"x": 21, "y": 50, "w": 7, "h": 7}, "hh_120x160": {"x": 36, "y": 103, "w": 14, "h": 14}, "notes": ["a4", "c5"], "scientific_pitches": ["A4", "C5"], "midi": [69, 72], "hz": [440.0, 523.25], "degrees": [3, 5], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_meadow_flower_3", "label": "Golden Tall-Sunflower", "kind": "flower", "wp": "flowers", "x": 104, "y": 276, "w": 16, "h": 16, "phone": {"x": 104, "y": 276, "w": 16, "h": 16}, "hh": {"x": 36, "y": 48, "w": 8, "h": 8}, "hh_120x160": {"x": 74, "y": 108, "w": 14, "h": 14}, "notes": ["c5", "d5"], "scientific_pitches": ["C5", "D5"], "midi": [72, 74], "hz": [523.25, 587.33], "degrees": [5, 6], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_meadow_bell", "label": "Ribbon Bell-Post Chime", "hh_label": "Oak Tree Bell", "kind": "bell", "wp": "signpost", "x": 150, "y": 214, "w": 16, "h": 26, "phone": {"x": 150, "y": 214, "w": 16, "h": 26}, "hh": {"x": 44, "y": 28, "w": 8, "h": 8}, "hh_120x160": {"x": 102, "y": 103, "w": 14, "h": 14}, "notes": ["d5", "f5"], "scientific_pitches": ["D5", "F5"], "midi": [74, 77], "hz": [587.33, 698.46], "degrees": [6, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "twitchel_garden": [{"id": "tw_garden_flower_1", "label": "West Picket Sunflowers", "kind": "flower", "wp": "flowers", "x": 32, "y": 280, "w": 16, "h": 16, "phone": {"x": 32, "y": 280, "w": 16, "h": 16}, "hh": {"x": 2, "y": 32, "w": 7, "h": 7}, "hh_120x160": {"x": 2, "y": 100, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_garden_flower_2", "label": "Windowsill Planter Flowerbox", "kind": "flower", "wp": "flowers", "x": 92, "y": 293, "w": 20, "h": 16, "phone": {"x": 92, "y": 293, "w": 20, "h": 16}, "hh": {"x": 22, "y": 32, "w": 12, "h": 8}, "hh_120x160": {"x": 54, "y": 104, "w": 18, "h": 14}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_garden_bell", "label": "East Garden Bellflowers", "kind": "bell", "wp": "basket_door", "x": 138, "y": 280, "w": 16, "h": 16, "phone": {"x": 138, "y": 280, "w": 16, "h": 16}, "hh": {"x": 46, "y": 32, "w": 7, "h": 7}, "hh_120x160": {"x": 100, "y": 102, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_garden_lantern", "label": "Center Lawn Star-Daisies", "kind": "lantern", "wp": "sun_rock", "x": 94, "y": 294, "w": 16, "h": 16, "phone": {"x": 94, "y": 294, "w": 16, "h": 16}, "hh": {"x": 37, "y": 40, "w": 6, "h": 7}, "hh_120x160": {"x": 78, "y": 102, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}], "stream": [{"id": "stream_1", "label": "Hollow Log Spotted Mushrooms", "kind": "mushroom", "wp": "log_peek", "x": 48, "y": 284, "w": 16, "h": 16, "phone": {"x": 48, "y": 284, "w": 16, "h": 16}, "hh": {"x": 16, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 22, "y": 126, "w": 14, "h": 14}, "notes": ["d4", "a4"], "scientific_pitches": ["D4", "A4"], "midi": [62, 69], "hz": [293.66, 440.0], "degrees": [1, 5], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_day": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_twi": "px/scenes/fx/prop_mushroom_ring_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stream_2", "label": "Autumn Crocus Cluster", "kind": "flower", "wp": "leaf_pile", "x": 72, "y": 276, "w": 16, "h": 16, "phone": {"x": 72, "y": 276, "w": 16, "h": 16}, "hh": {"x": 24, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 44, "y": 134, "w": 14, "h": 14}, "notes": ["e4", "f#4"], "scientific_pitches": ["E4", "F#4"], "midi": [64, 66], "hz": [329.63, 369.99], "degrees": [2, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stream_3", "label": "Russet Maple Leaf Pile", "kind": "bough", "wp": "leaf_pile", "x": 124, "y": 258, "w": 18, "h": 16, "phone": {"x": 124, "y": 258, "w": 18, "h": 16}, "hh": {"x": 42, "y": 54, "w": 8, "h": 8}, "hh_120x160": {"x": 86, "y": 128, "w": 14, "h": 14}, "notes": ["a4", "b4"], "scientific_pitches": ["A4", "B4"], "midi": [69, 71], "hz": [440.0, 493.88], "degrees": [5, 6], "key": "D major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "stream_4", "label": "Amber Acorn Post Lantern", "kind": "lantern", "wp": "lantern", "x": 156, "y": 228, "w": 16, "h": 18, "phone": {"x": 156, "y": 228, "w": 16, "h": 18}, "hh": {"x": 50, "y": 44, "w": 8, "h": 9}, "hh_120x160": {"x": 104, "y": 114, "w": 14, "h": 16}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "stone": [{"id": "stone_1", "label": "Meadow Bellflower Cluster", "kind": "flower", "wp": "flower_patch", "x": 42, "y": 276, "w": 18, "h": 18, "phone": {"x": 42, "y": 276, "w": 18, "h": 18}, "hh": {"x": 14, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 20, "y": 124, "w": 14, "h": 14}, "notes": ["d4", "f#4"], "scientific_pitches": ["D4", "F#4"], "midi": [62, 66], "hz": [293.66, 369.99], "degrees": [1, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stone_2", "label": "Golden Sun-Daisy Patch", "kind": "flower", "wp": "flower_patch", "x": 76, "y": 292, "w": 16, "h": 16, "phone": {"x": 76, "y": 292, "w": 16, "h": 16}, "hh": {"x": 24, "y": 60, "w": 8, "h": 8}, "hh_120x160": {"x": 52, "y": 134, "w": 14, "h": 14}, "notes": ["f#4", "a4"], "scientific_pitches": ["F#4", "A4"], "midi": [66, 69], "hz": [369.99, 440.0], "degrees": [3, 5], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stone_3", "label": "Mossy Fairy-Ring Mushrooms", "kind": "mushroom", "wp": "leaf_pile", "x": 26, "y": 270, "w": 16, "h": 16, "phone": {"x": 26, "y": 270, "w": 16, "h": 16}, "hh": {"x": 6, "y": 52, "w": 8, "h": 8}, "hh_120x160": {"x": 12, "y": 112, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [5, 8], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_day": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_twi": "px/scenes/fx/prop_mushroom_ring_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stone_4", "label": "Hollow Log Song-Bell & Blooms", "kind": "bell", "wp": "log_mouth", "x": 132, "y": 228, "w": 16, "h": 16, "phone": {"x": 132, "y": 228, "w": 16, "h": 16}, "hh": {"x": 44, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 94, "y": 122, "w": 14, "h": 14}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "garden": [{"id": "garden_1", "label": "West Picket Sunflowers", "kind": "flower", "wp": "flowers", "x": 32, "y": 280, "w": 16, "h": 16, "phone": {"x": 32, "y": 280, "w": 16, "h": 16}, "hh": {"x": 12, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 18, "y": 126, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "garden_2", "label": "Windowsill Planter Flowerbox", "kind": "flower", "wp": "flowers", "x": 78, "y": 274, "w": 20, "h": 16, "phone": {"x": 78, "y": 274, "w": 20, "h": 16}, "hh": {"x": 22, "y": 32, "w": 12, "h": 8}, "hh_120x160": {"x": 54, "y": 104, "w": 18, "h": 14}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "garden_3", "label": "East Garden Bellflowers", "kind": "bell", "wp": "basket_door", "x": 138, "y": 280, "w": 16, "h": 16, "phone": {"x": 138, "y": 280, "w": 16, "h": 16}, "hh": {"x": 44, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 94, "y": 128, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "garden_4", "label": "Center Lawn Star-Daisies", "kind": "lantern", "wp": "sun_rock", "x": 94, "y": 294, "w": 16, "h": 16, "phone": {"x": 94, "y": 294, "w": 16, "h": 16}, "hh": {"x": 28, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 64, "y": 136, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}], "roof": [{"id": "roof_2", "label": "Canopy Leafy Twig Cluster", "kind": "bough", "wp": "branch_tip", "x": 16, "y": 172, "w": 16, "h": 16, "phone": {"x": 16, "y": 172, "w": 16, "h": 16}, "hh": {"x": 4, "y": 46, "w": 8, "h": 8}, "hh_120x160": {"x": 10, "y": 74, "w": 14, "h": 14}, "notes": ["c5", "d5"], "scientific_pitches": ["C5", "D5"], "midi": [72, 74], "hz": [523.25, 587.33], "degrees": [2, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "roof_3", "label": "Mossy Root Star-Blooms", "kind": "flower", "wp": "grass_l", "x": 52, "y": 284, "w": 16, "h": 16, "phone": {"x": 52, "y": 284, "w": 16, "h": 16}, "hh": {"x": 20, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 34, "y": 134, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "roof_4", "label": "East Lawn Moon-Bellflowers", "kind": "flower", "wp": "grass_r", "x": 96, "y": 296, "w": 16, "h": 16, "phone": {"x": 96, "y": 296, "w": 16, "h": 16}, "hh": {"x": 38, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 68, "y": 138, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}], "cloud": [{"id": "cloud_1", "label": "West Crest Starlight Blooms", "kind": "flower", "wp": "blanket", "x": 20, "y": 288, "w": 16, "h": 16, "phone": {"x": 20, "y": 288, "w": 16, "h": 16}, "hh": {"x": 8, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 14, "y": 126, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "cloud_2", "label": "Picnic Blanket Bellflowers", "kind": "flower", "wp": "blanket", "x": 98, "y": 294, "w": 16, "h": 16, "phone": {"x": 98, "y": 294, "w": 16, "h": 16}, "hh": {"x": 28, "y": 60, "w": 8, "h": 8}, "hh_120x160": {"x": 66, "y": 134, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "cloud_3", "label": "Gnarled Hilltop Blossom Bough", "kind": "bough", "wp": "tree_branch", "x": 32, "y": 180, "w": 16, "h": 16, "phone": {"x": 32, "y": 180, "w": 16, "h": 16}, "hh": {"x": 6, "y": 22, "w": 8, "h": 8}, "hh_120x160": {"x": 20, "y": 80, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "cloud_4", "label": "Log Bench Moss & Star Chime", "kind": "lantern", "wp": "bench", "x": 126, "y": 236, "w": 16, "h": 18, "phone": {"x": 126, "y": 236, "w": 16, "h": 18}, "hh": {"x": 46, "y": 46, "w": 8, "h": 9}, "hh_120x160": {"x": 94, "y": 122, "w": 14, "h": 16}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "top": [{"id": "top_1", "label": "West Crest Starlight Blooms", "kind": "flower", "wp": "blanket", "x": 20, "y": 288, "w": 16, "h": 16, "phone": {"x": 20, "y": 288, "w": 16, "h": 16}, "hh": {"x": 8, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 14, "y": 126, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "top_2", "label": "Picnic Blanket Bellflowers", "kind": "flower", "wp": "blanket", "x": 98, "y": 294, "w": 16, "h": 16, "phone": {"x": 98, "y": 294, "w": 16, "h": 16}, "hh": {"x": 28, "y": 60, "w": 8, "h": 8}, "hh_120x160": {"x": 66, "y": 134, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "top_3", "label": "Gnarled Hilltop Blossom Bough", "kind": "bough", "wp": "tree_branch", "x": 32, "y": 180, "w": 16, "h": 16, "phone": {"x": 32, "y": 180, "w": 16, "h": 16}, "hh": {"x": 6, "y": 22, "w": 8, "h": 8}, "hh_120x160": {"x": 20, "y": 80, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "top_4", "label": "Log Bench Moss & Star Chime", "kind": "lantern", "wp": "bench", "x": 126, "y": 236, "w": 16, "h": 18, "phone": {"x": 126, "y": 236, "w": 16, "h": 18}, "hh": {"x": 46, "y": 46, "w": 8, "h": 9}, "hh_120x160": {"x": 94, "y": 122, "w": 14, "h": 16}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "window": [{"id": "window_1", "label": "Rafter Reading Star-Lantern", "kind": "lantern", "wp": "lantern", "x": 26, "y": 120, "w": 16, "h": 18, "phone": {"x": 26, "y": 120, "w": 16, "h": 18}, "hh": {"x": 8, "y": 22, "w": 8, "h": 9}, "hh_120x160": {"x": 16, "y": 92, "w": 14, "h": 16}, "notes": ["bb4", "f5"], "scientific_pitches": ["Bb4", "F5"], "midi": [70, 77], "hz": [466.16, 698.46], "degrees": [1, 5], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "window_2", "label": "Celestial Brass Mobile & Window", "kind": "bell", "wp": "window_sill", "x": 120, "y": 122, "w": 16, "h": 16, "phone": {"x": 120, "y": 122, "w": 16, "h": 16}, "hh": {"x": 28, "y": 14, "w": 8, "h": 8}, "hh_120x160": {"x": 82, "y": 88, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "window_3", "label": "Window-Sill Starlight Planter", "kind": "flower", "wp": "window_sill", "x": 76, "y": 280, "w": 16, "h": 16, "phone": {"x": 76, "y": 280, "w": 16, "h": 16}, "hh": {"x": 22, "y": 20, "w": 8, "h": 8}, "hh_120x160": {"x": 52, "y": 76, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "window_4", "label": "Storybook Nook Chime Trinket", "kind": "mushroom", "wp": "book_stack", "x": 138, "y": 274, "w": 16, "h": 16, "phone": {"x": 138, "y": 274, "w": 16, "h": 16}, "hh": {"x": 46, "y": 36, "w": 8, "h": 8}, "hh_120x160": {"x": 96, "y": 124, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}], "yarn": [{"id": "yarn_1", "label": "Sunbeam Grove Daisy Patch", "kind": "flower", "wp": "leaf_pile", "x": 50, "y": 278, "w": 16, "h": 16, "phone": {"x": 50, "y": 278, "w": 16, "h": 16}, "hh": {"x": 16, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 28, "y": 124, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "yarn_2", "label": "Autumn Leaf & Yarn Pile", "kind": "bough", "wp": "leaf_pile", "x": 124, "y": 258, "w": 18, "h": 16, "phone": {"x": 124, "y": 258, "w": 18, "h": 16}, "hh": {"x": 42, "y": 54, "w": 8, "h": 8}, "hh_120x160": {"x": 86, "y": 128, "w": 14, "h": 14}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "yarn_3", "label": "Warm Grove Post Lantern", "kind": "lantern", "wp": "lantern", "x": 156, "y": 228, "w": 16, "h": 18, "phone": {"x": 156, "y": 228, "w": 16, "h": 18}, "hh": {"x": 50, "y": 44, "w": 8, "h": 9}, "hh_120x160": {"x": 104, "y": 114, "w": 14, "h": 16}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "yarn_4", "label": "Peek-Box Clover & Blooms", "kind": "mushroom", "wp": "log_peek", "x": 74, "y": 282, "w": 16, "h": 16, "phone": {"x": 74, "y": 282, "w": 16, "h": 16}, "hh": {"x": 26, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 48, "y": 134, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}], "shelf": [{"id": "shelf_1", "label": "Rafter Reading Star-Lantern", "kind": "lantern", "wp": "lantern", "x": 26, "y": 120, "w": 16, "h": 18, "phone": {"x": 26, "y": 120, "w": 16, "h": 18}, "hh": {"x": 8, "y": 22, "w": 8, "h": 9}, "hh_120x160": {"x": 16, "y": 92, "w": 14, "h": 16}, "notes": ["bb4", "f5"], "scientific_pitches": ["Bb4", "F5"], "midi": [70, 77], "hz": [466.16, 698.46], "degrees": [1, 5], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "shelf_2", "label": "Celestial Brass Mobile & Window", "kind": "bell", "wp": "window_sill", "x": 120, "y": 122, "w": 16, "h": 16, "phone": {"x": 120, "y": 122, "w": 16, "h": 16}, "hh": {"x": 28, "y": 14, "w": 8, "h": 8}, "hh_120x160": {"x": 82, "y": 88, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "shelf_3", "label": "Window-Sill Starlight Planter", "kind": "flower", "wp": "window_sill", "x": 76, "y": 280, "w": 16, "h": 16, "phone": {"x": 76, "y": 280, "w": 16, "h": 16}, "hh": {"x": 22, "y": 20, "w": 8, "h": 8}, "hh_120x160": {"x": 52, "y": 76, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "shelf_4", "label": "Storybook Nook Chime Trinket", "kind": "mushroom", "wp": "book_stack", "x": 138, "y": 274, "w": 16, "h": 16, "phone": {"x": 138, "y": 274, "w": 16, "h": 16}, "hh": {"x": 46, "y": 36, "w": 8, "h": 8}, "hh_120x160": {"x": 96, "y": 124, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}], "_h10": "flowers/mushrooms on turf y268-304; above-ground props overlay:false; branch_lantern removed (H11)", "twitchel_wild_clearing": [{"id": "tw_wild_flower_1", "label": "Wild Rose-Bellflowers", "hh_label": "Mossy Den Rocks", "kind": "flower", "wp": "flower_patch", "x": 42, "y": 276, "w": 18, "h": 18, "phone": {"x": 42, "y": 276, "w": 18, "h": 18}, "hh": {"x": 33, "y": 50, "w": 6, "h": 7}, "hh_120x160": {"x": 70, "y": 98, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "samples": ["music/notes/twitchel_f4.ogg", "music/notes/twitchel_a4.ogg"], "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": true}, {"id": "tw_wild_flower_2", "label": "Meadow Sun-Daisies", "kind": "flower", "wp": "flower_patch", "x": 76, "y": 292, "w": 16, "h": 16, "phone": {"x": 76, "y": 292, "w": 16, "h": 16}, "hh": {"x": 20, "y": 50, "w": 10, "h": 8}, "hh_120x160": {"x": 40, "y": 100, "w": 20, "h": 16}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "musicbox", "samples": ["music/notes/twitchel_g4.ogg", "music/notes/twitchel_c5.ogg"], "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": true}, {"id": "tw_wild_den_bellvine", "label": "Den-Mouth Bell-Vine & Reed Chimes", "kind": "bell", "wp": "den_mouth", "x": 124, "y": 231, "w": 18, "h": 18, "phone": {"x": 124, "y": 231, "w": 18, "h": 18}, "hh": {"x": 40, "y": 45, "w": 8, "h": 8}, "hh_120x160": {"x": 94, "y": 97, "w": 18, "h": 18}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "reed_chime", "samples": ["music/notes/twitchel_c5.ogg", "music/notes/twitchel_f5.ogg"], "fx_strip": "px/scenes/fx/den_bellvine_day.png", "fx_strip_day": "px/scenes/fx/den_bellvine_day.png", "fx_strip_twi": "px/scenes/fx/den_bellvine_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": true, "replaces": "tw_clearing_bell", "sprite": null, "fx_strip_hh_day": "px/scenes/fx/den_bellvine_hh_day.png", "fx_strip_hh_twi": "px/scenes/fx/den_bellvine_hh_twi.png", "frame_wh_hh": [8, 8], "draw_at": {"phone": [125, 232], "hh": [40, 45], "hh_120x160": [95, 112]}, "anim": "overlay:true -> the strip is drawn over the baked frame 0 at draw_at; on tap play frames 1,2,1,0 (110 ms each); 2 notes 140 ms apart", "why": "Kai: no metal bell on a wild den - a natural bell-vine with two hollow reeds, same twitchel notes (C5 sol + F5 high do)"}, {"id": "tw_wild_mushroom", "label": "Mossy Toadstool Cluster", "kind": "mushroom", "wp": "leaf_pile", "x": 24, "y": 276, "w": 16, "h": 16, "phone": {"x": 24, "y": 276, "w": 16, "h": 16}, "hh": {"x": 4, "y": 52, "w": 10, "h": 8}, "hh_120x160": {"x": 8, "y": 104, "w": 20, "h": 16}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "marimba", "samples": ["music/notes/twitchel_a4.ogg", "music/notes/twitchel_d5.ogg"], "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": true}], "twitchel_sunbeam_room": [{"id": "tw_room_yarn", "label": "Yarn Ball", "kind": "toy", "x": 28, "y": 288, "w": 14, "h": 12, "phone": {"x": 28, "y": 288, "w": 14, "h": 12}, "hh": {"x": 12, "y": 48, "w": 7, "h": 7}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "hz": [440.0, 587.33], "key": "F major pentatonic", "instrument": "marimba", "overlay": false}, {"id": "tw_room_toy", "label": "Toy Mouse", "kind": "toy", "x": 152, "y": 296, "w": 10, "h": 8, "phone": {"x": 152, "y": 296, "w": 10, "h": 8}, "hh": {"x": 24, "y": 48, "w": 9, "h": 7}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "hz": [392.0, 523.25], "key": "F major pentatonic", "instrument": "musicbox", "overlay": false}, {"id": "tw_room_plant", "label": "Floor Plant", "kind": "plant", "x": 2, "y": 220, "w": 14, "h": 18, "phone": {"x": 2, "y": 220, "w": 14, "h": 18}, "hh": {"x": 1, "y": 49, "w": 7, "h": 10}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "hz": [349.23, 440.0], "key": "F major pentatonic", "instrument": "harp", "overlay": false}, {"id": "tw_room_purr_bell", "label": "Basket Purr-Bell", "kind": "bell", "x": 156, "y": 231, "w": 12, "h": 10, "phone": {"x": 156, "y": 231, "w": 12, "h": 10}, "hh": {"x": 51, "y": 46, "w": 6, "h": 6}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "hz": [523.25, 698.46], "key": "F major pentatonic", "instrument": "bell", "overlay": false}], "_h_followup": "Pixal h_followup_hotspots_for_jay.json: den bell-vine, twitchel_wild_clearing, sunbeam room props", "barn_hayloft": [{"id": "barn_cowbell", "label": "Rafter Brass Cowbell Chime", "kind": "bell", "wp": "hayloft_perch", "x": 52, "y": 102, "w": 16, "h": 16, "phone": {"x": 52, "y": 102, "w": 16, "h": 16}, "hh": {"x": 14, "y": 14, "w": 8, "h": 8}, "hh_120x160": {"x": 34, "y": 62, "w": 14, "h": 14}, "notes": ["g4", "d5"], "scientific_pitches": ["G4", "D5"], "midi": [67, 74], "hz": [392.0, 587.33], "key": "G major pentatonic", "instrument": "cowbell_chime", "sprite": "px/scenes/fx/farm_cowbell_ring_day.png", "fx_strip": "px/scenes/fx/farm_cowbell_ring_day.png", "fx_strip_day": "px/scenes/fx/farm_cowbell_ring_day.png", "fx_strip_twi": "px/scenes/fx/farm_cowbell_ring_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "barn_clover_1", "label": "Threshold Red-Clover Blooms", "kind": "flower", "wp": "clover_patch", "x": 36, "y": 280, "w": 16, "h": 16, "phone": {"x": 36, "y": 280, "w": 16, "h": 16}, "hh": {"x": 8, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 18, "y": 128, "w": 14, "h": 14}, "notes": ["g4", "b4"], "scientific_pitches": ["G4", "B4"], "midi": [67, 71], "hz": [392.0, 493.88], "key": "G major pentatonic", "instrument": "dulcimer", "sprite": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_day": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_twi": "px/scenes/fx/farm_clover_bloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "barn_clover_2", "label": "Center Meadow Honey-Clover", "kind": "flower", "wp": "clover_patch", "x": 82, "y": 292, "w": 16, "h": 16, "phone": {"x": 82, "y": 292, "w": 16, "h": 16}, "hh": {"x": 24, "y": 60, "w": 8, "h": 8}, "hh_120x160": {"x": 54, "y": 136, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "key": "G major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_day": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_twi": "px/scenes/fx/farm_clover_bloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "barn_sunflowers", "label": "Barn Doorway Sunflowers", "kind": "flower", "wp": "sunflowers", "x": 134, "y": 276, "w": 16, "h": 16, "phone": {"x": 134, "y": 276, "w": 16, "h": 16}, "hh": {"x": 38, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 92, "y": 128, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "key": "G major pentatonic", "instrument": "dulcimer", "sprite": "px/scenes/fx/farm_sunflower_chime_day.png", "fx_strip": "px/scenes/fx/farm_sunflower_chime_day.png", "fx_strip_day": "px/scenes/fx/farm_sunflower_chime_day.png", "fx_strip_twi": "px/scenes/fx/farm_sunflower_chime_twi.png", "frame_wh": [16, 16], "frames": 3}], "apple_orchard": [{"id": "orchard_bough_l", "label": "West Ruby-Apple Blossom Bough", "kind": "bough", "wp": "apple_tree_l", "x": 28, "y": 112, "w": 18, "h": 16, "phone": {"x": 28, "y": 112, "w": 18, "h": 16}, "hh": {"x": 6, "y": 12, "w": 8, "h": 8}, "hh_120x160": {"x": 16, "y": 68, "w": 14, "h": 14}, "notes": ["g4", "b4"], "scientific_pitches": ["G4", "B4"], "midi": [67, 71], "hz": [392.0, 493.88], "key": "G major pentatonic", "instrument": "dulcimer", "sprite": "px/scenes/fx/farm_apple_blossom_day.png", "fx_strip": "px/scenes/fx/farm_apple_blossom_day.png", "fx_strip_day": "px/scenes/fx/farm_apple_blossom_day.png", "fx_strip_twi": "px/scenes/fx/farm_apple_blossom_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "orchard_basket", "label": "Wicker Apple Harvest Basket", "kind": "mushroom", "wp": "apple_basket", "x": 22, "y": 282, "w": 16, "h": 16, "phone": {"x": 22, "y": 282, "w": 16, "h": 16}, "hh": {"x": 4, "y": 48, "w": 8, "h": 8}, "hh_120x160": {"x": 14, "y": 116, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "key": "G major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/farm_apple_blossom_day.png", "fx_strip": "px/scenes/fx/farm_apple_blossom_day.png", "fx_strip_day": "px/scenes/fx/farm_apple_blossom_day.png", "fx_strip_twi": "px/scenes/fx/farm_apple_blossom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "orchard_clover", "label": "Stepping-Stone Brook Clover", "kind": "flower", "wp": "brook_stones", "x": 38, "y": 294, "w": 16, "h": 16, "phone": {"x": 38, "y": 294, "w": 16, "h": 16}, "hh": {"x": 26, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 28, "y": 136, "w": 14, "h": 14}, "notes": ["b4", "e5"], "scientific_pitches": ["B4", "E5"], "midi": [71, 76], "hz": [493.88, 659.25], "key": "G major pentatonic", "instrument": "woodblock_harp", "sprite": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_day": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_twi": "px/scenes/fx/farm_clover_bloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "orchard_sunflowers", "label": "East Brookside Sunflowers", "kind": "flower", "wp": "brook_bank", "x": 132, "y": 292, "w": 16, "h": 16, "phone": {"x": 132, "y": 292, "w": 16, "h": 16}, "hh": {"x": 44, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 92, "y": 134, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "key": "G major pentatonic", "instrument": "dulcimer", "sprite": "px/scenes/fx/farm_sunflower_chime_day.png", "fx_strip": "px/scenes/fx/farm_sunflower_chime_day.png", "fx_strip_day": "px/scenes/fx/farm_sunflower_chime_day.png", "fx_strip_twi": "px/scenes/fx/farm_sunflower_chime_twi.png", "frame_wh": [16, 16], "frames": 3}], "windmill_pasture": [{"id": "pasture_windmill", "label": "Turning Wooden Windmill Sails", "kind": "bell", "wp": "windmill_hill", "x": 132, "y": 168, "w": 18, "h": 18, "phone": {"x": 132, "y": 168, "w": 18, "h": 18}, "hh": {"x": 36, "y": 12, "w": 10, "h": 10}, "hh_120x160": {"x": 92, "y": 74, "w": 16, "h": 16}, "notes": ["g4", "d5"], "scientific_pitches": ["G4", "D5"], "midi": [67, 74], "hz": [392.0, 587.33], "key": "G major pentatonic", "instrument": "cowbell_chime", "sprite": "px/scenes/fx/farm_cowbell_ring_day.png", "fx_strip": "px/scenes/fx/farm_cowbell_ring_day.png", "fx_strip_day": "px/scenes/fx/farm_cowbell_ring_day.png", "fx_strip_twi": "px/scenes/fx/farm_cowbell_ring_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "pasture_clover", "label": "Split-Rail Fence Red Clover", "kind": "flower", "wp": "fence_line", "x": 44, "y": 280, "w": 16, "h": 16, "phone": {"x": 44, "y": 280, "w": 16, "h": 16}, "hh": {"x": 12, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 24, "y": 126, "w": 14, "h": 14}, "notes": ["g4", "a4"], "scientific_pitches": ["G4", "A4"], "midi": [67, 69], "hz": [392.0, 440.0], "key": "G major pentatonic", "instrument": "dulcimer", "sprite": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_day": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_twi": "px/scenes/fx/farm_clover_bloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "pasture_sunflowers", "label": "Golden Pasture Sunflowers", "kind": "flower", "wp": "pasture_center", "x": 86, "y": 292, "w": 16, "h": 16, "phone": {"x": 86, "y": 292, "w": 16, "h": 16}, "hh": {"x": 28, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 58, "y": 136, "w": 14, "h": 14}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "key": "G major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/farm_sunflower_chime_day.png", "fx_strip": "px/scenes/fx/farm_sunflower_chime_day.png", "fx_strip_day": "px/scenes/fx/farm_sunflower_chime_day.png", "fx_strip_twi": "px/scenes/fx/farm_sunflower_chime_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "pasture_bluebells", "label": "East Hilltop Meadow Bluebells", "kind": "flower", "wp": "pasture_east", "x": 138, "y": 282, "w": 16, "h": 16, "phone": {"x": 138, "y": 282, "w": 16, "h": 16}, "hh": {"x": 44, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 94, "y": 130, "w": 14, "h": 14}, "notes": ["e5", "g5"], "scientific_pitches": ["E5", "G5"], "midi": [76, 79], "hz": [659.25, 783.99], "key": "G major pentatonic", "instrument": "woodblock_harp", "sprite": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_day": "px/scenes/fx/farm_clover_bloom_day.png", "fx_strip_twi": "px/scenes/fx/farm_clover_bloom_twi.png", "frame_wh": [16, 16], "frames": 3}]}, "clearing": [{"id": "clearing_flower_1", "label": "Meadow Bellflower Cluster", "hh_label": "Blossom Bush Bellflowers", "kind": "flower", "wp": "flower_patch", "x": 42, "y": 276, "w": 18, "h": 18, "phone": {"x": 42, "y": 276, "w": 18, "h": 18}, "hh": {"x": 8, "y": 27, "w": 8, "h": 8}, "hh_120x160": {"x": 32, "y": 102, "w": 14, "h": 14}, "notes": ["d4", "f#4"], "scientific_pitches": ["D4", "F#4"], "midi": [62, 66], "hz": [293.66, 369.99], "degrees": [1, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "clearing_flower_2", "label": "Golden Sun-Daisy Patch", "kind": "flower", "wp": "flower_patch", "x": 76, "y": 292, "w": 16, "h": 16, "phone": {"x": 76, "y": 292, "w": 16, "h": 16}, "hh": {"x": 28, "y": 28, "w": 8, "h": 8}, "hh_120x160": {"x": 56, "y": 103, "w": 14, "h": 14}, "notes": ["f#4", "a4"], "scientific_pitches": ["F#4", "A4"], "midi": [66, 69], "hz": [369.99, 440.0], "degrees": [3, 5], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "clearing_mushroom", "label": "Mossy Fairy-Ring Mushrooms", "hh_label": "Oak Root Blooms", "kind": "mushroom", "wp": "leaf_pile", "x": 117, "y": 292, "w": 16, "h": 12, "phone": {"x": 117, "y": 292, "w": 16, "h": 12}, "hh": {"x": 6, "y": 52, "w": 8, "h": 8}, "hh_120x160": {"x": 8, "y": 105, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [5, 8], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_day": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_twi": "px/scenes/fx/prop_mushroom_ring_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "clearing_bell", "label": "Hollow Log Song-Bell & Blooms", "hh_label": "Oak Trunk Bell", "kind": "bell", "wp": "log_mouth", "x": 132, "y": 228, "w": 16, "h": 16, "phone": {"x": 132, "y": 228, "w": 16, "h": 16}, "hh": {"x": 46, "y": 28, "w": 8, "h": 8}, "hh_120x160": {"x": 103, "y": 103, "w": 14, "h": 14}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "grove": [{"id": "grove_mushroom_1", "label": "Hollow Log Spotted Mushrooms", "kind": "mushroom", "wp": "log_peek", "x": 48, "y": 284, "w": 16, "h": 16, "phone": {"x": 48, "y": 284, "w": 16, "h": 16}, "hh": {"x": 15, "y": 53, "w": 8, "h": 8}, "hh_120x160": {"x": 11, "y": 107, "w": 14, "h": 14}, "notes": ["d4", "a4"], "scientific_pitches": ["D4", "A4"], "midi": [62, 69], "hz": [293.66, 440.0], "degrees": [1, 5], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_day": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_twi": "px/scenes/fx/prop_mushroom_ring_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "grove_flower_1", "label": "Autumn Crocus Cluster", "kind": "flower", "wp": "leaf_pile", "x": 72, "y": 276, "w": 16, "h": 16, "phone": {"x": 72, "y": 276, "w": 16, "h": 16}, "hh": {"x": 26, "y": 28, "w": 8, "h": 8}, "hh_120x160": {"x": 36, "y": 104, "w": 14, "h": 14}, "notes": ["e4", "f#4"], "scientific_pitches": ["E4", "F#4"], "midi": [64, 66], "hz": [329.63, 369.99], "degrees": [2, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "grove_bough", "label": "Russet Maple Leaf Pile", "hh_label": "Fence Bellflowers", "kind": "bough", "wp": "leaf_pile", "x": 124, "y": 258, "w": 18, "h": 16, "phone": {"x": 124, "y": 258, "w": 18, "h": 16}, "hh": {"x": 2, "y": 46, "w": 8, "h": 8}, "hh_120x160": {"x": 68, "y": 104, "w": 14, "h": 14}, "notes": ["a4", "b4"], "scientific_pitches": ["A4", "B4"], "midi": [69, 71], "hz": [440.0, 493.88], "degrees": [5, 6], "key": "D major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "grove_lantern", "label": "Amber Acorn Post Lantern", "kind": "lantern", "wp": "lantern", "x": 156, "y": 228, "w": 16, "h": 18, "phone": {"x": 156, "y": 228, "w": 16, "h": 18}, "hh": {"x": 50, "y": 44, "w": 8, "h": 9}, "hh_120x160": {"x": 105, "y": 104, "w": 14, "h": 16}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "meadow": [{"id": "meadow_flower_1", "label": "West Hillside Bellflowers", "kind": "flower", "wp": "flowers", "x": 38, "y": 276, "w": 16, "h": 16, "phone": {"x": 38, "y": 276, "w": 16, "h": 16}, "hh": {"x": 13, "y": 50, "w": 8, "h": 8}, "hh_120x160": {"x": 16, "y": 107, "w": 14, "h": 14}, "notes": ["d4", "f#4"], "scientific_pitches": ["D4", "F#4"], "midi": [62, 66], "hz": [293.66, 369.99], "degrees": [1, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "meadow_flower_2", "label": "Center Meadow Sun-Daisies", "hh_label": "Little Tree Daisies", "kind": "flower", "wp": "flowers", "x": 96, "y": 290, "w": 16, "h": 16, "phone": {"x": 96, "y": 290, "w": 16, "h": 16}, "hh": {"x": 30, "y": 50, "w": 7, "h": 7}, "hh_120x160": {"x": 37, "y": 103, "w": 14, "h": 14}, "notes": ["f#4", "a4"], "scientific_pitches": ["F#4", "A4"], "midi": [66, 69], "hz": [369.99, 440.0], "degrees": [3, 5], "key": "D major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "meadow_flower_3", "label": "East Starlight Wildflowers", "kind": "flower", "wp": "flowers", "x": 136, "y": 278, "w": 16, "h": 16, "phone": {"x": 136, "y": 278, "w": 16, "h": 16}, "hh": {"x": 38, "y": 50, "w": 7, "h": 7}, "hh_120x160": {"x": 85, "y": 104, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [5, 8], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "meadow_bell", "label": "Pennant Signpost Chime", "hh_label": "Big Oak Bell", "kind": "bell", "wp": "tall_grass", "x": 152, "y": 214, "w": 16, "h": 18, "phone": {"x": 152, "y": 214, "w": 16, "h": 18}, "hh": {"x": 46, "y": 36, "w": 8, "h": 8}, "hh_120x160": {"x": 106, "y": 103, "w": 14, "h": 14}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "branch": [{"id": "branch_bough", "label": "Canopy Leafy Twig Cluster", "kind": "bough", "wp": "branch_tip", "x": 16, "y": 172, "w": 16, "h": 16, "phone": {"x": 16, "y": 172, "w": 16, "h": 16}, "hh": {"x": 4, "y": 46, "w": 8, "h": 8}, "hh_120x160": {"x": 10, "y": 74, "w": 14, "h": 14}, "notes": ["c5", "d5"], "scientific_pitches": ["C5", "D5"], "midi": [72, 74], "hz": [523.25, 587.33], "degrees": [2, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "branch_flower_1", "label": "Mossy Root Star-Blooms", "kind": "flower", "wp": "grass_l", "x": 52, "y": 284, "w": 16, "h": 16, "phone": {"x": 52, "y": 284, "w": 16, "h": 16}, "hh": {"x": 20, "y": 50, "w": 8, "h": 8}, "hh_120x160": {"x": 32, "y": 108, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "branch_flower_2", "label": "East Lawn Moon-Bellflowers", "hh_label": "Moss Ledge Bellflowers", "kind": "flower", "wp": "grass_r", "x": 96, "y": 296, "w": 16, "h": 16, "phone": {"x": 96, "y": 296, "w": 16, "h": 16}, "hh": {"x": 37, "y": 48, "w": 8, "h": 8}, "hh_120x160": {"x": 70, "y": 108, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}], "library": [{"id": "library_lantern", "label": "Rafter Reading Star-Lantern", "kind": "lantern", "wp": "lantern", "x": 26, "y": 120, "w": 16, "h": 18, "phone": {"x": 26, "y": 120, "w": 16, "h": 18}, "hh": {"x": 8, "y": 22, "w": 8, "h": 9}, "hh_120x160": {"x": 16, "y": 92, "w": 14, "h": 16}, "notes": ["bb4", "f5"], "scientific_pitches": ["Bb4", "F5"], "midi": [70, 77], "hz": [466.16, 698.46], "degrees": [1, 5], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "library_bell", "label": "Celestial Brass Mobile & Window", "kind": "bell", "wp": "window_sill", "x": 120, "y": 122, "w": 16, "h": 16, "phone": {"x": 120, "y": 122, "w": 16, "h": 16}, "hh": {"x": 28, "y": 14, "w": 8, "h": 8}, "hh_120x160": {"x": 82, "y": 88, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "library_flower", "label": "Window-Sill Starlight Planter", "kind": "flower", "wp": "window_sill", "x": 76, "y": 280, "w": 16, "h": 16, "phone": {"x": 76, "y": 280, "w": 16, "h": 16}, "hh": {"x": 22, "y": 20, "w": 8, "h": 8}, "hh_120x160": {"x": 52, "y": 76, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "library_mushroom", "label": "Storybook Nook Chime Trinket", "kind": "mushroom", "wp": "book_stack", "x": 138, "y": 274, "w": 16, "h": 16, "phone": {"x": 138, "y": 274, "w": 16, "h": 16}, "hh": {"x": 46, "y": 36, "w": 8, "h": 8}, "hh_120x160": {"x": 106, "y": 102, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}], "hilltop": [{"id": "hilltop_flower_1", "label": "West Crest Starlight Blooms", "kind": "flower", "wp": "blanket", "x": 20, "y": 288, "w": 16, "h": 16, "phone": {"x": 20, "y": 288, "w": 16, "h": 16}, "hh": {"x": 5, "y": 44, "w": 6, "h": 6}, "hh_120x160": {"x": 3, "y": 106, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "hilltop_flower_2", "label": "Picnic Blanket Bellflowers", "hh_label": "Hedge Bellflowers", "kind": "flower", "wp": "blanket", "x": 98, "y": 294, "w": 16, "h": 16, "phone": {"x": 98, "y": 294, "w": 16, "h": 16}, "hh": {"x": 26, "y": 38, "w": 8, "h": 8}, "hh_120x160": {"x": 50, "y": 105, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "hilltop_bough", "label": "Gnarled Hilltop Blossom Bough", "kind": "bough", "wp": "tree_branch", "x": 32, "y": 180, "w": 16, "h": 16, "phone": {"x": 32, "y": 180, "w": 16, "h": 16}, "hh": {"x": 6, "y": 22, "w": 8, "h": 8}, "hh_120x160": {"x": 20, "y": 80, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "hilltop_lantern", "label": "Log Bench Moss & Star Chime", "hh_label": "Oak Tree Lantern", "kind": "lantern", "wp": "bench", "x": 126, "y": 236, "w": 16, "h": 18, "phone": {"x": 126, "y": 236, "w": 16, "h": 18}, "hh": {"x": 46, "y": 46, "w": 8, "h": 9}, "hh_120x160": {"x": 102, "y": 104, "w": 14, "h": 16}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "twitchel_grove": [{"id": "tw_grove_flower_1", "label": "Sunbeam Grove Daisy Patch", "kind": "flower", "wp": "leaf_pile", "x": 50, "y": 278, "w": 16, "h": 16, "phone": {"x": 50, "y": 278, "w": 16, "h": 16}, "hh": {"x": 16, "y": 54, "w": 7, "h": 7}, "hh_120x160": {"x": 11, "y": 107, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_grove_bough", "label": "Autumn Leaf & Yarn Pile", "hh_label": "Fence Bellflowers", "kind": "bough", "wp": "leaf_pile", "x": 124, "y": 258, "w": 18, "h": 16, "phone": {"x": 124, "y": 258, "w": 18, "h": 16}, "hh": {"x": 2, "y": 46, "w": 8, "h": 8}, "hh_120x160": {"x": 68, "y": 104, "w": 14, "h": 14}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "tw_grove_lantern", "label": "Warm Grove Post Lantern", "kind": "lantern", "wp": "lantern", "x": 156, "y": 228, "w": 16, "h": 18, "phone": {"x": 156, "y": 228, "w": 16, "h": 18}, "hh": {"x": 50, "y": 44, "w": 8, "h": 9}, "hh_120x160": {"x": 105, "y": 104, "w": 14, "h": 16}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "tw_grove_mushroom", "label": "Peek-Box Clover & Blooms", "hh_label": "Picket Fence Blooms", "kind": "mushroom", "wp": "log_peek", "x": 74, "y": 282, "w": 16, "h": 16, "phone": {"x": 74, "y": 282, "w": 16, "h": 16}, "hh": {"x": 25, "y": 54, "w": 7, "h": 7}, "hh_120x160": {"x": 36, "y": 104, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}], "twitchel_meadow": [{"id": "tw_meadow_flower_1", "label": "West Meadow Rose-Bellflowers", "kind": "flower", "wp": "flowers", "x": 38, "y": 276, "w": 16, "h": 16, "phone": {"x": 38, "y": 276, "w": 16, "h": 16}, "hh": {"x": 13, "y": 50, "w": 7, "h": 7}, "hh_120x160": {"x": 2, "y": 106, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_meadow_flower_2", "label": "Sunbeam Patch Daisies", "kind": "flower", "wp": "flowers", "x": 94, "y": 290, "w": 16, "h": 16, "phone": {"x": 94, "y": 290, "w": 16, "h": 16}, "hh": {"x": 21, "y": 50, "w": 7, "h": 7}, "hh_120x160": {"x": 36, "y": 103, "w": 14, "h": 14}, "notes": ["a4", "c5"], "scientific_pitches": ["A4", "C5"], "midi": [69, 72], "hz": [440.0, 523.25], "degrees": [3, 5], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_meadow_flower_3", "label": "Golden Tall-Sunflower", "kind": "flower", "wp": "flowers", "x": 104, "y": 276, "w": 16, "h": 16, "phone": {"x": 104, "y": 276, "w": 16, "h": 16}, "hh": {"x": 36, "y": 48, "w": 8, "h": 8}, "hh_120x160": {"x": 74, "y": 108, "w": 14, "h": 14}, "notes": ["c5", "d5"], "scientific_pitches": ["C5", "D5"], "midi": [72, 74], "hz": [523.25, 587.33], "degrees": [5, 6], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_meadow_bell", "label": "Ribbon Bell-Post Chime", "hh_label": "Oak Tree Bell", "kind": "bell", "wp": "signpost", "x": 150, "y": 214, "w": 16, "h": 26, "phone": {"x": 150, "y": 214, "w": 16, "h": 26}, "hh": {"x": 44, "y": 28, "w": 8, "h": 8}, "hh_120x160": {"x": 102, "y": 103, "w": 14, "h": 14}, "notes": ["d5", "f5"], "scientific_pitches": ["D5", "F5"], "midi": [74, 77], "hz": [587.33, 698.46], "degrees": [6, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "twitchel_garden": [{"id": "tw_garden_flower_1", "label": "West Picket Sunflowers", "kind": "flower", "wp": "flowers", "x": 32, "y": 280, "w": 16, "h": 16, "phone": {"x": 32, "y": 280, "w": 16, "h": 16}, "hh": {"x": 2, "y": 32, "w": 7, "h": 7}, "hh_120x160": {"x": 2, "y": 100, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_garden_flower_2", "label": "Windowsill Planter Flowerbox", "kind": "flower", "wp": "flowers", "x": 92, "y": 293, "w": 20, "h": 16, "phone": {"x": 92, "y": 293, "w": 20, "h": 16}, "hh": {"x": 22, "y": 32, "w": 12, "h": 8}, "hh_120x160": {"x": 54, "y": 104, "w": 18, "h": 14}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_garden_bell", "label": "East Garden Bellflowers", "kind": "bell", "wp": "basket_door", "x": 138, "y": 280, "w": 16, "h": 16, "phone": {"x": 138, "y": 280, "w": 16, "h": 16}, "hh": {"x": 46, "y": 32, "w": 7, "h": 7}, "hh_120x160": {"x": 100, "y": 102, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "tw_garden_lantern", "label": "Center Lawn Star-Daisies", "kind": "lantern", "wp": "sun_rock", "x": 94, "y": 294, "w": 16, "h": 16, "phone": {"x": 94, "y": 294, "w": 16, "h": 16}, "hh": {"x": 37, "y": 40, "w": 6, "h": 7}, "hh_120x160": {"x": 78, "y": 102, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}], "stream": [{"id": "stream_1", "label": "Hollow Log Spotted Mushrooms", "kind": "mushroom", "wp": "log_peek", "x": 48, "y": 284, "w": 16, "h": 16, "phone": {"x": 48, "y": 284, "w": 16, "h": 16}, "hh": {"x": 16, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 22, "y": 126, "w": 14, "h": 14}, "notes": ["d4", "a4"], "scientific_pitches": ["D4", "A4"], "midi": [62, 69], "hz": [293.66, 440.0], "degrees": [1, 5], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_day": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_twi": "px/scenes/fx/prop_mushroom_ring_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stream_2", "label": "Autumn Crocus Cluster", "kind": "flower", "wp": "leaf_pile", "x": 72, "y": 276, "w": 16, "h": 16, "phone": {"x": 72, "y": 276, "w": 16, "h": 16}, "hh": {"x": 24, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 44, "y": 134, "w": 14, "h": 14}, "notes": ["e4", "f#4"], "scientific_pitches": ["E4", "F#4"], "midi": [64, 66], "hz": [329.63, 369.99], "degrees": [2, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stream_3", "label": "Russet Maple Leaf Pile", "kind": "bough", "wp": "leaf_pile", "x": 124, "y": 258, "w": 18, "h": 16, "phone": {"x": 124, "y": 258, "w": 18, "h": 16}, "hh": {"x": 42, "y": 54, "w": 8, "h": 8}, "hh_120x160": {"x": 86, "y": 128, "w": 14, "h": 14}, "notes": ["a4", "b4"], "scientific_pitches": ["A4", "B4"], "midi": [69, 71], "hz": [440.0, 493.88], "degrees": [5, 6], "key": "D major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "stream_4", "label": "Amber Acorn Post Lantern", "kind": "lantern", "wp": "lantern", "x": 156, "y": 228, "w": 16, "h": 18, "phone": {"x": 156, "y": 228, "w": 16, "h": 18}, "hh": {"x": 50, "y": 44, "w": 8, "h": 9}, "hh_120x160": {"x": 104, "y": 114, "w": 14, "h": 16}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "stone": [{"id": "stone_1", "label": "Meadow Bellflower Cluster", "kind": "flower", "wp": "flower_patch", "x": 42, "y": 276, "w": 18, "h": 18, "phone": {"x": 42, "y": 276, "w": 18, "h": 18}, "hh": {"x": 14, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 20, "y": 124, "w": 14, "h": 14}, "notes": ["d4", "f#4"], "scientific_pitches": ["D4", "F#4"], "midi": [62, 66], "hz": [293.66, 369.99], "degrees": [1, 3], "key": "D major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stone_2", "label": "Golden Sun-Daisy Patch", "kind": "flower", "wp": "flower_patch", "x": 76, "y": 292, "w": 16, "h": 16, "phone": {"x": 76, "y": 292, "w": 16, "h": 16}, "hh": {"x": 24, "y": 60, "w": 8, "h": 8}, "hh_120x160": {"x": 52, "y": 134, "w": 14, "h": 14}, "notes": ["f#4", "a4"], "scientific_pitches": ["F#4", "A4"], "midi": [66, 69], "hz": [369.99, 440.0], "degrees": [3, 5], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stone_3", "label": "Mossy Fairy-Ring Mushrooms", "kind": "mushroom", "wp": "leaf_pile", "x": 26, "y": 270, "w": 16, "h": 16, "phone": {"x": 26, "y": 270, "w": 16, "h": 16}, "hh": {"x": 6, "y": 52, "w": 8, "h": 8}, "hh_120x160": {"x": 12, "y": 112, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [5, 8], "key": "D major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_day": "px/scenes/fx/prop_mushroom_ring_day.png", "fx_strip_twi": "px/scenes/fx/prop_mushroom_ring_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "stone_4", "label": "Hollow Log Song-Bell & Blooms", "kind": "bell", "wp": "log_mouth", "x": 132, "y": 228, "w": 16, "h": 16, "phone": {"x": 132, "y": 228, "w": 16, "h": 16}, "hh": {"x": 44, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 94, "y": 122, "w": 14, "h": 14}, "notes": ["b4", "d5"], "scientific_pitches": ["B4", "D5"], "midi": [71, 74], "hz": [493.88, 587.33], "degrees": [6, 8], "key": "D major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "garden": [{"id": "garden_1", "label": "West Picket Sunflowers", "kind": "flower", "wp": "flowers", "x": 32, "y": 280, "w": 16, "h": 16, "phone": {"x": 32, "y": 280, "w": 16, "h": 16}, "hh": {"x": 12, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 18, "y": 126, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "garden_2", "label": "Windowsill Planter Flowerbox", "kind": "flower", "wp": "flowers", "x": 78, "y": 274, "w": 20, "h": 16, "phone": {"x": 78, "y": 274, "w": 20, "h": 16}, "hh": {"x": 22, "y": 32, "w": 12, "h": 8}, "hh_120x160": {"x": 54, "y": 104, "w": 18, "h": 14}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "garden_3", "label": "East Garden Bellflowers", "kind": "bell", "wp": "basket_door", "x": 138, "y": 280, "w": 16, "h": 16, "phone": {"x": 138, "y": 280, "w": 16, "h": 16}, "hh": {"x": 44, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 94, "y": 128, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "garden_4", "label": "Center Lawn Star-Daisies", "kind": "lantern", "wp": "sun_rock", "x": 94, "y": 294, "w": 16, "h": 16, "phone": {"x": 94, "y": 294, "w": 16, "h": 16}, "hh": {"x": 28, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 64, "y": 136, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}], "roof": [{"id": "roof_2", "label": "Canopy Leafy Twig Cluster", "kind": "bough", "wp": "branch_tip", "x": 16, "y": 172, "w": 16, "h": 16, "phone": {"x": 16, "y": 172, "w": 16, "h": 16}, "hh": {"x": 4, "y": 46, "w": 8, "h": 8}, "hh_120x160": {"x": 10, "y": 74, "w": 14, "h": 14}, "notes": ["c5", "d5"], "scientific_pitches": ["C5", "D5"], "midi": [72, 74], "hz": [523.25, 587.33], "degrees": [2, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "roof_3", "label": "Mossy Root Star-Blooms", "kind": "flower", "wp": "grass_l", "x": 52, "y": 284, "w": 16, "h": 16, "phone": {"x": 52, "y": 284, "w": 16, "h": 16}, "hh": {"x": 20, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 34, "y": 134, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "roof_4", "label": "East Lawn Moon-Bellflowers", "kind": "flower", "wp": "grass_r", "x": 96, "y": 296, "w": 16, "h": 16, "phone": {"x": 96, "y": 296, "w": 16, "h": 16}, "hh": {"x": 38, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 68, "y": 138, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}], "cloud": [{"id": "cloud_1", "label": "West Crest Starlight Blooms", "kind": "flower", "wp": "blanket", "x": 20, "y": 288, "w": 16, "h": 16, "phone": {"x": 20, "y": 288, "w": 16, "h": 16}, "hh": {"x": 8, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 14, "y": 126, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "cloud_2", "label": "Picnic Blanket Bellflowers", "kind": "flower", "wp": "blanket", "x": 98, "y": 294, "w": 16, "h": 16, "phone": {"x": 98, "y": 294, "w": 16, "h": 16}, "hh": {"x": 28, "y": 60, "w": 8, "h": 8}, "hh_120x160": {"x": 66, "y": 134, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "cloud_3", "label": "Gnarled Hilltop Blossom Bough", "kind": "bough", "wp": "tree_branch", "x": 32, "y": 180, "w": 16, "h": 16, "phone": {"x": 32, "y": 180, "w": 16, "h": 16}, "hh": {"x": 6, "y": 22, "w": 8, "h": 8}, "hh_120x160": {"x": 20, "y": 80, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "cloud_4", "label": "Log Bench Moss & Star Chime", "kind": "lantern", "wp": "bench", "x": 126, "y": 236, "w": 16, "h": 18, "phone": {"x": 126, "y": 236, "w": 16, "h": 18}, "hh": {"x": 46, "y": 46, "w": 8, "h": 9}, "hh_120x160": {"x": 94, "y": 122, "w": 14, "h": 16}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "top": [{"id": "top_1", "label": "West Crest Starlight Blooms", "kind": "flower", "wp": "blanket", "x": 20, "y": 288, "w": 16, "h": 16, "phone": {"x": 20, "y": 288, "w": 16, "h": 16}, "hh": {"x": 8, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 14, "y": 126, "w": 14, "h": 14}, "notes": ["bb4", "d5"], "scientific_pitches": ["Bb4", "D5"], "midi": [70, 74], "hz": [466.16, 587.33], "degrees": [1, 3], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "top_2", "label": "Picnic Blanket Bellflowers", "kind": "flower", "wp": "blanket", "x": 98, "y": 294, "w": 16, "h": 16, "phone": {"x": 98, "y": 294, "w": 16, "h": 16}, "hh": {"x": 28, "y": 60, "w": 8, "h": 8}, "hh_120x160": {"x": 66, "y": 134, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "top_3", "label": "Gnarled Hilltop Blossom Bough", "kind": "bough", "wp": "tree_branch", "x": 32, "y": 180, "w": 16, "h": 16, "phone": {"x": 32, "y": 180, "w": 16, "h": 16}, "hh": {"x": 6, "y": 22, "w": 8, "h": 8}, "hh_120x160": {"x": 20, "y": 80, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "top_4", "label": "Log Bench Moss & Star Chime", "kind": "lantern", "wp": "bench", "x": 126, "y": 236, "w": 16, "h": 18, "phone": {"x": 126, "y": 236, "w": 16, "h": 18}, "hh": {"x": 46, "y": 46, "w": 8, "h": 9}, "hh_120x160": {"x": 94, "y": 122, "w": 14, "h": 16}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}], "window": [{"id": "window_1", "label": "Rafter Reading Star-Lantern", "kind": "lantern", "wp": "lantern", "x": 26, "y": 120, "w": 16, "h": 18, "phone": {"x": 26, "y": 120, "w": 16, "h": 18}, "hh": {"x": 8, "y": 22, "w": 8, "h": 9}, "hh_120x160": {"x": 16, "y": 92, "w": 14, "h": 16}, "notes": ["bb4", "f5"], "scientific_pitches": ["Bb4", "F5"], "midi": [70, 77], "hz": [466.16, 698.46], "degrees": [1, 5], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "window_2", "label": "Celestial Brass Mobile & Window", "kind": "bell", "wp": "window_sill", "x": 120, "y": 122, "w": 16, "h": 16, "phone": {"x": 120, "y": 122, "w": 16, "h": 16}, "hh": {"x": 28, "y": 14, "w": 8, "h": 8}, "hh_120x160": {"x": 82, "y": 88, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "window_3", "label": "Window-Sill Starlight Planter", "kind": "flower", "wp": "window_sill", "x": 76, "y": 280, "w": 16, "h": 16, "phone": {"x": 76, "y": 280, "w": 16, "h": 16}, "hh": {"x": 22, "y": 20, "w": 8, "h": 8}, "hh_120x160": {"x": 52, "y": 76, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "window_4", "label": "Storybook Nook Chime Trinket", "kind": "mushroom", "wp": "book_stack", "x": 138, "y": 274, "w": 16, "h": 16, "phone": {"x": 138, "y": 274, "w": 16, "h": 16}, "hh": {"x": 46, "y": 36, "w": 8, "h": 8}, "hh_120x160": {"x": 96, "y": 124, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}], "yarn": [{"id": "yarn_1", "label": "Sunbeam Grove Daisy Patch", "kind": "flower", "wp": "leaf_pile", "x": 50, "y": 278, "w": 16, "h": 16, "phone": {"x": 50, "y": 278, "w": 16, "h": 16}, "hh": {"x": 16, "y": 56, "w": 8, "h": 8}, "hh_120x160": {"x": 28, "y": 124, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "yarn_2", "label": "Autumn Leaf & Yarn Pile", "kind": "bough", "wp": "leaf_pile", "x": 124, "y": 258, "w": 18, "h": 16, "phone": {"x": 124, "y": 258, "w": 18, "h": 16}, "hh": {"x": 42, "y": 54, "w": 8, "h": 8}, "hh_120x160": {"x": 86, "y": 128, "w": 14, "h": 14}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "marimba", "sprite": "px/scenes/fx/bough_sway.png", "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "yarn_3", "label": "Warm Grove Post Lantern", "kind": "lantern", "wp": "lantern", "x": 156, "y": 228, "w": 16, "h": 18, "phone": {"x": 156, "y": 228, "w": 16, "h": 18}, "hh": {"x": 50, "y": 44, "w": 8, "h": 9}, "hh_120x160": {"x": 104, "y": 114, "w": 14, "h": 16}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "yarn_4", "label": "Peek-Box Clover & Blooms", "kind": "mushroom", "wp": "log_peek", "x": 74, "y": 282, "w": 16, "h": 16, "phone": {"x": 74, "y": 282, "w": 16, "h": 16}, "hh": {"x": 26, "y": 58, "w": 8, "h": 8}, "hh_120x160": {"x": 48, "y": 134, "w": 14, "h": 14}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3}], "shelf": [{"id": "shelf_1", "label": "Rafter Reading Star-Lantern", "kind": "lantern", "wp": "lantern", "x": 26, "y": 120, "w": 16, "h": 18, "phone": {"x": 26, "y": 120, "w": 16, "h": 18}, "hh": {"x": 8, "y": 22, "w": 8, "h": 9}, "hh_120x160": {"x": 16, "y": 92, "w": 14, "h": 16}, "notes": ["bb4", "f5"], "scientific_pitches": ["Bb4", "F5"], "midi": [70, 77], "hz": [466.16, 698.46], "degrees": [1, 5], "key": "B-flat major pentatonic", "instrument": "bell", "sprite": "px/scenes/fx/lantern_glow.png", "fx_strip": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_day": "px/scenes/fx/prop_star_lantern_day.png", "fx_strip_twi": "px/scenes/fx/prop_star_lantern_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "shelf_2", "label": "Celestial Brass Mobile & Window", "kind": "bell", "wp": "window_sill", "x": 120, "y": 122, "w": 16, "h": 16, "phone": {"x": 120, "y": 122, "w": 16, "h": 16}, "hh": {"x": 28, "y": 14, "w": 8, "h": 8}, "hh_120x160": {"x": 82, "y": 88, "w": 14, "h": 14}, "notes": ["d5", "g5"], "scientific_pitches": ["D5", "G5"], "midi": [74, 79], "hz": [587.33, 783.99], "degrees": [3, 6], "key": "B-flat major pentatonic", "instrument": "chime", "sprite": "px/scenes/fx/bell_chime.png", "fx_strip": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_day": "px/scenes/fx/prop_purr_bell_day.png", "fx_strip_twi": "px/scenes/fx/prop_purr_bell_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": false}, {"id": "shelf_3", "label": "Window-Sill Starlight Planter", "kind": "flower", "wp": "window_sill", "x": 76, "y": 280, "w": 16, "h": 16, "phone": {"x": 76, "y": 280, "w": 16, "h": 16}, "hh": {"x": 22, "y": 20, "w": 8, "h": 8}, "hh_120x160": {"x": 52, "y": 76, "w": 14, "h": 14}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [2, 5], "key": "B-flat major pentatonic", "instrument": "harp", "sprite": "px/scenes/fx/flower_bloom.png", "fx_strip": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_day": "px/scenes/fx/flower_starbloom_day.png", "fx_strip_twi": "px/scenes/fx/flower_starbloom_twi.png", "frame_wh": [16, 16], "frames": 3}, {"id": "shelf_4", "label": "Storybook Nook Chime Trinket", "kind": "mushroom", "wp": "book_stack", "x": 138, "y": 274, "w": 16, "h": 16, "phone": {"x": 138, "y": 274, "w": 16, "h": 16}, "hh": {"x": 46, "y": 36, "w": 8, "h": 8}, "hh_120x160": {"x": 96, "y": 124, "w": 14, "h": 14}, "notes": ["f5", "bb5"], "scientific_pitches": ["F5", "Bb5"], "midi": [77, 82], "hz": [698.46, 932.33], "degrees": [5, 8], "key": "B-flat major pentatonic", "instrument": "musicbox", "sprite": "px/scenes/fx/mushroom_boing.png", "fx_strip": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_day": "px/scenes/fx/flower_windowbox_day.png", "fx_strip_twi": "px/scenes/fx/flower_windowbox_twi.png", "frame_wh": [16, 16], "frames": 3}], "_h10": "flowers/mushrooms on turf y268-304; above-ground props overlay:false; branch_lantern removed (H11)", "twitchel_wild_clearing": [{"id": "tw_wild_flower_1", "label": "Wild Rose-Bellflowers", "hh_label": "Mossy Den Rocks", "kind": "flower", "wp": "flower_patch", "x": 42, "y": 276, "w": 18, "h": 18, "phone": {"x": 42, "y": 276, "w": 18, "h": 18}, "hh": {"x": 33, "y": 50, "w": 6, "h": 7}, "hh_120x160": {"x": 70, "y": 98, "w": 14, "h": 14}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "midi": [65, 69], "hz": [349.23, 440.0], "degrees": [1, 3], "key": "F major pentatonic", "instrument": "harp", "samples": ["music/notes/twitchel_f4.ogg", "music/notes/twitchel_a4.ogg"], "fx_strip": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_day": "px/scenes/fx/flower_bellflower_day.png", "fx_strip_twi": "px/scenes/fx/flower_bellflower_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": true}, {"id": "tw_wild_flower_2", "label": "Meadow Sun-Daisies", "kind": "flower", "wp": "flower_patch", "x": 76, "y": 292, "w": 16, "h": 16, "phone": {"x": 76, "y": 292, "w": 16, "h": 16}, "hh": {"x": 20, "y": 50, "w": 10, "h": 8}, "hh_120x160": {"x": 40, "y": 100, "w": 20, "h": 16}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "midi": [67, 72], "hz": [392.0, 523.25], "degrees": [2, 5], "key": "F major pentatonic", "instrument": "musicbox", "samples": ["music/notes/twitchel_g4.ogg", "music/notes/twitchel_c5.ogg"], "fx_strip": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_day": "px/scenes/fx/flower_sundaisy_day.png", "fx_strip_twi": "px/scenes/fx/flower_sundaisy_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": true}, {"id": "tw_wild_den_bellvine", "label": "Den-Mouth Bell-Vine & Reed Chimes", "kind": "bell", "wp": "den_mouth", "x": 124, "y": 231, "w": 18, "h": 18, "phone": {"x": 124, "y": 231, "w": 18, "h": 18}, "hh": {"x": 40, "y": 45, "w": 8, "h": 8}, "hh_120x160": {"x": 94, "y": 97, "w": 18, "h": 18}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "midi": [72, 77], "hz": [523.25, 698.46], "degrees": [5, 8], "key": "F major pentatonic", "instrument": "reed_chime", "samples": ["music/notes/twitchel_c5.ogg", "music/notes/twitchel_f5.ogg"], "fx_strip": "px/scenes/fx/den_bellvine_day.png", "fx_strip_day": "px/scenes/fx/den_bellvine_day.png", "fx_strip_twi": "px/scenes/fx/den_bellvine_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": true, "replaces": "tw_clearing_bell", "sprite": null, "fx_strip_hh_day": "px/scenes/fx/den_bellvine_hh_day.png", "fx_strip_hh_twi": "px/scenes/fx/den_bellvine_hh_twi.png", "frame_wh_hh": [8, 8], "draw_at": {"phone": [125, 232], "hh": [40, 45], "hh_120x160": [95, 112]}, "anim": "overlay:true -> the strip is drawn over the baked frame 0 at draw_at; on tap play frames 1,2,1,0 (110 ms each); 2 notes 140 ms apart", "why": "Kai: no metal bell on a wild den - a natural bell-vine with two hollow reeds, same twitchel notes (C5 sol + F5 high do)"}, {"id": "tw_wild_mushroom", "label": "Mossy Toadstool Cluster", "kind": "mushroom", "wp": "leaf_pile", "x": 24, "y": 276, "w": 16, "h": 16, "phone": {"x": 24, "y": 276, "w": 16, "h": 16}, "hh": {"x": 4, "y": 52, "w": 10, "h": 8}, "hh_120x160": {"x": 8, "y": 104, "w": 20, "h": 16}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "midi": [69, 74], "hz": [440.0, 587.33], "degrees": [3, 6], "key": "F major pentatonic", "instrument": "marimba", "samples": ["music/notes/twitchel_a4.ogg", "music/notes/twitchel_d5.ogg"], "fx_strip": "px/scenes/fx/flower_crocus_day.png", "fx_strip_day": "px/scenes/fx/flower_crocus_day.png", "fx_strip_twi": "px/scenes/fx/flower_crocus_twi.png", "frame_wh": [16, 16], "frames": 3, "overlay": true}], "twitchel_sunbeam_room": [{"id": "tw_room_yarn", "label": "Yarn Ball", "kind": "toy", "x": 28, "y": 288, "w": 14, "h": 12, "phone": {"x": 28, "y": 288, "w": 14, "h": 12}, "hh": {"x": 12, "y": 48, "w": 7, "h": 7}, "notes": ["a4", "d5"], "scientific_pitches": ["A4", "D5"], "hz": [440.0, 587.33], "key": "F major pentatonic", "instrument": "marimba", "overlay": false}, {"id": "tw_room_toy", "label": "Toy Mouse", "kind": "toy", "x": 152, "y": 296, "w": 10, "h": 8, "phone": {"x": 152, "y": 296, "w": 10, "h": 8}, "hh": {"x": 24, "y": 48, "w": 9, "h": 7}, "notes": ["g4", "c5"], "scientific_pitches": ["G4", "C5"], "hz": [392.0, 523.25], "key": "F major pentatonic", "instrument": "musicbox", "overlay": false}, {"id": "tw_room_plant", "label": "Floor Plant", "kind": "plant", "x": 2, "y": 220, "w": 14, "h": 18, "phone": {"x": 2, "y": 220, "w": 14, "h": 18}, "hh": {"x": 1, "y": 49, "w": 7, "h": 10}, "notes": ["f4", "a4"], "scientific_pitches": ["F4", "A4"], "hz": [349.23, 440.0], "key": "F major pentatonic", "instrument": "harp", "overlay": false}, {"id": "tw_room_purr_bell", "label": "Basket Purr-Bell", "kind": "bell", "x": 156, "y": 231, "w": 12, "h": 10, "phone": {"x": 156, "y": 231, "w": 12, "h": 10}, "hh": {"x": 51, "y": 46, "w": 6, "h": 6}, "notes": ["c5", "f5"], "scientific_pitches": ["C5", "F5"], "hz": [523.25, 698.46], "key": "F major pentatonic", "instrument": "bell", "overlay": false}], "_h_followup": "Pixal h_followup_hotspots_for_jay.json: den bell-vine, twitchel_wild_clearing, sunbeam room props", "_h_followup2": "old twitchel basket clearing + its cushion alias retired (wild cats -> twitchel_wild_clearing, house cat -> twitchel_sunbeam_room); scales cloverkin/tidelings; ocean hotspots D major (data only, unreachable)", "_h_followup3": "slyte hotspot 0 (clearing_flower_1, grove_mushroom_1, meadow_flower_1) moved above the handheld home button bar (firmware: bar owns y>=250 on 240x320). Handheld only: hh_120x160 + hh changed; phone x/y/w/h, notes, ids, labels unchanged. Device rects (x2): clearing 64,204,28,28 on the blossom bush; grove 22,214,28,28 at the left oak's roots above the hollow log; meadow 32,214,28,28 on the west grass edge. hh 60x80: clearing on the oak-trunk blossom, grove on the spotted mushroom cap, meadow on the pink bellflower.", "_h_followup4": "every slyte/whimber/twitchel hotspot clears the handheld home bar incl. the +-6 px tap margin (device rect = hh_120x160 x2 min 28, or hh x4: y+h+6 <= 250) and stays off the Echo stage/pet area (x 24..216, y 56..184) and the H4 basket. 31 spots moved (slyte 9, whimber 6, twitchel 16) onto props in the device art and the 60x80 art. Handheld only: hh_120x160 + hh; phone x/y/w/h, ids, labels, notes unchanged. New optional field hh_label (device-only name; clearing_flower_1 = Blossom Bush Bellflowers). Not moved (no scene art, unreachable, not packed): stream, stone, garden, roof, cloud, top, window, yarn, shelf.", "_h_followup4b": "adds to follow-up 4. 60x80 hh art: twitchel_wild_clearing gets a sun-daisy patch (hh 19..31, 50..57) and tw_wild_flower_2 moves onto it (hh_120x160 40,100,20,16 = device 80,200,40,32); twitchel_sunbeam_room gets a potted plant, yarn ball and toy mouse on the floor between the rug and the Echo stage, left of the basket: tw_room_plant hh 1,49,7,10 (device 4,196,28,40), tw_room_yarn hh 12,48,7,7 (48,192,28,28), tw_room_toy hh 24,48,9,7 (96,192,36,28). All end by device y 236 (bar 250 incl. the +-6 tap margin), start at y >= 192 (below the Echo stage/pet area), and don't touch each other, the den or the basket. hh_label (device-only name, phone keeps label) added where the handheld prop differs from the label: clearing_mushroom, clearing_bell, grove_bough, meadow_flower_2, meadow_bell, branch_flower_2, hilltop_flower_2, hilltop_lantern, tw_grove_bough, tw_grove_mushroom, tw_meadow_bell, tw_wild_flower_1 (+ clearing_flower_1 from follow-up 4). Phone art, phone x/y/w/h, ids, labels and notes unchanged."};
if(!W.SCENE_HOTSPOTS)W.SCENE_HOTSPOTS=DEFAULT_HOTSPOTS;

const ENV_HOTSPOTS=(function(){
  const SCALES=DEFAULT_HOTSPOTS.scales;
  // Available note samples in music/notes/ per family so we never 404
  const SAMPLE_NOTES={
    slyte:['d4','e4','f#4','a4','b4','d5','e5','f#5','a5'],
    whimber:['d4','f4','g4','bb4','c5','d5','f5','g5','bb5'],
    twitchel:['f4','g4','a4','c5','d5','f5','g5','a5','c6'],
    cloverkin:['d4','e4','g4','a4','b4','d5','e5','g5','a5','b5'],   // Wave 6: the Cloverkin's own warm farm voice (G major pentatonic)
    tidelings:['d4','e4','gb4','a4','b4','d5','e5','gb5','a5','b5'],   // Wave 6B: the Tidelings' own steel-pan / marimba voice (D major pentatonic; flat file names)
    glimmerlings:['e4','gb4','ab4','bb4','b4','db5','e5','gb5','ab5','b5']   // Wave 6C: the Glimmerlings' own celesta / glass-bell voice (E Lydian; flat file names)
  };
  const SAMPLE_ALIAS={};   // (Wave 6B: the Tidelings now have their own notes/tidelings_* samples, so no family borrows another's)
  const SEMI={c:0,'c#':1,db:1,d:2,'d#':3,eb:3,e:4,f:5,'f#':6,gb:6,g:7,'g#':8,ab:8,a:9,'a#':10,bb:10,b:11};
  function midiOfNote(n){
    const m=/^([a-g][#b]?)(\d)$/i.exec(String(n||'').trim());
    if(!m)return 62;
    return (parseInt(m[2],10)+1)*12+(SEMI[m[1].toLowerCase()]||0);
  }
  function hzOfNote(n){return +(440*Math.pow(2,(midiOfNote(n)-69)/12)).toFixed(2)}
  function closestSample(fam,noteName){
    const al=SAMPLE_ALIAS[fam];
    if(al){const k=String(noteName||'').toLowerCase().trim();if(al[k])return {sample:'notes/'+al[k],rate:1,note:noteName,hz:hzOfNote(noteName),alias:true};fam=/^(slyte|whimber|twitchel)_/.exec(Object.values(al)[0])[1]}
    const list=SAMPLE_NOTES[fam]||SAMPLE_NOTES.slyte,target=midiOfNote(noteName);
    let best=list[0],bd=999;
    for(const cand of list){const d=Math.abs(midiOfNote(cand)-target);if(d<bd){bd=d;best=cand}}
    const rate=Math.pow(2,(target-midiOfNote(best))/12);
    return {sample:'notes/'+fam+'_'+best.replace('#','s'),rate:+rate.toFixed(4),note:noteName,hz:hzOfNote(noteName)};
  }
  const cooldowns={};
  let melodyStep=0,lastTapAt=0,tapStreak=0,lastPlayed=null,humCount=0;
  function getTable(){return W.SCENE_HOTSPOTS||DEFAULT_HOTSPOTS}
  const TW_WILD=['lion','tiger','leopard','cheetah','snowleopard','lynx'];
  function twDefault(){let lk='';try{const S=W.__echo&&W.__echo.state;lk=String((S&&S.origin&&S.origin.animal)||(S&&S.g&&S.g.look)||'').toLowerCase()}catch(e){}return TW_WILD.includes(lk)?'wild_clearing':'sunbeam_room'}
  // Pixal follow-up 2 (section 1): the den bell-vine plays the vine only (strip 1,2,1,0 at 110 ms + C5 then F5, 140 ms apart). It never
  // wakes, moves or calls the Echo; if the Echo naps inside the den only the tail-peek twitches (game.js listens for 'denpeek_twitch').
  const VINE_ONLY={tw_wild_den_bellvine:1};
  const CLOVER_SCENES={clearing:'barn_hayloft',grove:'apple_orchard',meadow:'windmill_pasture'};
  const TIDE_SCENES={clearing:'tidepool_cove',grove:'kelp_reef',meadow:'lighthouse_pier'};   // Wave 6B: the Tidelings' borrowed scene ids -> the ocean lists
  const GLIM_SCENES={clearing:'crystal_grotto',grove:'glowshroom_tunnel',meadow:'underground_lake'};   // Wave 6C: the Glimmerlings' borrowed scene ids -> the cave lists
  function forScene(sceneId,fam){
    const T=getTable(),S=T.scenes||T;
    if(fam==='twitchel'||fam==='cat'){
      let id=String(sceneId||'');if(!id||id==='clearing'||id==='twitchel_clearing')id=twDefault();   // follow-up 2: twitchel_clearing is retired
      const tk=id.startsWith('twitchel_')?id:'twitchel_'+id;
      if(S[tk])return S[tk];
    }
    if(fam==='cloverkin'||fam==='lamb'){const k=CLOVER_SCENES[String(sceneId||'clearing')];if(k&&S[k])return S[k]}   // Wave 6: borrowed ids -> the farm lists
    if(fam==='tidelings'||fam==='otter'){const k=TIDE_SCENES[String(sceneId||'clearing')];if(k&&S[k])return S[k]}   // Wave 6B: borrowed ids -> the ocean lists
    if(fam==='glimmerlings'||fam==='axolotl'){const k=GLIM_SCENES[String(sceneId||'clearing')];if(k&&S[k])return S[k]}   // Wave 6C: borrowed ids -> the cave lists
    return S[sceneId]||[];   // H10: an unknown scene has no hotspots (never borrow another scene's targets)
  }
  // a baked-frame strip (draw_at + fx_strip_day/_twi, e.g. the den bell-vine): frame 0 matches the scene, a tap plays 1,2,1,0
  function spr(h){if(h.sprite)return h.sprite;if(h.draw_at){let tw=false;try{tw=['dusk','night'].includes(SOLAR.at(Date.now()).phase)}catch(e){}return (tw?h.fx_strip_twi:h.fx_strip_day)||h.fx_strip||'px/scenes/fx/flower_bloom.png'}return 'px/scenes/fx/flower_bloom.png'}
  function html(sceneId,fam){
    const list=forScene(sceneId,fam);
    return `<div class="env-hotspots" data-scene="${sceneId||''}">`+list.map(h=>{
      const top=Math.max(0,h.y-57);
      return `<div class="env-spot den-hotspot env-${h.kind}" role="button" tabindex="0" aria-label="${h.kind} hotspot" data-spot-id="${h.id}" data-kind="${h.kind}" data-wp="${h.wp||''}" data-x="${h.x}" data-y="${h.y}" data-w="${h.w}" data-h="${h.h}" data-notes="${(h.notes||[]).join(',')}" data-bloom="0" data-overlay="${h.overlay===false?0:1}" style="position:absolute;left:${h.x}px;top:${top}px;width:${h.w}px;height:${h.h}px;${h.overlay===false?'':`background-image:url(${spr(h)});`}${h.draw_at?`padding:${h.draw_at.phone[1]-h.y}px 0 0 ${h.draw_at.phone[0]-h.x}px;box-sizing:border-box;background-origin:content-box;background-clip:content-box;`:''}background-size:48px 16px;background-Position:0px 0px;background-repeat:no-repeat;image-rendering:pixelated;z-index:6;cursor:pointer"></div>`;
    }).join('')+`</div>`;
  }
  function playPentatonicNotes(fam,notes,advanceMelody){
    fam=(fam==='owl'||fam==='whimber')?'whimber':(fam==='cat'||fam==='twitchel')?'twitchel':(fam==='lamb'||fam==='cloverkin')?'cloverkin':(fam==='otter'||fam==='tidelings')?'tidelings':(fam==='axolotl'||fam==='glimmerlings')?'glimmerlings':'slyte';
    const scale=SCALES[fam]||SCALES.slyte;
    const now=Date.now();
    if(now-lastTapAt>4000)melodyStep=0;
    const outNotes=(notes&&notes.length)?notes.slice(0,2):[scale[melodyStep%scale.length],scale[(melodyStep+1)%scale.length]];
    if(advanceMelody&&now-lastTapAt<=4000&&tapStreak>1){
      const idx=scale.indexOf(outNotes[0]);
      const baseIdx=idx>=0?(idx+melodyStep)%scale.length:melodyStep%scale.length;
      outNotes[0]=scale[baseIdx];
      if(outNotes.length>1)outNotes[1]=scale[(baseIdx+1)%scale.length];
    }
    melodyStep++;lastTapAt=now;
    const specs=outNotes.map(n=>closestSample(fam,n));
    const playOne=(sp,w)=>{try{if(W.Music&&W.Music.oneShot)W.Music.oneShot(sp.sample,{vol:.48,rate:sp.rate,duck:.85,when:w})}catch(e){}};
    if(W.Music&&W.Music.seq)W.Music.seq(specs.map((sp,i)=>({t:i*.11,fn:w=>playOne(sp,w)})));else specs.forEach((sp,i)=>{if(i===0)playOne(sp);else setTimeout(()=>playOne(sp),110)});   // Dec 13: audio clock
    return {fam,notes:outNotes,hz:specs.map(s=>s.hz),specs,melodyStep};
  }
  function vineTap(spot,scEl,fam,now){
    const el=scEl&&scEl.querySelector?scEl.querySelector(`[data-spot-id="${spot.id}"]`):null,low=lowFxNow();
    if(el&&el.style){clearTimeout(el._vt);const seq=low?[0]:[1,2,1,0];let i=0;const step=()=>{const f=seq[i++];el.dataset.bloom=String(f);el.style.backgroundPosition=`-${f*16}px 0px`;if(i<seq.length)el._vt=setTimeout(step,110)};step()}
    const notes=(spot.notes||['c5','f5']).slice(0,2),specs=notes.map(n=>closestSample(fam,n));
    const one=(sp,w)=>{try{if(W.Music&&W.Music.oneShot)W.Music.oneShot(sp.sample,{vol:.48,rate:sp.rate,duck:.85,when:w})}catch(e){}};
    if(W.Music&&W.Music.seq)W.Music.seq(specs.map((sp,i)=>({t:i*.14,fn:w=>one(sp,w)})));else specs.forEach((sp,i)=>{if(i===0)one(sp);else setTimeout(()=>one(sp),140*i)});   // Dec 13: audio clock
    let twitch=false;try{if(typeof document!=='undefined'&&document.dispatchEvent&&typeof CustomEvent!=='undefined'){document.dispatchEvent(new CustomEvent('denpeek_twitch',{detail:{spot:spot.id}}));twitch=true}}catch(e){}
    lastPlayed={spotId:spot.id,kind:spot.kind,fam,notes,hz:specs.map(s=>s.hz),vineOnly:true,echoReacted:false,twitchSent:twitch,at:now};
    return lastPlayed;
  }
  // PM round 2 (Kai): the tapped thing's rect (#sc px) is left on #sc for ~4 s so the speech bubble (game.js bubSync) never covers it
  function markTap(scEl,r){try{if(!scEl||!r)return;scEl._tapAvoid={l:r.l,t:r.t,r:r.r,b:r.b,until:Date.now()+4000};if(scEl.dataset)scEl.dataset.tapAvoid=[r.l,r.t,r.r,r.b].map(Math.round).join(',');
    if(W.__echo&&W.__echo.bubSync)W.__echo.bubSync()}catch(e){}}
  function trigger(spotOrId,opts){
    opts=opts||{};
    const scEl=opts.scEl||(typeof document!=='undefined'&&document.getElementById?document.getElementById('sc'):null);
    const S=W.__echo&&W.__echo.state;
    const fam=opts.fam||(S&&(S.kind==='owl'?'whimber':S.kind==='cat'?'twitchel':S.kind==='lamb'?'cloverkin':S.kind==='otter'?'tidelings':S.kind==='axolotl'?'glimmerlings':'slyte'))||'slyte';
    const scId=opts.sceneId||(S&&S.scene)||(scEl&&scEl.className&&(/sc-([a-z0-9_]+)/.exec(scEl.className)||[])[1])||'clearing';
    const list=forScene(scId,fam);
    const spot=typeof spotOrId==='object'&&spotOrId?spotOrId:(list.find(x=>x.id===spotOrId)||list[0]);
    if(!spot)return null;
    const now=Date.now(),cd=opts.cooldownMs!=null?opts.cooldownMs:350;
    if(!opts.force&&cooldowns[spot.id]&&now-cooldowns[spot.id]<cd)return null;
    cooldowns[spot.id]=now;
    if(!opts.auto&&spot.w)markTap(scEl,{l:spot.x,t:spot.y-57,r:spot.x+spot.w,b:spot.y-57+spot.h});
    tapStreak=(now-lastTapAt<=5000)?tapStreak+1:1;

    if(VINE_ONLY[spot.id])return vineTap(spot,scEl,fam,now);
    // 1. 3-frame pixel sway/bloom animation on .env-spot
    const spotEl=scEl&&scEl.querySelector?scEl.querySelector(`[data-spot-id="${spot.id}"]`):null;
    const bloomFrames=[1,2,3];
    if(spotEl){
      spotEl.dataset.bloom='1';
      spotEl._bloomFrames=bloomFrames.slice();
      if(spotEl.classList)spotEl.classList.add('blooming');
      if(spotEl.style)spotEl.style.backgroundPosition='-16px 0px';
      clearTimeout(spotEl._bt1);clearTimeout(spotEl._bt2);clearTimeout(spotEl._bt3);
      if(!lowFxNow()){
        spotEl._bt1=setTimeout(()=>{if(spotEl){spotEl.dataset.bloom='2';if(spotEl.style)spotEl.style.backgroundPosition='-32px 0px'}},83);
        spotEl._bt2=setTimeout(()=>{if(spotEl){spotEl.dataset.bloom='3';if(spotEl.style)spotEl.style.backgroundPosition='-16px 0px'}},166);
        spotEl._bt3=setTimeout(()=>{if(spotEl){spotEl.dataset.bloom='0';if(spotEl.classList)spotEl.classList.remove('blooming');if(spotEl.style)spotEl.style.backgroundPosition='0px 0px'}},332);
      }else{
        spotEl._bt3=setTimeout(()=>{if(spotEl){spotEl.dataset.bloom='0';if(spotEl.classList)spotEl.classList.remove('blooming');if(spotEl.style)spotEl.style.backgroundPosition='0px 0px'}},250);
      }
    }

    // 2. Spawn floating pixel musical notes & sparkles inside #sc
    const low=lowFxNow();
    const spawnedNotes=[],spawnedSparks=[];
    const topY=Math.max(8,spot.y-57);
    if(scEl&&typeof document!=='undefined'&&document.createElement){
      const noteCount=(spot.notes&&spot.notes.length>=2)?2:1;
      for(let i=0;i<noteCount;i++){
        const ne=document.createElement('i');
        ne.className='env-note alnote lvfx'+(low?' calm':' rise');
        ne.textContent=i%2===0?'♪':'♫';
        ne.dataset.note=(spot.notes&&spot.notes[i])||'d5';
        ne.style.cssText=`position:absolute;left:${spot.x+4+i*8}px;top:${topY-4-i*3}px;color:#FFD27A;z-index:30;pointer-events:none`;
        scEl.appendChild(ne);
        spawnedNotes.push(ne);
        setTimeout(()=>{try{ne.remove()}catch(e){}},low?400:1000);
      }
      const sparkCols=['#FFD27A','#FFF6E6',fam==='whimber'?'#8EEBC8':fam==='twitchel'?'#FFB8C8':fam==='cloverkin'?'#9BE37A':fam==='tidelings'?'#7FE8E0':fam==='glimmerlings'?'#C9AEFF':'#FF8FB8'];
      const sparkCount=low?2:3;
      for(let i=0;i<sparkCount;i++){
        const se=document.createElement('i');
        se.className='env-spark lvfx'+(low?' calm':' rise');
        se.style.cssText=`position:absolute;left:${spot.x+2+i*5}px;top:${topY-2-(i%2)*4}px;width:2px;height:2px;background:${sparkCols[i%sparkCols.length]};z-index:29;pointer-events:none`;
        scEl.appendChild(se);
        spawnedSparks.push(se);
        setTimeout(()=>{try{se.remove()}catch(e){}},low?400:850);
      }
    }

    // 3. Play 1-2 real pentatonic musical notes
    const played=playPentatonicNotes(fam,spot.notes,true);

    // 4. Echo subtle reaction: lookAt + perk/blink + 3rd-tap hum
    let echoFlipped=false,hummed=false;
    try{
      const cr=scEl&&scEl.querySelector?scEl.querySelector('#cr'):(typeof document!=='undefined'&&document.getElementById?document.getElementById('cr'):null);
      const px=cr&&cr.querySelector?cr.querySelector('.px-echo'):(typeof document!=='undefined'&&document.querySelector?document.querySelector('#cr .px-echo'):null);
      const echoX=(W.__echo&&W.__echo.lvPos&&W.__echo.lvPos()&&W.__echo.lvPos()[0])||(cr&&parseFloat(cr.style&&cr.style.left))||90;
      const faceLeft=spot.x<echoX;
      echoFlipped=faceLeft;
      if(px){
        if(px.classList)px.classList.toggle('lvflip',faceLeft);
        blink(px,false);
        react(px,spot.kind==='flower'?'happy':'curious');
      }
      if(tapStreak>0&&tapStreak%3===0){
        hummed=true;humCount++;
        const scale=SCALES[fam]||SCALES.slyte;
        const ansNote=scale[0]||'d4',fifthNote=scale[3]||'a4';
        playPentatonicNotes(fam,[ansNote,fifthNote],false);
        if(px)react(px,'sing');
        if(scEl&&typeof document!=='undefined'&&document.createElement){
          let fg=scEl.querySelector?scEl.querySelector('.fwglow'):null;
          if(!fg){
            fg=document.createElement('div');
            fg.className='fwglow env-hum';
            scEl.appendChild(fg);
          }
          if(fg.classList)fg.classList.add('on');
          setTimeout(()=>{try{if(fg&&fg.classList)fg.classList.remove('on')}catch(e){}},1200);
        }
      }
    }catch(e){}

    lastPlayed={
      spotId:spot.id,
      kind:spot.kind,
      fam,
      notes:played.notes,
      hz:played.hz,
      melodyStep:played.melodyStep,
      tapStreak,
      hummed,
      echoFlipped,
      bloomFrames,
      spawnedNotes:spawnedNotes.length,
      spawnedSparks:spawnedSparks.length,
      auto:!!opts.auto,
      at:now
    };
    return lastPlayed;
  }
  function hitSpot(list,x,y,pad){pad=pad==null?2:pad;return list.find(h=>x>=h.x-pad&&x<=h.x+h.w+pad&&y>=h.y-pad&&y<=h.y+h.h+pad)||null}
  function brushAt(x,y,scEl,fam,sceneId){
    const list=forScene(sceneId,fam);
    if(isIndoor(sceneId,fam)){const hit=hitSpot(list,x,y);return hit?trigger(hit,{scEl,fam,sceneId,brush:true}):null}   // H10: indoors there is no sky band
    if(y-57<SKY_MAX_Y)return null;   // H5: brushing the sky never chimes a flower (y is 180x320 bg coords; #sc = y-57)
    const hit=hitSpot(list,x,y);
    if(!hit)return null;
    return trigger(hit,{scEl,fam,sceneId,brush:true});
  }
  // waypoint -> hotspot: only a hotspot that names this waypoint (h.wp) in THIS scene; never a stand-in from the list
  function wpTarget(wpId,sceneId,fam){if(!wpId)return null;return forScene(sceneId,fam).find(h=>h.wp===wpId)||null}
  function triggerWaypoint(wpId,scEl,fam,sceneId){
    const match=wpTarget(wpId,sceneId,fam);
    if(!match)return null;
    return trigger(match,{scEl,fam,sceneId,auto:true,force:true});
  }
  function mount(scEl,sceneId,fam){
    if(!scEl)return null;
    const old=scEl.querySelector?scEl.querySelector('.env-hotspots'):null;
    if(old)old.remove();
    if(scEl.insertAdjacentHTML)scEl.insertAdjacentHTML('beforeend',html(sceneId,fam));
    if(scEl.querySelectorAll){
      scEl.querySelectorAll('.env-spot').forEach(el=>{
        const sid=el.dataset&&el.dataset.spotId;
        el.onclick=e=>{trigger(sid,{scEl,fam,sceneId})};
      });
    }
    scEl._envCtx={sceneId,fam};   // handlers read the CURRENT scene (they are wired once per #sc)
    if(!scEl._envWired&&scEl.addEventListener){
      scEl._envWired=true;
      let brushing=false;
      scEl.addEventListener('pointerdown',e=>{const {sceneId,fam}=scEl._envCtx||{};
        const sp=e.target&&e.target.closest?e.target.closest('.env-spot'):null;
        if(sp){brushing=true;trigger(sp.dataset.spotId,{scEl,fam,sceneId});return}
        if(e.target&&e.target.closest&&e.target.closest('#cr,button,.bubble,.thought,#b,.dock,.choices,.home,.fwstar,#fwstar,.hb,.hgi'))return;
        if(!scEl.getBoundingClientRect)return;
        const R=scEl.getBoundingClientRect(),k=(R.width/180)||1,x=(e.clientX-R.left)/k,y=(e.clientY-R.top)/k;
        if(isIndoor(sceneId,fam)){const hit=hitSpot(forScene(sceneId,fam),x,y+57,0);if(hit)return trigger(hit,{scEl,fam,sceneId});return skyTap(x,y,scEl,fam,{sceneId})}   // H10: indoors: props first, sky only in the window
        if(y<SKY_MAX_Y)skyTap(x,y,scEl,fam,{sceneId});   // H5: the sky answers sky taps; flowers only answer their own sprite
      });
      scEl.addEventListener('pointermove',e=>{const {sceneId,fam}=scEl._envCtx||{};
        if(!brushing&&!e.buttons)return;
        if(!scEl.getBoundingClientRect)return;
        const R=scEl.getBoundingClientRect(),k=(R.width/180)||1;
        const x=(e.clientX-R.left)/k,y=(e.clientY-R.top)/k;
        brushAt(x,y+57,scEl,fam,sceneId);
      });
      scEl.addEventListener('pointerup',()=>{brushing=false});
      scEl.addEventListener('pointercancel',()=>{brushing=false});
    }
    return scEl.querySelector?scEl.querySelector('.env-hotspots'):null;
  }
  // H5: sky taps (#sc y < 145). Sun (day) / moon (dusk+night) -> radial flare + sparkle burst + bright 2-note high chime;
  // anywhere else in the sky -> star twinkle (dusk/night) or cloud puff (dawn/day) + floating note at the tap, one soft high note.
  const SKY_MAX_Y=145,BODY_R=14;
  // H10 (Pixal): indoor scenes have no sky band. The only sky-type tap is a visible window (sunbeam by day, moon glint by night).
  // Window rects in 180x320 bg coords (#sc y = bg y - 57). Shelves, mobiles and walls never flare.
  // Pixal h_followup: tap order indoors = prop hotspot -> window glint -> nothing; shelves never answer. 'window' / 'shelf' reuse the library.
  const LIB={win:{x:70,y:56,w:40,h:40},glint:[74,60],shelves:[{x:0,y:44,w:74,h:48},{x:106,y:44,w:74,h:48},{x:0,y:156,w:74,h:64},{x:106,y:156,w:74,h:64}]};
  const INDOOR={library:LIB,twitchel_library:LIB,window:LIB,shelf:LIB,twitchel_window:LIB,twitchel_shelf:LIB,
    twitchel_sunbeam_room:{win:{x:20,y:92,w:48,h:72},glint:[28,112],shelves:[{x:122,y:97,w:52,h:71}]},sunbeam_room:null,basket_room:{win:null,shelves:[]}};
  INDOOR.sunbeam_room=INDOOR.twitchel_sunbeam_room;
  function onShelf(x,y,sceneId,fam){const by=y+57;return ((INDOOR[sceneKey(sceneId,fam)]||{}).shelves||[]).some(r=>x>=r.x&&x<r.x+r.w&&by>=r.y&&by<r.y+r.h)}
  function sceneKey(sceneId,fam){const tw=fam==='twitchel'||fam==='cat';const k=String(sceneId||'');return tw&&INDOOR['twitchel_'+k]?'twitchel_'+k:k}
  function isIndoor(sceneId,fam){return !!INDOOR[sceneKey(sceneId,fam)]}
  function inWindow(x,y,sceneId,fam){const r=(INDOOR[sceneKey(sceneId,fam)]||{}).win;if(!r)return false;const by=y+57;return x>=r.x&&x<r.x+r.w&&by>=r.y&&by<r.y+r.h}
  // PM (Oct 25): when the 5-layer den is mounted, the sky the child sees is the den's L0 art, which paints ONE disc at a fixed spot
  // (no per-time-of-day L0 art). The tappable sun / moon and its flare sit on that painted disc. #sc px (L0 plane is at -8,-8-57);
  // generated by tools/den_sky_bodies.py, checked against the art pixels in tools/test-batch-h-final.js.
  // PM (Oct 25, Option A): the den is mounted at top:-57 (DEN_OY), so every painted body sits 57 px higher in #sc than in the den art.
  const DEN_SKY_BODY={moss_hollow:{x:128,y:13,r:8,body:'sun'},sunbeam_attic:{x:128,y:13,r:8,body:'sun'},
    sunny_clover_barn:{x:128,y:13,r:8,body:'sun'},glowing_tidepool_cove:{x:128,y:13,r:8,body:'sun'},crystal_cavern:{x:128,y:13,r:8,body:'sun'},starlight_canopy:{x:28,y:16,r:8,body:'sun'}};   // Wave 3: the branch home uses the Wave 2 sky, sun / moon moved to the open left sky (plane 36,80)
  function paintedBody(scEl){try{const w=scEl&&scEl.querySelector&&scEl.querySelector('.den-wrap');const id=w&&(w.dataset?w.dataset.den:w.getAttribute&&w.getAttribute('data-den'));return (id&&DEN_SKY_BODY[id])||null}catch(e){return null}}
  // the solar model the sky taps use: the painted disc replaces the computed sun / moon position while a den is mounted
  function skySolar(sol,scEl){const pb=paintedBody(scEl);if(!pb)return sol;const up=pb.body==='moon'?false:sol.sunUp,b={x:pb.x,y:pb.y};
    return Object.assign({},sol,{sunUp:up,sun:up?b:null,moon:up?null:b,painted:pb})}
  function skyKind(x,y,sol){
    const b=sol.sunUp?sol.sun:sol.moon;
    if(b&&Math.hypot(x-b.x,y-b.y)<=(sol.painted?Math.max(BODY_R,sol.painted.r+5):BODY_R))return sol.sunUp?'sun':'moon';
    return (sol.phase==='dusk'||sol.phase==='night')?'star':'cloud';
  }
  function skyTap(x,y,scEl,fam,opts){
    opts=opts||{};const indoor=opts.sceneId&&isIndoor(opts.sceneId,fam);
    if(indoor){if(onShelf(x,y,opts.sceneId,fam)||!inWindow(x,y,opts.sceneId,fam))return null}else if(y>=SKY_MAX_Y)return null;
    fam=(fam==='owl'||fam==='whimber')?'whimber':(fam==='cat'||fam==='twitchel')?'twitchel':(fam==='lamb'||fam==='cloverkin')?'cloverkin':(fam==='otter'||fam==='tidelings')?'tidelings':(fam==='axolotl'||fam==='glimmerlings')?'glimmerlings':'slyte';
    const baseSol=opts.solar||(DEN.solar?DEN.solar():SOLAR.at(Date.now()));
    const scNight=!opts.solar&&!!(scEl&&scEl.querySelector&&scEl.querySelector('.den-wrap[data-scenery=night],.room-wrap[data-scenery=night]'));
    const effSol=scNight?Object.assign({},baseSol,{phase:'night',sunUp:false,sun:null}):baseSol;
    const sol=indoor?effSol:skySolar(effSol,scEl);
    // indoors the window glows where you tap it: sunbeam (day) or moon glint (dusk/night), never stars/clouds on a shelf
    let kind=indoor?((sol.phase==='dusk'||sol.phase==='night')?'moon':'sun'):skyKind(x,y,sol);
    // Wave 2: at night the painted stars of the new scenery answer a tap on (or right next to) them: that star glows and sings its own note
    // Wave 3: a tap on a painted star wins over the moon, even for a star near the moon (never a moon flare / moon reaction from a star tap).
    // In the house cat's room at night the window shows the night sky: its stars answer the same way; elsewhere in the window stays the moon glint.
    let star=null;
    {const D=W.DEN||{};
      const w=scEl&&scEl.querySelector&&(scEl.querySelector('.den-wrap[data-scenery=night]')||scEl.querySelector('.room-wrap[data-scenery=night]'));
      const room=!!(w&&w.classList&&w.classList.contains('room-wrap'));
      if(w&&((!indoor&&(kind==='star'||kind==='moon'))||(indoor&&room&&kind==='moon'))){
        const list=room?(D.roomNightStars||[]):(w.dataset&&w.dataset.set==='branch')?(D.branchNightStars||[]):(D.nightStars||[]);
        let best=10;list.forEach((p,i)=>{const sx=p[0]-8,sy=p[1]-65,dd=Math.hypot(x-sx,y-sy);if(dd<best){best=dd;star={i,x:sx,y:sy,big:p[2]}}});
        if(star&&kind==='moon'&&!indoor){const b=sol.moon;   // on the moon disc itself the moon still wins
          if(b&&Math.hypot(x-b.x,y-b.y)<=(sol.painted?sol.painted.r+2:BODY_R-4))star=null}
        if(star)kind='star'}}
    const bInd=indoor?{x,y}:null;   // the glow sits on the tapped window spot
    const scale=SCALES[fam]||SCALES.slyte,hi=scale.slice(-4);   // top of the scene's pentatonic scale
    const now=Date.now();if(!opts.force&&cooldowns['sky_'+kind]&&now-cooldowns['sky_'+kind]<250)return null;cooldowns['sky_'+kind]=now;
    const body=kind==='sun'||kind==='moon';
    const full=SCALES[fam]||scale;   // stars climb the family's whole pentatonic scale from left to right
    const notes=body?[hi[1]||hi[0],hi[3]||hi[hi.length-1]]:star?[full[Math.min(full.length-1,Math.floor((star.x+8)/196*full.length))]]:[hi[(Math.floor(x/30))%hi.length]];
    const specs=notes.map(n=>closestSample(fam,n));
    const one=(sp,w)=>{try{if(W.Music&&W.Music.oneShot)W.Music.oneShot(sp.sample,{vol:body?.5:.38,rate:sp.rate,duck:.85,when:w})}catch(e){}};
    if(W.Music&&W.Music.seq)W.Music.seq(specs.map((sp,i)=>({t:i*.14,fn:w=>one(sp,w)})));else specs.forEach((sp,i)=>setTimeout(()=>one(sp,null),i*140));   // Dec 13: audio clock
    const low=lowFxNow(),made=[];
    if(scEl&&typeof document!=='undefined'&&document.createElement){
      const add=(cls,css,txt,ms)=>{const e=document.createElement('i');e.className=cls;e.style.cssText=css;if(txt)e.textContent=txt;scEl.appendChild(e);made.push(e);setTimeout(()=>{try{e.remove()}catch(_){}},low?400:ms);return e};
      const bb=bInd||(sol.sunUp?sol.sun:sol.moon)||{x,y},cx=body?bb.x:x,cy=body?bb.y:y;
      if(indoor&&!low&&!star){const gw=INDOOR[sceneKey(opts.sceneId,fam)],g=gw&&gw.glint;if(g)add('env-window-glint lvfx',`position:absolute;left:${g[0]}px;top:${g[1]-57}px;width:32px;height:32px;z-index:31;pointer-events:none;background:url(px/scenes/fx/window_glint_${kind}.png) 0 0/auto no-repeat`,'',700)}   // Pixal glint art (CSS flare below stays as the fallback)
      if(body){const col=kind==='sun'?'#FFD27A':'#E8E4FF';
        add('env-sky-flare lvfx'+(low?' calm':''),`position:absolute;left:${cx-12}px;top:${cy-12}px;width:24px;height:24px;border-radius:50%;background:radial-gradient(circle,${col} 0 30%,transparent 70%);z-index:31;pointer-events:none`,'',700);
        const n=low?3:8;for(let i=0;i<n;i++){const a=i/n*6.283,r=10+(i%2)*4;add('env-spark lvfx rise',`position:absolute;left:${Math.round(cx+Math.cos(a)*r)}px;top:${Math.round(cy+Math.sin(a)*r)}px;width:2px;height:2px;background:${i%2?'#FFF6E6':col};z-index:31;pointer-events:none`,'',800)}}
      else if(star){const sx=star.x,sy=star.y;
        add('env-star-glow lvfx'+(low?' calm':''),'position:absolute;left:'+(sx-11)+'px;top:'+(sy-11)+'px;width:23px;height:23px;z-index:31;pointer-events:none','',900);
        add('env-star-core lvfx'+(low?' calm':''),'position:absolute;left:'+(sx-2)+'px;top:'+(sy-2)+'px;width:5px;height:5px;z-index:31;pointer-events:none','',900);
        if(!low){[[-7,-6],[8,-5],[-6,7],[7,6]].forEach(([dx,dy])=>add('env-star-spark lvfx',`position:absolute;left:${sx}px;top:${sy}px;width:2px;height:2px;background:#FFF7CC;z-index:31;pointer-events:none;--sx:${dx}px;--sy:${dy}px`,'',720))}
        const domStar=scEl.querySelector&&scEl.querySelector(`.den-night-star[data-star-idx="${star.i}"]`);
        if(domStar){domStar.classList.add('lit');clearTimeout(domStar._litT);domStar._litT=setTimeout(()=>domStar.classList.remove('lit'),900)}}
      else add('env-sky-'+kind+' lvfx'+(low?' calm':' rise'),`position:absolute;left:${x-4}px;top:${y-4}px;width:8px;height:8px;z-index:31;pointer-events:none;background:${kind==='star'?'radial-gradient(circle,#FFF6E6 0 25%,#FFD27A 26% 40%,transparent 45%)':'radial-gradient(circle,#FFFFFF 0 45%,#EEF6FF 46% 60%,transparent 65%)'}`,'',800);
      notes.forEach((n,i)=>add('env-note alnote lvfx'+(low?' calm':' rise'),`position:absolute;left:${(star?star.x+3:cx+2)+i*8}px;top:${(star?star.y-9:cy-8)-i*3}px;color:${kind==='moon'||kind==='star'?'#E8E4FF':'#FFD27A'};z-index:31;pointer-events:none`,i%2?'♫':'♪',1000));
    }
    {const bb=bInd||(sol.sunUp?sol.sun:sol.moon)||{x,y},R2=body?Math.max(BODY_R,(sol.painted?sol.painted.r+5:0))+2:0;   // the body + its flare and sparks, or the tap puff + notes
      markTap(scEl,body&&!indoor?{l:bb.x-R2,t:bb.y-R2,r:bb.x+R2,b:bb.y+R2}:{l:x-10,t:y-14,r:x+20,b:y+10})}
    lastPlayed={spotId:indoor?(kind==='sun'?'window_sunbeam':'window_moonglint'):'sky_'+kind,kind,sky:true,indoor:!!indoor,fam,notes,hz:specs.map(s=>s.hz),at:now,x,y,phase:sol.phase,spawned:made.length,star:star?star.i:undefined};
    return lastPlayed;
  }
  function reset(){
    Object.keys(cooldowns).forEach(k=>delete cooldowns[k]);
    melodyStep=0;lastTapAt=0;tapStreak=0;lastPlayed=null;humCount=0;
  }
  return {
    schema:DEFAULT_HOTSPOTS,
    scales:SCALES,
    fxParticleSheet:DEFAULT_HOTSPOTS.fx_particle_sheet,
    html,
    mount,
    trigger,
    brushAt,
    triggerWaypoint,VINE_ONLY,closestSample,SAMPLE_ALIAS,
    wpTarget,
    isIndoor,skySolar,paintedBody,DEN_SKY_BODY,markTap,
    inWindow,
    onShelf,
    INDOOR,
    forScene,
    skyTap,
    skyKind,
    SKY_MAX_Y,
    playPentatonicNotes,
    reset,
    get tapStreak(){return tapStreak},
    get melodyStep(){return melodyStep},
    get humCount(){return humCount},
    get lastPlayed(){return lastPlayed}
  };
})();
W.ENV_HOTSPOTS=ENV_HOTSPOTS;

W.PIXEL={LEFT_NATIVE,nativeDir,flipFor,
  pals:sp=>pals(sp)[0],
  echo,walk,wake,sleep,glowLevel,aura,auraDraw,auraSync,
  get AURA(){return AURA},
  queue,blink,fly,whimber,POWL,POWL0,PAL0,PTWIT,
  sheet,poseSheet,runFrames,lookOf,event,EV,react,icon,iconName,dance,danceStop,T2,
  SEQ,EXPR,RFRAMES,REACT,variant,stageFromBond,stageNow,slyte,fit,FR,PAL,
  den:DEN,hotspots:ENV_HOTSPOTS,solar:SOLAR,
  bg:k=>`<div class="bg pxbg pxbg-${k}"></div>`
};
})();
