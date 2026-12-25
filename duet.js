// Duet with a Friend (Wave 5.1C, pads). A visiting Echo from another family hops in beside the child's Echo and trades little tunes.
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
const COPY={hello:'A friend came to visit! Let\'s sing together.',friend:'Listen to your friend!',again:'Here it is again!',
  echo:'Your turn! Sing it back!',finish:'Your turn! Finish the song!',same:['Same! You got it!','Wonderful echo!','Just like your friend!'],
  close:['So close! Lovely singing!','Nearly the same! Great job!'],fresh:['Ooh, a new way! I like it!','A new try! Lovely!'],
  finishCheer:['What a lovely ending!','You finished the song!','Beautiful! Listen to us together!'],bye:'What a lovely visit! See you soon, friend!',learned:'Your friend learned your {t}!'};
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
// ---------------------------------------------------------------- screen
let TOK=0,cur=null,SEQS=[];
function stop(){TOK++;SEQS.splice(0).forEach(h=>{try{h.stop()}catch(e){}});
  if(typeof document==='undefined')return;
  const vb=document.getElementById('eibvoice');if(vb&&vb.dataset.duet)vb.remove();
  if(cur){cur.input.off();if(cur.root.parentNode)cur.root.remove();
    const p=document.getElementById('duetpair');if(p&&p.parentNode){const c=document.getElementById('cr');if(c&&c.parentNode===p)p.parentNode.insertBefore(c,p);const f=document.getElementById('duetfriend');if(f)f.remove();if(!p.children.length)p.remove()}
    const gs=document.getElementById('gs');if(gs)gs.classList.remove('duetgame');cur=null}}
// api: {gs, fam, tier, lowfx, band, kid, color, friendArt(fid)->html, talk(text,ms), react(e), onTurn(), onDone()}
function start(api){if(EB.stop)EB.stop();stop();const fam=api.fam,RM=!!api.lowfx,band=api.band||'7-8',kid=api.kid||'kid',V=EB.data.v2,ML=W.MusicLevel;
  const book=EB.Songbook.load(),P=EB.Progress.get(book,kid,band);EB.Songbook.save(book);
  const lvl=P.ml?P.ml.level:2,tier=Math.max(1,Math.min(4,api.tier|0)),ptier=ML?Math.min(4,ML.padsTier(lvl,tier)):tier,sol=ML?ML.solfege(lvl):'none';
  let pads=EB.padsFor(fam,ptier);if(W.SongJar&&SongJar.bonusPads)pads=[...new Set(pads.concat(SongJar.bonusPads(fam,pads)))].sort((a,b)=>a-b);
  const tok=++TOK,later=(ms,f)=>setTimeout(()=>{if(tok===TOK)f()},ms);
  const len=Math.max(4,Math.min(8,P.len||4)),bpm=(V.tempo&&V.tempo.bpm)||88,TPB=12;
  P.duetSeed=P.duetSeed||0;const seed0=(Math.imul(P.duetSeed+1,2654435761)^Math.imul(kid.length+1,40503))>>>0;
  const ffam=friendOf(fam,seed0+(P.roundsDone||0));
  // DOM: the pair (child Echo + visiting friend) on top, then the Echo It Back skeleton
  const cr=document.getElementById('cr'),pair=document.createElement('div');pair.className='duetpair';pair.id='duetpair';
  cr.parentNode.insertBefore(pair,cr);pair.appendChild(cr);
  const fr=document.createElement('div');fr.className='duetfriend creature';fr.id='duetfriend';fr.dataset.fam=ffam;fr.innerHTML=api.friendArt?api.friendArt(ffam):'';
  fr.insertAdjacentHTML('beforeend','<i class="dueticon" aria-hidden="true" hidden></i>');pair.appendChild(fr);
  const oct=s=>Math.floor(s/7),octCls=s=>oct(s)>0?' hi':oct(s)<0?' lo':'',octMark=s=>oct(s)>0?'<b class="eiboct" aria-hidden="true"></b>':oct(s)<0?'<b class="eiboct lo" aria-hidden="true"></b>':'';
  const padsHTML=L=>L.map((s,i)=>{const n=EB.nameOf(fam,s);return `<button class="eibpad${octCls(s)}" data-pad="${s}"${sol!=='none'?` data-sol="${EB.solOf(s)}"`:''} style="--c:${EB.colOf(n)};--i:${i}" aria-label="Note ${n.replace(/\d/,'').toUpperCase()}">${octMark(s)}</button>`}).join('');
  const root=document.createElement('div');root.className='eib duetroot'+(RM?' rm':'')+(sol!=='none'?' solpads':'')+(sol==='pads+strip'?' solstrip':'');root.id='duet';if(api.color)api.gs.style.setProperty('--ec',api.color);
  root.innerHTML=`<div class="eibmid">
      <div class="eibbeads" aria-hidden="true">${'<i></i>'.repeat(D.TURNS.length)}</div>
      <div class="eibstrip" aria-live="polite"><div class="eibrow eibask" aria-label="Your friend's tune"></div><div class="eibdiv" aria-hidden="true"><span>Friend</span><i></i><span>You</span></div><div class="eibrow eibans" aria-label="Your tune"></div><i class="eibspark"></i></div>
    </div>
    <div class="eibpads listen" role="group" aria-label="Notes">${padsHTML(pads)}</div>`;
  api.gs.appendChild(root);api.gs.classList.add('duetgame');if(RM)api.gs.classList.add('eibrm');
  // voice switcher (the same pill as Echo It Back)
  const prevVoice=document.getElementById('eibvoice');if(prevVoice)prevVoice.remove();
  const voiceBtn=document.createElement('button');voiceBtn.className='eibvoice';voiceBtn.id='eibvoice';voiceBtn.type='button';voiceBtn.hidden=true;voiceBtn.dataset.duet='1';
  const topBar=api.gs.parentNode&&api.gs.parentNode.querySelector('.top'),quitBtn=topBar&&topBar.querySelector('#quit');
  if(topBar&&quitBtn)topBar.insertBefore(voiceBtn,quitBtn);else root.appendChild(voiceBtn);
  function syncVoiceBtn(){if(!W.SongJar)return;const U=SongJar.unlockedVoices();if(U.length<=1){voiceBtn.hidden=true;return}
    const v=SongJar.activeVoice();voiceBtn.hidden=false;voiceBtn.innerHTML=`<span class="eibvi">${v.icon}</span><span>${v.short}</span>`;voiceBtn.setAttribute('aria-label','Instrument voice: '+v.label+'. Tap to switch')}
  syncVoiceBtn();voiceBtn.onclick=()=>{if(!W.SongJar)return;SongJar.cycleVoice();syncVoiceBtn();EB.playNote(fam,4,{vol:.75})};
  const ask=root.querySelector('.eibask'),ans=root.querySelector('.eibans'),padBox=root.querySelector('.eibpads'),spark=root.querySelector('.eibspark'),
    beads=[...root.querySelectorAll('.eibbeads i')],icon=fr.querySelector('.dueticon');
  EB._pure.padsLayout(padBox,pads.length);
  const padEl=s=>padBox.querySelector(`[data-pad="${s}"]`);
  const light=(s,ms)=>{const p=padEl(s);if(!p)return;p.classList.add('on');setTimeout(()=>p.classList.remove('on'),ms||260)};
  const layoutRow=(row,n)=>{row.classList.toggle('two',n>4);row.style.setProperty('--cols',n>4?Math.ceil(n/2):Math.max(1,n))};
  const say=(t,ms)=>api.talk&&api.talk(t,ms||2000);
  const noteMs=Math.max(V.tempo.min_note_ms||120,60000/bpm);
  function glow(who){pair.classList.toggle('turn-friend',who==='friend');pair.classList.toggle('turn-child',who==='child');pair.classList.toggle('turn-both',who==='both')}
  function showIcon(k){icon.className='dueticon '+(k||'');icon.hidden=!k}
  let learned=null,phase='idle',turn=-1,kind='echo',asked=[],answer=[],prev=null,gapT=null,waitT=null,idles=0,cheerN=0;
  const seq=ev=>{const M=W.Music,h=M&&M.seq?M.seq(ev):null;if(h)SEQS.push(h);else ev.forEach(e=>setTimeout(()=>e.fn(null),e.t*1000))};
  const cue=(w,f)=>{if(W.Music&&Music.cue)Music.cue(w,()=>{if(tok===TOK)f()});else if(tok===TOK)f()};
  // notes = [{s, harm?}]; who = 'friend' | 'child' | 'both'
  function sing(notes,row,who,done,o){o=o||{};phase=o.keepPhase||'listen';padBox.classList.add('listen');padBox.classList.remove('turn');glow(who);
    layoutRow(row,notes.length);row.innerHTML=notes.map(x=>EB.noteHTML(fam,x.s,TPB)).join('');const els=[...row.children];
    const singers=who==='both'?[fr,cr]:[who==='friend'?fr:cr];singers.forEach(e=>e.classList.add('eibsing'));
    const k=noteMs*(o.slow?1.2:1);let t=300;const ev=[];
    notes.forEach((x,i)=>{ev.push({t:t/1000,fn:w=>{const p=EB.playNote(fam,x.s,{vol:o.soft?.8:1,when:w});if(x.harm!=null)EB.playNote(fam,x.harm,{vol:.55,when:w});
      cue(w,()=>{light(x.s,Math.min(420,k*.8));els.forEach(z=>z.classList.remove('lit'));if(els[i])els[i].classList.add('lit');
      if(!RM&&W.PIXEL&&W.PIXEL.dance)[fr,cr].forEach(e=>W.PIXEL.dance(e.querySelector('.px-echo'),i))});return p}});   // Tier 2: both Echoes dance to the beat
      t+=k});
    seq(ev);later(t+250,()=>{els.forEach(z=>z.classList.remove('lit'));fr.classList.remove('eibsing');cr.classList.remove('eibsing');done&&done()})}
  function favorStep(){try{const M=W.MusicSkill;return M&&typeof M.duetFavor==='function'?M.duetFavor(kind,poolOf(pads)):null}catch(e){return null}}
  function nextTurn(){turn++;if(turn>=D.TURNS.length)return visitEnd();kind=D.TURNS[turn];idles=0;ans.innerHTML='';ask.innerHTML='';
    P.duetSeed=(P.duetSeed||0)+1;EB.Songbook.save(book);
    // Phase 2 (Wave 5.2): on the second echo turn the friend sings one of the child's found tunes (Song Jar) that fits these pads
    learned=null;if(kind==='echo'&&turn===2&&W.SongJar&&SongJar.duetTunes){const L=SongJar.duetTunes(pads).filter(t=>t.steps.length>=3&&t.steps.length<=8);if(L.length)learned=L[(P.duetSeed||0)%L.length]}
    asked=learned?learned.steps.slice():phrase(pads,len,(seed0+Math.imul(P.duetSeed,7919))>>>0,kind==='finish'?'question':'echo',prev,favorStep());prev=asked;
    showIcon(kind);glow('friend');say(learned?COPY.learned.replace('{t}',learned.title):turn===0?COPY.hello:COPY.friend,learned?2400:1800);
    if(turn===0&&W.FamilyMusic&&W.FamilyMusic.colourNote)later(500,()=>{const m=W.FamilyMusic.colourNote(fam,0);if(m!=null)EB.playNote(fam,0,{midi:m,vol:.4})});   // Wave 6+: the child's family colour tone opens the visit
    later(turn===0?1700:learned?1500:700,()=>sing(asked.map(s=>({s})),ask,'friend',childTurn))}
  function childTurn(){phase='child';answer=[];ans.innerHTML='';layoutRow(ans,asked.length);padBox.classList.remove('listen');padBox.classList.add('turn');glow('child');
    say(kind==='finish'?COPY.finish:COPY.echo,1800);clearTimeout(waitT);waitT=later((EB.data.timing&&EB.data.timing.answer_wait_ms)||7000,idle)}
  function idle(){if(phase!=='child'||answer.length)return;idles++;
    if(idles===1){say(COPY.again,1800);later(1200,()=>sing(asked.map(s=>({s})),ask,'friend',childTurn,{slow:true,soft:true}))}}
  function sparkle(size){spark.className='eibspark '+size;void spark.offsetWidth;spark.classList.add('go');setTimeout(()=>{spark.className='eibspark'},RM?500:900)}
  const pickLine=L=>L[(cheerN++)%L.length];
  function endTurn(){clearTimeout(gapT);clearTimeout(waitT);if(phase!=='child'||!answer.length)return;phase='react';padBox.classList.remove('turn');showIcon(null);
    const mine=answer.map(a=>a.s);api.onTurn&&api.onTurn();beads.forEach((b,i)=>b.classList.toggle('on',i<=turn));
    if(kind==='echo'){const r=EB.matchTune(asked,mine),good=r!=='new';
      sparkle(good?'big':'small');api.react&&api.react(good?'happy':'delighted');say(good?pickLine(r==='same'?COPY.same:COPY.close):pickLine(COPY.fresh),2000);
      return later(good?1000:1600,()=>{root.classList.add('duet');   // together: the friend joins in, a third away
        sing((good?asked:mine).map(s=>({s,harm:harmOf(fam,s)})),good?ask:ans,'both',()=>{root.classList.remove('duet');later(400,nextTurn)})})}
    // finish: the friend sings the child's ending back, then both land together on a home note
    sparkle('big');api.react&&api.react('delighted');say(pickLine(COPY.finishCheer),2200);
    later(1200,()=>sing(mine.map(s=>({s})),ans,'friend',()=>{const e=togetherEnd(fam,pads,mine[mine.length-1]);root.classList.add('duet');
      sing([{s:e.home,harm:e.harm},{s:e.home,harm:e.harm}],ask,'both',()=>{root.classList.remove('duet');later(500,nextTurn)},{slow:true})}))}
  function visitEnd(){phase='end';showIcon(null);sparkle('big');api.react&&api.react('delighted');say(COPY.bye,2600);root.classList.add('duet');
    const last=(prev||[0]).slice(-4).map(s=>({s,harm:harmOf(fam,s)}));
    later(600,()=>sing(last,ask,'both',()=>{root.classList.remove('duet');phase='done';later(1400,()=>api.onDone&&api.onDone(true))},{slow:true}))}
  const same=(a,b)=>a.length===b.length&&a.every((x,i)=>b[i]&&b[i].s===x);
  const input=EB.PadInput(padBox,{down(s){EB.playNote(fam,s);const p=padEl(s);if(p)p.classList.add('on');if(p&&W.GFX3)GFX3.trail(p,(s+3)/12);   // pass 3: pitch-reactive note trail
      if(phase!=='child')return;answer.push({s,t:Date.now()});layoutRow(ans,Math.max(asked.length,answer.length));ans.insertAdjacentHTML('beforeend',EB.noteHTML(fam,s,TPB,'lit'));
      const kids=ans.children;if(kids.length>1)kids[kids.length-2].classList.remove('lit');
      clearTimeout(waitT);clearTimeout(gapT);
      if(kind==='echo'?answer.length>=asked.length+2:answer.length>=8)return endTurn();
      gapT=later(kind==='echo'&&same(asked,answer)?900:1700,endTurn)},
    up(s){const p=padEl(s);if(p)setTimeout(()=>p.classList.remove('on'),120)}});
  cur={root,input,api,pair,get pads(){return pads},get phase(){return phase},get turn(){return turn},get kind(){return kind},get asked(){return asked.slice()},
    get answer(){return answer.map(a=>a.s)},get friend(){return ffam},get len(){return len},get learned(){return learned},endTurn};
  glow(null);later(300,nextTurn);return cur}
Object.assign(D,{start,stop,phrase,poolOf,togetherEnd,friendOf,_pure:{phrase,poolOf,togetherEnd,friendOf,STABLE,OPEN,harmOf}});
Object.defineProperty(D,'cur',{get:()=>cur});
W.Duet=D;if(typeof module!=='undefined')module.exports=D;
})(typeof window!=='undefined'?window:globalThis);
