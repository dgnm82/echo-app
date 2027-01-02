// Harmonies -> Live Band Harmony (Music overhaul, Jan 1 2027). A groove-driven harmony game for ages 5-10.
// Play -> Music -> Harmonies. Opens straight into the live groove (no picker wall):
//   Harmony Lock  - a warm backing groove (soft bass pulse + the Echo's family-scale melody) loops on the audio clock. As the Echo's
//                   melody note rings on the beat, the child taps any pad to harmonize. A sweet harmony (3rd, 5th, 6th, octave, or the
//                   family's own colour tone) locks in a Chord Bloom: golden Harmony Arc, petals, a soft band shimmer, Bloom Meter +1.
//                   Any other note is welcome too: it plays warmly with a misty ripple ("Ooh, spicy!"), so kids hear tension vs. sweet.
//   Sing With Me  - the family's motif (or "My tune": the child's newest saved / found tune) plays over the groove while floating target
//                   orbs guide the child to add a harmony note; then a harmonized playback, which can be saved with the optional
//                   Save tune button (never saved automatically).
// Optional Glow hints softly halo the sweet pads for the note the Echo is singing now.
// Audio goes through EchoBack.playNote (family recordings / chosen voice, warm Tone chain, Music on/off), scheduled on the audio clock.
(function(W){'use strict';
const EB=W.EchoBack,H={title:'Harmonies',short:'Harmonies'};
const COPY={lock:'The band is playing! When I sing, tap a note that sounds sweet with mine.',
  sing:'Sing with me! Tap the note in each floating orb.',mine:'Here is your tune! Add a harmony note to each orb.',
  bloom:['Our notes bloom together!','What a sweet harmony!','Listen, we made a chord!'],
  full:['Four blooms! Our band sounds beautiful!','The garden is in full bloom! Lovely harmony!'],
  spicy:['Ooh, spicy! Hear how it rubs?','Ooh, spicy! That one feels tense.'],
  away:['Try one step away!','Hmm, a little tense. Try one step away!'],
  same:'That\'s my note! Try one step away for a harmony.',
  hit:['Sweet!','Lovely harmony!','Yes, that blooms!'],
  done:['We sang it together in harmony!','Beautiful! Hear our harmony song?'],
  saved:'Saved in Jar! ✓'};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const BPM=92,BEAT=60/BPM,LOOP=16,NOTE_EVERY=2;
let TOK=0,cur=null;
const F6=()=>W.FamilyMusic||null;
function midiOf(fam,s){return EB.midiOf(fam,s)}
// sweet harmony: the interval in semitones between Echo's note and the child's note
function sweet(fam,held,s){if(s===held)return null;const d=Math.abs(midiOf(fam,s)-midiOf(fam,held)),iv=d%12===0?12:d%12;
  const colour=F6()&&F6().prof(fam)?F6().prof(fam).colour:null;
  if([3,4,7,8,9].includes(iv)||iv===12)return iv;
  if(colour!=null&&iv===colour)return iv;   // the family's own colour tone (Lydian raised 4th, Dorian minor 3rd, Mixolydian flat 7th)
  return null}
function phraseFor(fam,pads,round){const F=F6(),m=F?F.motif(fam):[0,2,4],len=Math.min(5,3+(round%3)),out=[];
  for(let i=0;i<len;i++){let s=m[i%m.length]+(i>=m.length?7:0);if(!pads.includes(s))s=m[i%m.length];if(!pads.includes(s))s=pads.includes(0)?0:pads[0];out.push(s)}
  if(round%2&&out.length>2)out.reverse();
  return out}
function heldFor(fam,pads,round){const c=[0,4,2,5,1].filter(s=>pads.includes(s));return c.length?c[round%c.length]:pads[0]}
// a sweet partner for a melody note: prefer a 3rd (2 scale steps), then a 5th, kept on the pads
function partner(fam,pads,s){for(const d of [2,-2,4,-4,5,-5,3,-3])if(pads.includes(s+d)&&sweet(fam,s,s+d)!=null)return s+d;
  const c=pads.filter(p=>sweet(fam,s,p)!=null);return c.length?c[0]:s}

let LIVE=null;
function stop(){TOK++;if(LIVE){LIVE.teardown();LIVE=null}
  if(typeof document==='undefined')return;const vb=document.getElementById('eibvoice');if(vb&&vb.dataset.harm)vb.remove();
  if(cur){cur.input.off();if(cur.root.parentNode)cur.root.remove();const gs=document.getElementById('gs');if(gs)gs.classList.remove('harmgame');cur=null}}

// api: {gs, fam, lowfx, color, myTune, talk(text,ms), react(e), onTurn(), onDone(r), onSave(tune)}
function start(api){if(EB.stop)EB.stop();stop();const fam=api.fam,RM=!!api.lowfx;
  const tok=++TOK,timers=new Set(),later=(ms,f)=>{const t=setTimeout(()=>{timers.delete(t);if(tok===TOK)f()},ms);timers.add(t);return t};
  const pads=EB.padsFor(fam,4).slice().sort((a,b)=>a-b);
  const mine=api.myTune&&Array.isArray(api.myTune.steps)&&api.myTune.steps.length>=2?{title:String(api.myTune.title||'My tune'),steps:api.myTune.steps.slice(0,6).map(s=>pads.reduce((b,p)=>Math.abs(p-s)<Math.abs(b-s)?p:b,pads[0]))}:null;
  const oct=s=>Math.floor(s/7),octCls=s=>oct(s)>0?' hi':oct(s)<0?' lo':'',octMark=s=>oct(s)>0?'<b class="eiboct" aria-hidden="true"></b>':oct(s)<0?'<b class="eiboct lo" aria-hidden="true"></b>':'';
  const padsHTML=L=>L.map((s,i)=>{const n=EB.nameOf(fam,s);return '<button class="eibpad'+octCls(s)+'" data-pad="'+s+'" style="--c:'+EB.colOf(n)+';--i:'+i+'" aria-label="Note '+(i+1)+'">'+octMark(s)+'</button>'}).join('');
  const root=document.createElement('div');root.className='eib harmroot hllive'+(RM?' rm':'');root.id='harm';if(api.color)api.gs.style.setProperty('--ec',api.color);
  root.dataset.fam=fam;root.dataset.mode=(F6()&&F6().prof(fam))?F6().prof(fam).mode:'Major';root.dataset.game='harmony';root.dataset.blooms='0';root.dataset.meter='0';
  const singLabel=mine?'🎶 My Tune':'🎶 Sing With Me';
  root.innerHTML='<div class="eibmid hlmid">'+
      '<div class="hlbar"><div class="harmmodes" role="group" aria-label="Harmonies games"><button type="button" class="harmmode on" data-hm="harmony" aria-pressed="true">🌸 Harmony Lock</button><button type="button" class="harmmode" data-hm="'+(mine?'mine':'sing')+'" aria-pressed="false">'+esc(singLabel)+'</button></div>'+
      '<div class="hlmeter" id="hlmeter" role="img" aria-label="Bloom meter: 0 of 4">'+[0,1,2,3].map(()=>'<i class="hlbud" aria-hidden="true"></i>').join('')+'</div></div>'+
      '<div class="hlstage"><canvas class="hl-canvas" aria-hidden="true"></canvas></div>'+
      '<div class="harmacts"><button type="button" class="harmhint" id="harmhint" aria-pressed="false">💡 Glow hints</button><button type="button" class="harmbtn" id="harmagain" hidden>🔁 Hear it again</button><button type="button" class="eibsave" id="harmsave" hidden>✨ Save tune</button></div>'+
    '</div>'+
    '<div class="eibpads turn" role="group" aria-label="Notes">'+padsHTML(pads)+'</div>';
  api.gs.appendChild(root);api.gs.classList.add('harmgame');if(RM)api.gs.classList.add('eibrm');
  // voice pill (same as Echo It Back / Duet)
  const prevVoice=document.getElementById('eibvoice');if(prevVoice)prevVoice.remove();
  const voiceBtn=document.createElement('button');voiceBtn.className='eibvoice';voiceBtn.id='eibvoice';voiceBtn.type='button';voiceBtn.hidden=true;voiceBtn.dataset.harm='1';
  const topBar=api.gs.parentNode&&api.gs.parentNode.querySelector('.top'),quitBtn=topBar&&topBar.querySelector('#quit');
  if(topBar&&quitBtn)topBar.insertBefore(voiceBtn,quitBtn);else root.appendChild(voiceBtn);
  function syncVoiceBtn(){if(!W.SongJar||!SongJar.unlockedVoices)return;const U=SongJar.unlockedVoices();if(U.length<=1){voiceBtn.hidden=true;return}
    const v=SongJar.activeVoice();voiceBtn.hidden=false;voiceBtn.innerHTML='<span class="eibvi">'+v.icon+'</span><span>'+v.short+'</span>';voiceBtn.setAttribute('aria-label','Instrument voice: '+v.label+'. Tap to switch')}
  syncVoiceBtn();voiceBtn.onclick=()=>{if(!W.SongJar)return;SongJar.cycleVoice();syncVoiceBtn();EB.playNote(fam,4,{vol:.75})};

  const padBox=root.querySelector('.eibpads'),meterEl=root.querySelector('#hlmeter'),hintBtn=root.querySelector('#harmhint'),
    saveBtn=root.querySelector('#harmsave'),againBtn=root.querySelector('#harmagain'),stage=root.querySelector('.hlstage'),cv=root.querySelector('.hl-canvas'),cx=cv.getContext('2d');
  EB._pure.padsLayout(padBox,pads.length);
  const padEl=s=>padBox.querySelector('[data-pad="'+s+'"]');
  const light=(s,ms)=>{const p=padEl(s);if(!p)return;p.classList.add('on');setTimeout(()=>p.classList.remove('on'),ms||260)};
  const quietSay=(t,ms)=>api.talk&&api.talk({text:t,quiet:true},ms||2200);
  const echoEl=()=>document.getElementById('cr');
  const pickLine=L=>L[(cheerN++)%L.length];
  let cheerN=0;

  // ---- pad colours (read from the rendered pads so the canvas matches the toy pads exactly)
  const padCol={};function colOfPad(s){if(padCol[s])return padCol[s];const p=padEl(s);let c=p?getComputedStyle(p).backgroundColor:'';
    if(!c||c==='rgba(0, 0, 0, 0)')c=['#FF6B6B','#FFA94D','#FFD43B','#69DB7C','#4DABF7','#748FFC','#B197FC','#F783AC'][((s%8)+8)%8];return padCol[s]=c}
  const rgba=(c,a)=>{const m=/rgba?\(([^)]+)\)/.exec(c);if(!m)return c;const p=m[1].split(',').map(x=>parseFloat(x));return 'rgba('+p[0]+','+p[1]+','+p[2]+','+a+')'};

  // ---- state
  let mode='harmony',phase='live',hints=false,blooms=0,meter=0,turns=0,round=0,held=null,heldBeat=-99,heldAt=0,bloomedBeat=-1,log=[];
  let lastSteps=null,asked=[],answer=[],song=null,fx={trails:0,pulses:0,dances:0},beatsSeen=0;
  const M=W.Music;
  const audioNow=()=>M&&M.now!=null?M.now:null;
  // groove clock: beat position as a float, from the audio clock when it runs
  let g0=null,g0perf=performance.now(),pumpT=null,schedBeat=0,voices=[],alive=true,grooveOn=false;
  const nowSec=()=>{const a=audioNow();return a!=null&&g0!=null?a-g0:(performance.now()-g0perf)/1000};
  const beatNow=()=>nowSec()/BEAT;
  const play=(s,o)=>{o=o||{};const p=EB.playNote(fam,s,o);if(p&&p.then)p.then(v=>{if(!v)return;if(!alive){try{v.stop()}catch(e){}return}voices.push(v);if(voices.length>40)voices.shift()}).catch(()=>{});return p};
  const playMidi=(m,o)=>{o=Object.assign({},o,{midi:m});return play(0,o)};

  // melody of the lock groove: the family motif over 8 notes (one every 2 beats), kept on the pads
  const motif=(F6()&&F6().motif(fam))||[0,2,4];
  const onPad=s=>pads.includes(s)?s:pads.reduce((b,p)=>Math.abs(p-s)<Math.abs(b-s)?p:b,pads[0]);
  const lockMel=[];for(let i=0;i<LOOP/NOTE_EVERY;i++){let s=motif[i%motif.length]+(i>=motif.length&&i<motif.length*2?0:0);lockMel.push(onPad(s))}
  if(lockMel.length>4)lockMel[lockMel.length-1]=onPad(0);
  const bassMidi=midiOf(fam,pads.includes(0)?0:pads[0])-12;

  // Sing With Me song: [{s, h}] melody + its harmony partner
  function buildSong(){const src=mode==='mine'&&mine?mine.steps:((F6()&&F6().motif(fam))||[0,2,4]).map(onPad);
    return src.map(s=>({s:onPad(s),h:partner(fam,pads,onPad(s))}))}
  let songStart=0,songLen=0,songPhase='play',judged=[],childSong=[];

  function onMelody(b,s,when){held=s;heldBeat=b;heldAt=performance.now();light(s,Math.round(BEAT*1000*1.2));beatsSeen++;
    const e=echoEl();if(e&&W.PIXEL&&PIXEL.react&&!RM)PIXEL.react('sing');
    if(!RM&&W.PIXEL&&PIXEL.dance){PIXEL.dance('#cr .px-echo',++fx.dances)}
    if(W.GFX3&&GFX3.pulse){GFX3.pulse(root);fx.pulses++}
    ribbon.push({s,t:performance.now()});if(ribbon.length>12)ribbon.shift();
    showHints();root.dataset.held=String(s)}
  const ribbon=[];

  // schedule one beat of the groove on the audio clock
  function scheduleBeat(b,when){const lb=((b%LOOP)+LOOP)%LOOP;
    // bass pulse: beat 1 of each bar is the root, the other beats a soft fifth-ish bounce
    const bm=lb%4===0?bassMidi:lb%4===2?bassMidi+7:bassMidi;
    playMidi(bm,{vol:lb%4===0?.34:.2,when});
    if(lb%2===1)playMidi(bassMidi+24+ (lb%4===3?4:0),{vol:.07,when});   // tiny tick on the off-beats
    if(mode==='harmony'){if(lb%NOTE_EVERY===0){const s=lockMel[lb/NOTE_EVERY];play(s,{vol:.85,when});cueAt(when,()=>onMelody(b,s))}}
    else songBeat(b,when)}
  function cueAt(when,f){if(when==null||!M||!M.cue){if(tok===TOK)f();return}M.cue(when,()=>{if(tok===TOK&&alive)f()})}

  // ---- Sing With Me timeline (beats relative to songStart): 2 beats count-in, each song note 2 beats, 2 beats rest, playback, 2 beats rest, repeat
  function songLayout(){const n=song.length;return {play0:2,play1:2+n*2,back0:2+n*2+2,back1:2+n*2+2+n*2,total:2+n*2+2+n*2+2}}
  function songBeat(b,when){const L=songLayout(),r=b-songStart;
    if(r<0)return;
    if(r>=L.total){finishSongCycle();return}
    if(r>=L.play0&&r<L.play1&&(r-L.play0)%2===0){const i=(r-L.play0)/2,s=song[i].s;play(s,{vol:.85,when});cueAt(when,()=>{onMelody(b,s);songPhase='play';root.dataset.song=String(i)})}
    if(r>=L.back0&&r<L.back1&&(r-L.back0)%2===0){const i=(r-L.back0)/2,x=song[i],h=childSong[i]!=null?childSong[i]:x.h;
      play(x.s,{vol:.85,when});play(h,{vol:.75,when});const third=partner(fam,pads,Math.max(x.s,h));
      cueAt(when,()=>{songPhase='back';light(x.s,500);light(h,500);onMelody(b,x.s);if(judged[i]==='sweet'||childSong[i]==null)bloomFx(x.s,h,false)})}
  }
  function finishSongCycle(){}

  function pump(){if(!alive||tok!==TOK)return;const a=audioNow();
    if(g0==null){if(a!=null)g0=a+0.12;else if(performance.now()-g0perf>1500)g0=null}
    const horizon=beatNow()+0.3/BEAT;
    while(schedBeat<horizon){const when=a!=null&&g0!=null?g0+schedBeat*BEAT:null;
      if(mode!=='harmony')checkSongEdges(schedBeat);
      scheduleBeat(schedBeat,when);schedBeat++}
    pumpT=setTimeout(pump,60)}
  function checkSongEdges(b){const L=songLayout(),r=b-songStart;
    if(r===L.back0){/* playback begins */}
    if(r>=L.total){songStart=b;judged=[];childSong=[];songPhase='play';song=buildSong()}}   // keep the optional Save tune offer until the child switches modes

  // ---- visuals
  let raf=0,frames=0,bloomsFx=[],ripples=[],petals=[],arcs=[],W_=0,H_=0,DPR=1,stars=[];
  function size(){const k=(stage.getBoundingClientRect().width/(stage.offsetWidth||1))||1;DPR=Math.min(3,(W.devicePixelRatio||1)*k);W_=Math.max(1,stage.clientWidth);H_=Math.max(1,stage.clientHeight);   // logical px: #screen is CSS-scaled
    cv.width=Math.round(W_*DPR);cv.height=Math.round(H_*DPR);cv.style.width=W_+'px';cv.style.height=H_+'px';
    if(!stars.length)for(let i=0;i<26;i++)stars.push({x:Math.random(),y:Math.random()*.8,r:.6+Math.random()*1.3,p:Math.random()*6})}
  const zoneX=()=>W_*0.27,laneY=()=>H_*0.56;
  function draw(ts){if(!alive)return;raf=requestAnimationFrame(draw);frames++;root.dataset.frames=String(frames);
    if(Math.abs(stage.clientWidth-W_)>1||Math.abs(stage.clientHeight-H_)>1)size();
    const g=cx;g.setTransform(DPR,0,0,DPR,0,0);const w=W_,h=H_,bt=beatNow(),zx=zoneX(),ly=laneY(),now=performance.now();
    // twilight garden stage
    const bg=g.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#1B1440');bg.addColorStop(.55,'#34235E');bg.addColorStop(1,'#1E3B4A');g.fillStyle=bg;g.fillRect(0,0,w,h);
    stars.forEach(s=>{const tw=.45+.45*Math.sin(now/700+s.p);g.fillStyle='rgba(255,244,200,'+tw.toFixed(2)+')';g.beginPath();g.arc(s.x*w,s.y*h,s.r,0,7);g.fill()});
    // moon glow + garden hills
    const mg=g.createRadialGradient(w*.82,h*.2,2,w*.82,h*.2,h*.35);mg.addColorStop(0,'rgba(255,240,190,.55)');mg.addColorStop(1,'rgba(255,240,190,0)');g.fillStyle=mg;g.fillRect(0,0,w,h);
    g.fillStyle='#26305A';g.beginPath();g.moveTo(0,h);g.quadraticCurveTo(w*.25,h*.72,w*.55,h*.86);g.quadraticCurveTo(w*.8,h*.96,w,h*.78);g.lineTo(w,h);g.fill();
    g.fillStyle='#1C3A3C';g.beginPath();g.moveTo(0,h);g.quadraticCurveTo(w*.3,h*.84,w*.6,h*.93);g.quadraticCurveTo(w*.85,h*.99,w,h*.9);g.lineTo(w,h);g.fill();
    // lane
    g.strokeStyle='rgba(255,255,255,.13)';g.lineWidth=1.5;g.beginPath();g.moveTo(0,ly);g.lineTo(w,ly);g.stroke();
    // beat rings scrolling toward the harmony zone: a ring reaches the zone exactly on its beat
    const speed=w*.30/ (BEAT*2) * BEAT; // px per beat = 0.30*w / 2 beats
    const pxb=w*.17;
    const b0=Math.floor(bt)-1,b1=Math.ceil(bt+ (w-zx)/pxb)+1;
    for(let b=b0;b<=b1;b++){const x=zx+(b-bt)*pxb;if(x<zx-14||x>w+14)continue;const bar=b%4===0,pulse=1+.12*Math.max(0,1-Math.abs(b-Math.round(bt)) );
      const rad=(bar?11:7)*pulse;g.strokeStyle=bar?'rgba(255,222,130,.85)':'rgba(190,220,255,.55)';g.lineWidth=bar?2.5:1.6;
      g.beginPath();g.arc(x,ly,rad,0,7);g.stroke();if(bar){g.fillStyle='rgba(255,222,130,.18)';g.fill()}}
    // harmony zone
    const zp=.5+.5*Math.sin(bt*Math.PI*2);const zg=g.createLinearGradient(zx-26,0,zx+26,0);zg.addColorStop(0,'rgba(255,214,120,0)');zg.addColorStop(.5,'rgba(255,224,150,'+(0.22+0.12*zp).toFixed(2)+')');zg.addColorStop(1,'rgba(255,214,120,0)');
    g.fillStyle=zg;g.fillRect(zx-26,h*.08,52,h*.86);
    g.strokeStyle='rgba(255,230,160,'+(0.6+0.3*zp).toFixed(2)+')';g.lineWidth=2;g.setLineDash([5,5]);g.beginPath();g.moveTo(zx,h*.08);g.lineTo(zx,h*.94);g.stroke();g.setLineDash([]);
    // Echo voice wave / melody orb gliding on the beat
    const orbY=ly-(RM?0:Math.sin(bt*Math.PI)*5);
    // pitch ribbon: a flowing wave whose height follows the live pitch
    const lo=Math.min(...pads),hi=Math.max(...pads),span=Math.max(1,hi-lo);
    g.lineWidth=3;g.lineCap='round';g.beginPath();const col=held!=null?colOfPad(held):'#FFE6A0';
    for(let x=0;x<=zx;x+=4){const k=(zx-x)/zx;const yy=ly-h*.2+ (held!=null?-(held-lo)/span*h*.22:0) + Math.sin(x*.07-bt*3.2)*h*.05*(0.4+0.6*k)+k*h*.0;
      if(x===0)g.moveTo(x,yy);else g.lineTo(x,yy)}
    g.strokeStyle=rgba(col,.75);g.shadowColor=col;g.shadowBlur=RM?0:10;g.stroke();g.shadowBlur=0;
    // singing trail of recent notes as small fading orbs behind
    // the orb
    const age=held!=null?(now-heldAt)/1000:9,ring=Math.max(0,1-age/(BEAT*1.6));
    const orad=Math.min(w,h)*.11+ring*4;
    if(held!=null){const og=g.createRadialGradient(zx-orad*.3,orbY-orad*.3,2,zx,orbY,orad*1.9);og.addColorStop(0,'#FFFFFF');og.addColorStop(.35,col);og.addColorStop(1,rgba(col,0));
      g.fillStyle=og;g.beginPath();g.arc(zx,orbY,orad*1.9,0,7);g.fill();
      g.fillStyle=col;g.beginPath();g.arc(zx,orbY,orad,0,7);g.fill();g.lineWidth=2.5;g.strokeStyle='rgba(255,255,255,.85)';g.stroke();
      g.fillStyle='rgba(59,42,92,.85)';g.font='700 '+Math.round(orad*.9)+'px Fredoka, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('♪',zx,orbY+1);
      if(ring>0){g.strokeStyle='rgba(255,255,255,'+(ring*.8).toFixed(2)+')';g.lineWidth=2;g.beginPath();g.arc(zx,orbY,orad+6+(1-ring)*16,0,7);g.stroke()}}
    // sing mode: floating target orbs travelling to the zone
    if(mode!=='harmony'&&song){const L=songLayout();
      song.forEach((x,i)=>{const tb=songStart+L.play0+i*2,dx=(tb-bt)*pxb,ox=zx+dx;if(ox<zx-30||ox>w+30)return;
        const ty=ly-h*.24-((x.h-lo)/span)*h*.12,c=colOfPad(x.h),done=judged[i];
        g.save();g.globalAlpha=done==='sweet'?1:.92;g.strokeStyle=done==='sweet'?'#FFE08A':'rgba(255,255,255,.85)';g.lineWidth=done==='sweet'?3.5:2;
        g.fillStyle=rgba(c,done==='miss'?.35:.8);g.beginPath();g.arc(ox,ty,13,0,7);g.fill();g.stroke();
        g.fillStyle='#fff';g.font='700 12px Fredoka, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(done==='sweet'?'✿':'♪',ox,ty+1);g.restore()})}
    // child note orb (bottom right of zone) + golden harmony arc
    arcs=arcs.filter(a=>now-a.t<1700);
    arcs.forEach(a=>{const k=(now-a.t)/1700,cxp=zx+w*.2,cyp=h*.8,c=colOfPad(a.s);
      g.fillStyle=c;g.beginPath();g.arc(cxp,cyp,12*(1+.15*Math.sin(k*12)),0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke();
      g.save();g.globalAlpha=1-k;g.strokeStyle=a.sweet?'#FFD86B':'rgba(210,215,235,.7)';g.lineWidth=a.sweet?4:2.5;g.shadowColor='#FFD86B';g.shadowBlur=a.sweet&&!RM?14:0;
      g.beginPath();g.moveTo(zx,orbY);g.quadraticCurveTo((zx+cxp)/2,Math.min(orbY,cyp)-h*.28,cxp,cyp);g.stroke();g.restore()});
    // petals / stars
    petals=petals.filter(p=>now-p.t<p.life);
    petals.forEach(p=>{const k=(now-p.t)/p.life,x=p.x+p.vx*k*w*.5,y=p.y+p.vy*k*h+k*k*h*.35;g.save();g.globalAlpha=1-k;g.translate(x,y);g.rotate(p.r+k*6);g.fillStyle=p.c;
      if(p.star){g.globalAlpha=(1-k)*(.55+.45*Math.abs(Math.sin((now-p.t)/110+p.r)));g.beginPath();for(let j=0;j<10;j++){const rr=j%2?p.s*.45:p.s,an=j*Math.PI/5-Math.PI/2;g.lineTo(Math.cos(an)*rr,Math.sin(an)*rr)}g.closePath();g.fill()}
      else{const s=p.s*1.15;g.beginPath();g.moveTo(0,-s);g.bezierCurveTo(s*.95,-s*.45,s*.7,s*.75,0,s*.8);g.bezierCurveTo(-s*.7,s*.75,-s*.95,-s*.45,0,-s);g.closePath();g.fill();
        g.lineWidth=1;g.strokeStyle='rgba(255,255,255,.8)';g.stroke();g.beginPath();g.moveTo(0,-s*.55);g.lineTo(0,s*.5);g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=.8;g.stroke()}g.restore()});
    // misty ripples for tension notes
    ripples=ripples.filter(p=>now-p.t<1100);
    ripples.forEach(p=>{const k=(now-p.t)/1100;g.strokeStyle='rgba(205,205,230,'+((1-k)*.7).toFixed(2)+')';g.lineWidth=3*(1-k)+.5;g.beginPath();g.arc(p.x,p.y,8+k*Math.min(w,h)*.35,0,7);g.stroke()});
    // bloom flash
    bloomsFx=bloomsFx.filter(p=>now-p.t<900);
    bloomsFx.forEach(p=>{const k=(now-p.t)/900;const fg=g.createRadialGradient(zx,orbY,2,zx,orbY,20+k*w*.6);fg.addColorStop(0,'rgba(255,226,140,'+((1-k)*.55).toFixed(2)+')');fg.addColorStop(1,'rgba(255,190,230,0)');g.fillStyle=fg;g.fillRect(0,0,w,h)});
  }

  function burst(sweetB){const now=performance.now(),zx=zoneX(),ly=laneY();bloomsFx.push({t:now});
    const cols=['#FFD86B','#FFB3D9','#FFF3B0','#B8F2C8','#C9B6FF','#FFC9A3'],n=RM?8:26;
    for(let i=0;i<n;i++)petals.push({t:now,life:1200+Math.random()*700,x:zx,y:ly,vx:(Math.random()-.35)*1.2,vy:-(.3+Math.random()*.9),r:Math.random()*6,s:4+Math.random()*5,c:cols[i%cols.length],star:i%3===0})}
  function mist(){ripples.push({t:performance.now(),x:zoneX()+W_*.2,y:H_*.8})}

  // ---- bloom meter
  function renderMeter(){const buds=meterEl.querySelectorAll('.hlbud');buds.forEach((b,i)=>b.classList.toggle('lit',i<meter));
    meterEl.setAttribute('aria-label','Bloom meter: '+meter+' of 4');root.dataset.meter=String(meter);root.dataset.blooms=String(blooms)}
  function addBloom(){blooms++;meter++;renderMeter();turns++;if(api.onTurn)try{api.onTurn()}catch(e){}
    if(meter>=4){meter=0;later(1400,renderMeter);quietSay(pickLine(COPY.full),2400);burst(true);
      lastSteps=answer.length>=2?answer.slice():null;
      if(turns%4===0&&api.onDone){} }
    root.classList.remove('hlbloom');void root.offsetWidth;root.classList.add('hlbloom');later(RM?500:1200,()=>root.classList.remove('hlbloom'))}

  function bloomFx(es,s,count){arcs.push({t:performance.now(),s,sweet:true});burst(true);
    const e=echoEl();if(e&&!RM){e.classList.remove('eibhit');void e.offsetWidth;e.classList.add('eibhit')}
    api.react&&api.react('delighted');if(count)addBloom()}

  // ---- hints
  function clearHints(){padBox.querySelectorAll('.hintglow').forEach(p=>p.classList.remove('hintglow'))}
  function hintTarget(){if(mode==='harmony')return held;
    if(!song)return null;const L=songLayout(),bt=beatNow();let best=null,bd=9;
    song.forEach((x,i)=>{const tb=songStart+L.play0+i*2,d=bt-tb;if(d>-0.6&&d<1.6&&Math.abs(d)<bd){bd=Math.abs(d);best=x}});return best?best.s:held}
  function showHints(){clearHints();if(!hints)return;const t=hintTarget();if(t==null)return;
    if(mode!=='harmony'&&song){const L=songLayout(),bt=beatNow();let tgt=null;song.forEach((x,i)=>{const tb=songStart+L.play0+i*2,d=bt-tb;if(d>-0.6&&d<1.6)tgt=x});
      if(tgt){const p=padEl(tgt.h);if(p)p.classList.add('hintglow');return}}
    pads.forEach(s=>{if(sweet(fam,t,s)!=null){const p=padEl(s);if(p)p.classList.add('hintglow')}})}
  root.querySelectorAll('.harmmode').forEach(b=>b.onclick=()=>{if(b.dataset.hm!==mode)setMode(b.dataset.hm)});
  hintBtn.onclick=()=>{hints=!hints;hintBtn.setAttribute('aria-pressed',hints?'true':'false');hintBtn.classList.toggle('on',hints);showHints()};

  // ---- save (optional, never automatic)
  function hideSave(){saveBtn.hidden=true;againBtn.hidden=true;saveBtn.disabled=false;saveBtn.classList.remove('saved');saveBtn.textContent='✨ Save tune'}
  function showSave(steps){lastSteps=steps.slice();const can=W.SongJar&&SongJar.saveMyTune&&steps.length>=2;saveBtn.hidden=!can;saveBtn.dataset.steps=can?steps.join(','):'';againBtn.hidden=false}
  saveBtn.onclick=()=>{const steps=(saveBtn.dataset.steps||'').split(',').filter(x=>x!=='').map(Number);if(steps.length<2||!W.SongJar||!SongJar.saveMyTune)return;
    const tune={steps,ticks:steps.map(()=>12),bpm:BPM,fam};SongJar.saveMyTune(tune);saveBtn.disabled=true;saveBtn.classList.add('saved');saveBtn.textContent=COPY.saved;
    if(api.onSave)try{api.onSave(tune)}catch(e){}};
  againBtn.onclick=()=>{if(!lastSteps)return;lastSteps.forEach((s,i)=>later(i*300,()=>{play(s,{vol:.9});light(s,260)}))};

  // ---- child taps
  function currentSingTarget(){if(!song)return null;const L=songLayout(),bt=beatNow();let best=null,bd=1e9;
    song.forEach((x,i)=>{const d=bt-(songStart+L.play0+i*2);if(d>=-0.7&&d<=1.5&&Math.abs(d)<bd&&judged[i]==null){bd=Math.abs(d);best=i}});
    return best}
  function tap(s){answer.push(s);if(answer.length>8)answer.shift();
    if(mode==='harmony'){if(held==null){play(s,{vol:.9});return}
      const iv=sweet(fam,held,s);log.push({mode:'harmony',held,played:s,sweet:iv});
      if(iv!=null){play(held,{vol:.55});const third=partner(fam,pads,Math.max(held,s));if(third!==held&&third!==s)later(90,()=>play(third,{vol:.32}));   // warm band-harmony shimmer
        const first=bloomedBeat!==heldBeat;if(first)bloomedBeat=heldBeat;bloomFx(held,s,first);quietSay(pickLine(COPY.bloom),2000);
        const p=padEl(s);if(p){p.classList.remove('trysweet');void p.offsetWidth;p.classList.add('trysweet');setTimeout(()=>p.classList.remove('trysweet'),900)}
        lastSteps=[held,s]}
      else{arcs.push({t:performance.now(),s,sweet:false});mist();api.react&&api.react('happy');
        quietSay(s===held?COPY.same:pickLine(Math.abs(s-held)===1?COPY.spicy:COPY.away),2000);
        const p=padEl(s);if(p){p.classList.add('tryrub');setTimeout(()=>p.classList.remove('tryrub'),900)}}
      return}
    // Sing With Me
    const i=currentSingTarget();const ref=i!=null?song[i].s:held;
    if(ref==null)return;const iv=sweet(fam,ref,s);
    if(i!=null){childSong[i]=s;judged[i]=iv!=null?'sweet':'miss'}
    log.push({mode,held:ref,played:s,sweet:iv,target:i});
    if(iv!=null){play(ref,{vol:.5});bloomFx(ref,s,true);quietSay(pickLine(COPY.hit),1400)}
    else{arcs.push({t:performance.now(),s,sweet:false});mist();quietSay(s===ref?COPY.same:pickLine(COPY.spicy),1600)}
  }

  // song end detection on the visual side: when playback finishes, celebrate + offer save
  let songWatch=null,celebrated=-1;
  function watchSong(){if(!alive)return;if(mode!=='harmony'&&song){const L=songLayout(),bt=beatNow();
      if(bt>=songStart+L.back1&&celebrated!==songStart){celebrated=songStart;songPhase='done';
        const sweetN=judged.filter(x=>x==='sweet').length;quietSay(pickLine(COPY.done),2400);burst(true);api.react&&api.react('delighted');
        const steps=[];song.forEach((x,i)=>{steps.push(x.s);steps.push(childSong[i]!=null&&judged[i]==='sweet'?childSong[i]:x.h)});showSave(steps.slice(0,8));
        log.push({mode,songDone:true,sweet:sweetN})}}
    songWatch=setTimeout(watchSong,120)}

  function setMode(m){if(m==='echo')m=mine?'mine':'sing';if(m==='sing'&&mine)m='mine';if(m!=='harmony'&&m!=='sing'&&m!=='mine')m='harmony';
    mode=m;round=0;answer=[];held=null;bloomedBeat=-1;hideSave();clearHints();root.dataset.game=m;phase='live';
    root.querySelectorAll('.harmmode').forEach(b=>{const on=b.dataset.hm===m||(m==='mine'&&b.dataset.hm==='sing');b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')});
    if(m!=='harmony'){song=buildSong();songStart=Math.ceil(beatNow())+1;judged=[];childSong=[];celebrated=-1;songPhase='play';quietSay(m==='mine'?COPY.mine:COPY.sing,2600)}
    else{song=null;quietSay(COPY.lock,2600)}
    log.push({setMode:m})}

  const input=EB.PadInput(padBox,{down(s){play(s,{vol:.95});const p=padEl(s);if(p)p.classList.add('on');if(p&&W.GFX3&&GFX3.trail){GFX3.trail(p,(s+3)/12);fx.trails++}tap(s)},
    up(s){const p=padEl(s);if(p)setTimeout(()=>p.classList.remove('on'),120)}});

  function teardown(){alive=false;grooveOn=false;cancelAnimationFrame(raf);clearTimeout(pumpT);clearTimeout(songWatch);timers.forEach(clearTimeout);timers.clear();
    voices.splice(0).forEach(v=>{try{v.stop()}catch(e){}});if(ro)ro.disconnect()}
  let ro=null;if(W.ResizeObserver){ro=new ResizeObserver(()=>{if(alive)size()});ro.observe(stage)}
  LIVE={teardown};

  cur={root,input,api,get mode(){return mode},get phase(){return phase},get pads(){return pads.slice()},get asked(){return asked.slice()},get answer(){return answer.slice()},
    get held(){return held},get holding(){return held!=null},get droneOn(){return !!(W.Sound&&Sound.droneOn)},hush(){},get previewNote(){return null},get tried(){return []},
    lockPick(){},stopHold(){},preview:s=>tap(s),get hints(){return hints},get turns(){return turns},get fx(){return Object.assign({},fx)},get mine(){return mine},
    get blooms(){return blooms},get meter(){return meter},get frames(){return frames},get grooveOn(){return grooveOn},get beat(){return beatNow()},get song(){return song?song.map(x=>Object.assign({},x)):null},
    get round(){return round},log,setMode,next(){setMode(mode)},sweet:s=>held==null?null:sweet(fam,held,s),tap};

  size();raf=requestAnimationFrame(draw);
  grooveOn=true;g0perf=performance.now();pump();watchSong();
  setMode('harmony');
  return cur}
Object.assign(H,{start,stop,_pure:{sweet,phraseFor,heldFor,partner}});
Object.defineProperty(H,'cur',{get:()=>cur});
W.Harmonies=H;if(typeof module!=='undefined')module.exports=H;
})(typeof window!=='undefined'?window:globalThis);
