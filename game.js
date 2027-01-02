(()=>{
const C=window.CONFIG, CR=window.CREATURES, $=s=>document.querySelector(s);
const app=$('#app'), ov=$('#overlay');
const KEY='echo-proto-v1';
const TW_RETIRED=['clearing','twitchel_clearing'],TW_WILD_LOOKS=['lion','tiger','leopard','cheetah','snowleopard','lynx'];
let S=load(), sess={feeds:0,games:0,naps:0,chats:0};
const rnd=(seed)=>()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646};
function migrateEchoG(s){if(!s||!s.g||!window.PIXEL)return;const f=FAMD(s.kind),sp=f?f.sprite:(s.kind==='owl'?'whimber':'slyte'),v=PIXEL.variant(s.g.seed,sp,s.g.pal,s.g.fluff);if(!s.g.pal)s.g.pal=v.pal;if(s.g.fluff==null)s.g.fluff=v.fluff;if(!Array.isArray(s.chatHistory))s.chatHistory=[];if(!s.g.look&&(!localStorage.getItem('echo-nosetup')||(s.origin&&s.origin.animal))){const A=(window.FAMILIES||{}).animals||{};s.g.look=(s.origin&&s.origin.animal&&A[s.origin.animal]&&A[s.origin.animal].look)||(f&&f.look_default)||null}}
// Pixal follow-up 2: twitchel_clearing is retired. Old cat saves that point at it ('clearing' / 'twitchel_clearing', or the old
// S.h4Homes===false opt-out) move to the wild den clearing (lion, tiger, leopard, cheetah, snowleopard, lynx) or the sunbeam room (house cat).
function twClearingMigrate(s){if(!s||s.kind!=='cat')return s;const lk=String((s.origin&&s.origin.animal)||(s.g&&s.g.look)||'').toLowerCase(),to=TW_WILD_LOOKS.includes(lk)?'wild_clearing':'sunbeam_room';
  if(TW_RETIRED.includes(s.scene))s.scene=to;if(Array.isArray(s.scenesSeen))s.scenesSeen=[...new Set(s.scenesSeen.map(x=>TW_RETIRED.includes(x)?to:x))];delete s.h4Homes;return s}
function load(){try{const s=JSON.parse(localStorage.getItem(KEY));if(s){twClearingMigrate(s);purgeFeelings(s);onlyBirdsCanines(s);migrateEchoG(s);c6Names(s);w1Names(s)}return s}catch(e){return null}}
// C6: 'Slyte' is no longer a name players see. Saves still holding the old fox default move to the new one, SILENTLY (no name_changed line; Daniel decides later)
function c6Names(s){const nn=(((window.FAMILIES||{}).animals||{}).fox||{}).default_name||'Pipsong';if(nn==='Slyte')return;
  if(s.g&&s.g.name==='Slyte')s.g.name=nn;if(s.vars&&s.vars.default_name==='Slyte')s.vars.default_name=nn;
  const k=s.keepsake;if(k&&k.type){k.type=({glowleaf:'songleaf',starfeather:'songfeather'})[k.type]||k.type}   // sweep: keepsake art renamed
  if(k&&typeof k.name==='string'){if(k.name==='Slyte')k.name=nn;k.name=k.name.replace(/ from Slyte$/,' from '+nn).replace(/^Glow-leaf from /,'Song-leaf from ').replace(/^Starlight feather from /,'Song feather from ')}   // + C2 keepsake wording
  if(Array.isArray(s.memories))s.memories=s.memories.map(m=>typeof m==='string'?m.replace(/— Slyte$/,'— '+nn):m)}
// Whimber rename (Oct 18, Kai/Daniel): 'Whimber' is no longer a name players see. Owl default Hoosa, duck default Waddle (families/whimber.json).
// Same as C6: saves still holding 'Whimber' move to their animal's new default, SILENTLY (no name_changed line). Ids stay whimber / whimber_token; family stays Wingsong(s)
function w1Names(s){const A=(window.FAMILIES||{}).animals||{},o=s.origin||{};if(!(s.kind==='owl'||o.family==='whimber'))return;
  const a=(o.animal==='duck'||(s.vars&&s.vars.origin_animal==='duck'))?'duck':'owl',nn=(A[a]||{}).default_name||(a==='duck'?'Waddle':'Hoosa');if(nn==='Whimber')return;
  if(s.g&&s.g.name==='Whimber')s.g.name=nn;if(s.vars&&s.vars.default_name==='Whimber')s.vars.default_name=nn;
  const k=s.keepsake;if(k&&typeof k.name==='string'){if(k.name==='Whimber')k.name=nn;k.name=k.name.replace(/ from Whimber$/,' from '+nn)}
  if(Array.isArray(s.memories))s.memories=s.memories.map(m=>typeof m==='string'?m.replace(/— Whimber$/,'— '+nn):m)}
// Oct 14: only birds and canines exist. Old saves that picked cat / bunny / other (borrowed colours) keep their Echo; the animal becomes its family's base animal
function onlyBirdsCanines(s){const A=(window.FAMILIES||{}).animals||{},o=s.origin,borrowed=!!(o&&o.src==='borrowed'),era=a=>!!A[a]&&(A[a].family==='slyte'||A[a].family==='whimber');   // src 'borrowed' = a save from the birds + canines era (every load since rewrites it to 'chips'), so its cat / bunny picks are borrowed colours even though those animals are real families now
  if(o&&o.animal&&(!A[o.animal]||(borrowed&&!era(o.animal)))){const w=o.family==='whimber'||s.kind==='owl'?'owl':o.family==='slyte'||s.kind==='fox'?'fox':null;o.animal=w;if(s.vars&&w)s.vars.origin_animal=A[w].word}
  if(borrowed)o.src='chips';if(Array.isArray(s.songs))s.songs=s.songs.filter(a=>A[a]&&(!borrowed||era(a)))}
// families cleanup: every family-specific value comes from the manifests (families/<id>.json -> families.js). Ids: FID = family id
// (save / sound / notes keys), SPR = sprite art id, CID = content id (dialogue / scenes / foods / needs tables), FAMD = the entry, GG = its games.
// A stand-in family can borrow another family's art + content by pointing sprite/dialogue at it.
function FAMD(k){k=k||(S&&S.kind)||'fox';return window.FAMILIES?FAMILIES.of(k):null}
function FID(k){const f=FAMD(k);return f?f.id:((k||S.kind)==='owl'?'whimber':'slyte')}
function SPR(k){const f=FAMD(k);return f?f.sprite:FID(k)}
function CID(k){const f=FAMD(k);return f?f.dialogue:FID(k)}
function GG(k){return (FAMD(k)||{}).games||{}}
function FUI(k){return (FAMD(k)||{}).ui||{}}
function GROUND(k){const f=FAMD(k);return f?GG(k).style!=='sky':(k||S.kind)==='fox'}   // game / living style: ground (meadow, walks, basket) or sky (night, flies, nest)
function FWALK(k){const f=FAMD(k);return f?f.profile.farewellRoute==='walk':(k||S.kind)==='fox'}   // farewell: walk the path (meadow) or fly to the star (night)
// Privacy: never persist the child's feelings. Remove any legacy data of that kind.
function purgeFeelings(s){let ch=false;if('feelings' in s){delete s.feelings;ch=true}
  const bad=/you had a really good day|felt not great|bright thing for gray days|how you feel|you felt/i;
  if(Array.isArray(s.memories)){const n=s.memories.length;s.memories=s.memories.filter(m=>!bad.test(m));if(s.memories.length!==n)ch=true}
  if(Array.isArray(s.memTags)){const n=s.memTags.length;s.memTags=s.memTags.filter(t=>!['good_day','sat_sad','bright','feelings'].includes(t));if(s.memTags.length!==n)ch=true}
  if(Array.isArray(s.checkins))s.checkins.forEach(k=>{if(bad.test(k.text)){k.text=k.text.replace(/I still think about [^.]*\. It makes me [^.]*\./,'I found a glimmery leaf today.');ch=true}});
  if(Array.isArray(s.postcards)){const p=s.postcards.map(x=>bad.test(x)?x.replace(/I still think about [^.]*\. It makes me [^.]*\./,'I found a glimmery leaf today.'):x);if(p.join()!==s.postcards.join()){s.postcards=p;ch=true}}
  if(ch)try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}
function save(){if(S&&S.kind&&window.Sound&&Sound.unlocked&&sess._pk!==S.kind){sess._pk=S.kind;Sound.preload(S.kind)}   // the family's voices: unlock() runs before the Echo exists, so it preloaded the first family's
  if(S&&S.needs){const m=S.metAt=S.metAt||{},p=sess._nv||{};for(const k in S.needs)if(p[k]!=null&&S.needs[k]>p[k])m[k]=now();sess._nv=Object.assign({},S.needs)}if(S&&!window.__wiped){S.last=now();localStorage.setItem(KEY,JSON.stringify(S))}if(S&&S.needs&&document.getElementById('sc'))thoughtRefresh()}
// need thought bubble (playtest fix): re-picked whenever a need changes (every save), hidden when nothing is pressing; follows the Echo as it moves
const thoughtIcon=w=>window.PIXEL?PIXEL.icon({'🍎':'feed','⚽':'play','🛏️':'sleep','💗':'pet'}[w]||'talk'):w;
function thoughtHTML(w){return `<div class="thought" data-w="${w}">${thoughtIcon(w)}</div>`}
let THO=null;   // the bubble's offset from the sprite, taken before the Echo first moves
// speech bubble stays clear of the Echo at every perch: default top 60; if it would cover the Echo, flip below it, else above it, else beside it
// The speech bubble never covers the Echo, and (PM round 2, Kai) never covers the thing the child just tapped: a sky tap (sun, moon,
// cloud, star, window glint) or a scene hotspot leaves its rect on #sc (_tapAvoid, set in pixel.js, ~4 s). Default spot first, then
// below / above the Echo, then the nearest free row, then beside the Echo.
function bubSync(){const b=document.querySelector('#sc>#b'),c=document.getElementById('cr'),sc=document.getElementById('sc');if(!b||!c||!sc||b.style.display==='none')return;
  b.style.removeProperty('top');b.style.removeProperty('left');b.style.removeProperty('transform');b.classList.remove('bubflip');
  const R=sc.getBoundingClientRect(),z=R.width/180,H=R.height/z,q=e=>{const r=e.getBoundingClientRect();return {l:(r.left-R.left)/z,t:(r.top-R.top)/z,r:(r.right-R.left)/z,b:(r.bottom-R.top)/z,w:r.width/z,h:r.height/z}};
  const cr=q(c.querySelector('.px-echo')||c),bb=q(b),ta=sc._tapAvoid&&Date.now()<sc._tapAvoid.until?sc._tapAvoid:null,av=ta?[cr,ta]:[cr];
  const hitR=(t,l,a)=>!(l+bb.w<=a.l||l>=a.r||t+bb.h<=a.t||t>=a.b),free=(t,l)=>!av.some(a=>hitR(t,l,a));if(free(bb.t,bb.l))return;
  const set=(t,l)=>{b.style.setProperty('top',Math.round(t)+'px','important');if(l!=null){b.style.setProperty('left',Math.round(l)+'px','important');b.style.setProperty('transform','none','important')}b.classList.add('bubflip')};
  const below=cr.b+3,above=cr.t-3-bb.h;if(below+bb.h<=H-2&&free(below,bb.l))return set(below);if(above>=2&&free(above,bb.l))return set(above);
  if(ta){const rows=[];for(let t=2;t<=H-bb.h-2;t++)rows.push(t);rows.sort((x,y)=>Math.abs(x-bb.t)-Math.abs(y-bb.t));const t=rows.find(t=>free(t,bb.l));if(t!=null)return set(t)}
  const side=cr.l>=bb.w+4?cr.l-bb.w-3:Math.min(180-bb.w-2,cr.r+3);set(Math.max(2,Math.min(H-bb.h-2,cr.t)),side)}
function thoughtSync(){const t=document.querySelector('#sc .thought'),c=document.getElementById('cr'),sc=document.getElementById('sc');if(!t||!c||!sc)return;if(c.classList.contains('lvmoving')){t.style.visibility='hidden';clearTimeout(thoughtSync._t);return}   // needs v2 P2: hide in flight, show 1 s after landing
  const R=sc.getBoundingClientRect(),k=R.width/(sc.offsetWidth||1),bt=c.classList.contains('beat');if(bt)c.classList.remove('beat');const cr=c.getBoundingClientRect();if(bt)c.classList.add('beat');const cx=(cr.left-R.left)/k,cy=(cr.top-R.top)/k;
  if(!c.style.left){const tr=t.getBoundingClientRect();THO=[(tr.left-cr.left)/k,(tr.top-cr.top)/k];return}if(!THO)return;
  t.style.left=Math.round(cx+THO[0])+'px';t.style.top=Math.round(cy+THO[1])+'px';t.style.bottom='auto';if(t.style.visibility==='hidden'){clearTimeout(thoughtSync._t);thoughtSync._t=setTimeout(()=>{const u=document.querySelector('#sc .thought');if(u){u.style.visibility='';thoughtSync()}},1000)}}
// Wave 1 (Dec 19): the four corner need glows moved onto the home dock buttons. Feed=food, Play=play, Hug=comfort, Rest=rest.
// data-need = the need's step (1 = wants attention most ... 4 = full); kept while the Echo naps, so the dock keeps its true need colours (urgent pulses pause, polish.css).
const DOCK_NEED={feed:'food',play:'play',comfort:'comfort',rest:'rest'};
function meterRefresh(){glowSync();const dock=document.querySelector('#app .dock');if(!dock||!dock.querySelector('#feed'))return;const m=NeedsV2.meter(S.needs),sl=mood()==='sleep';
  for(const id in DOCK_NEED){const b=dock.querySelector('#'+id);if(!b)continue;b.dataset.need=m[DOCK_NEED[id]].step}
  dock.classList.toggle('still',lowFx()||!!S.calm);dock.classList.toggle('napping',sl)}
function thoughtRefresh(){meterRefresh();const sc=document.getElementById('sc'),c=document.getElementById('cr');if(!sc||!c)return;let t=sc.querySelector('.thought');const w=want(),show=w&&mood()!=='sleep';
  if(!show){if(t)t.remove();return}
  if(t&&t.dataset.w===w)return;if(t){t.dataset.w=w;t.innerHTML=thoughtIcon(w)}else{c.insertAdjacentHTML('afterend',thoughtHTML(w));thoughtSync()}}
function E(){return CR[S.kind]}
// Echoes have no voices: they speak in musical chirps (sound comes later). Text-to-speech is off.
function say(t,expr,soft){try{if(S&&S.voice&&window.Chirp)Chirp.play(t,S.kind,expr,soft?{vol:.5}:undefined)}catch(e){}}
const SFX=(n,o)=>{try{window.Sound&&Sound.play(n,o)}catch(e){}};
// playtest: on the home scene the tip sits below the top corner glows (57 UI px at the largest step) and below a showing
// speech bubble, and never reaches the bottom glows or the dock. It stays a low-z toast, so modals cover it.
const GLOW_MAX=57;function toastPlace(el){const sc=document.getElementById('sc');el.style.top='';if(!sc||!el)return;const R=sc.getBoundingClientRect(),k=R.width/(sc.offsetWidth||1);
  // Wave 3: the four top corner glows are gone (their glow lives on the dock now), so the tip no longer waits below them (57 UI px).
  // It sits just under the top bar, and under the small dev button when that reaches lower, with a 4 UI px gap.
  const hd=document.querySelector('#app>.top'),hr=hd&&hd.getBoundingClientRect(),db=document.getElementById('dbg'),dr=db&&db.offsetParent?db.getBoundingClientRect():null;
  let y=(hr&&hr.height?hr.bottom:R.top)+4*k;if(dr&&dr.height&&dr.bottom+4*k>y)y=dr.bottom+4*k;const b=document.getElementById('b');if(b&&b.style.display!=='none'&&b.offsetParent){const br=b.getBoundingClientRect();if(br.bottom>y-4*k&&br.top<y+el.getBoundingClientRect().height)y=br.bottom+4*k}
  const h=el.getBoundingClientRect().height;y=Math.min(y,R.bottom-(GLOW_MAX+4)*k-h);
  el.style.top='0px';const t0=el.getBoundingClientRect().top;el.style.top=Math.round((y-t0)/k)+'px'}   // #toast is fixed inside a scaled shell: convert screen y to its own px
function toast(t,isTip){const el=$('#toast');el.textContent=t;el.classList.toggle('tip',!!isTip);toastPlace(el);el.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('on'),2200)}
// Tips are the one toast that must stay quiet while the Echo says bye or sleeps (S.napUntil, set first thing by byeForNow / a nap):
// a tip whose timer fires then is dropped, and byeForNow hides a tip already showing (tipHide).
function tip(t){if(S&&S.napUntil>now())return;toast(t,1)}
function tipHide(){const el=$('#toast');if(el&&el.classList.contains('tip')){el.classList.remove('on','tip');clearTimeout(toast.t)}}
function h(html){app.innerHTML=html;app.querySelectorAll('.scene').forEach(sc=>{const k=sc.classList.contains('dusk')?'dusk':sc.classList.contains('owl-bg')?'night':sc.classList.contains('fox-bg')?'day':null;if(k)sc.insertAdjacentHTML('afterbegin',ART.bg(k))});app.classList.remove('enter');void app.offsetWidth;app.classList.add('enter')}
const PET_KEYS=new Set(['hello','fed_fav','game_end','pairs_done','gift_got','reveal_reply']);
const B=(k,x)=>{const l=Dialogue.bark(k,x);if(l&&S){S.chatHistory=S.chatHistory||[];const lid=(l.src&&l.src.music?'♪':'')+(l.id||(k+':'+(l.text||'').slice(0,24)));if(window.DialogueEngine)DialogueEngine.recordHistory(lid,S);else{S.chatHistory.push(lid);if(S.chatHistory.length>64)S.chatHistory.shift()}}return PET_KEYS.has(k)?Dialogue.withPet(l):l};
function stage(){return [0,20,70,140,210,290,370,440,500].filter(b=>S.bond>=b).length}
// H8: time of day follows the real local clock through the solar phase table (pixel.js SOLAR; offline, no location read):
// dawn+morning -> 'morning', afternoon -> 'day', golden dusk -> 'evening', starlight night -> 'night'. S.devTod pins it (Grown-Ups/dev).
function solarNow(){return window.SOLAR?SOLAR.at(now()):null}
function tod(){if(S&&S.devTod&&['morning','day','evening','night'].includes(S.devTod))return S.devTod;const so=solarNow();if(so)return so.tod;const hr=new Date(now()).getHours();return hr<11?'morning':hr<17?'day':hr<20?'evening':'night'}
// H8: a 60 s real-time tick: when the solar phase changes while the home scene is up, the scene art (_day/_twi), den lighting and sky follow
// H9 (final): Echo weather reactions in its own world (catch a flake / shake off water / cozy up). Home only, awake, nothing
// on screen, at most WX_REACT_MAX a session, first one ~12 s in then every ~90 s with a coin flip.
const WX_REACT_MAX=3;
function wxReactOk(){return !!(document.getElementById('feed')&&!document.querySelector('.full')&&!document.querySelector('#sc > #b:not(:empty)')&&!(S.napUntil>now())&&!sess.fwBusy&&!sess.welcomeBack)}   // side-effect free: fwCalm() would START the farewell news from a weather tick
function wxReactSched(){clearTimeout(wxReactSched.t);clearInterval(wxReactSched.i);const go=()=>{if((sess.wxReact||0)>=WX_REACT_MAX||!window.WEATHER||!WEATHER.react)return;const w=wxNow();if(!w||!WEATHER.reactionFor(w)||!wxReactOk())return;if(WEATHER.react(w))sess.wxReact=(sess.wxReact||0)+1};
  wxReactSched.t=setTimeout(go,12000);wxReactSched.i=setInterval(()=>{if(Math.random()<.5)go()},90000)}
function todTick(){clearInterval(todTick.t);todTick.last=solarNow()&&solarNow().phase;todTick.t=setInterval(()=>{const so=solarNow();if(!so||so.phase===todTick.last)return;todTick.last=so.phase;
  const sc=document.getElementById('sc');if(!sc||!document.getElementById('feed'))return;try{sc.style.setProperty('background',scStyle().replace(/^background:/,'').replace(/ !important$/,''),'important')}catch(e){}
  if(window.DEN){DEN.setPreset(tod());if(denOn()||(DEN.flatArt&&DEN.flatArt(FID(),curScene().id,tod())))DEN.mount(sc,{fam:FID(),sceneId:curScene().id,tod:tod()})}sc.dataset.solar=so.phase;homeArtSync();if(window.WEATHER&&WEATHER.refresh)WEATHER.refresh(sc)},60000)}
function remember(t,tag){S.memories.push(t);if(tag){S.memTags=S.memTags||[];if(!S.memTags.includes(tag))S.memTags.push(tag);(S.memTagAt=S.memTagAt||{})[tag]=S.memTagAt[tag]||now()}save()}
// callbacks (Overhaul B8): memory >= callbackMinAgeHours old, each memory <= 3 callbacks, <= 1 per session moment
function callbackLine(){const at=S.memTagAt||{},cnt=S.cbCount||{};
  const ok=l=>{const tags=[];(function walk(c){if(!c)return;if(c.hasMemory)tags.push(c.hasMemory);(c.any||[]).forEach(walk)})(l.cond);
    return tags.every(t=>at[t]!=null&&now()-at[t]>=C.callbackMinAgeHours*36e5&&(cnt[t]||0)<3)};
  const b=Dialogue.bark('callback',null,ok);if(!b)return null;
  (function walk(c){if(!c)return;if(c.hasMemory){(S.cbCount=S.cbCount||{})[c.hasMemory]=(S.cbCount[c.hasMemory]||0)+1}(c.any||[]).forEach(walk)})(b.src.cond);save();return b}
// ambient chatter (B11): every ambientMin–ambientMax s when nothing else is happening on Home
let ambT=null;function scheduleAmbient(){clearTimeout(ambT);const C2=C;ambT=setTimeout(()=>{
  const b=$('#b');const busy=!document.getElementById('feed')||document.querySelector('.full')||ov.innerHTML.trim()||(b&&b.style.display!=='none')||mood()==='sleep';
  if(!busy){const fc=FWC();let l=null;if(S.bond>=fc.restlessBond&&!sess.restless&&Math.random()<1/6&&!S.released){sess.restless=1;l=B('restless')}
    else if(S.bond>=fc.glanceFromBond&&!sess.glance&&Math.random()<1/6&&!S.released){sess.glance=1;l=B('wild_glance');const px=document.querySelector('#cr .px-echo');if(px){px.classList.add('fwglance');setTimeout(()=>px.classList.remove('fwglance'),1200)}}
    if(!l&&window.EchoBack&&!sess.eibInvite&&!document.querySelector('.wuinv')&&(sess.ambient||0)>=1&&!S.released&&!document.querySelector('.bondup')&&Math.random()<.2){const cr=$('#cr');if(cr&&cr.parentNode){sess.eibInvite=1;l=B('eib_invite');EchoBack.invite(cr.parentNode,()=>{if(asleep())return;SFX('ui_panel_open');sess.games++;S.needs.rest=clamp(S.needs.rest-5);echoBackGame('invite')},{lowfx:lowFx()})}}
    const ml=!l?musicBetween():null;const cb=!l&&!ml&&Math.random()<.25?callbackLine():null;if(cb)fwTick('memory');talk(l||ml||cb||needLine());sess.ambient=(sess.ambient||0)+1}
  scheduleAmbient()},(C2.ambientMin+Math.random()*(C2.ambientMax-C2.ambientMin))*1000*(S&&S.ageBand?obBand().ambientScale:1))}
// H9 (final): ctx.weather = the Echo's own seasonal weather from window.WEATHER (device date cycle only; 'off' -> undefined)
function wxNow(){try{return window.WEATHER&&WEATHER.dialogueCtx?WEATHER.dialogueCtx(S,new Date(now())):undefined}catch(e){return undefined}}
Dialogue.ctx=()=>S&&S.kind?({history:S.chatHistory||[],recent:window.DialogueEngine&&DialogueEngine.recentEvents?DialogueEngine.recentEvents(S,now()):[],mood:mood(),bond:S.bond,stage:stage(),memTags:S.memTags||[],talents:S.talents,time:tod(),vars:seasonVars(),weather:wxNow(),seen:S.seen||[],
  fill:{name:S.g.name,child:S.child,fav:(S.g.fav||'').split(' ').slice(1).join(' '),treasure:E().treasure,place:E().place,release:E().release,trust:E().trust,quirk:S.g.quirk,token:E().token,gift:S.gift||'',memory:(m=>String((m&&m.text)||m||'the day we met'))(S.memories[Math.floor(Math.random()*S.memories.length)]).replace(/\.$/,'')}}):{};
const SCR=()=>document.getElementById('screen')||document.body;
const PI=(e,intent)=>window.PIXEL?PIXEL.icon(PIXEL.iconName(e,intent)):e;
function full(html){const d=document.createElement('div');d.className='full';d.innerHTML=html;SCR().appendChild(d);try{lvModal()}catch(e){}return d}
const now=()=>Date.now()+((S&&S.clockOffset)||0);
const clamp=v=>Math.max(0,Math.min(100,v));

// ---------- unique creature generation (§7) ----------
function genEcho(kind){
  const seed=Math.floor(Math.random()*2e9)+1, r=rnd(seed), pick=a=>a[Math.floor(r()*a.length)];
  const cr=CR[kind], f=FAMD(kind), coats=f.coats, sp=SPR(kind);
  const v=window.PIXEL?PIXEL.variant(seed,sp):{pal:null,fluff:0};
  const A=(window.FAMILIES||{}).animals||{};
  const lk=(S&&S.origin&&S.origin.animal&&A[S.origin.animal])?A[S.origin.animal].look:(localStorage.getItem('echo-nosetup')?undefined:(f&&f.look_default));
  const g={seed, pal:v.pal, fluff:v.fluff, coat:pick(coats), accent:pick(['#fff4e0','#ffe9c7','#f3efe6']), eye:pick(['#3a2a1a','#2b5d3a','#e0a020','#3b4fa0']),
    marking:pick(['star','stripe','spot','none']), quirk:pick(cr.quirks), fav:pick(cr.foods),
    playful:+(0.5+r()*0.5).toFixed(2), name:null};
  if(lk!==undefined)g.look=lk;
  return g;
}
function svg(kind,g,m){const ex=m==='sleep'?'sleepy':m==='sad'?'neutral':m==='happy'?'happy':(m||'neutral');return ART.creature(kind,g,ex).replace('data-expr="neutral"',`data-expr="${ex}"`)}
function mood(){const n=S.needs;const m=Math.min(n.food,n.play,n.rest,n.comfort);return S.napUntil>now()?'sleep':m>60?'happy':m<25?'sad':'ok'}
const WANT_IC={food:'🍎',play:'⚽',rest:'🛏️',comfort:'💗'};
function want(){const k=NeedsV2.want(S.needs,S.metAt,sess.wantShown);sess.wantShown=k;return k?WANT_IC[k]:null}   // needs v2 §1: < 50, off at 60, tie = met longest ago

// ---------- time model (§5.1) ----------
function simulate(){
  if(!S||!S.last)return;
  if(S.holiday&&S.holiday.on){S.holiday={on:false,was:S.holiday.since||null};sess.holidayBack=1;S.last=now();}   // holiday (D5): needs, away clock and bond were frozen; it ends on this open
  const hrs=Math.max(0,(now()-S.last)/36e5);NeedsV2.drain(S.needs,S.last,now(),S.quietHours,C.maxDecayHours);
  const st=NeedsV2.awayStage(hrs),fl=NeedsV2.awayFloor[st];if(fl)for(const k in S.needs)S.needs[k]=Math.max(S.needs[k],fl);
  if(st===1)sess.awayTreasure=1;else if(st===2)sess.awayNote=1;
  else if(st===3&&!S.released&&!S.left&&!(fwReady()||fw().state!=='active'))S.left={at:now(),card2:now()+7*864e5};   // kind leave: gone home for the next adventure (no dying, bond frozen)
  const today=new Date(now()).toDateString(); if(S.lastHello!==today&&!S.left){S.lastHello=today;addBond(C.bond.hello,true,'hello');S.days=(S.days||0)+1}
}
function addBond(n,silent,src){   // needs v2 §2: tagged sources go through the day/session caps; a visit = the first care action of a session
  if(S.left||(S.holiday&&S.holiday.on))return;const day=new Date(now()).toDateString();
  const n0=n;if(src){if(NeedsV2.care.includes(src)&&!sess.visited){sess.visited=1;n=NeedsV2.bondGrant(S,sess,'visit',day)}else n=0;n+=NeedsV2.bondGrant(S,sess,src,day,n0)}
  const before=S.bond; S.bond=Math.min(500,S.bond+Math.round(n*C.demoSpeed));
  if(S.badges===undefined)S.badges=[];
  for(const m of C.milestones){ if(before<m.bond&&S.bond>=m.bond&&!S.badges.includes(m.id)){S.badges.push(m.id);queueMilestone(m)} }
  save(); if(!silent)renderBadge();
}
let mq=[];function queueMilestone(m){mq.push(m)}
function flushMilestones(){
  if(!mq.length||document.querySelector('.full')||!document.getElementById('feed'))return; const m=mq.shift(), e=E(); let title='',line='';
  if(m.id==='ready')return flushMilestones();   // farewell arc: the Ready moment is the almost-ready conversation + list (fwCalm)
  const ti=['talent1','talent2','talent3','talent4'].indexOf(m.id);
  if(ti>=0){const t=e.talents[ti];S.talents.push(t);title=`Talent: ${t}!`;line=B('talent_'+t);}
  else if(m.id==='name'){title='A new friend!';line=B('first_gift');S.treasures.push(e.treasure)}
  else if(m.id==='place'){title='Favorite place!';line=B('favplace')}
  else if(m.id==='trust'){title='Trust gesture';line=B('trust')}
  else if(m.id==='ready'){title='Ready for the wild';line=B('ready_hint')}
  S.stickers.push(title);save();
  const d=full(`<div class="mcard"><div class="mtop">${PI(ti>=0?'✨':'🌟')}<span class="mt">${title}</span>${PI(ti>=0?'✨':'🌟')}</div><div class="mstage">${svg(S.kind,S.g,line.expr||'happy')}</div><p class="mline">${line.text}</p><p class="mnote">${PI('🌟')}<span>Sticker added to your Memory Book</span></p><button class="btn">Yay!</button></div>`);d.classList.add('milestone');
  say(line.text); d.querySelector('button').onclick=()=>{d.remove();home();setTimeout(flushMilestones,300)};
}
function talentLine(t){return B('talent_'+t).text}
function start(){
  if(!S||S.setupDone===0)return setup();
  Dialogue.load(CID()).then(()=>{initDialogue();famVars();gamesMigrate();fwMigrate();const last0=S.last;mlMigrate();mlSession();if(last0)S.last=last0;deliverPastPostcards();if(S.released){migrateCheckins();if(S.fw&&!S.fw.closed&&S.fw.step===9){afterHome();return closure()}return afterHome()}if(S.fw&&S.fw.state==='ceremony'){simulate();save();return fwCeremony(S.fw.path,true)}window.__awayMin=S.last?(now()-S.last)/6e4:0;if(window.__awayMin>=FWC().longAbsenceDays*1440)sess.welcomeBack=1;if(!S.scene)S.scene=scHome().id;if(window.__awayMin>=(C.foundMinAwayMinutes||20)&&!S.graceUntil)window.__foundScene=scPickSession();simulate();save();if(!localStorage.getItem('echo-nosetup')&&!sess.titled){sess.titled=1;return obReturnTitle(()=>home(true))}home(true)}).catch(e=>{console.error(e);h('<p style="padding:20px">Could not load dialogue. Please reload.</p>')});
}
const TAGLINE="ECHO: Every creature has a song to share. Can you hear it?";   // ui_tagline, /workspace/echo/onboarding/dialogue/shared_onboarding.json (also in dialogue/shared.json)
function legacySetup(){   // test/playtest harness only (localStorage echo-nosetup)
  const fox=window.PIXEL?PIXEL.slyte({seed:7},1):'',owl=window.PIXEL?PIXEL.whimber({seed:4},1):'';
  h(`<div class="scene title"><div class="bg pxbg pxbg-night"></div><div class="tcard"><div class="tlogo"><img class="oblogo" src="px/title/logo.png" alt="ECHO" style="position:static;transform:none"><span>${TAGLINE.replace(/^ECHO:\s*/,'')}</span></div>
     <div class="tpair"><div class="tslot">${fox}</div><div class="tslot owl">${owl}</div></div>
     <p>Prototype for playtesting. A grown-up sets this up.</p>
     <input id="nick" maxlength="12" placeholder="Child's nickname" aria-label="Child's nickname"><label class="tchk"><input type="checkbox" id="voice" checked> Chirp sounds</label>
     <button class="btn" id="go">${PI('▶')}<span class="lbl">Start</span></button></div></div>`);
  $('#go').onclick=()=>{S={child:($('#nick').value||'friend').slice(0,12),voice:$('#voice').checked};discover()};
}
function discover(){
  h(`<div class="scene dusk"><div class="bg pxbg pxbg-discover"></div><div class="bubble">The meadow at dusk. Something is moving… Tap one!</div>
   <button class="propbtn rustle" id="bush" aria-label="Rustling bush" style="left:2px;bottom:76px;width:66px;height:42px"><i class="leafbit a"></i><i class="leafbit b"></i></button>
   <button class="propbtn" id="tree" aria-label="Tree with glowing eyes" style="right:8px;bottom:80px;width:72px;height:150px"><i class="treeeyes"></i></button>
   <p class="dnote">Card scan is deferred in this web prototype</p></div>`);
  $('#bush').onclick=()=>reveal('fox');$('#tree').onclick=()=>reveal('owl');
}
async function reveal(kind){
  const prevEcho=!!(S.kind&&S.g&&(S.released||S.left));
  if(prevEcho){archiveEcho(S.released?'farewell':'left');histSync();const keep=carryOver(),keepVars=keep.vars||{};   // Wave 4.1: legacy harness path carries over too
    for(const k of ['fw','released','releasePath','checkins','postcards','pcv','lastCheckinDate','keepsake','gift','left','leftBefore','bondShown','glowMax','scene','scenesSeen','napUntil','metAt','holiday','dlg','cbCount','affLast','affBag','lvLast','nameChanged'])delete S[k];
    Object.assign(S,keep,{vars:keepVars},{kind,g:genEcho(kind)},newEchoReset(true));delete S.setupDone}
  else Object.assign(S,{kind,g:genEcho(kind),needs:{food:60,play:50,rest:80,comfort:60},bond:0,badges:[],talents:[],stickers:[],treasures:[],memories:[],memTags:[],vars:{},seen:[],chatHistory:[],foods:[],met:now(),days:1,lastHello:new Date(now()).toDateString()});
  S.g.name=(window.FAMILIES&&FAMILIES.byKind[kind].default_name)||E().name;if(window.FAMILIES){const f=FAMILIES.byKind[kind];Object.assign(S.vars,{origin_animal:kind,family:f.label,family_plural:f.plural,default_name:f.default_name})} await Dialogue.load(kind==='fox'?'slyte':'whimber');initDialogue();
  const e=E();
  const px=!!window.PIXEL;
  h(`<div class="scene ${e.bg}"><div class="creature" id="cr" ${px?'':'style="opacity:0;bottom:-40%;transition:all 1.2s cubic-bezier(.2,1.4,.4,1)"'}>${svg(kind,S.g,px?'neutral':'surprised')}</div><div class="bubble" id="b" style="display:none"></div></div>`);
  // Arrival (C2, Oct 18): notes in the Echo's own colours converge and it resolves from the paws up (the release in reverse; no light form)
  SFX(FAMD(kind).music.arrival);if(px){const el=$('#cr .px-echo');el.dataset.stage=1;obArrive(el,kind)}
  else setTimeout(()=>{const c=$('#cr');c.style.opacity=1;c.style.bottom='10%'},300);
  setTimeout(()=>{talk(B('reveal'),60000);
    setTimeout(()=>{choices([['👋','Hi!',null],['🤗','Welcome',null],['🤫','Just smile',null]],(i)=>{
        save();talk(B('reveal_reply'));remember('The day we met in the dusk meadow','met');
        setTimeout(()=>{home();const tip1=()=>tip('Tip: tap the buttons below to care for '+S.g.name);
          const ns=localStorage.getItem('echo-nosetup');if(ns&&ns!=='talk')return tip1();sess.fwBusy=1;setTimeout(()=>runConv(FUI(kind).conversations.where_from,()=>{sess.fwBusy=0;tip1()}),600)},2400);
      })},1800)},1700);
}
// ---------- Onboarding v1 (onboarding.md v0.2) + Origin v2 phone v1 (origin_v2.md v0.2) + grown-ups corner (§5) ----------
// Family names/labels come only from families.js (FAMILIES). The legacy quick setup stays behind 'echo-nosetup' for the test harness.
const FAM=()=>window.FAMILIES, OBC={maxLen:10,presets:['Star','Sunny','Pip','Bean','Comet','Pebble'],
  bands:{'5-6':{icon:'sprout',typeCps:14,maxConv:1,ambientScale:1.5,level:'easy'},'7-8':{icon:'flower',typeCps:20,maxConv:2,ambientScale:1,level:'auto'},'9-10':{icon:'tree',typeCps:28,maxConv:2,ambientScale:1,level:'auto'}},
  decline:{rate:.12},gate:{holdMs:3000,tries:3,cooldownMs:60000,idleMs:60000}};   // onboarding_config.json / origin_config.json
let OBL=null;   // shared UI copy (dialogue/shared.json) for screens shown before an Echo exists
async function obLib(){if(!OBL)OBL=(await Dialogue.loader('shared')).barks;return OBL}
function obFill(t,x){x=x||{};const v=Object.assign({},(S&&S.vars)||{},x);const child=S&&S.vars&&('child_named' in S.vars)?S.child:'friend';
  return String(t).replace(/\{var:(\w+)\}/g,(m,k)=>v[k]!=null?v[k]:'').replace(/\{child\}/g,child).replace(/\{name\}/g,(S&&S.g&&S.g.name)||(x.name||''))}
function U(k,i,x){const L=(OBL&&OBL[k])||(Dialogue.lib&&Dialogue.lib.barks[k])||[];const l=L[i||0];return l?obFill(l.text,x):''}
function UA(k,x){const L=(OBL&&OBL[k])||[];return L.map(l=>obFill(l.text,x))}
function famVars(){if(!window.FAMILIES||!S||!S.kind)return;const f=FAMILIES.byKind[S.kind];S.vars=S.vars||{};S.vars.family=f.label;S.vars.family_plural=f.plural;if(!S.vars.default_name)S.vars.default_name=f.default_name}   // family words come from families.js on every load (old saves too)
function obMaxConv(){return S&&S.ageBand?Math.min(C.maxConversationsPerSession,obBand().maxConv):C.maxConversationsPerSession}   // 5-6: 1 per session
function obBand(){return OBC.bands[(S&&S.ageBand)||'7-8']||OBC.bands['7-8']}
// --- name filter (§2.2): 1-10 letters, letters/space/hyphen/apostrophe, <= 2 words, no digits, local blocklist on a folded form
const OB_BLOCK_STRONG=['fuck','shit','cunt','bitch','nigg','fag','whore','slut','penis','vagina','rape','nazi','porn','dick','pussy','cock','twat','wank'],OB_BLOCK_MILD=['ass','poo','poop','pee','butt','fart','crap','damn','hell','sex','boob','willy','idiot','loser','ugly','fatty'];
function obFold(s){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[013457@$]/g,c=>({0:'o',1:'i',3:'e',4:'a',5:'s',7:'t','@':'a','$':'s'})[c]).replace(/(.)\1+/g,'$1').replace(/[^a-z]/g,'')}
function obNameCheck(raw){const t=String(raw||'').trim().replace(/\s+/g,' ');if(!t)return {ok:false,why:'empty'};
  if(t.length>OBC.maxLen||/\d/.test(t)||!/^[\p{L} '\-]+$/u.test(t)||t.split(' ').length>2)return {ok:false,why:'chars'};
  const f=obFold(t),fw=obFold(t.replace(/\s+/g,''));if(OB_BLOCK_STRONG.some(w=>f.includes(obFold(w))))return {ok:false,why:'block'};
  if(OB_BLOCK_MILD.some(w=>obFold(w)===fw))return {ok:false,why:'block'};
  return {ok:true,name:t.split(' ').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ')}}
// --- decline (origin §3): deterministic hash; never first Echo, at most once per origin, always-yes setting
function obHash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)/4294967296}
function orDeclines(){const o=S.origin;return !!(o&&o.idx>0&&!o.declined&&!S.alwaysYes&&obHash(`${S.oseed}|${o.idx}|${o.attempt}`)<OBC.decline.rate)}
// glow v1 §5: origin strip cell = the chosen colour at G1/G2/G3/G5, 28 px sprite on a 42x38 cell, strip28 bands
function obGlow(fid,seed,pal,l,look,fluff){
  const F=FAM(),f=F&&F[fid],lk=look||(S&&S.origin&&S.origin.animal&&F&&F.animals[S.origin.animal]?F.animals[S.origin.animal].look:(f&&f.look_default))||'';
  const fl=fluff!=null&&fluff!==''?fluff:(window.PIXEL&&f?PIXEL.variant(seed,f.sprite,pal,S&&S.origin&&S.origin.fluff).fluff:'');
  return `<canvas class="obglow" width="42" height="38" data-l="${l}" data-fid="${fid}" data-seed="${seed}" data-pal="${pal||''}" data-look="${lk}" data-fluff="${fl}"></canvas>`;
}
function obGlowPaint(){document.querySelectorAll('canvas.obglow:not([data-done])').forEach(c=>{const A=PIXEL.AURA,f=FAM()[c.dataset.fid],sp=f.sprite,
  g={seed:+c.dataset.seed,pal:c.dataset.pal||undefined,look:c.dataset.look||undefined,fluff:c.dataset.fluff!=null&&c.dataset.fluff!==''?+c.dataset.fluff:undefined},
  v=PIXEL.variant(g.seed,sp,g.pal,g.fluff),sheetSrc=PIXEL.sheet(sp,g);c.dataset.sheet=sheetSrc;
  const im=new Image();im.onload=()=>{const t=document.createElement('canvas');t.width=28;t.height=28;const k=t.getContext('2d');k.imageSmoothingEnabled=false;k.drawImage(im,0,0,48,48,0,0,28,28);
    const tim=new Image();tim.onload=()=>{const au=PIXEL.aura(tim,0,0,+c.dataset.l,v.pal,{sw:28,sh:28,bands:A&&A.strip28[c.dataset.l]}),x=c.getContext('2d');x.imageSmoothingEnabled=false;x.fillStyle='#2A1F45';x.fillRect(0,0,42,38);
      if(au)x.drawImage(au,Math.round((42-au.width)/2),38-au.height);x.drawImage(tim,7,38-28-Math.max(2,Math.round((au?au.width-28:14)/6)));c.dataset.done=1};tim.src=t.toDataURL()};
  im.src=sheetSrc})}
function obSprite(fid,seed,pal,stage,look){const f=FAM()[fid];return window.PIXEL?(PIXEL[f.sprite]||((g,st)=>PIXEL.echo(f.sprite,g,st)))({seed,pal,look:look||(S&&S.origin&&S.origin.animal&&S.origin.family===fid?(FAM().animals[S.origin.animal].look||f.look_default):f.look_default)},stage||1):''}
function titleArt(ret){   // title v1: pixel logo + glow pulse, 3-line tagline (last in gold), moon, hill, Echoes on the hill, tap pill
  const t=U('ui_tagline').replace(/^ECHO:\s*/,''),ss=t.match(/[^.!?]+[.!?]+/g)||[t],last=ss.length>1?ss.pop().trim():'',a=ss.join(' ').trim().split(' '),m=Math.floor(a.length/2),L=[a.slice(0,m).join(' '),a.slice(m).join(' '),last].filter(Boolean);
  const eco=ret&&S&&S.g?`<div class="ttecho" style="left:${(180-76)/2}px">${svg(S.kind,S.g,'neutral')}</div>`:(window.PIXEL?`<div class="ttecho" style="left:22px">${PIXEL.slyte({seed:7},1)}</div><div class="ttecho" style="left:84px">${PIXEL.whimber({seed:4},1)}</div>`:'');
  return `<i class="tthill"></i><i class="ttmoon"></i>${eco}<i class="oblogo-glow"></i><img class="oblogo" src="px/title/logo.png" alt="ECHO"><div class="obtag" aria-label="${t}">${L.map((l,i)=>`<span class="l${i}${i===2?' gold':''}">${l}</span>`).join('')}</div>`}
// H7 title diorama (Pixal title_biomes.json + Cole title_frames.json). Biome bg/fg + f0/f1 alive overlay for the clock's tod,
// tagline ink from the biome, a walker on the ground path and a glider crossing below the tagline. Sprites always face the way
// they move (PIXEL.flipFor: side-on rigs face right, chicken/dove/pigeon/duck face left). Reduced motion / low-fx: no movement.
// Any missing manifest or PNG -> the old hill/moon title stays (fallback).
const TITLE_J={},TITLE_PAL={chicken:'peach-dusk-solid',duck:'sky-teal',gull:'lilac-night'};function titleJ(f){return TITLE_J[f]?Promise.resolve(TITLE_J[f]):fetch('px/title/'+f).then(r=>r.json()).then(j=>TITLE_J[f]=j)}
function titleTod(){const so=solarNow(),p=so&&so.phase;return p==='dawn'?'dawn':p==='dusk'?'dusk':p==='night'?'night':'day'}
function titleDio(){const sc=document.querySelector('.scene.ttl');if(!sc||sc._dio)return;sc._dio=1;
  Promise.all([titleJ('title_biomes.json'),titleJ('title_frames.json')]).then(([B,Fm])=>{if(!sc.isConnected)return;
    const own=titleOwnOn(sc),ord=(B.crossfade&&B.crossfade.order)||['woodland'],d0=Math.floor(Date.now()/864e5);
    // one biome a day (woodland, pasture, cove). PM (Oct 25): a returning player's own Echo stands on dry land, so a biome with no
    // ground path (the cove: its only path is the underwater sand floor) hands over to the next biome in the order.
    let bio=ord[d0%ord.length];if(own){for(let k=0;k<ord.length;k++){const n=ord[(d0+k)%ord.length];if(titleGroundPath(B.biomes[n])){bio=n;break}}}
    const b=B.biomes[bio],v=b&&b.variants&&b.variants[titleTod()];if(!v)return;
    const lay=(cls,u)=>{const e=document.createElement('i');e.className='ttbio '+cls;e.style.backgroundImage=`url(${u})`;return e};
    const bg=lay('bg',v.bg),fr=v.front?lay('front',v.front):null,fg=lay('fg',v.fg),al=lay('alive',v.alive[0]),sp=document.createElement('div');sp.className='ttsprites';
    const im=new Image();im.onload=()=>{if(!sc.isConnected)return;const bgs=sc.querySelectorAll(':scope>.bg'),first=bgs[bgs.length-1]||sc.firstChild;first.after(...[bg,fr,sp,fg,al].filter(Boolean));sc.classList.add('biome');sc.dataset.biome=bio;
      const tag=sc.querySelector('.obtag');if(tag){tag.style.setProperty('--tt-ink',v.tagline_ink);tag.style.setProperty('--tt-shadow',v.tagline_shadow||'transparent')}
      titleRun(sc,sp,al,v,b,Fm,fg,own)};im.src=v.bg}).catch(()=>{})}
// PM (Oct 25, Kai): the returning player's own Echo joins the title cast (new players, no save: wild Echoes only)
function titleOwnOn(sc){return !!(sc&&sc.classList.contains('obreturn')&&S&&S.kind&&S.g&&S.setupDone)}
function titleGroundPath(b){const A=b&&(b.anchors||b);return ((A&&A.ground_paths)||[]).find(g=>(g.kinds||[]).includes('ground'))||null}
// tagline line boxes in art px [l,t,r,b) (fallback when the DOM is not there; titleRun measures the live text)
const TITLE_TAG=[[17,94,163,105],[25,105,152,116],[25,116,154,127]],TITLE_SAFE=2,TITLE_OWN_X=100,TITLE_FLOAT_SINK=3;
// title_frames peek notes: "put the bush/rock layer IN FRONT, top edge ~row 30 of the frame". Face = opaque rows above that edge; a .ttface slice paints them over fg so the peek/walk pose can stay behind the cover while the whole face stays visible.
const TITLE_FACE_ROW=30;
// PM (Oct 25): every title Echo stands, perches or floats ON a surface from Pixal anchors (feet = the strip foot anchor row):
// a ground walker on a ground path, a bird on a sky perch (branch / fence post / rock ledge) or a duck floating on the water
// perch. Nothing glides or hovers in mid-air any more. Pure (no DOM) so tools/test-batch-h-final.js can check every biome and day.
// PM round 2 (Kai): opt.box = opaque bbox per strip file ([l,t,r,b) frame px), opt.keep = tagline boxes. No sprite may cover the
// tagline (a perch whose bird would reach it is skipped: woodland's right_tree_crown, pasture's apple trees, cove's rock_ledge),
// walkers turn round inside the screen (TITLE_SAFE px margin, both facings) instead of walking off the edge, a floating duck sits
// TITLE_FLOAT_SINK px into the water, and opt.own (a returning player's Echo: {box,foot}) stands in front on the ground path.
function titleCast(b,Fm,day,opt){const S2=(Fm&&Fm.strips)||[];if(!b)return [];const A=b.anchors||b,C=A.cast||{},cast=[],nth=(L,k)=>L.length?L[(((day+(k||0))%L.length)+L.length)%L.length]:null;
  opt=opt||{};const BX=opt.box||{},KEEP=opt.keep||TITLE_TAG,M=TITLE_SAFE,bx=st=>BX[st.file]||[0,0,48,48];
  const ink=(st,left,top)=>{const q=bx(st);return [left+Math.min(q[0],48-q[2]),top+q[1],left+Math.max(q[2],48-q[0]),top+q[3]]};   // both facings
  const clear=r=>r[0]>=M&&r[2]<=180-M&&r[1]>=0&&!KEEP.some(k=>r[0]<k[2]&&r[2]>k[0]&&r[1]<k[3]&&r[3]>k[1]);
  const LK=l=>l==='wingsong'?'bird':l,okLook=(l,list)=>!Array.isArray(list)||list.includes(LK(l)),P=A.perches||[];
  const at=(st,xy,sink)=>({left:xy[0]-st.anchor[0],top:xy[1]+(sink||0)-st.anchor[1]});
  const put=(st,kind,xy,extra,sink)=>{const p=at(st,xy,sink);if(!clear(ink(st,p.left,p.top)))return false;
    cast.push(Object.assign({st,kind,surf:xy[1],x:xy[0],y:p.top,left:p.left,dir:xy[0]<90?1:-1,moving:false,sink:sink||0},extra||{}));return true};
  // ground: a walker on the biome ground path (Woodland also seats a second ground Echo on the log / rock)
  const path=(A.ground_paths||[]).find(g=>(g.kinds||[]).includes('ground')),walks=S2.filter(x=>x.anim==='walk'&&x.family!=='whimber'&&x.anchor_kind==='foot'&&okLook(x.look,C.ground)),walk=nth(walks);
  if(path&&walk){const q=bx(walk),lo=Math.min(q[0],48-q[2]),hi=Math.max(q[2],48-q[0]),x0=Math.max(path.x[0],M+24-lo),x1=Math.min(path.x[1],180-M+24-hi);   // place(): left = x-24
    cast.push({st:walk,kind:'ground',surf:path.y,x:x0,y:path.y-walk.anchor[1],dir:1,speed:1,moving:true,x0,x1,path:path.id})}
  const seat=P.find(q=>(q.kinds||[]).includes('ground')&&(q.acts||[]).includes('sit')&&q.kind!=='hay'),sitters=S2.filter(x=>x.anim==='peek'&&x.anchor_kind==='foot'&&okLook(x.look,C.ground)&&(!walk||x.look!==walk.look)),sit=nth(sitters,1);
  if(path&&seat&&sit&&Array.isArray(C.ground))put(sit,'seat',seat.xy,{perch:seat.id});
  // water: a duck floats on the water perch (Cove surface_bob), sitting a little into the water
  const idle=S2.filter(x=>x.anim==='perch_idle'&&x.anchor_kind==='foot'),water=P.find(q=>q.kind==='water'&&(q.kinds||[]).includes('duck')),duck=idle.find(x=>x.look==='duck');
  if(water&&duck)put(duck,'water',water.xy,{perch:water.id},TITLE_FLOAT_SINK);
  // sky: a bird perches on a branch / fence post / rock ledge below the tagline (never hovering, never over the words)
  const bird=nth(idle.filter(x=>x.look!=='duck'&&okLook(x.look,C.sky)),2);
  // opt.seat(st,xy) (titleRun, from the rendered bg+fg art) moves the perch to where the bird feet really rest on bark / fence wood /
  // rock (a fence post 2 px wide -> its top rail) or returns null (no surface there -> no perch); without it the Pixal anchor is used as is
  const onArt=opt.seat||((st,xy)=>xy);
  // ... and never behind the returning player own Echo (its feet would be hidden, so it would seem to sit on the Echo)
  const OB=opt.own&&path?(()=>{const q=opt.own.box||[0,0,48,48],foot=opt.own.foot!=null?opt.own.foot:q[3]-1,l=TITLE_OWN_X-24,t=path.y-foot;return [l+q[0],t+q[1],l+q[2],t+q[3]]})():null;
  if(bird){const sky=P.filter(q=>(q.kinds||[]).includes('sky')).map(q=>({id:q.id,xy:onArt(bird,q.xy)})).filter(q=>{if(!q.xy)return false;const p=at(bird,q.xy),r=ink(bird,p.left,p.top);return clear(r)&&!(OB&&r[0]<OB[2]&&r[2]>OB[0]&&r[1]<OB[3]&&r[3]>OB[1])}),per=nth(sky);if(per)put(bird,'perch',per.xy,{perch:per.id})}
  // a returning player's own Echo: in front, grounded on the ground path (feet = its lowest opaque row)
  if(opt.own&&path){const o=opt.own,q=o.box||[0,0,48,48],foot=o.foot!=null?o.foot:q[3]-1,left=TITLE_OWN_X-24,top=path.y-foot;
    cast.push({own:true,st:{file:'own',anchor:[24,foot]},kind:'own',surf:path.y,x:TITLE_OWN_X,y:top,left,dir:1,moving:false,box:[left+q[0],top+q[1],left+q[2],top+q[3]]})}
  return cast}
// PM round 2b: a perched bird sits ON art. titleFeet: frame-0 foot row Y (lowest opaque row) and the columns whose lowest opaque pixel is in
// the bottom two rows. titleSurf: the variant bg+fg composite; wood(x,y) = Pixal palette slots 10-12 (bark / fence wood / rock).
// titleSeat drops a perch anchor up to TITLE_SEAT_DROP px until >= half the foot columns (>= 2) stand on a top surface (wood right below the
// foot, not wood two rows up), else null.
const TITLE_SEAT_DROP=8;
function titleFeet(url,fw,fh){return new Promise(res=>{const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas');c.width=fw;c.height=fh;const x=c.getContext('2d');x.drawImage(im,0,0);
  const D=x.getImageData(0,0,fw,fh).data,low={};for(let y=0;y<fh;y++)for(let xx=0;xx<fw;xx++)if(D[(y*fw+xx)*4+3]>0)low[xx]=y;
  const Y=Math.max(-1,...Object.values(low));res(Y<0?null:{Y,cols:Object.keys(low).map(Number).filter(c=>low[c]>=Y-1)})}catch(e){res(null)}};im.onerror=()=>res(null);im.src=url})}
function titleSurf(v){const L=u=>new Promise(r=>{const im=new Image();im.onload=()=>r(im);im.onerror=()=>r(null);im.src=u});
  return Promise.all([L(v.bg),v.front?L(v.front):null,v.fg?L(v.fg):null]).then(([a,fr,b])=>{if(!a)return null;try{const c=document.createElement('canvas');c.width=180;c.height=320;const x=c.getContext('2d');x.drawImage(a,0,0);if(fr)x.drawImage(fr,0,0);if(b)x.drawImage(b,0,0);
    const D=x.getImageData(0,0,180,320).data,W=new Set((v.palette||[]).slice(10,13).map(h=>h.toUpperCase()));
    return (px,py)=>{if(px<0||py<0||px>=180||py>=320)return false;const i=(py*180+px)*4;return W.has('#'+[D[i],D[i+1],D[i+2]].map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase())}}catch(e){return null}})}
function titleSeat(wood,feet){return (st,xy)=>{const f=feet[st.file];if(!wood||!f)return null;const left=xy[0]-st.anchor[0];
  for(let d=0;d<=TITLE_SEAT_DROP;d++){const y=xy[1]-st.anchor[1]+f.Y+d,n=f.cols.filter(c=>wood(left+c,y+1)&&!wood(left+c,y-1)).length;if(n>=2&&2*n>=f.cols.length)return [xy[0],xy[1]+d]}
  return null}}
// opaque bbox of frame 0..n-1 (union) of a strip / sheet, [l,t,r,b) in frame px; null if the image cannot be read
function titleBox(url,frames,fw,fh){return new Promise(res=>{const im=new Image();im.onload=()=>{try{const c=document.createElement('canvas'),W=fw*frames;c.width=W;c.height=fh;const x=c.getContext('2d');x.drawImage(im,0,0);
  const D=x.getImageData(0,0,W,fh).data;let U=null;for(let f=0;f<frames;f++)for(let y=0;y<fh;y++)for(let xx=0;xx<fw;xx++){if(D[(y*W+f*fw+xx)*4+3]>0){if(!U)U=[xx,y,xx+1,y+1];else{U[0]=Math.min(U[0],xx);U[1]=Math.min(U[1],y);U[2]=Math.max(U[2],xx+1);U[3]=Math.max(U[3],y+1)}}}
  res(U)}catch(e){res(null)}};im.onerror=()=>res(null);im.src=url})}
// lowest opaque row per frame of a sheet (idle/blink/tail frames differ by 1-2 px). Used to keep the title own Echo's feet on the path.
function titleSheetFeet(url,fw,fh){return new Promise(res=>{const im=new Image();im.onload=()=>{try{const frames=Math.max(1,Math.floor(im.naturalWidth/fw)||1),c=document.createElement('canvas');c.width=frames*fw;c.height=fh;const x=c.getContext('2d');x.drawImage(im,0,0);
  const D=x.getImageData(0,0,c.width,fh).data,feet=[];for(let f=0;f<frames;f++){let Y=-1;for(let y=0;y<fh;y++)for(let xx=0;xx<fw;xx++)if(D[(y*c.width+f*fw+xx)*4+3]>0)Y=y;feet.push(Y)}res(feet)}catch(e){res(null)}};im.onerror=()=>res(null);im.src=url})}
// UI the cast must never cover: the tagline lines (text width x line box) and, on the return title, its name panel
function titleKeep(sc){const t=sc.querySelector('.obtag'),R=sc.getBoundingClientRect(),k=R.width/180;if(!t||!k)return TITLE_TAG;const out=[];
  t.querySelectorAll('span').forEach(s=>{const r=document.createRange();r.selectNodeContents(s);const a=r.getBoundingClientRect(),l=s.getBoundingClientRect();if(!a.width)return;
    out.push([Math.floor((a.left-R.left)/k)-1,Math.floor((l.top-R.top)/k),Math.ceil((a.right-R.left)/k)+1,Math.ceil((l.bottom-R.top)/k)])});
  sc.querySelectorAll(':scope>.obpanel').forEach(p=>{const r=p.getBoundingClientRect();if(r.width)out.push([Math.floor((r.left-R.left)/k),Math.floor((r.top-R.top)/k),Math.ceil((r.right-R.left)/k),Math.ceil((r.bottom-R.top)/k)])});   // the return title's "{name} is playing nearby!"
  return out.length?out:TITLE_TAG}
function titleRun(sc,sp,al,v,b,Fm,fg,own){const low=lowFx(),fps=Fm.fps||12;
  const mk=st=>{const e=document.createElement('i');e.className='ttspr';e.style.backgroundImage=`url(${st.file})`;e.style.backgroundSize=`${st.frames*48}px 48px`;sp.appendChild(e);return e};
  let ownEl=null;if(own){ownEl=document.createElement('div');ownEl.className='ttown';ownEl.innerHTML=svg(S.kind,S.g,'neutral');(fg||sp).after(ownEl)}   // in front of the wild cast and the fg plants
  const strips=(Fm.strips||[]).filter(x=>x.anchor_kind==='foot'&&/^(walk|peek|perch_idle)$/.test(x.anim)),box={},feet={};
  const ownPx=ownEl&&ownEl.querySelector('.px-echo'),ownUrl=ownPx&&(ownPx.style.backgroundImage.match(/url\("?([^")]+)"?\)/)||[])[1];
  let wood=null;
  const fgUrl=fg&&((getComputedStyle(fg).backgroundImage.match(/url\("?([^")]+)"?\)/)||[])[1]);
  let fgMask=null;   // 180x320 fg alpha; the face slice only paints where fg would hide it
  const fgReady=fgUrl?new Promise(res=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=180;c.height=320;const x=c.getContext('2d');x.drawImage(im,0,0);fgMask=x.getImageData(0,0,180,320).data;res()};im.onerror=()=>res();im.src=fgUrl}):Promise.resolve();
  Promise.all([titleSurf(v).then(w=>{wood=w}),...strips.filter(st=>st.anim==='perch_idle').map(st=>titleFeet(st.file,48,48).then(f=>{if(f)feet[st.file]=f})),...strips.map(st=>titleBox(st.file,st.frames,48,48).then(q=>{if(q)box[st.file]=q})),ownUrl?titleSheetFeet(ownUrl,48,48):Promise.resolve(null),fgReady]).then(r=>{if(!sc.isConnected)return;
  const ownFeet=r[r.length-2],ob=ownFeet&&ownFeet[0]>=0?[0,0,48,ownFeet[0]+1]:[0,0,48,48];
  const actors=titleCast(b,Fm,Math.floor(Date.now()/864e5),{box,keep:titleKeep(sc),seat:titleSeat(wood,feet),own:ownEl?{box:ob||[0,0,48,48]}:null}).map(a=>a.own?Object.assign(a,{el:ownEl}):Object.assign(a,{el:mk(a.st),f:0,t:0}));
  if(ownEl&&!actors.some(a=>a.own))ownEl.remove();
  const faceOf=a=>{if(a.own||(a.kind!=='ground'&&a.kind!=='seat'))return null;if(!a.face){a.face=document.createElement('i');a.face.className='ttface';a.face.style.height=TITLE_FACE_ROW+'px';(fg||sp).after(a.face)}return a.face};
  const maskFace=(fe,L,T,flip)=>{
    if(!fgMask){fe.style.webkitMaskImage=fe.style.maskImage='';return}
    const c=document.createElement('canvas');c.width=48;c.height=TITLE_FACE_ROW;const x=c.getContext('2d'),d=x.createImageData(48,TITLE_FACE_ROW);
    // CSS .flip scaleX(-1) is applied after the mask, so a flipped face pre-mirrors the fg window to keep holes in scene space
    for(let y=0;y<TITLE_FACE_ROW;y++)for(let i=0;i<48;i++){const sx=L+(flip?47-i:i),sy=T+y;if(sx<0||sy<0||sx>=180||sy>=320)continue;d.data[(y*48+i)*4+3]=fgMask[(sy*180+sx)*4+3]}
    x.putImageData(d,0,0);const u='url('+c.toDataURL()+')';fe.style.webkitMaskImage=fe.style.maskImage=u;fe.style.webkitMaskSize=fe.style.maskSize='48px '+TITLE_FACE_ROW+'px';fe.style.webkitMaskRepeat=fe.style.maskRepeat='no-repeat';fe.style.webkitMaskPosition=fe.style.maskPosition='0 0'};
  const place=a=>{a.el.style.left=Math.round(a.left!=null&&!a.moving?a.left:a.x-24)+'px';a.el.dataset.surface=a.kind;if(a.own){const px=a.el.querySelector('.px-echo'),col=(px&&typeof px._col==='number')?px._col:0,foot=(ownFeet&&ownFeet[col]>=0)?ownFeet[col]:a.st.anchor[1];a.el.style.top=(a.surf-foot)+'px';a.el.dataset.surf=a.surf;return}a.el.style.top=a.y+'px';
    a.el.style.backgroundPosition=`${-a.f*48}px 0`;a.el.classList.toggle('flip',PIXEL.flipFor(a.st.look,a.dir));a.el.dataset.dir=a.dir;
    const fe=faceOf(a);if(!fe)return;const L=parseFloat(a.el.style.left)||0,T=parseFloat(a.el.style.top)||0;fe.style.left=a.el.style.left;fe.style.top=a.el.style.top;fe.style.backgroundImage=a.el.style.backgroundImage;fe.style.backgroundSize=a.el.style.backgroundSize;fe.style.backgroundPosition=a.el.style.backgroundPosition;fe.classList.toggle('flip',a.el.classList.contains('flip'));maskFace(fe,L,T,fe.classList.contains('flip'))};
  sc.dataset.cast=actors.length;
  if(ownPx)ownPx._pinFeet=()=>actors.forEach(a=>{if(a.own)place(a)});
  if(low){actors.forEach(a=>{if(a.moving)a.x=Math.max(a.x0,Math.min(a.x1,56));place(a)});return}
  let k=0;const T=setInterval(()=>{if(!sc.isConnected)return clearInterval(T);k++;if(k%Math.round(fps/2)===0&&v.alive[1])al.style.backgroundImage=`url(${v.alive[(k/Math.round(fps/2))%2|0]})`;
    actors.forEach(a=>{if(a.own)return;const tk=a.st.ticks||[];if(++a.t>=(tk[a.f]||2)){a.t=0;a.f=(a.f+1)%a.st.frames}if(a.moving){a.x+=a.dir*a.speed;if(a.x>a.x1||a.x<a.x0){a.dir=-a.dir;a.x=Math.max(a.x0,Math.min(a.x1,a.x))}}place(a)})},Math.round(1000/fps));
  actors.forEach(place)})}
function obSceneBg(cls){return cls&&cls.includes('orconvo')?'dusk':cls&&cls.includes('meadow')?'discover':'night'}
// Dec 31 (Daniel: the opening screens should match the rest of the app): the name, family, colour and invite steps stand in real
// pixel scenery (px/scenes, 180x320, drawn 1:1 from the bottom) instead of flat stars / a flat dusk gradient. Before a family is
// picked: the dusk meadow; after: that family's own home scene. sky = the scene's top colour, so tall phones get no seam.
const OB_SCN={slyte:'clearing',whimber:'grove',twitchel:'twitchel_garden',cloverkin:'cloverkin_meadow',tidelings:'tidelings_meadow',glimmerlings:'glimmerlings_meadow'};
const OB_SKY={meadow:'#5E4890',clearing:'#5E4890',grove:'#5E4890',twitchel_garden:'#5E4890',cloverkin_meadow:'#442F58',tidelings_meadow:'#322442',glimmerlings_meadow:'#3A2A50'};
// family picker windows: [x, y] of the 75x50 crop of each family's day scene (a landmark + the ground the Echo stands on)
const OB_WIN={slyte:[105,185],whimber:[0,200],twitchel:[52,185],cloverkin:[105,185],tidelings:[0,185],glimmerlings:[0,170]};
const OB_PAL={slyte:'ember-russet',whimber:'sky-teal',twitchel:'moon-lilac',cloverkin:'buttercup',tidelings:'driftwood',glimmerlings:'rose-quartz'};
function obScn(fid,t){const k=(fid&&OB_SCN[fid])||'meadow';return {url:`px/scenes/${k}_${t||'dusk'}.png`,sky:OB_SKY[k]||'#5E4890'}}
function obScene(cls,inner,scn){const bg=scn?`<div class="bg pxbg pxbg-scn" style="background-color:${scn.sky};background-image:url(${scn.url})"></div>`:`<div class="bg pxbg pxbg-${obSceneBg(cls)}"></div>`;
  h(`<div class="scene ob ${cls||''}${lowFx()?' calm':''}${scn?' obscn':''}">${bg}${inner}</div>`)}
function obLock(pos){return `<button class="oblock ${pos||'br'}" id="oblock" aria-label="Grown-ups corner: press and hold"><i style="background-image:url(px/origin/lock.png)"></i><svg class="ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"/></svg></button>`}
function obWireLock(back){const b=document.getElementById('oblock');if(!b)return;let t=null,t0=0;
  const down=e=>{e.preventDefault();e.stopPropagation();t0=Date.now();b.classList.add('hold');t=setTimeout(()=>{b.classList.remove('hold');pcGate(back)},OBC.gate.holdMs)};
  const up=e=>{e&&e.stopPropagation();clearTimeout(t);b.classList.remove('hold')};
  b.addEventListener('pointerdown',down);b.addEventListener('pointerup',up);b.addEventListener('pointerleave',up);b.addEventListener('pointercancel',up);b.onclick=e=>e.stopPropagation()}
// P1 first-run title
async function setup(){
  if(localStorage.getItem('echo-nosetup'))return legacySetup();
  await obLib();
  if(S&&S.setupDone===0&&S.child!==undefined)return orSeen();   // closed mid-origin: restart at P1 (a decline already saved stays saved)
  const tg=U('ui_tagline').replace(/^ECHO:\s*/,'');
  obScene('obtitle ttl',`${titleArt()}<button class="obtap" id="obgo">${U('ui_ob_tap_start')}</button>${obLock('tr')}`);titleDio();
  obWireLock(setup);
  $('#obgo').onclick=()=>{SFX('ui_tap');if(window.Music)Music.title();obWelcome()};
}
// Cohesion P3: the first Echo opens with a 3-beat illustrated pixel cutscene (Echo #1 only: obWelcome is only reached from the first-run title).
// Beat 1 wild creatures sing, beat 2 their notes gather into an Echo, beat 3 the Echo arrives paws-up. Tap to go on, Skip jumps to the name.
const CUT_BEATS=['Every creature has a little song.','When a song wants a friend, it gathers into an Echo.','Play and sing together to help its song grow.'];
const CUT_NOTES=[[0,2,4],[4,5,7],[0,4,7,12]];
function obWelcome(){
  const spr=(sp,g)=>window.PIXEL?PIXEL.echo(sp,g,2):'';
  const wild=[['slyte',{seed:3,look:'fox'},'a'],['whimber',{seed:4,look:'owl'},'b'],['cloverkin',{seed:5,look:'bunny'},'c']];
  obScene('obwelcome obcut',`<div class="bg cutbg"></div><button type="button" class="btn small cutskip" id="cutskip">Skip</button>
   <div class="cutstage" id="cutstage" data-beat="1">
     <div class="cutwild">${wild.map(([sp,g,k])=>`<div class="cutcr cut${k}">${spr(sp,g)}<span class="cutnotes" aria-hidden="true"><i>&#9834;</i><i>&#9835;</i><i>&#9834;</i></span></div>`).join('')}</div>
     <div class="cutgather" aria-hidden="true">${[0,1,2,3,4,5,6,7,8].map(i=>`<i style="--a:${i*40}deg;--d:${i*70}ms">${i%2?'&#9835;':'&#9834;'}</i>`).join('')}<b class="cutaura"></b></div>
     <div class="cutecho" id="cutecho">${spr('slyte',{seed:7,look:'fox'})}</div>
   </div>
   <div class="obpanel big cutcap" id="obw" aria-live="polite"></div><div class="obhint">Tap to go on</div>`);
  const sc=$('.scene.ob'),stage=$('#cutstage'),cap=$('#obw');let beat=0,tm=null,gone=false;
  const low=lowFx();if(low)sc.classList.add('cutlow');
  const sound=n=>{if(!window.EchoBack||(S&&S.music===false))return;CUT_NOTES[n].forEach((s,i)=>setTimeout(()=>{if(!gone)try{EchoBack.playNote('slyte',s,{vol:n===1?.55:.7})}catch(e){}},i*(low?120:230)))};
  const show=n=>{beat=n;stage.dataset.beat=String(n+1);cap.textContent=CUT_BEATS[n];sound(n);
    if(n===2){const el=$('#cutecho .px-echo'),grow=()=>{const c=$('#cutecho');if(c)c.classList.add('grown')};   // Dec 31: then it grows to a 2x hero
      if(el&&window.NoteFX&&NoteFX.arrive&&!low){try{NoteFX.arrive({el,fam:'slyte',pal:el.dataset.pal,seed:22,onDone:()=>{grow();try{window.PIXEL&&PIXEL.react&&PIXEL.react(el,'happy')}catch(e){}}})}catch(e){grow()}}else grow()}
    clearTimeout(tm);if(n<2)tm=setTimeout(()=>{if(!gone&&beat===n)next()},3400)};   // ~10 s across the 3 beats; the last beat waits for a tap
  const leave=()=>{gone=true;clearTimeout(tm);obName()};
  const next=()=>{if(beat<2)show(beat+1);else leave()};
  $('#cutskip').onclick=e=>{e.stopPropagation();SFX('ui_tap');leave()};
  sc.onclick=()=>{if(gone)return;clearTimeout(tm);next()};
  show(0)}
function obName(val){
  obScene('obname',`<div class="obsheet"><div class="obpanel"><b>${U('ui_ob_name_ask')}</b><small id="obnh" hidden></small></div>
   <div class="obfield"><input id="obnm" maxlength="10" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" inputmode="text" enterkeyhint="next" aria-label="Name or nickname" value="${(val||'').replace(/"/g,'')}"><span id="obct">0/10</span></div>
   <div class="obsmall">${U('ui_ob_name_presets')}</div><div class="obchips">${UA('ui_ob_presets').map(p=>`<button class="btn small obchip" data-n="${p}">${p}</button>`).join('')}</div>
   <div class="row obrow"><button class="btn" id="obskip">${U('ui_ob_skip')}</button><button class="btn" id="obnext">Next &gt;</button></div></div>`,obScn());
  const inp=$('#obnm'),hint=m=>{const el=$('#obnh');el.textContent=m||'';el.hidden=!m};
  const ct=()=>{$('#obct').textContent=inp.value.length+'/10';hint(/\s/.test(inp.value.trim())?U('ui_ob_name_short'):'')};inp.oninput=ct;ct();
  app.querySelectorAll('.obchip').forEach(b=>b.onclick=()=>{SFX('ui_tap');inp.value=b.dataset.n;ct()});
  $('#obskip').onclick=()=>{SFX('ui_tap');obSetChild(null);orSeen()};
  $('#obnext').onclick=()=>{const r=obNameCheck(inp.value);if(!inp.value.trim())return obSetChild(null),orSeen();
    if(!r.ok){SFX('ui_back');inp.value='';ct();hint(U('ui_ob_name_again'));return}obConfirm(r.name)}}
function obConfirm(n){
  obScene('obconfirm',`<div class="obsheet"><div class="obpanel big">${((OBL.ui_ob_name_confirm||[])[0]||{text:'{child}?'}).text.replace('{child}',n)}</div><div class="row obrow"><button class="btn" id="obyes">${U('ui_ob_yes_change',0)}</button><button class="btn" id="obch">${U('ui_ob_yes_change',1)}</button></div></div>`,obScn());
  $('#obyes').onclick=()=>{SFX('bond_meter_tick');obSetChild(n);orSeen()};$('#obch').onclick=()=>{SFX('ui_back');obName(n)}}
function obSetChild(n){S=S&&S.setupDone===0?S:{voice:true,music:true,vars:{},setupDone:0,oseed:Math.floor(Math.random()*2e9)+1,originIdx:0,songs:[]};
  // Nov 1: no age step. A new child starts on the simplest reading band (5-6); the warm-up nudges it, play grows it (bandAuto).
  // The music level starts from the neutral ML2 prior in the per-child store; nothing here is age-based.
  if(!S.ageBand){S.ageBand='5-6';S.bandAuto=1}S.mlSeeded=1;
  if(n){S.child=n;S.vars.child_named=1}else{S.child='friend';delete S.vars.child_named}save()}
// (Nov 1) the age step (obAge) is gone: the hatching-song warm-up after naming places the child.
const BAND_LV=['pairsLevel','digLevel','runLevel','catchLevel','stackLevel'];
// Batch G: 5-6 puts the games that are on auto on Easy and remembers which (S.bandEasy); leaving 5-6 puts exactly those back on auto.
// The band is also kept in the per-child store and sets Echo It Back to that band's starting length (up or down).
function obSetBand(b){const was=S.ageBand;S.ageBand=b;delete S.bandAuto;   // a grown-up's pick stops the automatic reading-band growth
 
  if(OBC.bands[b].level==='easy'){S.bandEasy=S.bandEasy||[];BAND_LV.forEach(k=>{if(S[k]==null||S[k]==='auto'){S[k]='easy';if(!S.bandEasy.includes(k))S.bandEasy.push(k)}})}
  else{(S.bandEasy||[]).forEach(k=>{if(S[k]==='easy')S[k]='auto'});delete S.bandEasy}
  if(window.EchoBack&&was!==b)EchoBack.setBand(kidId(),b)}
function kidId(){if(!S.kidId)S.kidId='k'+Math.floor(Math.random()*2e9).toString(36);return S.kidId}   // per-child store key (kept across a new Echo)
// ---- Origin v2. P1 pick your Echo (batch A1)
function orStart(src){const o=S.origin;S.origin={idx:S.originIdx||0,attempt:o&&o.idx===(S.originIdx||0)?(o.attempt||0):0,declined:!!(o&&o.idx===(S.originIdx||0)&&o.declined),src:null,animal:null,family:null,ramp:null,accent:null};save()}
// H2: camera-only Origin on the phone. The Magic Window (camera_match.js) is the normal path. The manual picker shows only when
// the camera cannot match (retry + "Pick an Echo"), or there is no camera / access was declined. S.camOrigin===false (Grown-Ups/dev)
// or no CamMatch -> picker. H3: the picker is two steps, family first, then the Echo within that family (+ Back), then colours.
function orSeen(){if(!S.origin||S.origin.idx!==(S.originIdx||0))orStart();
  if(window.CamMatch&&CamMatch.supported()&&S.camOrigin!==false&&!orSeen.pick&&orCamDev!==false)return orSeenChoice();orSeen.pick=0;return orSeenFamily()}
// Jan 1: a browser can have the camera API but no camera (desktop without a webcam). Then there is nothing to find in the wild, so skip the
// choice and go straight to the family picker, as before. orCamDev: null = not known yet (treated as "maybe"), false = no video input.
let orCamDev=null;
function orCamProbe(){try{const md=navigator.mediaDevices;if(!md||!md.enumerateDevices)return;md.enumerateDevices().then(ds=>{orCamDev=ds.some(d=>d.kind==='videoinput')}).catch(()=>{})}catch(e){}}
orCamProbe();try{navigator.mediaDevices&&navigator.mediaDevices.addEventListener&&navigator.mediaDevices.addEventListener('devicechange',orCamProbe)}catch(e){}
// Jan 1 (Daniel: "provide an option to find an Echo in the wild or pick from the list of Echos. Not just hop to the camera directly."):
// when the camera can be used, a two-choice step comes first. No camera / Grown-Ups camera off / nocam -> straight to the family picker, as before.
function orSeenChoice(){const win=fid=>`<span class="orchoiceart" style="background-image:url(${obScn(fid,'day').url})"><span class="orchoicespr">${obEcho(fid)}</span></span>`;
  obScene('orseen orway',`<div class="obsheet orchoices"><div class="obpanel"><b>${U('ui_or_way_ask')}</b></div>
   <button class="orchoice" id="orwild" type="button">${win('slyte')}<span class="orchoicetxt"><b>${U('ui_or_way_wild')}</b><small>${U('ui_or_way_wild_sub')}</small></span></button>
   <button class="orchoice" id="orlist" type="button"><span class="orchoiceart orchoicelist" style="background-image:url(${obScn('whimber','day').url})"><span class="orchoicespr">${obEcho('whimber')}</span></span><span class="orchoicetxt"><b>${U('ui_or_way_list')}</b><small>${U('ui_or_way_list_sub')}</small></span></button></div>`,obScn());
  $('#orwild').onclick=()=>{SFX('ui_tap');orCamera()};
  $('#orlist').onclick=()=>{SFX('ui_tap');orSeenFamily()}}
function orSeenPicker(){orCamStop();orSeen.pick=1;orSeenFamily()}
function orCamStop(){if(orCamera.sess){try{orCamera.sess.stop()}catch(e){}orCamera.sess=null}}
// H1 camera copy (Cole, dialogue/shared.json ui_or_cam_*): one variant per age band ([0]=5-6, [1]=7-8, [2]=9-10, or band:"all")
const OR_BANDS=['5-6','7-8','9-10'];
const OR_ALIAS={ui_or_cam_pick:'ui_or_seen_ask'};   // Cole's 'Pick your Echo' is already ui_or_seen_ask (the lint bans duplicate text)
const bandOf=v=>v.band||(v.context&&v.context.age_band);
// Phase B (Nov 3): ALL dialogue is one 7-8 band, no band switching. Every dialogue pick (camera copy, origin lines, warm-up, bye, Ancient
// Echo / mission / music lines via var eib_band) uses DLG_BAND; 5-6 shorts are not swapped in. S.ageBand (grown-up pick + reading growth) still
// sets only game things: difficulty / Easy levels, Echo It Back length, typing speed, conversations per session, ambient gap, read pace.
const DLG_BAND='7-8';
function UB(k,x){const B=(OBL&&OBL[k])||(window.Dialogue&&Dialogue.lib&&Dialogue.lib.barks[k]),L=(B&&B.length?B:(OR_ALIAS[k]&&((OBL&&OBL[OR_ALIAS[k]])||(window.Dialogue&&Dialogue.lib&&Dialogue.lib.barks[OR_ALIAS[k]]))))||[];if(!L.length)return '';const b=DLG_BAND;
  const l=L.find(v=>bandOf(v)===b)||L.find(v=>bandOf(v)==='all')||L[OR_BANDS.indexOf(b)]||L[1]||L[0];return l?obFill(l.text,x):''}
function orCamera(){const F=FAM();orCamStop();
  obScene('orcam',`<div class="obpanel small"><b id="orcamask">${UB('ui_or_cam_ask')}</b></div>
   <div class="orwin" id="orwin"><video id="orvid" playsinline muted autoplay aria-label="Magic Window"></video><div class="orscan"></div><div class="orbadge" id="orbadge" hidden aria-hidden="true">🐾 + 🧸</div><div class="ornotes" id="ornotes"></div></div>
   <p class="orcamhint" id="orcamhint">${UB('ui_or_cam_hint')}</p>
   <div class="orcamctl" id="orcamctl"><p class="orcammiss" id="orcammiss" hidden>${UB('ui_or_cam_miss')}</p><button class="btn" id="orretry" hidden>${PI('✨')}<span>${UB('ui_or_cam_retry')}</span></button><button class="btn" id="orpick">${PI('🐾')}<span>${UB('ui_or_cam_pick')}</span></button></div>`);
  const vid=$('#orvid'),badge=$('#orbadge');
  const armPick=()=>{const p=$('#orpick');if(p)p.onclick=()=>{SFX('ui_tap');orSeenPicker()}};armPick();
  const unmatched=why=>{orCamera.sess=null;orCamera.misses=(orCamera.misses||0)+1;if(why==='denied'||why==='no_camera')return orSeenPicker();   // no camera / declined -> straight to the picker
    const h=$('#orcamhint');if(h)h.hidden=true;const miss=$('#orcammiss'),retry=$('#orretry');if(miss)miss.hidden=false;if(retry){retry.hidden=false;retry.onclick=()=>{SFX('ui_tap');orCamera()}}armPick()};
  orCamera.sess=CamMatch.start(vid,F,{onState:st=>{const h=$('#orcamhint');if(!h||h.classList.contains('found'))return;h.textContent=st==='loading'?'✨ Waking up the Magic Window...':UB('ui_or_cam_hint')},onPerson:on=>{if(badge)badge.hidden=!on},onUnmatched:unmatched,
    onMatch:m=>orCamMatched(m,vid)})}
// Stage 3: freeze 120 ms -> 24 glowing notes within 450 ms -> home sound + family motif -> orInvite() with family, animal, ramp
function orCamMatched(m,vid){const F=FAM(),A=F.animals[m.animal],f=F[m.family];if(!A||!f)return orSeenPicker();
  try{if(vid)vid.pause()}catch(e){}const ctl=$('#orcamctl');if(ctl)ctl.hidden=true;const win=$('#orwin');if(win)win.classList.add('frozen');
  S.origin.animal=m.animal;S.vars.origin_animal=A.word;S.origin.family=m.family;S.vars.family=f.label;S.vars.family_plural=f.plural;
  const c=m.chip||f.chips.find(x=>x.real);Object.assign(S.origin,{ramp:c.ramp,accent:null,chip:c.id,src:'camera'});save();
  setTimeout(()=>{if(win)win.classList.add('dissolve');const box=$('#ornotes');{const h=$('#orcamhint'),q=$('#orcamask'),t=UB('ui_or_cam_found');if(h){h.hidden=false;h.textContent=t;h.classList.add('found')}if(q)q.textContent=t}   // H1: 'found' at the shimmer
    if(box&&!lowFx())for(let i=0;i<24;i++){const n=document.createElement('i');n.className='orcamnote';n.textContent=i%2?'♫':'♪';n.style.left=(8+(i*37)%84)+'%';n.style.top=(10+(i*53)%80)+'%';n.style.animationDelay=Math.round(i*450/24)+'ms';box.appendChild(n)}
    if(window.MusicFX){try{MusicFX.homeSound(m.animal)}catch(e){}}
    setTimeout(()=>{orCamera.sess=null;orInvite()},lowFx()?300:900)},120)}
// a real full-body family Echo for the pickers: a fixed, existing sheet (the look + OB_PAL colour, fluff 0), so no missing variant is probed
function obEcho(fid,look){const f=FAM()[fid],g={seed:11,pal:OB_PAL[fid],fluff:0,look:look||f.look_default};return window.PIXEL?(PIXEL[f.sprite]?PIXEL[f.sprite](g,2):PIXEL.echo(f.sprite,g,2)):''}
function orSeenFamily(){const F=FAM(),order=(F.order||['slyte','whimber','twitchel','cloverkin','tidelings','glimmerlings']).filter(k=>F[k]);let sel=null;
  // Dec 31: 2x3 cards, each a little window onto the family's home scene with a real family Echo standing in it (was a head icon row)
  // a fixed, existing sheet per family (look_default + OB_PAL colour, fluff 0), so the picker never probes a missing variant
  const win=fid=>{const w=OB_WIN[fid]||[0,185],spr=obEcho(fid);
    return `<span class="orfamwin" style="background-image:url(${obScn(fid,'day').url});background-position:${-w[0]}px ${-w[1]}px"><span class="orfamspr">${spr}</span></span>`};
  obScene('orseen orfamstep',`<div class="obpanel"><b>${U('ui_or_seen_ask')}</b></div>
   <div class="orgrid orfamgrid">${order.map(fid=>`<button class="orcard orfamcard" data-f="${fid}" aria-label="${F[fid].plural||F[fid].label}">${win(fid)}<span class="orfamlbl">${F[fid].plural||F[fid].label}</span></button>`).join('')}</div>
   <button class="btn obnextbtn" id="ornext" disabled>&gt; Next</button>`,obScn());
  app.querySelectorAll('.orfamcard').forEach(b=>b.onclick=()=>{SFX('ui_tap');sel=b.dataset.f;app.querySelectorAll('.orfamcard').forEach(x=>x.classList.toggle('sel',x===b));$('#ornext').disabled=false;say(F[sel].plural||F[sel].label)});
  $('#ornext').onclick=()=>{if(sel)orSeenAnimal(sel)}}
function orSeenAnimal(fid){const F=FAM();let sel=null;const list=(F.animalOrder||[]).filter(a=>F.animals[a]&&F.animals[a].family===fid);
  obScene('orseen oranimalstep',`<div class="obpanel"><b>${U('ui_or_seen_ask')}</b></div>
   <div class="orgrid oranigrid n${list.length}">${list.map(a=>`<button class="orcard oranicard${F.animals[a].label.length>6?' long':''}" data-a="${a}" aria-label="${F.animals[a].label}"><span class="oranispr">${obEcho(fid,F.animals[a].look)}</span><span class="oranilbl">${F.animals[a].label}</span></button>`).join('')}</div>
   <div class="orsteps"><button class="btn" id="orback" aria-label="Back">&lt; Back</button><button class="btn obnextbtn" id="ornext" disabled>&gt; Next</button></div>`,obScn(fid));
  app.querySelectorAll('.orcard').forEach(b=>b.onclick=()=>{SFX('ui_tap');sel=b.dataset.a;app.querySelectorAll('.orcard').forEach(x=>x.classList.toggle('sel',x===b));$('#ornext').disabled=false;say(F.animals[sel].label)});
  $('#orback').onclick=()=>{SFX('ui_tap');orSeenFamily()};
  $('#ornext').onclick=()=>{if(!sel)return;if(!S.origin||S.origin.idx!==(S.originIdx||0))orStart();const A=F.animals[sel];S.origin.animal=sel;S.vars.origin_animal=A.word;save();
    if(!A||!A.family)return orSeenFamily();orColours(A.family)}}
function obSong(){const a=S.origin.animal;S.songs=S.songs||[];if(!S.songs.includes(a))S.songs.push(a);save()}   // song stamps: kind words only, no counts shown
// P2 colours: one chip in v1 (decision 6). "I'm not sure" = seeded pick.
function orColours(fid){const F=FAM(),f=F[fid];S.origin.family=fid;S.vars.family=f.label;S.vars.family_plural=f.plural;
  const chipB=c=>`<button class="orchip" data-c="${c.id}" aria-label="${c.label}"><i style="background:${c.hex}"></i><span>${c.label}</span></button>`;
  obScene('orcolours',`<div class="obpanel"><b>${U('ui_or_colours_ask')}</b></div>
   <div class="orchips">${f.chips.filter(c=>c.real).map(chipB).join('')}</div><div class="obsmall ortoy">${U('ui_or_colours_toy')}</div><div class="orchips">${f.chips.filter(c=>!c.real).map(chipB).join('')}</div>
   <button class="btn" id="orunsure">${U('ui_or_not_sure')}</button>`,obScn(fid));
  app.querySelectorAll('.orchip').forEach(b=>b.onclick=()=>{SFX('ui_tap');const c=f.chips.find(x=>x.id===b.dataset.c);Object.assign(S.origin,{ramp:c.ramp,accent:null,chip:c.id,src:'chips'});save();orInvite()});
  $('#orunsure').onclick=()=>{SFX('ui_tap');const real=f.chips.filter(c=>c.real).slice(0,6),c=real[Math.floor(rnd((S.oseed+S.origin.idx*31)>>>0||1)()*real.length)];Object.assign(S.origin,{ramp:c.ramp,accent:null,chip:c.id,src:'unsure'});save();orInvite()}}   // seeded from the 6 real colours
// playtest: origin copy is data-driven from FAMILIES ("I'm a Howling! The Echo of a dog, fox or wolf!")
const artA=w=>(/^[aeiou]/i.test(w)?'an ':'a ')+w;
function orFamVars(fid){const F=FAM(),f=F[fid],A=F.animals||{},ws=(F.animalOrder||Object.keys(A)).filter(k=>A[k]&&A[k].family===fid).map(k=>A[k].word);
  const list=ws.length>1?ws.slice(0,-1).join(', ')+' or '+ws[ws.length-1]:(ws[0]||'');return {family:f.label,family_plural:f.plural,family_a:artA(f.label),family_animals:list?artA(list):'',family_echo:(f.ui&&f.ui.echoOf)||''}}
// P3 invite conversation: five one-tap beats on one dusk layout (Echo mounted once at 96px)
function orWing(f,fid){return (f&&f.profile&&f.profile.locomotion==='flyer')||fid==='whimber'}
function orSetBeat(b){const sc=$('.scene.ob');if(sc)sc.dataset.beat=b}
function orSetPanel(html){const p=$('#orpanel');if(!p)return;if(!html){p.hidden=true;p.innerHTML='';p.classList.remove('orkeep');return}p.hidden=false;p.innerHTML=html}
function orSetBr(html){const b=$('#orbr');if(b)b.innerHTML=html}
function orGoOn(next){orSetBr(`<button class="obhint" id="orgo" type="button">Tap to go on</button>`);pickTap($('#orgo'),null,next)}
function orBubShow(on){const b=$('#obb'),w=$('#obbwrap');if(b)b.style.display=on?'':'none';if(w)w.style.display=on?'':'none'}
function orMount(){const F=FAM(),o=S.origin,fid=o.family,f=F[fid],wing=orWing(f,fid);
  obScene(`orconvo orinvite${wing?' orwing':''}`,`<div class="ortop"><div class="obpanel small" id="orpanel" hidden></div></div>
     <div class="obbubwrap" id="obbwrap" style="display:none"><div class="obbub" id="obb"></div></div>
     <div class="orlightform" id="orlf">${wing?'<i class="orperch" aria-hidden="true"></i>':''}<i class="orshadow" aria-hidden="true"></i><div class="orsprite">${obSprite(fid,o.seed,o.ramp,1)}</div><i class="ornote a">♪</i><i class="ornote b">♫</i></div>
     <div class="orbr" id="orbr"></div>`,obScn(fid))}
async function orInvite(){const F=FAM(),o=S.origin,fid=o.family,f=F[fid];await Dialogue.load(f.dialogue);if(window.MusicFX)setTimeout(()=>MusicFX.homeSound(o.animal),500);
  const seed=(S.oseed+o.idx*7919+o.attempt*104729)>>>0||1;o.seed=seed;
  orMount();orBeatHello()}
function orBeatHello(){orSetBeat('hello');orSetPanel(U('ui_or_invite_hello'));const l=orLine('invite_hum');if(l)obTalk(l);orGoOn(orBeatAsk)}
function orBeatAsk(){orSetBeat('ask');orSetPanel(U('ui_or_invite_ask'));orBubShow(0);
  orSetBr(`<button class="btn orinv" id="orinv">${U('ui_or_invite_btn')}</button>`);
  pickTap($('#orinv'),()=>say(U('ui_or_invite_btn')),()=>{if(orDeclines())orNotToday();else orBeatYes()})}
function orBeatYes(){orSetBeat('yes');orSetPanel('');orSetBr('');const F=FAM(),o=S.origin,f=F[o.family],el=document.querySelector('#orlf .px-echo');
  SFX(f.music.arrival);if(el&&window.PIXEL){el.dataset.stage=1;obArrive(el,f.kind)}
  const show=()=>{const l=orLine('invite_yes');if(l)obTalk(l);orGoOn(orBeatWho)};if(lowFx())show();else setTimeout(show,900)}
function orBeatWho(){orSetBeat('who');orSetPanel('');const fid=S.origin.family,b=$('#obb');
  if(b){orBubShow(1);b.classList.add('orfamline');b.textContent=U('ui_or_family',0,orFamVars(fid));say(b.textContent)}orGoOn(returningChild()?orName:orBeatGlow)}   // Cohesion P3: Echo #2+ skips the glow-colour strip
function orBeatGlow(){orSetBeat('glow');const F=FAM(),o=S.origin,fid=o.family,f=F[fid],b=$('#obb');if(b){orBubShow(0);b.classList.remove('orfamline')}
  const lk=(o.animal&&F.animals[o.animal]&&F.animals[o.animal].look)||f.look_default,fl=window.PIXEL?PIXEL.variant(o.seed,f.sprite,o.ramp,o.fluff).fluff:0;
  orSetPanel(`${U('ui_or_keep_colours')}<div class="orstrip">${[1,2,3,5].map(l=>`<span>${obGlow(fid,o.seed,o.ramp,l,lk,fl)}</span>`).join('')}</div>`);
  const p=$('#orpanel');if(p)p.classList.add('orkeep');orSetBr(`<button class="btn obnextbtn" id="ornm">&gt; Next</button>`);
  obGlowPaint();if(!PIXEL.AURA)setTimeout(obGlowPaint,600);$('#ornm').onclick=()=>{SFX('ui_tap');orName()}}
function orFill(t,x){x=x||{};const v=Object.assign({},(S&&S.vars)||{},x);
  if(window.Dialogue&&Dialogue.subst)return Dialogue.subst(String(t),(m,k,a)=>{if(k==='var')return v[a]!=null?String(v[a]):'';if(k==='child')return S&&S.vars&&('child_named' in S.vars)?S.child:'friend';if(k==='name')return (S&&S.g&&S.g.name)||(x.name||'');return v[k]!=null?String(v[k]):null});
  return obFill(t,x)}
function orLine(k){const L=(Dialogue.lib&&Dialogue.lib.barks[k])||[];const ok=L.filter(l=>Dialogue.check(l.cond,{vars:S.vars}));const l=ok[Math.floor(Math.random()*ok.length)];
  if(!l)return null;return {text:orFill(l.text),expr:l.expr||'happy',react:l.react}}
function obTalk(l,ms){const b=$('#obb');if(!b)return;b.textContent=l.text;orBubShow(1);say(l.text,l.expr);clearTimeout(obTalk.t);if(ms)obTalk.t=setTimeout(()=>orBubShow(0),ms)}
// C2: the Echo arrives as notes that converge and resolve it paws-up (NoteFX.arrive); without NoteFX it just appears
function obArrive(el,kind){window.__arrive=0;const go=()=>{window.__arrive=1;if(window.NoteFX&&NoteFX.arrive)NoteFX.arrive({el,fam:FID(kind),pal:el.dataset.pal,seed:(S.g&&S.g.seed||1)*3+1,lowfx:lowFx(),onDone:()=>{window.__arrive=2}});else window.__arrive=2};requestAnimationFrame(go)}
function orYes(){orBeatYes()}
// P4b not today: shy/happy bow, light drifts up as sparkles, ONE bubble, a song stamp, ONE button -> P1 at once
function orNotToday(){const o=S.origin;o.declined=true;o.attempt=(o.attempt||0)+1;obSong();save();   // saved the moment it shows
  orSetBeat('decline');orSetPanel('');
  const el=document.querySelector('#orlf .px-echo');if(el&&window.PIXEL){try{PIXEL.react(el,'happy')}catch(e){}}
  const light=$('#orlf');light.classList.add('bow');
  // The child can choose another friend before this animation finishes.
  setTimeout(()=>{if(light.isConnected)light.classList.add('drift')},1400);
  const l=orLine('invite_not_today');if(l)obTalk(l);
  const A=FAM().animals[o.animal];
  orSetBr(`<div class="orstamp">${PIXEL.icon('sparkle')}<span>${U('ui_or_song_heard')} ${/^[aeiou]/i.test(A.word)?'an':'a'} ${A.word}</span></div><button class="btn obnextbtn" id="orff">${U('ui_or_find_friend')}</button>`);
  $('#orff').onclick=()=>{SFX('ui_tap');orSeen()}}
// P5 naming: 6 names (seeded order), More, Type it (onboarding filter), Just "{family}"
function orName(page){const F=FAM(),o=S.origin,f=F[o.family];page=page||0;const dn=F.animals[o.animal].default_name||f.default_name;S.vars.default_name=dn;const r=rnd(o.seed||1),L=f.names.slice();for(let i=L.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[L[i],L[j]]=[L[j],L[i]]}
  const six=L.slice((page*6)%L.length,(page*6)%L.length+6),wing=orWing(f,o.family);
  obScene(`orconvo orname${wing?' orwing':''}`,`<div class="ortop"><div class="obpanel" id="orpanel"><b>${U('ui_or_name_ask')}</b></div></div>
    <div class="orlightform" id="orlf">${wing?'<i class="orperch" aria-hidden="true"></i>':''}<i class="orshadow" aria-hidden="true"></i><div class="orsprite">${obSprite(o.family,o.seed,o.ramp,1)}</div></div>
    <div class="orsheet"><div class="ornames">${six.map(n=>`<button class="btn small ornm" data-n="${n}">${n}</button>`).join('')}</div>
    <div class="row obrow"><button class="btn small" id="ormore">${U('ui_or_name_more')}</button><button class="btn small" id="ortype">${U('ui_or_name_type')}</button></div></div>
    <div class="orbr"><button class="btn" id="orkeep">${U('ui_or_name_keep',0,{default_name:dn})}</button><div class="hint">${U('ui_pick_hint')||'Tap to choose'}</div></div>`,obScn(o.family));
  orSetBeat('name');
  app.querySelectorAll('.ornm').forEach(b=>pickTap(b,()=>say(b.dataset.n),()=>orFinish(b.dataset.n,false)));
  $('#ormore').onclick=()=>{SFX('ui_tap');orName(page+1)};
  pickTap($('#orkeep'),()=>say(dn),()=>orFinish(dn,true));
  $('#ortype').onclick=()=>{SFX('ui_tap');const d=full(`<div class="obpanel"><b>${U('ui_or_name_ask')}</b></div><div class="obfield"><input id="ortn" maxlength="10" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" aria-label="Echo's name"></div><p class="obsmall" id="orth"></p><div class="row"><button class="btn" id="ortok">Next &gt;</button><button class="btn" id="ortx">${U('ui_ob_yes_change',1)}</button></div>`);
    d.querySelector('#ortx').onclick=()=>d.remove();d.querySelector('#ortok').onclick=()=>{const c=obNameCheck(d.querySelector('#ortn').value);if(!c.ok){SFX('ui_back');d.querySelector('#ortn').value='';d.querySelector('#orth').textContent=U('ui_ob_name_again');return}d.remove();orFinish(c.name,false)}}}
// ---------- Wave 4.1 (Dec 21, Daniel): cross-Echo carry-over. "Pretty much everything except your bond with the Echo. No progress disappears." ----------
// Every completed Echo is archived in S.echoHistory (durable, kept across new Echoes) and counted once in S.pastEchoesCount,
// so later milestone rewards (e.g. an Echo reunion choir) have clean data. Only the Echo's own friendship and per-Echo state reset.
const cloneJ=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
function echoKey(name,at){return String(name||'')+'@'+String(at||0)}
function histSync(){if(!S)return;S.echoHistory=Array.isArray(S.echoHistory)?S.echoHistory:[];
  // older saves: kind-leave friends already listed in S.wild join the history (never counted twice)
  for(const w of S.wild||[]){if(!w)continue;const k=echoKey(w.name,w.left||w.farewellAt);if(!S.echoHistory.some(e=>e.key===k))S.echoHistory.push({key:k,name:w.name,kind:w.kind,family:w.family,animal:null,chip:null,farewellAt:w.left||null,how:'left',memories:cloneJ(w.memories||[])})}
  S.pastEchoesCount=Math.max(S.pastEchoesCount||0,S.echoHistory.length)}
function archiveEcho(how){if(!S||!S.kind||!S.g)return null;histSync();
  const at=how==='left'?((S.left&&S.left.at)||now()):(S.released||now()),k=echoKey(S.g.name,at);
  let e=S.echoHistory.find(x=>x.key===k);
  if(!e){const o=S.origin||{};e={key:k,name:S.g.name,kind:S.kind,family:S.g.family||o.family||null,animal:o.animal||S.g.look||null,chip:S.g.pal||o.ramp||null,farewellAt:at,how};S.echoHistory.push(e);S.pastEchoesCount=(S.pastEchoesCount||0)+1}
  // keepsakes of this Echo: refreshed while it is still the live Echo (postcards keep arriving on the after-farewell screen)
  Object.assign(e,{g:cloneJ(S.g),days:S.days,stage:stage(),keepsake:cloneJ(S.keepsake)||null,gift:S.gift||null,firstSong:cloneJ(S.firstSong)||null,
    memories:cloneJ(S.memories||[]),stickers:cloneJ(S.stickers||[]),talents:cloneJ(S.talents||[]),treasures:cloneJ(S.treasures||[]),
    songMoments:cloneJ(S.bondMoments||[]),checkins:cloneJ(S.checkins||[]),postcards:cloneJ(S.postcards||[]),pcv:S.pcv});
  return e}
function echoSleep1(at){const d=new Date(at);d.setDate(d.getDate()+1);d.setHours(4,0,0,0);return d.getTime()}
function deliverPastPostcards(){if(!S||!Array.isArray(S.echoHistory))return;let ch=false;   // letters from earlier Echoes keep arriving after a new Echo moves in
  for(const e of S.echoHistory){if(!e||e.how!=='farewell'||!e.farewellAt||!Array.isArray(e.checkins))continue;
    const due=e.checkins.filter(k=>!k.delivered&&(k.day===1?echoSleep1(e.farewellAt)<=now():e.farewellAt+k.day*864e5<=now()));
    if(due.length){due.forEach(k=>k.delivered=true);ch=true}
    e.postcards=e.checkins.filter(k=>k.delivered).map(k=>`<b>Day +${k.day} · ${k.type==='sign'?'small sign':k.type}</b><br>${k.text}`)}
  if(ch)save()}
// fields that belong to the child, not to one Echo (carried to every new Echo)
const CARRY_KEYS=['kidId','child','childHidden','ageBand','bandAuto','bandEasy','mlSeeded','voice','bandStyle','music','musicQuiet','lowfx','quietHours','alwaysYes','fwShared','parallaxDen','camOrigin','weatherOverride','calm',
  'vars','songs','oseed','originIdx','gv','best','v2','pairs','run','dig','fort','homesBuilt','hillStars','gameCounts',
  'pairsLevel','digLevel','fortLevel','runLevel','catchLevel','stackLevel','eib','eibSongs','firstSong','foods','foodTiers',
  'stickers','treasures','memories','memTags','memTagAt','bondMoments','wild','echoHistory','pastEchoesCount','clockOffset','unlockedGames','lessonCounts','gameSeen'];
// Cohesion P3: games a child unlocked stay unlocked for every later Echo (the new Echo's own song starts again at 0)
const LOCKED_GAMES=['catch','run','stack'];
function earnedGames(){const L=Array.isArray(S.unlockedGames)?S.unlockedGames.filter(k=>LOCKED_GAMES.includes(k)):[];
  for(const k of LOCKED_GAMES)if((S.bond||0)>=C.unlock[k]&&!L.includes(k))L.push(k);return L}
function gameOpen(k){return (S.bond||0)>=C.unlock[k]||(Array.isArray(S.unlockedGames)&&S.unlockedGames.includes(k))}
// Cohesion P1 (Memory Book "Us"): the lists that belong to the child carry to every new Echo, but "Us" shows only the share of this Echo: what was
// added after the newest past Echo was archived (archiveEcho keeps a copy of each list). Older saves need no migration.
function pastEchoes(){return (S.echoHistory||[]).filter(e=>e&&!(S.released&&e.key===echoKey(S.g&&S.g.name,S.released)))}
function ours(k,hk){const L=S[k]||[],n=Math.max(0,...pastEchoes().map(e=>(e[hk||k]||[]).length));return L.slice(Math.min(n,L.length))}
function tasteNote(l){S.tasted=S.tasted||ours('foods');if(!S.tasted.includes(l))S.tasted.push(l)}   // foods are listed once per child: the tastes of this Echo
const DEVQ=()=>{try{return /[?&]dev=1(&|$)/.test(location.search)}catch(e){return false}};
function placesOk(){return S.badges.includes('place')&&scUnlocked().length>1}
// Cohesion P3: Echo #2+ hello. "Your music came with you!" + one of the child's saved / found tunes, with floating note sparkles.
function cameWithYou(){const line='Your music came with you!';talk({text:line,expr:'happy'},4200);
  const tunes=ourSongTunes(),t=tunes[0]||null;let ms=0;
  if(t)ms=playJarPhrase(t.steps,104,FID(),()=>document.querySelector('#cr .px-echo'))||0;else ms=(ourSongPlay(1,{where:'hello'})||{ms:0}).ms;
  if(!t&&!lowFx()){const el=document.querySelector('#cr .px-echo');[0,1,2].forEach((k,i)=>setTimeout(()=>noteSpark(()=>document.querySelector('#cr .px-echo'),i/2,i*2),i*260))}
  window.__cameWithYou={line,tune:t?t.title:null,kind:t?t.kind:null,ms,at:Date.now()}}
function returningChild(){return !!(S&&((S.echoHistory&&S.echoHistory.length>0)||(S.pastEchoesCount||0)>0||(S.wild&&S.wild.length>0)||S.released||S.left||(S.kind&&S.g&&S.setupDone===0)))}
function carryOver(){S.unlockedGames=earnedGames();const keep={};for(const k of CARRY_KEYS)if(S[k]!==undefined)keep[k]=S[k];return keep}
function newEchoReset(prev){   // prev = is this a returning child (had an earlier Echo)?
  return {needs:prev?{food:80,play:80,rest:80,comfort:80}:{food:60,play:50,rest:80,comfort:60},bond:0,badges:[],talents:[],tasted:[],seen:[],chatHistory:[],met:now(),days:1,lastHello:new Date(now()).toDateString(),setupDone:1}}
// P6: the Echo exists now. named_reply -> Home -> *_where_from_v2 -> tip. S.setupDone = 1.
function orFinish(name,kept){const F=FAM(),o=S.origin,f=F[o.family],kind=f.kind;
  const prevEcho=!!(S.kind&&S.g);if(prevEcho&&(S.released||S.left))archiveEcho(S.released?'farewell':'left');histSync();   // Wave 4.1: archive the Echo that left, then carry the child's progress
  const returning=prevEcho||returningChild();   // Cohesion P3: Echo #2+ for this child
  const keep=carryOver();keep.wild=keep.wild||[];keep.vars=keep.vars||{};
  const g=genEcho(kind);g.seed=o.seed;if(o.ramp)g.pal=o.ramp;g.look=F.animals[o.animal].look||f.look_default;const _v=window.PIXEL?PIXEL.variant(g.seed,f.sprite,g.pal,o.fluff!=null?o.fluff:undefined):{pal:g.pal,fluff:0};g.pal=g.pal||_v.pal;g.fluff=_v.fluff;g.name=name;g.family=f.label;
  keep.stickers=keep.stickers||[];keep.treasures=keep.treasures||[];keep.memories=keep.memories||[];keep.memTags=keep.memTags||[];keep.foods=keep.foods||[];
  S=Object.assign(keep,{kind,g},newEchoReset(prevEcho||keep.wild.length>0),{
    origin:{idx:o.idx,animal:o.animal,family:o.family,ramp:o.ramp||null,accent:null,src:o.src,declined:!!o.declined},setupDone:1});
  S.vars.origin_animal=F.animals[o.animal].word;S.vars.family=f.label;S.vars.family_plural=f.plural;S.vars.default_name=F.animals[o.animal].default_name||f.default_name;S.originIdx=(o.idx||0)+1;
  initDialogue();save();remember('The day we met in the meadow','met');
  wuRun(null,()=>{home();if(window.Music)Music.home(kind,glowNow());const l=B(kept?'named_kept':'named_reply');talk(l,3200);
    if(returning){sess.fwBusy=0;setTimeout(()=>{if(document.getElementById('feed'))cameWithYou()},3400);return}   // Cohesion P3: no beginner chat or care tip on Echo #2+
    sess.fwBusy=1;setTimeout(()=>runConv(FUI(kind).conversations.where_from,()=>{sess.fwBusy=0;tip('Tip: tap the buttons below to care for '+S.g.name)}),3400)})}
// ---------- Music School Phase 1, step 1: the hatching-song warm-up (warmup.js) + the child's quiet music level (musiclevel.js) ----------
// Test hook: automated browsers (navigator.webdriver) skip the warm-up and its invite unless localStorage echo-dev-wu = '1'
// ('0' turns it off anywhere), so the older phone suites keep their flow. Children's browsers never set webdriver.
function wuOn(){let f=null;try{f=localStorage.getItem('echo-dev-wu')}catch(e){}if(f==='1')return true;if(f==='0')return false;return typeof navigator!=='undefined'&&!navigator.webdriver&&typeof document!=='undefined'}
const mlOn=()=>!!(window.EchoBack&&window.MusicLevel);
function mlGet(){if(!mlOn()||!S)return null;try{return EchoBack.mlFor(kidId(),S.ageBand)}catch(e){return null}}
// reading band for new children (bandAuto): starts 5-6, nudged by the warm-up, grows with the music level and sessions; only rises
function readingGrow(){if(!S||!S.bandAuto||!mlOn())return;const m=mlGet();if(!m)return;const b=MusicLevel.readingBand(S.ageBand,m.level,m.sessions);if(b!==S.ageBand){S.ageBand=b;save()}}
function mlReport(gm,s){if(!mlOn()||typeof s!=='number'||!isFinite(s))return;try{EchoBack.withMl(kidId(),m=>MusicLevel.report(m,gm,s),S.ageBand);readingGrow()}catch(e){}}
// existing saves (once): seed the level from the EIB length; the band's old "Easy" game levels go back to auto (the dial starts there)
function mlMigrate(){if(!mlOn()||!S||S.mlSeeded)return;S.mlSeeded=1;try{EchoBack.seedMl(kidId(),S.ageBand||'7-8')}catch(e){}
  if(S.bandEasy){S.bandEasy.forEach(k=>{if(S[k]==='easy')S[k]='auto'});delete S.bandEasy}save()}
function mlSession(){if(!mlOn()||sess.mlCounted)return;sess.mlCounted=1;try{EchoBack.withMl(kidId(),m=>{m.sessions=(m.sessions|0)+1},S.ageBand)}catch(e){}readingGrow()}
function wuLine(k){const L=(window.Dialogue&&Dialogue.lib&&Dialogue.lib.barks[k])||[];if(!L.length)return null;const b=DLG_BAND;
  const l=L.find(v=>bandOf(v)===b)||L.find(v=>bandOf(v)==='all')||L[0];return {text:obFill(l.text),expr:l.expr||'happy',react:l.react}}
let WU_MAN=null;
function wuRun(mode,done){if(!wuOn()||!window.Warmup||!mlOn()||!S||!S.g)return done();
  const m=mlGet();mode=mode||(m&&m.warm?'copy':'full');   // a second Echo for the same child: moment 1 only, the level is unchanged
  if(window.Music)Music.stop();h('<div class="scene wuhost" id="wuh"></div>');const host=$('#wuh');
  const tm=({morning:'dawn',day:'day',evening:'dusk',night:'twi'})[tod()]||'day';
  const man=WU_MAN?Promise.resolve(WU_MAN):fetch('px/warmup/manifest.json').then(r=>r.json()).then(j=>WU_MAN=j).catch(()=>({}));
  Promise.all([man,Warmup.ready,MusicLevel.ready,EchoBack.ready]).then(([mf])=>{if($('#wuh')!==host)return;
    Warmup.start({host,fam:FID(),sprite:svg(S.kind,S.g,'happy'),bg:`px/scenes/eib_glade_${FID()}_${tm}.png`,lowfx:lowFx(),mode,manifest:mf,
      speed:+(localStorage.getItem('echo-dev-wu-speed')||1)||1,line:k=>wuLine(k),say:(t,e)=>say(t,e,true),
      onResult:r=>{if(mode==='full'){try{EchoBack.applyWarmup(kidId(),r.r,now())}catch(e){}readingGrow()}},
      onDone:r=>{if(r&&r.song&&!S.firstSong){S.firstSong={fam:FID(),song:{v:1,bpm:r.song.bpm,tpb:12,n:r.song.n},notes:r.song.notes,ticks:r.song.ticks,at:now()};save()}done()}})})}
// existing children without a warm-up: an ignorable chip by the Echo on a Home visit, once a session, gone after 10 s
function wuInviteMaybe(){if(!wuOn()||!mlOn()||sess.wuInvite||S.released||!S.setupDone)return;const m=mlGet();if(!m||m.warm)return;
  setTimeout(()=>{if(sess.wuInvite||!document.getElementById('feed')||document.querySelector('.full,.book,.bondup,.eibinv')||S.napUntil>now())return;   // Nov 3: a quiet check (asleep() toasts "Shh… napping" over a sleeping Echo)
  const cr=$('#cr');if(!cr||!cr.parentNode)return;
    sess.wuInvite=1;const l=wuLine('wu_invite');if(l)talk(l,3200);const b=document.createElement('button');b.className='eibinv wuinv'+(lowFx()?' rm':'');b.setAttribute('aria-label',(l&&l.text)||'Help me learn a song');
    cr.parentNode.appendChild(b);let gone=false;const t=setTimeout(()=>{if(gone)return;gone=true;b.classList.add('fade');setTimeout(()=>b.remove(),lowFx()?0:600)},10000);
    b.onclick=e=>{e.stopPropagation();if(gone)return;gone=true;clearTimeout(t);b.remove();SFX('ui_panel_open');wuRun('full',()=>home())}},2500)}
// P7 every-session title: logo + tagline + "{name} is playing nearby!", Tap to start, lock top right. Auto-advance after 3 s.
async function obReturnTitle(go){await obLib();const e=E();
  h(`<div class="scene ${e.bg} ob obreturn ttl${lowFx()?' calm':''}"><div class="bg pxbg pxbg-night"></div>${titleArt(1)}<div class="obpanel small">${obFill(U('ui_title_hint'))}</div><button class="obtap" id="obgo">${U('ui_ob_tap_start')}</button>${obLock('tr')}</div>`);
  titleDio();
  if(window.Music)Music.home(S.kind,glowNow());obWireLock(()=>obReturnTitle(go));let done=false;const fin=()=>{if(done)return;done=true;clearTimeout(t);sess.nameCall=1;go()};
  const t=setTimeout(()=>{if(!document.querySelector('.full'))fin()},3000);$('.scene.ob').onclick=fin}
function nameCallLine(){if(S.nameChanged&&S.vars&&S.vars.child_named){S.nameChanged=0;save();return B('name_changed')}return B('name_call')}
// ---- Grown-ups corner (§5): hold the lock 3 s -> a x b question -> settings
function pcGate(back){let tries=0;const cool=+(localStorage.getItem('echo-pc-cool')||0);
  const q=()=>{const a=6+Math.floor(Math.random()*4);let b;do{b=13+Math.floor(Math.random()*17)}while(b%5===0||b===20);return [a,b]};
  SFX('ui_panel_open');
  const d=full('');d.classList.add('pcgate');let idle=null;const bump=()=>{clearTimeout(idle);idle=setTimeout(()=>{d.remove()},OBC.gate.idleMs)};
  const show=()=>{bump();if(Date.now()<+(localStorage.getItem('echo-pc-cool')||0)){d.innerHTML=`<div class="obpanel">${U('ui_pc_wrong')}</div><button class="btn" id="pcx">${U('ui_pc_done')}</button>`;d.querySelector('#pcx').onclick=()=>d.remove();return}
    const [a,b]=q();let ent='';d.dataset.a=a;d.dataset.b=b;
    d.innerHTML=`<div class="obpanel">${U('ui_pc_question',0,{gateA:a,gateB:b}).replace(' x ',' × ')}</div><div class="pcent" id="pcent">&nbsp;</div><div class="pcpad">${[1,2,3,4,5,6,7,8,9,'⌫',0,'✓'].map(k=>`<button class="btn pck" data-k="${k}" aria-label="${k==='⌫'?'Delete':k==='✓'?'OK':k}">${k==='⌫'?'Del':k==='✓'?'OK':k}</button>`).join('')}</div><button class="btn small" id="pcx">${U('ui_pc_done')}</button>`;
    d.querySelector('#pcx').onclick=()=>{clearTimeout(idle);SFX('ui_back');d.remove()};
    d.querySelectorAll('.pck').forEach(k=>k.onclick=()=>{bump();const v=k.dataset.k;SFX('ui_tap');if(v==='⌫')ent=ent.slice(0,-1);else if(v==='✓'){if(+ent===a*b){clearTimeout(idle);d.remove();return pcSettings(back)}SFX('ui_back');if(++tries>=OBC.gate.tries){localStorage.setItem('echo-pc-cool',Date.now()+OBC.gate.cooldownMs)}return show()}else if(ent.length<3)ent+=v;d.querySelector('#pcent').textContent=ent||'\u00a0'})};
  if(Date.now()<cool)tries=OBC.gate.tries;show()}
function pcSettings(back){const nm=S&&S.vars&&S.vars.child_named?S.child:'—',has=S&&S.kind,F=FAM();
  const tog=(id,lb,on)=>`<button class="pcrow" id="${id}" role="switch" aria-checked="${on?'true':'false'}"><span>${lb}</span><i class="pctog${on?' on':''}"></i></button>`;
  const d=full(`<div class="pchead"><i style="background-image:url(px/origin/lock.png)"></i>${U('ui_pc_title')}</div>
   <button class="pcrow" id="pcname"><span>Name</span><b>${nm}</b></button>
   ${has?`<button class="pcrow" id="pcecho"><span>Echo's name</span><b>${S.g.name}</b></button>`:''}
   <div class="pcrow pcages" id="pcage" role="radiogroup" aria-label="Age range"><span>Age range</span><span class="pcagebtns">${Object.keys(OBC.bands).map(b=>`<button class="pcagebtn${((S&&S.ageBand)||'7-8')===b?' on':''}" data-band="${b}" role="radio" aria-checked="${((S&&S.ageBand)||'7-8')===b}">${b}</button>`).join('')}</span></div>
   ${has?`<button class="pcrow" id="pceib"><span>Echo It Back length: reset</span><b>›</b></button>`:''}
   ${tog('pcmusic','Music',!(S&&S.music===false))}${tog('pcquiet','Quieter music',!!(S&&S.musicQuiet))}${tog('pcvoice','Chirp sounds',!(S&&S.voice===false))}
   ${tog('pcyes','Echoes always say yes',!!(S&&S.alwaysYes))}
   ${has?tog('pcstay','Stay a while',!!(S.fw&&S.fw.paused)):''}${tog('pcshared','Shared device',!!(S&&S.fwShared))}${has?tog('pcholiday','Holiday mode',!!(S.holiday&&S.holiday.on))+`<div class="pcnote">Going away? Turn this on and ${S.g.name} takes a little holiday too. Needs and the 3-day goodbye timer pause. It ends when ${S.child||'your child'} next opens Echo.</div>`:''}
   ${tog('pcden','Moving 3D den',!(S&&S.parallaxDen===false))}
   <button class="pcrow" id="pcwx"><span>Weather</span><b>${({auto:'By season',off:'Off',clear:'Clear',cloudy:'Cloudy',rain:'Rain',snow:'Snow',fog:'Fog',storm:'Storm'})[(S&&S.weatherOverride)||'auto']}</b></button>
   ${has?`<button class="pcrow" id="pcdev"><span>Playtest tools</span><b>›</b></button>`:''}
   <button class="pcrow" id="pcreset"><span>Start over</span><b>›</b></button>
   <div class="pcnote">${U('ui_pc_privacy')} The camera only looks for a moment, right on this device. No photo is ever saved or sent anywhere. Echo only remembers the kind of animal and a colour.</div>
   <button class="btn" id="pcdone">${U('ui_pc_done')}</button>`);d.classList.add('pcset');
  const re=()=>{d.remove();pcSettings(back)};const need=()=>{if(!S){S={voice:true,music:true,vars:{},setupDone:0,oseed:Math.floor(Math.random()*2e9)+1,originIdx:0,songs:[]}}};
  {const dv=d.querySelector('#pcdev');if(dv)dv.onclick=()=>{d.remove();dev()}}   // Cohesion P1: the old Home "dev" button
  d.querySelector('#pcden').onclick=()=>{need();S.parallaxDen=S.parallaxDen===false?true:false;save();re()};   // H6 on by default
  d.querySelector('#pcwx').onclick=()=>{need();const L=['auto','off','clear','cloudy','rain','snow','fog','storm'];S.weatherOverride=L[(L.indexOf(S.weatherOverride||'auto')+1)%L.length];save();re()};   // H9: grown-ups override (season / off / fixed state; drives visuals, ctx.weather and reactions)
  d.querySelector('#pcmusic').onclick=()=>{need();S.music=S.music===false;save();if(window.Music)Music.refresh();re()};
  d.querySelector('#pcquiet').onclick=()=>{need();S.musicQuiet=!S.musicQuiet;save();if(window.Music)Music.refresh();re()};
  d.querySelector('#pcvoice').onclick=()=>{need();S.voice=S.voice===false;save();re()};
  d.querySelector('#pcyes').onclick=()=>{need();S.alwaysYes=!S.alwaysYes;save();re()};
  d.querySelector('#pcshared').onclick=()=>{need();S.fwShared=!S.fwShared;save();re()};
  const hb=d.querySelector('#pcholiday');if(hb)hb.onclick=()=>{const on=!(S.holiday&&S.holiday.on);holidaySet(on);if(on)sess.holidayStart=1;re()};
  if(has)d.querySelector('#pcstay').onclick=()=>{const f=fw();f.paused=!f.paused;save();re()};
  d.querySelectorAll('.pcagebtn').forEach(x=>x.onclick=()=>{need();obSetBand(x.dataset.band);save();re()});
  const eb=d.querySelector('#pceib');if(eb)eb.onclick=()=>{if(window.EchoBack)EchoBack.resetProgress(kidId(),S.ageBand||'7-8');re()};
  d.querySelector('#pcname').onclick=()=>{need();const p=full(`<div class="obpanel"><b>Name or nickname</b></div><div class="obfield"><input id="pcnm" maxlength="10" autocomplete="off" autocorrect="off" spellcheck="false" value="${S.vars.child_named?S.child:''}" aria-label="Name or nickname"></div><p class="obsmall" id="pcnh"></p>
      <div class="row"><button class="btn small" id="pcnok">Save</button><button class="btn small" id="pcnno">Use no name</button><button class="btn small" id="pcnfg">Forget name</button><button class="btn small" id="pcnx">${U('ui_pc_done')}</button></div>`);
    p.classList.add('pcset','pcsub');p.querySelector('#pcnx').onclick=()=>p.remove();
    p.querySelector('#pcnok').onclick=()=>{const c=obNameCheck(p.querySelector('#pcnm').value);if(!c.ok){p.querySelector('#pcnm').value='';p.querySelector('#pcnh').textContent=U('ui_ob_name_again');return}if(c.name!==S.child)S.nameChanged=1;S.child=c.name;S.vars.child_named=1;delete S.childHidden;save();p.remove();re()};
    p.querySelector('#pcnno').onclick=()=>{if(S.vars.child_named)S.childHidden=S.child;S.child='friend';delete S.vars.child_named;save();p.remove();re()};   // keeps it on the device, unused
    p.querySelector('#pcnfg').onclick=()=>{delete S.childHidden;S.child='friend';delete S.vars.child_named;save();p.remove();re()}};   // erased
  if(has)d.querySelector('#pcecho').onclick=()=>{const p=full(`<div class="obpanel"><b>Echo's name</b></div><div class="obfield"><input id="pcen" maxlength="10" autocomplete="off" autocorrect="off" spellcheck="false" value="${S.g.name}" aria-label="Echo's name"></div><p class="obsmall" id="pceh"></p><div class="row"><button class="btn small" id="pceok">Save</button><button class="btn small" id="pcekp">Just "${(S.vars&&S.vars.default_name)||F.byKind[S.kind].default_name}"</button><button class="btn small" id="pcex">${U('ui_pc_done')}</button></div>`);
    p.classList.add('pcset','pcsub');p.querySelector('#pcex').onclick=()=>p.remove();p.querySelector('#pcekp').onclick=()=>{S.g.name=(S.vars&&S.vars.default_name)||F.byKind[S.kind].default_name;save();p.remove();re()};
    p.querySelector('#pceok').onclick=()=>{const c=obNameCheck(p.querySelector('#pcen').value);if(!c.ok){p.querySelector('#pcen').value='';p.querySelector('#pceh').textContent=U('ui_ob_name_again');return}S.g.name=c.name;save();p.remove();re()}};
  d.querySelector('#pcreset').onclick=()=>pcReset(d);
  d.querySelector('#pcdone').onclick=()=>{SFX('ui_panel_close');d.remove();if(S&&S.kind&&document.getElementById('sc'))home();else if(back)back()}}
function pcReset(set){const R=UA('ui_pc_reset');const d=full(`<div class="obpanel">${R[0]}</div><button class="btn pchold" id="pchold"><span>${R[1]}</span><i class="pcbar"></i></button><button class="btn small" id="pcrx">${U('ui_pc_done')}</button>`);d.classList.add('pcreset','pcsub');
  d.querySelector('#pcrx').onclick=()=>d.remove();const b=d.querySelector('#pchold');let t=null;
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.classList.add('hold');t=setTimeout(()=>{window.__wiped=1;localStorage.removeItem(KEY);localStorage.removeItem('echo-pc-cool');localStorage.removeItem('echo-songbook-v1');localStorage.removeItem('echo-songjar-v1');localStorage.removeItem('echo-jampad-v1');d.innerHTML=`<div class="obpanel">${R[2]}</div>`;setTimeout(()=>location.reload(),1600)},OBC.gate.holdMs)});
  const up=()=>{clearTimeout(t);b.classList.remove('hold')};b.addEventListener('pointerup',up);b.addEventListener('pointerleave',up);b.addEventListener('pointercancel',up)}
function renderBadge(){const el=$('#bond');if(!el)return;if(renderBadge.b!=null&&S.bond>renderBadge.b)SFX('bond_meter_tick',{gap:800,vol:.5});renderBadge.b=S.bond;const f=S.bond/500;el.setAttribute('aria-label','How am I?');el.innerHTML=`<i class="pxheart"></i>`+[0,1,2,3,4].map(i=>`<i class="seg${f>i/5+.001?' on':''}"></i>`).join('')}
function home(greet){if(window.EchoBack)EchoBack.stop();if(window.Duet)Duet.stop();
  ov.innerHTML='';if(S.left)return leaveScreen();
  const e=E(), m=mood(), w=want(), ready=fwShowPath();
  h(`<div class="top"><button class="badge" id="bond" style="border:0;color:#fff"></button><b>${S.g.name}</b><div class="row">${ready?`<button class="btn small ico" id="fwl" aria-label="Farewell list">${PI('📜')}</button>`:''}${placesOk()?`<button class="btn small ico" id="places" aria-label="Our places">${PI('🌲')}</button>`:''}<button class="btn small ico" id="book" aria-label="Memory Book">${PI('📖')}</button></div></div>
   <div class="scene ${e.bg} pxscene sc-${curScene().id}" id="sc" style="${scStyle()}">${fwHomeBits()}
   ${curScene()===scHome()?homeProp():''}   <div class="creature idle${m==='sleep'?' asleep':''}" id="cr">${svg(S.kind,S.g,m)}</div>${w&&m!=='sleep'?thoughtHTML(w):''}
   <div class="bubble" id="b" style="display:none"></div>
   ${ready?`<button class="btn rel" id="rel">${PI('🌲')}<span class="lbl">${fwUI('ui_path_button',FUI().pathIndex)}</span></button>`:''}</div>
   <div class="dock"><button class="btn" id="feed">${window.PIXEL?PIXEL.icon('feed'):'🍎'}Feed</button><button class="btn" id="play">${window.PIXEL?PIXEL.icon('play'):'🎲'}Play</button><button class="btn" id="comfort">${window.PIXEL?PIXEL.icon('pet'):'💗'}Hug</button><button class="btn" id="rest">${window.PIXEL?PIXEL.icon('sleep'):'🛏️'}Rest</button></div>
   ${DEVQ()?'<div class="dbg"><button class="btn small" id="dbg" style="min-height:28px">dev</button></div>':''}`);   // Cohesion P1: playtest tools live in the grown-ups corner (or ?dev=1), never on the Home of the child
  renderBadge();{const hm=$('#home');if(hm)hm.onclick=e=>{if(homeTap())e.stopPropagation()}}
  const careTap=f=>()=>{sess.careAt=now();f()};$('#feed').onclick=careTap(feed);$('#play').onclick=play;$('#comfort').onclick=careTap(comfort);$('#rest').onclick=careTap(restMenu);$('#book').onclick=book;$('#bond').onclick=how;if($('#places'))$('#places').onclick=scPicker;if($('#dbg'))$('#dbg').onclick=dev;   // the heart meter opens "How am I?"
  if(ready){$('#rel').onclick=fwStartByChild;if($('#path'))$('#path').onclick=fwStartByChild;$('#fwl').onclick=fwList}
  if($('#fwstar')&&!FWALK()&&ready)$('#fwstar').onclick=fwStartByChild;
  // stroke to pet
  let strokes=0;$('#cr').addEventListener('pointermove',ev=>{if(ev.buttons||ev.pointerType==='touch'){strokes++;if(window.MusicFX&&!asleep())MusicFX.petMove(ev,FID());if(strokes%25===0)pet()}});
  $('#cr').addEventListener('click',()=>{sess.careAt=now();pet()});
  {try{document.documentElement.classList.toggle('echo-calm',!!(S&&S.calm))}catch(e){}const scEl=document.getElementById('sc');if(scEl){if(window.DEN){DEN.setPreset(tod());if(denOn()||(DEN.flatArt&&DEN.flatArt(FID(),curScene().id,tod())))DEN.mount(scEl,{fam:FID(),sceneId:curScene().id,tod:tod()});else DEN.syncDom(scEl)}if(window.ENV_HOTSPOTS)ENV_HOTSPOTS.mount(scEl,curScene().id,FID());const so=solarNow();if(so)scEl.dataset.solar=so.phase;if(window.WEATHER&&WEATHER.mount)WEATHER.mount(scEl,{fam:FID(),sceneId:curScene().id});todTick();wxReactSched()}}if(window.Alive)Alive.twinkle();
  if(greet)fwSession();   // a session-day counts even when the session opens onto a nap (the sleep branch below returns); fwSession() is once-per-day, so a repeat is harmless
  meterRefresh();   // the nap branch below returns early: refresh the dock here too, so it keeps its true need colours while the Echo naps
  if(m==='sleep'){{const b=napBed();if(b&&LIVE.st!=='napgo')lvPlace(b[0],b[1])}if(OPEN_BED[homeKind()])hayNestNap();talk(B('napping'));setTimeout(()=>{if(S.napUntil<=now()&&!document.getElementById('gs')&&!document.querySelector('.fwscene')){sess.woke=1;home()}},Math.max(500,S.napUntil-now()+200));return}
  if(sess.woke){sess.woke=0;const px=$('#cr .px-echo');if(px&&window.PIXEL){PIXEL.sleep(px,true);wakeUp(px)}}
  if(greet&&window.MusicFX)MusicFX.homeSound((S.origin&&S.origin.animal)||Object.keys(FAMILIES.animals).find(k=>FAMILIES.animals[k].look===S.g.look)||FAMD().look_base,{once:true});   // A5: the Echo's hello cue, once per session
  if(greet&&fwGreet()){}
  else if(greet&&window.__foundScene!==undefined&&!ready){const fs=window.__foundScene;window.__foundScene=undefined;lvStart(true,!!fs);if(sess.nameCall){sess.nameCall=0;const nc=nameCallLine();setTimeout(()=>talk(nc,1800),200)}}
  else if(greet){talk(sess.nameCall?(sess.nameCall=0,nameCallLine()):B('hello'));setTimeout(()=>{const b=$('#b');if(document.getElementById('feed')&&!ov.innerHTML.trim()&&!document.querySelector('.full')&&b)talk(B('time_'+tod()))},4200)}
  thoughtSync();if(LIVE.st!=='found'){const keep=m==='sleep'&&LIVE.pos&&LIVE.pos.slice();lvStart(false);if(keep)lvPlace(keep[0],keep[1])}   // asleep: stay on the bed, never re-place on the stage
  if(sess.holidayStart){sess.holidayStart=0;setTimeout(()=>talk(nvB('holidayStart'),3200),600)}else if(greet&&(sess.holidayBack||sess.awayNote||sess.awayTreasure))setTimeout(()=>{if(document.getElementById('feed'))awayOnHome()},3000);
  if(window.Music)Music.home(S.kind,glowNow());
  setTimeout(()=>{if(!maybeBondUp())flushMilestones()},400);scheduleAmbient();wuInviteMaybe();setTimeout(missionHome,window.__msnFast?300:2400);
meterRefresh();   // dock need glows on the fresh Home
}
// ---------- Music School step 4: listening missions (missions.js). Asked once per session on a later session's Home; offered at Home after a game.
// step 4b (Cole): at a between moment, first a reaction to a music moment of the last 15 min (once per event), else music_ambient
// with the quota's chance (DialogueEngine.musicTarget on S.chatHistory; 20% until the ring has 8 lines)
const MUSIC_AFTER={eib_ancient:'ancient',catch_hook:'catch',stack_tune:'stack',song_grew:'grew',mission_back:'mission'};
function bandVars(){return {vars:Object.assign({},S.vars||{},{eib_band:DLG_BAND})}}
function musicBetween(){const E=window.DialogueEngine;if(!E||!E.recentEvents||!S)return null;const t=now(),lib=(Dialogue.lib&&Dialogue.lib.barks)||{};
  const ev=(S.recentMusic||[]).filter(x=>x&&!x.said&&t-x.at>=0&&t-x.at<15*60000).pop();
  if(ev){(S.recentMusic||[]).forEach(x=>{if(x.e===ev.e)x.said=1});const k='music_after_'+MUSIC_AFTER[ev.e];if(lib[k]){const l=B(k,bandVars());if(l&&l.text!=='…')return l}}
  if(!lib.music_ambient)return null;const h=S.chatHistory||[],tg=E.musicTarget(E.musicShare(h),h.length);
  if(Math.random()<(tg==null?0.2:tg)){const l=B('music_ambient',bandVars());if(l&&l.text!=='…')return l}return null}
function msnCare(){return S.napUntil>now()||mood()==='sleep'||now()-(sess.careAt||0)<20000}   // a quiet nap check: missions poll this, and asleep() would toast "Shh… napping" under the bye line
function msnHost(){return {sc:()=>document.getElementById('sc'),fam:FID,line:k=>B(k,{vars:Object.assign({},S.vars||{},{eib_band:DLG_BAND})}),talk:l=>talk(l,2400),react:()=>{if(window.react)window.react('excited')},
  state:fn=>{EchoBack.withMl(kidId(),m=>{m.missions=Missions.norm(m.missions);fn(m.missions)},S.ageBand)},level:()=>EchoBack.mlFor(kidId(),S.ageBand).level,sessions:()=>EchoBack.mlFor(kidId(),S.ageBand).sessions,
  care:msnCare,event:e=>{if(window.DialogueEngine)DialogueEngine.noteEvent(S,e,now())}}}
window.__msn={sess:()=>sess,home:g=>home(g),S:()=>S,kid:()=>kidId()};   // test hook (phone_missions_test)
function missionHome(){if(!mlOn()||!window.Missions||!document.getElementById('feed')||ov.innerHTML.trim()||document.querySelector('.book,.full,.g2card,.msn,.msnpage,.bondup'))return;
  Missions.ready.then(()=>{if(!Missions._init){Missions._init=1;Missions.init(msnHost())}if(!document.getElementById('feed'))return;if(Missions.ask())return;if(sess.afterGame){sess.afterGame=0;Missions.offer()}})}

// ---------- Bond-up scene (bond_up.md v0.1): plays on the next Home, before any milestone card; once per transition per Echo ----------
// ---------- Per-Echo scenes (echo/scenes/scenes.md v0.2) ----------
const SC_OY=57;   // phone bg (180x320) is bottom-anchored in the 263 px scene: scene y = bg y - 57
// a family without scenes of its own borrows another's (manifest scene.borrow {from, rename:{wp:newId}, titles, dropActs})
function famScenes(){if(!window.FAMILIES||!window.SCENES)return;for(const f of FAMILIES.order){const F=FAMILIES[f],b=F.scene&&F.scene.borrow,c=F.dialogue;if(!b||SCENES[c])continue;
  SCENES[c]=JSON.parse(JSON.stringify(SCENES[b.from])).map(sc=>{if(b.titles&&b.titles[sc.id])sc.title=b.titles[sc.id];if(b.dropWps){sc.wp=sc.wp.filter(w=>!b.dropWps.includes(w.id));if(sc.hh)sc.hh=sc.hh.filter(w=>!b.dropWps.includes(w.id))}sc.wp.forEach(w=>{if(b.rename&&b.rename[w.id])w.id=b.rename[w.id];if(b.wpXY&&b.wpXY[w.id]&&sc.id==='clearing')w.xy=b.wpXY[w.id].slice();w.acts=w.acts.filter(a=>!(b.dropActs||[]).includes(a))});return sc});   // dropWps (Wave 6): borrowed prop spots this family's scenes have no prop for
  SCENES.weights[c]=SCENES.weights[c]||SCENES.weights[b.from];SCENES.release[c]=SCENES.release[c]||SCENES.release[b.from]}}
famScenes();
function scList(){const L=SCENES[CID()];return S&&S.kind==='cat'&&L?L.map(sc=>sc.id==='clearing'?h4Scene(sc):sc):L}   // the cat's borrowed 'clearing' is always re-routed (twitchel_clearing is retired)
function scHome(){return scList()[0]}
function scUnlocked(){return scList().filter((s,i)=>S.bond>=SCENES.unlock[i])}
function curScene(){const L=scList();return L.find(s=>s.id===S.scene)||L[0]}
function scVariant(){return ['evening','night'].includes(tod())?'twi':'day'}
function scBand(){return ['morning','day','evening','night'].indexOf(tod())}
function scReq(r){if(!r)return true;let m;
  if(r==='badge:place')return S.badges.includes('place');
  if((m=r.match(/^talent:(.+)$/)))return S.talents.includes(m[1]);return false}
// pick the scene for a new session (>= 20 min away): a newly unlocked scene first (as a found-moment), else by time-of-day weight, last scene halved
function scPickSession(){const L=scUnlocked(),seen=S.scenesSeen=S.scenesSeen||[scHome().id];let first=null;
  const bondPending=S.bondShown!=null&&bondTarget()>S.bondShown;
  const fresh=L.find(s=>!seen.includes(s.id)&&!(s.from&&seen.includes(s.from)));
  if(fresh&&!bondPending){first=fresh.id;seen.push(fresh.id);S.scene=fresh.id;remember(`We found the ${fresh.title.toLowerCase()}`,'scene_'+fresh.id);return first}
  const W=SCENES.weights[CID()],b=scBand();let opts=[];
  L.forEach(s=>{let w=(W[s.id]||W[s.from]||[1,1,1,1])[b];if(s.id===S.scene)w*=.5;if(w>0)opts.push([s.id,w])});
  if(!opts.length){S.scene=scHome().id;return null}
  let t=Math.random()*opts.reduce((a,o)=>a+o[1],0);for(const [id,w] of opts){t-=w;if(t<=0){S.scene=id;break}}if(t>0)S.scene=opts[0][0];return null}
function scWp(id){const w=curScene().wp.find(x=>x.id===id);return w?[w.xy[0],Math.max(52,w.xy[1]-SC_OY)]:null}
const SCART=(id,v)=>`px/scenes/${((FAMD().scene||{}).borrow||{}).art||''}${id}_${v}.png`;   // a borrowed scene can carry its own art (manifest scene.borrow.art prefix)
function scStyle(){const s=curScene();let flat=null;try{if(!denOn()&&window.DEN&&DEN.flatArt)flat=DEN.flatArt(FID(),s.id,tod())}catch(e){}   // Wave 3: lowFx / reduced motion / den off show the flattened new scenery
  return `background:url(${flat||SCART(s.id,scVariant())}) center bottom/180px 320px no-repeat !important`}
function scPicker(){   // 'Our places' (bond 140, the place badge): thumbnails of unlocked scenes; picking one travels there
  const L=scUnlocked();const d=full(`<div class="mcard places"><div class="mtop">${PI('🌲')}<span class="mt">Our places</span></div><div class="plist">${L.map((s,i)=>`<button class="btn place${s.id===curScene().id?' on':''}" data-i="${i}"><i style="background-image:url(${SCART(s.id,scVariant())})"></i><span>${s.title}</span></button>`).join('')}</div><button class="btn small" id="pclose">Close</button></div>`);
  d.style.zIndex=95;d.querySelector('#pclose').onclick=()=>d.remove();
  d.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const s=L[+b.dataset.i];d.remove();document.querySelectorAll('.book').forEach(x=>x.remove());if(s.id===curScene().id)return;
    S.scene=s.id;(S.scenesSeen=S.scenesSeen||[]).includes(s.id)||S.scenesSeen.push(s.id);save();const scr=SCR(),w=document.createElement('div');w.className='scwipe';scr.appendChild(w);setTimeout(()=>{home();setTimeout(()=>w.remove(),400)},300)})}

// ---------- Living Echo (living_echo/living_echo.md v0.1): Present / Wander / Routine / Found on Home ----------
// Guardrail: the Echo never "waits for you". Every return opens on a happy activity already in progress; no lines about time away.
// behaviour names in scenes.json -> the P0 behaviours below (reusing existing frames)
const LV_IMPL={leaf_pounce:'leaf_pounce',leaf_toss:'leaf_pounce',sniff:'sniff',sniff_flowers:'sniff',sneeze:'giggle',trinket_play:'trinket',curl_nap:'curl_nap',nap_inside:'nap',go_inside:'nap',midday_nap:'nap',
  moon_yip:'moon_yip',peek_from_log:'peek',peek_from_grass:'peek',disguise_hide:'peek',stack_peek:'peek',sunrise_greet:'sunrise',good_morning_sun:'sunrise',
  riddle_think:'think',read_sign:'think',read_book:'read',page_turn:'read',jump_up:'hop',tail_dangle:'giggle',warm_paws:'warm',sunbathe:'warm',butterfly_chase:'excited',preen:'preen',feather_tidy:'preen',
  head_tilt:'tilt',listen:'tilt',stargaze:'stargaze',stargaze_lie_back:'stargaze',moon_watch:'stargaze',lantern_share:'lantern',story_hum:'lullaby',lullaby_hum:'lullaby',sit_and_sway:'warm',cloud_shapes:'think',silent_flight_loop:'hop'};
const LV_BAND={moon_yip:['night'],stargaze:['evening','night'],stargaze_lie_back:['evening','night'],moon_watch:['evening','night'],sunrise_greet:['morning'],good_morning_sun:['morning'],curl_nap:['evening'],midday_nap:['day'],nap_inside:['evening','night'],butterfly_chase:['morning','day'],sunbathe:['morning','day']};
const LV_FOUND={leaf_pounce:'found_leaves',trinket:'found_trinket',moon_yip:'found_moon',sunrise:'found_sunrise',curl_nap:'found_curl',lullaby:'found_lullaby',stargaze:'found_stars',read:'found_book',nap:'found_nap',lantern:'found_lantern'};
const SC_FOUND={clearing:{'log_mouth:sniff':'found_log','hay_nest:sniff':'found_haynest','kelp_bed:sniff':'found_kelpbed','gem_nest:sniff':'found_gemnest','basket_door:sniff':'found_basket','moon_rock:moon_yip':'found_clearing_moon'},grove:{log_peek:'found_grove_log',leaf_pile:'found_grove_pile'},meadow:{sun_rock:'found_meadow_rock',flowers:'found_meadow_butterfly'},
  branch:{hollow_sill:'found_branch_door',branch_tip:'found_branch_tip'},library:{reading_nook:'found_library_nook',window_sill:'found_library_sill'},hilltop:{tree_branch:'found_hilltop_branch',blanket:'found_hilltop_blanket'}};
const SC_FOUND_FAM={cloverkin:{found_basket:'found_haynest'},tidelings:{found_basket:'found_kelpbed'},glimmerlings:{found_basket:'found_gemnest'}};   // Wave 6/6B/6C: per-family found lines (the Cloverkin bed is a hay nest, the Tidelings bed a kelp bed)
function lvDef(){const sc=curScene(),wp={};sc.wp.forEach(w=>{wp[w.id]=scWp(w.id)});return {wp,scene:sc}}
// H10/H11: a prop waypoint (lantern / bell / chime, or a lantern_share act) is only picked when its hotspot exists in this scene
const wpNeedsProp=w=>/lantern|bell|chime/.test(w.id)||(w.acts||[]).includes('lantern_share');
function wpOk(w){return !wpNeedsProp(w)||!window.ENV_HOTSPOTS||!ENV_HOTSPOTS.wpTarget||!!ENV_HOTSPOTS.wpTarget(w.id,curScene().id,FID())}
function lvOptions(band){const out=[];curScene().wp.forEach(w=>{if(['stage'].includes(w.id)||/exit/.test(w.kind)||!scReq(w.requires)||!wpOk(w))return;
    w.acts.forEach(a=>{if(!LV_IMPL[a])return;if(a==='curl_nap'&&OPEN_BED[homeKind()]&&w.id===FAMD().profile.bed)return;if(LV_BAND[a]&&!LV_BAND[a].includes(band))return;if(band==='night'&&GROUND()&&!LV_BAND[a])return;out.push({wp:w.id,act:a,impl:LV_IMPL[a]})})});return out}
const LIVE={st:'present',pos:null,act:null,timer:null,lastTouch:0,nextIdle:0,band:null,busy:false,log:[]};
function lvEl(){return document.getElementById('cr')}
// The Echo is centred on x: 24 px of sprite + 13 px of aura each side, +3 px parallax drift and breathing room -> keep x within 40..140 of the 180 px screen (except the nap-travel walk-off)
const LV_EDGE=40;
function lvPlace(x,y,face){const c=lvEl();if(!c)return;if(LIVE.st!=='napgo'&&!(S&&S.napUntil>now()))x=Math.max(LV_EDGE,Math.min(180-LV_EDGE,x));   // asleep: the bed spot (Whimber hollow_sill x=148) is authored, not a wander
  LIVE.pos=[x,y];   // nap travel walks off through an exit on purpose
  c.style.transition='none';   // nap/wake fix: no .creature 0.6 s slide (it read as a snap + fly, and the thought bubble read the mid-slide spot)
  const sc=$('#sc');const H=sc?sc.clientHeight:263;
  c.style.setProperty('left',x+'px','important');c.style.setProperty('bottom',(H-y)+'px','important');c.style.zIndex=String(10+Math.round(y/10));thoughtSync();bubSync();
  const px=c.querySelector('.px-echo');if(px&&face!=null&&px.classList.contains('lvflip')!==(face<0)){px.classList.toggle('lvflip',face<0);PIXEL.blink(px)}   // blink on turn (B1)
  if(px&&window.PIXEL&&S&&S.napUntil>now()&&OPEN_BED[homeKind()]&&$('#home')){const b=napBed();if(b&&b[0]===x&&b[1]===y){PIXEL.walk(px,false);PIXEL.sleep(px,true);$('#home').classList.add('nestled')}}}   // Cloverkin: curled asleep the moment it reaches the hay nest
function lvIdleDelay(){const fox=GROUND();return ((fox?8:10)+Math.random()*(fox?12:15))*1000*(C.livingSpeed||1)}
function lvClear(){clearInterval(LIVE.timer);LIVE.timer=null;clearTimeout(LIVE.actT);clearTimeout(LIVE.noticeT);document.querySelectorAll('#sc .lvfx').forEach(e=>e.remove());const px=document.querySelector('#cr .px-echo');if(px)px.classList.remove('lvtilt');if(px&&window.PIXEL&&PIXEL.fly)PIXEL.fly(px,false);const c=lvEl();if(c)c.classList.remove('lvmoving')}
function lvMove(to,done,fast){   // wander v1: Howlings walk (<40 px, 1 px/tick) / trot (2, 3 when called over) / pounce up; Wingsongs hop short moves, fly long ones
  lvClear();const [x0,y0]=LIVE.pos||lvDef().wp.stage,[x1,y1]=to,fox=GROUND(),d=Math.hypot(x1-x0,y1-y0),low=lowFx();
  if(d<1){done&&done();return}
  const look=(S.g&&S.g.look)||'',hopUp=fox&&y1<y0-20,gait=!fox?(d<30&&Math.abs(y1-y0)<4?'hop':'fly'):low?'walk':hopUp?'pounce':fast||d>=40?'trot':'walk';
  const sp=!fox?(gait==='hop'?2:(fast?Math.max(3,d/22):3)):low?2:gait==='walk'?(look==='wolf'?.9:1):fast?3:2,n=Math.max(1,Math.ceil(d/sp)),apex=fox?0:Math.min(24,12+d/12);let i=0;
  const c=lvEl(),p=c&&c.querySelector('.px-echo');if(c){c.classList.add('lvmoving');if(!low){c.classList.add('t1-anticipate');setTimeout(()=>c.classList.remove('t1-anticipate'),170)}}
  if(fox){if(p&&PIXEL.walk)PIXEL.walk(p,gait)}else if(gait==='fly'){if(p&&PIXEL.fly)PIXEL.fly(p,true);else setExpr('excited')}
  LIVE.timer=setInterval(()=>{i=Math.min(n,i+1);const t=i/n;let x=x0+(x1-x0)*t,y=y0+(y1-y0)*t;
    if(gait==='fly'||hopUp)y-=4*(hopUp?10:apex)*t*(1-t);                 // flight arc / pounce leap
    else if(gait==='hop'){const hp=(i%4)/4;y-=low?0:4*4*hp*(1-hp);if(p&&!low)p.classList.toggle('hopsq',i%4===0)}   // 4 px hop arcs with a 1-tick squash
    else if(!low&&i<n&&gait==='trot'&&look==='dog')y-=(i>>1)%2;           // dog trot bob
    lvPlace(Math.round(x),Math.round(y),x1<x0?-1:1);
    if(i>=n){clearInterval(LIVE.timer);LIVE.timer=null;if(c)c.classList.remove('lvmoving');if(p){p.classList.remove('hopsq');if(fox&&PIXEL.walk)PIXEL.walk(p,null)}if(!fox&&gait==='fly'&&p&&PIXEL.fly)PIXEL.fly(p,false);if(!fox)setExpr(baseExpr());thoughtSync();done&&done()}},83)}
function lvFx(src,x,y,cls,ms){const sc=$('#sc');if(!sc)return;const e=document.createElement('i');e.className='lvfx '+(cls||'');e.style.cssText=`left:${x}px;top:${y}px;background-image:url(${src})`;sc.appendChild(e);setTimeout(()=>e.remove(),ms||1500)}
function lvDo(name,dur){   // run a behaviour at the current spot for dur ms
  const fox=GROUND(),[x,y]=LIVE.pos,top=y-48;LIVE.act=name;LIVE.log.push(name);const fx=lowFx()?0:1;
  const z=()=>{if(fx)lvFx('px/living/z.png',x+12,top-4,'rise',1500)};
  const A={
    leaf_pounce:()=>{react('excited');for(let k=0;k<(fx?4:1);k++)lvFx(`px/living/leaf_${k%3}.png`,x-20+k*10,y-14,'scatter s'+k,900);LIVE.actT=setTimeout(()=>{react('excited');for(let k=0;k<(fx?3:0);k++)lvFx(`px/living/leaf_${k%3}.png`,x-14+k*10,y-14,'scatter s'+k,900)},1500)},
    sniff:()=>setExpr('curious'),
    trinket:()=>{setExpr('giggling');lvFx('px/living/trinket.png',x+18,y-16,'roll',dur)},
    curl_nap:()=>{let k=0;const turn=setInterval(()=>{const px=document.querySelector('#cr .px-echo');if(px)px.classList.toggle('lvflip');if(++k>=6){clearInterval(turn);if(px)PIXEL.sleep(px,true);else setExpr('sleepy');z();LIVE.zT=setInterval(z,1600)}},166)},
    moon_yip:()=>{const c=FUI().moonCall||'Yip!';setExpr('excited');say(c,'excited');LIVE.actT=setTimeout(()=>say(c,'excited'),1000)},
    sunrise:()=>{setExpr('happy');react('happy');if(fx)lvFx('px/i_sparkle.png',x+16,top,'rise',1200)},
    lullaby:()=>{setExpr('happy');say(window.Dialogue&&Dialogue.speciesCalls?Dialogue.speciesCalls('Hoo…',Dialogue.lookOf(Dialogue.ctx())):'Hoo…','happy');let k=0;LIVE.zT=setInterval(()=>{if(fx||k%3===0)lvFx('px/living/note.png',x+8+(k%3)*8,top+4,'rise',1500);k++},500)},
    stargaze:()=>{setExpr('thinking')},
    nap:()=>{const px=document.querySelector('#cr .px-echo');if(px)PIXEL.sleep(px,true);else setExpr('sleepy');z();LIVE.zT=setInterval(z,1600)},
    read:()=>{setExpr('thinking');if(!GROUND())lvFx('px/i_book.png',x+14,y-18,'',dur)},
    lantern:()=>setExpr('curious'),preen:()=>setExpr('shy'),hop:()=>react('happy'),
    giggle:()=>{setExpr('giggling');react('happy')},peek:()=>setExpr('shy'),think:()=>setExpr('thinking'),warm:()=>setExpr('happy'),excited:()=>{setExpr('excited');react('excited')},
    tilt:()=>{setExpr('curious')}};
  clearInterval(LIVE.zT);(A[name]||(()=>{}))()}
function lvStop(){clearInterval(LIVE.zT);lvClear();LIVE.act=null;const px=document.querySelector('#cr .px-echo');if(px&&px._sleep)PIXEL.wake(px)}
// wake (reverse of falling asleep): the sleep pose backwards, then the turn-around undone (6 flips), then a blink
function wakeUp(px,done){if(!px||!PIXEL.wake){done&&done();return}PIXEL.wake(px,()=>{if(lowFx()){done&&done();return}let k=0;const t=setInterval(()=>{if(!px.isConnected){clearInterval(t);return}px.classList.toggle('lvflip');if(++k>=6){clearInterval(t);PIXEL.blink(px);done&&done()}},166)})}
function lvPick(band,found){const last=(S.lvLast||[]).slice(-2);let opts=lvOptions(band).filter(o=>!last.includes(o.wp+':'+o.act));
  if(found)opts=opts.filter(o=>{const f=SC_FOUND[curScene().from||curScene().id]||{};return LV_FOUND[o.impl]||f[o.wp]||f[o.wp+':'+o.act]});
  if(!opts.length)opts=lvOptions(band);if(!opts.length)return null;
  const mem=(S.memories||[]).slice(-6).join(' ').toLowerCase();const W=opts.flatMap(o=>{let w=1;if(o.impl==='leaf_pounce'&&/lea(f|ves)/.test(mem))w+=2;return Array(w).fill(o)});
  return W[Math.floor(Math.random()*W.length)]}
function lvRemember(k){S.lvLast=[...(S.lvLast||[]),k].slice(-4)}
function lvCanWander(){const b=$('#b');return document.getElementById('feed')&&!document.querySelector('.full,.book,.bondup')&&!ov.innerHTML.trim()&&!(b&&b.style.display!=='none')&&!((S.napUntil||0)>now())&&!window.__bondup&&!S.released}
function lvWander(){const band=tod();const o=lvPick(band);if(!o){LIVE.nextIdle=now()+lvIdleDelay();return}
  const k=o.impl;LIVE.st='wander';lvRemember(o.wp+':'+o.act);$('#sc')&&$('#sc').classList.add('lvaway');
  lvMove(lvSpot(o.wp),()=>{if(window.ENV_HOTSPOTS)ENV_HOTSPOTS.triggerWaypoint(o.wp,document.getElementById('sc'),FID(),curScene().id);lvDo(k,4000+Math.random()*8000);LIVE.actT2=setTimeout(()=>{if(LIVE.st!=='wander')return;lvStop();LIVE.nextIdle=now()+lvIdleDelay();
    if(Math.random()<.4)lvHome()},4000+Math.random()*8000)})}
function lvHome(fast,done){LIVE.st='present';lvStop();lvMove(lvDef().wp.stage,()=>{$('#sc')&&$('#sc').classList.remove('lvaway');setExpr(baseExpr());const px=document.querySelector('#cr .px-echo');if(px)px.classList.remove('lvflip');done&&done()},fast)}
function lvPresent(){   // the child is interacting: come to the stage spot (<= 2 s) and stay
  LIVE.lastTouch=now();LIVE.nextIdle=now()+3000+lvIdleDelay();clearTimeout(LIVE.actT2);
  if(LIVE.st!=='present'||(LIVE.pos&&Math.hypot(LIVE.pos[0]-scWp('stage')[0],LIVE.pos[1]-scWp('stage')[1])>1)){if(LIVE.st==='found')return lvNotice();lvHome(true)}}
function lvFound(firstScene){   // opens mid-activity at a waypoint; notices the child after 1.5 s or the first tap
  const band=tod();let o=null;
  if(band==='morning'&&S.sunriseDay!==new Date(now()).toDateString()){o=lvOptions(band).find(x=>x.impl==='sunrise');if(o)S.sunriseDay=new Date(now()).toDateString()}
  if(!o)o=lvPick(band,true);if(!o){lvPresent();return}
  lvRemember(o.wp+':'+o.act);const sf=SC_FOUND[curScene().from||curScene().id]||{};
  LIVE.foundKey=firstScene?`found_${curScene().id}_first`:(sf[o.wp+':'+o.act]||(o.wp!=='moon_rock'&&sf[o.wp])||LV_FOUND[o.impl]||'hello');
  LIVE.foundKey=(SC_FOUND_FAM[FID()]||{})[LIVE.foundKey]||LIVE.foundKey;
  LIVE.st='found';LIVE.foundAct=o.impl;$('#sc')&&$('#sc').classList.add('lvaway');lvPlace(...scWp(o.wp),1);if(window.ENV_HOTSPOTS)ENV_HOTSPOTS.triggerWaypoint(o.wp,document.getElementById('sc'),FID(),curScene().id);lvDo(o.impl,60000);
  LIVE.noticeT=setTimeout(lvNotice,1500)}
function lvNotice(){if(LIVE.st!=='found')return;clearTimeout(LIVE.noticeT);lvStop();LIVE.st='noticed';
  setExpr('happy');react('happy');const [x,y]=LIVE.pos;if(!lowFx())for(let i=0;i<3;i++)lvFx('px/heart_full.png',x-8+i*8,y-56,'rise',1200);
  talk(B(LIVE.foundKey)||B('hello'),3200);
  setTimeout(()=>{if(LIVE.st==='noticed')lvHome(false)},1600)}
function lvRoutine(band){   // band changed while open: play that band's routine where this scene allows it
  if(!lvCanWander())return;const fox=GROUND();const hm=new Date(now());const mins=hm.getHours()*60+hm.getMinutes();
  const want=band==='evening'?(fox?(mins>=18*60+30?['curl_nap']:['leaf_pounce']):['lantern','stargaze']):band==='night'?(fox?['moon_yip']:['stargaze','lullaby']):band==='morning'?['sunrise']:(fox?['trinket','leaf_pounce']:['nap','preen']);
  const opts=lvOptions(band);const o=opts.find(x=>want.includes(x.impl))||opts[0];if(!o)return;const line=(band==='evening'&&(o.impl==='curl_nap'||!fox))?'routine_sunset':null;
  LIVE.st='wander';lvRemember(o.wp+':'+o.act);$('#sc')&&$('#sc').classList.add('lvaway');lvMove(lvSpot(o.wp),()=>{if(window.ENV_HOTSPOTS)ENV_HOTSPOTS.triggerWaypoint(o.wp,document.getElementById('sc'),FID(),curScene().id);lvDo(o.impl,8000);if(line)talk(B(line),3000);LIVE.actT2=setTimeout(()=>{if(LIVE.st==='wander'){lvStop();LIVE.nextIdle=now()+lvIdleDelay()}},8000)})}
// any modal (cards, bond-up, postcards, Memory Book, How am I?, picker, Our places, list): pause wandering and hide the away sprite
function lvModal(){const sc=document.getElementById('sc');if(!sc)return false;const m=!!document.querySelector('.full,.book,.panel,.bondup');if(m){const t=document.getElementById('toast');if(t)t.classList.remove('on')}
  if(m){if(LIVE.timer){clearInterval(LIVE.timer);LIVE.timer=null}if(LIVE.st==='wander'){lvStop();LIVE.st='paused'}sc.classList.add('lvmodal');return true}
  sc.classList.remove('lvmodal');if(LIVE.st==='paused'){LIVE.st='present';lvHome()}return false}
function lvTick(){if(!S||!S.kind||!document.getElementById('cr')||!document.getElementById('feed'))return;
  if(lvModal())return;
  if(!LIVE.pos)lvPlace(...lvDef().wp.stage);
  const band=tod();if(LIVE.band&&band!==LIVE.band){LIVE.band=band;lvRoutine(band);return}LIVE.band=band;
  if(ov.innerHTML.trim()&&LIVE.st!=='present'&&LIVE.st!=='found')return lvPresent();   // a conversation started: come over
  if(LIVE.st==='present'&&!LIVE.timer&&now()>LIVE.nextIdle&&now()-LIVE.lastTouch>3000&&lvCanWander())lvWander()}
function lvStart(found,firstScene){LIVE.pos=null;LIVE.st='present';LIVE.band=tod();LIVE.lastTouch=now();LIVE.nextIdle=now()+lvIdleDelay();lvStop();
  lvPlace(...lvDef().wp.stage,1);
  if(found)lvFound(firstScene);
  clearInterval(LIVE.tickT);LIVE.tickT=setInterval(lvTick,500);
  const scr=SCR();if(!scr._lv){scr._lv=1;scr.addEventListener('pointerdown',e=>{if(!S||!document.getElementById('feed'))return;if(e.target.closest('.dock,#cr,.choices,#b,.thought'))lvPresent();else if(e.target.closest('.env-spot[data-spot-id="tw_wild_den_bellvine"]'))return;else if(LIVE.st==='found')lvNotice()},true)}}   // the den bell-vine is vine-only (never calls the Echo)

function denOn(){return S.parallaxDen!==false&&!lowFx()}   // H6: 5-layer den on by default (Grown-Ups can turn it off; lowFx keeps the flat scene)
function lowFx(){return !!(S&&S.lowfx)||!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)}
function bondTarget(){return S.bond>=500?5:PIXEL.stageFromBond(S.bond)}
// ---------- Cohesion P3: "Our song", the song the child and the Echo grow together (audible at every song stage) ----------
// Stage 1: the family's starter phrase (its motif). Stage 2: + 1 saved / found tune (or the family's 2nd tune if none yet).
// Stage 3: + up to 2 tunes, with a light harmony. Stage 4: + up to 3 tunes, with a warm backing pulse. Stage 5: the child's own tunes
// + the family finale cadence (the motif ends on do). Saved tunes ("My tunes") come first, newest first, then found tunes.
const OS_MOTIF={slyte:[[5,0,6],[6,0,6],[5,0,12],[2,0,12]],whimber:[[5,0,12],[3,0,12],[2,0,12],[1,0,24]],twitchel:[[3,0,12],[5,0,6],[6,0,6],[5,0,12]],
  cloverkin:[[1,0,6],[3,0,6],[5,0,12],[6,0,6],[5,0,18]],tidelings:[[1,0,6],[2,0,6],[3,0,6],[5,0,12],[6,0,6],[5,0,18]],glimmerlings:[[1,0,6],[2,0,6],[3,0,6],[5,0,12],[6,0,6],[5,0,18]]};   // music/motif.json (approved family motifs)
const OS_BPM=96;
function ourSongStage(){return Math.max(1,Math.min(5,bondTarget()))}
function ourSongTunes(){if(!window.SongJar)return [];const j=SongJar.load(),seen=new Set(),out=[];
  const add=(t,kind)=>{if(!t||!Array.isArray(t.steps)||t.steps.length<2)return;const k=t.steps.join(',');if(seen.has(k))return;seen.add(k);out.push({id:t.id,title:t.title,steps:t.steps.slice(0,8),kind})};
  (j.myTunes||[]).forEach(t=>add(t,'saved'));(j.phrases||[]).slice().reverse().forEach(t=>add(t,'found'));return out}
function ourSongPlan(stage,fam){stage=Math.max(1,Math.min(5,stage||1));fam=OS_MOTIF[fam]?fam:'slyte';
  const motif=OS_MOTIF[fam].map(x=>[x[0]-1+7*(x[1]||0),x[2]]),mine=ourSongTunes(),pool=(window.SongJar&&SongJar.phrasesFor)?SongJar.phrasesFor(fam):[];
  const want=Math.min(3,stage-1),tunes=[];   // up to 3 of the child's tunes
  for(let i=0;i<want;i++){if(mine[i])tunes.push(mine[i]);else if(pool.length){const p=pool[(i+1)%pool.length];tunes.push({id:p.id,title:p.title,steps:p.steps.slice(),kind:'family'})}}
  const ev=[];let t=0;const beat=60000/OS_BPM,parts=[];
  const put=(s,ms,vol,harm)=>{ev.push({t,s,vol});if(harm&&s-2>=-3)ev.push({t,s:s-2,vol:vol*.45});t+=ms};
  parts.push('motif');motif.forEach(([s,tk])=>put(s,tk/24*beat*1.15,.8,false));t+=beat*.5;
  tunes.forEach(tn=>{parts.push(tn.id||tn.title);const harm=stage>=3;tn.steps.forEach(s=>put(s,beat*.5,.78,harm));t+=beat*.5});
  if(stage>=5){parts.push('finale');[[4,12],[2,12],[0,24]].forEach(([s,tk])=>put(s,tk/24*beat*1.15,.8,true))}
  const ms=t+400,pulses=[];
  if(stage>=4){for(let p=0;p<t;p+=beat)pulses.push(p)}   // warm backing pulse: a soft low do on every beat
  return {stage,name:(window.BondUp&&BondUp.NAMES[stage])||'Our song',fam,parts,tunes:tunes.map(x=>({id:x.id,title:x.title,kind:x.kind})),own:mine.length,ev,pulses,ms:Math.round(ms)}}
let OS_T=[];
function ourSongStop(){OS_T.forEach(clearTimeout);OS_T=[]}
function ourSongPlay(stage,o){o=o||{};if(!window.EchoBack||S&&S.music===false)return null;const fam=o.fam||FID(),P=ourSongPlan(stage||ourSongStage(),fam),d=o.delay||0;
  ourSongStop();
  P.ev.forEach(e=>OS_T.push(setTimeout(()=>{try{EchoBack.playNote(fam,e.s,{vol:e.vol})}catch(x){}},d+e.t)));
  P.pulses.forEach(p=>OS_T.push(setTimeout(()=>{try{EchoBack.playNote(fam,0,{vol:.2})}catch(x){}},d+p)));
  window.__oursong={stage:P.stage,name:P.name,parts:P.parts,tunes:P.tunes,notes:P.ev.length,pulses:P.pulses.length,ms:P.ms,at:performance.now(),where:o.where||''};
  return P}
function maybeBondUp(){
  if(!S||!S.kind||S.released||S.releasePath||!window.BondUp||!document.getElementById('feed')||document.querySelector('.full,.book,.bondup')||ov.innerHTML.trim())return false;
  if(S.bondShown==null)S.bondShown=PIXEL.stageFromBond(S.bond);
  if((S.napUntil||0)>now()||bondTarget()<=S.bondShown)return false;
  playBondUp(S.bondShown,S.bondShown+1,true);return true}
// The celebration world is 180x320 and sits on the bottom rows of the screen (the scene is bottom-aligned above the dock, the same on a plain 180x320 screen where this is 0)
function bondOy(scr){const R=scr.getBoundingClientRect();return Math.max(0,R.height/(R.width/180)-320)}
function bondBg(){   // freeze the Home scene (background layers + props, without the Echo) onto a 180x320 canvas
  const c=document.createElement('canvas');c.width=180;c.height=320;const k=c.getContext('2d');k.imageSmoothingEnabled=false;
  const scr=SCR(),R=scr.getBoundingClientRect(),z=R.width/180,oy=bondOy(scr);   // the celebration world is 180x320 and starts oy rows down a taller screen
  const els=[scr.querySelector('#sc'),...scr.querySelectorAll('#sc .bg,#sc .pxpath')].filter(Boolean);
  const jobs=[];els.forEach(el=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el);if(!r.width||!r.height)return;   // hidden layers (scene art replaces .bg)
    if(el.id==='sc'&&el.classList.contains('pxscene')){const u=(cs.backgroundImage.match(/url\("?([^")]+)"?\)/)||[])[1];if(u)jobs.push({u,x:(r.left-R.left)/z,y:(r.bottom-R.top)/z-320-oy,w:180,h:320});return}if(cs.backgroundColor&&cs.backgroundColor!=='rgba(0, 0, 0, 0)'){k.fillStyle=cs.backgroundColor;k.fillRect((r.left-R.left)/z,(r.top-R.top)/z-oy,r.width/z,r.height/z)}
    const urls=[...cs.backgroundImage.matchAll(/url\("?([^")]+)"?\)/g)].map(m=>m[1]).reverse();urls.forEach(u=>jobs.push({u,x:(r.left-R.left)/z,y:(r.top-R.top)/z-oy,w:r.width/z,h:r.height/z}))});
  return Promise.all(jobs.map(j=>new Promise(res=>{const im=new Image();im.onload=()=>res([j,im]);im.onerror=()=>res(null);im.src=j.u}))).then(L=>{
    if(window.DEN&&DEN.compositeBack){const w=scr.querySelector('#sc .den-wrap,#sc .room-wrap'),wr=w&&w.getBoundingClientRect();DEN.compositeBack(k,scr.querySelector('#sc'),wr?{x:(wr.left-R.left)/z,y:(wr.top-R.top)/z-oy}:null)}
    L.forEach(x=>{if(!x)return;const [j,im]=x;k.drawImage(im,Math.round(j.x),Math.round(j.y),Math.min(im.width,Math.round(j.w))||im.width,Math.min(im.height,Math.round(j.h))||im.height)});
    // On tall phones the den art ends above the dock strip, and the live Home fills below it with the bleed. The frozen copy has no bleed, so those bottom rows were
    // transparent and showed the dark page colour under the celebration. Carry the ground on down: ping-pong over its last rows (texture, no streaks).
    const D=k.getImageData(0,0,180,320).data;let B=-1;for(let y=319;y>=0&&B<0;y--){let n=0;for(let x=0;x<180;x++)if(D[(y*180+x)*4+3])n++;if(n>=90)B=y}
    if(B>=0&&B<319){const band=Math.min(12,B+1);for(let y=B+1,i=0;y<320;y++,i++){const q=i%(2*band);k.drawImage(c,0,B-(q<band?q:2*band-1-q),180,1,0,y,180,1)}}
    return c})}
function playBondUp(from,to,live,done){
  const scr=SCR(),cr=document.querySelector('#cr .px-echo')||document.querySelector('.px-echo');if(!cr){done&&done();return}
  const R=scr.getBoundingClientRect(),z=R.width/180,r=cr.getBoundingClientRect(),echo={x:Math.round((r.left-R.left)/z),y:Math.round((r.top-R.top)/z-bondOy(scr))};   // relative to the celebration world
  const sheet=new Image();sheet.src=PIXEL.sheet(SPR(),S.g);
  const line=B('bond_up_'+to)||{text:'…'};const lineObj=typeof line==='string'?{text:line}:line;
  const tt=B('bond_up_title'),titleObj=typeof tt==='string'?{text:tt}:(tt||{text:'Our song grew!'});   // A3: Cole's bond_up_title lines (empty text = wordless cheer)
  if(live){S.bondShown=to;(S.bondMoments=S.bondMoments||[]).push({from,to,day:S.days});save()}   // the bond and the Memory Book entry are saved even if skipped
  clearTimeout(talk.t);const b=$('#b');if(b)b.style.display='none';
  Promise.all([bondBg(),new Promise(res=>{if(sheet.complete)res();else{sheet.onload=res;sheet.onerror=res}})]).then(([bg])=>{
    cr.style.visibility='hidden';if(window.Music)Music.duck(true);const pre=SFXm(FAMD().music.bondup_sting,{vol:.9});
    let growEnd=0;{const st=window.Sound&&Sound.dur&&Sound.dur(FAMD().music.bondup_sting),dl=pre+Math.max(1500,Math.round((st||4.3)*1000)-150),gr=ourSongPlay(to,{delay:dl,where:'bondup'});if(gr&&window.DialogueEngine)DialogueEngine.noteEvent(S,'song_grew',now());   // Cohesion P3: the new stage's stitched "Our song" (the child's own tunes)   // step 3: after the sting, the growing song
      if(gr){growEnd=performance.now()+dl+gr.ms+300;window.__growsong={id:gr.id,stage:to,full:gr.full,phrases:gr.phrases,ms:gr.ms,delay:dl}}else window.__growsong=null}
    const gl=glowNow(),gpal=cr.dataset.pal;window.__bondup=BondUp.play({parent:scr,sheet,bg,echo,from,to,aura:c=>PIXEL.aura(sheet,c*48,0,gl,gpal,{seed:S.g.seed}),line:lineObj,title:titleObj,chirp:()=>{try{window.Chirp&&Chirp.play('*',S.kind)}catch(e){}},lowfx:lowFx(),short:!!S.shortBondUp,fam:FID(),seed:(S.g.seed||1)*7+to,pal:gpal,hear:()=>ourSongPlay(to,{where:'replay'}),
      onTitle:t=>{window.__butitle=t},
      onLine:o=>{say(o.text,o.expr);if(o.react)setTimeout(()=>react(o.react),50)},
      onDone:()=>{window.__bondup=null;{const t=window.__butitle;if(t&&t.gesture&&window.Alive&&Alive.act)setTimeout(()=>{try{Alive.act(t.gesture)}catch(e){}},400)}   // the title's gesture plays after the scene
        if(window.Music){const w=Math.max(0,growEnd-performance.now());if(w)setTimeout(()=>Music.duck(false),w);else Music.duck(false)}cr.style.visibility='';if(live&&!document.getElementById('gs')){renderBadge();SFX('bond_meter_tick');home();if(to>=3&&to<=5)setTimeout(()=>{if(document.getElementById('feed')&&!document.querySelector('.full,.bondup')){const px=document.querySelector('#cr .px-echo');if(px){px.classList.add('fwglance');setTimeout(()=>px.classList.remove('fwglance'),1200)}talk(B('bondup_after_'+to),3600)}},2000)}done&&done()}})})}
// H13: young-reader pacing (same formula as Dialogue.readMs) + tap the bubble to advance/dismiss (450 ms accidental-tap guard)
function readMs(t){const n=typeof t==='string'?t.length:((t&&t.text)||'').length,f={'5-6':1.35,'7-8':1.15,'9-10':1.0}[(S&&S.ageBand)||'7-8']||1.15;return Math.round(Math.max(6500,n*120)*f)}
function bubTap(){const b=$('#b');if(!b||b.style.display==='none')return false;if(now()-(talk.at||0)<450)return false;
  if(window.Dialogue&&Dialogue.waiting&&Dialogue.waiting()){Dialogue.advance();return true}
  if(talk.long)return false;clearTimeout(talk.t);b.style.display='none';b.classList.remove('tapnext');if(S&&S.kind&&$('#cr'))setExpr(baseExpr());return true}
function bubArm(b){if(!b||b._tapArmed)return;b._tapArmed=1;b.addEventListener('click',e=>{if(bubTap()){e.stopPropagation();e.preventDefault()}})}
// H13 (PM): mini-game IN-GAME callouts (dig_row, tower_perfect, eib_same ...) are exempt from reading pace: >= GAME_CALL_MIN,
// never block play (the bubble lets taps through to the game) and a tap on the bubble still dismisses it. Pre-game
// instructions (*_start, eib_hello) and end-of-round summaries (*_end, *_best, *_done, game_end, eib_five ...) keep full pace.
const GAME_CALL_MIN=2500,GAME_PFX=/^(dig|catch|tower|stack|run|pairs|lines|clean|eib|melody|memory)_/,GAME_FULL=/_(start|intro|how|rules|hello|ready|end|end_best|best|done|summary|five|rest|rest_ears|round_end|result)$/;
function callKind(o){const k=(o&&o.key)||'';return k==='game_end'?'full':!GAME_PFX.test(k)?'talk':GAME_FULL.test(k)?'full':'call'}
function bubMs(o,ms){return callKind(o)==='call'?Math.max(GAME_CALL_MIN,ms||0):Math.max(ms||0,readMs(o))}
function gcDismiss(e){const b=$('#b');if(!b||!b.classList.contains('gamecall')||b.style.display==='none')return document.removeEventListener('pointerdown',gcDismiss,true);
  const r=b.getBoundingClientRect();if(e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom&&now()-(talk.at||0)>=250){clearTimeout(talk.t);b.style.display='none';b.classList.remove('tapnext','gamecall');document.removeEventListener('pointerdown',gcDismiss,true)}}   // passive: never stops the game's own tap
function talk(t,ms){const b=$('#b');if(!b||!t)return;bubArm(b);let o=typeof t==='string'?{text:t}:t;if(o.expr)setExpr(o.expr);if(o.react)react(o.react);
  if(!o.text){if(o.gesture&&window.Alive)Alive.act(o.gesture);return}   // P5 act-out only: no bubble, the gesture plays
  if(window.Alive)Alive.onTalk(o);   // D1 say-do + B1 slow blink on love lines
  b.style.display='block';b.textContent=o.text;b.classList.toggle('soft',o.voice==='soft');if(o.caption){const c=document.createElement('small');c.className='cap';c.textContent=o.caption;b.appendChild(c)}b.style.animation='none';void b.offsetWidth;b.style.animation='';bubSync();if(!o.quiet)say(o.text,o.expr,o.voice==='soft');clearTimeout(talk.t);   // quiet: bubble only, no Echo chirp (Harmonies keeps its notes clear)
  talk.at=now();talk.long=!!(ms&&ms>=60000);b.classList.add('tapnext');if(window.Dialogue)Dialogue.band=(S&&S.ageBand)||'7-8';
  {const gc=!talk.long&&callKind(o)==='call';b.classList.toggle('gamecall',gc);if(gc)document.addEventListener('pointerdown',gcDismiss,true)}
  talk.t=setTimeout(()=>{if(b){b.style.display='none';b.classList.remove('tapnext','gamecall')}if(o.expr&&S&&S.kind&&$('#cr'))setExpr(baseExpr())},talk.long?ms:bubMs(o,ms))}
function baseExpr(){const m=mood();return m==='sleep'?'sleepy':m==='happy'?'happy':'neutral'}
function hop(){react('happy')}
function asleep(){if(S.napUntil>now()){toast('Shh… napping');return true}}
// PM (Oct 25, Kai): reply chips / food chips sit over the bottom of the scene. While they are open, lift the home scene (it slides under
// the top bar) just enough that the Echo's feet, the home prop and a strip of lawn below them stay visible above the chips (never floating
// over a chip panel). Measured live, so 2-4 chips, wrapped labels and a walking Echo all work. Off again when the chips close.
const CHIP_LAWN=12,CHIP_LIFT_MAX=96;
function chipLift(){const sc=document.getElementById('sc'),scr=document.getElementById('screen');if(!sc||!scr||!sc.classList.contains('pxscene'))return 0;
  const ch=ov.querySelector('.choices'),cur=+sc.dataset.lift||0;let d=0;
  if(ch&&ch.offsetHeight){   // layout boxes only (no transforms: the lift itself, the chips' slide-in, the Echo's bob never feed back)
    const SR=scr.getBoundingClientRect(),k=SR.width/180||1,offY=(e,stop)=>{let y=0;while(e&&e!==stop){y+=e.offsetTop;e=e.offsetParent}return y};
    const vis=(ov.getBoundingClientRect().top-SR.top)/k-offY(sc,scr);let g=0;
    sc.querySelectorAll('#cr,#home').forEach(e=>{if(e.style.visibility==='hidden'||!e.offsetWidth)return;g=Math.max(g,offY(e,sc)+e.offsetHeight)});
    if(g)d=Math.max(0,Math.min(CHIP_LIFT_MAX,Math.ceil(g+CHIP_LAWN-vis)))}
  if(d!==cur){sc.dataset.lift=d;sc.style.setProperty('--chip-lift',(-d)+'px');sc.classList.toggle('chiplift',d>0)}return d}
try{new MutationObserver(()=>chipLift()).observe(ov,{childList:true,subtree:true});setInterval(()=>{if(ov.querySelector('.choices'))chipLift()},400)}catch(e){}
// one-tap reply choices (S9): readout may play, the same tap selects. No armed/confirm state.
const PICK_DRAG=10;
function pickTap(el,hear,choose){
  if(!el||el._pickWired)return;el._pickWired=1;let pt=null,drag=0,done=0;
  el.addEventListener('pointerdown',e=>{pt={x:e.clientX,y:e.clientY};drag=0});
  el.addEventListener('pointermove',e=>{if(!pt)return;if(Math.hypot(e.clientX-pt.x,e.clientY-pt.y)>PICK_DRAG)drag=1});
  el.addEventListener('pointerup',()=>{pt=null});el.addEventListener('pointercancel',()=>{pt=null;drag=0});
  el.onclick=()=>{if(done||drag){drag=0;return}done=1;SFX('ui_tap');if(hear)hear();choose()}}
function choices(list,cb,opts){
  opts=opts||{};ov.innerHTML=`<div class="choices">${list.map((c,i)=>`<button class="btn" data-i="${i}">${PI(c[0],c[2])}<span class="lbl">${c[1]}</span></button>`).join('')}<div class="hint">${U('ui_pick_hint')||'Tap to choose'}</div></div>`;
  ov.querySelectorAll('button').forEach(b=>pickTap(b,()=>{const i=+b.dataset.i;opts.onTap&&opts.onTap(i);say(list[i][1])},()=>{const i=+b.dataset.i;ov.innerHTML='';cb(i)}));
  chDismiss(ov.querySelector('.choices'),opts.onDismiss);
}
// a tap anywhere outside an open choice list closes it (play, feed, hug, talk ...); that tap does nothing else (no scene tap, no button)
function chDismiss(el,onDismiss){if(!el)return;let swallow=false;
  const down=e=>{if(!el.isConnected)return off();if(el.contains(e.target))return;if(e.target.closest&&e.target.closest('.msn'))return;   // Dec 29: a tap on a listening card / ask is for that card, not a dismissal
    e.stopPropagation();e.preventDefault();swallow=true;off();document.addEventListener('click',eat,true);setTimeout(()=>document.removeEventListener('click',eat,true),600);
    if(ov.contains(el))ov.innerHTML='';onDismiss&&onDismiss()};
  const eat=e=>{if(!swallow)return;swallow=false;e.stopPropagation();e.preventDefault();document.removeEventListener('click',eat,true)};
  const off=()=>document.removeEventListener('pointerdown',down,true);setTimeout(()=>document.addEventListener('pointerdown',down,true),0)}
// H1 need-aware selection (aliveness/selection/need_select.js). Weather (H9 final): lines tagged w_<state> play only when
// the Echo's own seasonal weather (window.WEATHER) matches; snow/frost season vars stay Dec-Feb by device month.
function snowSeason(){const m=new Date(now()).getMonth();return m===11||m<=1}
function seasonVars(){const v=S.vars||(S.vars={});v.season=snowSeason()?'snow':'none';return v}   // Batch F: snow/frost lines are gated by cond.var.season
function needCtx(){return {needs:S.needs,species:CID(),band:tod(),weather:wxNow()||'clear'}}
function needLine(){if(!window.NeedSelect)return B('ambient');const r=NeedSelect.slot(needCtx());return (r&&r.line)||B('ambient')}
function needInit(){if(!window.NeedSelect)return;const sp=CID();NeedSelect.now=now;NeedSelect.tags=(window.NEED_TAGS||{})[sp]||{barks:{},convs:{}};
  if(!needInit.done){needInit.done=1;NeedSelect.session();
    const ok=v=>{const tg=NeedSelect.tags.convs[v.id]||[],wx=wxNow();return !tg.some(t=>t.startsWith('w_')&&t!=='w_'+wx)};   // weather chats follow the Echo's weather
    const pc=NeedSelect.pickConversation;NeedSelect.pickConversation=ctx=>{const D=Dialogue,el=D.eligible;D.eligible=(tr,f)=>el(tr,v=>ok(v)&&(!f||f(v)));try{return pc(ctx)}finally{D.eligible=el}}}
  }
function maybeChat(){
  const n=S.needs;
  if(fwCalm())return;
  if(sess.chats>=obMaxConv()||Math.random()<.35)return;
  if(!sess.cb&&Math.random()<.3){const cb=callbackLine();if(cb){sess.cb=1;fwTick('memory');sess.chats++;return setTimeout(function startCallback(){if(document.getElementById('feed')&&!document.querySelector('.full')&&!(S.napUntil>now())){if(ov.querySelector('.choices')){setTimeout(startCallback,300);return}talk(cb)}},1800)}}
  const conv=window.NeedSelect?NeedSelect.pickConversation(needCtx()):Dialogue.pickConversation('idle'); if(!conv)return; sess.chats++;
  // Let the child finish choosing from an open menu before starting a delayed conversation.
  setTimeout(function startChat(){
    if(!document.getElementById('feed')||document.querySelector('.full'))return;
    if(ov.querySelector('.choices')){setTimeout(startChat,300);return}
    runConv(conv)
  },1800);
}
function initDialogue(){needInit();Dialogue.now=now;S.dlg=S.dlg||{};Dialogue.mem=S.dlg;Dialogue.cfg.carryOnMs=C.carryOnSeconds*1000;Dialogue.setPersona(S.g.seed,(S.origin&&S.origin.animal)||(S.g&&S.g.look));Dialogue.prune()}   // Cole H14: lookPetPhrases by look
function runConv(conv,done,depth){depth=depth||0;if(typeof conv==='string')conv=Dialogue.lib.conversations.find(c=>c.id===conv);if(!conv||S.napUntil>now())return done&&done();   // Nov 3 (LIST #3): a sleeping Echo starts no talk (a chat queued before "Bye for now" / Rest)
  Dialogue.run(conv,{sing:()=>{if(window.MusicFX&&MusicFX.sing)MusicFX.sing(FID())},cancelChoices:()=>{ov.innerHTML=''},tangent:()=>B('tangent'),tangentRate:0.10+0.20*Math.max(0,Math.min(1,((S.g.playful||.75)-.5)/.5)),say:(l,ms)=>{if(!document.getElementById('gs')&&!(S.napUntil>now()))talk(l,ms)},menuOpen:()=>!!(document.getElementById('feed')&&(ov.querySelector('.choices:not(.talkchoices)')||ov.querySelector('.sjwrap'))),choose:(list,cb,o)=>{if(!document.getElementById('gs')&&!(S.napUntil>now())){choices(list,cb,o);ov.querySelector('.choices').classList.add('talkchoices')}},   // a game opened mid-talk: the talk just ends
    setVar:(k,v)=>{(S.vars=S.vars||{})[k]=v;save()},
    remember:(t,tag)=>remember(t,tag),bond:n=>addBond(n,false,'choice'),react:k=>react(k),seen:id=>{(S.seen=S.seen||[]).push(id);save()}},(info)=>{addBond(0,false,'reply');save();
    // drift to a linked topic or lose the thought (Overhaul B7); session limit still applies
    const onHome=()=>document.getElementById('feed')&&!document.querySelector('.full');
    const nx=info&&info.carriedOn?null:Dialogue.afterConversation(conv,depth);
    if(nx&&nx.type==='lost'&&onHome()){talk(nx.line);sess.lost=(sess.lost||0)+1}
    else if(nx&&nx.type==='drift'&&sess.chats<obMaxConv()&&onHome()){sess.chats++;sess.drift=(sess.drift||0)+1;talk(nx.line);
      return setTimeout(function startDrift(){if(!onHome())return;if(ov.querySelector('.choices')){setTimeout(startDrift,300);return}runConv(nx.conv,done,depth+1)},readMs(nx.line))}
    done&&done()},depth);
}
// F2: bigger food list (foods.js from aliveness/foods.json), seeded likes and gentle dislikes. F1: the food arrives and is eaten.
function fhash(str){let h=2166136261;for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function foodList(){return ((window.FOODS||{})[CID()])||[]}
function foodLabel(f){return f.emoji+' '+f.name}
function foodTaste(f){const favName=(S.g.fav||'').split(' ').slice(1).join(' ');if(f.name===favName||foodLabel(f)===S.g.fav)return 'favorite';
  const r=fhash((S.g.seed||1)+':'+f.id)%100;
  if(f.taste==='not_for_me')return r<34?'not_for_me':'okay';                 // ~2 of 6 not-for-me foods per Echo; the rest are just okay
  if(f.taste==='like')return r<15?'love':'like';                              // a couple of surprise loves
  if(f.taste==='favorite_pool')return 'like';return f.taste}
function foodByLabel(l){return foodList().find(f=>foodLabel(f)===l)||foodList().find(f=>f.name===(l||'').split(' ').slice(1).join(' '))}
function foodMenu(){const L=foodList(),tried=new Set(S.foods),pick=a=>a.length?a[Math.floor(Math.random()*a.length)]:null;
  const fav=L.find(f=>foodTaste(f)==='favorite')||L[0];const loved=L.filter(f=>['love','favorite'].includes(foodTaste(f))&&tried.has(foodLabel(f)));
  const a=Math.random()<.5||!loved.length?fav:pick(loved);
  const b=pick(L.filter(f=>f!==a&&['like','okay'].includes(foodTaste(f))&&tried.has(foodLabel(f))))||pick(L.filter(f=>f!==a&&['like','okay','love'].includes(foodTaste(f))));
  sess.dmenu=(sess.dmenu||0)+1;const dOK=!sess.lastDislikeMenu||sess.dmenu-sess.lastDislikeMenu>=4;   // at most 1 possible dislike, at most 1 dislike menu in 4
  let fresh=L.filter(f=>f!==a&&f!==b&&!tried.has(foodLabel(f)));if(!dOK)fresh=fresh.filter(f=>foodTaste(f)!=='not_for_me');
  const c=pick(fresh)||pick(L.filter(f=>f!==a&&f!==b&&foodTaste(f)!=='not_for_me'));if(c&&foodTaste(c)==='not_for_me')sess.lastDislikeMenu=sess.dmenu;
  return [a,b,c].filter(Boolean).sort(()=>Math.random()-.5)}
function foodIcon(f){return `<i class="pxi" data-icon="${f.icon.slice(2)}" style="background-image:url(px/${f.icon}.png)"></i>`}
function fwSnackOpen(){const f=fw();return fwShowPath()&&Array.isArray(f.list)&&f.list.some(x=>x.id==='food'&&!x.done)}   // Cohesion P4: a farewell snack still to share is never blocked by a full tummy
function feed(){
  if(asleep())return;
  if(!fwSnackOpen()&&!NeedsV2.wants(S.needs,'food',sess.wantShown)&&(S.needs.food>=NeedsV2.full||sess.feeds>=C.sessionLimits.feeds))return talk(B('feed_full_play'));   // Nov 3 (LIST #2): a hungry Echo (the bubble's own rule) always eats   // E7: full politely declines, no bond, and says why   // needs v2: full (>= 90) politely declines, no bond
  if(!foodList().length)return feedOld();
  const pool=foodMenu();if(fwSnackOpen()){const fav=foodList().find(f=>foodTaste(f)==='favorite');if(fav&&!pool.includes(fav))pool[0]=fav}   // Cohesion P4: the farewell snack is always on the menu
  ov.innerHTML=`<div class="choices">${pool.map((f,i)=>`<button class="btn" data-i="${i}">${foodIcon(f)}<span class="lbl">${f.name}</span></button>`).join('')}<div class="hint">Tap a food to feed</div></div>`;
  chDismiss(ov.querySelector('.choices')); ov.querySelectorAll('button').forEach(b=>b.onclick=()=>{ov.innerHTML='';const f=pool[+b.dataset.i],tier=foodTaste(f),T=FOODS.tiers[tier],lbl=foodLabel(f),fav=tier==='favorite',first=!S.foods.includes(lbl);sess.feeds++;
    if(window.NeedSelect){NeedSelect.pressures(S.needs,CID(),tod());needMet('hungry')}
    S.needs.food=clamp(S.needs.food+T.food);if(first)S.foods.push(lbl);tasteNote(lbl);(S.foodTiers=S.foodTiers||{})[lbl]=tier;   // a disliked food still restores +15
    addBond(0,false,fav?'feedFav':'feed');SFX('care_feed_eat');if(fav)fwTick('food');save();
    if(fav&&!(S.memTags||[]).includes('favfood'))remember(`You found my favorite food: ${lbl}`,'favfood');
    if(tier==='not_for_me'&&first)remember(FOODS.tiers.not_for_me.memory.replace('{food}',f.name),'food_'+f.id);
    const line=()=>{const own=Dialogue.bark('food_'+f.id);talk(fav?B('fed_fav'):tier==='not_for_me'?(own||B('fed')):(Math.random()<.6&&own)||B('fed'))};
    if(window.Alive)Alive.food(f,tier,()=>{if(document.getElementById('feed'))line();maybeChat()});else{hop();setExpr('eating');line();maybeChat()}});
}
function feedOld(){const e=E();
  const pool=[...e.foods].sort(()=>Math.random()-.5).slice(0,2); if(!pool.includes(S.g.fav))pool[0]=S.g.fav; pool.push(e.neutral[0]); pool.sort(()=>Math.random()-.5);
  ov.innerHTML=`<div class="choices">${pool.map((f,i)=>`<button class="btn" data-i="${i}">${PI(f.split(' ')[0])}<span class="lbl">${f.split(' ').slice(1).join(' ')}</span></button>`).join('')}<div class="hint">Tap a food to feed</div></div>`;
  chDismiss(ov.querySelector('.choices')); ov.querySelectorAll('button').forEach(b=>b.onclick=()=>{ov.innerHTML='';const f=pool[+b.dataset.i],fav=f===S.g.fav;sess.feeds++;
    S.needs.food=clamp(S.needs.food+(fav?C.restore.foodFav:C.restore.food));if(!S.foods.includes(f))S.foods.push(f);tasteNote(f);
    addBond(0,false,fav?'feedFav':'feed');SFX('care_feed_eat');hop();setExpr('eating');setTimeout(()=>talk(B(fav?'fed_fav':'fed')),fav?900:0);if(fav)fwTick('food');if(fav&&!(S.memTags||[]).includes('favfood'))remember(`You found my favorite food: ${f}`,'favfood');save();maybeChat()});
}
function comfort(){   // affection v2: 3 of 10 kind things (affPick); closing costs nothing
  if(asleep())return;const fam=CID(),alt=GROUND()?'slyte':'whimber',opts=affPick(S,C.affection,Math.random),ic=o=>typeof o.icon==='string'?o.icon:(o.icon[fam]||o.icon[alt]);save();
  choices(opts.map(o=>[ic(o),o.label[fam]||o.label[alt],null]),i=>affDo(opts[i].id));
}
function affDo(id){if(id==='pet')return pet();if(id==='hug')return hug();if(id==='sit')return sitTogether();if(id==='hum')return humSong();kind(id)}
// H17: "Hum a song" really hums: the starred Songbook / Echo It Back song on the family voice, else MusicFX.sing; sing pose + floating notes
function humSong(){if(asleep())return;kind('hum',true);let song=null;
  try{const SB=window.EchoBack&&EchoBack.Songbook,sb=SB&&SB.load();const st=sb&&sb.star!=null&&(sb.songs||[]).find(x=>x.id===sb.star);if(st&&st.song)song=st.song;if(!song){const es=S.eibSongs||{},k=Object.keys(es).pop();if(k&&es[k])song=es[k].song||es[k]}}catch(e){}
  let played=false;try{if(song&&window.EchoBack&&EchoBack.playSong){if(EchoBack.playSong(FID(),song))played='song'}}catch(e){}
  if(!played)try{if(window.MusicFX&&MusicFX.sing){MusicFX.sing(FID());played='sing'}}catch(e){}
  react('sing');try{window.Alive&&Alive.act&&Alive.act('sing')}catch(e){}humNotes();humSong.last=played||'none';return played}
function humNotes(){const sc=$('#sc'),pe=$('#cr .px-echo');if(!sc||lowFx())return;const R=sc.getBoundingClientRect(),z=R.width/180||1,r=pe?pe.getBoundingClientRect():null;
  const x0=r?Math.round((r.left-R.left)/z+24):90,y0=r?Math.round((r.top-R.top)/z):200;
  for(let i=0;i<5;i++)setTimeout(()=>{const n=document.createElement('i');n.className='env-note humnote';n.textContent=i%2?'♫':'♪';n.style.left=(x0-10+Math.round(Math.random()*20))+'px';n.style.top=(y0-4)+'px';sc.appendChild(n);setTimeout(()=>n.remove(),1600)},i*380)}
function sitTogether(){
    const sc=$('#sc');sc.style.filter='brightness(.75) saturate(1.2)';if(window.Alive)Alive.sit(true);talk(B('sit'),C.sitSeconds*1000);ov.innerHTML='<div class="choices sitting"><div class="hint">…sitting together…</div></div>';
    setTimeout(()=>{ov.innerHTML='';sc.style.filter='';if(window.Alive)Alive.sit(false);needMetComfort();S.needs.comfort=clamp(S.needs.comfort+C.restore.sit);addBond(0,false,'sit');S.sits=(S.sits||0)+1;fwTick('cozy');SFX('care_pet_sparkle');hop();maybeChat()},C.sitSeconds*1000)}
function kind(id,quiet){if(asleep())return;const touch=id==='groom',hf=touch&&S.needs.comfort>=NeedsV2.full;if(!quiet)SFX('care_pet_sparkle',{gap:400});needMetComfort();S.needs.comfort=clamp(S.needs.comfort+C.restore.pet);addBond(0,false,'pet');if(!lowFx())hop();if(touch&&window.Alive)Alive.petFx();talk(B(hf?'hug_full':'aff_'+id),2000);save()}
function needMet(st){if(window.NeedSelect&&NeedSelect.mem.on[st])NeedSelect.satisfied(st)}   // H1: a met need mutes its cues and queues one afterglow line
function pet(){if(asleep())return;const hf=S.needs.comfort>=NeedsV2.full;SFX('care_pet_sparkle',{gap:400});needMetComfort();S.needs.comfort=clamp(S.needs.comfort+C.restore.pet);addBond(0,false,'pet');hop();if(window.Alive)Alive.petFx();talk(B(hf?'hug_full':'pet'),1800)}
function needMetComfort(){if(window.NeedSelect){NeedSelect.pressures(S.needs,CID(),tod());needMet('cuddly')}}
function hug(){if(asleep())return;const hf=S.needs.comfort>=NeedsV2.full;SFX('care_pet_sparkle',{gap:400});needMetComfort();S.needs.comfort=clamp(S.needs.comfort+C.restore.pet);addBond(0,false,'pet');save();   // hug starts as soon as the chip is tapped
  const q=window.NeedSelect&&NeedSelect.mem.queue,i=q?q.indexOf('after_hug'):-1;if(hf)talk(B('hug_full'),1800);else if(i>=0){q.splice(i,1);talk(B('after_hug'),2600)}else talk(B('pet'),1800)}   // hugs are never refused
function restMenu(){
  if(asleep())return;
  SFX('ui_panel_open');
  choices([['🛏️','Take a nap',null],['👋','Take a break',null]],i=>{if(i===0)rest();else byeForNow()});
  const ch=ov.querySelector('.choices');
  if(ch){ch.classList.add('restmenu');
    const nb=ch.querySelector('.btn[data-i="0"]'),bb=ch.querySelector('.btn[data-i="1"]');
    if(nb){nb.id='restnap';if(window.PIXEL){const ic=nb.querySelector('.pxi');if(ic)ic.outerHTML=PIXEL.icon('sleep')}}
    if(bb){bb.id='bye';bb.setAttribute('aria-label','Bye for now')}}
}
function rest(){
  const e=E(); if(sess.naps>=C.sessionLimits.naps&&!NeedsV2.wants(S.needs,'rest',sess.wantShown))return talk(B('not_sleepy_play'));   // E7; Nov 3 (LIST #2): a sleepy Echo (the moon bubble's own rule) always naps
  sess.naps++;if(window.NeedSelect){NeedSelect.pressures(S.needs,CID(),tod());needMet('sleepy')}const fav=S.badges.includes('place');S.needs.rest=clamp(S.needs.rest+(fav?C.restore.restFav:C.restore.rest));S.needs.play=clamp(S.needs.play);
  S.napUntil=now()+C.napSeconds*1000;const from=curScene();S.scene=scHome().id;   // bedtime: the Echo goes home (scenes.md §6); saved at once, shown after the wipe
addBond(0,true,'nap');SFX('care_nap_tuck');save();talk(B('nap'));napTravel(from);
}
// Nov 3 (LIST #3) "Bye for now": the child can take a break any time. The Echo waves, says one short warm line (shared bark bye_for_now,
// one 7-8 band for all dialogue, Phase B) and curls up asleep where it is (the in-place curl_nap / nap). No countdown, no pressure, no stat or bond
// change; it is a normal nap (S.napUntil, napSeconds) and wakes the way a nap does.
function byeForNow(){if(asleep())return;ov.innerHTML='';tipHide();lvStop();clearTimeout(LIVE.actT2);LIVE.st='present';   // a wander's end timer (actT2) would lvStop() = wake the sleeper
  S.napUntil=now()+C.napSeconds*1000;save();
  document.querySelectorAll('#sc .thought').forEach(t=>t.remove());if(window.Alive)Alive.act('wave');
  const l=B('bye_for_now');talk(l,3000);
  setTimeout(()=>{if(!document.getElementById('feed')||S.napUntil<=now())return;if(LIVE.pos)lvDo(GROUND()?'curl_nap':'nap',0);else{const px=$('#cr .px-echo');if(px&&window.PIXEL)PIXEL.sleep(px,true)}},2400);
  setTimeout(()=>{if(S.napUntil<=now()&&document.getElementById('feed')&&!document.getElementById('gs')&&!document.querySelector('.fwscene')){sess.woke=1;home()}},C.napSeconds*1000+200)}
// v1.1 nap option A (aliveness/v1_1_motion): yawn, trot / fly off the right-most exit, 6-step curtain wipe, enter home from the
// opposite edge and settle on the bed waypoint (Slyte: log_mouth curl, Whimber: hollow_sill). Reduced motion keeps the old cut.
function napBed(){return scWp(FAMD().profile.bed||'stage')||scWp('stage')}   // manifest profile.bed: the scene waypoint the Echo naps at
function napSettle(){LIVE.st='present';if(S.napUntil<=now())return;homeIn()}
// reduced motion (lowFx / prefers-reduced-motion): option B dusk fade. A 6-step ordered dither in warm plum (never black), the
// scene swaps under full cover with the Echo already on its bed, one gold star twinkles, and the dither steps back out.
function napDusk(){setTimeout(()=>{const s=SCR();if(!s||!document.getElementById('cr'))return;const d=document.createElement('div');d.className='scdusk';s.appendChild(d);let i=0;
  const t=setInterval(()=>{i++;d.style.backgroundImage=`url(px/alive/dusk${Math.min(i,6)}.png)`;if(i===6){clearInterval(t);LIVE.st='present';home();homeIn(true);
    const st=document.createElement('i');st.className='scduskstar';d.appendChild(st);
    setTimeout(()=>{st.remove();let k=6;const t2=setInterval(()=>{k--;d.style.backgroundImage=k?`url(px/alive/dusk${k}.png)`:'none';if(!k){clearInterval(t2);d.remove()}},166)},700)}},166)},900)}
function napTravel(from){const hm=scHome(),fox=GROUND();lvStop();LIVE.st='napgo';$('#sc')&&$('#sc').classList.add('lvaway');
  if(lowFx())return napDusk();
  const exits=w=>w.wp.filter(x=>/exit/.test(x.kind));
  setTimeout(()=>{if(!document.getElementById('cr'))return;
    if(from.id===hm.id){lvMove(napBed(),()=>{LIVE.st='present';home();napSettle()});return}
    const ex=exits(from).sort((a,b)=>b.xy[0]-a.xy[0])[0],right=ex.xy[0]>90,ent=exits(hm).find(x=>(x.xy[0]>90)!==right)||exits(hm)[0];
    lvMove([ex.xy[0],Math.max(52,ex.xy[1]-SC_OY)],()=>{
      const w=document.createElement('div');w.className='scwipe';w.style.background=(SCENES.wipe||{})[from.id+'_'+scVariant()]||'';SCR().appendChild(w);   // the left scene's SKY1
      setTimeout(()=>{home();lvPlace(ent.xy[0],Math.max(52,ent.xy[1]-SC_OY),right?1:-1);
        setTimeout(()=>{w.remove();lvMove(napBed(),napSettle,true)},380)},330)},true)},900)}
function how(){
  const p=document.querySelector('.panel');if(p)return p.remove();const n=S.needs;
  const seg=v=>Array.from({length:10},(_,i)=>`<i class="hs${v>i*10+5?' on':''}"></i>`).join('');
  const rows=[['food','feed','Food'],['play','play','Play'],['rest','sleep','Rest'],['comfort','pet','Hugs']];
  const d=document.createElement('div');d.className='panel howpanel';d.setAttribute('role','dialog');d.setAttribute('aria-label','How am I?');
  d.innerHTML=`<div class="ptitle">How am I?</div>`+rows.map(([k,ic,lb])=>`<div class="hrow">${window.PIXEL?PIXEL.icon(ic):''}<span class="hl">${lb}</span><span class="hbar">${seg(n[k])}</span></div>`).join('')+
   `<div class="hrow hsong">${window.PIXEL?PIXEL.icon('heart'):''}<span class="hl">Song</span><span class="hbar">${seg(S.bond/5)}</span></div><div class="hint2">Tap to close</div>`;   // Cohesion P1: no raw numbers (song points, day count)
  SFX('ui_panel_open');app.appendChild(d);d.onclick=()=>{SFX('ui_back');d.remove()};
}
// Dec 13: dev-only sound timing bench: tap -> click, median + p95 (estimates; see Sound.BENCH_NOTES for what a browser can't see)
function soundBench(){if(!window.Sound||!Sound.bench)return;const B=Sound.bench(),f=v=>v==null?'-':Math.round(v)+' ms';
  // Dec 13 (Daniel, iPhone): the long results + notes overflowed the centred .full panel and covered Tap / Done, and it could not scroll.
  // Bench-only inline styles: panel from the top, clipped; one short summary line; details + notes in one bounded scroll area; buttons in a footer that never shrinks.
  const d=full(`<h1 style="flex:0 0 auto">Sound timing</h1><p style="flex:0 0 auto;margin:0">Tap the button 20 or more times, slowly.</p><p id="lr" style="flex:0 0 auto;margin:0">No taps yet.</p>`+
    `<div id="ln" style="flex:0 1 auto;min-height:0;max-height:45vh;overflow-y:auto;-webkit-overflow-scrolling:touch;align-self:stretch;max-width:420px"><p id="ld" style="margin:0 0 8px"></p><p style="margin:0">${Sound.BENCH_NOTES}</p></div>`+
    `<div class="row" id="lf" style="flex:0 0 auto"><button class="btn" id="lt">Tap</button><button class="btn" id="lx">Done</button></div>`);
  d.style.justifyContent='flex-start';d.style.overflow='hidden';d.style.padding='12px';d.style.gap='8px';
  const show=()=>{const s=B.stats(),c=Sound.ctx;
    d.querySelector('#lr').textContent=`${s.n} taps: median ${f(s.est.p50)}, p95 ${f(s.est.p95)} (estimate)`;
    d.querySelector('#ld').textContent=`${s.n} taps. Tap to sound (estimate): median ${f(s.est.p50)}, p95 ${f(s.est.p95)}. Event delay ${f(s.input.p50)} / ${f(s.input.p95)}, audio queue ${f(s.queue.p50)} / ${f(s.queue.p95)}, base ${f(s.base.p50)}, output ${f(s.out.p50)}`+(c?`, ${c.sampleRate} Hz`:'')+'.'};
  d.querySelector('#lt').addEventListener('pointerdown',e=>{if(B.tap(e.timeStamp))show()});d.querySelector('#lx').onclick=()=>{d.remove();dev()};return B}
function dev(){if(!S)return;   // Playtest tools read and edit the saved Echo (S.lowfx, S.music, ...); before setup there is none (fresh page: bench Done -> dev() crashed on S.lowfx)
  const d=full(`<h1>Playtest tools</h1><p>For trying the whole arc quickly.</p><div class="row">
  <button class="btn" id="b1">+60 song</button><button class="btn" id="b15">Sound timing</button><button class="btn" id="b2">Jump to Ready</button><button class="btn" id="b3">New session</button><button class="btn" id="b7">+1 day</button><button class="btn" id="b9">Calm effects ${S.lowfx?'on':'off'}</button><button class="btn" id="b10">Short song moments ${S.shortBondUp?'on':'off'}</button><button class="btn" id="b11">Music ${S.music===false?'off':'on'}</button><button class="btn" id="b4">Sound ${S.voice?'on':'off'}</button><button class="btn" id="b14">Grown-ups corner</button><button class="btn" id="b5">Delete everything</button><button class="btn" id="b9">Pairs level: ${S.pairsLevel||'auto'}</button><button class="btn" id="b8">Dig level: ${S.digLevel||'auto'}</button>${['run','catch','stack'].map(k=>`<button class="btn" id="bl_${k}">${k} level: ${S[k+'Level']||'auto'}</button>`).join('')}<button class="btn" id="b6">Close</button></div>`);
  const cl=()=>d.remove();
  d.querySelector('#b9').onclick=()=>{S.lowfx=!S.lowfx;save();cl();dev()};d.querySelector('#b10').onclick=()=>{S.shortBondUp=!S.shortBondUp;save();cl();dev()};
  d.querySelector('#b11').onclick=()=>{S.music=S.music===false;save();if(window.Music)Music.refresh();cl();dev()};
  d.querySelector('#b1').onclick=()=>{cl();addBond(60/C.demoSpeed);home()};
  d.querySelector('#b2').onclick=()=>{cl();addBond(500);S.met=Math.min(S.met||now(),now()-8*864e5);S.days=Math.max(S.days||1,6);sess.t0=now()-36e5;S.bondShown=Math.max(S.bondShown||1,4);home()};
  d.querySelector('#b3').onclick=()=>{cl();sess={feeds:0,games:0,naps:0,chats:0};S.napUntil=0;S.last=now()-6*36e5;simulate();save();home(true)};
  d.querySelector('#b4').onclick=()=>{S.voice=!S.voice;save();if(window.Music)Music.refresh();cl()};
  d.querySelector('#b5').onclick=()=>{if(confirm('Delete the Echo, memories and keepsakes?')&&confirm('Really delete everything?')){window.__wiped=1;localStorage.removeItem(KEY);localStorage.removeItem('echo-songbook-v1');localStorage.removeItem('echo-songjar-v1');localStorage.removeItem('echo-jampad-v1');location.reload()}};
  d.querySelector('#b6').onclick=cl;
  d.querySelector('#b15').onclick=()=>{cl();soundBench()};
  d.querySelector('#b14').onclick=()=>{cl();pcSettings()};   // shared device + stay a while moved to the grown-ups corner (onboarding §5)
  d.querySelector('#b9').onclick=()=>{const L=['auto','easy','standard','bigkid'];S.pairsLevel=L[(L.indexOf(S.pairsLevel||'auto')+1)%4];save();d.querySelector('#b9').textContent='Pairs level: '+S.pairsLevel};
  d.querySelector('#b8').onclick=()=>{const L=['auto','easy','standard','bigkid'];S.digLevel=L[(L.indexOf(S.digLevel||'auto')+1)%4];save();d.querySelector('#b8').textContent='Dig level: '+S.digLevel};
  ['run','catch','stack'].forEach(k=>{const b=d.querySelector('#bl_'+k);if(b)b.onclick=()=>{const L=['auto','easy','standard','bigkid'],K=k+'Level';S[K]=L[(L.indexOf(S[K]||'auto')+1)%4];save();b.textContent=k+' level: '+S[K]}});
  d.querySelector('#b7').onclick=()=>{cl();S.clockOffset=(S.clockOffset||0)+864e5;sess={feeds:0,games:0,naps:0,chats:0};S.napUntil=0;simulate();save();home(true);toast('A day passes…')};
}
// ---------- Music School step 2: the Memory Book "Ancient Echoes" page (art px/songbook, Pixal). Only the tunes this child has heard
// (order heard) + ONE sleeping pebble while that family still has an unheard tune; rows grow from top/row/bottom pieces (no fixed grid).
const ANC_FAMS=['slyte','whimber','twitchel'];
// step 2b (Cole's lines): eib_ancient_* pick their band by var eib_band; 7-8 / 9-10 title lines need ancient_tune / ancient_composer (spoken titles, no digits)
function eibVars(x){if(!x||!x.ancient)return undefined;const sp=x.ancient.spoken||{},v=Object.assign({},S.vars||{},{eib_band:DLG_BAND});if(sp.tune){v.ancient_tune=sp.tune;v.ancient_composer=sp.composer||''}return {vars:v}}   // extra.vars replaces ctx.vars, so S.vars is spread in
function ancHeard(f){try{return window.EchoBack&&EchoBack.ancientHeard?EchoBack.ancientHeard(kidId(),f):[]}catch(e){return []}}
if(window.MusicFX)MusicFX.ctx={heard:f=>ancHeard(f),level:()=>{const m=mlGet();return (m&&m.level)||1},fam:()=>FID(),   // step 3: Catch / Dig floor / growing song pick the child's met Ancient Echoes first; Nov 4 motif guards: the farewell flow (walk + ceremony) and the release
  farewell:()=>!!(S&&S.fw&&(S.fw.state==='walking'||S.fw.state==='ceremony')),release:()=>!!(S&&(S.released||S.releasePath))};
// Nov 4: a jingle / the grow-up sting with the family motif just before it (musicfx.js preroll; plain SFX when MusicFX or the motif is missing). Returns the delay (ms)
function SFXm(n,o){if(window.MusicFX&&MusicFX.preroll)return MusicFX.preroll(FID(),n,o,SFX);SFX(n,o);return 0}
function ancPage(f){const H=ancHeard(f),more=window.EchoBack&&EchoBack.ancientTunes(f).length>H.length,items=H.length+(more?1:0),rows=Math.max(1,Math.ceil(items/4)),ht=46+42*rows+12;
  const at=k=>`left:${18+(k%4)*34}px;top:${53+Math.floor(k/4)*42}px`;
  return `<div class="bkanc" style="height:${ht}px" data-fam="${f}"><i class="bkancp" style="top:0;height:46px;background-image:url(px/songbook/ancient_page_top.png)"></i>${Array.from({length:rows},(_,r)=>`<i class="bkancp" style="top:${46+42*r}px;height:42px;background-image:url(px/songbook/ancient_page_row.png)"></i>`).join('')}<i class="bkancp" style="top:${46+42*rows}px;height:12px;background-image:url(px/songbook/ancient_page_bottom.png)"></i>
    ${H.map((t,k)=>`<button class="bkancs" style="${at(k)}" data-ancplay="${t.id}" aria-label="${t.title}"><i style="background-image:url(${t.icon})"></i></button>`).join('')}${more?`<i class="bkancs sleep" style="${at(H.length)}" aria-hidden="true"></i>`:''}</div>`}
function ancSection(){const F=ANC_FAMS.filter(f=>ancHeard(f).length);if(!F.length)return '';const f0=F.includes(FID())?FID():F[0];
  return `<h2 class="bkanch"><i class="bkance"></i>Ancient Echoes</h2><div class="bkancw">${F.length>1?`<div class="bkanct">${F.map(f=>`<button class="bkanctab${f===f0?' sel':''}" data-anctab="${f}" style="--k:${ANC_FAMS.indexOf(f)}" aria-label="${(window.FAMILIES&&FAMILIES[f]&&(FAMILIES[f].plural||FAMILIES[f].label))||f}"></button>`).join('')}</div>`:''}<div id="bkancpg">${ancPage(f0)}</div><p class="bkanccap" id="bkanccap" aria-live="polite"></p></div>`}
function ancWire(d){const pg=d.querySelector('#bkancpg');if(!pg)return;
  const wire=()=>pg.querySelectorAll('[data-ancplay]').forEach(b=>b.onclick=()=>{if(!window.EchoBack)return;EchoBack.ready.then(()=>{const ms=EchoBack.playEcho(b.dataset.ancplay);pg.querySelectorAll('.playing').forEach(z=>z.classList.remove('playing'));
    if(ms){b.classList.add('playing');setTimeout(()=>b.classList.remove('playing'),ms)}const cap=d.querySelector('#bkanccap');if(cap)cap.textContent=DLG_BAND!=='5-6'?b.getAttribute('aria-label'):''})});   // titles for 7-8 / 9-10 dialogue only (one 7-8 band: always)
  wire();d.querySelectorAll('[data-anctab]').forEach(t=>t.onclick=()=>{d.querySelectorAll('[data-anctab]').forEach(z=>z.classList.toggle('sel',z===t));pg.innerHTML=ancPage(t.dataset.anctab);wire()})}
// ---------- Song Jar modal (Wave 2: persistent across Echoes, never clutters Home) ----------
const NOTE_HEX=['#FF6B6B','#FFA94D','#FFD43B','#69DB7C','#4DABF7','#748FFC','#DA77F2','#FF8787','#F783AC','#9775FA'];
function noteHex(s){const c=window.EchoBack&&s!=null?EchoBack.colOf(EchoBack.nameOf(FID(),s)):(s|0);return NOTE_HEX[((c%NOTE_HEX.length)+NOTE_HEX.length)%NOTE_HEX.length]}
// Wave 5.2 Games-to-Music Phase 2: one small end-card music block for every game. "🎵 Hear your …" + "✨ Save tune" (optional: nothing
// is ever saved on its own), plus the Jazzy / Classical / Rocky band pills where the plan has them (Stack, Catch, Dig; never Meadow Dash).
function tuneHTML(t){if(!t||!Array.isArray(t.steps)||t.steps.length<(t.min||3))return '';
  const band=t.band&&window.BandJam?`<div class="g2band" role="group" aria-label="Play with a band">${BandJam.STYLES.map(s=>`<button type="button" class="sjbj g2bj" data-bjstyle="${s.id}" aria-pressed="false"><span>${s.icon}</span><span>${s.label}</span></button>`).join('')}</div>`:'';
  return `<div class="g2runsong" id="g2runsong"><button type="button" class="btn g2rs-play" id="g2rsplay"><span class="g2rs-note" aria-hidden="true">🎵</span> ${t.label}</button><button type="button" class="btn g2rs-save" id="g2rssave">✨ Save tune</button></div>${band}`}
function tuneWire(root,t){if(!root||!t)return;const q=s=>root.querySelector(s),fam=t.fam||FID(),bpm=t.bpm||108;
  const p=q('#g2rsplay');if(p)p.onclick=()=>{playJarPhrase(t.steps,bpm,fam,p)};
  const sv=q('#g2rssave');if(sv&&window.SongJar)sv.onclick=()=>{if(sv.disabled)return;SongJar.saveMyTune({title:t.title,steps:t.steps,bpm,fam});sv.disabled=true;sv.classList.add('saved');sv.textContent='✓ Saved!'};
  const bs=[...root.querySelectorAll('.g2bj')],sync=on=>bs.forEach(b=>{const x=b.dataset.bjstyle===on;b.classList.toggle('on',x);b.setAttribute('aria-pressed',x?'true':'false')});
  const off=()=>{sync(null);if(window.Music)Music.duck(false)};
  bs.forEach(b=>b.onclick=()=>{if(!window.BandJam)return;const st=BandJam.status();if(st.playing&&st.style===b.dataset.bjstyle&&!myMus){BandJam.stop();return}
    const mel=BandJam.fromSteps(fam,t.steps,bpm);if(!mel)return;myMus=null;
    BandJam.play(mel,b.dataset.bjstyle,{onStyle:s=>sync(s),onBeat:()=>beatFx(root),onStop:off,onEnd:off});if(window.Music)Music.duck(true)})}
// Cohesion P2: musical visual feedback shared by tune replays and Band Jam. noteSpark: a pitch-coloured note sparkle rises from el
// (higher notes rise further, GFX3.trail); beatFx: a soft glow pulse on root and the Echo bops / sways on the beat (Tier 2 dance frames).
function noteSpark(el,t,s){if(typeof el==='function')el=el();if(!el||!el.isConnected||!window.GFX3||!GFX3.trail)return;try{GFX3.trail(el,t,noteHex(s))}catch(e){}}
let beatN=0;function beatFx(root){beatN++;if(window.GFX3&&root)GFX3.pulse(root);if(!lowFx()&&window.PIXEL&&PIXEL.dance&&document.querySelector('#cr .px-echo'))PIXEL.dance('#cr .px-echo',beatN)}
function unlockHTML(u){return u?`<div class="g2unlock" id="g2unlock"><div class="g2unlock-t">✨ ${u.type==='toy'?'New song toy!':'New sound unlocked!'} <b>${u.name}</b></div><button type="button" class="btn g2unlock-btn" id="g2tryjam">🎹 Try in Jam Pad</button></div>`:''}
// Phase 2 "🎶 My music": the child's newest saved tune (or Jam Pad jam) plays softly under Meadow Dash and Catch instead of the game's
// loop. Off until chosen on one of those end cards; the choice is kept in the Song Jar (carries across Echoes).
let myMus=null,gameLoop=null;
function myMusicStart(){const src=window.SongJar&&SongJar.myMusicSource&&SongJar.myMusicSource();if(!src)return false;myMusicStop();
  if(src.kind==='tune'&&window.BandJam){const t=src.tune,mel=BandJam.fromSteps(t.fam||FID(),t.steps,t.bpm,t.ticks);if(!mel)return false;if(window.Music)Music.stop();BandJam.play(mel,'classical',{loop:true,vol:.5,smoothSwitch:false});myMus='tune';return true}
  if(src.kind==='jam'&&window.JamPad&&JamPad.playSong){if(window.Music)Music.stop();JamPad.playSong(src.song,{fam:FID(),loops:999,gain:.5});myMus='jam';return true}
  return false}
function myMusicStop(restore){const was=myMus;myMus=null;if(was==='tune'&&window.BandJam)BandJam.stop();if(was==='jam'&&window.JamPad&&JamPad.stopSong)JamPad.stopSong();
  if(restore&&window.Music&&gameLoop)Music.game(gameLoop)}
// Cohesion P2: a tune plays in its own family's voice and scale (fam: found tunes and saved tunes remember theirs), with a note sparkle
// rising from anchor (an element, or a function that finds it after a re-render) on every note.
function playJarPhrase(steps,bpm,fam,anchor){
  if(!window.EchoBack||!Array.isArray(steps)||!steps.length)return;
  const f=fam&&window.FamilyMusic&&FamilyMusic.prof(fam)?fam:FID(),ms=Math.round(60000/(bpm||104)),lo=Math.min(...steps),span=Math.max(1,Math.max(...steps)-lo);
  steps.forEach((s,i)=>setTimeout(()=>{try{EchoBack.playNote(f,s,{vol:.8})}catch(_){}if(anchor)noteSpark(anchor,(s-lo)/span,s)},i*ms));
  return steps.length*ms;
}
// pass 3: My tunes contour. Up to 10 dots, each lifted by its pitch inside the tune's own range (0..9 px), in Echo's note colors.
function contourDots(steps){
  const L=(steps||[]).slice(0,10);if(!L.length)return '';
  const lo=Math.min(...L),hi=Math.max(...L),span=Math.max(1,hi-lo);
  const dy=s=>hi===lo?4:Math.round((s-lo)/span*9);
  return '<span class="sjph-d sjcontour" aria-hidden="true">'+L.map(s=>'<i class="sjdot" style="background:'+noteHex(s)+';--dy:'+dy(s)+'px"></i>').join('')+'</span>';
}
function openSongJar(onClose){   // onClose: where to go back to (the Memory Book Music tab)
  if(!window.SongJar)return;
  SFX('ui_panel_open');ov.innerHTML='';   // a choice list still open underneath would keep its outside-tap dismiss armed, and the next tap inside the jar would wipe the whole overlay
  const d=document.createElement('div');d.className='full sjwrap';
  let selKey=null,playingKey=null,playingStyle=null,jamPlayId=null;
  const stopJamSong=()=>{jamPlayId=null;if(window.JamPad&&JamPad.stopSong)try{JamPad.stopSong()}catch(_){}};
  const closeJar=()=>{stopJamSong();if(window.BandJam)try{BandJam.stop()}catch(_){}SFX('ui_back');d.remove();if(window.Music)Music.duck(false);if(typeof onClose==='function')onClose()};   // bring back whatever loop was under the Song Jar
  if(window.Music)Music.duck(true);   // Song Jar (browse + phrase / Band Jam playback): silence the background loop while it is open
  function bandRowHTML(key){
    const jam=window.JamPad?`<button type="button" class="sjjamopen" data-sjjam="${key}" aria-label="Open this song in Jam Pad">🎹 Open in Jam Pad</button>`:'';
    if(!window.BandJam)return jam?`<div class="sjopenrow">${jam}</div>`:'';
    return `<div class="sjband" role="group" aria-label="Play with a band">${BandJam.STYLES.map(s=>{
      const on=playingKey===key&&playingStyle===s.id;
      return `<button type="button" class="sjbj${on?' on':''}" data-sjbj="${key}" data-bjstyle="${s.id}" aria-pressed="${on?'true':'false'}"><span>${s.icon}</span><span>${s.label}</span></button>`;
    }).join('')}</div>${jam?`<div class="sjopenrow">${jam}</div>`:''}`;
  }
  // Jan 2: found Ancient Echoes (across families) live in the Song Jar too, so every song in the collection can open in Jam Pad
  const ancList=()=>{try{return ancientJamTunes()}catch(e){return []}};
  const famPlural=f=>(window.FAMILIES&&FAMILIES[f]&&(FAMILIES[f].plural||FAMILIES[f].label))||'Ancient Echo';
  const esc=x=>String(x==null?'':x).replace(/[<>&"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
  function ancDots(t){const N=(t.notes||[]).filter(x=>Array.isArray(x)&&x[0]).slice(0,8);if(!N.length)return '';
    const pit=x=>(x[0]|0)+7*(x[1]|0),lo=Math.min(...N.map(pit)),hi=Math.max(...N.map(pit)),span=Math.max(1,hi-lo);
    return '<span class="sjph-d sjcontour" aria-hidden="true">'+N.map(x=>`<i class="sjdot" style="background:${NOTE_HEX[((x[0]|0)-1+NOTE_HEX.length)%NOTE_HEX.length]};--dy:${hi===lo?4:Math.round((pit(x)-lo)/span*9)}px"></i>`).join('')+'</span>'}
  function ancOpenHTML(key){return window.JamPad?`<div class="sjopenrow"><button type="button" class="sjjamopen" data-sjjam="${key}" aria-label="Open this song in Jam Pad">🎹 Open in Jam Pad</button></div>`:''}
  // hand-off: close the Song Jar (never reopening the Memory Book under Jam Pad), clear any stray overlay, open Jam Pad with this song dropped in
  function openInJamPad(key){
    const jar=SongJar.load();
    let t=null;
    if(key.startsWith('my:')){const m=(jar.myTunes||[])[+key.slice(3)];if(m)t={title:m.title,steps:m.steps.slice(),ticks:m.ticks,bpm:m.bpm,fam:m.fam}}
    else if(key.startsWith('ph:')){const p=(jar.phrases||[])[+key.slice(3)];if(p)t={title:p.title,steps:p.steps.slice(),bpm:p.bpm,fam:p.fam||FID()}}
    else if(key.startsWith('anc:')){t=ancList().find(a=>String(a.id)===key.slice(4))||null}
    if(!t||!window.JamPad)return;
    const style=playingKey===key?playingStyle:null;   // a band style picked for this song comes along as Jam Pad's tempo feel
    stopJamSong();if(window.BandJam)try{BandJam.stop()}catch(_){}
    d.remove();ov.innerHTML='';document.querySelectorAll('.sjwrap').forEach(x=>x.remove());
    if(window.Music)Music.duck(false);
    try{const bd=JamPad.load();let ch=false;
      if(bd&&Array.isArray(bd.tracks)&&bd.tracks.every(Boolean)){bd.tracks=bd.tracks.map(()=>null);ch=true}   // every loop full: make room so the song always lands
      const want=style?({jazzy:85,classical:100,rocky:118})[style]:null;
      if(want&&bd&&bd.bpm!==want){bd.bpm=want;ch=true}
      if(ch)JamPad.save(bd)}catch(e){}
    jamPadGame(null,t);
  }
  function render(){
    const jar=SongJar.load();
    const myList=jar.myTunes||[];
    const jamList=SongJar.jamSongs?SongJar.jamSongs(jar):[];
    if(jamPlayId&&!jamList.some(j=>j.id===jamPlayId))stopJamSong();
    if(!selKey){selKey=myList.length?'my:0':jar.phrases.length?'ph:0':null}
    if(selKey&&selKey.startsWith('my:')&&!myList[+selKey.slice(3)])selKey=myList.length?'my:0':jar.phrases.length?'ph:0':null;
    if(selKey&&selKey.startsWith('ph:')&&!jar.phrases[+selKey.slice(3)])selKey=jar.phrases.length?'ph:0':myList.length?'my:0':null;
    const ancL=ancList();
    if(selKey&&selKey.startsWith('anc:')&&!ancL.some(a=>'anc:'+a.id===selKey))selKey=myList.length?'my:0':jar.phrases.length?'ph:0':ancL.length?'anc:'+ancL[0].id:null;
    if(!selKey&&ancL.length)selKey='anc:'+ancL[0].id;
    const FIDJ=FID(),spUn=SongJar.sparkleUnlocked(jar),spOn=SongJar.sparkleOn(jar),spSteps=SongJar.sparkleSteps(FIDJ);
    // Cohesion P1: Sparkle Notes are a surprise gift once a few tunes are found (no counter before, no solfege marks); the glowing-notes meter and Voices cards are gone (Echo It Back and Duet have voice pills)
    const sparkleHtml=spUn?`<div class="sjsp unlocked sjgift"><div class="sjgift-t">✨ <b>A gift from ${S.g.name}!</b></div><small class="sjsp-hint">Sparkle notes: extra high and low notes for Echo It Back.</small><div class="sjsp-notes" aria-hidden="true">${spSteps.map(s=>`<span class="sjspn${s>=7?' hi':s<0?' lo':''}"><i class="sjdot" style="background:${noteHex(s)}"></i></span>`).join('')}</div>`+
      `<button type="button" class="sjtoggle${spOn?' on':''}" id="sjspk" role="switch" aria-checked="${spOn?'true':'false'}"><span>Sparkle notes in Echo It Back</span><b>${spOn?'On':'Off'}</b></button></div>`:'';
    const T=GG().titles||{},srcName=s=>s==='Berry Catch'?(T.catch||s):s==='Meadow Dash'?(T.run||s):s;   // older jars saved these two names for every family
    const jamHtml=jamList.map(j=>{
      const n=j.tracks.filter(Boolean).length,L=Math.max(j.bars*16,...j.tracks.filter(Boolean).map(t=>t.len)),bars=L/16;
      const on=jamPlayId===j.id;
      return `<div class="sjitem sjjitem${on?' playing':''}" data-jamid="${j.id}"><div class="sjph-wrap"><div class="sjjmeta"><span class="sjph-t">${j.title}</span><small>🥁 Jam · ${n} track${n===1?'':'s'} · ${bars} bar${bars===1?'':'s'}</small></div><button type="button" class="sjdel" data-sjjdel="${j.id}" aria-label="Remove ${j.title}">✕</button></div>`+
        `<div class="sjjacts"><button type="button" class="sjjbtn sjjplay${on?' on':''}" data-sjjplay="${j.id}" aria-pressed="${on?'true':'false'}">${on?'⏹ Stop':'▶ Play'}</button><button type="button" class="sjjbtn sjjopen" data-sjjopen="${j.id}" aria-label="Open ${j.title} in Jam Pad">🎹 Open</button></div></div>`;
    }).join('');
    const myHtml=myList.length?myList.map((mt,i)=>{
      const key='my:'+i,dots=contourDots(mt.steps);
      return `<div class="sjitem${selKey===key?' sel':''}"><div class="sjph-wrap"><button type="button" class="sjph" data-sjmy="${i}"><span class="sjph-meta"><span class="sjph-t">${mt.title}</span><small>Saved tune</small></span><span class="sjph-d">${dots}</span></button><button type="button" class="sjdel" data-sjdel="${mt.id}" aria-label="Remove ${mt.title}">✕</button></div>${selKey===key?bandRowHTML(key):''}</div>`;
    }).join(''):'<p class="sjempty">Make up a tune in Echo It Back and tap Save tune!</p>';
    const phrasesHtml=jar.phrases.length?jar.phrases.map((p,i)=>{
      const key='ph:'+i,dots=p.steps.map(s=>{const c=noteHex(s);return `<i class="sjdot" style="background:${c}"></i>`}).join('');
      return `<div class="sjitem${selKey===key?' sel':''}"><button type="button" class="sjph" data-sjph="${i}"><span class="sjph-meta"><span class="sjph-t">${p.title}</span><small>${srcName(p.source)}</small></span><span class="sjph-d">${dots}</span></button>${selKey===key?bandRowHTML(key):''}</div>`;
    }).join(''):`<p class="sjempty">Play ${T.catch||'Catch'}, ${T.run||'Dash'} or any game to find glowing tunes!</p>`;
    d.innerHTML=`<div class="mcard sjcard" role="dialog" aria-label="Song Jar">
      <div class="sjhead"><div class="sjtitle"><span>🎵</span><b>Song Jar</b></div><div class="sjdancer" id="sjdancer" aria-hidden="true">${svg(S.kind,S.g,'happy')}</div><button type="button" class="btn small ico" id="sjx" aria-label="Close">${PI('✕')}</button></div>
      ${jamList.length?`<h2 class="sjh">My jams (${jamList.length})</h2><div class="sjphrases sjjams">${jamHtml}</div>`:''}
      <h2 class="sjh">My tunes (${myList.length})</h2>
      <div class="sjphrases sjmy">${myHtml}</div>
      <h2 class="sjh">Found tunes (${jar.phrases.length})</h2>
      <div class="sjphrases">${phrasesHtml}</div>
      ${ancL.length?`<h2 class="sjh sjanch">✦ Ancient Echoes (${ancL.length})</h2><div class="sjphrases sjanc">${ancL.map(a=>{const key='anc:'+a.id;return `<div class="sjitem${selKey===key?' sel':''}"><button type="button" class="sjph" data-sjanc="${esc(a.id)}"><span class="sjph-meta"><span class="sjph-t">${esc(a.title)}</span><small>${esc(famPlural(a.fam))}</small></span>${ancDots(a)}</button>${selKey===key?ancOpenHTML(key):''}</div>`}).join('')}</div>`:''}
      ${sparkleHtml}
    </div>`;
    d.querySelector('#sjx').onclick=closeJar;
    d.querySelectorAll('[data-sjjplay]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.sjjplay,j=jamList.find(x=>x.id===id);if(!j||!window.JamPad||!JamPad.playSong)return;
      if(jamPlayId===id){stopJamSong();render();return}
      stopJamSong();if(window.BandJam)BandJam.stop();playingKey=null;playingStyle=null;
      jamPlayId=id;
      JamPad.playSong(j,{fam:FID(),loops:2,
        onBeat:()=>{if(window.PIXEL&&PIXEL.dance&&!lowFx())PIXEL.dance('#sjdancer .px-echo');if(window.GFX3)GFX3.pulse(d.querySelector('.sjcard'))},   // pass 3: beat glow
        onStop:()=>{if(jamPlayId===id){jamPlayId=null;if(d.isConnected)render()}}});
      render();
    });
    d.querySelectorAll('[data-sjjopen]').forEach(b=>b.onclick=()=>{
      const j=jamList.find(x=>x.id===b.dataset.sjjopen);if(!j||!window.JamPad||!JamPad.loadSong)return;
      stopJamSong();if(window.BandJam)try{BandJam.stop()}catch(_){}
      d.remove();if(window.Music)Music.duck(false);   // straight into Jam Pad: don't bring the Memory Book back underneath
      JamPad.loadSong(j);
      jamPadGame();
    });
    d.querySelectorAll('[data-sjjdel]').forEach(b=>b.onclick=e=>{
      e.stopPropagation();
      stopJamSong();if(window.BandJam)BandJam.stop();playingKey=null;playingStyle=null;
      SongJar.removeJamSong(b.dataset.sjjdel);
      render();
    });
    const spb=d.querySelector('#sjspk');if(spb)spb.onclick=()=>{const on=!SongJar.sparkleOn();SongJar.setSparkle(on);if(on)playJarPhrase([7,8,9],132);render()};
    d.querySelectorAll('[data-sjmy]').forEach(b=>b.onclick=()=>{
      const idx=+b.dataset.sjmy,mt=myList[idx];if(!mt)return;
      stopJamSong();if(window.BandJam)BandJam.stop();playingKey=null;playingStyle=null;
      selKey='my:'+idx;
      playJarPhrase(mt.steps,mt.bpm,mt.fam,()=>d.querySelector('[data-sjmy="'+idx+'"]'));
      render();
    });
    d.querySelectorAll('[data-sjdel]').forEach(b=>b.onclick=e=>{
      e.stopPropagation();
      stopJamSong();if(window.BandJam)BandJam.stop();playingKey=null;playingStyle=null;
      SongJar.removeMyTune(b.dataset.sjdel);
      render();
    });
    d.querySelectorAll('[data-sjph]').forEach(b=>b.onclick=()=>{
      const idx=+b.dataset.sjph,p=jar.phrases[idx];if(!p)return;
      stopJamSong();if(window.BandJam)BandJam.stop();playingKey=null;playingStyle=null;
      selKey='ph:'+idx;
      playJarPhrase(p.steps,p.bpm,p.fam,()=>d.querySelector('[data-sjph="'+idx+'"]'));
      render();
    });
    d.querySelectorAll('[data-sjanc]').forEach(b=>b.onclick=()=>{
      const a=ancL.find(x=>String(x.id)===b.dataset.sjanc);if(!a)return;
      stopJamSong();if(window.BandJam)BandJam.stop();playingKey=null;playingStyle=null;
      selKey='anc:'+a.id;
      try{if(window.EchoBack&&EchoBack.playEcho)EchoBack.playEcho(a.id)}catch(_){}
      render();
    });
    d.querySelectorAll('[data-sjjam]').forEach(b=>b.onclick=e=>{e.stopPropagation();openInJamPad(b.dataset.sjjam)});
    d.querySelectorAll('[data-sjbj]').forEach(b=>b.onclick=()=>{
      if(!window.BandJam)return;
      stopJamSong();
      const key=b.dataset.sjbj,stId=b.dataset.bjstyle;
      if(playingKey===key&&playingStyle===stId){BandJam.stop();playingKey=null;playingStyle=null;render();return}
      const item=key.startsWith('my:')?myList[+key.slice(3)]:jar.phrases[+key.slice(3)];
      if(!item)return;
      const mel=BandJam.fromSteps(item.fam||FID(),item.steps,item.bpm,item.ticks);
      if(!mel)return;
      playingKey=key;playingStyle=stId;
      BandJam.play(mel,stId,{
        onBeat:ev=>{if(window.PIXEL&&PIXEL.dance&&!lowFx())PIXEL.dance('#sjdancer .px-echo');if(window.GFX3)GFX3.pulse(d.querySelector('.sjcard'))},   // Tier 2: the Echo dances along with the band
        onStyle:s=>{playingStyle=s;d.querySelectorAll('[data-sjbj]').forEach(x=>{const on=x.dataset.sjbj===playingKey&&x.dataset.bjstyle===playingStyle;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on?'true':'false')})},
        onStop:()=>{if(playingKey===key){playingKey=null;playingStyle=null;d.querySelectorAll('[data-sjbj]').forEach(x=>{x.classList.remove('on');x.setAttribute('aria-pressed','false')})}},
        onEnd:()=>{if(playingKey===key){playingKey=null;playingStyle=null;d.querySelectorAll('[data-sjbj]').forEach(x=>{x.classList.remove('on');x.setAttribute('aria-pressed','false')})}}
      });
    });
  }
  d.onclick=e=>{if(e.target===d)closeJar()};
  ov.appendChild(d);render();
}
function pastEchoHTML(e,live){const ks=e.keepsake,cards=(e.checkins||[]).filter(k=>k.delivered),n=e.days||0,tal=e.talents||[];
  return `<div class="pastecho"><p class="mline"><b>${e.name}</b>${e.family?' · '+e.family:''}${n?' · '+bkDays(n):''}</p>
  ${tal.length?`<p class="bkgood">Good at ${bkList(tal)}</p>`:''}
  ${ks?`<span class="chip">${PI(({songleaf:'🍂',songfeather:'💫'})[ks.type]||'💫')}${ks.name}</span>`:''}
  ${cards.length?cards.map((k,i)=>live?postcardHTML(k,i,true):postcardHTML(k,0,true,e)).join(''):(e.postcards||[]).map(p=>`<div class="postcard">${p}</div>`).join('')}</div>`}
// Cohesion P1 Friends tab: one card per past Echo (its keepsake + its letters inside), plus the letters of this Echo once it has gone home
function pastEchoesHTML(){histSync();deliverPastPostcards();const H=pastEchoes().map(e=>pastEchoHTML(e));
  if(S.released&&((S.checkins||[]).some(k=>k.delivered)||(S.postcards||[]).length))H.push(pastEchoHTML({name:S.g.name,family:S.g.family,days:S.days,keepsake:S.keepsake,talents:S.talents,checkins:S.checkins,postcards:S.postcards},true));
  return H.join('')}
const bkDays=n=>`${n} day${n===1?'':'s'} together`;
const bkList=L=>L.length<2?L.join(''):L.slice(0,-1).join(', ')+' and '+L[L.length-1];
const bkTally=L=>{const m=new Map();L.forEach(x=>m.set(x,(m.get(x)||0)+1));return [...m]};
const bkTile=(ic,lb,n,at)=>`<span class="bktile"${at||''}>${ic}<span class="bktl">${lb}</span>${n>1?`<small>×${n}</small>`:''}</span>`;
// Cohesion P1 (Dec 25): the Memory Book is 3 tabs. Us = this Echo only; Music = the music of the child (first song, Song Jar, Ancient Echoes,
// Listening, tune stickers); Friends = past Echoes with their letters. Empty sections are left out (no "none yet").
// Cohesion P3: Memory Book Music tab "Our song" card: stage name, 5-heart progress, Play
function ourSongCardHTML(){const st=ourSongStage(),nm=(window.BondUp&&BondUp.NAMES[st])||'Our song';
  const hearts=[1,2,3,4,5].map(i=>`<i class="${i<=st?'on':'off'}" aria-hidden="true">&#9829;</i>`).join('');
  return `<div class="bkrow bkoursong" id="bkoursong" data-stage="${st}">${PI('🎵')}<span class="bkrt"><b>Our song</b><small>${nm}</small><span class="osh" role="img" aria-label="Song progress: ${st} of 5 hearts">${hearts}</span></span><button type="button" class="btn small" id="bkosplay">&#9654; Play</button></div>`}
function book(tab){tab=typeof tab==='string'?tab:'us';   // tab: 'us' | 'music' | 'friends' (a click handler passes an event: Us)
  const e=E(),d=document.createElement('div');d.className='book bk3';
  const eib=S.eibSongs||{},tal=S.talents||[],bm=ours('bondMoments','songMoments'),song=bm[bm.length-1];
  const keep=S.keepsake?[bkTile(PI(({songleaf:'🍂',songfeather:'💫'})[S.keepsake.type]||(FUI().keepsake||{}).emoji||'💫'),S.keepsake.name,1,window.MusicFX?` data-snd="${FAMD().music.pet_motif}"`:'')]:[];
  const treas=keep.concat(bkTally(ours('treasures')).map(([s,n])=>bkTile(PI('💎'),s,n,window.MusicFX?' data-snd="run_treasure_1"':'')));
  const foods=(S.tasted||ours('foods')).map(s=>{const f=foodByLabel(s),t=f?foodTaste(f):(s===S.g.fav?'favorite':'like');   // heart = favourite, star = love, leaf = not my favourite (never an X)
    return bkTile(f?foodIcon(f):PI(s.split(' ')[0]),s.split(' ').slice(1).join(' ')+(t==='favorite'?PI('❤️'):t==='love'?PI('⭐'):t==='not_for_me'?PI('🍃'):''),1)});
  const stick=bkTally(ours('stickers').filter(s=>!eib[s])).map(([s,n])=>bkTile(PI('🌟'),s,n,window.MusicFX?' data-snd="memory_pair_found"':''));
  const mem=ours('memories').slice(-12).reverse();
  const tunes=[...new Set((S.stickers||[]).filter(s=>eib[s]))];
  const jar=window.SongJar?SongJar.load():null,jn=jar?[[(jar.myTunes||[]).length,'tune'],[(SongJar.jamSongs?SongJar.jamSongs(jar):[]).length,'jam'],[(jar.phrases||[]).length,'found tune']].filter(x=>x[0]).map(([n,w])=>n+' '+w+(n===1?'':'s')).join(' · '):'';
  const sec=(t,body)=>body?`<h2>${t}</h2>${body}`:'';
  const grid=L=>L.length?`<div class="bkgrid">${L.join('')}</div>`:'';
  const friends=pastEchoesHTML();
  const tabs=[['us','Us'],['music','Music']].concat(friends?[['friends','Friends']]:[]);
  d.innerHTML=`<div class="bktop"><div class="bkhead">${obLock('bk')}<h1>${PI('📖')} Memory Book</h1><button class="btn small ico" id="x" aria-label="Close">${PI('✕')}</button></div>
  <div class="bktabs" role="tablist">${tabs.map(([k,l],i)=>`<button type="button" class="bktab${i?'':' on'}" role="tab" aria-selected="${i?'false':'true'}" data-bktab="${k}">${l}</button>`).join('')}</div></div>
  <section class="bkpane" data-bkpane="us">
  <div class="bkcard"><div class="bkportrait">${svg(S.kind,S.g,'happy')}</div><div class="bkwho"><b>${S.g.name}</b><span>${e.name}, ${e.title}</span>${S.g.quirk?`<span>Quirk: ${S.g.quirk}</span>`:''}<span>${bkDays(S.days||1)}</span>${tal.length?`<span class="bkgood">${PI('✨')}Good at ${bkList(tal)}</span>`:''}</div></div>
  ${song?`<div class="bkrow bmom">${PI('✨')}<span class="bkrt"><b>Our song</b><small>${BondUp.NAMES[song.to]||'Our song grew!'}</small></span><button class="btn small" data-replay="${S.bondMoments.indexOf(song)}">Replay</button></div>`:''}
  ${sec('Treasures',grid(treas))}
  ${sec('Foods we tried',grid(foods))}
  ${S.kind?`<h2>Our ${FUI().homeTitle}</h2><div class="homebook">${homeProp('book')}</div>`:''}
  ${sec('Stickers',grid(stick))}
  ${mem.length?`<h2>Things we figured out</h2>${mem.map((s,i)=>`<div class="chip bkmem"${i>2?' hidden':''}>${s}</div>`).join('')}${mem.length>3?'<button type="button" class="btn small bkmore" id="bkmore">More</button>':''}`:''}
  </section>
  <section class="bkpane" data-bkpane="music" hidden>
  ${ourSongCardHTML()}
  ${S.firstSong?`<h2>${(wuLine('wu_book_title')||{text:'Our first song'}).text}</h2><button class="bkfirst" id="bkfirst" aria-label="${(wuLine('wu_book_title')||{text:'Our first song'}).text}">${(S.firstSong.notes||[]).slice(0,2).map((s,j)=>`<i class="wunote" style="left:${j?77:53}px;top:13px;width:12px;height:12px;--c:${window.EchoBack?EchoBack.colOf(EchoBack.nameOf(S.firstSong.fam,s)):0}"></i>`).join('')}${(S.firstSong.ticks||[]).map((t,j,a)=>`<i class="wusp wumark" style="left:${50+j*(a.length>4?11:15)}px;top:44px;width:14px;height:6px;background-position:${t>=12?-14:0}px 0"></i>`).join('')}</button>`:''}
  ${jar?`<button type="button" class="bkjar" id="bkjar">${window.PIXEL?PIXEL.icon('songjar'):'🎵'}<span class="bkrt"><b>Song Jar</b><small>${jn||'Your tunes and jams live here'}</small></span></button>`:''}
  ${sec('Tune stickers',grid(tunes.map(s=>`<button type="button" class="bktile eibchip" data-eibsong="${s}">${PI('🎵')}<span class="bktl">${s}</span></button>`)))}
  ${ancSection()}
  ${window.Missions&&Missions._init&&Missions.hasTab()?`<p class="bkrow"><button class="msntab" id="msntab" aria-label="Listening"></button> Listening</p>`:''}
  </section>
  ${friends?`<section class="bkpane" data-bkpane="friends" hidden><h2>${PI('🍃')} Echoes in the wild</h2>${friends}</section>`:''}`;
  SFX('ui_panel_open');SCR().appendChild(d);try{lvModal()}catch(e){}obWireLock(null);d.querySelector('#x').onclick=()=>{SFX('ui_back');d.remove();setTimeout(lvModal,50)};
  const showTab=k=>{d.querySelectorAll('[data-bktab]').forEach(x=>{const on=x.dataset.bktab===k;x.classList.toggle('on',on);x.setAttribute('aria-selected',on?'true':'false')});
    d.querySelectorAll('[data-bkpane]').forEach(p=>p.hidden=p.dataset.bkpane!==k);d.scrollTop=0};
  d.querySelectorAll('[data-bktab]').forEach(t=>t.onclick=()=>{SFX('ui_tap');showTab(t.dataset.bktab)});if(d.querySelector(`[data-bktab="${tab}"]`))showTab(tab);
  {const mb=d.querySelector('#bkmore');if(mb)mb.onclick=()=>{d.querySelectorAll('.bkmem[hidden]').forEach(x=>x.hidden=false);mb.remove()}}
  {const ob=d.querySelector('#bkosplay');if(ob)ob.onclick=()=>{const P=ourSongPlay(ourSongStage(),{where:'book'});if(P){ob.classList.add('playing');setTimeout(()=>ob.classList.remove('playing'),P.ms)}}}
  {const jb=d.querySelector('#bkjar');if(jb)jb.onclick=()=>{d.remove();openSongJar(()=>book('music'))}}   // the Song Jar; closing it comes back to the Music tab
  d.querySelectorAll('[data-replay]').forEach(btn=>btn.onclick=()=>{const m=S.bondMoments[+btn.dataset.replay];d.remove();playBondUp(m.from,m.to,false)});
  ancWire(d);{const t=d.querySelector('#msntab');if(t)t.onclick=()=>Missions.page(SCR())}
  {const fb=d.querySelector('#bkfirst');if(fb)fb.onclick=()=>{const f=S.firstSong;if(f&&window.EchoBack)EchoBack.ready.then(()=>{const ms=EchoBack.playSong(f.fam,f.song);if(ms){fb.classList.add('playing');setTimeout(()=>fb.classList.remove('playing'),ms)}})}}   // Music School step 1
  d.querySelectorAll('[data-eibsong]').forEach(btn=>btn.onclick=()=>{const t=(S.eibSongs||{})[btn.dataset.eibsong];if(t&&window.EchoBack)EchoBack.ready.then(()=>{const ms=EchoBack.playSong(t.fam,t.song);if(ms&&!lowFx()){btn.classList.add('playing');setTimeout(()=>btn.classList.remove('playing'),ms)}})});   // Batch G: the tune that earned the sticker
}

// ---------- mini-games (§6.3) ----------
function play(){
  if(asleep())return;   // E7: games are always playable; after the first sessionLimits.games they are just for fun (no bond)
  if(S.needs.play>=NeedsV2.full)talk(B('play_full'),1800);   // games are never refused
  SFX('ui_panel_open');const start=g=>{sess.games++;S.needs.rest=clamp(S.needs.rest-5);g(0)};
  // Play picker (spec v0.3 §0; Night Sky cut): signature Pairs game (daily +3) + Builder on day 1, the runner at bond 70 (spec v0.6; bond 140 unlocks no game)
  playMenu(start)}   // Wave 3 (Dec 20): the Play menu is 3 options: Music / Games / Song Jar
// Wave 3: Music = Echo It Back (the only music game today; a later 2nd/3rd music game would get a <=3 option Music sub-menu).
// Games = the family games (Pairs, Dig, Catch, Run, Stack as unlocked), paged so each page shows <=3 options, plus a Back pill.
function playChoices(list,cb){choices(list,cb);const ch=ov.querySelector('.choices');if(ch)ch.classList.add('playmenu');
  return ch}
function playMenu(start){start=start||(g=>{sess.games++;S.needs.rest=clamp(S.needs.rest-5);g(0)});
  const top=[[GROUND()?'⚽':'✨','Games'],['🎵','Music']];
  const ch=playChoices(top,i=>{if(i===0)gamesMenu(start);else musicMenu(start)});
  if(ch){ch.classList.add('playtop');
    const gb=ch.querySelector('.btn[data-i="0"]'),mb=ch.querySelector('.btn[data-i="1"]');
    if(gb){gb.classList.add('pm-games');if(window.PIXEL){const g=gb.querySelector('.pxi');if(g)g.outerHTML=PIXEL.icon('play')}}
    if(mb)mb.classList.add('pm-music')}}
function gamesMenu(start){const G=gamesFor().filter(x=>x[2]!==echoBackGame);
  const L=G.map(x=>[x[0],x[1],null]);
  playChoices(L,i=>start(G[i][2]));
  const ch=ov.querySelector('.choices');if(!ch)return;ch.classList.add('gameslist');
  const hint=ch.querySelector('.hint'),bk=document.createElement('button');bk.type='button';bk.className='btn playnav';bk.id='playback';
  bk.innerHTML='<span class="lbl">Back</span>';ch.insertBefore(bk,hint);
  pickTap(bk,null,()=>{ov.innerHTML='';playMenu(start)})}
function musicMenu(start){const M=[];   // [emoji, label, open, pixel icon]: every Music item has its own pixel icon (px/i_*.png)
  const e=gamesFor().find(x=>x[2]===echoBackGame);if(e)M.push(['🎵',e[1],()=>start(e[2]),'echoback']);
  if(window.JamPad)M.push(['🎹','Jam Pad',()=>start(jamPadGame),'jampad']);
  if(window.Duet)M.push(['🎶',Duet.title,()=>start(duetGame),'duet']);   // Wave 5.1: Duet with a Friend (3rd Music item, the Wave 3 limit)
  if(window.Harmonies)M.push(['🌸',Harmonies.title,()=>start(harmoniesGame),'harmonies']);   // Wave 6+: Harmonies (ear-training + harmony by ear)
  // Cohesion P2: Song Jar is not a game: it lives in the Memory Book (Music tab), one tap away, and on every "Found ...!" chip
  playChoices(M.map(x=>[x[0],x[1],null]),i=>M[i][2]());
  const ch=ov.querySelector('.choices');if(!ch)return;ch.classList.add('musiclist');
  if(window.PIXEL)ch.querySelectorAll('.btn[data-i]').forEach(b=>{const m=M[+b.dataset.i],g=b.querySelector('.pxi');if(m&&g)g.outerHTML=PIXEL.icon(m[3])});
  const hint=ch.querySelector('.hint'),bk=document.createElement('button');bk.type='button';bk.className='btn playnav';bk.id='playback';
  bk.innerHTML='<span class="lbl">Back</span>';ch.insertBefore(bk,hint);
  pickTap(bk,null,()=>{ov.innerHTML='';playMenu(start)})}
let GT=0;   // game token: a pending next-round timer is dropped if the child left the game
function gamesFor(){const fox=GROUND(),G=GG(),L=[[G.icons.pairs,G.titles.pairs,memoryGame],[G.icons.dig,G.titles.dig,linesGame]];
  if(gameOpen('catch'))L.push([G.icons.catch||(fox?'🍓':'🌟'),G.titles.catch,catchGame]);
  if(gameOpen('run'))L.push([G.icons.run||(fox?'🍂':'✨'),G.titles.run,runGame]);
  if(gameOpen('stack'))L.push([G.icons.stack||(fox?'🥞':'☁️'),G.titles.stack,stackGame]);if(window.EchoBack)L.push(['🎵',EchoBack.title,echoBackGame]);return L}   // bond 70 (Talent 1); bond 140 unlocks no game (spec v0.6)
// Batch F/G: Echo It Back (echoback.js). Always in the Play list; no fail state. A round (5 matches, or the soft stop at 10 tunes)
// ends at Home. Bond: the first 2 finished rounds a session (and never in fun-only play). Stickers + their tunes go in the Memory Book.
function echoBackGame(mode,opts){if(!window.EchoBack)return;gameShell(EchoBack.title);let tunes=0,stick=0;const gs=$('#gs');gs.classList.add('eibgame');$('#toast').classList.remove('on');
  gs.insertAdjacentHTML('beforeend',`<div class="eibecho creature" id="cr">${svg(S.kind,S.g,'happy')}</div>`);let done=false;S.eib=S.eib||{};
  $('#quit').onclick=()=>{EchoBack.stop();endGame(done)};
  EchoBack.ready.then(()=>{if($('#gs')!==gs||!EchoBack.data)return;EchoBack.start({gs,fam:FID(),tier:Math.min(4,glowNow()),lowfx:lowFx(),state:S.eib,save,
    band:S.ageBand||'7-8',kid:kidId(),mode:mode==='invite'?'invite':'play',color:S.g.coat,firstJar:(opts&&opts.firstJar)||null,tune:(opts&&opts.tune)||null,
    line:(k,x)=>{if(/^eib_ancient/.test(k)&&window.DialogueEngine)DialogueEngine.noteEvent(S,'eib_ancient',now());return B(k,eibVars(x))},talk:(l,ms)=>talk(l,ms),react:e=>react(e),
    hasSticker:t=>S.stickers.includes(t),
    onSticker:(t,tune)=>{stick++;S.stickers.push(t);(S.eibSongs=S.eibSongs||{})[t]=tune;SFX('memory_pair_found');save()},
    onTune:r=>{tunes++;S.needs.play=clamp(S.needs.play+C.restore.play);save()},
    onRound:o=>{done=true;sess.eibRounds=(sess.eibRounds||0)+1;if(sess.eibRounds<=2&&!funOnly())addBond(0,true,sess.eibRounds===2?'game':'care');save()},
    onDone:()=>{if($('#gs')!==gs)return;EchoBack.stop();   // Cohesion P2: the round ends on the shared music end card
      musicEndCard({mode:'eib',did:[tunes>1?`We sang ${tunes} tunes together!`:'We sang together!',stick?'You got a new sticker!':''],onAgain:()=>echoBackGame()})}});if(mode!=='invite')musicLesson('echoback');});}

// Cohesion P4: hands-on mini-lessons for the 4 music modes (first 2 visits per child, ? replays) and quick visual explainers before a
// child's first play of each mini-game (? replays). Automated browsers (navigator.webdriver) skip the automatic ones unless
// localStorage echo-dev-lessons = '1' ('0' turns them off anywhere), like the warm-up hook, so the older phone suites keep their flow.
function lessonsOn(){let f=null;try{f=localStorage.getItem('echo-dev-lessons')}catch(e){}if(f==='1')return true;if(f==='0')return false;return typeof navigator!=='undefined'&&!navigator.webdriver&&typeof document!=='undefined'}
const LESSONS={
  harmonies:{text:"Listen to my note! Then tap another note to hear it with mine. When they sound sweet together, tap Pick this one!"},
  echoback:{text:"First listen to my tune, then tap the same glowing pads back to me!"},
  duet:{text:"I'll play a little line, then you answer with any notes you like. We're making a song together!"},
  jampad:{text:"Tap a beat, add a bass, then add a melody. They loop together!",steps:['🥁 Beat','🎸 Bass','🎵 Melody']}};
function helpBtn(kind,id){const top=document.querySelector('#app>.top'),q=top&&top.querySelector('#quit');if(!top||!q||!lessonsOn())return;
  top.querySelectorAll('.helpq').forEach(b=>b.remove());const b=document.createElement('button');b.type='button';b.className='btn small helpq';b.id='helpq';b.textContent='?';
  b.setAttribute('aria-label',kind==='lesson'?'Show me how to play':'How to play');top.insertBefore(b,q);
  b.onclick=()=>{SFX('ui_tap');if(kind==='lesson')showLesson(id,true);else showExplainer(id,true)}}
function showLesson(id,replay){const gs=$('#gs'),L=LESSONS[id];if(!gs||!L)return;gs.querySelectorAll('.mlesson').forEach(e=>e.remove());
  if(id==='harmonies'&&window.Harmonies&&Harmonies.cur&&Harmonies.cur.mode!=='harmony')Harmonies.cur.setMode('harmony');   // the ear lesson happens on the live Play harmony pads
  const el=document.createElement('div');el.className='mlesson';el.id='mlesson';el.dataset.lesson=id;el.setAttribute('role','dialog');
  el.innerHTML='<p>'+L.text+'</p>'+(L.steps?'<div class="mlsteps">'+L.steps.map(s=>'<span>'+s+'</span>').join('')+'</div>':'')+'<div class="mlacts"><button type="button" class="mlskip">Skip</button><button type="button" class="mlgot">Got it!</button></div>';
  gs.appendChild(el);
  const hi=[];if(id==='jampad'){const d=gs.querySelector('.jp-inst[data-inst="cozy_kit"]'),b=gs.querySelector('.jp-inst[data-inst="sub_bass"]'),m=gs.querySelector('.jp-inst[data-inst="natural"]');[d,b,m].forEach(x=>{if(x){x.classList.add('lessonhi');hi.push(x)}})}
  const close=()=>{el.remove();hi.forEach(x=>x.classList.remove('lessonhi'))};
  el.querySelector('.mlskip').onclick=close;el.querySelector('.mlgot').onclick=close}
function musicLesson(id){helpBtn('lesson',id);if(!lessonsOn())return;const C=S.lessonCounts=S.lessonCounts||{};C[id]=(C[id]||0)+1;save();
  if(C[id]<=2)showLesson(id,false)}
// ---- game explainers
let explainPause=false;
function runHintCopy(){const G=GG(),fox=G.runnerKind==='jump',f=FID();
  if(f==='whimber')return 'Hold to dive down hills, let go to soar!';
  if(f==='slyte')return 'Hold to dig underground, let go to burst up!';
  if(f==='cloverkin')return 'Tap to hop, and tap again to double hop!';
  if(f==='tidelings')return 'Hold to swim up, let go to drift down!';
  if(f==='glimmerlings')return 'Tap to bounce, and hold to glide!';
  return 'Tap to hop over bumps and catch music notes!'}
// Pairs explainer: two matching face-up cards from the current family Pairs deck (same art the board shows), not a generic card emoji
function pairsExplainerArt(){const deck=GG().memoryDeck||[],it=String(deck[0]||'back').replace(/[^a-z0-9_]/g,''),src='px/mem/'+SPR()+'_'+it+'.png';
  return '<i class="gxpcard" style="background-image:url('+src+')"></i><i class="gxpcard" style="background-image:url('+src+')"></i>'}
const EXPLAIN={
  run:{art:'<i>🏃</i><i>♪</i>',text:()=>runHintCopy()},
  pairs:{art:pairsExplainerArt,text:()=>'Flip two cards to find a match! In Listen mode, match by sound.'},
  catch:{art:'<i>🧺</i><i>🍓</i>',text:()=>'Slide or tap left and right to catch falling treats and notes!'},
  dig:{art:'<i>⛏️</i><i>✨</i>',text:()=>'Tap the glowing spots to dig up treasures and notes!'},
  stack:{art:'<i>🧱</i><i>⬆️</i>',text:()=>'Tap when the block lines up to stack as high as you can!'}};
function showExplainer(id,replay){const gs=$('#gs'),X=EXPLAIN[id];if(!gs||!X)return;gs.querySelectorAll('.gexplain').forEach(e=>e.remove());
  const title=String((GG().titles||{})[id]||'How to play').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  const el=document.createElement('div');el.className='gexplain';el.id='gexplain';el.dataset.game=id;
  el.innerHTML='<div class="gxcard" role="dialog" aria-label="How to play"><div class="gxart" aria-hidden="true">'+(typeof X.art==='function'?X.art():X.art)+'</div><h3>'+title+'</h3><p>'+X.text()+'</p><div class="gxacts"><button type="button" class="gxskip">Skip</button><button type="button" class="gxplay">Play!</button></div></div>';
  gs.appendChild(el);explainPause=true;
  const close=()=>{el.remove();explainPause=false};
  el.querySelector('.gxskip').onclick=close;el.querySelector('.gxplay').onclick=close;el.onclick=e=>{if(e.target===el)close()}}
function gameExplainer(id){explainPause=false;helpBtn('game',id);if(!lessonsOn())return;const G=S.gameSeen=S.gameSeen||{};if(G[id])return;G[id]=1;save();showExplainer(id,false)}
function gameShell(title){GT++;if(window.MusicFX&&MusicFX.motifStop)MusicFX.motifStop();myMusicStop();if(window.BandJam)BandJam.stop();ov.innerHTML='';   // O1: a Home chooser left open in #overlay (outside #app) must not stay over a game started by script
  if(sess.gameT0)NeedsV2.playCost(S.needs,now()-sess.gameT0);sess.gameT0=now();{const t=title.toLowerCase(),TT=GG().titles||{},own=Object.keys(TT).find(k=>TT[k].toLowerCase()===t);curGame=own?own:/pairs/.test(t)?'pairs':/den dig|nest weave/.test(t)?'dig':/dash|glide/.test(t)?'run':/catch/.test(t)?'catch':/tower|steps/.test(t)?'stack':/echo it back/.test(t)?'eib':null;if(curGame)(S.gameCounts=S.gameCounts||{})[curGame]=(S.gameCounts[curGame]||0)+1}if(window.Music&&(curGame==='eib'||title==='Jam Pad'||(window.Duet&&title===(Duet.short||'Duet'))||(window.Harmonies&&title===Harmonies.title))){if(Music.fade)Music.fade(.9);else Music.stop()}   // music games (Echo It Back, Jam Pad, Duet, Harmonies): no background loop under the notes; home() brings it back on Done
  else if(window.Music){const fox=GROUND(),MG=(FAMD().music||{}).games||{},M={pairs:fox?'shiny_pairs':'starlight_pairs',dig:fox?'fort_builder':'hollow_builder',catch:fox?'berry_catch':'starfall_catch',stack:fox?'pancake_tower':'cloud_steps',run:fox?'meadow_dash':'moonlight_glide'};gameLoop=MG[curGame]||M[curGame]||M.run;if(!((curGame==='run'||curGame==='catch')&&window.SongJar&&SongJar.myMusicOn&&SongJar.myMusicOn()&&myMusicStart()))Music.game(gameLoop)}const _t=document.getElementById('toast');if(_t)_t.classList.remove('on');h(`<div class="top"><b>${title}</b><button class="btn small" id="quit">Done</button></div><div class="scene ${E().bg}" id="gs"><div class="bubble" id="b" style="top:3%"></div></div>`);$('#quit').onclick=()=>{endGame(false)}}
// Wave 5.1: Duet with a Friend (duet.js). A visiting Echo from another family; pads only. Fills the Play need gently, like Echo It Back.
function duetGame(){if(!window.Duet||!window.EchoBack)return;gameShell(Duet.short||'Duet');   /* short top-bar title (design 3.3): the full name would push Done off 375/390 beside the voice pill */const gs=$('#gs');gs.classList.add('eibgame');$('#toast').classList.remove('on');
  gs.insertAdjacentHTML('beforeend',`<div class="eibecho creature" id="cr">${svg(S.kind,S.g,'happy')}</div>`);
  $('#quit').onclick=()=>{Duet.stop();endGame(false)};let turns=0;
  EchoBack.ready.then(()=>{if($('#gs')!==gs||!EchoBack.data)return;Duet.start({gs,fam:FID(),tier:Math.min(4,glowNow()),lowfx:lowFx(),band:S.ageBand||'7-8',kid:kidId(),color:S.g.coat,
    friendArt:fid=>{const seed=((S.oseed||7)*31+fid.length)>>>0,v=window.PIXEL?PIXEL.variant(seed,fid):{};   // the family's base look: its sheets exist for every palette (no 404 probe)
      return ART.creature(fid,{seed,pal:v.pal,fluff:v.fluff,look:(FAMILIES[fid]||{}).look_base},'happy')},
    talk:(t,ms)=>talk(t,ms),react:e=>react(e),
    onTurn:()=>{turns++;S.needs.play=clamp(S.needs.play+C.restore.play);save()},
    onDone:r=>{if($('#gs')!==gs)return;Duet.stop();musicEndCard({mode:'duet',did:[turns>1?`We played ${turns} songs with a friend!`:'We made music with a friend!'],tune:r&&Array.isArray(r.steps)&&r.steps.length>=2?{steps:r.steps,bpm:r.bpm||96,title:r.title||'My Solo',label:'Hear my solo',min:2}:null,onAgain:()=>duetGame()})}});musicLesson('duet');});}
// Wave 6+: Harmonies. Gentle ear-training (Sing it back) and harmony by ear (Play harmony), in the family's own scale colour.
function harmoniesGame(){if(!window.Harmonies||!window.EchoBack)return;const mine=jarTunes()[0]||null;gameShell(Harmonies.title);const gs=$('#gs');gs.classList.add('eibgame');$('#toast').classList.remove('on');
  gs.insertAdjacentHTML('beforeend',`<div class="eibecho creature" id="cr">${svg(S.kind,S.g,'happy')}</div>`);
  let done=false;$('#quit').onclick=()=>{Harmonies.stop();endGame(done)};   // Cohesion P1: a finished round = Play credit + the warm goodbye line, like Echo It Back / Duet
  EchoBack.ready.then(()=>{if($('#gs')!==gs||!EchoBack.data)return;Harmonies.start({gs,fam:FID(),lowfx:lowFx(),color:S.g.coat,
    myTune:mine,   // Cohesion P2: "My tune" = Harmonies over the child's newest saved or found tune
    talk:(t,ms)=>talk(t,ms),react:e=>react(e),
    onTurn:()=>{done=true;S.needs.play=clamp(S.needs.play+C.restore.play);save()},
    onDone:r=>{if($('#gs')!==gs)return;Harmonies.stop();
      musicEndCard({mode:'harmonies',did:[`We made ${r.turns} sweet harmonies!`],tune:r.steps?{steps:r.steps,bpm:96,title:'Our Harmony Tune',label:'Hear our tune',min:2}:null,onAgain:()=>harmoniesGame()})}});musicLesson('harmonies');});}
function jamPadGame(initialInst,dropTune){if(!window.JamPad)return;gameShell('Jam Pad');const gs=$('#gs');gs.classList.add('jampadgame');$('#toast').classList.remove('on');let notes=0;const bye=()=>{JamPad.stop();endGame(notes>=JAM_CREDIT)};$('#quit').onclick=bye;JamPad.start({gs,fam:FID(),echo:svg(S.kind,S.g,'happy'),initialInst:typeof initialInst==='string'?initialInst:null,lowfx:lowFx(),
    tunes:jarTunes(),ancientTunes:ancientJamTunes(),dropTune:dropTune&&(Array.isArray(dropTune.steps)||(dropTune.ancient&&Array.isArray(dropTune.notes)))?dropTune:null,   // Cohesion P2: "Drop in a tune" (the child's saved + found tunes)
    onSaved:()=>{if($('#gs')!==gs)return;musicEndCard({mode:'jampad',did:['Your jam is safe in the Song Jar!'],againLbl:'Keep jamming',onAgain:()=>{},onDone:bye,stop:()=>JamPad.stop(),get finished(){return notes>=JAM_CREDIT}})},
    onNote:()=>{if(++notes%JAM_CREDIT===0&&notes<=3*JAM_CREDIT){S.needs.play=clamp(S.needs.play+C.restore.play);save()}},   // Cohesion P1: real jamming fills Play, like the turns in Duet
    onDone:()=>{if($('#gs')!==gs)return;bye()}});musicLesson('jampad');}
const JAM_CREDIT=12;   // Jam Pad: every 12 pad notes (up to 3 times) = one Play turn; leaving after at least 12 notes = a finished session
let curGame=null;
// Nov 3 (LIST #6): a game's minutes (gameShell -> endGame) cost rest + food (needs.js playCost)
function endGame(finished,next){GT++;myMusicStop();if(window.BandJam)BandJam.stop();if(sess.gameT0){NeedsV2.playCost(S.needs,now()-sess.gameT0);sess.gameT0=0}if(finished)fwTick(null,curGame);if(sess.afterOneMore){sess.afterOneMore=0;save();home();return setTimeout(()=>{talk(B('after_one_more'),2600);setTimeout(fwTimeToGo,2700)},500)}if(window.NeedSelect)NeedSelect.pressures(S.needs,CID(),tod());if(finished){needMet('playful');S.needs.play=clamp(S.needs.play+C.restore.playFinish);if(window.SongJar&&['pairs','dig','stack','eib'].includes(curGame))SongJar.addNotes(2,curGame)}save();
  if(typeof next==='function')return next();   // Cohesion P2: a bridge from an end card goes straight on to the next activity (never via Home)
  home();if(finished)talk(B('game_end'));maybeChat()}
const funOnly=()=>sess.games>C.sessionLimits.games;   // E7: past the session's bond games, play is just for fun
function roundDone(round,next,stay){S.needs.play=clamp(S.needs.play+C.restore.play);if(funOnly());else if(round>=2)addBond(0,true,'game');else addBond(0,true,'care');
  // signature-only daily bonus (spec §0/§4): first signature round of the day
  
  const t=GT;if(round>=2){if(!stay)setTimeout(()=>{if(t===GT)endGame(true)},2200)}else setTimeout(()=>{if(t===GT)next(round+1)},2200)}


// ---------- needs v2 §4: away timeline (note, kind leave) and holiday mode. Bond is frozen, never lowered; nothing guilt-y ----------
const nvVars=()=>({child:S.child||'friend',name:Postcards.signName(S.g&&S.g.name)||'your friend',   // C1: away cards sign with the given name, never the family
  fav:S.g.fav||''});
const NVK={note:'away_note',leave:'leave_postcard',leave2:'away_postcard_day7',holidayStart:'holiday_start',holidayBack:'holiday_end'};
const nvB=k=>B(NVK[k],nvVars()),nvLine=k=>(nvB(k)||{}).text||'';
function awayOnHome(){   // called from home(true): one gentle beat per open, no counting of days out loud
  if(sess.holidayBack){sess.holidayBack=0;return talk(nvB('holidayBack'),3200),true}
  if(sess.awayNote){sess.awayNote=0;remember(nvLine('note'),'note_'+new Date(now()).toDateString());talk(nvB('note'),5200);return true}
  if(sess.awayTreasure){sess.awayTreasure=0;S.treasures=S.treasures||[];S.treasures.push(E().treasure);remember(FUI().awayTreasure,'away_treasure');try{lvFound()}catch(e){}return true}
  return false}
function leaveScreen(){const L=S.left,canVisit=!L.revisited&&now()-L.at<14*864e5;if(now()>=L.card2&&!L.card2Shown){L.card2Shown=1;remember(nvLine('leave2'),'leave2')}
  if(!(S.memTags||[]).includes('leave'))remember(nvLine('leave'),'leave');save();
  h(`<div class="top"><b>${S.g.name}</b></div><div class="scene ${E().bg} pxscene" id="lv"><div class="mcard leavecard"><div class="mtop">${PI('✉️')}<span class="mt">A postcard</span></div><p class="mline">${nvLine('leave')}</p>${L.card2Shown?`<p class="mline">${nvLine('leave2')}</p>`:''}
    <div class="row">${canVisit?`<button class="btn" id="lvvisit">Visit ${S.g.name} again</button>`:''}<button class="btn" id="lvnew">Find a new friend</button><button class="btn small" id="lvbook">${PI('📖')}</button></div></div></div>`);
  if(canVisit)$('#lvvisit').onclick=()=>{L.revisited=1;delete S.left;S.leftBefore=L;for(const k in S.needs)S.needs[k]=70;S.last=now();save();home(true)};   // D4: once, same Echo, needs 70
  $('#lvnew').onclick=()=>{(S.wild=S.wild||[]).push({name:S.g.name,kind:S.kind,family:S.g.family,bond:S.bond,stage:stage(),memories:S.memories.slice(),left:L.at});archiveEcho('left');S.setupDone=0;S.origin={};save();orSeen()};
  $('#lvbook').onclick=()=>{try{book()}catch(e){}}}
function holidaySet(on,until){S.holiday=on?{on:true,since:now(),until:until||null}:{on:false};save()}
// ---------- Games v2 shared kit (games_v2.md §3.0): flat rewards, best store, end card, HUD best, bonus glow, quiet auto-Easy ----------
const GTU=()=>window.GAMES_TUNING;
function gameReward(t0){const R=GTU().REWARD,n=(now()-t0)/1000<R.quitEarlyS?R.quitEarlyRounds:R.roundsPerGame;for(let i=0;i<n;i++)S.needs.play=clamp(S.needs.play+C.restore.play);if(funOnly());else if(n===R.roundsPerGame)addBond(0,true,'game');else addBond(0,true,'care');return n}   // needs v2 §2: +4 per finished game (6 a day); an early Done still counts as a visit
function bestStore(){S.best=S.best||{};['run','builder','dig','catch','stack'].forEach(k=>S.best[k]=S.best[k]||{});return S.best}
// Difficulty is never announced to the child, so each game keeps one personal best across levels.
function bestGet(gm,l){return Object.values(bestStore()[gm]).reduce((best,b)=>Math.max(best,(b&&b.score)||0),0)}
function bestPut(gm,l,score,haul){const B=bestStore()[gm],o=B[l]=B[l]||{score:0},was=bestGet(gm,l),isBest=score>was,oldHaul=Object.values(B).reduce((best,b)=>Math.max(best,(b&&b.haul)||0),0),hb=haul!=null&&haul>oldHaul;if(isBest){o.score=score;o.at=now()}else if(was>(o.score||0))o.score=was;if(hb)o.haul=haul;else if(oldHaul>(o.haul||0))o.haul=oldHaul;return {isBest,was,haulBest:hb,haul:o.haul||0}}
function v2State(gm){S.v2=S.v2||{};return S.v2[gm]=S.v2[gm]||{games:0,short:0,easy:false}}
function v2Level(gm,key){const st=v2State(gm),set=S[key]||'auto';if(window.Difficulty)return Difficulty.level(gm,{band:S.ageBand,set,games:st.games,autoEasy:st.easy});if(set!=='auto')return set;if(st.games<2)return 'easy';return st.easy?'easy':'standard'}   // never announced to the child
// Music School step 1: Catch / Stack / Run / Dig on 'auto' play at the child's quiet dial (blended easy/standard/bigkid params);
// a set level (dev tools / an old save) still wins with that preset. The level name kept for best records = the nearest preset.
const DIAL_ENG={catch:()=>window.CatchEngine,stack:()=>window.StackEngine,run:()=>window.RunnerEngine,dig:()=>window.LinesEngine};
function v2Params(gm,set,fallback){const E=DIAL_ENG[gm]&&DIAL_ENG[gm]();if((set||'auto')!=='auto'||!window.Difficulty||!Difficulty.dial||!mlOn()||!E||!E.table)return {level:fallback()};
  const d=Difficulty.dial(gm,{set:'auto',ml:mlGet()});const tab=gm==='run'?E.table(GG().runnerKind):E.table();return {level:Difficulty.nearest(d),L:Difficulty.blend(tab,d),dial:d}}
function v2Count(gm,score,succ){mlReport(gm,succ);const A=GTU().AUTO_EASY,th=A[gm],st=v2State(gm);st.games++;if(score<th)st.short++;else st.short=0;if(st.short>=A.shortInARow)st.easy=true;if(score>=A.backUpAt*th){st.easy=false;st.short=0}}
const GLOW=[0,1].map(i=>{const im=new Image();im.src=`px/fx/glow${i}.png`;return im});
function drawGlow(cx,x,y,t){const im=GLOW[lowFx()?0:(t/250|0)%2];if(im.complete&&im.naturalWidth)cx.drawImage(im,Math.round(x-20),Math.round(y-20))}
function hudBest(gm,l){const b=bestGet(gm,l);return b?`<span class="g2hud" id="g2best"><i></i>${b}</span>`:''}
// Cohesion P1: end-card headlines per family game (warm sentence case, like the rest of Echo); '_' = any other family
const G2TITLE={run:{whimber:'What a glide!',tidelings:'What a glide!',glimmerlings:'What a ride!',_:'What a run!'},
  dig:{slyte:'What a den!',whimber:'What a nest!',twitchel:'What a tumble!',cloverkin:'What a garden!',tidelings:'What a reef!',glimmerlings:'What a dig!',_:'What a build!'},
  catch:{_:'What a catch!'},stack:{whimber:'What a sky stair!',_:'What a tower!'}};
const g2Title=gm=>{const T=G2TITLE[gm]||{};return T[FID()]||T._||'What fun!'};
function endCard(o){const gs=$('#gs');if(!gs||$('.g2card'))return;sess.afterGame=1;const low=lowFx(),n=gameReward(o.t0);window.__g2rounds=n;
  const bl=o.firstEver?'Our first best!':o.isBest?'New best!':`Best ${o.best}`;
  const tn=o.tune||(o.runSong?Object.assign({label:'Hear your run',title:'My Run Song',bpm:108,min:4},o.runSong,{band:false}):null);   // Meadow Dash: replay + Save tune only
  const runSongHtml=tuneHTML(tn);
  // Cohesion P2: one clean card. Headline, score + best, the game's own tune, the found tune (if any) and at most one bridge button.
  const ph=o.jarPhrase&&o.jarPhrase.title?o.jarPhrase:null,br=gameBridge(o,ph);
  const mmOk=!br&&(o.game==='run'||o.game==='catch')&&window.SongJar&&SongJar.myMusicSource&&!!SongJar.myMusicSource(),mmOn=mmOk&&SongJar.myMusicOn();
  const extra=!ph&&!o.jamUnlock&&o.extra&&o.extra[0]?`<div class="g2x">${o.extra[0]}</div>`:'';
  const mmHtml=mmOk?`<button type="button" class="g2mymusic${mmOn?' on':''}" id="g2mymusic" aria-pressed="${mmOn?'true':'false'}">🎶 My music</button>`:'';
  gs.insertAdjacentHTML('beforeend',`<div class="g2card${low?' low':''}" role="dialog" aria-label="${g2Title(o.game)}"><b class="g2title">${g2Title(o.game)}</b><div class="g2num"><span id="g2n">${o.score}</span> ${o.unit}</div><div class="g2bl${o.isBest||o.firstEver?' gold':''}">${bl}</div>${extra}${runSongHtml}${ph||(o.jarVoices&&o.jarVoices.length)?`<button type="button" class="g2jar" id="g2jar">✨ ${[ph?'Found '+ph.title+'!':'',o.jarVoices&&o.jarVoices.length?'New voice: '+o.jarVoices[0].label+'!':''].filter(Boolean).join(' · ')}</button>`:''}${br?br.html:''}${mmHtml}<div class="g2btns"><button class="btn" id="g2again">Play again</button><button class="btn" id="g2done">Done</button></div></div>`);
  cardNudge(gs);
  if(ph&&Array.isArray(ph.steps))setTimeout(()=>{if($('#g2jar')&&!handing)playJarPhrase(ph.steps,ph.bpm,ph.fam,()=>$('#g2jar'))},o.game==='stack'?3400:1500);   // the end card plays the found tune once
  if(br)br.wire();
  SFXm('run_finale',{vol:.7});save();
  $('#g2done').onclick=()=>endGame(true);if($('#g2jar'))$('#g2jar').onclick=()=>openSongJar();
  if(runSongHtml)tuneWire(gs.querySelector('.g2card'),tn);
  if($('#g2mymusic'))$('#g2mymusic').onclick=()=>{const b=$('#g2mymusic'),on=SongJar.setMyMusic(!SongJar.myMusicOn());b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');SFX('ui_tap');if(on)myMusicStart();else myMusicStop(true)};
  $('#g2again').onclick=()=>{fwTick(null,curGame);sess.games++;S.needs.rest=clamp(S.needs.rest-5);save();o.onAgain()}}
// the closing line never covers a results card: a long line nudges the card down
function cardNudge(gs){const cd=gs.querySelector('.g2card');if(!cd)return;{const iv=setInterval(()=>{if(!cd.isConnected)return clearInterval(iv);const b=gs.querySelector('.bubble');if(!b||b.style.display==='none'||!b.textContent.trim())return;const s=cd.getBoundingClientRect().height/cd.offsetHeight||1,ov=b.getBoundingClientRect().bottom+4*s-cd.getBoundingClientRect().top;if(ov>0)cd.style.setProperty('top',Math.min(gs.offsetHeight-cd.offsetHeight-4,cd.offsetTop+ov/s)+'px','important')},150)}}
// ---------- Cohesion Phase 2: games and music as one ----------
// jarTunes: the child's saved and found tunes, newest first ({title, steps, ticks?, bpm, fam}); Jam Pad "Drop in a tune" and Harmonies "My tune"
function jarTunes(){if(!window.SongJar)return [];const j=SongJar.load();
  const L=(j.myTunes||[]).map(t=>({title:t.title,steps:t.steps.slice(),ticks:t.ticks,bpm:t.bpm,fam:t.fam,at:t.savedAt||0})).concat((j.phrases||[]).map(p=>({title:p.title,steps:p.steps.slice(),bpm:p.bpm,fam:p.fam||FID(),at:p.foundAt||0})));
  return L.sort((a,b)=>b.at-a.at).slice(0,8)}
// ancientJamTunes: the Ancient Echoes this child has met, across every family (Songbook ml.met, h>0), current family first, then in the
// order they were first heard. Each carries its whole sung hook (echo notes [degree, octave, ticks, half-steps], tpb 12) for Jam Pad to drop in.
function ancientJamTunes(){let H=[];try{H=window.EchoBack&&EchoBack.ancientHeard?EchoBack.ancientHeard(kidId()):[]}catch(e){H=[]}
  const seen=new Set(),cur=FID(),L=[];
  H.forEach(t=>{if(!t||!t.id||seen.has(t.id)||!t.echo||!Array.isArray(t.echo.n))return;seen.add(t.id);
    L.push({id:t.id,title:String(t.title||'Ancient Echo'),fam:t.fam,ancient:true,notes:t.echo.n.map(x=>x.slice()),tpb:t.echo.tpb||12,bpm:(t.echo.bpm||t.bpm)||96,order:(t.heard&&t.heard.o)||0})});
  return L.filter(t=>t.fam===cur).concat(L.filter(t=>t.fam!==cur).sort((a,b)=>a.order-b.order))}
// jarFind: a game finds the next of the family's own 10 tunes (SongJar.FAM_PHRASES), named after the family's game; null once all are found
function jarFind(game){if(!window.SongJar||!SongJar.discoverPhrase)return null;const d=SongJar.discoverPhrase({fam:FID(),source:(GG().titles||{})[game]||'Echo'});return d&&d.isNew?d.phrase:null}
// handoff: smooth hand-off from an end card into the next activity. The card's sounds stop, the game loop fades out (Music.fade) under a
// soft 3-note cadence that comes home to do in the family's own voice, then the next screen opens (never via Home, so the ambient
// soundscape stays asleep and the Home theme never starts in between).
let handing=0;
function handoff(go){if(handing&&now()-handing<1500)return;handing=now();myMusicStop();if(window.BandJam)BandJam.stop();if(window.JamPad&&JamPad.stopSong)JamPad.stopSong();
  const f=FID(),cad=[4,2,0],faded=!!(window.Music&&Music.fade);if(faded)Music.fade(.8);else if(window.Music)Music.stop();
  cad.forEach((s,i)=>setTimeout(()=>{try{if(window.EchoBack)EchoBack.playNote(f,s,{vol:.42-.06*i})}catch(e){}},i*170));
  window.__handoff={at:now(),cadence:cad.slice(),faded,from:curGame};
  document.querySelectorAll('.g2card button').forEach(b=>b.disabled=true);
  setTimeout(()=>{handing=0;go()},620)}
// gameBridge: at most one gentle bridge on a game's end card. A new Jam Pad sound -> try it (the found tune drops in with it); a found tune ->
// "Sing it back to me?" (Echo It Back opens with that exact tune) or, every third time, "Drop it in Jam Pad!".
function gameBridge(o,ph){if(sess.afterOneMore)return null;const tune=ph&&Array.isArray(ph.steps)&&ph.steps.length>=3?ph:null;
  if(o.jamUnlock&&window.JamPad)return {html:`<div class="g2unlock g2unlock1" id="g2unlock"><button type="button" class="btn g2bridge g2unlock-btn" id="g2tryjam">${o.jamUnlock.type==='toy'?'✨ New song toy!':'✨ New sound!'} 🎹 Try ${o.jamUnlock.name}</button></div>`,wire:()=>{const b=$('#g2tryjam');if(b)b.onclick=()=>{save();handoff(()=>endGame(true,()=>jamPadGame(o.jamUnlock.id,tune)))}}};
  if(!tune||!window.EchoBack)return null;
  const jam=!!window.JamPad&&((S.bridgeN=(S.bridgeN||0)+1)%3===0);
  return {html:`<button type="button" class="btn g2bridge" id="g2bridge" data-to="${jam?'jampad':'eib'}">${jam?'🎹 Drop it in Jam Pad!':'🎤 Sing it back to me?'}</button>`,
    wire:()=>{const b=$('#g2bridge');if(b)b.onclick=()=>handoff(()=>endGame(true,()=>jam?jamPadGame(null,tune):echoBackGame('play',{tune:{id:'jar:'+tune.id,title:tune.title,steps:tune.steps.slice(),ticks:tune.ticks,bpm:tune.bpm}})))}}}
// musicBridge: after a music mode, one gentle bridge back to the games that find new tunes
function musicBridge(){if(sess.afterOneMore)return null;const c=gameOpen('catch');
  return {html:`<button type="button" class="btn g2bridge" id="g2bridge" data-to="${c?'catch':'pairs'}">${c?"🎮 Let's catch more tunes!":"🎮 Let's find more tunes!"}</button>`,go:()=>c?catchGame():memoryGame()}}
// musicEndCard: the shared end card for Echo It Back, Duet, Harmonies and Jam Pad, in the same soft Fredoka grammar as the games: what we
// did, one tune (play + optional Save), Play again / Done and at most one bridge. Top-bar Done still leaves at once.
const MUSIC_END={eib:'What a song!',duet:'What a duet!',harmonies:'Our notes bloomed!',jampad:'What a jam!'};
function musicEndCard(o){const gs=$('#gs');if(!gs||gs.querySelector('.g2card'))return;sess.afterGame=1;
  const title=MUSIC_END[o.mode]||'What fun!',did=(o.did||[]).filter(Boolean).slice(0,2);
  const tn=o.tune&&Array.isArray(o.tune.steps)&&o.tune.steps.length>=2?Object.assign({label:'Hear our tune',title:'Our Tune',bpm:100,min:2},o.tune,{band:false}):null,th=tuneHTML(tn),br=musicBridge();
  gs.insertAdjacentHTML('beforeend',`<div class="g2card g2music${lowFx()?' low':''}" role="dialog" aria-label="${title}" data-mode="${o.mode}"><b class="g2title">${title}</b>${did.map(x=>`<div class="g2did">${x}</div>`).join('')}${th}${br?br.html:''}<div class="g2btns"><button class="btn" id="g2again">${o.againLbl||'Play again'}</button><button class="btn" id="g2done">Done</button></div></div>`);
  const cd=gs.querySelector('.g2card');cardNudge(gs);if(th)tuneWire(cd,tn);SFX('run_finale',{vol:.5});
  const fin=()=>o.finished!==false,leave=()=>{if(o.stop)try{o.stop()}catch(e){}};
  $('#g2done').onclick=()=>{leave();if(o.onDone)o.onDone();else endGame(fin())};
  $('#g2again').onclick=()=>{cd.remove();if(window.BandJam)BandJam.stop();if(o.onAgain)o.onAgain()};
  if(br)$('#g2bridge').onclick=()=>{leave();handoff(()=>endGame(fin(),br.go))};
  window.__musicCard={mode:o.mode,at:now()}}

// ---------- Den Dig / Nest Weave state (den_dig.md) ----------
function digState(){return S.dig=S.dig||{games:0,rows:0,best:0}}   // den_dig: replaces S.fort (old saves keep S.fort / S.homesBuilt, unused)
function digLevel(){const f=digState(),set=S.digLevel||S.fortLevel||'auto';
  if(window.Difficulty)return Difficulty.level('dig',{band:S.ageBand,set,games:f.games||0,autoEasy:v2State('dig').easy});
  if((f.games||0)<2)return 'easy';             // the first 2 games ever are Easy
  if(set!=='auto')return set;                  // grown-up toggle (dev tools)
  return v2State('dig').easy?'easy':'standard'}   // quiet auto-Easy after 2 short games (AUTO_EASY.dig)
// home_log_hollow v1: Howling hollow log / Wingsong trunk hollow in the foreground (no fort home). Layers: back, glow_in,
// [Echo], front, glow_out, tail. The glow masks are recoloured from px/aura.json roles at the current glow level.
// H4 hooks (Pixal homes_batchH.json placement + Cole ART_HANDOFF): wild Purrlings (lion/tiger/leopard/cheetah/snowleopard/lynx)
// live in the den at (108,218); the house cat's basket_room (118,230) belongs to twitchel_sunbeam_room, so it only applies in that
// scene (until the scene ships the cat keeps the old basket). Missing anchors in homes.json -> the manifest home (fallback).
const H4_WILD=['lion','tiger','leopard','cheetah','snowleopard','lynx'];
function curLook(){return String((S&&S.origin&&S.origin.animal)||(S&&S.g&&S.g.look)||'').toLowerCase()}
function h4Home(base){if(!S||S.kind!=='cat')return base;const lk=curLook(),sid=(typeof curScene==='function'&&curScene()&&curScene().id)||'';
  if(H4_WILD.includes(lk)){if(sid==='wild_clearing'&&(!HOMES_J||HOMES_J.den_wild))return {...base,k:'den_wild',x:108,y:218};if(!HOMES_J||HOMES_J.den)return {...base,k:'den',x:108,y:218}}
  if(sid==='sunbeam_room'&&(!HOMES_J||HOMES_J.basket_room))return {...base,k:'basket_room',x:118,y:230};
  return base}
// H4 scene split (Pixal h_followup): a Purrling's first scene is the wild-den clearing for the wild cats and the sunbeam room for
// the house cat (art px/scenes/twitchel_<id>_*.png via the twitchel borrow prefix; hotspots twitchel_<id>). Other scenes unchanged.
const H4_SCENE={};function h4Scene(sc){const wild=H4_WILD.includes(curLook()),id=wild?'wild_clearing':'sunbeam_room';
  return H4_SCENE[id]||(H4_SCENE[id]={...JSON.parse(JSON.stringify(sc)),id,title:wild?'The wild den clearing':'The sunbeam room',indoor:!wild,from:sc.id})}
const HOMEPOS=()=>h4Home(FAMD().scene.home);   // per family: manifest scene.home {k: px/home/<k>_*.png + homes.json key, x, y}
function homeKind(){return HOMEPOS().k}
// a home with night art (manifest scene.home.night: px/home/<k>_{back,front}_night.png) shows it at true night
const homeArt=(h,n)=>`px/home/${h.k}_${n}${h.night&&(n==='back'||n==='front')&&tod()==='night'?'_night':''}.png`;
function homeArtSync(){const h=$('#home');if(!h)return;const P=HOMEPOS();if(!P.night)return;const b=h.querySelector('.hb'),f=h.querySelector('.hf');if(b)b.style.backgroundImage=`url(${homeArt(P,'back')})`;if(f)f.style.backgroundImage=`url(${homeArt(P,'front')})`}
function homeProp(cls){const h=HOMEPOS(),k=h.k,u=n=>homeArt(h,n);
  return `<div class="home home-${k}${cls?' '+cls:''}"${cls?'':' id="home"'} style="left:${h.x}px;top:${h.y-SC_OY}px" aria-label="${k==='den'||k==='den_wild'?'Our mossy den':FUI().homeLabel||(k==='log'?'Our hollow log':'Our hollow')}">
    <i class="hb" style="background-image:url(${u('back')})"></i><canvas class="hgl hgi" data-m="${u('glow_in')}"></canvas>${k==='basket_room'?'<i class="hsleep"></i>':''}<i class="hf" style="background-image:url(${u('front')})"></i><canvas class="hgl hgo" data-m="${u('glow_out')}"></canvas><i class="htail"></i></div>`}
const HMASK={};function homeMask(url,pal,lv,cb){const A=PIXEL.AURA,key=url+'|'+pal+'|'+lv;if(HMASK[key])return cb(HMASK[key]);if(!A)return;const ro=A.roles[pal]||Object.values(A.roles)[0];
  const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');x.drawImage(im,0,0);const d=x.getImageData(0,0,c.width,c.height),D=d.data;
    const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),rim=hx(ro.rim[lv-1]),gl=hx(ro.glow);
    for(let i=0;i<D.length;i+=4){if(!D[i+3])continue;const r=D[i],g=D[i+1],b=D[i+2];let c2=null;
      if(r===0&&g===255&&b===255)c2=rim;else if(r===255&&g===0&&b===255)c2=gl;else if(r===255&&g===255&&b===0)c2=lv>=3?gl:null;else if(r===0&&g===255&&b===0)c2=lv>=5?gl:null;
      if(c2){D[i]=c2[0];D[i+1]=c2[1];D[i+2]=c2[2]}else D[i+3]=0}   // never a raw key colour
    x.putImageData(d,0,0);HMASK[key]=c;cb(c)};im.src=url}
function homeGlow(on){const h=$('#home');if(!h)return;h.classList.toggle('glow',!!on);if(!on)return;const px=document.querySelector('#cr .px-echo'),pal=(px&&px.dataset.pal)||PIXEL.variant(S.g.seed,SPR(),S.g.pal).pal,lv=glowNow();
  h.querySelectorAll('canvas.hgl').forEach(cv=>homeMask(cv.dataset.m,pal,lv,m=>{cv.width=m.width;cv.height=m.height;cv.getContext('2d').drawImage(m,0,0)}))}
// nap end beat: walk/fly to the mouth/sill, sink in behind the front layer, then tail on the lip + Zzz + glow (reduced motion: already inside)
// Cloverkin / Tidelings: the hay nest and the kelp bed are open beds, so the sleeper stays visible, curled up asleep (closed eyes) between the bed's back and its front lip
const OPEN_BED={haynest:1,kelpbed:1,gemnest:1};   // Wave 6C: the Glimmerlings crystal-moss nest is an open bed too
// an awake Echo never stands or curls up ON its open bed: a wander to the bed spot stops just beside it (left, facing it) to sniff it; a nap still goes into it
function lvSpot(wp){const p=scWp(wp);if(!p||!OPEN_BED[homeKind()]||wp!==FAMD().profile.bed||S.napUntil>now())return p;return [Math.max(LV_EDGE,HOMEPOS().x-26),p[1]]}
function hayNestNap(){const h=$('#home'),cr=$('#cr');if(!h||!cr||S.napUntil<=now())return;LIVE.st='present';
  h.classList.add('nestled');cr.style.visibility='';cr.style.marginBottom='';cr.classList.add('asleep');
  const px=cr.querySelector('.px-echo');if(px&&window.PIXEL){PIXEL.sleep(px,true);
    if(px._sleep){px._sleep.doze=null;const b=String(px._base||px.style.backgroundImage),u=b.replace(/_f(\d+)(?:_(?:light|walk|sleep))?(\.png)/,'_f$1_sleep$2');if(u!==b)px.style.backgroundImage=u}}   // curled closed-eye sleep sheet at once (no drowsy open-eye doze frame; walk(null) on arrival restores the awake base)
  clearInterval(LIVE.zT);const P=HOMEPOS(),m=(HOMES_J&&HOMES_J[homeKind()]&&HOMES_J[homeKind()].mouth)||[36,17];
  const z=()=>{if(!$('#home.nestled'))return clearInterval(LIVE.zT);lvFx('px/living/z.png',P.x+m[0],P.y-SC_OY+m[1]-12,lowFx()?'':'rise',1500)};z();LIVE.zT=setInterval(z,1600)}
function homeIn(instant){if(OPEN_BED[homeKind()]&&$('#home')&&$('#cr')&&S.napUntil>now())return hayNestNap();const h=$('#home'),cr=$('#cr');if(!h||!cr||S.napUntil<=now())return lvDo(GROUND()?'curl_nap':'nap',0);LIVE.st='present';
  const sc=FAMD().scene,J=HOMES_J,an=J&&J[homeKind()],P=HOMEPOS();h.classList.add('in');
  const done=()=>{cr.style.visibility='hidden';const t=h.querySelector('.htail'),v=PIXEL.variant(S.g.seed,SPR(),S.g.pal,S.g.fluff),lk=PIXEL.lookOf(SPR(),S.g,v.pal);
    if(h4Nap(h,t,an,v,lk)){}   // H4: basket sleeper / den tail-peek strips (fallback: the old tail below)
    else if(sc.tail){const baseTail=`px/home/tail_${SPR()}${lk?'_'+lk:''}_${v.pal}.png`,fluffTail=`px/home/tail_${SPR()}${lk?'_'+lk:''}_${v.pal}_f${v.fluff}.png`;t.dataset.fluff=v.fluff;t.style.backgroundImage=`url(${fluffTail})`;const tim=new Image();tim.onerror=()=>{if(t.style&&t.style.backgroundImage.includes('_f'+v.fluff))t.style.backgroundImage=`url(${baseTail})`};tim.src=fluffTail;if(an){t.style.left=(an.lip[0]-15)+'px';t.style.top=(an.lip[1]-13)+'px'}t.classList.add('on')}else t.classList.remove('on');/* Wingsongs: no tail out of the hollow */homeGlow(true);
    clearInterval(LIVE.zT);const m=an?an.mouth:[14,26];const z=()=>{if(!$('#home.in'))return clearInterval(LIVE.zT);lvFx('px/living/z.png',P.x+m[0],P.y-SC_OY+m[1]-12,lowFx()?'':'rise',1500)};z();LIVE.zT=setInterval(z,1600)};
  if(instant||lowFx())return done();let k=0;const [n,dy]=sc.napSink,t=setInterval(()=>{k++;cr.style.marginBottom=(-dy*k)+'px';if(k>=n){clearInterval(t);done()}},83)}
// H4: house-cat basket sleeper between basket_room back/front (anchor: home + (4,-17), Echo hidden); wild-cat den tail-peek strip at
// den + (-1,+23) above den_front. Each falls back to the old path if its PNG is missing.
// Pixal follow-up 2: a bell-vine tap while the Echo naps in the den twitches only the tail-peek (Cole's _twitch frame when it lands; CSS 1px nudge until then)
function denTwitch(){const t=document.querySelector('#home .htail.denpeek.on');if(!t||lowFx())return false;t.classList.remove('twitch');void t.offsetWidth;t.classList.add('twitch');clearTimeout(t._tw);t._tw=setTimeout(()=>t.classList.remove('twitch'),260);return true}
try{document.addEventListener('denpeek_twitch',denTwitch)}catch(e){}
function h4Nap(h,t,an,v,lk){const k=homeKind();if(k!=='basket_room'&&k!=='den'&&k!=='den_wild')return false;
  if(k==='basket_room'){const z=h.querySelector('.hsleep');if(!z)return false;const u=`px/home/sleeper_twitchel_cat_${v.pal}.png`;z.style.backgroundImage=`url(${u})`;z.classList.add('on');
    const im=new Image();im.onerror=()=>{z.classList.remove('on');const cr=$('#cr');if(cr)cr.style.visibility=''};im.src=u;t.classList.remove('on');return true}
  const u=`px/home/denpeek_twitchel_${lk||curLook()}_${v.pal}.png`;t.className='htail denpeek on';t.style.left='-1px';t.style.top='23px';t.style.backgroundImage=`url(${u})`;
  const im=new Image();im.onerror=()=>{t.className='htail';t.style.backgroundImage=''};im.src=u;return true}
let HOMES_J=null;fetch('px/home/homes.json').then(r=>r.json()).then(j=>HOMES_J=j).catch(()=>{});
function homeTap(){const h=$('#home');if(!h||!h.classList.contains('in'))return false;asleep();if(lowFx())return true;const cr=$('#cr'),px=cr&&cr.querySelector('.px-echo');
  h.classList.add('peek');if(cr){cr.style.visibility='';if(px)PIXEL.sleep(px,true)}setTimeout(()=>{h.classList.remove('peek');if(cr&&$('#home.in'))cr.style.visibility='hidden'},1500);return true}
// Den Dig (Howlings) / Nest Weave (Wingsongs): line-clear falling blocks, happy end when the den / nest is full (den_dig.md)
function linesGame(){
  const f=digState(),PZ=(f.games||0)<((window.Difficulty&&Difficulty.WARMUP.dig)||2)?{level:digLevel()}:v2Params('dig',S.digLevel||S.fortLevel,()=>digLevel()),level=PZ.level,t0=now(),best0=bestGet('dig',level),firstEver=!(f.games||0)&&!best0;let ended=false;
  const fox=GROUND(),MODE=GG().builderMode,quiet=S.talents.includes('Silent Flight'),low=lowFx(),UI=GTU().LINES_UI||{bg:{},clearMs:250,bannerMs:1600,bigBannerMs:2000,bgBandEvery:2};
  const g=LinesEngine.create({level,L:PZ.L,seed:(S.g.seed||1)*31+(f.games||0)*7,mode:MODE,disguise:S.talents.includes('Master of Disguise')});if(window.MusicFX)MusicFX.digStart();
  const W=g.w*16,H=g.h*16;
  const DW=Object.assign(fox?{board:'Den',meter:'deeper',big:'Big dig!',done:'dug',memory:'We dug the den {n} rows deep'}:{board:'Nest',meter:'woven',big:'Big weave!',done:'woven',memory:'We wove the nest {n} rows'},GG().digWords||{});
  gameShell(GG().titles.dig);const gs=$('#gs');gs.classList.add('fortgame','diggame');
  fillSceneBg($('#gs'));
  gs.insertAdjacentHTML('beforeend',`<canvas id="fb" class="fb" width="${W}" height="${H}" style="width:${W}px;height:${H}px" aria-label="${DW.board} board"></canvas>
    <div class="fbside"><div class="fbnext"><span>next</span><canvas id="fbn" width="32" height="32"></canvas></div>
      <div class="dgstat"><span>score</span><b id="dgs">0</b><span>level</span><b id="dgl">1</b><span>rows</span><b id="dgr">0</b></div>
      <div class="dgmeter" id="dgm" aria-label="${DW.meter}"></div><div class="dgcap">${DW.meter}</div></div>
    <div class="fbecho creature" id="cr">${svg(S.kind,S.g,'happy')}</div>
    <div class="fbpad"><button class="btn" id="kL" aria-label="Left">◀</button><button class="btn" id="kR" aria-label="Right">▶</button><button class="btn" id="kA" aria-label="Turn"><b>A</b>turn</button><button class="btn" id="kB" aria-label="Drop"><b>B</b>drop</button></div>`);
  const cv=$('#fb'),cx=cv.getContext('2d'),nx=$('#fbn').getContext('2d');
  const IM={};new Set(Object.values(LinesEngine.MAT[MODE]).concat(['echo','ghost','glow0','glow1','glow2'])).forEach(k=>{IM[k]=new Image();IM[k].src=`px/${GG().builderArt||MODE}/${/^(ghost|glow)/.test(k)?k:'b_'+k}.png`});
  let alive=true,clears=0,glow=null,wrapT=0,tLast=now();
  function draw(){if(!alive)return;const band=Math.min(2,Math.floor((g.lv-1)/(UI.bgBandEvery||2))),bg=(GG().builderBg||UI.bg[MODE]||[])[band]||['#2E2452','#3B2A5C'];cx.fillStyle=bg[0];cx.fillRect(0,0,W,H);cx.fillStyle=bg[1];
    for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++)if((x+y)%2)cx.fillRect(x*16,y*16,16,16);
    for(let y=0;y<g.h;y++)for(let x=0;x<g.w;x++){const c=g.grid[y][x];if(c&&IM[c])cx.drawImage(IM[c],x*16,y*16)}
    if(glow){const k=low?1:Math.min(2,Math.floor((now()-glow.t)/(UI.clearMs/3)));glow.rows.forEach((y,i)=>{glow.cells[i].forEach((c,x)=>{if(IM[c])cx.drawImage(IM[c],x*16,y*16)});for(let x=0;x<g.w;x++)cx.drawImage(IM['glow'+k],x*16,y*16)});if(now()-glow.t>(low?83:UI.clearMs))glow=null}
    const p=g.piece;if(p){const gy=LinesEngine.ghostY(g);if(gy!==p.y&&LinesEngine.ghostOn(g))p.cells.forEach(([a,b])=>cx.drawImage(IM.ghost,(p.x+a)*16,(gy+b)*16));
      p.cells.forEach(([a,b],i)=>{if(p.y+b>=0&&IM[p.mats[i]])cx.drawImage(IM[p.mats[i]],(p.x+a)*16,(p.y+b)*16)})}
    nx.clearRect(0,0,32,32);const q=g.next;if(q){const s=q.cells.length>3||Math.max(...q.cells.map(c=>c[0]))>1?8:16;q.cells.forEach(([a,b],i)=>IM[q.mats[i]]&&nx.drawImage(IM[q.mats[i]],a*s,b*s,s,s))}
    const sc=$('#dgs');if(!sc)return;sc.textContent=g.score;sc.className=best0&&g.score>best0?'gold':'';$('#dgl').textContent=g.lv;$('#dgr').textContent=g.lines;
    const pip=g.lines%12,wr=g.lines&&pip===0&&now()-wrapT<600;$('#dgm').innerHTML=Array.from({length:12},(_,i)=>`<i class="${i<pip||wr?'on':''}"></i>`).join('');}
  const loop=setInterval(draw,83);   // 12 fps
  let fall=0;const sched=()=>{clearTimeout(fall);if(!alive||g.done)return;const t=now(),dt=document.hidden?0:(t-tLast)/1000;tLast=t;fall=setTimeout(()=>{if(!explainPause){LinesEngine.tick(g);after()}sched()},LinesEngine.clock(g,dt))};sched();   // time creep counts only while on screen
  function stop(){alive=false;clearInterval(loop);clearTimeout(fall);document.removeEventListener('keydown',key)}
  function after(){for(const e of LinesEngine.take(g)){
      if(e.type==='settle'){if(!quiet)SFX('blocks_land',{vol:.6});react('happy')}
      if(e.type==='clear'){const dc=window.MusicFX&&MusicFX.digClear(FID(),e.n);if(!dc)SFX('blocks_row_glow');else if(dc.top)setTimeout(()=>talk(B('dig_climb'),1800),700);glow={rows:e.rows,cells:e.cells,t:now()};clears++;react('happy');if(!low)hop();if(g.lines%12===0||Math.floor(g.lines/12)>Math.floor((g.lines-e.n)/12))wrapT=now();
        if(e.big){g2Banner(gs,DW.big);talk(B('dig_big'),UI.bigBannerMs);SFX('blocks_floor_done')}else if(clears%2===0)talk(B('dig_row'),1800);chirp()}
      if(e.type==='floor'&&window.MusicFX&&MusicFX.digFloor)MusicFX.digFloor(FID(),700);   // step 3: a floor (3 rows) plays the opening of a family tune
      if(e.type==='level'){g2Banner(gs,'Level '+e.level);talk(B('dig_level'),UI.bannerMs)}
      if(e.type==='disguise'){react('excited');talk(B('dig_disguise'),2000)}}
    if(g.done&&alive)finish();draw()}
  function chirp(){try{window.Chirp&&Chirp.play('*',S.kind)}catch(e){}}
  function finish(){if(ended)return;ended=true;g.done=true;draw();stop();const R=LinesEngine.result(g),lines=R.lines;f.games=(f.games||0)+1;f.rows=(f.rows||0)+lines;f.best=Math.max(f.best||0,lines);v2Count('dig',lines,LinesEngine.success(g));
    const r=bestPut('dig',level,R.score);if(S.talents.includes('Super Jumper'))react('happy');
    gs.classList.add('dgend');gs.insertAdjacentHTML('beforeend',`${Array.from({length:8},(_,i)=>`<i class="dgspark${low?'':' tw'}" style="left:${10+i*15}px;top:${60+(i%3)*14}px"></i>`).join('')}`);if(!low)hop();
    SFX('blocks_floor_done');setTimeout(()=>SFX('blocks_row_glow'),400);
    remember(DW.memory.replace('{n}',lines),'dig_rows_'+lines);
    setExpr('happy');react('happy');talk(B(r.isBest&&!firstEver?'dig_end_best':'dig_end',{rows:lines}),2200);save();lullaby();
    const jarPh=lines>=2?jarFind('dig'):null;   // Cohesion P2: found tunes in all 5 games
    const jamRes=window.SongJar&&SongJar.recordGameStats?SongJar.recordGameStats({linesRows:lines}):{newlyUnlocked:[]};setTimeout(()=>endCard({game:'dig',jarPhrase:jarPh,unit:'points',score:R.score,was:r.was,best:Math.max(R.score,r.was),isBest:r.isBest&&!firstEver,firstEver,t0,extra:[`${lines} rows ${DW.done}`,`level ${R.level}`],jamUnlock:jamRes.next||null,tune:window.MusicFX&&MusicFX.ladderSteps?{label:'Hear your rows',title:'My Dig Tune',steps:MusicFX.ladderSteps(FID(),Math.min(lines,8)),bpm:112,band:true,min:3}:null,onAgain:()=>linesGame()}),900)}
  // touch: drag the piece sideways, tap it to turn, swipe down to drop
  let pd=null;cv.addEventListener('pointerdown',e=>{const r=cv.getBoundingClientRect(),k=r.width/W;pd={x:e.clientX,y:e.clientY,t:Date.now(),k,r,moved:false,off:g.piece?Math.floor((e.clientX-r.left)/k/16)-g.piece.x:0};cv.setPointerCapture&&cv.setPointerCapture(e.pointerId)});
  cv.addEventListener('pointermove',e=>{if(!pd||!g.piece)return;const col=Math.floor((e.clientX-pd.r.left)/pd.k/16)-pd.off;if(Math.abs(e.clientX-pd.x)>pd.k*6)pd.moved=true;if(col!==g.piece.x){LinesEngine.moveTo(g,col);draw()}});
  cv.addEventListener('pointerup',e=>{if(!pd)return;const dy=(e.clientY-pd.y)/pd.k,dt=Date.now()-pd.t;if(dy>36&&dt<600){LinesEngine.drop(g);after()}else if(!pd.moved&&Math.abs(dy)<8){LinesEngine.rotate(g);draw()}pd=null});
  $('#kL').onclick=()=>{if(LinesEngine.move(g,-1)&&!quiet)SFX('blocks_move',{vol:.5});draw()};$('#kR').onclick=()=>{if(LinesEngine.move(g,1)&&!quiet)SFX('blocks_move',{vol:.5});draw()};$('#kA').onclick=()=>{if(LinesEngine.rotate(g)&&!quiet)SFX('blocks_rotate',{vol:.6});draw()};$('#kB').onclick=()=>{LinesEngine.drop(g);after()};
  // handheld scheme: ◀ ▶ move, A turn, B drop (hold = faster fall)
  function key(e){const k=e.key.toLowerCase();if(!document.getElementById('fb')){stop();return}
    if(k==='arrowleft'){LinesEngine.move(g,-1)}else if(k==='arrowright'){LinesEngine.move(g,1)}
    else if(k==='a'||k==='z'||k==='arrowup'||k===' '){LinesEngine.rotate(g)}
    else if(k==='b'||k==='x'||k==='enter'){if(e.repeat){LinesEngine.soft(g)}else LinesEngine.drop(g)}
    else if(k==='arrowdown'){LinesEngine.soft(g)}else return;e.preventDefault();after()}
  document.addEventListener('keydown',key);
  $('#quit').onclick=()=>{if(ended)return endGame(true);finish()};
  window.__dig=g;window.__digAfter=after;
  talk(B('dig_start'),2400);draw();
  gameExplainer('dig');
}
// head-touch v1: top opaque row of a sprite frame near its anchor x (±4 px), cached per image+rect
function g2Top(im,sx,sy,sw,sh){const k=sx+','+sy;im._top=im._top||{};if(k in im._top)return im._top[k];const c=document.createElement('canvas');c.width=sw;c.height=sh;const x=c.getContext('2d');x.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);let d;try{d=x.getImageData(0,0,sw,sh).data}catch(e){return null}let top=null,lo=sw,hi=-1;for(let y=0;y<sh;y++){for(let xx=0;xx<sw;xx++)if(d[(y*sw+xx)*4+3]>40){if(top==null)top=y;if(y<top+12){lo=Math.min(lo,xx);hi=Math.max(hi,xx)}}if(top!=null&&y>=top+12)break}return im._top[k]=top==null?null:{top,cx:(lo+hi)/2}}   // head = the frame's top 12 rows (the sit-engine head is the highest part)
// p2 Berry Catch: body catch. Half-width of the sprite's opaque pixels from its anchor x, mirrored (the union of both facings), plus the
// 8 px item half-width, so an item touching the body is caught whichever way the Echo faces. Cached per image+rect.
function bodyR(im,sx,sy,sw,sh,ax){const k='b'+sx+','+sy;im._top=im._top||{};if(k in im._top)return im._top[k];const c=document.createElement('canvas');c.width=sw;c.height=sh;const x=c.getContext('2d');x.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);let d;try{d=x.getImageData(0,0,sw,sh).data}catch(e){return null}let lo=sw,hi=-1;for(let y=0;y<sh;y++)for(let xx=0;xx<sw;xx++)if(d[(y*sw+xx)*4+3]>40){lo=Math.min(lo,xx);hi=Math.max(hi,xx)}return im._top[k]=hi<0?null:Math.max(ax-lo,hi+1-ax)+8}
// ---------- Games v2 §3.3 / §3.4: Berry Catch / Starfall Catch and Pancake Tower / Cloud Steps (happy ends, flat rewards) ----------
function g2Frames(fox){return PIXEL.runFrames(SPR(),S.g)}
function g2Img(IM,k,src){const im=IM[k]=new Image();im.onerror=()=>{const f=src.replace(/run\/[^/]+\/([^/]+\/)/,"run/$1");if(f!==src&&!im.src.endsWith(f))im.src=f};im.src=src;return im}   // catch ears v1: missing look frames fall back to fox
const g2ok=im=>im&&im.complete&&im.naturalWidth;
function g2Loop(step,draw){let acc=0,last=performance.now(),alive=true;function tick(t){if(!alive)return;acc+=Math.min(.1,(t-last)/1000);last=t;while(acc>=1/60&&alive){if(!explainPause)step(1/60);acc-=1/60}if(alive)draw();requestAnimationFrame(tick)}requestAnimationFrame(t=>{last=t;tick(t)});return ()=>{alive=false}}
function g2Banner(gs,t){gs.insertAdjacentHTML('beforeend',`<div class="runbest">${PI('✨')}<span>${t}</span>${PI('✨')}</div>`);setTimeout(()=>{const b=$('.runbest');if(b)b.remove()},2000)}
const BIRD_TOP=172;   // H18: 48 px bird sprite top -> body centre 196 (bob +/-3 -> 193..199), 32+ px above the ground line
// Jan 2: arcade games fill the phone. The game scene starts right under the header (CSS), and the Catch / Stack canvas grows past the 180x300 playfield
// to the left edge, the right edge and the bottom edge of the screen, drawing the same background and canopy there (mirrored outward), so no flat bleed bands or sky gap remain.
// Playfield coordinates are unchanged: drawing is shifted by the left/top margin, and taps map back through it.
function g2Fill(cv,cx,W,H){const F={l:0,t:0,r:0,b:0};
  const fit=()=>{if(!cv.isConnected)return;const rc=cv.getBoundingClientRect(),gs=cv.parentElement,sr=gs?gs.getBoundingClientRect():rc,k=(sr.width/((gs&&gs.offsetWidth)||W))||1;
    const left=rc.left+F.l*k,top=rc.top+F.t*k,right=left+W*k,bot=top+H*k,hd=document.querySelector('#app>.top'),hb=hd?hd.getBoundingClientRect().bottom:0;
    let l=Math.max(0,Math.ceil(left/k)),r=Math.max(0,Math.ceil((innerWidth-right)/k)),t=Math.max(0,Math.ceil((top-hb)/k)),b=Math.max(0,Math.ceil((innerHeight-bot)/k));
    if(l)l+=1;if(r)r+=1;if(t)t+=1;if(b)b+=1;
    if(l===F.l&&r===F.r&&t===F.t&&b===F.b)return;Object.assign(F,{l,t,r,b});cv.width=W+l+r;cv.height=H+t+b;cx.imageSmoothingEnabled=false;
    cv.style.left=-l+'px';cv.style.top=-t+'px';cv.style.width=(W+l+r)+'px';cv.style.height=(H+t+b)+'px';cv._fill=F};
  F.fit=fit;F.W=W;F.H=H;cv._fill=F;fit();addEventListener('resize',fit);return F}
// background image (drawn at logical y=by) across the whole grown canvas: mirrored sideways past the playfield, mirrored downward below it, top row upward above it
function g2FillBg(cx,F,im,by){const L=F.l,T=F.t,W=F.W,H=F.H,cw=(cx.canvas&&cx.canvas.width)||(W+L+F.r),ch=(cx.canvas&&cx.canvas.height)||(H+T+F.b);
  if(cx.setTransform)cx.setTransform(1,0,0,1,0,0);cx.clearRect(0,0,cw,ch);if(!g2ok(im))return;
  const iw=im.width,ih=im.height,y0=T+by;
  cx.drawImage(im,L,y0);
  const mir=(dx)=>{cx.save();cx.translate(dx,0);cx.scale(-1,1);cx.drawImage(im,0,0,iw,ih,L-iw,y0,iw,ih);cx.restore()};
  for(let x=L-iw;x+iw>0;x-=iw)mir(2*x+iw);            // copies to the left, each mirrored against its neighbour
  for(let x=L+iw;x<cw;x+=iw){cx.save();cx.translate(2*x+iw,0);cx.scale(-1,1);cx.drawImage(im,x,y0);cx.restore()}
  const bot=y0+ih;
  if(bot<ch&&cx.canvas){cx.save();cx.translate(0,2*bot);cx.scale(1,-1);cx.drawImage(cx.canvas,0,Math.max(0,2*bot-ch),cw,Math.min(ch,bot)-Math.max(0,2*bot-ch),0,Math.max(0,2*bot-ch),cw,Math.min(ch,bot)-Math.max(0,2*bot-ch));cx.restore()}
  if(y0>0&&cx.canvas)cx.drawImage(cx.canvas,0,y0,cw,1,0,0,cw,y0)}
function g2FillCanopy(cx,F,im,cy){if(!g2ok(im))return;const L=F.l,T=F.t,cw=(cx.canvas&&cx.canvas.width)||(F.W+F.l+F.r),iw=im.width,x0=L-8;
  // the canopy top sits flush under the header: shift it up over the sky rows above it (and any rows above the playfield)
  const top=0,shift=T+cy-top;
  cx.drawImage(im,x0,cy+T-shift);
  for(let x=x0-iw;x+iw>0;x-=iw){cx.save();cx.translate(2*x+iw,0);cx.scale(-1,1);cx.drawImage(im,x,cy+T-shift);cx.restore()}
  for(let x=x0+iw;x<cw;x+=iw){cx.save();cx.translate(2*x+iw,0);cx.scale(-1,1);cx.drawImage(im,x,cy+T-shift);cx.restore()}}
function fillSceneBg(gs){const bg=gs&&gs.querySelector(':scope>.bg');if(!bg)return;   // Jan 2: Dig's backdrop reaches the screen edges and the bottom edge
  const fit=()=>{if(!gs.isConnected)return;const r=gs.getBoundingClientRect(),k=r.width/(gs.offsetWidth||180)||1;
    const l=Math.max(0,Math.ceil(r.left/k)+1),rr=Math.max(0,Math.ceil((innerWidth-r.right)/k)+1),b=Math.max(0,Math.ceil((innerHeight-r.bottom)/k)+1),hd=document.querySelector('#app>.top'),t=hd?Math.max(0,Math.ceil((r.top-hd.getBoundingClientRect().bottom)/k)+1):0;
    bg.style.left=-l+'px';bg.style.right=-rr+'px';bg.style.bottom=-b+'px';bg.style.top=-t+'px';bg.style.width='auto';bg.style.height='auto'};
  fit();addEventListener('resize',fit)}
function catchGame(){
  const fox=GROUND(),G=GG(),PZ=v2Params('catch',S.catchLevel,()=>v2Level('catch','catchLevel')),level=PZ.level,st=v2State('catch'),t0=now(),best0=bestGet('catch',level),firstEver=!st.games&&!best0,TITLE=G.titles.catch;
  const g=CatchEngine.create({level,L:PZ.L,seed:(S.g.seed||1)*37+st.games*11+1,fam:FID(),lowfx:lowFx()}),A=CatchEngine.F,FR=g2Frames(fox);
  gameShell(TITLE);const gs=$('#gs');gs.classList.add('rungame','g2game','catchgame');if(window.MusicFX)MusicFX.catchStart(FID());
  gs.insertAdjacentHTML('beforeend',`<canvas id="cc" width="180" height="300" aria-label="${TITLE}"></canvas>`);
  const ITEMS=fox?['berry','strawberry','apple','raspberry']:['star','water','moon','glowleaf'];
  $('.top b').innerHTML=`<i class="pxi" style="background-image:url(px/i_${ITEMS[0]}.png)"></i><span id="cn">0</span> <span id="cs"></span> ${hudBest('catch',level)} <span id="cg"></span>`;
  const IM={};const CA=GG().catchArt||{};g2Img(IM,'bg',CA.bg||`px/scenes/${fox?'meadow_day':'hilltop_twi'}.png`);if(CA.canopy||fox)g2Img(IM,'canopy',CA.canopy||'px/catch/canopy.png');if(fox)g2Img(IM,'car','px/catch/basket.png');   // H18: birds carry no nest / ground chunk
  g2Img(IM,'gold',`px/catch/${fox?'apple_gold':'feather_gold_inked'}.png`);ITEMS.forEach(k=>g2Img(IM,k,`px/i_${k}.png`));
  if(fox)['run0','run1','run2','run3','run4','run5','run_happy'].forEach(k=>g2Img(IM,k,`px/${FR.pd}${SPR()}_${k}.png`));else{g2Img(IM,'fly',FR.fly);g2Img(IM,'fly_happy',`px/${FR.pd}${SPR()}_glide_happy.png`)}
  let ended=false,cheered=false,lastLine=-9,happy=0,face=1,F=0,pops=[],rings=[],fx=null,pid=null,ext=0,hold=false,runNotes=[],bestNotes=[];g.bodyR=Math.max(16,CatchEngine.headR(g));const AN=fetch('px/catch/anchors.json').then(r=>r.json()).then(j=>IM.anch=j).catch(()=>{});
  const cv=$('#cc'),cx=cv.getContext('2d');cx.imageSmoothingEnabled=false;const FL=g2Fill(cv,cx,180,300);
  const line=(k,ex)=>{if(g.t-lastLine<6)return false;lastLine=g.t;talk(B(k,ex),1800);return true};
  function step(dt){if(ended)return;aim();CatchEngine.step(g,dt);F++;if(happy>0)happy-=dt;pops.forEach(p=>p.t-=dt);pops=pops.filter(p=>p.t>0);rings.forEach(r=>r.t-=dt);rings=rings.filter(r=>r.t>0);
    for(const e of CatchEngine.take(g)){
      if(e.type==='catch'){happy=.28;const noteStep=(Math.max(0,(e.streak||g.streak)-1))%6;
        pops.push({s:e.gold?'✨♪+5':(g.streak>=5?'♪+1':'+1'),x:g.x,t:1,gold:!!e.gold});
        rings.push({x:g.x,y:g.headY==null?A.LINE:g.headY,t:.38,gold:!!e.gold});
        const ct=window.MusicFX&&MusicFX.catchHit(FID());
        {if((e.streak||g.streak)<=1)runNotes=[];runNotes.push(ct&&ct.step!=null?ct.step:noteStep);if(runNotes.length>bestNotes.length)bestNotes=runNotes.slice()}   // Phase 2: the longest streak's notes, for the end card
        if(ct&&ct.done&&window.DialogueEngine)DialogueEngine.noteEvent(S,'catch_hook',now());
        if(e.gold){SFX('run_gold',{vol:ct?.45:.75});if(window.EchoBack){EchoBack.playNote(FID(),Math.min(6,noteStep+2),{vol:.65});setTimeout(()=>EchoBack.playNote(FID(),Math.min(6,noteStep+4),{vol:.55}),90)}line('catch_gold')}
        else{if(!ct&&window.EchoBack)EchoBack.playNote(FID(),noteStep,{vol:.62});else if(!ct)SFX(g.n%5===0?'run_treasure_5':'run_treasure_1',{vol:.6});if(g.streak>0&&g.streak%5===0&&window.EchoBack)setTimeout(()=>EchoBack.playNote(FID(),Math.min(6,noteStep+2),{vol:.48}),70);if(!(ct&&ct.done&&ct.songs%2===1&&line('catch_song')))say('*')}}
      if(e.type==='streak'){SFXm('run_treasure_5',{vol:.7});if(window.EchoBack){[0,2,4,6].forEach((st,k)=>setTimeout(()=>EchoBack.playNote(FID(),st,{vol:.55}),k*70))}line('catch_streak')}
      if(e.type==='land')SFX('run_tumble_boop',{vol:.5,gap:200});
      if(e.type==='end')finish()}
    if(!cheered&&!firstEver&&best0>0&&g.n>best0){cheered=true;const hb=$('#g2best');if(hb)hb.classList.add('gold');g2Banner(gs,'New best!');SFXm('run_finale',{vol:.6})}}
  function draw(){if(!document.getElementById('cc'))return;FL.fit();g2FillBg(cx,FL,IM.bg,-20);g2FillCanopy(cx,FL,IM.canopy,6);if(cx.setTransform)cx.setTransform(1,0,0,1,FL.l,FL.t);const low=lowFx();
    for(const it of g.items){const im=it.gold?IM.gold:IM[ITEMS[it.id%4]],x=Math.round(it.x-8),y=Math.round(it.y-8);if(it.gold)drawGlow(cx,x+8,y+8,performance.now());if(g2ok(im))cx.drawImage(im,x,y,16,16)}
    g.lands.forEach((x,i)=>{const im=IM[ITEMS[i%4]];if(g2ok(im))cx.drawImage(im,Math.round(x-6),A.LINE+34,12,12)});
    const dx=g.tx-g.x;if(Math.abs(dx)>3)face=dx>0?1:-1;   // p2: face the way the body moves (never a stale facing while it slides; under 3 px it keeps its facing, so a finger wobble at rest does not flip it)
    const moving=Math.abs(dx)>1,an=IM.anch;
    const stg=glowNow(),pal=(S.g&&S.g.pal)||FR.pal;
    if(fox){const k=happy>0?'run_happy':moving?'run'+((F/5|0)%6):'run0',im=IM[k],a=(an&&(an[SPR()+'_basket']||an.slyte_basket)[FR.sk]&&(an[SPR()+'_basket']||an.slyte_basket)[FR.sk][k])||[22,22],top=A.LINE+4-a[1];
      if(g2ok(IM.run0)&&an){const h=g2Top(IM.run0,0,0,IM.run0.width,IM.run0.height);if(h){g.headY=A.LINE+4-a[1]+h.top;g.headDX=0;const br=bodyR(IM.run0,0,0,IM.run0.width,IM.run0.height,a[0]);g.bodyR=Math.max(16,br||0,CatchEngine.headR(g))}}
      if(g2ok(im)){cx.save();if(face<0){cx.translate(Math.round(g.x)*2,0);cx.scale(-1,1)}const au=PIXEL.aura(im,0,0,pal,stg,(F/15)|0,low);if(au)cx.drawImage(au,Math.round(g.x-a[0])-13,top-13);cx.drawImage(im,Math.round(g.x-a[0]),top);if(g2ok(IM.car))cx.drawImage(IM.car,Math.round(g.x-a[0])+a[0]-11,top+a[1]+2-10);cx.restore()}}
    else{   // H18: the bird flies: airborne (body centre y ~188..204, well above the y=236 ground line), 4-frame wingbeat + whole-pixel hover bob,
            // left/right facing, glide_happy on a catch, a faint starry wing trail; no nest, nothing slides on the turf. Missed items still fall to A.LINE.
      const fi=(F/6|0)%4,a=(an&&(an[SPR()+'_nest']||an.whimber_nest)[FR.sk]&&(an[SPR()+'_nest']||an.whimber_nest)[FR.sk]['fly'+fi])||[24,44];
      const bob=low?0:Math.round(Math.sin(F/9)*3),top=BIRD_TOP+bob,bx=Math.round(g.x-24);
      if(g2ok(IM.fly)){const h=g2Top(IM.fly,0,FR.row*48,48,48);if(h){g.headY=top+h.top;g.headDX=0;const br=bodyR(IM.fly,0,FR.row*48,48,48,24);g.bodyR=Math.max(16,br||0,CatchEngine.headR(g))}else g.headY=top+12}else g.headY=top+12;
      if(moving&&!low){cx.save();for(let k=1;k<=3;k++){cx.globalAlpha=.32-k*.09;cx.fillStyle=k%2?'#FFF4C8':'#FFD27A';cx.fillRect(bx+24-face*(10+k*5),top+26+((F+k)%3),k===1?2:1,k===1?2:1)}cx.restore()}
      cx.save();if(PIXEL.flipFor(curLook(),face)){cx.translate(bx*2+48,0);cx.scale(-1,1)}   // face the way it flies (chicken/dove/pigeon/duck face left natively)
      if(happy>0&&g2ok(IM.fly_happy)){const au=PIXEL.aura(IM.fly_happy,0,0,pal,stg,(F/15)|0,low);if(au)cx.drawImage(au,bx-13,top-13);cx.drawImage(IM.fly_happy,bx,top)}
      else if(g2ok(IM.fly)){const au=PIXEL.aura(IM.fly,fi*48,FR.row*48,pal,stg,(F/15)|0,low);if(au)cx.drawImage(au,bx-13,top-13);cx.drawImage(IM.fly,fi*48,FR.row*48,48,48,bx,top,48,48)}
      cx.restore();window.__catchBird={top,cy:top+24,face,nest:false}}
    {const hr=CatchEngine.headR(g);cx.save();cx.globalAlpha=low?.18:.14+.06*Math.sin(performance.now()/300);cx.fillStyle='#FFF4C8';cx.beginPath();cx.ellipse(Math.round(g.x+(g.headDX||0)),g.headY==null?A.LINE:g.headY,hr,3,0,0,6.283);cx.fill();cx.restore()}   // playtest: subtle head target
    if(!low){for(const r of rings){const u=1-r.t/.38;cx.save();cx.globalAlpha=(1-u)*.65;cx.strokeStyle=r.gold?'#FFD27A':'#FFF4C8';cx.lineWidth=1.5;cx.beginPath();cx.arc(Math.round(r.x),Math.round(r.y),6+u*16,0,6.283);cx.stroke();cx.restore()}}
    cx.font='8px PS2P';for(const p of pops){cx.fillStyle=p.gold?'#FFF4C8':'#FFD27A';cx.fillText(p.s,Math.round(p.x-8),Math.round(A.LINE-20-(low?0:(1-p.t)*14)))}
    $('#cn').textContent=g.n;$('#cs').textContent=g.streak>=5?'×'+g.streak:'';$('#cs').className=g.streak>=10?'gold':'';
    $('#cg').innerHTML=Array.from({length:g.L.grass},(_,i)=>`<i class="pxi" style="background-image:url(px/catch/grass_spot${i<g.landed?1:0}.png);width:9px;height:4px"></i>`).join('')}
  const stopLoop=g2Loop(step,draw);
  function stop(){stopLoop();document.removeEventListener('keydown',key)}
  function finish(){if(ended)return;ended=true;const n=g.n;v2Count('catch',n,CatchEngine.success(g));const r=bestPut('catch',level,n);
    if(n>=5)remember(`We caught ${n} ${G.units.catch}`,'catch_'+n);react('happy');setExpr('happy');
    g2Banner(gs,G.catchBanner);talk(B(r.isBest&&!firstEver?'catch_best':'catch_end',{n}),2400);
    const jarAdd=window.SongJar?SongJar.addNotes(Math.max(1,Math.floor(n/3)+g.golds),(GG().titles||{}).catch||'Catch'):{added:0,unlockedVoices:[]};
    let jarPh=null;if(window.SongJar&&(g.longest>=10||g.golds>=1)){const d=SongJar.discoverPhrase({fam:FID(),source:GG().titles.catch});if(d.isNew)jarPh=d.phrase}
    const jamRes=window.SongJar&&SongJar.recordGameStats?SongJar.recordGameStats({catchTotal:n,catchGolden:g.golds||0,catchBestStreak:g.longest||0}):{newlyUnlocked:[]};setTimeout(()=>{draw();stop();endCard({game:'catch',unit:G.units.catch,score:n,was:r.was,best:Math.max(n,r.was),isBest:r.isBest&&!firstEver,firstEver,t0,extra:[`longest streak ${g.longest}`,`goldens ${g.golds}`],jarNotes:jarAdd.added,jarPhrase:jarPh,jarVoices:jarAdd.unlockedVoices,jamUnlock:jamRes.next||null,tune:{label:'Hear your streak',title:'My Catch Tune',steps:bestNotes.slice(0,8),bpm:112,band:true,min:4},onAgain:catchGame})},900)}
  const xOf=e=>{const r=cv.getBoundingClientRect(),k=r.width/(180+FL.l+FL.r)||1;return Math.max(0,Math.min(180,(e.clientX-r.left)/k-FL.l))};   // LIST2 #4: edge to edge (FL: the canvas may reach past the playfield)   // LIST2 #4: edge to edge
  // C4 touch: the body follows ONE finger (the newest; other/stale pointer ids are ignored) and the target is re-aimed every frame from it.
  // p2: the body anchor g.x (the mirror axis, and the basket) goes under the finger, so turning never moves the target: no slide back and forth.
  // Facing only mirrors the sprite; draw() faces the way the body moves.
  function aim(){if(fx==null)return;CatchEngine.moveTo(g,fx)}
  const pdn=e=>{if(e.target.closest&&e.target.closest('button,.top,.g2card'))return;e.preventDefault();pid=e.pointerId;fx=xOf(e);try{gs.setPointerCapture(e.pointerId)}catch(_){}aim()};
  const pmv=e=>{if(e.pointerId!==pid)return;fx=xOf(e);aim()};
  const pup=e=>{if(e.pointerId===pid){pid=null;fx=null}};
  // LIST2 #4: the whole game area takes the finger (not just the canvas), so a touch at the very edge of the screen still steers
  gs.addEventListener('pointerdown',pdn);gs.addEventListener('pointermove',pmv);['pointerup','pointercancel','lostpointercapture'].forEach(n=>gs.addEventListener(n,pup));
  function key(e){if(!document.getElementById('cc')){stop();return}const k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')CatchEngine.nudge(g,-1);else if(k==='arrowright'||k==='d')CatchEngine.nudge(g,1);else return;e.preventDefault()}
  document.addEventListener('keydown',key);
  $('#quit').onclick=()=>{if(ended){stop();return endGame(true)}finish()};
  window.__catch=g;window.__catchFace=()=>face;window.__catchFinish=finish;talk(B('catch_start'),2000);gameExplainer('catch');}
function stackGame(){
  const fox=GROUND(),G=GG(),PZ=v2Params('stack',S.stackLevel,()=>v2Level('stack','stackLevel')),level=PZ.level,st=v2State('stack'),t0=now(),best0=bestGet('stack',level),firstEver=!st.games&&!best0,TITLE=G.titles.stack,M=G.stackItem,LH=8,BASE=268;
  const g=StackEngine.create({level,L:PZ.L,seed:(S.g.seed||1)*41+st.games*13+1}),FR=g2Frames(fox);
  gameShell(TITLE);const gs=$('#gs');gs.classList.add('rungame','g2game','stackgame');
  gs.insertAdjacentHTML('beforeend',`<canvas id="stc" width="180" height="300" aria-label="${TITLE}"></canvas>`);
  $('.top b').innerHTML=`<i class="pxi" style="background-image:url(px/stack/${M}_60.png);width:12px;height:8px"></i><span id="sh">0</span> ${hudBest('stack',level)} <span id="sp"></span>`;
  const IM={};g2Img(IM,'bg',fox?SCART('meadow','day'):'px/scenes/hilltop_twi.png');g2Img(IM,'base',GG().stackBase||(fox?'px/stack/plate.png':'px/run/bench.png'));
  ['','_perfect'].forEach(p=>['l','m','r'].forEach(s=>g2Img(IM,p+s,`px/stack/${M}${p}_${s}.png`)));[0,1,2,3].forEach(i=>g2Img(IM,'burst'+i,`px/items/burst${i}.png`));
  if(fox)g2Img(IM,'home',PIXEL.sheet(SPR(),S.g));else g2Img(IM,'fly',FR.fly);
  let ended=false,cheered=false,cam=0,F=0,bits=[],plop=null,perfN=0,spk=[],nsp=[],beatN=0,beatT=0,stReact=0,stReactKind='happy',stCol=0,stDy=0,stAuraDraws=0,stColsSeen=[];const perf=new Set();
  const cv=$('#stc'),cx=cv.getContext('2d');cx.imageSmoothingEnabled=false;const FL=g2Fill(cv,cx,180,300);
  function layer(x,y,w,p){x=Math.round(x);w=Math.max(6,Math.round(w));const P=p?'_perfect':'';if(!g2ok(IM[P+'m']))return;cx.drawImage(IM[P+'l'],x,y);let i=x+3;while(i<x+w-3){const c=Math.min(6,x+w-3-i);cx.drawImage(IM[P+'m'],0,0,c,8,i,y,c,8);i+=c}cx.drawImage(IM[P+'r'],x+w-3,y)}
  const yOf=h=>BASE-LH*(h+1)+cam;
  function step(dt){if(ended)return;StackEngine.step(g,dt);F++;if(stReact>0&&F%5===0)stReact--;const want=Math.max(0,132-(BASE-LH*(g.h+2)));if(cam<want)cam=lowFx()?Math.ceil(want/8)*8:Math.min(want,cam+2);
    const fall=fox&&!lowFx();for(const b of bits){if(fall){b.vy=Math.min(9,b.vy+.35);b.wy+=b.vy;b.a-=.05}else b.t--}bits=bits.filter(b=>fall?b.a>0&&b.wy+cam<330:b.t>0)}   // E8: trimmed bits fall in world space, leave view fast and fade (never ride the camera)
  function press(){if(ended)return;const top=g.layers[g.layers.length-1],w0=g.w,sx=g.sx;const onBeat=window.MusicFX&&MusicFX.onBeatNow();StackEngine.press(g);
    let wasPerf=false;
    for(const e of StackEngine.take(g)){
      if(e.type==='place'&&onBeat){spk.push({x:g.top+g.w/2,h:g.h,t:0});if(++beatN%4===1&&now()-beatT>20000){beatT=now();setTimeout(()=>talk(B('tower_beat'),1600),300)}}
      if(e.type==='perfect'){wasPerf=true;stReact=6;stReactKind='excited';perf.add(g.h+1);SFX('blocks_row_glow',{vol:.6});perfN++;if(perfN%3===1)talk(B('tower_perfect'),1600)}
      if(e.type==='place'&&window.MusicFX){const sn=MusicFX.stackNote(FID(),g.h-1);if(sn)nsp.push({col:sn.col,x:g.top+g.w,h:g.h,t0:performance.now()});if(e.trimL||e.trimR)MusicFX.stackSlide(FID(),g.h-1)}   // step 3: each layer a step up the ladder; a cut slides down
      if(e.type==='place'){stReact=6;stReactKind=(wasPerf||onBeat)?'excited':'happy';SFX('blocks_land',{vol:.6});if(e.trimL)bits.push({x:sx,w:e.trimL,wy:yOf(g.h)-cam,vy:1,a:1,t:8});if(e.trimR)bits.push({x:sx+w0-e.trimR,w:e.trimR,wy:yOf(g.h)-cam,vy:1,a:1,t:8})}
      if(e.type==='end'){plop={x:sx,w:w0,t:0};SFX('run_tumble_boop',{vol:.6});finish()}}
    if(!cheered&&!firstEver&&best0>0&&g.h>best0){cheered=true;const hb=$('#g2best');if(hb)hb.classList.add('gold');g2Banner(gs,'New best!');SFXm('run_finale',{vol:.6})}}
  function draw(){if(!document.getElementById('stc'))return;FL.fit();g2FillBg(cx,FL,IM.bg,-20);if(cx.setTransform)cx.setTransform(1,0,0,1,FL.l,FL.t);
    if(g2ok(IM.base))fox?cx.drawImage(IM.base,47,BASE+cam):cx.drawImage(IM.base,79,BASE+cam,22,8);
    g.layers.forEach((l,i)=>{if(i>0)layer(l.x,yOf(i-1),l.w,perf.has(i))});
    if(!ended)layer(g.sx,yOf(g.h)-LH-2,g.w,false);
    for(const b of bits){if(b.a<1){cx.globalAlpha=Math.max(0,b.a);layer(b.x,Math.round(b.wy+cam),b.w,false);cx.globalAlpha=1}else if(fox||b.t%2)layer(b.x,Math.round(b.wy+cam),b.w,false)}
    if(spk.length&&window.MusicFX)spk=spk.filter(s=>MusicFX.drawSparkle(cx,s.x,yOf(s.h)+4,s.t++));
    if(nsp.length&&window.MusicFX&&MusicFX.drawNoteSparkle)nsp=nsp.filter(s=>MusicFX.drawNoteSparkle(cx,s.col,s.x,yOf(s.h-1)-2,performance.now()-s.t0));   // Pixal's note sparkle: centred on the layer's right end, 2 px above its top
    if(plop&&plop.t<16){const im=IM['burst'+Math.min(3,lowFx()?0:plop.t>>2)];if(g2ok(im))cx.drawImage(im,Math.round(plop.x+plop.w/2-12),BASE+4,24,24);plop.t++}
    if(best0>0){const y=yOf(best0-1);cx.fillStyle='#FFD27A';for(let x=0;x<180;x+=4)cx.fillRect(x,y,2,1);cx.beginPath();cx.moveTo(170,y-6);cx.lineTo(178,y-3);cx.lineTo(170,y);cx.fill()}
    const f12=(F/5)|0,low=lowFx(),stg=glowNow(),pal=(S.g&&S.g.pal)||FR.pal;
    if(fox){
      const BREATHE=[0,0,0,0,0,0,1,1,2,2,1,1];
      let col=BREATHE[f12%12],dy=0;
      if(stReact>0){col=(stReactKind==='excited'?[7,8]:[5,6])[f12%2];dy=-2}
      else if(col===0&&(f12%42)>=39){col=[3,4,3][(f12%42)-39]}
      if(low){col=stReact>0?11:0;dy=0}
      stCol=col;stDy=dy;if(!stColsSeen.includes(col))stColsSeen.push(col);
      if(g2ok(IM.home)){
        const au=PIXEL.aura(IM.home,col*48,0,pal,stg,(F/15)|0,low);
        if(au){cx.drawImage(au,2-13,248+dy-13);stAuraDraws++}
        cx.drawImage(IM.home,col*48,0,48,48,2,248+dy,48,48);
      }
    }else if(g2ok(IM.fly)){
      const fi=low?0:(F/6|0)%4,dy=(!low&&stReact>0)?-2:0,fy=Math.max(40,yOf(g.h)-40)+dy;
      stCol=fi;stDy=dy;if(!stColsSeen.includes(fi))stColsSeen.push(fi);
      const au=PIXEL.aura(IM.fly,fi*48,FR.row*48,pal,stg,(F/15)|0,low);
      if(au){cx.drawImage(au,132-13,fy-13);stAuraDraws++}
      cx.drawImage(IM.fly,fi*48,FR.row*48,48,48,132,fy,48,48);
    }
    $('#sh').textContent=StackEngine.result(g).h;$('#sp').textContent='•'.repeat(g.run%((g.L.regrowAfter)||3))}
  const stopLoop=g2Loop(step,draw);
  function stop(){stopLoop();document.removeEventListener('keydown',key)}
  function finish(){if(ended)return;ended=true;const R=StackEngine.result(g),n=R.h;v2Count('stack',n,StackEngine.success(g));const r=bestPut('stack',level,n);
    if(n>=5)remember(`We stacked ${n} ${G.units.stack}`,'stack_'+n);react('happy');setExpr('happy');talk(B(r.isBest&&!firstEver?'tower_best':'tower_end',{n}),2400);
    if(n>0&&window.MusicFX&&MusicFX.stackPlay){setTimeout(()=>MusicFX.stackPlay(FID(),n),1000);if(window.DialogueEngine)DialogueEngine.noteEvent(S,'stack_tune',now())}   // step 3: the end card plays the tower back as a rising tune
    const jarPh=n>=6||R.perfects>=2?jarFind('stack'):null;   // Cohesion P2: found tunes in all 5 games
    const jamRes=window.SongJar&&SongJar.recordGameStats?SongJar.recordGameStats({stackPerfects:R.perfects}):{newlyUnlocked:[]};
    setTimeout(()=>{draw();stop();endCard({game:'stack',jarPhrase:jarPh,unit:G.units.stack,score:n,was:r.was,best:Math.max(n,r.was),isBest:r.isBest&&!firstEver,firstEver,t0,extra:[`perfect drops ${R.perfects}`],jamUnlock:jamRes.next||null,tune:window.MusicFX&&MusicFX.ladderSteps?{label:'Hear your tower',title:'My Tower Tune',steps:MusicFX.ladderSteps(FID(),Math.min(n,8)),bpm:120,band:true,min:3}:null,onAgain:stackGame})},900)}
  cv.addEventListener('pointerdown',e=>{e.preventDefault();press()});
  function key(e){if(!document.getElementById('stc')){stop();return}const k=e.key.toLowerCase();if((k===' '||k==='a'||k==='enter')&&!e.repeat){press();e.preventDefault()}}
  document.addEventListener('keydown',key);
  $('#quit').onclick=()=>{if(ended){stop();return endGame(true)}finish()};
  window.__stack=g;window.__stackPress=press;window.__stackStep=dt=>{step(dt||1/60);draw()};window.__stackEcho=()=>({col:stCol,dy:stDy,react:stReact,reactKind:stReactKind,F,f12:(F/5)|0,colsSeen:stColsSeen.slice(),auraDraws:stAuraDraws,flySrc:FR.fly});window.__stackBits=()=>bits.map(b=>({wy:b.wy,a:b.a}));talk(B('tower_start'),2000);gameExplainer('stack');}
// ---------- Shiny Pairs (Memory card game, game spec v0.3 §1): Slyte's signature game, replaces Shiny Search ----------
const PAIR_NAMES=new Proxy({},{get:(o,k)=>{for(const f of (window.FAMILIES||{order:[]}).order){const n=FAMILIES[f].games.pairNames[k];if(n)return n}}});   // manifest games.pairNames (every family's deck + token)
function pairsState(){const p=S.pairs=S.pairs||{games:0,slow:0,boards:0};if(p.stage==null)Object.assign(p,{stage:0,good:0,bad:0,clean:0});return p}   // LIST2 #5: + sound-matching stage
function pairsLevel(){const p=pairsState(),set=S.pairsLevel||'auto';if(window.Difficulty)return Difficulty.level('pairs',{band:S.ageBand,set,games:p.games,autoEasy:p.slow>=2});if(p.games===0)return 'easy';if(set!=='auto')return set;return p.slow>=2?'easy':'standard'}
function memoryGame(forcedMode){
  const fox=GROUND(),SP=SPR(),G=GG(),TITLE=G.titles.pairs,NEXT=MEM_NEXT;
  const p=pairsState(),level=pairsLevel(),SND=(window.MusicFX&&MusicFX.pairsData&&MusicFX.pairsData(FID()))||null;
  const hasMode=typeof forcedMode==='string'&&!!MemoryEngine.STAGES[forcedMode];
  if(!hasMode){
    gameShell(TITLE);const gs=$('#gs');gs.classList.add('memgame','mempick');$('#toast').classList.remove('on');
    const order=MemoryEngine.STAGE_ORDER||['small','big','listen'];
    gs.insertAdjacentHTML('beforeend',`<div class="mempickwrap">
      <div class="mempickecho creature" id="cr">${svg(S.kind,S.g,'happy')}</div>
      <div class="mempickbtns" role="group" aria-label="Pick a board">${order.map(id=>{const st=MemoryEngine.STAGES[id];return `<button type="button" class="btn mempickbtn mempick-${id}" data-mode="${id}"><span class="mp-lbl">${st.label}</span><small class="mp-sub">${st.sub||''}</small></button>`}).join('')}</div>
    </div>`);
    gs.querySelectorAll('.mempickbtn').forEach(btn=>btn.onclick=()=>{const m=btn.dataset.mode;if(!m)return;SFX('ui_tap');p.preferredMode=m;save();memoryGame(m)});
    $('#quit').onclick=()=>endGame(false);
    window.__mem=null;window.__memMode=m=>memoryGame(m);
    talk({text:'Pick a board!',expr:'happy'},2600);
    gameExplainer('pairs');
    return;
  }
  const mode=forcedMode;
  const g=MemoryEngine.create({species:FID(),deck:G.memoryDeck,token:G.token,level,mode,seed:(S.g.seed||1)*17+p.games*13+(mode==='big'?5:mode==='listen'?9:1),disguise:S.talents.includes('Master of Disguise'),sounds:SND});
  const isListen=mode==='listen',listenSong=[];
  const total=g.L.pairs,img=it=>`px/mem/${SP}_${it}`;let nightVision=S.talents.includes('Night Vision');let misses=0,pairsSaid=0,alive=true,kbd=false,backT=null;
  gameShell(`${TITLE} · 0/${total}`);const gs=$('#gs');gs.classList.add('memgame');$('#toast').classList.remove('on');
  gs.insertAdjacentHTML('beforeend',`<div class="memgrid c${g.cols}" id="mg" role="grid" aria-label="Cards">${g.cards.map((c,i)=>`<button class="mcardbtn" data-i="${i}" aria-label="Card ${i+1}"></button>`).join('')}</div>
    <div class="memecho creature" id="cr">${svg(S.kind,S.g,'happy')}</div><div class="memside"><span id="mcount">0/${total}</span><div id="mstars"></div></div>`);
  gs.classList.add(isListen?'mem-listen':'mem-picture');gs.dataset.stage=mode;
  const B_=[...gs.querySelectorAll('.mcardbtn')];
  // Wave 4 Cozy Pairs: visual stages show 100% unobstructed card pictures (no overlay!); Listen! shows ONLY a clean musical note card until matched, then reveals the glowing picture.
  function face(i){const c=g.cards[i],el=B_[i],open=c.up&&!c.paired;
    if(isListen&&open){
      el.style.backgroundImage='none';el.classList.add('listen-face');el.classList.remove('paired');el.innerHTML='<span class="mnote" aria-hidden="true">♪</span>';
    }else{
      el.classList.remove('listen-face');if(el.firstChild)el.textContent='';
      const showPic=c.paired||c.up;
      el.style.backgroundImage=`url(${showPic?img(c.item)+(c.paired?'_glow':''):img('back')}.png)`;
      el.classList.toggle('paired',c.paired);
    }
    el.classList.toggle('cur',g.cursor===i&&kbd);
    el.setAttribute('aria-label',c.paired||(c.up&&!isListen)?(PAIR_NAMES[c.item]||c.item):c.up?'Musical note card':'Face-down card')}
  function flipAnim(i){const el=B_[i],c=g.cards[i];if(isListen&&!c.paired){face(i);return}
    el.style.backgroundImage=`url(${img('flip_back')}.png)`;
    setTimeout(()=>{el.style.backgroundImage=`url(${img(c.item)}_flip.png)`;setTimeout(()=>face(i),83)},83)}
  const cardSound=i=>{const c=g.cards[i];return !!(c.snd&&window.MusicFX&&MusicFX.pairsSound&&MusicFX.pairsSound(FID(),c.snd))};
  const all=()=>B_.forEach((_,i)=>face(i));all();
  function tap(i){if(!alive)return;MemoryEngine.flip(g,i);handle()}
  function handle(){for(const e of MemoryEngine.take(g)){
    if(e.type==='flip'){SFX('memory_card_flip',{gap:20,vol:fox?.7:.45,rate:fox?1:.85});flipAnim(e.i);if(!cardSound(e.i)&&window.MusicFX)MusicFX.pairsFlip(FID(),g.cards[e.i].item===G.token?'token':g.cards[e.i].item,g.open.length!==1);if(g.cards[e.i].item===G.token){react('excited');talk(B('pairs_disguise'),1800)}
      if(nightVision&&g.open.length===1){nightVision=false;const pi=MemoryEngine.partner(g,e.i);if(pi>=0){SFX('whimber_night_vision_glint',{vol:.5});B_[pi].classList.add('shimmer');setTimeout(()=>B_[pi].classList.remove('shimmer'),1200)}}}
    if(e.type==='back'){clearTimeout(backT);SFX('memory_card_flip',{gap:20,vol:.4,rate:.8});e.cards.forEach(i=>face(i))}
    if(e.type==='pair'){if(isListen&&window.MusicFX&&MusicFX.stepOf){const c=g.cards[e.a],st=c&&c.snd&&c.snd[0]?MusicFX.stepOf(FID(),c.snd[0]):null;if(st!=null)listenSong.push(st)}
      if(!(window.MusicFX&&MusicFX.pairsMatch(FID(),e.item===G.token?'token':e.item)))SFX('memory_pair_found');react('happy');pairsSaid++;setTimeout(()=>{face(e.a);face(e.b)},200);
      if(pairsSaid%2===0)talk(Math.random()<.5?(fox?{text:`Two ${PAIR_NAMES[e.item]||e.item}!`,expr:'delighted',key:'pairs_pair'}:{text:Dialogue.speciesCalls(`Two ${PAIR_NAMES[e.item]||e.item}… hoo.`,Dialogue.lookOf(Dialogue.ctx())),expr:'happy',key:'pairs_pair'}):B('pairs_pair'),1800);else say('*')}
    if(e.type==='miss'){misses++;react('curious');setExpr('curious');backT=setTimeout(()=>{if(alive){MemoryEngine.resolve(g);handle()}},2000);
      if(misses%3===0)talk(B('pairs_miss'),1800);
      if(S.talents.includes('Radar Ears')&&e.partnerOfFirst>=0){const col=e.partnerOfFirst%g.cols;SFX('slyte_radar_ears_twinkle',{pan:(col/(g.cols-1))*2-1,vol:.6})}
      if(S.talents.includes('Super Radar Hearing')&&e.partnerOfFirst>=0){const col=e.partnerOfFirst%g.cols;SFX('run_treasure_1',{pan:(col/(g.cols-1))*2-1,vol:.5})}}
    if(e.type==='hint'){const el=B_[e.i];el.classList.remove('wiggle');void el.offsetWidth;el.classList.add('wiggle');react('curious');let rl=null;if(S.talents.includes('Riddle Solver')){(S.vars=S.vars||{}).riddle=g.cards[e.i].item;rl=Dialogue.bark('pairs_riddle');delete S.vars.riddle}talk(rl||B('pairs_hint'),rl?2600:1600)}
    if(e.type==='round'&&e.round<2){react('happy');roundDone(e.round,NEXT)}
    if(e.type==='done')finish()}
    $('#mcount').textContent=`${g.pairs}/${total}`;const tb=$('.top b');if(tb)tb.textContent=`${TITLE} · ${g.pairs}/${total}`;
    if(g.L.stars)$('#mstars').innerHTML=Array.from({length:MemoryEngine.stars(g)},()=>PI('🌟')).join('');}
  function finish(){alive=false;p.games++;p.boards++;mlReport('pairs',g.turns?Math.min(1,g.pairs/g.turns):0);
    if(mode==='small')p.smallDone=true;if(mode==='big')p.bigDone=true;if(mode==='listen')p.listenDone=true;
    if(level!=='bigkid'&&mode==='small'){if(MemoryEngine.slow(g))p.slow++;else p.slow=0}
    SFXm('memory_all_cleared');setExpr('delighted');react('excited');talk(B('pairs_done'),2400);remember(`We found all ${total} pairs`,'pairs_'+total);save();
    const nextM=mode==='small'?'big':mode==='big'?'listen':null;
    const nextLbl=nextM==='big'?'Try Big Set!':nextM==='listen'?'Try Listen! ♪':'';
    const jamRes=window.SongJar&&SongJar.recordGameStats?SongJar.recordGameStats({pairsBoards:1,pairsListenBoards:mode==='listen'?1:0}):{newlyUnlocked:[]};
    const jamU=jamRes.next||null;
    const ph=jarFind('pairs'),br=gameBridge({game:'pairs',jamUnlock:jamU},ph);   // Cohesion P2: a finished board finds one of the family's tunes
    const jamHtml=(ph?`<button type="button" class="g2jar" id="g2jar">✨ Found ${ph.title}!</button>`:'')+(br?br.html:'');
    const lt=isListen?{label:'Hear your Listen song',title:'My Listen Song',steps:listenSong.slice(0,6),bpm:100,min:3}:null,ltHtml=tuneHTML(lt);   // Phase 2: the order the child matched the notes, by ear
    gs.insertAdjacentHTML('beforeend',`<div class="fbdone memdone">${PI('✨')}<span>All ${total} pairs!</span>${PI('✨')}${g.L.stars?`<div>${Array.from({length:MemoryEngine.stars(g)},()=>PI('🌟')).join('')}</div>`:''}${ltHtml}${jamHtml}<div class="memdonebtns">${nextM?`<button type="button" class="btn" id="memnext">${nextLbl}</button>`:''}<button type="button" class="btn" id="memagain">Play again</button><button type="button" class="btn" id="memmodesbtn">Modes</button><button type="button" class="btn" id="memdonebtn">Done</button></div></div>`);
    if(ltHtml)tuneWire(gs.querySelector('.memdone'),lt);
    if(br)br.wire();if($('#g2jar'))$('#g2jar').onclick=()=>openSongJar();
    if(ph)setTimeout(()=>{if($('#g2jar')&&!handing)playJarPhrase(ph.steps,ph.bpm,ph.fam,()=>$('#g2jar'))},1600);
    if($('#memnext'))$('#memnext').onclick=()=>{p.preferredMode=nextM;save();memoryGame(nextM)};
    if($('#memagain'))$('#memagain').onclick=()=>memoryGame(mode);
    if($('#memmodesbtn'))$('#memmodesbtn').onclick=()=>memoryGame();
    if($('#memdonebtn'))$('#memdonebtn').onclick=()=>endGame(true);
    setTimeout(()=>{roundDone(2,NEXT,!!br);lullaby()},600);document.removeEventListener('keydown',key)}   // a bridge on the card: it waits for a tap
  B_.forEach((b,i)=>b.onclick=()=>{kbd=false;if(g.pending){MemoryEngine.resolve(g);handle();return}tap(i)});
  function key(e){if(!document.getElementById('mg')){document.removeEventListener('keydown',key);return}const k=e.key.toLowerCase();
    const known=['arrowleft','arrowright','arrowdown','a','z',' ','enter','b','x'];if(!known.includes(k))return;e.preventDefault();kbd=true;
    if(g.pending){MemoryEngine.resolve(g);handle();all();return}
    if(k==='arrowleft')MemoryEngine.cursorMove(g,-1);else if(k==='arrowright')MemoryEngine.cursorMove(g,1);else if(k==='b'||k==='x'||k==='arrowdown')MemoryEngine.cursorDown(g);
    else tap(g.cursor);all()}
  document.addEventListener('keydown',key);
  $('#quit').onclick=()=>{alive=false;clearTimeout(backT);document.removeEventListener('keydown',key);endGame(false)};
  window.__mem=g;window.__memTap=i=>B_[i].click();window.__memMode=m=>memoryGame(m);
  talk(B('pairs_start'),2400);
  gameExplainer('pairs');
}
const MEM_NEXT=Object.assign(()=>{},{signature:true}),MEM_PLAIN=()=>{};   // (Night Sky was cut: Moonlight Pairs is now Whimber's signature too)
// Sweet-Dream Lullaby (spec v0.3 §1/§2): in the evening, a finished board/build ends with a yawn and leads into a nap
function lullaby(){if(!S.talents.includes('Sweet-Dream Lullaby')||!['evening','night'].includes(tod()))return;setExpr('sleepy');react('sleepy');setTimeout(()=>{try{if(!asleep())rest()}catch(e){}},2600)}   // one board spans the 3 rounds; roundDone() only books each round
// ---- runners (spec v0.6 §3): Meadow Dash (Slyte, tap = jump) / Moonlight Glide (Whimber, hold = rise). No fail state. ----
// saves from before v0.6: the Sparkle trail and Connect are gone. Their memories stay in the Memory Book (read-only facts); their state goes.
function gamesMigrate(){if(!S||S.gv===7)return;if((S.gv||0)<6){delete S.trail;delete S.connect;delete S.trailLevel;delete S.connectLevel;if(S.vars)delete S.vars.connect5}
  const B=bestStore();if(S.run&&S.run.best)for(const l in S.run.best){if(typeof S.run.best[l]==='number'){B.run[l]={score:0,legacy:S.run.best[l]}}}if(S.run)S.run.best={};if(S.fort&&S.fort.best&&!B.builder.standard)B.builder.standard={score:S.fort.best};S.gv=7}   // games v2: old run best (m + 10×treasure) can't be split, the first v2 run sets the new best   // saved with the next save (no save here: it would reset S.last)
const RUN_BUSH=[40,60,80,100,120,140,160,180,200,220,240,260,280,300,320,340,360,380,400];
function runState(){S.run=S.run||{best:{},runs:0,hard:0,auto:null};S.run.best=S.run.best||{};return S.run}
function runLevel(){return v2Level('run','runLevel')}
function runGame(){
  const G=GG(),fox=G.runnerKind==='jump',SP=SPR(),rs=runState(),PZ=v2Params('run',S.runLevel,()=>runLevel()),level=PZ.level,TITLE=G.titles.run;
  const T=n=>S.talents.includes(n),silent=T('Silent Flight'),nv=T('Night Vision');
  const evening=tod()==='evening'||tod()==='night';
  const g=RunnerEngine.create({kind:G.runnerKind,family:FID(),ageBand:S.ageBand||'7-8',level,L:PZ.L,seed:(S.g.seed||1)*31+rs.runs*7+1,talents:S.talents});
  const PURR_Z=1.45,PURR_B=568;let runPhrase=null,runNotes=[],burstBannerT=0,burstBannerTxt='';
  const t0=now(),best0=bestGet('run',level),firstEver=!rs.runs&&!best0;let cheered=false,ended=false,lastLine=-9,lastFlap=-9,treN=0,bumpN=0,lastTre=0,crumbs=[];
  gameShell(TITLE);const gs=$('#gs');gs.classList.add('rungame');
  const tre=fox?'trinket':'star';
  const hintCopy=rs.runs?'':(g.wings?'hold = dive hills, let go = soar!':g.howl?'hold = dig down, let go = burst up!':g.clover?'tap = hop, tap again = double hop!':g.tide?'hold = swim up, let go = drift down!':g.glim?'tap = bounce, hold = glide!':fox?'tap = jump':'hold = rise, let go = glide');
  gs.insertAdjacentHTML('beforeend',`<canvas id="rc" width="360" height="640" aria-label="${TITLE}"></canvas>
    <div class="runhint" id="rhint">${hintCopy}</div><div class="runcue" id="rcue" style="background-image:url(px/${fox?'i_stamp_paw':'i_star'}.png)"></div>`);
  const tb=$('.top b');
  const heartsHtml=()=>{if(!g.musical)return '';let s='';for(let i=0;i<g.maxHits;i++)s+=`<span class="rheart${i<g.hitsLeft?' on':' off'}">${i<g.hitsLeft?'♥':'♡'}</span>`;return s};
  tb.innerHTML=`<span id="rm">0m</span> ${g.musical?'♪<span id="rt">0</span>':`<i class="pxi" style="background-image:url(px/${fox?'items/'+tre:'i_star'}.png)"></i><span id="rt">×0</span>`}${g.musical?` <span class="rhits" id="rhits" aria-label="${g.hitsLeft} tries left">${heartsHtml()}</span>`:''}${!g.musical&&!fox?'<i class="pxi rmoon" id="rmoon" style="background-image:url(px/i_moon.png);visibility:hidden" aria-label="moon piece"></i>':''}${g.musical?'':hudBest('run',level)}`;
  if(!rs.runs)setTimeout(()=>{const h=$('#rhint');if(h)h.classList.add('off')},3000);
  const cv=$('#rc'),cx=cv.getContext('2d');cx.imageSmoothingEnabled=false;
  // Full-bleed stage for all 3 family Meadow Dash modes (Purrling, Wingsong Tiny Wings, Howling Dragon Hills)
  const PX={l:0,t:0};let pxOff=null;
  if(g.musical){gs.classList.add('purrdash');if(g.tide)gs.classList.add('tidedash');const scr=document.getElementById('screen');pxOff=[scr.style.overflow,document.getElementById('app').style.overflow];scr.style.overflow='visible';document.getElementById('app').style.overflow='visible';
    const fitPurr=()=>{const k=cv.width&&cv.getBoundingClientRect().width/(cv.width-PX.l-(PX.r||0))||1,hd=document.querySelector('#app>.top'),r=cv.getBoundingClientRect();
      const top=r.top+PX.t*k,left=r.left+PX.l*k,bot=r.bottom-(PX.b||0)*k,right=r.right-(PX.r||0)*k;
      let t=hd?Math.max(0,Math.ceil((top-hd.getBoundingClientRect().bottom)/k)):0,l=Math.max(0,Math.ceil(left/k)),rr=Math.max(0,Math.ceil((innerWidth-right)/k)),bb=Math.max(0,Math.ceil((innerHeight-bot)/k));
      if(l)l+=2;if(rr)rr+=2;if(t)t+=2;if(bb)bb+=2;
      if(t===PX.t&&l===PX.l&&rr===(PX.r||0)&&bb===(PX.b||0))return;
      Object.assign(PX,{l,t,r:rr,b:bb});cv.width=360+l+rr;cv.height=640+t+bb;cx.imageSmoothingEnabled=false;
      cv.style.left=-l/2+'px';cv.style.top=-20-t/2+'px';cv.style.width=(360+l+rr)/2+'px';cv.style.height=(640+t+bb)/2+'px'};
    PX.r=0;PX.b=0;fitPurr();addEventListener('resize',fitPurr);PX.fit=fitPurr}
  const IM={};const ld=(k,s)=>{const im=IM[k]=new Image();im.onerror=()=>{const q=s.split('/'),f='px/run/'+q.pop()+'.png',g2=q.length>2?'px/run/'+q[q.length-1]+'/'+s.split('/').pop()+'.png':f;if(!im.src.endsWith(g2))im.src=g2;else if(!im.src.endsWith(f))im.src=f};im.src='px/'+s+'.png'};
  const RF=PIXEL.runFrames(SP,S.g),pal=RF.pal,lk=RF.look,pd=RF.pd,GL=glowNow();
  window.__runHome=null;if(S.badges.includes('place')){IM.homeRest=new Image();IM.homeRest.src=`px/home/${homeKind()}_front.png`;window.__runHome=IM.homeRest.src}
  if(fox){const RA=GG().runArt||'meadow';[['meadow_sky',RA+'_sky'],['meadow_far',RA+'_far'],['meadow_gnd',RA+'_gnd']].forEach(([k,f])=>ld(k,'run/'+f));['log','rock','puddle','sign','sunrock','cloud_day'].forEach(k=>ld(k,'run/'+k));if(g.clover)ld('haybale','run/haybale');if(g.tide)['coral','kelp','clamvent'].forEach(k=>ld(k,'run/'+k));if(g.glim)['crystals','ledge','gemspring'].forEach(k=>ld(k,'run/'+k));
    ['run0','run1','run2','run3','run4','run5','jump','fall','tumble','run_happy','disguise0','disguise1','reveal'].concat(['best_flag0','best_flag1'].map(k=>(ld(k,'run/'+k),null))).filter(Boolean).forEach(k=>ld(k,pd+SPR()+'_'+k))}
  else{['hill_sky','hill_stars0','hill_stars1','hill_gnd','cloud','sign_twi','bench','moss','branch120','branch160','branch200','branch240','branch280','branch320','branch360','branch400','cloud_far',...[60,80,100,120,160,200,240,280,320,360].map(v=>'cloudbank'+v),...[120,160,200,240,280,320,360,400].map(v=>'tree'+v),...RUN_BUSH.map(v=>'bush'+v)].forEach(k=>ld(k,'run/'+k));['flap0','flap1','flap2','flap3','glide','tumble','glide_happy'].forEach(k=>ld(k,pd+SPR()+'_'+k))}
  if(fox){ld('tre','items/'+tre);ld('gold','run/'+tre+'_gold')}else{ld('tre','i_star');ld('gold','i_moon');['best_star0','best_star1'].forEach(k=>ld(k,'run/'+k))}
  let alive=true,acc=0,last=performance.now(),happy=0,pops=[],frame=0;
  const lineOK=()=>g.t-lastLine>=6;const line=(k,ms)=>{if(!lineOK())return false;lastLine=g.t;talk(B(k),ms||1800);return true};
  const giggle=()=>SFX(SP+'_silly_'+(1+Math.floor(Math.random()*3)),{voice:true,vol:.7,gap:300});
  // Full-bleed margins (canvas px outside the 360-wide stage) mapped back into stage units, plus the stage rows above y=0
  const bleedX=()=>{const k=g.musical?PURR_Z:1;return [Math.floor(-(PX.l||0)/k)-2,Math.ceil((cv.width-(PX.l||0))/k)+2]};
  const bleedTop=()=>g.musical?Math.min(0,Math.floor((PURR_B*(PURR_Z-1)-(PX.t||0))/PURR_Z)-2):0;
  function drawWingsBg(){
    const d=g.dist,[XL,XR]=bleedX(),YT=bleedTop();
    const sg=cx.createLinearGradient(0,0,0,640);sg.addColorStop(0,'#6FC3F7');sg.addColorStop(.52,'#BCE8FF');sg.addColorStop(1,'#FFEBC2');
    cx.fillStyle=sg;cx.fillRect(XL,YT,XR-XL,640-YT);
    cx.fillStyle='rgba(255,246,198,.75)';cx.beginPath();cx.arc(285,205,28,0,6.283);cx.fill();
    cx.fillStyle='rgba(255,246,198,.25)';cx.beginPath();cx.arc(285,205,44,0,6.283);cx.fill();
    cx.fillStyle='rgba(255,255,255,.78)';
    [[40,240,22],[180,275,19],[300,235,22],[120,305,17]].forEach(([x,y,r],i)=>{const cx0=((x-d*.08*(i+1))%420+420)%420-30;
      cx.beginPath();cx.arc(cx0,y,r,0,6.283);cx.arc(cx0+r*.85,y+4,r*.75,0,6.283);cx.arc(cx0-r*.8,y+5,r*.7,0,6.283);cx.fill()});
    cx.fillStyle='#96D6B0';cx.beginPath();cx.moveTo(XL,640);
    for(let x=XL;x<=XR;x+=12){const y=365+32*Math.sin((d*.25+x)*.0075)+14*Math.cos((d*.25+x)*.015);cx.lineTo(x,y)}
    cx.lineTo(XR,365+32*Math.sin((d*.25+XR)*.0075)+14*Math.cos((d*.25+XR)*.015));cx.lineTo(XR,640);cx.closePath();cx.fill();
    cx.fillStyle='#59B97C';cx.beginPath();cx.moveTo(XL,640);
    for(let x=XL;x<=XR;x+=6)cx.lineTo(x,RunnerEngine.terrainY('wingsong',d+x));
    cx.lineTo(XR,RunnerEngine.terrainY('wingsong',d+XR));cx.lineTo(XR,640);cx.closePath();cx.fill();
    cx.save();cx.clip();
    for(let band=0;band<5;band++){
      cx.fillStyle=band%2===0?'rgba(255,255,255,.14)':'rgba(32,96,62,.14)';
      cx.beginPath();cx.moveTo(XL,640);
      for(let x=XL;x<=XR;x+=10)cx.lineTo(x,RunnerEngine.terrainY('wingsong',d+x)+26+band*32);
      cx.lineTo(XR,RunnerEngine.terrainY('wingsong',d+XR)+26+band*32);cx.lineTo(XR,640);cx.closePath();cx.fill();
    }
    cx.restore();
    cx.strokeStyle='#A4E878';cx.lineWidth=6;cx.beginPath();
    for(let x=XL;x<=XR;x+=6){const y=RunnerEngine.terrainY('wingsong',d+x);if(x===XL)cx.moveTo(x,y);else cx.lineTo(x,y)}
    cx.stroke();
  }
  function drawHowlBg(){
    const d=g.dist,[XL,XR]=bleedX(),YT=bleedTop();
    const sg=cx.createLinearGradient(0,0,0,460);sg.addColorStop(0,'#7BC8F6');sg.addColorStop(.6,'#CBEBFF');sg.addColorStop(1,'#FFF0CA');
    cx.fillStyle=sg;cx.fillRect(XL,YT,XR-XL,640-YT);
    cx.fillStyle='rgba(255,255,255,.72)';
    [[55,205,22],[215,245,19],[310,195,23]].forEach(([x,y,r],i)=>{const cx0=((x-d*.07*(i+1))%420+420)%420-30;
      cx.beginPath();cx.arc(cx0,y,r,0,6.283);cx.arc(cx0+r*.8,y+4,r*.7,0,6.283);cx.arc(cx0-r*.75,y+4,r*.65,0,6.283);cx.fill()});
    cx.fillStyle='#89C88F';cx.beginPath();cx.moveTo(XL,640);
    for(let x=XL;x<=XR;x+=12){const y=348+22*Math.sin((d*.22+x)*.008);cx.lineTo(x,y)}
    cx.lineTo(XR,348+22*Math.sin((d*.22+XR)*.008));cx.lineTo(XR,640);cx.closePath();cx.fill();
    cx.fillStyle='#9B6242';cx.beginPath();cx.moveTo(XL,640);
    for(let x=XL;x<=XR;x+=6)cx.lineTo(x,RunnerEngine.terrainY('howling',d+x));
    cx.lineTo(XR,RunnerEngine.terrainY('howling',d+XR));cx.lineTo(XR,640);cx.closePath();cx.fill();
    cx.save();cx.clip();
    cx.fillStyle='#7D4A30';cx.beginPath();cx.moveTo(XL,640);
    for(let x=XL;x<=XR;x+=10)cx.lineTo(x,RunnerEngine.terrainY('howling',d+x)+48);
    cx.lineTo(XR,RunnerEngine.terrainY('howling',d+XR)+48);cx.lineTo(XR,640);cx.closePath();cx.fill();
    cx.fillStyle='#5E3524';cx.beginPath();cx.moveTo(XL,640);
    for(let x=XL;x<=XR;x+=10)cx.lineTo(x,RunnerEngine.terrainY('howling',d+x)+108);
    cx.lineTo(XR,RunnerEngine.terrainY('howling',d+XR)+108);cx.lineTo(XR,640);cx.closePath();cx.fill();
    cx.fillStyle='rgba(255,222,184,.22)';
    for(let i=0;i<14;i++){const px=((i*73-d)%420+420)%420-30,py=RunnerEngine.terrainY('howling',d+px)+24+(i*29)%110;
      cx.beginPath();cx.ellipse(px,py,5+(i%3)*2,3+(i%2),0,0,6.283);cx.fill()}
    cx.restore();
    cx.strokeStyle='#5DBB63';cx.lineWidth=10;cx.beginPath();
    for(let x=XL;x<=XR;x+=6){const y=RunnerEngine.terrainY('howling',d+x);if(x===XL)cx.moveTo(x,y);else cx.lineTo(x,y)}
    cx.stroke();
    cx.strokeStyle='#9BE37A';cx.lineWidth=4;cx.beginPath();
    for(let x=XL;x<=XR;x+=6){const y=RunnerEngine.terrainY('howling',d+x)-3;if(x===XL)cx.moveTo(x,y);else cx.lineTo(x,y)}
    cx.stroke();

  }
  // Tidelings Current Glide: the lagoon art (px/run/ocean_*) with slow light rays and rising bubbles instead of clouds
  function drawTideBg(){const d=g.dist,t=g.t;
    cx.drawImage(IM.meadow_sky,0,0);if(window.MusicFX&&MusicFX.drawSkyPulse)MusicFX.drawSkyPulse(cx,IM.meadow_sky);
    if(!lowFx()){cx.save();cx.fillStyle='rgba(255,255,255,.07)';
      for(let i=0;i<4;i++){const x0=((i*110+40-d*.04)%440+440)%440-40,w=26+(i%2)*14;cx.beginPath();cx.moveTo(x0,0);cx.lineTo(x0+w,0);cx.lineTo(x0+w-70,430);cx.lineTo(x0-90,430);cx.closePath();cx.fill()}
      cx.strokeStyle='rgba(255,255,255,.55)';cx.lineWidth=1.2;
      for(let i=0;i<10;i++){const sp=1+i%3,x=((i*47+20-d*.06*sp)%420+420)%420-30,y=440-((t*20*sp+i*61)%400),r=1.6+(i%3)*.9;cx.beginPath();cx.arc(x,y,r,0,6.283);cx.stroke()}
      cx.restore()}
    cx.drawImage(IM.meadow_far,-Math.round(d*.3%960),416);cx.drawImage(IM.meadow_gnd,-Math.round(d%960),448)}
  // Glimmerlings Crystal-Rail Dash: the cave art (px/run/cavern_*) with twinkling crystal glints and slow glow motes instead of clouds
  function drawCavernBg(){const d=g.dist,t=g.t;
    cx.drawImage(IM.meadow_sky,0,0);if(window.MusicFX&&MusicFX.drawSkyPulse)MusicFX.drawSkyPulse(cx,IM.meadow_sky);
    if(!lowFx()){cx.save();
      for(let i=0;i<12;i++){const x=((i*73+30-d*.05*(1+i%2))%420+420)%420-30,y=70+(i*97)%300,a=.35+.35*Math.sin(t*2.2+i*1.9);if(a<=0)continue;   // crystal glints on the far wall
        cx.globalAlpha=a;cx.fillStyle=i%3===0?'#FFD6F4':i%3===1?'#C9F6FF':'#E6D8FF';cx.fillRect(x,y-3,1,7);cx.fillRect(x-3,y,7,1);cx.fillRect(x-1,y-1,3,3)}
      for(let i=0;i<8;i++){const x=((i*53+10-d*.08)%400+400)%400-20,y=430-((t*8*(1+i%3)+i*57)%360);cx.globalAlpha=.55;cx.fillStyle=i%2?'#9FF0E8':'#D8B8FF';cx.beginPath();cx.arc(x,y,1.6,0,6.283);cx.fill()}   // glow motes rising
      cx.restore()}
    cx.drawImage(IM.meadow_far,-Math.round(d*.3%960),416);cx.drawImage(IM.meadow_gnd,-Math.round(d%960),448)}
  function bg(){const d=g.dist;
    if(g.tide)return drawTideBg();
    if(g.glim)return drawCavernBg();
    if(g.wings)return drawWingsBg();
    if(g.howl)return drawHowlBg();
    if(fox){cx.drawImage(IM.meadow_sky,0,0);if(window.MusicFX&&MusicFX.drawSkyPulse)MusicFX.drawSkyPulse(cx,IM.meadow_sky);const c=IM.cloud_day;[[30,150],[200,220],[300,120]].forEach(([x,y],i)=>cx.drawImage(c,Math.round(((x-d*.05*(i+1))%420+420)%420-40),y));
      cx.drawImage(IM.meadow_far,-Math.round(d*.3%960),416);cx.drawImage(IM.meadow_gnd,-Math.round(d%960),448)}
    else{cx.drawImage(IM.hill_sky,0,0);if(window.MusicFX&&MusicFX.drawSkyPulse)MusicFX.drawSkyPulse(cx,IM.hill_sky);cx.drawImage(IM['hill_stars'+((performance.now()/500|0)%2)],0,0);
      [[60,200],[250,320]].forEach(([x,y],i)=>cx.drawImage(IM.cloud_far&&IM.cloud_far.naturalWidth?IM.cloud_far:IM.cloud,Math.round(((x-d*.08*(i+1))%420+420)%420-40),y));cx.drawImage(IM.hill_gnd,-Math.round(d%960),512)}}
  function drawObs(){const d=g.dist;for(const o of g.obs){const x=Math.round(o.x-d);if(x>370||x<-60)continue;const wob=o.pushed?Math.round(Math.sin(g.t*30)*2):0;
      if(nv&&!o.pushed&&x<360+g.speed*.5){cx.fillStyle='rgba(255,227,154,.25)';cx.fillRect(x-2,o.y-2,o.w+4,Math.min(o.h+4,640))}
      if(o.type==='stormcloud'){
        cx.save();cx.fillStyle='#5B4F78';cx.beginPath();cx.arc(x+10+wob,o.y+12,11,0,6.283);cx.arc(x+20+wob,o.y+9,12,0,6.283);cx.arc(x+27+wob,o.y+13,9,0,6.283);cx.fill();
        cx.fillStyle='#FFD27A';cx.beginPath();cx.moveTo(x+18+wob,o.y+16);cx.lineTo(x+14+wob,o.y+23);cx.lineTo(x+19+wob,o.y+22);cx.lineTo(x+16+wob,o.y+29);cx.lineTo(x+23+wob,o.y+20);cx.lineTo(x+18+wob,o.y+20);cx.closePath();cx.fill();cx.restore();
      }else if(o.type==='haybale'){const k=o.boingT!=null&&g.t-o.boingT<.3?Math.sin((g.t-o.boingT)/.3*Math.PI):0,q=Math.round(5*k);   // squashes when Echo boings off it
        if(IM.haybale&&IM.haybale.naturalWidth)cx.drawImage(IM.haybale,x,o.y+q,30,o.h-q);else{cx.fillStyle='#E7C65A';cx.fillRect(x,o.y+q,30,o.h-q)}
      }else if(o.type==='clamvent'){const k=o.boingT!=null&&g.t-o.boingT<.4?1-(g.t-o.boingT)/.4:0;   // a giant clam breathing a bubble column
        if(!lowFx()){cx.save();cx.strokeStyle='rgba(255,255,255,'+(.5+.4*k).toFixed(2)+')';cx.lineWidth=1.3;
          for(let b=0;b<8;b++){const by=o.y-((g.t*(60+40*k)+b*12.5)%98),bx=x+15+Math.sin(g.t*4+b*1.7)*4;cx.beginPath();cx.arc(bx,by,1.5+(b%3),0,6.283);cx.stroke()}cx.restore()}
        if(IM.clamvent&&IM.clamvent.naturalWidth)cx.drawImage(IM.clamvent,x,o.y);else{cx.fillStyle='#C9A2D8';cx.fillRect(x,o.y,30,o.h)}
      }else if(o.type==='ledge'){const k=o.ringT!=null&&g.t-o.ringT<.5?1-(g.t-o.ringT)/.5:0;   // a crystal rail: it rings (glows) when Echo lands on it
        if(k>0&&!lowFx()){cx.save();cx.globalAlpha=.55*k;cx.fillStyle='#E6FFFB';cx.fillRect(x-3,o.y-4,o.w+6,o.h+8);cx.restore()}
        if(IM.ledge&&IM.ledge.naturalWidth)cx.drawImage(IM.ledge,x,o.y);else{cx.fillStyle='#9FE8F0';cx.fillRect(x,o.y,o.w,o.h)}
      }else if(o.type==='gemspring'){const k=o.boingT!=null&&g.t-o.boingT<.3?Math.sin((g.t-o.boingT)/.3*Math.PI):0,q=Math.round(4*k);   // squashes when Echo boings off it
        if(IM.gemspring&&IM.gemspring.naturalWidth)cx.drawImage(IM.gemspring,x,o.y+q,30,o.h-q);else{cx.fillStyle='#FF9FD8';cx.fillRect(x,o.y+q,30,o.h-q)}
      }else if(o.type==='crystals'){if(IM.crystals&&IM.crystals.naturalWidth)cx.drawImage(IM.crystals,x+wob,o.y);else{cx.fillStyle='#B48CFF';cx.fillRect(x+wob,o.y,o.w,o.h)}
      }else if(o.type==='coral'){if(IM.coral&&IM.coral.naturalWidth)cx.drawImage(IM.coral,x+wob,o.y);else{cx.fillStyle='#FF8A80';cx.fillRect(x+wob,o.y,o.w,o.h)}
      }else if(o.type==='kelp'){if(IM.kelp&&IM.kelp.naturalWidth)cx.drawImage(IM.kelp,x+wob,o.y);else{cx.fillStyle='#3FA66B';cx.fillRect(x+6+wob,o.y,6,o.h)}
      }else if(o.type==='jelly'){const bob=Math.round(Math.sin(g.t*3+o.x*.01)*3),jx=x+11+wob,jy=o.y+9+bob;   // a sleepy drifting jellyfish
        cx.save();cx.strokeStyle='rgba(214,150,230,.85)';cx.lineWidth=1.5;
        for(let k=0;k<4;k++){cx.beginPath();cx.moveTo(jx-6+k*4,jy+2);for(let s2=1;s2<=4;s2++)cx.lineTo(jx-6+k*4+Math.sin(g.t*5+k+s2)*1.6,jy+2+s2*3.5);cx.stroke()}
        cx.fillStyle='#F6B4E6';cx.strokeStyle='#8E4FA0';cx.lineWidth=1.5;cx.beginPath();cx.ellipse(jx,jy,11,9,0,Math.PI,0);cx.closePath();cx.fill();cx.stroke();
        cx.fillStyle='rgba(255,255,255,.7)';cx.beginPath();cx.ellipse(jx-4,jy-4,3,2,-.4,0,6.283);cx.fill();
        cx.fillStyle='#5B2E6E';cx.fillRect(jx-4,jy-3,2,2);cx.fillRect(jx+2,jy-3,2,2);cx.restore()
      }else if(o.type==='fence'){
        cx.save();cx.fillStyle='#C98A54';cx.strokeStyle='#5A3620';cx.lineWidth=1.5;
        cx.fillRect(x+3+wob,o.y+2,6,o.h-2);cx.strokeRect(x+3+wob,o.y+2,6,o.h-2);
        cx.fillRect(x+o.w-9+wob,o.y+2,6,o.h-2);cx.strokeRect(x+o.w-9+wob,o.y+2,6,o.h-2);
        cx.fillRect(x+wob,o.y+6,o.w,5);cx.strokeRect(x+wob,o.y+6,o.w,5);
        cx.fillRect(x+wob,o.y+14,o.w,5);cx.strokeRect(x+wob,o.y+14,o.w,5);cx.restore();
      }else if(o.type==='boulder'){
        cx.save();cx.fillStyle='#7D7A8A';cx.strokeStyle='#3F3C4B';cx.lineWidth=2;
        cx.beginPath();cx.ellipse(x+o.w/2+wob,o.y+o.h/2,o.w/2,o.h/2,0,0,6.283);cx.fill();cx.stroke();
        cx.fillStyle='#A5A2B4';cx.beginPath();cx.ellipse(x+o.w*.38+wob,o.y+o.h*.35,4,2.5,-.3,0,6.283);cx.fill();cx.restore();
      }else if(o.type==='log')cx.drawImage(IM.log,x-1+wob,o.y-2);else if(o.type==='logs'){cx.drawImage(IM.log,x-1,o.y+12);cx.drawImage(IM.log,x-1,o.y-2)}
      else if(o.type==='rock')cx.drawImage(IM.rock,x-1+wob,o.y-2);else if(o.type==='puddle')cx.drawImage(IM.puddle,x-1,o.y-1-(o.pushed?1:0));
      else if(o.type==='cloud'&&o.top){const H=[60,80,100,120,160,200,240,280,320,360].find(v=>v>=o.h)||360,im=IM['cloudbank'+H];if(im&&im.naturalWidth)cx.drawImage(im,x-3+wob,o.h-im.height+2);else for(let y=o.h-14,i=0;y>-14;y-=10,i++)cx.drawImage(IM.cloud,x+wob+(i%2?3:-3)*(i>0?1:0),y)}
      else if(o.type==='cloud')cx.drawImage(IM.cloud,x+wob,o.y);
      else if(o.type==='tree'){const L=[120,160,200,240,280,320,360,400].find(v=>v>=o.h)||400,im=IM['tree'+L];cx.save();cx.beginPath();cx.rect(x-4,0,48,533);cx.clip();cx.drawImage(im,x-3+wob,o.y-2);cx.restore()}
      else if(o.type==='branch'){const L=[120,160,200,240,280,320,360,400].find(v=>v>=o.h)||400,im=IM['branch'+L];cx.drawImage(im,x-1+wob,o.h-im.height+2)}
      else if(o.type==='bush'){const h=RUN_BUSH.filter(v=>v<=o.h).pop()||40;cx.drawImage(IM['bush'+h],x+wob,531-h)}}
    if(best0>0){const bx=Math.round(best0*16-d+40),f=lowFx()?0:(performance.now()/250|0)%2;window.__runBestX=bx;if(bx>-20&&bx<370){if(fox){const by=g.howl?Math.round(RunnerEngine.terrainY('howling',best0*16+40)):470;cx.fillStyle='#FFD27A';for(let y=by-2;y<by+10;y+=3)cx.fillRect(bx,y,2,2);if(IM['best_flag'+f])cx.drawImage(IM['best_flag'+f],bx,by-47)}else for(let y=52;y<=528;y+=18)if(IM['best_star'+f])cx.drawImage(IM['best_star'+((y/18+f)%2|0)]||IM.best_star0,bx-2,y)}}
    if(g.musical){
      cx.save();cx.strokeStyle='rgba(59,44,89,.35)';cx.lineWidth=2;cx.setLineDash([4,4]);
      for(let i=0;i<g.tre.length-1;i++){const a=g.tre[i],b=g.tre[i+1];if(a.phraseId&&a.phraseId===b.phraseId&&b.noteIdx===a.noteIdx+1){
        const ax=Math.round(a.x-d),bx=Math.round(b.x-d);if(bx<-20||ax>380)continue;
        cx.beginPath();cx.moveTo(ax,Math.round(a.y));cx.lineTo(bx,Math.round(b.y));cx.stroke()}}
      cx.restore();
      for(const t of g.tre){const x=Math.round(t.x-d),ty=Math.round(t.y+(!lowFx()?Math.sin(g.t*5+t.id)*2:0));if(x>380||x<-20)continue;
        const col=noteHex(t.step);
        if(t.gold)drawGlow(cx,x,ty,performance.now());
        cx.save();cx.fillStyle=col;cx.beginPath();cx.arc(x,ty,t.gold?10:8,0,6.283);cx.fill();
        cx.strokeStyle='#FFFDF5';cx.lineWidth=2;cx.stroke();
        cx.fillStyle='#2E2452';cx.font='bold 10px sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText('♪',x,ty+1);cx.restore()}
    }else{
      for(const t of g.tre){const x=Math.round(t.x-d)-8,ty=Math.round(t.y-8+(!lowFx()&&Math.sin(g.t*4+t.id)>0?-1:0));if(x>370||x<-20)continue;if(t.gold)drawGlow(cx,x+8,ty+8,performance.now());cx.drawImage(t.gold?IM.gold:IM.tre,x,ty)}
    }
    if(g.phase==='done'&&IM.homeRest&&IM.homeRest.complete&&IM.homeRest.naturalWidth)cx.drawImage(IM.homeRest,10,(fox?470:531)-48)}
  function echo(){let k;const F=Math.floor(g.t*12);
    if(fox){k=g.tumble>0?'tumble':g.phase!=='run'&&g.mult<.05?'tumble':happy>0?'run_happy':g.tide&&g.air?(g.held?'run'+(F%6):'fall'):(g.air||g.burrowed)?(g.vy<0?'jump':'fall'):'run'+(F%6)}   // Tidelings: paddle while swimming up
    else{k=g.tumble>0?'tumble':happy>0||(g.phase!=='run'&&g.mult<.05)?'glide_happy':g.held?'flap'+(F%4):'glide'}
    if(fox&&g.disguised>0)k=g.disguised<.2?'reveal':'disguise'+(Math.floor(g.t*4)%2);
    const im=IM[k];if(!im)return;const x=fox?16:20,y=Math.round(g.y-48+(fox?0:6));
    if((g.howl||g.tide)&&crumbs.length){cx.save();for(const cr of crumbs){cx.globalAlpha=Math.max(0,cr.t/.45);cx.fillStyle=cr.c;cx.beginPath();cx.arc(cr.x,cr.y,cr.r,0,6.283);cx.fill()}cx.restore()}
    if(g.tumble>0&&!lowFx()){const st=Math.floor((0.5-g.tumble)/0.125)%4;cx.save();cx.translate(x+24,y+24);cx.rotate(st*Math.PI/2);cx.drawImage(im,-24,-24);cx.restore()}
    else{
      const blink=g.grace>0&&(F%4<2);
      cx.save();
      if(blink)cx.globalAlpha=.35;
      const tilt=(g.wings||g.howl)?Math.max(-.55,Math.min(.55,Math.atan2(g.vy,Math.max(80,g.speed))*.75)):g.tide&&g.air?Math.max(-.3,Math.min(.3,Math.atan2(g.vy,Math.max(80,g.speed))*.5)):0;
      if(tilt){cx.translate(x+24,y+24);cx.rotate(tilt);cx.translate(-(x+24),-(y+24))}
      const au=im.complete&&PIXEL.aura(im,0,0,GL,pal,{sw:im.naturalWidth,sh:im.naturalHeight,seed:S.g.seed});
      if(au){const P=Math.round(13*im.naturalHeight/48);cx.drawImage(au,x-P,y-P)}
      cx.drawImage(im,x,y);
      cx.restore();
    }
    cx.globalAlpha=1;
    for(const p of pops){cx.fillStyle=p.c;cx.font='8px PS2P';cx.fillText(p.s,p.x,p.y-(1-p.t)*20)}}
  function hud(){const m=Math.floor(g.dist/16);$('#rm').textContent=m+'m';$('#rt').textContent=g.musical?String(g.notesCollected):'×'+RunnerEngine.haul(g);
    const rh=$('#rhits');if(rh){rh.innerHTML=heartsHtml();rh.setAttribute('aria-label',`${g.hitsLeft} tries left`)}
    const mo=$('#rmoon');if(mo)mo.style.visibility=g.moon?'visible':'hidden';if(cheered)$('#rm').classList.add('gold')}
  function tick(now){if(!alive)return;if(!document.getElementById('rc')){stop();return}
    acc+=Math.min(.1,(now-last)/1000);last=now;if(fox&&!g.howl&&window.MusicFX&&MusicFX.beatGrid)g.beat=MusicFX.beatGrid(g.t);
    while(acc>=1/60){if(explainPause){acc-=1/60;continue}RunnerEngine.step(g,1/60);acc-=1/60;if(happy>0)happy-=1/60;pops.forEach(p=>p.t-=1/60);pops=pops.filter(p=>p.t>0);
      if(g.howl){crumbs.forEach(c=>{c.x-=g.speed/60;c.y+=c.vy/60;c.t-=1/60});crumbs=crumbs.filter(c=>c.t>0);
        if(g.burrowed&&!lowFx()&&Math.random()<.55)crumbs.push({x:48,y:g.y-8+(Math.random()*14-7),vy:(Math.random()-.5)*40,r:2+Math.random()*2.5,t:.4,c:Math.random()<.3?'#FFD27A':'#D29A6C'})}
      if(g.tide){crumbs.forEach(c=>{c.x-=g.speed/120;c.y+=c.vy/60;c.t-=1/60});crumbs=crumbs.filter(c=>c.t>0);
        if(g.held&&g.air&&!lowFx()&&Math.random()<.3)crumbs.push({x:30+Math.random()*8,y:g.y-14+(Math.random()*8-4),vy:-30-Math.random()*30,r:1.4+Math.random()*1.8,t:.45,c:'rgba(240,252,255,.85)'})}
      handle()}
    if(g.musical){
      if(PX.fit)PX.fit();cx.setTransform(PURR_Z,0,0,PURR_Z,PX.l,PX.t+PURR_B*(1-PURR_Z));
      if(g.purr||g.clover||g.tide||g.glim){cx.setTransform(1,0,0,1,0,0);const br=gs.querySelector('.bg').getBoundingClientRect(),cr=cv.getBoundingClientRect(),k=cr.height/cv.height,S0=g.tide?[[0,186,244,250],[.21875,120,214,230],[.46875,71,180,212],[1,44,132,180]]:g.glim?[[0,50,40,96],[.21875,100,84,171],[.46875,127,111,195],[1,120,104,190]]:[[0,122,85,146],[.21875,182,118,166],[.46875,231,150,166],[1,236,170,176]];
        for(let y=0;y<cv.height;y++){const f=Math.max(0,Math.min(1,(cr.top+(y+.5)*k-br.top)/(br.height||1)));let i=1;while(i<3&&f>S0[i][0])i++;const a=S0[i-1],b=S0[i],u=(f-a[0])/(b[0]-a[0]);
          cx.fillStyle='rgb('+Math.round(a[1]+(b[1]-a[1])*u)+','+Math.round(a[2]+(b[2]-a[2])*u)+','+Math.round(a[3]+(b[3]-a[3])*u)+')';cx.fillRect(0,y,cv.width,1)}
        cx.setTransform(PURR_Z,0,0,PURR_Z,PX.l,PX.t+PURR_B*(1-PURR_Z))}
      bg();drawObs();
      if(g.musical&&window.MusicFX)MusicFX.drawRunPulse(cx,84,474);
      if(g.momentum>.2&&!lowFx()){cx.save();cx.strokeStyle=`rgba(255,244,196,${(.18+.35*g.momentum).toFixed(2)})`;cx.lineWidth=2;
        for(let i=0;i<3;i++){const sx=10+((g.t*120+i*14)%18),sy=Math.round(g.y-36+i*11);cx.beginPath();cx.moveTo(sx-12,sy);cx.lineTo(sx,sy);cx.stroke()}cx.restore()}
      echo();cx.setTransform(1,0,0,1,PX.l,PX.t);
      cx.save();
      cx.fillStyle='rgba(46,36,82,.55)';cx.beginPath();cx.roundRect(12,14,126,22,11);cx.fill();
      for(let i=0;i<10;i++){cx.fillStyle=i<g.burstCount?'#FFD27A':'rgba(255,255,255,.28)';cx.beginPath();cx.arc(24+i*11,25,3.5,0,6.283);cx.fill()}
      cx.fillStyle='rgba(46,36,82,.55)';cx.beginPath();cx.roundRect(12,42,102,10,5);cx.fill();
      cx.fillStyle=g.momentum>.7?'#7BE0A8':'#FFD27A';cx.beginPath();cx.roundRect(14,44,Math.max(4,Math.round(98*g.momentum)),6,3);cx.fill();
      if(burstBannerT>0){burstBannerT=Math.max(0,burstBannerT-1/60);cx.fillStyle='rgba(255,248,220,.95)';cx.beginPath();cx.roundRect(30,72,300,32,16);cx.fill();
        cx.fillStyle='#3B2C59';cx.font='bold 12px Fredoka,sans-serif';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(burstBannerTxt,180,88)}
      cx.restore();cx.setTransform(1,0,0,1,0,0);
      {const W0=cv.width,H0=cv.height,r=PX.r||0,b=PX.b||0;
        if((PX.l||r)&&!(g.wings||g.howl)){   // Jan 2: mirror the stage edges outward (real hills, ground and sky) instead of flat per-row median colours
          const cp=(src,dst,w)=>{if(w<=0)return;const d=cx.getImageData(src,PX.t,1,640);for(let i=0;i<w;i++)cx.putImageData(d,dst+i,PX.t)};
          cp(PX.l,0,PX.l);cp(PX.l+359,PX.l+360,r);}
        if(PX.t)cx.drawImage(cv,0,PX.t,W0,1,0,0,W0,PX.t);if(b)cx.drawImage(cv,0,PX.t+639,W0,1,0,PX.t+640,W0,b)}
    }else{bg();drawObs();if(fox&&window.MusicFX)MusicFX.drawRunPulse(cx,84,474);echo()}
    hud();requestAnimationFrame(tick)}
  function handle(){for(const e of RunnerEngine.take(g)){
      if(e.type==='jump'||e.type==='hop2'){SFX('run_hop_'+(1+Math.floor(Math.random()*3)),{vol:g.musical?.35:.6,gap:100});if(g.musical&&e.step!=null&&window.EchoBack)EchoBack.playNote(FID(),e.step,{vol:.55})}
      if(e.type==='launch'){SFX('run_flap_1',{vol:.45,gap:120});if(window.EchoBack)EchoBack.playNote(FID(),e.step!=null?e.step:4,{vol:.6});pops.push({s:'whee!',x:56,y:g.y-46,t:.75,c:'#FFF4C8'})}
      if(e.type==='swoop'){if(window.EchoBack)EchoBack.playNote(FID(),e.step!=null?e.step:2,{vol:.45});pops.push({s:'zoom!',x:56,y:g.y-42,t:.65,c:'#7BE0A8'})}
      if(e.type==='dig'){SFX('run_hop_1',{vol:.35,gap:120});if(window.EchoBack)EchoBack.playNote(FID(),0,{vol:.35})}
      if(e.type==='erupt'){SFX('run_hop_2',{vol:.5,gap:120});if(window.EchoBack)EchoBack.playNote(FID(),e.step!=null?e.step:5,{vol:.65});pops.push({s:'burst!',x:56,y:g.y-48,t:.8,c:'#FFD27A'});
        if(!lowFx())for(let k=0;k<7;k++)crumbs.push({x:46+(Math.random()*16-8),y:g.y-6,vy:-80-Math.random()*90,r:3+Math.random()*2.5,t:.45,c:k%2?'#FFD27A':'#C98A54'})}
      if(e.type==='land'&&g.musical&&window.EchoBack){EchoBack.playNote(FID(),0,{vol:.25})}
      if(e.type==='note'&&g.musical){treN++;if(runNotes.length<24&&e.step!=null)runNotes.push(e.step|0);happy=.35;if(window.EchoBack)EchoBack.playNote(FID(),e.step,{vol:.85});
        pops.push({s:e.gold?'✨♪':'♪',x:58,y:g.y-52,t:1,c:'#FFD27A'});if(treN%4===0)say('*')}
      if(e.type==='burst'&&g.musical){happy=1.2;SFX('run_finale',{vol:.75});react('excited');
        let btxt='✨ 10-note burst!';
        if(window.SongJar&&e.phrase){let d=SongJar.discoverPhrase({id:e.phrase.id,title:e.phrase.title,steps:e.phrase.steps,bpm:e.phrase.bpm,fam:FID(),source:(GG().titles||{}).run||'Dash'});
          // Cohesion P2: a burst of a tune already in the Song Jar still finds the family's next unfound tune, so Dash keeps finding its own tunes.
          if(d.phrase&&!d.isNew){const nxt=SongJar.discoverPhrase({fam:FID(),source:(GG().titles||{}).run||'Dash'});if(nxt.isNew)d=nxt}
          if(d.phrase){if(d.isNew)runPhrase=d.phrase;btxt=d.isNew?`✨ Found tune: ${d.phrase.title}!`:`✨ 10-note burst: ${d.phrase.title}!`}}
        burstBannerTxt=btxt;burstBannerT=2.6;pops.push({s:'✨10!',x:62,y:g.y-64,t:1.3,c:'#7BE0A8'})}
      if(e.type==='hit'&&g.musical){bumpN++;if(!silent)SFX('run_tumble_boop',{gap:350,vol:.45});giggle();pops.push({s:g.clover||g.glim?'oops!':g.tide?'bloop!':'boing!',x:54,y:g.y-46,t:.9,c:'#FFF4C8'})}
      if(e.type==='stroke'){SFX('tidelings_stroke',{vol:.32,gap:160});if(e.step!=null&&window.EchoBack)EchoBack.playNote(FID(),e.step,{vol:.45})}
      if(e.type==='ring'){SFX('glimmerlings_ring',{vol:.4,gap:120});if(window.EchoBack)EchoBack.playNote(FID(),e.step!=null?e.step:3,{vol:.55});happy=.25;   // Crystal-Rail Dash: a rail rings like a bell
        pops.push({s:e.combo>1?'ting ×'+e.combo+'!':'ting!',x:56,y:g.y-48,t:.8,c:e.combo>2?'#C9F6FF':'#FFF4C8'})}
      if(e.type==='boing'){SFX(g.tide?'tidelings_bubble':g.glim?'glimmerlings_twinkle':'run_hop_2',{vol:.45,gap:90});if(window.EchoBack)EchoBack.playNote(FID(),e.step!=null?e.step:2,{vol:.6});happy=.3;
        pops.push({s:g.tide?(e.combo>1?'whoosh ×'+e.combo+'!':'whoosh!'):e.combo>1?'boing ×'+e.combo+'!':'boing!',x:56,y:g.y-48,t:.8,c:e.combo>2?'#7BE0A8':'#FFF4C8'});if(e.combo===3)line('run_boing',1600)}
      if(e.type==='flap'&&g.t-lastFlap>=.25){lastFlap=g.t;SFX('run_flap_'+(1+Math.floor(Math.random()*3)),{vol:.5})}
      if(e.type==='treasure'||e.type==='gold'){treN++;happy=.3;pops.push({s:e.type==='gold'?'+3':'+1',x:60,y:g.y-50,t:1,c:'#FFD27A'});
        if(e.type==='gold'){SFX('run_gold',{vol:.8});setExpr('delighted');lastLine=-9;if(!line('run_glow',1800))line('run_gold',1800)}
        else{lastTre=(g.t-lastTre>8)?1:lastTre+1;(treN%5===0?SFXm:SFX)(treN%5===0?'run_treasure_5':'run_treasure_1',{vol:.6});if(!(treN%3===0&&line('run_treasure',1600)))say('*')}}
      if(e.type==='bump'){bumpN++;if(!silent)SFX('run_tumble_boop',{gap:400,vol:.5})}
      if(e.type==='saved'){if(!silent)SFX('run_tumble_boop',{gap:400,vol:.4});happy=.4;lastLine=-9;line('run_saved',1800)}
      if(e.type==='giggle')giggle();
      if(e.type==='disguise'){giggle();react('excited')}
      if(e.type==='radar')SFX('slyte_radar_ears_twinkle',{pan:1,vol:.5,gap:300});
      if(e.type==='chime')SFX('whimber_radar_hearing_chime',{pan:0,vol:.4,rate:1+(320-e.y)/900,gap:300});
      if(e.type==='cue'){const c=$('#rcue');if(c){c.classList.remove('on');void c.offsetWidth;c.classList.add('on')}}
      if(e.type==='end')finish()}
    if(!cheered&&!firstEver&&best0>0&&RunnerEngine.score(g)>best0){cheered=true;const hb=$('#g2best');if(hb)hb.classList.add('gold');happy=1.2;SFXm('run_finale',{vol:.7});react('excited');lastLine=-9;line('run_best',2200);
      gs.insertAdjacentHTML('beforeend',`<div class="runbest">${PI('✨')}<span>New best!</span>${PI('✨')}</div>`);setTimeout(()=>{const b=$('.runbest');if(b)b.remove()},2200);
      if(!fox)S.hillStars=Math.min(12,(S.hillStars||0)+1)}}
  function finish(){if(ended)return;ended=true;const m=RunnerEngine.score(g),n=RunnerEngine.haul(g);rs.runs++;v2Count('run',m,RunnerEngine.success(g));
    const r=bestPut('run',level,m,n);if(r.isBest&&m>=50)remember(`Our longest run was ${m} m`,'run_best');if(n>=5)remember(`We found ${n} ${tre}s in one run`,'run_haul');
    react('happy');setExpr('happy');if(T('Sweet-Dream Lullaby')&&evening)setTimeout(()=>{setExpr('sleepy');talk(B('yawn'),1800)},1500);
    talk(B(r.isBest&&!firstEver?'run_end_best':'run_end',{dist:m}),2400);if(window.Music)setTimeout(()=>Music.duck(false),10);
    const jarDrop=window.SongJar?SongJar.addNotes(Math.max(1,g.musical?g.notesCollected:n),(GG().titles||{}).run||'Dash'):{added:0,unlockedVoices:[]};
    const extraLine=g.musical?`${g.notesCollected} note${g.notesCollected===1?'':'s'}${g.bursts?' · '+g.bursts+' burst'+(g.bursts===1?'':'s'):''}`:`${n} ${tre}${n===1?'':'s'}`;
    const jamRes=window.SongJar&&SongJar.recordGameStats?SongJar.recordGameStats({dashBursts:g.bursts||0,dashBestDist:m}):{newlyUnlocked:[]};const runSong=g.musical&&runNotes.length>=4?{steps:runNotes.slice(0,24),bpm:108,fam:FID()}:null;setTimeout(()=>{stop();endCard({game:'run',unit:'m',score:m,was:r.was,best:Math.max(m,r.was),isBest:r.isBest&&!firstEver,firstEver,t0,extra:[extraLine],jarNotes:jarDrop.added,jarPhrase:runPhrase,jarVoices:jarDrop.unlockedVoices,jamUnlock:jamRes.next||null,runSong,onAgain:runGame})},700)}
  function stop(){alive=false;document.removeEventListener('keydown',key);document.removeEventListener('keyup',keyup);if(pxOff){if(PX.fit)removeEventListener('resize',PX.fit);document.getElementById('screen').style.overflow=pxOff[0];document.getElementById('app').style.overflow=pxOff[1];pxOff=null}}
  const down=e=>{if(e.target.closest&&e.target.closest('.top'))return;RunnerEngine.press(g);const h=$('#rhint');if(h&&rs.runs===0)h.classList.add('off')},up=()=>RunnerEngine.release(g);
  gs.addEventListener('pointerdown',down);['pointerup','pointercancel','pointerleave'].forEach(n=>gs.addEventListener(n,up));
  function key(e){if(!document.getElementById('rc')){stop();return}const k=e.key.toLowerCase();if((k===' '||k==='enter'||k==='a'||k==='z')&&!e.repeat){RunnerEngine.press(g);e.preventDefault()}}
  function keyup(e){const k=e.key.toLowerCase();if(k===' '||k==='enter'||k==='a'||k==='z')RunnerEngine.release(g)}
  document.addEventListener('keydown',key);document.addEventListener('keyup',keyup);
  $('#quit').onclick=()=>{if(ended){stop();return endGame(true)}finish()};
  window.__run=g;window.__runFinish=finish;window.__runHandle=handle;
  lastLine=-9;line('run_start',2400);requestAnimationFrame(t=>{last=t;tick(t)});
gameExplainer('run');}
// ---------- Farewell arc (echo/farewell/farewell_arc.md v0.2, Cole's defaults) ----------
// active -> almost_ready (Ready rule, spec §5.7) -> [grace: 3 session-days] -> walking -> ceremony (C0-C10, step saved) -> released
const FWC=()=>Object.assign({glanceFromBond:140,restlessBond:440,readyBond:500,readyDays:7,readySessionDays:6,altDay:14,altBond:350,almostMin:2,almostMax:3,
  graceDays:C.graceDays||3,longAbsenceDays:14,calmAfterMs:60000,lineMs:0,thanksWindowMs:5000},C.farewell||{});
function fw(){return S.fw=S.fw||{state:'active',almostDays:[],graceDays:[],list:[],step:null}}
function fwToday(){return new Date(now()).toDateString()}
// glow v1.1 §3: bond -> aura level 1..4 (needs_v2 tiers), 5 only when Ready / release path. Never dims (S.glowMax).
function glowLevel(){if(!S)return 1;let rd=false;try{rd=!!(S.released||S.releasePath||fwReady())}catch(e){}return PIXEL.glowLevel(S.bond,rd)}
function glowNow(){if(!S)return 1;const l=glowLevel(),m=S.glowMax||0;if(l>m){if(m)sess.swell=now();S.glowMax=l}return S.glowMax}
function glowSync(){const px=document.querySelector('#cr .px-echo');if(px&&!px.dataset.light)px.dataset.glow=glowNow()}
function fwReady(){const c=FWC(),d=(now()-(S.met||now()))/864e5;if(fw().grandfather&&S.bond>=c.readyBond)return true;
  return (S.bond>=c.readyBond&&d>=c.readyDays&&(S.days||1)>=c.readySessionDays)||(d>=c.altDay&&S.bond>=c.altBond)}
function fwShowPath(){return ['almost_ready','grace','walking'].includes(fw().state)}
function fwLib(k){return (Dialogue.lib&&Dialogue.lib.barks[k])||[]}
function fwUI(k,i){const l=fwLib(k)[i||0];return l?Dialogue.fill(l.text):''}
function fwLine(k,i,extra){const l=fwLib(k)[i];return l?{text:Dialogue.fill(l.text,extra),expr:l.expr||'happy',react:l.react}:B(k,extra)}
function fwPickDone(k){const L=fwLib(k),done=fw().list.length&&fw().list.every(x=>x.done);const i=L.findIndex(l=>done?!!l.cond:!l.cond);return fwLine(k,Math.max(0,i))}
// migrate saves from the old release flow (wall-clock grace, bond-only Ready, a half-done walk)
function fwMigrate(){if(!S||!S.kind||S.released||S.fw)return;const f=fw();
  if(S.graceUntil){const start=S.graceUntil-(C.graceDays||3)*864e5,used=Math.max(0,Math.min(FWC().graceDays,Math.floor((now()-start)/864e5)));
    f.state='grace';f.askedDay='migrated';f.graceDays=Array.from({length:used},(_,i)=>'migrated-'+i);f.list=fwBuildList();delete S.graceUntil}
  else if(S.releasePath){f.state='walking';f.list=fwBuildList();S.releasePath=null}
  else if(S.badges.includes('ready'))f.grandfather=1;   // already Ready under the old rule: the almost-ready news plays at the next calm moment
  save()}
// session-days: called once per new session (home(true))
function fwSession(){const f=fw(),t=fwToday();if(f.paused)return;
  if(f.state==='almost_ready'&&!f.almostDays.includes(t))f.almostDays.push(t);
  if(f.state==='grace'&&t!==f.askedDay&&!f.graceDays.includes(t)){f.graceDays.push(t);if(f.graceDays.length>FWC().graceDays){f.state='walking';f.walkDay=t}}
  save()}
function fwGreet(){const f=fw(),t=fwToday();
  if(f.state==='almost_ready'){talk(B('almost_hello'));return true}
  if(f.state==='grace'){if(f.graceDays.length===FWC().graceDays&&f.lastDay!==t){f.lastDay=t;save();talk(B('last_day'))}else talk(B('grace_hello'));return true}
  return false}
function fwBuildList(){const fox=FWALK(),gc=Object.assign({},S.gameCounts||{});if(gc.builder)gc.dig=(gc.dig||0)+gc.builder;const top=Object.keys(gc).filter(k=>['pairs','dig','run','catch','stack'].includes(k)).sort((a,b)=>gc[b]-gc[a])[0]||'pairs';
  const GN=GG().titles;
  (S.vars=S.vars||{}).listGame=GN[top];const cb=Object.values(S.cbCount||{}).reduce((a,b)=>a+b,0);
  return [{id:top==='dig'?'place':top==='run'?'trail':'play',game:top,done:false},{id:'food',done:false},{id:(S.sits||0)>cb?'cozy':'memory',done:false}]}
const FW_ITEM={play:0,food:1,place:2,trail:3,memory:4,cozy:5};
function fwTick(id,game){const f=fw();if(!fwShowPath())return;const it=f.list.find(x=>x.id===id||(game&&x.game===game&&['play','place','trail'].includes(x.id)));if(!it||it.done)return;
  it.done=true;save();const all=f.list.every(x=>x.done);
  setTimeout(()=>{if(document.getElementById('feed'))talk(B(all?'list_complete':'list_'+it.id+'_done'),3200)},1600)}
function fwListIcon(it){return it.id==='food'?PI(S.g.fav.split(' ')[0]):PI({play:'🎲',place:'🏡',trail:'🍃',memory:'📖',cozy:'🌙'}[it.id])}
function fwListGo(it){
  if(['play','place','trail'].includes(it.id)){const g=it.game||'pairs';return g==='dig'?linesGame():g==='run'?runGame():g==='catch'?catchGame():g==='stack'?stackGame():memoryGame()}
  if(it.id==='food')return fwShareSnack();
  if(it.id==='memory'){fwTick('memory');return book('us')}
  if(it.id==='cozy'){if(asleep())return;return sitTogether()}
}
// Cohesion P4: the farewell snack is shared right away, even when the Echo is full, with a warm reaction; the list item is checked off
function fwShareSnack(){if(asleep())return;
  const L=foodList(),fav=L.find(f=>foodTaste(f)==='favorite');
  if(!fav){feed();return}
  const tier='favorite',T=FOODS.tiers[tier],lbl=foodLabel(fav),first=!S.foods.includes(lbl);sess.feeds++;
  S.needs.food=clamp(S.needs.food+T.food);if(first)S.foods.push(lbl);tasteNote(lbl);(S.foodTiers=S.foodTiers||{})[lbl]=tier;
  addBond(0,false,'feedFav');SFX('care_feed_eat');fwTick('food');save();
  if(!(S.memTags||[]).includes('favfood'))remember(`You found my favorite food: ${lbl}`,'favfood');
  const line=()=>{if(document.getElementById('feed'))talk(B('fed_fav'))};
  if(window.Alive&&Alive.food)Alive.food(fav,tier,()=>{line();maybeChat()});else{hop();setExpr('eating');line()}}
function fwList(){const f=fw(),fox=FWALK();
  const d=full(`<div class="mcard fwlist"><div class="mtop">${PI('📜')}<span class="mt">${fwUI('ui_list_title')}</span></div>
    ${f.list.map((it,i)=>`${it.done?`<div class="fwrow done">`:`<button type="button" class="fwrow todo" data-i="${i}" data-fw="${it.id}">`}${fwListIcon(it)}<span>${fwUI('ui_list_items',FW_ITEM[it.id])}</span>${it.done?`<i class="fwstamp" style="background-image:url(px/i_stamp_${fox?'paw':'feather'}.png)"></i>`:''}${it.done?'</div>':`<i class="fwgo" aria-hidden="true">▶</i></button>`}`).join('')}
    <p class="mline">${B('list_nudge').text}</p><button class="btn" id="fwx">Okay!</button></div>`);d.style.zIndex=95;d.classList.add('milestone');
  d.querySelector('#fwx').onclick=()=>d.remove();
  // Cohesion P4: every unfinished row is a soft tappable button that starts its own activity
  d.querySelectorAll('.fwrow.todo').forEach(b=>b.onclick=()=>{const it=f.list[+b.dataset.i];if(!it||it.done)return;d.remove();SFX('ui_tap');fwListGo(it)});
  return d}
function fwStarLevel(){const s=S.bondShown||PIXEL.stageFromBond(S.bond);return s>=5?3:s>=4?2:s>=3?1:0}
function fwStarXY(){return FWALK()?[118,108]:[104,105]}   // Slyte: low over the meadow's edge; Whimber: its star low over the far trees (phone (104,162) bg)
function fwStarHTML(lvl,id){if(!lvl)return '';const [x,y]=fwStarXY();return `<button class="fwstar l${lvl}" id="${id||'fwstar'}" aria-label="${S.g.name}'s home song" style="left:${x-6}px;top:${y-6}px;background-image:url(px/fw/hum.png)"></button>`}
function fwTrailHTML(n){if(FWALK())return '';const [sx,sy]=fwStarXY(),ax=58,ay=150;let o='';
  for(let i=1;i<=Math.min(6,n);i++){const t=i/7,x=Math.round(ax+(sx-ax)*t),y=Math.round(ay+(sy-ay)*t-18*Math.sin(Math.PI*t));o+=`<i class="fwtr${i%2?'':' b'}" style="left:${x-2}px;top:${y-4}px"></i>`}return o}
function fwHomeBits(){   // home star + path / star trail for the Home scene
  const f=fw(),outdoor=!(!FWALK()&&curScene().id==='library');let h='';
  if(outdoor)h+=fwStarHTML(fwStarLevel());
  if(fwShowPath()){const n=f.state==='almost_ready'?Math.max(1,f.almostDays.length):f.state==='grace'?3+f.graceDays.length:6;
    if(FWALK())h+=`<button class="pxpath" id="path" aria-label="Singing path" style="background-image:url(px/path_${Math.min(3,n)}.png)"></button>`;
    else if(outdoor)h+=`<div class="fwtrail">${fwTrailHTML(n*(f.state==='almost_ready'?1:2))}</div>`}
  return h}
// calm moments (after a care action): the almost-ready news, the ask, the Echo-led walking / flying day
function fwCalm(){const f=fw(),c=FWC(),n=S.needs;sess.t0=sess.t0||now();if(f.paused)return false;   // grown-up: "Let {name} stay a while" (§10, decision 8)
  if(sess.welcomeBack||sess.fwBusy||!document.getElementById('feed')||document.querySelector('.full,.book,.bondup'))return false;
  if(Math.min(n.food,n.play,n.rest,n.comfort)<40||now()-sess.t0<c.calmAfterMs||tod()==='night'||(S.napUntil||0)>now())return false;
  if(f.state==='active'&&fwReady()){if(bondTarget()>(S.bondShown||1))return false;   // bond-up 5 plays first (on Home)
    sess.fwBusy=1;f.state='almost_ready';f.readyAt=now();f.almostDays=[fwToday()];f.list=fwBuildList();if(!S.badges.includes('ready'))S.badges.push('ready');S.stickers.push('Ready for the wild');save();
    setTimeout(()=>runConv(FUI().conversations.almost_ready,()=>{sess.fwBusy=0;home();setTimeout(fwList,300)}),1200);return true}
  if(f.state==='almost_ready'&&!sess.asked){const k=f.almostDays.length,done=f.list.filter(x=>x.done).length;
    if(k>=c.almostMax||(k>=c.almostMin&&done>=2)){sess.asked=1;setTimeout(()=>fwAsk(),1200);return true}}
  if(f.state==='walking'&&!sess.walkOffered){sess.walkOffered=1;setTimeout(()=>fwTimeToGo(),1200);return true}
  return false}
function fwAsk(){if(!document.getElementById('feed'))return;const f=fw();f.askedAt=now();save();talk(fwPickDone('ask_ready'),600000);
  choices([['🌲',fwUI('ui_choice_ask',0),null],['🤗',fwUI('ui_choice_ask',1),null]],i=>{
    if(i===0)return fwCeremony('echo_asked_go');
    f.state='grace';f.askedDay=fwToday();f.graceDays=[];f.answer='not_yet';save();talk(B('stay_more'))})}
function fwTimeToGo(){if(!document.getElementById('feed'))return;const f=fw();talk(B('time_to_go'),600000);
  const opts=[['🌲',fwUI('ui_choice_time',0),null],['🤗',fwUI('ui_choice_time',1),null]];if(f.oneMoreGameUsed!==fwToday())opts.push(['🎲',fwUI('ui_choice_time',2),null]);
  choices(opts,i=>{if(i===0)return fwCeremony('grace_ended');
    if(i===1){hop();talk(B('hug_more'),2600);return setTimeout(fwTimeToGo,2700)}
    f.oneMoreGameUsed=fwToday();sess.afterOneMore=1;save();talk(B('one_more_game'),2400);setTimeout(play,1200)})}
function fwStartByChild(){const f=fw();
  if(f.state==='almost_ready'&&f.almostDays.length<=1&&!sess.tapEarly){sess.tapEarly=1;talk(B('path_tap_early'),3000)}
  setTimeout(()=>choices([['🌲',fwUI('ui_choice_ask',0),null],['🤗',fwUI('ui_choice_ask',1),null]],i=>{if(i===0)fwCeremony('child')}),sess.tapEarly===1?1500:0);if(sess.tapEarly===1)sess.tapEarly=2}
// ---- the ceremony: the fox walks to the meadow's edge; Whimber sits on the twilight branch; then the Echo sings and dissolves into notes (C2) ----
function fwSay(l){return new Promise(res=>{if(!$('#b'))return res();if(typeof l==='string')l={text:l};talk(l,600000);const ms=FWC().lineMs||Math.max(2600,l.text.length*62);
  const sc=$('#sc');let done=false;const fin=()=>{if(done)return;done=true;clearTimeout(t);sc&&sc.removeEventListener('click',fin);res()};const t=setTimeout(fin,ms);setTimeout(()=>sc&&sc.addEventListener('click',fin),350)})}
function fwChoose(list){return new Promise(res=>choices(list.map(x=>[x[0],x[1],null]),res))}
const fwWait=ms=>new Promise(r=>setTimeout(r,ms));
function fwBg(id,v){const sc=$('#sc');if(sc)sc.style.background=`url(${SCART(id,v)}) center bottom/180px 320px no-repeat`}
function fwMoveTo(x,y,ms){const c=$('#cr');if(!c)return fwWait(0);return new Promise(res=>{const L0=parseFloat(c.style.left)||90,B0=parseFloat(c.style.bottom)||64,n=Math.max(1,Math.round(ms/83));let i=0;
  const t=setInterval(()=>{i++;const k=i/n;c.style.left=Math.round(L0+(x-L0)*k)+'px';c.style.bottom=Math.round(B0+(y-B0)*k)+'px';if(i>=n){clearInterval(t);res()}},83)})}
function fwStep(n){const f=fw();f.step=n;save()}
function fwCeremony(path,resume){
  if(resume||!S.fwShared||sess.fwSharedOk)return fwCeremony0(path,resume);
  const d=full(`<div class="mcard fwshared"><p>${fwUI('ui_sibling_card',0)}</p><div class="row"><button class="btn" id="fsy">${fwUI('ui_sibling_card',1)}</button><button class="btn" id="fsn">${fwUI('ui_sibling_card',2)}</button></div></div>`);
  d.querySelector('#fsy').onclick=()=>{d.remove();sess.fwSharedOk=1;fwCeremony0(path)};
  d.querySelector('#fsn').onclick=()=>{d.remove();home()}}      // back Home; no grace day used
async function fwCeremony0(path,resume){
  const f=fw(),fox=FWALK(),e=E();if(!resume){f.path=path;f.step=0;f.gift=null}f.state='ceremony';S.releasePath=f.path;save();
  try{lvStop();clearTimeout(LIVE.noticeT);clearInterval(LIVE.timer)}catch(x){}clearTimeout(ambT);if(window.Music)Music.home(S.kind);
  ov.innerHTML='';document.querySelectorAll('.full').forEach(x=>x.remove());
  h(`<div class="scene fwscene ${fox?'fox':'owl'}" id="sc"><div class="fwsky"></div>${fwStarHTML(fox?2:2,'fwstar')}<div class="fwtrail" id="fwtrail"></div>
    <div class="creature" id="cr" style="left:90px;bottom:${fox?64:130}px">${svg(S.kind,S.g,'happy')}</div>${fox?'<div class="fwgrass"></div>':''}<div class="fwglow" id="fwglow"></div><div class="bubble" id="b" style="display:none"></div></div>`);
  const px=$('#cr .px-echo');if(px)px.dataset.stage=4;   // bonded until the departure; stage 5 plays as the release event
  const star=l=>{const s=$('#fwstar');if(s){s.className='fwstar l'+l}};
  const mems=Postcards.memories(S.memories).slice(-3);
  if(fox)fwBg(resume?'meadow':scHome().id,resume?'twi':'day');else fwBg('branch','twi');   // Whimber: the branch's warm twilight, whatever the clock says
  if(resume&&f.step>=1){if(!fox)await fwMoveTo(58,130,400);await fwSay(B('resume_edge'))}
  else{
    // C0 start
    await fwSay(B('walk_start'));fwStep(1);
    // C1 walk (Slyte: three cuts home -> meadow -> edge, trotting) / along the branch (Whimber: each memory lights a star)
    if(fox){const c=$('#cr');c.classList.add('pxwalk');await fwSay(fwPickDone('walk_list'));const sc=$('#sc');sc.classList.add('fwcut');fwBg('meadow','day');await fwWait(350);sc.classList.remove('fwcut');
      for(const m of mems.slice(0,2))await fwSay(B('walk_memory',{memory:m}));sc.classList.add('fwcut');fwBg('meadow','twi');await fwWait(350);sc.classList.remove('fwcut');c.classList.remove('pxwalk')}
    else{await fwMoveTo(74,130,700);await fwSay(fwPickDone('walk_list'));let k=0;
      for(const m of mems){k++;$('#fwtrail').innerHTML=fwTrailHTML(k*2);await fwSay(B('walk_memory',{memory:m}))}await fwMoveTo(58,130,600)}
    fwStep(2);
    // C2 arrive
    star(3);await fwSay(B('edge_arrive'));fwStep(3)}
  // C3 setup callback, chest glow x3
  const gl=$('#fwglow'),pe0=$('#cr .px-echo'),sc0=$('#sc');if(gl&&pe0&&sc0){const R=sc0.getBoundingClientRect(),z=R.width/180||1,r=pe0.getBoundingClientRect();gl.style.left=Math.round((r.left-R.left)/z+18)+'px';gl.style.top=Math.round((r.top-R.top)/z+22)+'px';gl.style.bottom='auto'}   // C v1.1: the hum sits on the Echo's chest (sprite px 24,28), wherever it stands
  if(gl){gl.classList.add('on');setTimeout(()=>gl.classList.remove('on'),1600)}
  star(3);await fwSay(fwLine('edge_explain',0));await fwSay(fwLine('edge_explain',1));fwStep(4);
  // C4 gift: the child gives
  if(!f.gift){await fwSay(B('gift_ask'));const fav=S.g.fav.split(' ');
    const opts=[['💎',S.treasures[0]||e.treasure],[fav[0],fav.slice(1).join(' ')],FUI().gift?[FUI().gift.emoji,FUI().gift.name]:fox?['🌸','a flower']:['🪨','a smooth pebble']];   // manifest ui.gift first: cats walk like the fox
    const i=await fwChoose(opts);f.gift=opts[i][1];S.gift=f.gift;save();hop()}
  await fwSay(B('gift_got',{gift:f.gift}));fwStep(5);
  // C5 gift: the Echo gives its keepsake (tap to keep)
  await fwSay(fwLine('keepsake_give',0));
  await new Promise(res=>{const sc=$('#sc'),b=document.createElement('button');const K=FUI().keepsake;b.className='fwkeep glim'+(K.frames===4?' g4':'');b.id='fwkeep';b.setAttribute('aria-label',fwUI('ui_keepsake',K.index));   // manifest ui.keepsake {type, art, hint, emoji, index}
    b.style.backgroundImage=`url(${K.art})`;sc.appendChild(b);ov.innerHTML=`<div class="choices"><div class="hint">Tap the ${K.hint} to keep it</div></div>`;
    b.onclick=()=>{ov.innerHTML='';S.keepsake={type:K.type,name:fwUI('ui_keepsake',K.index),day:S.days};SFX('care_pet_sparkle');save();b.classList.add('kept');res()}});
  await fwSay(fwLine('keepsake_give',1));fwStep(6);
  // C6 thank-you, both ways (a second, different goodbye within 5 s plays two_goodbyes)
  await fwSay(fwLine('thanks',0));await fwSay(fwLine('thanks',1));
  const TH=[['🤗',fwUI('ui_choice_thanks',0),'thanks_hug'],['👋',fwUI('ui_choice_thanks',1),'thanks_wave'],['👃',fwUI('ui_choice_thanks',2),'thanks_nose'],['❤️',fwUI('ui_choice_thanks',3),'thanks_words']];
  const t1=await fwChoose(TH);hop();await fwSay(B(TH[t1][2]));
  const rest=TH.filter((_,i)=>i!==t1);const t2=await Promise.race([fwChoose(rest),fwWait(FWC().thanksWindowMs).then(()=>-1)]);ov.innerHTML='';
  if(t2>=0){hop();await fwSay(B(rest[t2][2]));await fwSay(B('two_goodbyes'))}fwStep(7);
  // C7 what comes next: postcards explained before leaving
  const pv=document.createElement('div');pv.className='fwpost';pv.innerHTML=`<i style="background-image:url(px/i_postcard.png)"></i><i style="background-image:url(px/i_mail_closed.png)"></i>`;$('#sc').appendChild(pv);
  for(let i=0;i<4;i++)await fwSay(fwLine('next_postcards',i));
  const n=await fwChoose([['♪',fwUI('ui_choice_next',0)],['✉️',fwUI('ui_choice_next',1)],['🤗',fwUI('ui_choice_next',2)]]);
  if(n===1)await fwSay(B('write_a_lot'));if(n===2){hop();await fwSay(B('hug_more'))}pv.remove();fwStep(8);
  // C8 farewell + trust gesture
  react('pet');await fwSay(B('farewell'));
  // C9 departure: counts as done from here (S.released), so a closed app shows the closure next time
  fwStep(9);fwRelease();
  const c=$('#cr'),pxe=$('#cr .px-echo');
  if(window.MusicFX&&MusicFX.ok(FID())){   // Batch D A9: never requires a tap; no retry, no score
    await fwSay(B('look_sing'));const L0=parseFloat(c.style.left)||90,B0=parseFloat(c.style.bottom)||64;if(fox)c.classList.add('pxwalk');
    await MusicFX.playoff({fam:FID(),tapEl:$('#sc'),noteEl:pxe||c,zoom:1,onNote:i=>{const k=(i+1)/4;if(fox)fwMoveTo(Math.round(L0+(150-L0)*k),Math.round(B0+(58-B0)*k),330);else hop()}});
    c.classList.remove('pxwalk');if(!fox)react('excited');c.classList.add('fwback');await fwSay(B('look_back'));c.classList.remove('fwback')}
  else if(fox){c.classList.add('pxwalk');await fwMoveTo(150,58,1600);c.classList.remove('pxwalk');c.classList.add('fwback');await fwSay(B('look_back'));c.classList.remove('fwback')}
  else{react('excited');c.classList.add('fwback');await fwSay(B('look_back'));c.classList.remove('fwback')}
  // Batch C2 (Cole art/audio v1): the Echo sings, then dissolves head-down into notes that drift off to the wild; its own goodbye melody plays once
  $('#b').style.display='none';
  const look=S.g.look,anim=Object.keys(FAMILIES.animals).find(k=>FAMILIES.animals[k].look===look)||FAMD().look_base;   // 'howling'/'wingsong' looks -> the family's base animal (fox / owl)
  // Cohesion P3 bookend: as the Echo dissolves into notes, "Our song" (the child's own tunes, full stage) plays; the goodbye melody only if it cannot
  const ours=ourSongPlay(5,{where:'farewell'});window.__fwOursong=ours?{stage:ours.stage,parts:ours.parts,ms:ours.ms}:null;
  if(!ours&&window.Music&&Music.once)Music.once((FAMD().music.goodbye||{})[anim]||'goodbye_'+anim);   // manifest music.goodbye
  await new Promise(res=>{if(!pxe||!window.NoteFX)return res();NoteFX.release({parent:$('#sc'),el:pxe,fam:FID(),
    to:fox?[200,150]:[196,40],seed:S.g.seed||1,lowfx:lowFx(),onDone:res})});
  await fwSay(B('last_call'));closure()}
function fwRelease(){const f=fw();S.released=now();f.state='released';S.postcards=[];S.checkins=buildCheckins();S.pcv=Postcards.VERSION;archiveEcho('farewell');save()}
function fwResumeCheck(){const f=S.fw;if(!f||S.released)return false;   // closed mid-ceremony before C9: resume at the edge / on the branch
  if(f.state==='ceremony'){fwCeremony(f.path,true);return true}return false}
function closure(){
  const g=S.g,f=fw();if(!S.released)fwRelease();f.step=9;save();ov.innerHTML='';
  const d=full(`<div class="mcard closure"><div class="mtop">${PIXEL.icon('note')}<span class="mt">${g.name} is home</span>${PIXEL.icon('note')}</div><div class="cnote">${PIXEL.icon('note')}</div><p class="mline">${fwUI('ui_closure',0)}</p><p class="mline">${fwUI('ui_closure',1)}</p><p class="mline">${PI('✉️')} ${fwUI('ui_closure',2)}</p><div id="cont" style="height:24px"></div></div>`);d.classList.add('milestone');
  setTimeout(()=>{d.querySelector('#cont').innerHTML='<button class="btn">Continue</button>';d.querySelector('button').onclick=()=>{d.remove();f.closed=1;save();feelings()}},FWC().lineMs?600:5000);
}
function feelings(){
  const f=[['😊','Happy'],['😌','Proud'],['😢','Sad'],['😮','Surprised'],['🙂','Okay']],sel=new Set();
  // nothing chosen here is saved (privacy rule); the screen only answers in the moment
  const d=full(`<div class="mcard feel"><div class="mtop"><span class="mt">How do you feel?</span></div><p class="mline">You can pick more than one.</p><div class="fgrid">${f.map((x,i)=>`<button class="btn" data-i="${i}">${PI(x[0])}<span class="lbl">${x[1]}</span></button>`).join('')}</div><button class="btn" id="ok">Done</button></div>`);d.classList.add('milestone');
  d.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const i=+b.dataset.i;sel.has(i)?sel.delete(i):sel.add(i);b.classList.toggle('sel');say(f[i][1])});
  d.querySelector('#ok').onclick=()=>{d.remove();const d2=full(`<div class="mcard"><div class="mtop">${PI('❤️')}</div><p class="mline">It's okay to feel more than one thing.</p><button class="btn">${PI('📖')}<span class="lbl">Memory Book</span></button></div>`);d2.classList.add('milestone');say("It's okay to feel more than one thing.");d2.querySelector('button').onclick=()=>{d2.remove();afterHome();book()}};
}
function buildCheckins(){ // Echo_Postcards.docx v0.5: six postcards (days 1, 3, 7, 14, 30, 60)
  const ch=String(S.child||'').trim();const named=!!(ch&&((S.vars&&S.vars.child_named)||ch.toLowerCase()!=='friend'));
  return Postcards.build({kind:S.kind,child:ch||'friend',named,name:S.g&&S.g.name,gift:S.gift,memories:S.memories,constellation:(S.constellations||[])[0]})}
// migrate a v0.3 check-in schedule (postcards, notes, signs) to the v0.5 postcards; keep how far the child has got
function migrateCheckins(){if(!S||!S.released||S.pcv===Postcards.VERSION)return;const old=S.checkins||[];
  const upTo=Math.max(0,...old.filter(k=>k.delivered).map(k=>k.day));S.checkins=buildCheckins();S.checkins.forEach(k=>{if(k.day<=upTo)k.delivered=true});
  S.postcards=S.checkins.filter(k=>k.delivered).map(k=>`<b>Day +${k.day} · postcard</b><br>${k.text}`);S.pcv=Postcards.VERSION;save()}
function deliverCheckins(){
  const sleep1=(()=>{const d=new Date(S.released);d.setDate(d.getDate()+1);d.setHours(4,0,0,0);return d.getTime()})();   // farewell arc §7: postcard 1 after one sleep (next day, after 04:00)
  const due=(S.checkins||[]).filter(k=>!k.delivered&&(k.day===1?sleep1<=now():S.released+k.day*864e5<=now()));
  if(!due.length||S.lastCheckinDate===new Date(now()).toDateString())return null;
  due.forEach(k=>k.delivered=true);S.lastCheckinDate=new Date(now()).toDateString();
  S.postcards=S.checkins.filter(k=>k.delivered).map(k=>`<b>Day +${k.day} · ${k.type==='sign'?'small sign':k.type}</b><br>${k.text}`);save();return due[due.length-1];
}
function pcScene(k,i){return k.scene||FUI().postcardScene}
function postcardHTML(k,i,mini,pe){const pk=pe?(pe.kind||S.kind):S.kind,e=pe?(CR[pk]||E()):E(),g=pe?(pe.g||{name:pe.name}):S.g,scene=pcScene(k,i),tok=(pe?FUI(pk):FUI()).tokenEmoji||(e.token==='leaf'?'🍃':'🪶');
  const front=k.type==='postcard'?`<div class="pcfront" style="background-image:url(px/pc_${scene}.png)"><div class="pcecho pose-${k.pose||'tall'}">${svg(pk,g,'happy')}</div><i class="pcstamp">${PI(tok)}</i>${window.MusicFX?MusicFX.stampHTML(FID(pk),scene):''}</div>`
    :k.type==='sign'?`<div class="pcfront sign" style="background-image:url(px/pc_${scene}.png)"><i class="pcsign">${PI(e.sign.split(' ')[0])}</i></div>`
    :`<div class="pcfront note"><i class="pcstamp">${PI('✉️')}</i><span>a note from ${g.name}</span></div>`;
  return `<div class="pcard${mini?' mini':''}">${front}<div class="pcback"><b>Day +${k.day} · ${k.type==='sign'?'small sign':k.type}</b><p>${k.text}</p></div></div>`}
function afterHome(){
  const e=E(),g=S.g;ov.innerHTML='';const fresh=deliverCheckins(),sign=fresh&&fresh.type==='sign',days=Math.floor((now()-S.released)/864e5),ic=e.sign.split(' ')[0];
  const fox=FWALK(),ks=S.keepsake,cap=fwUI(days<1&&!(S.checkins||[]).some(k=>k.delivered)?'ui_after_day0':'ui_after_later');
  h(`<div class="top"><b>${FUI().afterTitle||(fox?'The meadow':'Our branch')}</b><button class="btn small ico" id="book" aria-label="Memory Book">${PI('📖')}</button></div><div class="scene ${e.bg} after pxscene" style="background:url(${fox?SCART('meadow','day'):'px/scenes/branch_twi.png'}) center bottom/180px 320px no-repeat !important"><div class="bubble">${cap}${fresh?(sign?' Something was left here… tap it!':' There\'s something in the mailbox!'):''}</div>
  ${fwStarHTML(3,'fwstar')}${ks?(K=>`<div class="fwkeep after${fresh?' glim':''}${K.frames===4?' g4':''}" aria-label="${ks.name}" style="background-image:url(${K.art||'px/fw/'+ks.type+'.png'})"></div>`)(FUI().keepsake&&FUI().keepsake.type===ks.type?FUI().keepsake:{}):''}
  ${fresh&&!sign?`<button class="spot mailbox full" id="mail" aria-label="Open postcard">${PI('📬')}</button>`:''}
  ${sign?`<button class="spot signspot" id="sign" aria-label="Something left for you">${PI(ic)}</button>`:''}</div>
  <div class="dock two"><button class="btn" id="bookdock">${PI('📖')}<span class="lbl">Memory Book</span></button><button class="btn" id="again">${PI('🌿')}<span class="lbl">New Echo</span></button></div>`);
  const i=(S.checkins||[]).filter(k=>k.delivered).length-1;
  const show=()=>{const d=full(`<div class="pcwrap">${postcardHTML(fresh,i)}<button class="btn">${PI('📖')}<span class="lbl">Keep it in my Memory Book</span></button></div>`);d.classList.add('milestone');say(fresh.text);d.querySelector('button').onclick=()=>{d.remove();const m=$('#mail');if(m)m.remove()}};
  $('#book').onclick=book;$('#bookdock').onclick=book;if($('#mail'))$('#mail').onclick=show;if(sign)$('#sign').onclick=()=>{$('#sign').remove();show()};
  $('#again').onclick=()=>{const d=full(`<div class="mcard newecho" role="dialog" aria-label="Meet a new Echo?"><div class="mtop">${PI('🌿')}<span class="mt">Meet a new Echo?</span></div><p class="mline">Your songs, games, and Memory Book stay with you.</p><button class="btn" id="neno">Not yet</button><button class="btn" id="neyes">${PI('🌿')}<span class="lbl">Meet a new Echo</span></button></div>`);
    d.querySelector('#neno').onclick=()=>{SFX('ui_back');d.remove()};
    d.querySelector('#neyes').onclick=()=>{d.remove();archiveEcho('farewell');S.setupDone=0;S.origin={};save();if(localStorage.getItem('echo-nosetup'))return discover();orSeen()}};
}
window.addEventListener('visibilitychange',()=>{if(document.hidden)save();else if(S&&S.last&&now()-S.last>10*60e3){sess={feeds:0,games:0,naps:0,chats:0};simulate();save();if(!S.released)home(true)}});
window.__echo={get state(){return S},afterHome:()=>afterHome(),ourSong:(st,f)=>ourSongPlan(st,f),ourSongPlay:(st,o)=>ourSongPlay(st,o),ourSongStage:()=>ourSongStage(),gameOpen:k=>gameOpen(k),returning:()=>returningChild(),openSongJar:()=>openSongJar(),songJar:()=>window.SongJar,openJamPad:inst=>jamPadGame(inst),jamPad:()=>window.JamPad,endCard:o=>endCard(o),soundBench:()=>soundBench(),devTools:()=>dev(),orFill:(t,x)=>orFill(t,x),orInvite:()=>orInvite(),chipLift:()=>chipLift(),choices:(l,cb,o)=>choices(l,cb,o),sessGames:()=>sess.games,funOnly:()=>funOnly(),bubSync:()=>bubSync(),lvPlace:(x,y)=>lvPlace(x,y),wakeUp:()=>wakeUp(document.querySelector('#cr .px-echo')),affPick:()=>affPick(S,C.affection,Math.random),affDo:id=>affDo(id),homeIn:i=>homeIn(i),denTwitch:()=>denTwitch(),twMigrate:s=>twClearingMigrate(s),lvMove:(t,f)=>lvMove(t,null,f),lvPos:()=>LIVE.pos,homeTap:()=>homeTap(),glow:()=>glowNow(),glowLevel:()=>glowLevel(),glowSync:()=>glowSync(),toast:t=>toast(t),tip:t=>tip(t),meters:()=>NeedsV2.meter(S.needs),led:()=>{const g=glowNow(),px=PIXEL.variant(S.g&&S.g.seed,SPR(),S.g&&S.g.pal).pal,A=PIXEL.AURA,sw=sess.swell&&now()-sess.swell<2000;return NeedsV2.led(S.needs,{glow:g,echoHex:A&&A.roles[px]?A.roles[px].glow:'#FFD27A',swell:!!sw})},simulate:()=>simulate(),sess:()=>sess,leaveScreen:()=>leaveScreen(),holiday:on=>holidaySet(on),setState:x=>{S=x},orDeclines:()=>orDeclines(),hash:x=>obHash(x),band:()=>tod(),talk:(t,ms)=>talk(t,ms),hug:()=>hug(),foodTaste:f=>foodTaste(f),foodMenu:()=>foodMenu(),feed:()=>feed(),runGame:()=>runGame(),games:()=>gamesFor().map(x=>x[1]),fw:{get s(){return fw()},calm:()=>fwCalm(),start:p=>fwCeremony(p),session:()=>fwSession()},milestone:id=>{mq.push({id});flushMilestones()},scene:{home:()=>scHome(),get cur(){return curScene().id},unlocked:()=>scUnlocked().map(s=>s.id),pick:()=>scPickSession(),picker:()=>scPicker()},living:{spot:wp=>lvSpot(wp),get st(){return LIVE.st},get pos(){return LIVE.pos},get act(){return LIVE.act},get log(){return LIVE.log},get foundAct(){return LIVE.foundAct},dbg:()=>({can:!!lvCanWander(),feed:!!document.getElementById('feed'),full:!!document.querySelector('.full,.book,.bondup'),ov:ov.innerHTML.trim().slice(0,60),b:($('#b')||{}).style&&$('#b').style.display,nap:S.napUntil>now(),next:LIVE.nextIdle-now(),timer:!!LIVE.timer,st:LIVE.st}),wander:()=>lvWander(),routine:b=>lvRoutine(b),found:()=>lvFound(),present:()=>lvPresent(),start:f=>lvStart(f),move:(to,f)=>lvMove(to,null,f)},home:g=>home(g),maybeBondUp:()=>maybeBondUp(),playBondUp:(a,b)=>playBondUp(a,b,false),trailGame:()=>trailGame(),connectGame:()=>connectGame(),gamesFor:()=>gamesFor().map(x=>x[1]),migrateCheckins:()=>migrateCheckins(),buildCheckins:()=>buildCheckins(),pairsLevel:()=>pairsLevel(),levels:()=>({pairs:pairsLevel(),dig:digLevel(),run:runLevel(),catch:v2Level('catch','catchLevel'),stack:v2Level('stack','stackLevel')}),setBand:b=>{obSetBand(b);save()},pcSettings:()=>pcSettings(),memoryGame:()=>memoryGame(),catchGame:()=>catchGame(),stackGame:()=>stackGame(),obGlow:(fid,seed,pal,l,look,fluff)=>obGlow(fid,seed,pal,l,look,fluff),obGlowPaint:()=>obGlowPaint(),orFinish:(n,k)=>orFinish(n,k),genEcho:k=>genEcho(k),svg:(k,g,m)=>svg(k,g,m),fortLevel:()=>fortLevel(),linesGame:()=>linesGame(),initDialogue:()=>initDialogue(),runConv:(id,d)=>runConv(id,d),callbackLine:()=>callbackLine(),bark:(k)=>B(k),ml:()=>mlGet(),book:()=>book(),eib:m=>echoBackGame(m),wuRun:(m,d)=>wuRun(m,d||(()=>home())),wuOn:()=>wuOn(),wuLine:k=>wuLine(k),v2Params:gm=>v2Params(gm,'auto',()=>'standard')};
start();
})();
