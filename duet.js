// Duet with a Friend -> Spotlight Jam (Wave 5.1C helpers kept). A visiting Echo from another family hops in beside the child's Echo and trades little tunes.
// Two kinds of turn, shown by a small icon over the friend (never a "mode" word):
//   echo   (two matching notes): the friend plays a phrase; the child plays it back. Judged with EchoBack.matchTune, warmly: every answer is cheered.
//   finish (a note with a ? sparkle): the friend plays a question phrase that ends open (re, fa, ti or the top pad); the child plays ANY ending.
//          The friend sings the child's ending back, then both land together on a home note (the child's last note moved to the nearest do/mi/sol/la,
//          the friend a third away).
// A visit is 4 turns (echo, finish, echo, finish). No fail state, no scores. Pads = the child's exact Echo It Back pads (tier from the music level,
// plus switched-on Sparkle Notes), in the child's own family key and voice. Reuses the Echo It Back screen skeleton (.eib) and helpers (EchoBack.*).
// Optional hook: window.MusicSkill.duetFavor(kind, pool) -> a step to favour (Wave 5.1 adaptive pacing); absent = plain generator.
(function(W){'use strict';
const EB=W.EchoBack,D={title:'Duet with a Friend',TURNS:['echo','finish','echo','finish']};
const FAMS=['slyte','whimber','twitchel','cloverkin','tidelings','glimmerlings'];
const mod7=x=>((x%7)+7)%7;
const STABLE=x=>[0,2,4,5].includes(mod7(x));
const OPEN=x=>[1,3,6].includes(mod7(x));
const HARM_TOP={whimber:6,twitchel:9,cloverkin:9,tidelings:9,glimmerlings:9};   // same sample limits as the Echo It Back duet payoff
const harmOf=(fam,s)=>{const F6=W.FamilyMusic;if(F6)return F6.harmStep(fam,s,HARM_TOP[fam]==null?null:HARM_TOP[fam]);return s+2<=(HARM_TOP[fam]==null?99:HARM_TOP[fam])?s+2:s-2};   // Wave 6+: the family's own harmony interval
// ---------------------------------------------------------------- pure: phrase generator (seeded, scale-safe)
// pool: the child's pads windowed to <= 4 neighbouring pads around do
function poolOf(pads){pads=pads.slice().sort((a,b)=>a-b);const i0=Math.max(0,pads.indexOf(0)),w=Math.min(4,pads.length);
  const lo=Math.max(0,i0-w+1),hi=Math.min(i0,pads.length-w),ws=Math.max(lo,Math.min(hi,i0-Math.floor(w/2)));return pads.slice(ws,ws+w)}
function walk(pool,n,r,favor){const top=pool.length-1,cl=i=>Math.max(0,Math.min(top,i));
  const startPool=pool.map((s,i)=>[0,2,4].includes(mod7(s))?i:-1).filter(i=>i>=0);
  let i=r()<.8&&startPool.length?startPool[Math.floor(r()*startPool.length)]:Math.floor(r()*pool.length);
  const ix=[i];let lastLeap=0;
  for(let k=1;k<n;k++){const prev=ix[k-1];let j=null;
    if(lastLeap&&r()<.7){const b=prev-Math.sign(lastLeap);if(b>=0&&b<=top)j=b}   // after a leap, step back the other way
    if(j==null){const x=r();let d;
      if(x<.55)d=r()<.5?-1:1;else if(x<.63)d=0;else if(x<.85)d=r()<.5?-2:2;else if(x<.92)d=r()<.5?-3:3;else d=(r()<.5?-1:1)*4;
      j=prev+d;if(j<0||j>top)j=prev-d;j=cl(j);lastLeap=Math.abs(j-prev)>=2?j-prev:0}
    else lastLeap=0;
    if(favor!=null&&k<n-1&&r()<.5){const f=pool.indexOf(favor);if(f>=0&&Math.abs(f-prev)<=2)j=f}   // optional MusicSkill nudge, never on the cadence note
    ix.push(j)}
  return ix}
// kind: 'echo' | 'question'. Returns steps[]. prev = the previous phrase (never repeated back to back).
function phrase(pads,n,seed,kind,prev,favor){const pool=poolOf(pads),top=pool.length-1,pk=prev?prev.join(','):null,rng=EB._pure.rng;
  n=Math.max(3,Math.min(8,n|0));
  for(let t=0;t<32;t++){const r=rng((seed+t*0x9E3779B1)>>>0),o=walk(pool,n,r,favor).map(i=>pool[i]);
    if(kind==='question'){const opens=pool.filter(s=>OPEN(s)&&s!==0),c=opens.length?opens:pool.filter(s=>s!==0);
      if(!opens.length&&pool[top]!==0)o[n-1]=pool[top];   // no re/fa/ti on these pads: end on the top note (open)
      else if(c.length){const last=o[n-2];o[n-1]=c.slice().sort((a,b)=>Math.abs(a-last)-Math.abs(b-last)||(r()<.5?-1:1))[0]}}
    else{if(!STABLE(o[n-1])){const last=o[n-1],c=pool.filter(STABLE);if(c.length)o[n-1]=c.sort((a,b)=>Math.abs(a-last)-Math.abs(b-last)||Math.abs(a)-Math.abs(b))[0]}
      if(o[0]!==0&&r()<.5&&pool.includes(0))o[0]=0}
    if(new Set(o).size>4||o.every(x=>x===o[0])||o.join(',')===pk)continue;
    if(kind==='question'&&o[n-1]===0)continue;
    return o}
  const home=pool.filter(STABLE),op=pool.filter(s=>OPEN(s)&&s!==0),z=pool.includes(0)?0:pool[0];
  return kind==='question'?[z,pool[Math.min(top,1)],op.length?op[0]:pool[top]]:[z,pool[Math.min(top,2)],home.includes(0)?0:home.length?home[0]:z]}
// the "together" ending: the child's last note moved to the nearest home note, plus the friend a third away
function togetherEnd(fam,pads,last){const c=pads.filter(STABLE);const home=c.length?c.slice().sort((a,b)=>Math.abs(a-last)-Math.abs(b-last)||Math.abs(a)-Math.abs(b))[0]:0;return {home,harm:harmOf(fam,home)}}
const friendOf=(fam,seed)=>{const o=FAMS.filter(f=>f!==fam);return o[(seed>>>0)%o.length]};
// solo length in beats: 4 = 1 bar, 8 = 2 bars (default, the original Spotlight Jam trade), 16 = 4 bars.
// The guest Echo's riff and the child's solo are always the same length.
const LENS=[4,8,16],NOTES_FOR={4:4,8:8,16:16};
const nearestIn=(pool,s)=>{let i=0;pool.forEach((p,k)=>{if(Math.abs(p-s)<Math.abs(pool[i]-s))i=k});return i};
const stepIn=(pool,s,d)=>{const i=nearestIn(pool,s);let j=i+d;if(j<0||j>=pool.length)j=i-d;return pool[Math.max(0,Math.min(pool.length-1,j))]};
function landHome(pool,o){const n=o.length;if(!STABLE(o[n-1])){const last=o[n-1],c=pool.filter(STABLE);if(c.length)o[n-1]=c.slice().sort((a,b)=>Math.abs(a-last)-Math.abs(b-last)||Math.abs(a)-Math.abs(b))[0]}return o}
// opening riff (no child solo yet) of any length; the 2-bar default keeps the original 5-note phrase
function longPhrase(pads,n,seed,favor){const pool=poolOf(pads),r=EB._pure.rng(seed>>>0),o=walk(pool,n,r,favor).map(i=>pool[i]);
  landHome(pool,o);if(o[0]!==0&&r()<.5&&pool.includes(0))o[0]=0;return o}
// call and response: the guest answers the child's last solo across the whole riff.
// Each bar restates the child's opening idea with a playful change (echo, a step up, backwards, a step down), and the last note lands home.
function answerRiff(pads,child,n,seed,favor){const pool=pads.slice().sort((a,b)=>a-b),src=(child||[]).filter(s=>pool.includes(s));
  if(src.length<2)return longPhrase(pads,n,seed,favor);
  const motif=src.slice(0,Math.min(4,src.length)),out=[];let bar=0;
  while(out.length<n){const kind=bar%4;
    for(let k=0;k<motif.length&&out.length<n;k++){
      let s=motif[k];
      if(kind===1)s=stepIn(pool,motif[k],1);
      else if(kind===2)s=motif[motif.length-1-k];
      else if(kind===3)s=stepIn(pool,motif[k],-1);
      out.push(s)}
    bar++}
  landHome(pool,out);
  if(new Set(out).size===1&&pool.length>1)for(let i=1;i<n-1;i+=2)out[i]=stepIn(pool,out[i],1);
  return out}
// note starts, in beats from the riff start, spread across the whole riff and leaving the last half beat to ring
function riffBeats(n,beats){if(n<=1)return [0];const span=Math.max(.5,beats-.5);return Array.from({length:n},(_,i)=>i*span/n)}

// ---------------------------------------------------------------- Spotlight Jam screen
// A live trade-fours jam on the audio clock. The backing groove (soft kick / rim tap + warm bass in the family key) never stops.
// 4 rounds, each = Friend's Riff (2 bars, spotlight on the visiting Echo) + the child's 2 bars (spotlight swings to the child's Echo):
//   rounds 1, 2, 4: YOUR SOLO! (free solo)      round 3: Call & Echo (echo or remix the friend's riff; round 3 uses a found tune when there is one)
// then the Together Finale: both spotlights merge, both Echoes hop and play a harmonized chord flourish from the child's solo ending.
// Real-time solo craft feedback by feel (never scores): groove ripples, soaring comet arcs, "Nice space!", and a Spotlight Burst on landing home.
const BPM=96,BEAT=60/BPM,BAR=4*BEAT;
let TOK=0,cur=null,SEQS=[];
const later0=(ms,f)=>setTimeout(f,ms);
function stop(){TOK++;SEQS.splice(0).forEach(h=>{try{h.stop()}catch(e){}});
  if(typeof document==='undefined')return;
  const vb=document.getElementById('eibvoice');if(vb&&vb.dataset.duet)vb.remove();
  document.querySelectorAll('.sj-canvas,.sj-stage').forEach(e=>e.remove());
  if(cur){try{cur.cleanup&&cur.cleanup()}catch(e){}
    cur.input.off();if(cur.root.parentNode)cur.root.remove();
    const p=document.getElementById('duetpair');if(p&&p.parentNode){const c=document.getElementById('cr');if(c&&c.parentNode===p)p.parentNode.insertBefore(c,p);const f=document.getElementById('duetfriend');if(f)f.remove();if(!p.children.length)p.remove()}
    const c2=document.getElementById('cr');if(c2)c2.classList.remove('sj-hop','eibsing');
    const gs=document.getElementById('gs');if(gs)gs.classList.remove('duetgame','sjgame');cur=null}}
const ROUNDS=['solo','solo','echo','solo'];   // the child's part in each of the 4 rounds
const COPY={hello:'A friend came to visit! Let\'s jam together.',friend:'Listen to your friend\'s riff!',solo:'Your Solo!',
  call:'Echo it or make it new!',space:'Nice space!',home:['You landed home!','Home sweet home!','What a landing!'],
  groove:['You\'re grooving!','Feel that beat!'],leap:'What a leap!',echoed:['You echoed it!','Just like your friend!'],remix:'Ooh, a new twist! Lovely!',
  quiet:'Your friend kept the beat for you!',finale:'Together! What a jam!',bye:'What a jam! See you soon, friend!',learned:'Your friend learned your {t}!'};
// rhythm shapes (in beats from the start of the riff), by note count
const RHY={3:[0,1.5,3],4:[0,1,2,3.5],5:[0,1,1.5,3,4.5],6:[0,1,1.5,2.5,4,5.5],7:[0,.5,1.5,2,3,4.5,6],8:[0,.5,1.5,2,3,3.5,5,6.5]};
// api: {gs, fam, tier, lowfx, band, kid, color, friendArt(fid)->html, talk(text,ms), react(e), onTurn(), onDone(result)}
function start(api){if(EB.stop)EB.stop();stop();const fam=api.fam,RM=!!api.lowfx,band=api.band||'7-8',kid=api.kid||'kid',ML=W.MusicLevel;
  const book=EB.Songbook.load(),P=EB.Progress.get(book,kid,band);EB.Songbook.save(book);
  const lvl=P.ml?P.ml.level:2,tier=Math.max(1,Math.min(4,api.tier|0)),ptier=ML?Math.min(4,ML.padsTier(lvl,tier)):tier,sol=ML?ML.solfege(lvl):'none';
  let pads=EB.padsFor(fam,ptier);if(W.SongJar&&SongJar.bonusPads)pads=[...new Set(pads.concat(SongJar.bonusPads(fam,pads)))].sort((a,b)=>a-b);
  const tok=++TOK,alive=()=>tok===TOK,timers=new Set();
  const later=(ms,f)=>{const id=setTimeout(()=>{timers.delete(id);if(alive())f()},ms);timers.add(id);return id};
  P.duetSeed=P.duetSeed||0;const seed0=(Math.imul(P.duetSeed+1,2654435761)^Math.imul(kid.length+1,40503))>>>0;
  const ffam=friendOf(fam,seed0+(P.roundsDone||0));
  // DOM: the pair (child Echo left, visiting friend right) on the stage, then the pads
  const cr=document.getElementById('cr'),pair=document.createElement('div');pair.className='duetpair sjpair';pair.id='duetpair';
  cr.parentNode.insertBefore(pair,cr);pair.appendChild(cr);
  const fr=document.createElement('div');fr.className='duetfriend creature';fr.id='duetfriend';fr.dataset.fam=ffam;fr.innerHTML=api.friendArt?api.friendArt(ffam):'';
  fr.insertAdjacentHTML('beforeend','<i class="dueticon" aria-hidden="true" hidden></i>');pair.appendChild(fr);
  const oct=s=>Math.floor(s/7),octCls=s=>oct(s)>0?' hi':oct(s)<0?' lo':'',octMark=s=>oct(s)>0?'<b class="eiboct" aria-hidden="true"></b>':oct(s)<0?'<b class="eiboct lo" aria-hidden="true"></b>':'';
  const padsHTML=L=>L.map((s,i)=>{const n=EB.nameOf(fam,s);return '<button class="eibpad'+octCls(s)+(s===0?' sj-home':'')+'" data-pad="'+s+'"'+(sol!=='none'?' data-sol="'+EB.solOf(s)+'"':'')+' style="--c:'+EB.colOf(n)+';--i:'+i+'" aria-label="Note '+n.replace(/\d/,'').toUpperCase()+'">'+octMark(s)+'</button>'}).join('');
  const root=document.createElement('div');root.className='eib duetroot sjroot'+(RM?' rm':'')+(sol!=='none'?' solpads':'')+(sol==='pads+strip'?' solstrip':'');root.id='duet';if(api.color)api.gs.style.setProperty('--ec',api.color);
  root.innerHTML='<div class="eibpads listen" role="group" aria-label="Notes">'+padsHTML(pads)+'</div>';
  const stage=document.createElement('div');stage.className='sj-stage';
  stage.innerHTML='<div class="sj-beats" aria-hidden="true"><i></i><i></i><i></i><i></i></div>'+
    '<div class="sj-len" role="group" aria-label="Solo length"><span class="sj-lenlab">Solo</span>'+LENS.map(n=>'<button type="button" class="sj-lenb'+(n===8?' on':'')+'" data-len="'+n+'" aria-pressed="'+(n===8?'true':'false')+'" aria-label="'+n+' beats">'+n+'</button>').join('')+'<span class="sj-barlab" hidden></span></div>'+
    '<div class="sj-rounds" aria-hidden="true">'+ROUNDS.map(()=>'<i></i>').join('')+'</div><div class="sj-cue" aria-live="polite"></div>';
  pair.parentNode.insertBefore(stage,pair);
  const cv=document.createElement('canvas');cv.className='sj-canvas';cv.setAttribute('aria-hidden','true');
  const bgEl=api.gs.querySelector(':scope > .bg');if(bgEl)bgEl.after(cv);else api.gs.insertBefore(cv,api.gs.firstChild);
  api.gs.appendChild(root);api.gs.classList.add('duetgame','sjgame');if(RM)api.gs.classList.add('eibrm');
  // voice switcher (the same pill as Echo It Back)
  const prevVoice=document.getElementById('eibvoice');if(prevVoice)prevVoice.remove();
  const voiceBtn=document.createElement('button');voiceBtn.className='eibvoice';voiceBtn.id='eibvoice';voiceBtn.type='button';voiceBtn.hidden=true;voiceBtn.dataset.duet='1';
  const topBar=api.gs.parentNode&&api.gs.parentNode.querySelector('.top'),quitBtn=topBar&&topBar.querySelector('#quit');
  if(topBar&&quitBtn)topBar.insertBefore(voiceBtn,quitBtn);else root.appendChild(voiceBtn);
  function syncVoiceBtn(){if(!W.SongJar)return;const U=SongJar.unlockedVoices();if(U.length<=1){voiceBtn.hidden=true;return}
    const v=SongJar.activeVoice();voiceBtn.hidden=false;voiceBtn.innerHTML='<span class="eibvi">'+v.icon+'</span><span>'+v.short+'</span>';voiceBtn.setAttribute('aria-label','Instrument voice: '+v.label+'. Tap to switch')}
  syncVoiceBtn();voiceBtn.onclick=()=>{if(!W.SongJar)return;SongJar.cycleVoice();syncVoiceBtn();EB.playNote(fam,4,{vol:.75})};
  const padBox=root.querySelector('.eibpads'),beats=[...stage.querySelectorAll('.sj-beats i')],rounds=[...stage.querySelectorAll('.sj-rounds i')],cueEl=stage.querySelector('.sj-cue'),icon=fr.querySelector('.dueticon');
  const lenBtns=[...stage.querySelectorAll('.sj-lenb')],barLab=stage.querySelector('.sj-barlab');
  EB._pure.padsLayout(padBox,pads.length);
  const padEl=s=>padBox.querySelector('[data-pad="'+s+'"]');
  const light=(s,ms)=>{const p=padEl(s);if(!p)return;p.classList.add('on');later(ms||260,()=>p.classList.remove('on'))};
  const say=(t,ms)=>api.talk&&api.talk(t,ms||2000);
  const cue=(t,ms)=>{cueEl.textContent=t||'';cueEl.classList.toggle('on',!!t);if(t&&ms)later(ms,()=>{if(cueEl.textContent===t){cueEl.classList.remove('on')}})};
  function glow(who){pair.classList.toggle('turn-friend',who==='friend');pair.classList.toggle('turn-child',who==='child');pair.classList.toggle('turn-both',who==='both')}
  function showIcon(k){icon.className='dueticon '+(k||'');icon.hidden=!k}
  const colOfStep=s=>+((padEl(s)||{}).style&&padEl(s).style.getPropertyValue('--c'))||0;
  const PAL=['#7ED957','#5BC8F5','#8C7CF0','#F58CC8','#FFB347','#FFD95A','#FF7B7B','#9BE7C4'];
  const colOf=s=>PAL[((colOfStep(s)%PAL.length)+PAL.length)%PAL.length];
  // ---------------- audio clock ----------------
  const AC=()=>W.Sound&&Sound.ctx;
  const audible=()=>{try{const S=W.__echo&&W.__echo.state;if(S&&S.music===false)return false}catch(e){}return !(W.Sound&&Sound.held)};
  let t0=null,wall0=performance.now(),beatCount=0,schedBeat=0,grooveT=null,grooveOn=true;
  const nowT=()=>{const c=AC();return t0!=null&&c?c.currentTime:null};
  // seconds since the groove started (audio clock when running, wall clock otherwise)
  function elapsed(){const n=nowT();if(n!=null)return n-t0;return (performance.now()-wall0)/1000}
  const nodes=new Set();
  function env(g,when,a,peak,d){g.gain.setValueAtTime(0.0001,when);g.gain.exponentialRampToValueAtTime(peak,when+a);g.gain.exponentialRampToValueAtTime(0.0001,when+a+d)}
  function osc(type,f0,f1,when,dur,peak,lp){const c=AC();if(!c||!audible())return;const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,when);if(f1)o.frequency.exponentialRampToValueAtTime(f1,when+dur*.8);
    let tail=g;if(lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;o.connect(f);f.connect(g)}else o.connect(g);
    g.connect(Sound.out||c.destination);env(g,when,.006,peak,dur);o.start(when);o.stop(when+dur+.05);nodes.add(o);o.onended=()=>nodes.delete(o)}
  function rim(when){const c=AC();if(!c||!audible())return;const n=Math.floor(c.sampleRate*.05),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
    const s=c.createBufferSource();s.buffer=b;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=1800;f.Q.value=1.2;const g=c.createGain();s.connect(f);f.connect(g);g.connect(Sound.out||c.destination);env(g,when,.002,.12,.045);s.start(when);nodes.add(s);s.onended=()=>nodes.delete(s);
    osc('triangle',420,300,when,.05,.06)}
  const midi=s=>EB.midiOf(fam,s),hz=m=>440*Math.pow(2,(m-69)/12);
  function grooveBeat(k,when){const b=k%4;
    if(b===0){osc('sine',120,42,when,.22,.42);osc('triangle',hz(midi(0)-12),null,when,BEAT*.9,.16,700)}
    else if(b===2){osc('sine',110,45,when,.18,.26);osc('triangle',hz(midi(pads.includes(4)?4:0)-12),null,when,BEAT*.9,.13,700)}
    else rim(when);
    if(b===1||b===3){} else if(k%2===0){}
    // soft eighth-note bass bounce between beats keeps it moving
    if(b===1||b===3)osc('triangle',hz(midi(0)-12),null,when+BEAT/2,BEAT*.4,.07,600);
    const fire=()=>{if(!alive())return;onBeat(k)};
    if(W.Music&&Music.cue&&when!=null)Music.cue(when,fire);else fire()}
  function scheduler(){if(!alive()||!grooveOn)return;const c=AC();
    if(c&&c.state==='running'){if(t0==null){t0=c.currentTime+.12;wall0=performance.now()-(0)}
      while(t0+schedBeat*BEAT<c.currentTime+.25){grooveBeat(schedBeat,t0+schedBeat*BEAT);schedBeat++}}
    else{ // no audio clock yet: keep the visual beat going on the wall clock
      const e=(performance.now()-wall0)/1000;while(schedBeat*BEAT<e){grooveBeat(schedBeat,null);schedBeat++}}
    grooveT=setTimeout(scheduler,40)}
  let lastBeat=-1,danceN=0;
  function onBeat(k){lastBeat=k;beatCount=k;const b=k%4;
    beats.forEach((o,i)=>o.classList.toggle('on',i===b));beats.forEach((o,i)=>o.classList.toggle('down',i===3&&phase==='child'));
    if(!RM&&W.PIXEL&&W.PIXEL.dance){const who=phase==='child'?[cr]:phase==='finale'||phase==='react'?[cr,fr]:[fr];
      who.forEach(e=>W.PIXEL.dance(e.querySelector('.px-echo'),danceN))}
    danceN++;
    if(phase==='friend'){fr.classList.remove('sj-bounce');void fr.offsetWidth;fr.classList.add('sj-bounce')}
    paintBars()}
  // ---------------- stage canvas ----------------
  const ctx=cv.getContext('2d');let raf=0,frames=0,spotX=null,spotTarget=0,spotMode='friend',finaleMix=0;
  const FX=[];   // stage effects
  const stars=Array.from({length:46},(_,i)=>({x:((i*97)%100)/100,y:((i*53)%62)/100,r:.6+(i%3)*.45,p:(i*1.7)%6.28}));
  function sizeCanvas(){const gs=api.gs,w=gs.clientWidth,h=gs.clientHeight,d=Math.min(3,W.devicePixelRatio||1);
    if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}
    ctx.setTransform(d,0,0,d,0,0);return [w,h]}
  function rel(el){const g=api.gs.getBoundingClientRect(),r=el.getBoundingClientRect(),k=g.width/(api.gs.clientWidth||1)||1;return {x:(r.left+r.width/2-g.left)/k,y:(r.top-g.top)/k,b:(r.bottom-g.top)/k,w:r.width/k}}
  const ease=(a,b,t)=>a+(b-a)*t;
  function cone(w,h,x,feetY,topY,col,alpha,wide){const g=ctx.createLinearGradient(0,topY,0,feetY);g.addColorStop(0,col.replace('A)',(alpha*.9)+')'));g.addColorStop(1,col.replace('A)',(alpha*.18)+')'));
    const ax=w/2;ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(ax-6,topY);ctx.lineTo(ax+6,topY);ctx.lineTo(x+wide,feetY+8);ctx.lineTo(x-wide,feetY+8);ctx.closePath();ctx.fill();
    const p=ctx.createRadialGradient(x,feetY,2,x,feetY,wide*1.05);p.addColorStop(0,col.replace('A)',(alpha*1.1)+')'));p.addColorStop(1,col.replace('A)',0+')'));ctx.fillStyle=p;
    ctx.save();ctx.translate(x,feetY);ctx.scale(1,.28);ctx.beginPath();ctx.arc(0,0,wide*1.05,0,6.2832);ctx.fill();ctx.restore()}
  let lastTs=performance.now();
  function draw(ts){if(!alive())return;raf=requestAnimationFrame(draw);frames++;
    const dt=Math.min(.05,(ts-lastTs)/1000);lastTs=ts;const [w,h]=sizeCanvas();const t=elapsed();
    // backdrop: starry evening sky over a warm wooden stage
    const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#1E1640');sky.addColorStop(.45,'#3A2566');sky.addColorStop(.72,'#5A3470');sky.addColorStop(1,'#3B2244');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    stars.forEach(s=>{const tw=RM?.7:.45+.45*Math.sin(t*1.6+s.p);ctx.globalAlpha=tw;ctx.fillStyle=s.r>1.2?'#FFF1C2':'#FFFFFF';ctx.fillRect(s.x*w,s.y*h,s.r*1.6,s.r*1.6)});ctx.globalAlpha=1;
    // curtains
    ctx.fillStyle='#7A2450';for(const sd of [0,1]){ctx.beginPath();const x0=sd?w:0,dir=sd?-1:1;ctx.moveTo(x0,0);ctx.lineTo(x0+dir*w*.13,0);ctx.quadraticCurveTo(x0+dir*w*.1,h*.3,x0+dir*w*.05,h*.62);ctx.lineTo(x0,h*.66);ctx.closePath();ctx.fill()}
    ctx.fillStyle='rgba(255,200,120,.35)';ctx.fillRect(0,0,w,3);
    const fR=rel(fr),cR=rel(cr),feetY=Math.max(fR.b,cR.b);
    // stage floor
    const fl=ctx.createLinearGradient(0,feetY-6,0,h);fl.addColorStop(0,'#8A5236');fl.addColorStop(.25,'#6B3E2A');fl.addColorStop(1,'#3E2330');ctx.fillStyle=fl;ctx.fillRect(0,feetY-4,w,h-feetY+4);
    ctx.strokeStyle='rgba(255,220,160,.13)';ctx.lineWidth=1;for(let i=1;i<7;i++){const y=feetY-4+(h-feetY+4)*Math.pow(i/7,1.4);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
    ctx.fillStyle='rgba(255,214,140,.55)';ctx.fillRect(0,feetY-5,w,2);
    // footlights
    for(let i=0;i<7;i++){const x=w*(i+.5)/7,gl=ctx.createRadialGradient(x,feetY-2,1,x,feetY-2,12);gl.addColorStop(0,'rgba(255,226,140,.9)');gl.addColorStop(1,'rgba(255,200,90,0)');ctx.fillStyle=gl;ctx.beginPath();ctx.arc(x,feetY-2,12,0,6.2832);ctx.fill()}
    // spotlight targets
    const fx=fR.x,cx=cR.x,mid=(fx+cx)/2;
    spotTarget=spotMode==='friend'?fx:spotMode==='child'?cx:mid;
    if(spotX==null)spotX=spotTarget;spotX=RM?spotTarget:ease(spotX,spotTarget,Math.min(1,dt*3.2));
    finaleMix=ease(finaleMix,spotMode==='both'?1:0,Math.min(1,dt*2.5));
    const topY=h*.0,wide=Math.max(30,cR.w*.62);
    if(finaleMix<.98){ctx.globalAlpha=1-finaleMix;cone(w,h,spotX,feetY,topY,'rgba(255,214,120,A)',.55,wide)}
    if(finaleMix>.02){ctx.globalAlpha=finaleMix;
      cone(w,h,cx,feetY,topY,'rgba(255,150,210,A)',.5,wide*.9);cone(w,h,fx,feetY,topY,'rgba(130,220,255,A)',.5,wide*.9);cone(w,h,mid,feetY,topY,'rgba(255,226,140,A)',.55,wide*1.35)}
    ctx.globalAlpha=1;
    // effects
    for(let i=FX.length-1;i>=0;i--){const e=FX[i],a=(ts-e.at)/1000;if(a>e.life){FX.splice(i,1);continue}const k=a/e.life;
      ctx.save();
      if(e.type==='ripple'){ctx.strokeStyle='rgba(255,214,110,'+(1-k)*.9+')';ctx.lineWidth=3*(1-k)+.5;ctx.beginPath();ctx.ellipse(e.x,feetY+4,10+k*e.r,(10+k*e.r)*.26,0,0,6.2832);ctx.stroke()}
      else if(e.type==='comet'){const x=ease(e.x0,e.x1,k),y=e.y-Math.sin(k*Math.PI)*e.arc;for(let j=8;j>=0;j--){const kk=Math.max(0,k-j*.035),xx=ease(e.x0,e.x1,kk),yy=e.y-Math.sin(kk*Math.PI)*e.arc;ctx.globalAlpha=(1-j/9)*(1-k*.5);ctx.fillStyle=j?e.col:'#FFFFFF';ctx.beginPath();ctx.arc(xx,yy,j?5-j*.45:3.2,0,6.2832);ctx.fill()}
        ctx.globalAlpha=1}
      else if(e.type==='note'){const x=ease(e.x0,e.x1,k),y=ease(e.y0,e.y1,k)-Math.sin(k*Math.PI)*34;ctx.globalAlpha=1-k*.6;ctx.fillStyle=e.col;ctx.font='bold '+(14+e.s*2)+'px Fredoka, sans-serif';ctx.fillText(e.ch,x,y);
        ctx.globalAlpha=(1-k)*.8;ctx.beginPath();ctx.arc(x+10,y-12,2,0,6.2832);ctx.fillStyle='#FFF4C2';ctx.fill();ctx.globalAlpha=1}
      else if(e.type==='star'){ctx.globalAlpha=Math.sin(Math.min(1,k)*Math.PI);ctx.fillStyle='#FFF6D0';for(let j=0;j<e.n;j++){const sx=e.x+Math.cos(j*2.4)*e.r*(.4+k),sy=e.y-20+Math.sin(j*2.4)*e.r*.5*(.4+k)-k*18;star(sx,sy,3.5)}}
      else if(e.type==='burst'){const R=20+k*Math.max(w,h)*.55;const g=ctx.createRadialGradient(e.x,e.y,2,e.x,e.y,R);g.addColorStop(0,'rgba(255,244,200,'+(1-k)*.85+')');g.addColorStop(.6,'rgba(255,200,110,'+(1-k)*.35+')');g.addColorStop(1,'rgba(255,200,110,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
        for(let j=0;j<14;j++){const an=j/14*6.2832+k,rr=k*w*.5;ctx.globalAlpha=1-k;ctx.fillStyle=PAL[j%PAL.length];star(e.x+Math.cos(an)*rr,e.y+Math.sin(an)*rr*.8,4*(1-k)+1)}ctx.globalAlpha=1}
      else if(e.type==='spark'){ctx.globalAlpha=1-k;ctx.fillStyle=e.col;for(let j=0;j<6;j++){const an=j*1.047+e.p;star(e.x+Math.cos(an)*k*26,e.y+Math.sin(an)*k*26-k*10,2.6*(1-k)+.6)}}
      ctx.restore()}
  }
  function star(x,y,r){ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}ctx.closePath();ctx.fill()}
  const fx=(o)=>{o.at=performance.now();FX.push(o);fxCount++;if(FX.length>80)FX.shift()};
  let fxCount=0;
  const onResize=()=>sizeCanvas();W.addEventListener('resize',onResize);
  // ---------------- jam state ----------------
  let phase='idle',turn=-1,kind='solo',asked=[],answer=[],prev=null,learned=null,cheerN=0,soloStart=0,soloEnd=0,friendEnd=0;
  let soloBeats=8,friendBeats=8,friendStartBeat=0,soloStartBeat=0,soloEndTok=0,lastChild=null,friendSpan=0,soloSpan=0;
  const solos=[];   // recorded child parts [{steps, home, turn}]
  const pickLine=L=>L[(cheerN++)%L.length];
  function favorStep(){try{const M=W.MusicSkill;return M&&typeof M.duetFavor==='function'?M.duetFavor(kind,poolOf(pads)):null}catch(e){return null}}
  // beat position now, in beats
  const beatNow=()=>elapsed()/BEAT;
  // schedule a function at an absolute audio time (s since groove start)
  function at(sec,f){const n=nowT();if(n!=null&&W.Music&&Music.cue){const wait=Math.max(0,(t0+sec-n)*1000);const id=setTimeout(()=>{timers.delete(id);if(alive())f()},wait);timers.add(id)}
    else later(Math.max(0,(sec-elapsed())*1000),f)}
  function singFriend(notes,done){const fR=()=>rel(fr),cR=()=>rel(cr);
    notes.forEach((x,i)=>{const when=x.t;at(when,()=>{EB.playNote(fam,x.s,{vol:.95});light(x.s,300);fr.classList.add('eibsing');
      const a=fR(),b=cR();fx({type:'note',x0:a.x,y0:a.y+6,x1:b.x+(a.x-b.x)*.25,y1:a.y-10,col:colOf(x.s),ch:i%2?'♪':'♫',s:i%3,life:1.3});
      if(!RM)fx({type:'spark',x:a.x,y:a.y+a.w*.3,col:colOf(x.s),p:i,life:.7});
      if(!RM&&W.PIXEL&&W.PIXEL.dance)W.PIXEL.dance(fr.querySelector('.px-echo'),i)})});
    at(friendEnd,()=>{fr.classList.remove('eibsing');done()})}
  function nextRound(){turn++;if(turn>=ROUNDS.length)return finale();
    kind=ROUNDS[turn];answer=[];idles=0;phase='friend';spotMode='friend';glow('friend');padBox.classList.add('listen');padBox.classList.remove('turn','sj-solo');
    P.duetSeed=(P.duetSeed||0)+1;EB.Songbook.save(book);
    learned=null;if(turn===2&&W.SongJar&&SongJar.duetTunes){const L=SongJar.duetTunes(pads).filter(t=>t.steps.length>=3&&t.steps.length<=8);if(L.length)learned=L[(P.duetSeed||0)%L.length]}
    friendBeats=soloBeats;
    const nNotes=NOTES_FOR[friendBeats]||8,fseed=(seed0+Math.imul(P.duetSeed,7919))>>>0;
    let steps;
    if(learned&&friendBeats===8)steps=learned.steps.slice();
    else if(learned)steps=answerRiff(pads,learned.steps,nNotes,fseed,favorStep());
    else if(lastChild&&lastChild.length>=2)steps=answerRiff(pads,lastChild,nNotes,fseed,favorStep());
    else if(friendBeats===8)steps=phrase(pads,5,fseed,'echo',prev,favorStep());
    else steps=longPhrase(pads,nNotes,fseed,favorStep());
    if(friendBeats===8&&steps.length>8)steps=steps.slice(0,8);
    asked=steps;prev=asked;
    // start on the next bar line (at least a short breath after the previous part)
    const nb=Math.ceil((beatNow()+.6)/4)*4,start=nb*BEAT;friendStartBeat=nb;
    const bars=friendBeats/4;friendEnd=start+bars*BAR;friendSpan=bars*BAR;
    const rhy=friendBeats===8&&steps.length<=8?RHY[Math.max(3,Math.min(8,steps.length))]:riffBeats(steps.length,friendBeats);
    const notes=steps.map((s,i)=>({s,t:start+rhy[Math.min(i,rhy.length-1)]*BEAT}));
    paintBars();
    showIcon(kind==='echo'?'echo':null);rounds.forEach((r,i)=>r.classList.toggle('on',i<=turn));
    say(learned?COPY.learned.replace('{t}',learned.title):turn===0?COPY.hello:COPY.friend,learned?2400:1800);
    if(turn===0&&W.FamilyMusic&&W.FamilyMusic.colourNote)later(400,()=>{const m=W.FamilyMusic.colourNote(fam,0);if(m!=null)EB.playNote(fam,0,{midi:m,vol:.4})});
    singFriend(notes,childTurn)}
  let idles=0;
  function childTurn(){phase='child';answer=[];spotMode='child';glow('child');showIcon(kind==='echo'?'echo':null);
    padBox.classList.remove('listen');padBox.classList.add('turn','sj-solo');padBox.classList.toggle('sj-call',kind==='echo');
    soloStart=elapsed();soloStartBeat=soloStart/BEAT;soloSpan=soloBeats*BEAT;
    cue(kind==='echo'?COPY.call:COPY.solo,2600);say(kind==='echo'?COPY.call:COPY.solo,1800);
    armSoloEnd();paintBars()}
  function armSoloEnd(){const my=++soloEndTok;let end=soloStart+soloBeats*BEAT;
    if(end<elapsed()+.08)end=elapsed()+BEAT*.5;
    soloEnd=end;soloSpan=soloEnd-soloStart;
    at(soloEnd,()=>{if(my!==soloEndTok)return;endSolo()})}
  function paintLen(){lenBtns.forEach(b=>{const on=+b.dataset.len===soloBeats;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')})}
  function paintBars(){const beats=phase==='friend'?friendBeats:soloBeats,bars=beats/4;
    if(bars<=1||(phase!=='friend'&&phase!=='child')){barLab.hidden=true;barLab.textContent='';return}
    const startB=phase==='friend'?friendStartBeat:soloStartBeat;
    let idx=Math.floor((beatNow()-startB)/4);idx=Math.max(0,Math.min(bars-1,idx));
    barLab.hidden=false;barLab.textContent='Bar '+(idx+1)+' of '+bars}
  function setLen(n){n=+n;if(!LENS.includes(n)||n===soloBeats){paintLen();return}
    soloBeats=n;paintLen();
    if(phase==='child')armSoloEnd();
    paintBars()}
  stage.querySelector('.sj-len').addEventListener('click',e=>{const b=e.target.closest('[data-len]');if(b)setLen(b.dataset.len)});
  // phrasing analysis at the end of the child's 2 bars
  function endSolo(){if(phase!=='child')return;phase='react';padBox.classList.remove('turn','sj-solo');showIcon(null);cue('');
    api.onTurn&&api.onTurn();
    const mine=answer.map(a=>a.s);solos.push({steps:mine.slice(),turn,kind});
    if(mine.length)lastChild=mine.slice();
    if(!mine.length){say(COPY.quiet,1800);idles++;return later(300,nextRound)}
    const last=mine[mine.length-1];
    if(STABLE(last)){const e=togetherEnd(fam,pads,last);const c=rel(cr);
      fx({type:'burst',x:c.x,y:c.y+c.w*.4,life:1.2});say(pickLine(COPY.home),1800);api.react&&api.react('delighted');
      EB.playNote(fam,e.home,{vol:.9});EB.playNote(fam,e.harm,{vol:.6});fr.classList.add('sj-hop');later(700,()=>fr.classList.remove('sj-hop'));
      solos[solos.length-1].home=true}
    else{ if(kind==='echo'){const r=EB.matchTune(asked,mine);say(r==='new'?COPY.remix:pickLine(COPY.echoed),1800)}
      api.react&&api.react('happy')}
    later(900,nextRound)}
  function bestSolo(){const played=solos.filter(s=>s.steps.length>=2);if(!played.length)return null;
    const home=played.filter(s=>s.home);const pool=home.length?home:played;return pool.reduce((a,b)=>b.steps.length>=a.steps.length?b:a)}
  function finale(){phase='finale';spotMode='both';glow('both');padBox.classList.add('listen');padBox.classList.remove('turn');
    const bs=bestSolo(),end=(bs?bs.steps[bs.steps.length-1]:(prev||[0]).slice(-1)[0])||0,e=togetherEnd(fam,pads,end);
    say(COPY.finale,2400);cue('Together!',2200);
    const nb=Math.ceil((beatNow()+.5)/4)*4,st=nb*BEAT;
    [cr,fr].forEach(x=>x.classList.add('sj-hop'));
    const seqNotes=bs&&bs.steps.length>=2?bs.steps.slice(-3):[e.home];
    seqNotes.forEach((s,i)=>at(st+i*BEAT,()=>{EB.playNote(fam,s,{vol:.9});EB.playNote(fam,harmOf(fam,s),{vol:.55});light(s,300);const m=rel(pair);fx({type:'spark',x:m.x,y:m.y+20,col:colOf(s),p:i,life:.9})}));
    at(st+seqNotes.length*BEAT,()=>{[e.home,e.home].forEach(()=>{});EB.playNote(fam,e.home,{vol:1});EB.playNote(fam,e.harm,{vol:.7});EB.playNote(fam,e.home+7>pads[pads.length-1]+7?e.home:e.home,{vol:.4});
      const m=rel(pair);fx({type:'burst',x:m.x,y:m.y+30,life:1.6});
      if(W.Sound&&Sound.play){} });
    at(st+seqNotes.length*BEAT+1.5,()=>{phase='done';[cr,fr].forEach(x=>x.classList.remove('sj-hop'));
      const b=bestSolo();api.onDone&&api.onDone(b?{steps:b.steps.slice(),bpm:BPM,title:'My Solo',mode:'duet'}:true)})}
  // real-time solo craft feedback
  let lastNote=null,prevNote=null,grooves=0;
  function craft(s){const t=elapsed(),bn=t/BEAT,near=Math.abs(bn-Math.round(bn))*BEAT;
    const c=rel(cr);
    fx({type:'spark',x:c.x,y:c.y,col:colOf(s),p:Math.random()*6,life:.6});
    if(near<BEAT*.18){grooves++;fx({type:'ripple',x:c.x,y:0,r:70,life:.8});if(!RM){fr.classList.remove('sj-nod');void fr.offsetWidth;fr.classList.add('sj-nod')}}
    if(lastNote){const d=s-lastNote.s,gap=t-lastNote.t;
      if(Math.abs(d)>=3||(s>=4&&s>=Math.max(...pads)-0)){const f=rel(fr);fx({type:'comet',x0:c.x,x1:f.x,y:Math.min(c.y,f.y)-6,arc:46,col:colOf(s),life:1.1})}
      if(gap>=BEAT*.9&&gap<=BEAT*2.8&&prevNote){fx({type:'star',x:(c.x+rel(fr).x)/2,y:c.y-10,r:40,n:9,life:1.4});cue(COPY.space,1300)}}
    prevNote=lastNote;lastNote={s,t}}
  const input=EB.PadInput(padBox,{down(s){EB.playNote(fam,s);const p=padEl(s);if(p)p.classList.add('on');if(p&&W.GFX3)GFX3.trail(p,(s+3)/12);
      if(phase!=='child')return;answer.push({s,t:elapsed()});craft(s);
      if(!RM&&W.PIXEL&&W.PIXEL.dance)W.PIXEL.dance(cr.querySelector('.px-echo'),answer.length)},
    up(s){const p=padEl(s);if(p)setTimeout(()=>p.classList.remove('on'),120)}});
  function cleanup(){grooveOn=false;clearTimeout(grooveT);timers.forEach(clearTimeout);timers.clear();cancelAnimationFrame(raf);W.removeEventListener('resize',onResize);
    nodes.forEach(n=>{try{n.stop()}catch(e){}});nodes.clear();FX.length=0;fr.classList.remove('sj-hop','sj-nod','sj-bounce','eibsing')}
  cur={root,input,api,pair,canvas:cv,cleanup,get pads(){return pads},get phase(){return phase},get turn(){return turn},get kind(){return kind},get asked(){return asked.slice()},
    get answer(){return answer.map(a=>a.s)},get friend(){return ffam},get learned(){return learned},get spot(){return spotMode},get frames(){return frames},get fx(){return fxCount},
    get beat(){return beatCount},get solos(){return solos.map(s=>s.steps.slice())},get grooves(){return grooves},get bpm(){return BPM},
    get soloLen(){return soloBeats},get friendLen(){return friendBeats},get friendNotes(){return asked.length},
    get friendSpan(){return friendSpan},get soloSpan(){return soloSpan},get soloWindow(){return soloBeats*BEAT},
    get barText(){return barLab.hidden?'':barLab.textContent},
    endTurn(){if(phase==='child')endSolo()}};
  glow(null);scheduler();raf=requestAnimationFrame(draw);
  later(250,nextRound);return cur}
Object.assign(D,{start,stop,phrase,poolOf,togetherEnd,friendOf,_pure:{phrase,poolOf,togetherEnd,friendOf,STABLE,OPEN,harmOf}});
Object.defineProperty(D,'cur',{get:()=>cur});
W.Duet=D;if(typeof module!=='undefined')module.exports=D;
})(typeof window!=='undefined'?window:globalThis);
