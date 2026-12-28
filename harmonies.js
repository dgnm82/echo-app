// Harmonies (Wave 6+ Music Curriculum, Dec 24): gentle, zero-pressure ear-training and harmony by ear.
// Play -> Music -> Harmonies. Two ways to play, picked with two big buttons (never a level or age word):
//   Sing it back  - Echo sings a short phrase in its family's own scale colour; the child sings it back on the pads.
//                   Judged warmly with EchoBack.matchTune: same / close -> harmony bloom; anything else -> "Ooh, a new tune!" and Echo
//                   sings the phrase once more, a little slower. No fail state.
//   Play harmony  - Echo sings one note once, then it is quiet; the child taps a note beside it and hears both notes together. A sweet harmony (3rd, 5th, 6th, octave, or the family's own
//                   colour tone) blooms into a chord with Echo. Any other note is still welcome: Echo answers with a sweet one.
// Optional soft glow hints ("Glow hints" pill, off until the child asks). Every basic note is on the pads from the start (the full
// Echo It Back pad set, never locked). After a bloom the child can hear it again, try another, or save the tune with the optional
// Save tune button (Song Jar "My tunes"); nothing is ever saved automatically.
// Audio goes through EchoBack.playNote (the family's recorded notes / chosen voice, warm Tone chain, Music on/off), on the audio clock
// (Music.seq). Never resumes a context held by Sound.hold.
(function(W){'use strict';
const EB=W.EchoBack,H={title:'Harmonies',short:'Harmonies'};
const COPY={pick:'Pick a game!',listen:'Listen to me!',turn:'Your turn! Sing it back!',hold:'Here is my note! Tap another note to hear it with mine.',
  same:['Same! You sang it back!','Wonderful! Just like mine!','You heard it! Beautiful!'],
  close:['So close! That sounded lovely!','Nearly the same! Great singing!'],
  fresh:['Ooh, a new tune! I like it!','A new song! Lovely!'],again:'Here it is again, a little slower.',
  bloom:['Our notes bloom together!','What a sweet harmony!','Listen, we made a chord!'],
  other:['Nice note! Here is a sweet one with mine.','Lovely! Listen to this sweet one with mine.'],
  sameNote:'That\'s my note! Try a different one beside it.',mine:'Here is your tune, with my harmony!'};
const mod7=x=>((x%7)+7)%7;
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
let TOK=0,cur=null,SEQS=[];
function stop(){TOK++;if(cur&&cur.stopHold)cur.stopHold();if(cur&&cur.hush)cur.hush();SEQS.splice(0).forEach(h=>{try{h.stop()}catch(e){}});
  if(typeof document==='undefined')return;const vb=document.getElementById('eibvoice');if(vb&&vb.dataset.harm)vb.remove();
  if(cur){cur.input.off();if(cur.root.parentNode)cur.root.remove();const gs=document.getElementById('gs');if(gs)gs.classList.remove('harmgame');cur=null}}
// ---- pure helpers
const F6=()=>W.FamilyMusic||null;
function midiOf(fam,s){return EB.midiOf(fam,s)}
// sweet harmony: the interval in semitones between Echo's held note and the child's note
function sweet(fam,held,s){if(s===held)return null;const d=Math.abs(midiOf(fam,s)-midiOf(fam,held)),iv=d%12===0?12:d%12;
  const colour=F6()&&F6().prof(fam)?F6().prof(fam).colour:null;
  if([3,4,7,8,9].includes(iv)||iv===12)return iv;
  if(colour!=null&&iv===colour)return iv;   // the family's own colour tone (Lydian raised 4th, Dorian minor 3rd, Mixolydian flat 7th)
  return null}
// ear-training phrase: the family motif, moved to start on a pad, kept on the pads, length 3-5
function phraseFor(fam,pads,round){const F=F6(),m=F?F.motif(fam):[0,2,4],len=Math.min(5,3+(round%3)),out=[];
  for(let i=0;i<len;i++){let s=m[i%m.length]+(i>=m.length?7:0);if(!pads.includes(s))s=m[i%m.length];if(!pads.includes(s))s=pads.includes(0)?0:pads[0];out.push(s)}
  if(round%2&&out.length>2)out.reverse();   // every other round, the phrase comes back down
  return out}
function heldFor(fam,pads,round){const c=[0,4,2,5,1].map(x=>x).filter(s=>pads.includes(s));return c.length?c[round%c.length]:pads[0]}
// api: {gs, fam, lowfx, color, talk(text,ms), react(e), onTurn()}   onTurn: a finished round (Play-need credit, like Echo It Back / Duet)
function start(api){if(EB.stop)EB.stop();stop();const fam=api.fam,RM=!!api.lowfx;
  const tok=++TOK,later=(ms,f)=>setTimeout(()=>{if(tok===TOK)f()},ms);
  const pads=EB.padsFor(fam,4).slice().sort((a,b)=>a-b);   // every basic note, from the start
  // Cohesion P2: api.myTune = the child's newest saved or found tune ({title, steps}); "My tune" plays Harmonies over it: Echo sings it with
  // a harmony note under every note, then the child sings it back. Steps are moved onto the nearest pad, at most 6 notes.
  const mine=api.myTune&&Array.isArray(api.myTune.steps)&&api.myTune.steps.length>=2?{title:String(api.myTune.title||'My tune'),steps:api.myTune.steps.slice(0,6).map(s=>pads.reduce((b,p)=>Math.abs(p-s)<Math.abs(b-s)?p:b,pads[0]))}:null;
  const oct=s=>Math.floor(s/7),octCls=s=>oct(s)>0?' hi':oct(s)<0?' lo':'',octMark=s=>oct(s)>0?'<b class="eiboct" aria-hidden="true"></b>':oct(s)<0?'<b class="eiboct lo" aria-hidden="true"></b>':'';
  const padsHTML=L=>L.map((s,i)=>{const n=EB.nameOf(fam,s);return '<button class="eibpad'+octCls(s)+'" data-pad="'+s+'" style="--c:'+EB.colOf(n)+';--i:'+i+'" aria-label="Note '+(i+1)+'">'+octMark(s)+'</button>'}).join('');
  const root=document.createElement('div');root.className='eib harmroot'+(RM?' rm':'');root.id='harm';if(api.color)api.gs.style.setProperty('--ec',api.color);
  root.dataset.fam=fam;root.dataset.mode=(F6()&&F6().prof(fam))?F6().prof(fam).mode:'Major';
  root.innerHTML='<div class="eibmid">'+
      '<div class="harmmodes'+(mine?' three':'')+'" role="group" aria-label="Harmonies games"><button type="button" class="harmmode on" data-hm="echo" aria-pressed="true">🎵 Sing it back</button><button type="button" class="harmmode" data-hm="harmony" aria-pressed="false">🌸 Play harmony</button>'+(mine?'<button type="button" class="harmmode" data-hm="mine" aria-pressed="false">🎶 My tune</button>':'')+'</div>'+
      '<div class="eibstrip" aria-live="polite"><div class="eibrow eibask" aria-label="Echo\'s notes"></div><div class="eibdiv" aria-hidden="true"><span>Echo</span><i></i><span>You</span></div><div class="eibrow eibans" aria-label="Your notes"></div><i class="eibspark"></i><i class="harmbloom" aria-hidden="true"></i></div>'+
      '<div class="harmacts"><button type="button" class="harmbtn" id="harmagain" hidden>🔁 Hear it again</button><button type="button" class="harmbtn next" id="harmnext" hidden>Next ▶</button><button type="button" class="harmbtn pick" id="harmpick" hidden>✨ Pick this one!</button><button type="button" class="eibsave" id="harmsave" hidden>✨ Save tune</button></div>'+
      '<button type="button" class="harmhint" id="harmhint" aria-pressed="false">💡 Glow hints</button>'+
    '</div>'+
    '<div class="eibpads listen" role="group" aria-label="Notes">'+padsHTML(pads)+'</div>'+
    '<div class="eibtiles harmtiles'+(mine?' three':'')+'" id="harmtiles"><button class="eibtile big" data-hm="echo"><span class="harmico">🎵</span><span>Sing it back</span></button><button class="eibtile big" data-hm="harmony"><span class="harmico">🌸</span><span>Play harmony</span></button>'+
      (mine?'<button class="eibtile big harmmine" data-hm="mine"><span class="harmico">🎶</span><span>'+esc(mine.title)+'</span></button>':'')+'</div>';
  api.gs.appendChild(root);api.gs.classList.add('harmgame');if(RM)api.gs.classList.add('eibrm');
  // voice pill (same as Echo It Back / Duet)
  const prevVoice=document.getElementById('eibvoice');if(prevVoice)prevVoice.remove();
  const voiceBtn=document.createElement('button');voiceBtn.className='eibvoice';voiceBtn.id='eibvoice';voiceBtn.type='button';voiceBtn.hidden=true;voiceBtn.dataset.harm='1';
  const topBar=api.gs.parentNode&&api.gs.parentNode.querySelector('.top'),quitBtn=topBar&&topBar.querySelector('#quit');
  if(topBar&&quitBtn)topBar.insertBefore(voiceBtn,quitBtn);else root.appendChild(voiceBtn);
  function syncVoiceBtn(){if(!W.SongJar||!SongJar.unlockedVoices)return;const U=SongJar.unlockedVoices();if(U.length<=1){voiceBtn.hidden=true;return}
    const v=SongJar.activeVoice();voiceBtn.hidden=false;voiceBtn.innerHTML='<span class="eibvi">'+v.icon+'</span><span>'+v.short+'</span>';voiceBtn.setAttribute('aria-label','Instrument voice: '+v.label+'. Tap to switch')}
  syncVoiceBtn();voiceBtn.onclick=()=>{if(!W.SongJar)return;SongJar.cycleVoice();syncVoiceBtn();EB.playNote(fam,4,{vol:.75})};
  const ask=root.querySelector('.eibask'),ans=root.querySelector('.eibans'),padBox=root.querySelector('.eibpads'),spark=root.querySelector('.eibspark'),
    bloomEl=root.querySelector('.harmbloom'),tiles=root.querySelector('#harmtiles'),againBtn=root.querySelector('#harmagain'),nextBtn=root.querySelector('#harmnext'),
    saveBtn=root.querySelector('#harmsave'),hintBtn=root.querySelector('#harmhint'),pickBtn=root.querySelector('#harmpick');
  EB._pure.padsLayout(padBox,pads.length);
  const padEl=s=>padBox.querySelector('[data-pad="'+s+'"]');
  const light=(s,ms)=>{const p=padEl(s);if(!p)return;p.classList.add('on');setTimeout(()=>p.classList.remove('on'),ms||260)};
  const layoutRow=(row,n)=>{row.classList.toggle('two',n>4);row.style.setProperty('--cols',n>4?Math.ceil(n/2):Math.max(1,n))};
  const say=(t,ms)=>api.talk&&api.talk(t,ms||2200);
  // quiet bubble: the words show, but Echo does not chirp (talk quiet), so the harmony notes stay the clear sound
  const quietSay=(t,ms)=>api.talk&&api.talk({text:t,quiet:true},ms||2200);
  const echoEl=()=>document.getElementById('cr');
  const seq=ev=>{const M=W.Music,h=M&&M.seq?M.seq(ev):null;if(h)SEQS.push(h);else ev.forEach(e=>setTimeout(()=>e.fn(null),e.t*1000))};
  const cue=(w,f)=>{if(W.Music&&Music.cue)Music.cue(w,()=>{if(tok===TOK)f()});else if(tok===TOK)f()};
  let turns=0,lastSteps=null;
  // Cohesion P2: every 4 finished turns the session ends warmly on the shared music end card (api.onDone), unless the child already moved on
  const turnDone=()=>{round++;turns++;if(api.onTurn)try{api.onTurn()}catch(e){}
    if(turns%4===0&&api.onDone){const t=turns;later(2200,()=>{if(phase==='done'&&turns===t)try{api.onDone({turns:t,steps:lastSteps,mode})}catch(e){}})}};
  let mode=null,phase='pick',round=0,asked=[],answer=[],held=null,hints=false,lastBloom=null,gapT=null,cheerN=0,blooms=0,log=[];
  // Cohesion P4: Play harmony holds Echo's note for the whole child turn (Sound.drone), and a pad tap only previews a note beside it;
  // the child locks in with "Pick this one!". previewNote = the last note tried (not Echo's own note).
  // Harmonies audio fix (Dec 27): no constant drone. Echo sings the given note once at the round start, then it is quiet while the child
  // thinks; "Hear my note" (or tapping Echo's marked pad) sings it alone again. A pad tap plays the given note + the tapped note together
  // as one short two-note chord, and a new tap cuts the previous chord cleanly so quick tries stay crisp.
  let holding=false,previewNote=null,tried=[],PVG=0,PVS=[];
  function hush(){PVG++;PVS.splice(0).forEach(v=>{try{v.stop()}catch(e){}})}
  function chordNotes(list){hush();const g=PVG;list.forEach(s=>{const p=EB.playNote(fam,s,{vol:1});
    if(p&&p.then)p.then(v=>{if(!v)return;if(g!==PVG){try{v.stop()}catch(e){}return}PVS.push(v)});else if(p&&p.stop)PVS.push(p)})}
  function startHold(){if(held==null)return;holding=true;againBtn.textContent='🔁 Hear my note';againBtn.hidden=false;
    const p=padEl(held);if(p){p.classList.add('held');if(!p.querySelector('.echonote'))p.insertAdjacentHTML('beforeend','<b class="echonote" aria-hidden="true">Echo\'s note</b>')}}
  function stopHold(){holding=false;if(againBtn.textContent!=='🔁 Hear it again'){againBtn.hidden=true;againBtn.textContent='🔁 Hear it again'}
    padBox.querySelectorAll('.held').forEach(p=>p.classList.remove('held'));padBox.querySelectorAll('.echonote').forEach(b=>b.remove());clearTry()}
  function clearTry(){padBox.querySelectorAll('.trysweet,.tryrub,.trysame').forEach(p=>p.classList.remove('trysweet','tryrub','trysame'));padBox.querySelectorAll('.tryspark').forEach(b=>b.remove())}
  function hidePick(){pickBtn.hidden=true}
  function harmonyPreview(s){if(phase!=='child'||mode!=='harmony')return;clearTry();const p=padEl(s);
    if(s===held){if(p)p.classList.add('trysame');chordNotes([held]);quietSay(COPY.sameNote,2400);log.push({mode:'harmony',held,preview:s,same:true});return}
    previewNote=s;tried.push(s);const iv=sweet(fam,held,s);chordNotes([held,s]);
    if(p){p.classList.add(iv!=null?'trysweet':'tryrub');if(iv!=null&&!RM)p.insertAdjacentHTML('beforeend','<i class="tryspark" aria-hidden="true">♪</i>')}
    layoutRow(ans,1);ans.innerHTML=EB.noteHTML(fam,s,12,'lit');
    log.push({mode:'harmony',held,preview:s,sweet:iv});pickBtn.hidden=false;
    quietSay(iv!=null?'Ooh, those blend together! Try another, or tap Pick this one!':'Hmm, that one rubs a little. Try another note!',2400)}
  function lockPick(){if(phase!=='child'||mode!=='harmony'||previewNote==null)return;const s=previewNote;hidePick();clearTry();stopHold();hush();harmonyPick(s)}
  pickBtn.onclick=()=>lockPick();
  const pickLine=L=>L[(cheerN++)%L.length];
  // Cohesion P2: musical visual feedback. Each sung note sends a pitch-coloured note sparkle up from its note, the stage glows softly on
  // the beat and the Echo sways / bops with it (Tier 2 dance frames, PIXEL.dance). Calm mode: the soft glow only (GFX3.pulse skips it too).
  let beats=0;const fx={trails:0,pulses:0,dances:0};
  function beatFx(i,s,el){beats++;if(W.GFX3){GFX3.pulse(root);fx.pulses++;if(el&&!RM&&GFX3.trail){GFX3.trail(el,Math.max(0,Math.min(1,(s+3)/12)));fx.trails++}}
    if(!RM&&W.PIXEL&&PIXEL.dance){PIXEL.dance('#cr .px-echo',beats);fx.dances++}}
  function sparkle(size){spark.className='eibspark '+size;void spark.offsetWidth;spark.classList.add('go');setTimeout(()=>{spark.className='eibspark'},RM?500:900)}
  function clearHints(){padBox.querySelectorAll('.hintglow').forEach(p=>p.classList.remove('hintglow'))}
  function showHints(){clearHints();if(!hints||phase!=='child')return;
    if(mode==='echo'||mode==='mine'){const s=asked[answer.length];const p=s!=null&&padEl(s);if(p)p.classList.add('hintglow')}
    else if(mode==='harmony'&&held!=null)pads.forEach(s=>{if(sweet(fam,held,s)!=null)padEl(s).classList.add('hintglow')})}
  function hideActs(){pickBtn.hidden=true;againBtn.hidden=true;nextBtn.hidden=true;saveBtn.hidden=true;saveBtn.disabled=false;saveBtn.classList.remove('saved');saveBtn.textContent='✨ Save tune'}
  function showActs(steps){againBtn.hidden=false;nextBtn.hidden=false;if(steps&&steps.length>=2)lastSteps=steps.slice();
    const canSave=W.SongJar&&SongJar.saveMyTune&&steps&&steps.length>=2;saveBtn.hidden=!canSave;saveBtn.dataset.steps=canSave?steps.join(','):''}
  saveBtn.onclick=()=>{const steps=(saveBtn.dataset.steps||'').split(',').filter(x=>x!=='').map(Number);if(steps.length<2||!W.SongJar)return;
    SongJar.saveMyTune({steps,ticks:steps.map(()=>12),bpm:96,fam});saveBtn.disabled=true;saveBtn.classList.add('saved');saveBtn.textContent='Saved in Jar! ✓'};
  hintBtn.onclick=()=>{hints=!hints;hintBtn.setAttribute('aria-pressed',hints?'true':'false');hintBtn.classList.toggle('on',hints);showHints()};
  // sing notes [{s, with:[steps]}] on the audio clock; lights pads and note row
  function sing(notes,row,done,o){o=o||{};const my=++singing;phase=o.keepPhase||'listen';padBox.classList.add('listen');padBox.classList.remove('turn');clearHints();
    if(row){layoutRow(row,notes.length);row.innerHTML=notes.map(x=>EB.noteHTML(fam,x.s,12)).join('')}const els=row?[...row.children]:[];
    const e=echoEl();if(e)e.classList.add('eibsing');const k=o.slow?760:600;let t=320;const ev=[];
    notes.forEach((x,i)=>{ev.push({t:t/1000,fn:w=>{if(my!==singing)return null;const p=EB.playNote(fam,x.s,{vol:o.soft?.8:1,when:w});
        (x.with||[]).forEach(h=>EB.playNote(fam,h,{vol:.9,when:w}));
        cue(w,()=>{if(my!==singing)return;light(x.s,Math.min(440,k*.8));(x.with||[]).forEach(h=>light(h,Math.min(440,k*.8)));els.forEach(z=>z.classList.remove('lit'));if(els[i])els[i].classList.add('lit');
          beatFx(i,x.s,els[i]);
          if(!RM&&W.PIXEL&&W.PIXEL.react)W.PIXEL.react('sing')});return p}});t+=x.hold?k*1.8:k});
    seq(ev);later(t+260,()=>{if(my!==singing)return;els.forEach(z=>z.classList.remove('lit'));if(e)e.classList.remove('eibsing');done&&done()})}
  let singing=0;
  function childTurn(){phase='child';padBox.classList.remove('listen');padBox.classList.add('turn');
    (mode==='harmony'?quietSay:say)(mode==='harmony'?COPY.hold:COPY.turn,2200);showHints()}
  function bloom(){blooms++;root.classList.add('bloom');bloomEl.classList.remove('go');void bloomEl.offsetWidth;bloomEl.classList.add('go');sparkle('big');
    const e=echoEl();if(e&&!RM){e.classList.remove('eibhit');void e.offsetWidth;e.classList.add('eibhit')}
    api.react&&api.react('delighted');later(RM?700:1500,()=>root.classList.remove('bloom'))}
  // ---- Sing it back
  function echoRound(replay){hideActs();answer=[];ans.innerHTML='';
    if(!replay){asked=mode==='mine'?mine.steps.slice():phraseFor(fam,pads,round)}
    log.push({mode:mode==='mine'?'mine':'echo',asked:asked.slice(),replay:!!replay});
    say(replay?COPY.again:mode==='mine'?COPY.mine:COPY.listen,2200);
    const harm=s=>F6()?F6().harmStep(fam,s,null):s+2;
    sing(asked.map(s=>mode==='mine'&&!replay?{s,with:[harm(s)]}:{s}),ask,childTurn,{slow:replay,soft:replay})}
  function echoEnd(){if(phase!=='child'||!answer.length)return;phase='react';clearTimeout(gapT);padBox.classList.remove('turn');clearHints();
    const mine=answer.slice(),r=EB.matchTune(asked,mine),good=r!=='new';
    log.push({mode:'echo',answer:mine,result:r});
    if(good){bloom();quietSay(pickLine(r==='same'?COPY.same:COPY.close),2200);
      const harm=s=>F6()?F6().harmStep(fam,s,null):s+2;
      lastBloom={notes:asked.map(s=>({s,with:[harm(s)]}))};
      return later(900,()=>{root.classList.add('duet');sing(lastBloom.notes,ask,()=>{root.classList.remove('duet');phase='done';turnDone();showActs(mine)},{keepPhase:'react'})})}
    sparkle('small');api.react&&api.react('happy');quietSay(pickLine(COPY.fresh),2000);
    later(1500,()=>{quietSay(COPY.again,1800);sing(asked.map(s=>({s})),ask,()=>{phase='done';showActs(mine);nextBtn.hidden=false},{slow:true,soft:true,keepPhase:'react'})})}
  // ---- Play harmony
  function harmonyRound(){hideActs();answer=[];ans.innerHTML='';held=heldFor(fam,pads,round);
    log.push({mode:'harmony',held});quietSay(COPY.listen,1800);
    previewNote=null;tried=[];stopHold();hush();
    sing([{s:held,hold:true}],ask,()=>{childTurn();startHold()})}
  function harmonyPick(s){if(phase!=='child')return;phase='react';clearHints();padBox.classList.remove('turn');padBox.querySelectorAll('.held').forEach(p=>p.classList.remove('held'));
    answer=[s];layoutRow(ans,1);ans.innerHTML=EB.noteHTML(fam,s,12,'lit');
    const iv=sweet(fam,held,s);log.push({mode:'harmony',held,played:s,sweet:iv});
    if(iv!=null){bloom();quietSay(pickLine(COPY.bloom),2400);
      const third=F6()?F6().harmStep(fam,Math.max(held,s),null):Math.max(held,s)+2;
      const chord=[held,s].concat(third!==held&&third!==s&&pads.includes(third)?[third]:[]);
      lastBloom={chord,held,s};
      return later(500,()=>chordBloom(chord,()=>{phase='done';turnDone();showActs([held,s])}))}
    sparkle('small');api.react&&api.react('happy');
    if(s===held)quietSay(COPY.sameNote,2200);else quietSay(pickLine(COPY.other),2400);
    const sw=pads.filter(x=>sweet(fam,held,x)!=null).sort((a,b)=>Math.abs(a-held)-Math.abs(b-held))[0];
    lastBloom={chord:[held,sw!=null?sw:held],held,s:sw};
    later(700,()=>{EB.playNote(fam,held,{vol:1});if(sw!=null)EB.playNote(fam,sw,{vol:1});light(held,700);if(sw!=null)light(sw,700);
      later(1400,()=>{phase='done';turnDone();showActs(null);againBtn.hidden=false;nextBtn.hidden=false;saveBtn.hidden=true})})}
  function chordBloom(chord,done){const my=++singing;const e=echoEl();if(e)e.classList.add('eibsing');
    const ev=[];
    chord.forEach((s,i)=>ev.push({t:.05,fn:w=>{if(my!==singing)return null;const p=EB.playNote(fam,s,{vol:1,when:w});cue(w,()=>{light(s,900);beatFx(i,s,padEl(s))});return p}}));

    seq(ev);later(700+900+300,()=>{if(e)e.classList.remove('eibsing');done&&done()})}
  function next(){if(!mode)return;stopHold();hush();hideActs();if(mode==='harmony')harmonyRound();else echoRound(false)}
  function setMode(m){stopHold();hush();hidePick();previewNote=null;mode=m;round=0;tiles.hidden=true;root.querySelectorAll('.harmmode').forEach(b=>{const on=b.dataset.hm===m;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')});
    ask.innerHTML='';ans.innerHTML='';next()}
  tiles.querySelectorAll('[data-hm]').forEach(b=>b.onclick=()=>setMode(b.dataset.hm));
  root.querySelectorAll('.harmmode').forEach(b=>b.onclick=()=>{if(b.dataset.hm!==mode||phase==='done')setMode(b.dataset.hm)});
  nextBtn.onclick=()=>next();
  againBtn.onclick=()=>{if(mode==='harmony'&&phase==='child'&&held!=null){chordNotes([held]);light(held,700);return}   // hear the given note alone again
    if(!lastBloom)return;hideActs();phase='react';
    if(lastBloom.notes)sing(lastBloom.notes,ask,()=>{phase='done';showActs(answer.length?answer:asked)},{keepPhase:'react'});
    else chordBloom(lastBloom.chord,()=>{phase='done';againBtn.hidden=false;nextBtn.hidden=false})};
  const input=EB.PadInput(padBox,{down(s){if(!(phase==='child'&&mode==='harmony'))EB.playNote(fam,s);   // Play harmony turn: harmonyPreview plays the chord
      const p=padEl(s);if(p)p.classList.add('on');if(p&&W.GFX3)GFX3.trail(p,(s+3)/12);
      if(phase!=='child')return;
      if(mode==='harmony')return harmonyPreview(s);
      answer.push(s);layoutRow(ans,Math.max(asked.length,answer.length));ans.insertAdjacentHTML('beforeend',EB.noteHTML(fam,s,12,'lit'));
      const kids=ans.children;if(kids.length>1)kids[kids.length-2].classList.remove('lit');showHints();
      clearTimeout(gapT);if(answer.length>=asked.length+2)return echoEnd();
      gapT=later(answer.length>=asked.length?1100:1900,echoEnd)},
    up(s){const p=padEl(s);if(p)setTimeout(()=>p.classList.remove('on'),120)}});
  cur={root,input,api,get mode(){return mode},get phase(){return phase},get pads(){return pads.slice()},get asked(){return asked.slice()},get answer(){return answer.slice()},
    get held(){return held},get holding(){return holding},get droneOn(){return !!(W.Sound&&Sound.droneOn)},hush,get previewNote(){return previewNote},get tried(){return tried.slice()},lockPick,stopHold,preview:s=>harmonyPreview(s),get hints(){return hints},get turns(){return turns},get fx(){return Object.assign({},fx)},get mine(){return mine},get blooms(){return blooms},get round(){return round},log,setMode,next,sweet:s=>held==null?null:sweet(fam,held,s)};
  // family colour hello: Echo plays its family's own colour tone once (soft), so every family opens in its own scale colour
  function colourHello(){const F=F6();if(!F||!F.colourNote)return;const m=F.colourNote(fam,0);if(m==null)return;EB.playNote(fam,0,{midi:m,vol:.45});log.push({colour:m})}
  later(350,colourHello);say(COPY.pick,2200);return cur}
Object.assign(H,{start,stop,_pure:{sweet,phraseFor,heldFor}});
Object.defineProperty(H,'cur',{get:()=>cur});
W.Harmonies=H;if(typeof module!=='undefined')module.exports=H;
})(typeof window!=='undefined'?window:globalThis);
