// Music School Phase 1 step 4: listening missions (PLAN step 4; art px/missions/, data music/missions.json).
// A mission is a little postcard: "listen for a high sound out there". At most one is given per calendar day, never in the
// child's first session and never during care; it is offered at Home after a game. On a LATER session's Home the Echo asks
// once: 4 answer icons + the sleeping pebble ("Not yet", no word). An answer plays its sound and the Echo is delighted;
// "Not yet" keeps the card with no reminder that day. Nothing expires, nothing is counted, nothing is scored.
// State lives per child in the EchoBack Songbook store: progress[kid].ml.missions = {given:{id:ms}, back:{id:{pick,at}}, quiet:{id:day}}
// so it survives a new Echo. Pure core first (node-testable), then the DOM layer.
(function(){'use strict';
const W=typeof window!=='undefined'?window:globalThis;
const M={};
const pad=n=>String(n).padStart(2,'0');
const dayKey=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const norm=st=>{st=st&&typeof st==='object'?st:{};['given','back','quiet'].forEach(k=>{if(!st[k]||typeof st[k]!=='object')st[k]={}});return st};
const byGiven=st=>Object.keys(st.given).sort((a,b)=>st.given[a]-st.given[b]);
M.dayKey=dayKey;M.norm=norm;
M.outstanding=st=>{st=norm(st);return byGiven(st).filter(id=>!st.back[id])};
M.next=(data,st,level)=>{st=norm(st);return (data.missions||[]).find(m=>!st.given[m.id]&&(m.min_ml||1)<=(level||1))||null};
// o: {now, sessions (this one counted), care, offered (this session)}
M.canOffer=(data,st,level,o)=>{st=norm(st);if(!o||(o.sessions|0)<2||o.care||o.offered)return null;
  if(M.outstanding(st).length)return null;const today=dayKey(o.now);if(Object.values(st.given).some(t=>dayKey(t)===today))return null;
  return M.next(data,st,level)};
// o: {now, sessStart, asked (this session)}
M.canAsk=(st,o)=>{st=norm(st);if(!o||o.asked||o.care)return null;const today=dayKey(o.now);
  return M.outstanding(st).find(id=>st.given[id]<o.sessStart&&st.quiet[id]!==today)||null};
M.give=(st,id,now)=>{st=norm(st);if(!st.given[id])st.given[id]=now;return st};
M.answer=(st,id,pick,now)=>{st=norm(st);if(st.given[id]&&!st.back[id]){st.back[id]={pick,at:now};delete st.quiet[id]}return st};
M.notYet=(st,id,now)=>{st=norm(st);if(st.given[id]&&!st.back[id])st.quiet[id]=dayKey(now);return st};
// Listening page: one row per given mission in the order given; at most one "next" row, only when no card is out and one is ungiven
M.rows=(data,st)=>{st=norm(st);const byId={};(data.missions||[]).forEach(m=>byId[m.id]=m);
  const rows=byGiven(st).filter(id=>byId[id]).map(id=>{const m=byId[id],b=st.back[id],a=b&&m.answers.find(x=>x.id===b.pick);return {id,mini:m.mini,found:a?a.icon:null}});
  const next=!M.outstanding(st).length&&(data.missions||[]).some(m=>!st.given[m.id]);return {rows,next}};
M.findMission=(data,id)=>(data.missions||[]).find(m=>m.id===id)||null;
// sound plan for an answer: [{at, kind:'note', n, vol} | {at, kind:'home', animal}]; real notes off the family ladder only
M.plan=(snd,ladder,bpm)=>{if(!snd)return [];if(snd.home)return [{at:0,kind:'home',animal:snd.home}];if(!Array.isArray(snd.notes)||!ladder||!ladder.length)return [];
  const k=60000/(bpm||96)/4;let t=0;return snd.notes.map(([i,ticks,vol])=>{const n=ladder[i<0?ladder.length+i:Math.min(i,ladder.length-1)];const e={at:Math.round(t),kind:'note',n,vol:vol==null?.45:vol};t+=ticks*k;return e})};
if(typeof module!=='undefined'){module.exports=M;return}
// ---------------- DOM layer. host = {sc(), line(key)->{text}, talk(line), react(kind), fam(), state(fn), level(), sessions(), care(), event(name)}
let DATA=null,host=null;const SES={start:Date.now(),asked:false,offered:false};
M.ready=fetch('music/missions.json').then(r=>r.json()).then(j=>DATA=j).catch(()=>null);
M.data=()=>DATA;M.session=SES;
M.init=h=>{host=h};
const img=(src,x,y,cls)=>`<img src="${src}" class="${cls||''}" style="left:${x}px;top:${y}px" alt="" draggable="false">`;
function playAnswer(a){if(!a||!a.snd)return;const f=host.fam(),MF=W.MusicFX;if(!MF)return;
  const P=M.plan(a.snd,MF.stackLadder&&MF.stackLadder(f),DATA.bpm),one=(e,w)=>{if(e.kind==='home')MF.homeSound(e.animal,{when:w});else MF.note(f,e.n,{vol:e.vol,when:w})};
  if(W.Music&&W.Music.seq)W.Music.seq(P.map(e=>({t:e.at/1000,fn:w=>one(e,w)})));else P.forEach(e=>setTimeout(()=>one(e,null),e.at))}   // Dec 13: audio clock
// ---------------- Dec 29: listening challenge upgrade. The card's little picture and the ask's tiny answer icons were hard to read.
// The card now explains what to listen for and shows three clean, labelled example chips; tapping a chip plays a short offline
// Web Audio sketch of that real-life sound. The ask shows the same clean icons with a short label under each answer.
const GUIDE={
 high_sound:{hint:'High sounds are thin and bright. Tap a picture to hear one.',ex:[['bird','Bird'],['whistle','Whistle'],['bell','Bell']]},
 low_sound:{hint:'Low sounds are big and rumbly. Tap a picture to hear one.',ex:[['truck','Truck'],['thunder','Thunder'],['cow','Cow']]},
 beat_tick:{hint:'A steady beat goes tick, tick, tick. Tap a picture to hear one.',ex:[['clock','Clock'],['heart','Heart'],['feet','Feet']]},
 loud_soft:{hint:'Some sounds start loud, then fade away softly. Tap a picture to hear one.',ex:[['dog','Dog'],['car','Car'],['thunder','Thunder']]},
 fast_slow:{hint:'Find a quick, busy sound and a slow, sleepy one. Tap a picture to hear them.',ex:[['rain','Fast rain'],['feet','Quick feet'],['drum','Slow drum']]},
 song_back:{hint:'It can be a bird song, someone singing, or bells. Tap a picture to hear one.',ex:[['birdsong','Bird song'],['sing','Singing'],['bells','Bells']]}};
const ANSLAB={bird:'Bird',whistle:'Whistle',bell:'Bell',other:'Other',truck:'Truck',thunder:'Thunder',cow:'Cow',clock:'Clock',heart:'Heart',feet:'Feet',dog:'Dog',car:'Car',rain:'Rain',drum:'Drum',sing:'Singing',not_yet:'Not yet'};
const ASKICON={clock:'clock',heart:'heart',bell:'bell',other:'sparkle',not_yet:'sleep'};
const INK='#3B2A5C';
const SV={
 bird:'<ellipse cx="13" cy="19" rx="8" ry="6.5" fill="#6FB7EA"/><circle cx="20" cy="12.5" r="5" fill="#6FB7EA"/><path d="M24.5 11.5l5 1.8-5 1.8z" fill="#F6B93B"/><path d="M6 18l-4.5-3.5 1 6.5z" fill="#3E86C4"/><path d="M10 18.5q4-4 8 0-4 4-8 0z" fill="#3E86C4"/><circle cx="21" cy="11.5" r="1.1" fill="'+INK+'"/><path d="M12 25v3M16 25v3" stroke="'+INK+'" stroke-width="1.4" stroke-linecap="round"/><path d="M27 6q3 2 0 5M29 3.5q5 4 0 9" fill="none" stroke="#F2A33A" stroke-width="1.5" stroke-linecap="round"/>',
 whistle:'<rect x="2" y="12.5" width="9" height="6" rx="1.2" fill="#E0A526"/><circle cx="18.5" cy="17.5" r="8.5" fill="#F6C445"/><circle cx="18.5" cy="17.5" r="3.2" fill="#FFF6E6"/><circle cx="18.5" cy="17.5" r="3.2" fill="none" stroke="#C98A1B" stroke-width="1"/><path d="M25.5 12.5a3 3 0 1 1 0 5" fill="none" stroke="#C98A1B" stroke-width="1.6"/><path d="M13.5 11.5q3-2.5 6-2" fill="none" stroke="#FFF3C4" stroke-width="1.5" stroke-linecap="round"/>',
 bell:'<path d="M16 4.5a2 2 0 0 1 2 2v.6c3.2 1 5 3.8 5 7.4v4.2l2.2 3.1H6.8L9 18.7v-4.2c0-3.6 1.8-6.4 5-7.4v-.6a2 2 0 0 1 2-2z" fill="#F6C445"/><path d="M12.5 24.5a3.5 3.5 0 0 0 7 0z" fill="#D99A1E"/><path d="M12 10.5q-1.5 2-1.5 4.5" fill="none" stroke="#FFF3C4" stroke-width="1.6" stroke-linecap="round"/>',
 truck:'<rect x="2.5" y="9" width="16" height="12" rx="1.5" fill="#7FB3E6"/><path d="M18.5 12.5h5.5l4.5 4.5V21h-10z" fill="#F08A5D"/><rect x="20.5" y="14" width="3.6" height="3" fill="#DDF1FF"/><circle cx="8" cy="22.5" r="3.2" fill="#3B2A5C"/><circle cx="8" cy="22.5" r="1.3" fill="#D9D3E8"/><circle cx="23.5" cy="22.5" r="3.2" fill="#3B2A5C"/><circle cx="23.5" cy="22.5" r="1.3" fill="#D9D3E8"/>',
 thunder:'<path d="M9 20.5a5 5 0 0 1 .6-9.9A7 7 0 0 1 23 9.2a4.6 4.6 0 0 1 .4 9.2z" fill="#8E86B8"/><path d="M17 14.5l-5.5 8h4l-1.5 6.5 6.5-9h-4.2l1.7-5.5z" fill="#FFD84D"/>',
 cow:'<ellipse cx="6" cy="13" rx="4" ry="2.4" fill="#F4D6DC" transform="rotate(-20 6 13)"/><ellipse cx="26" cy="13" rx="4" ry="2.4" fill="#F4D6DC" transform="rotate(20 26 13)"/><path d="M9 6.5q2 1 3 3M23 6.5q-2 1-3 3" stroke="#E8D9B0" stroke-width="2.2" stroke-linecap="round" fill="none"/><rect x="8" y="7" width="16" height="18" rx="7" fill="#FFFDF7"/><path d="M8.5 12q2-5 6-4.5-1 4-6 4.5z" fill="#3B2A5C"/><circle cx="12.5" cy="14" r="1.3" fill="'+INK+'"/><circle cx="19.5" cy="14" r="1.3" fill="'+INK+'"/><ellipse cx="16" cy="21" rx="6" ry="3.8" fill="#F4B6C2"/><circle cx="14" cy="21" r="1" fill="#B5657A"/><circle cx="18" cy="21" r="1" fill="#B5657A"/>',
 clock:'<circle cx="16" cy="17" r="10.5" fill="#FFFDF7"/><circle cx="16" cy="17" r="10.5" fill="none" stroke="#E0654F" stroke-width="2.4"/><path d="M16 17V11M16 17l4.5 2.5" stroke="'+INK+'" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="17" r="1.3" fill="'+INK+'"/><path d="M7 7.5L4.5 10M25 7.5L27.5 10" stroke="#E0654F" stroke-width="2.4" stroke-linecap="round"/>',
 heart:'<path d="M16 27S4.5 20 4.5 12.8A5.8 5.8 0 0 1 16 10a5.8 5.8 0 0 1 11.5 2.8C27.5 20 16 27 16 27z" fill="#F06A8A"/><path d="M9 12.5q.5-2.5 3-3" fill="none" stroke="#FFD1DC" stroke-width="1.6" stroke-linecap="round"/>',
 feet:'<g fill="#8C6BD1"><ellipse cx="11" cy="18" rx="4" ry="6" transform="rotate(-12 11 18)"/><circle cx="7.6" cy="10.5" r="1.5"/><circle cx="10.4" cy="9.4" r="1.6"/><circle cx="13.2" cy="9.8" r="1.4"/><circle cx="15.4" cy="11.2" r="1.2"/><ellipse cx="22" cy="23" rx="3.6" ry="5.4" transform="rotate(12 22 23)"/><circle cx="19.6" cy="16.2" r="1.3"/><circle cx="22" cy="15.4" r="1.4"/><circle cx="24.4" cy="16" r="1.2"/></g>',
 dog:'<path d="M8 9Q3 10 4.5 19q1 3 4 1z" fill="#8A5A3B"/><path d="M24 9q5 1 3.5 10-1 3-4 1z" fill="#8A5A3B"/><rect x="7" y="6.5" width="18" height="19" rx="8" fill="#C68A55"/><ellipse cx="16" cy="20.5" rx="5.5" ry="4" fill="#F3DDBB"/><ellipse cx="16" cy="18.3" rx="2.2" ry="1.6" fill="'+INK+'"/><circle cx="12.5" cy="13.5" r="1.4" fill="'+INK+'"/><circle cx="19.5" cy="13.5" r="1.4" fill="'+INK+'"/><path d="M16 20v1.6q-1.6 1.6-3 .2M16 21.6q1.6 1.6 3 .2" fill="none" stroke="'+INK+'" stroke-width="1.1" stroke-linecap="round"/>',
 car:'<path d="M4 18.5l2.2-1.2 3-5.3a3 3 0 0 1 2.6-1.5h8.6a3 3 0 0 1 2.5 1.4l3 5.1 2.3 1a2 2 0 0 1 1.3 1.9V22a1.5 1.5 0 0 1-1.5 1.5h-24A1.5 1.5 0 0 1 2.5 22v-1.8a2 2 0 0 1 1.5-1.7z" fill="#E0654F"/><path d="M10.5 16.5l1.8-3.6h3V16.5zM17 16.5v-3.6h2.6l2 3.6z" fill="#DDF1FF"/><circle cx="9" cy="23" r="3.2" fill="#3B2A5C"/><circle cx="9" cy="23" r="1.3" fill="#D9D3E8"/><circle cx="23" cy="23" r="3.2" fill="#3B2A5C"/><circle cx="23" cy="23" r="1.3" fill="#D9D3E8"/>',
 rain:'<path d="M8.5 17a4.6 4.6 0 0 1 .6-9.1A6.6 6.6 0 0 1 21.8 6.6 4.3 4.3 0 0 1 22.5 17z" fill="#9DB4D8"/><g stroke="#4F86D6" stroke-width="2" stroke-linecap="round"><path d="M10 20.5l-1.2 3.5M16 20.5l-1.2 3.5M22 20.5l-1.2 3.5M12.5 25.5l-.8 2.5M18.5 25.5l-.8 2.5"/></g>',
 drum:'<ellipse cx="16" cy="11" rx="11" ry="4" fill="#FFF3DC"/><path d="M5 11v10c0 2.2 4.9 4 11 4s11-1.8 11-4V11c0 2.2-4.9 4-11 4S5 13.2 5 11z" fill="#D9534F"/><path d="M5 12.5l5.5 3.2v8.6l-5.5-3.2zM27 12.5l-5.5 3.2v8.6l5.5-3.2zM13.2 15.6l5.6 0v9.3l-5.6 0z" fill="#F6C445" opacity=".9"/><path d="M8 4.5l9 5M24 4.5l-9 5" stroke="#8A5A3B" stroke-width="1.8" stroke-linecap="round"/>',
 sing:'<circle cx="12" cy="10" r="5" fill="#F2C6A0"/><path d="M7.5 8.5Q8 3.5 12.5 4q4 .3 4.5 4.5-2-1.5-4-1-2.5.3-5.5 1z" fill="#6B4A3A"/><path d="M5 27q0-8 7-8t7 8z" fill="#6FB7EA"/><circle cx="14" cy="12" r="1.3" fill="#B5657A"/><path d="M22 8v9.5" stroke="'+INK+'" stroke-width="1.6"/><ellipse cx="20.3" cy="18" rx="2.4" ry="1.8" fill="'+INK+'" transform="rotate(-20 20.3 18)"/><path d="M22 8l5 1.5V12l-5-1.5" fill="'+INK+'"/><path d="M27 16q2 1.5 0 3.5" fill="none" stroke="#F2A33A" stroke-width="1.4" stroke-linecap="round"/>',
 birdsong:'<ellipse cx="12" cy="19" rx="8" ry="6.5" fill="#6FB7EA"/><circle cx="19" cy="12.5" r="5" fill="#6FB7EA"/><path d="M23.5 11.5l5 1.8-5 1.8z" fill="#F6B93B"/><path d="M5 18l-4.5-3.5 1 6.5z" fill="#3E86C4"/><path d="M9 18.5q4-4 8 0-4 4-8 0z" fill="#3E86C4"/><circle cx="20" cy="11.5" r="1.1" fill="'+INK+'"/><path d="M11 25v3M15 25v3" stroke="'+INK+'" stroke-width="1.4" stroke-linecap="round"/><path d="M26 4v6" stroke="'+INK+'" stroke-width="1.4"/><ellipse cx="24.6" cy="10.3" rx="2" ry="1.5" fill="'+INK+'" transform="rotate(-20 24.6 10.3)"/><path d="M26 4l3.5 1V7L26 6" fill="'+INK+'"/><path d="M29.5 12q1.8 1.5 0 3.5" fill="none" stroke="#F2A33A" stroke-width="1.3" stroke-linecap="round"/>',
 bells:'<path d="M11 6a1.6 1.6 0 0 1 1.6 1.6v.4c2.6.8 4 3.1 4 6v3.4l1.8 2.6H3.6l1.8-2.6V14c0-2.9 1.4-5.2 4-6v-.4A1.6 1.6 0 0 1 11 6z" fill="#F6C445"/><path d="M8.4 22a2.7 2.7 0 0 0 5.2 0z" fill="#D99A1E"/><path d="M22 12a1.4 1.4 0 0 1 1.4 1.4v.3c2.2.7 3.4 2.7 3.4 5.1v2.8l1.5 2.2H16.7l1.5-2.2v-2.8c0-2.4 1.2-4.4 3.4-5.1v-.3A1.4 1.4 0 0 1 22 12z" fill="#F2B632"/><path d="M19.8 25.6a2.3 2.3 0 0 0 4.4 0z" fill="#D99A1E"/>',
 sparkle:'<path d="M16 3.5l2.8 8.2 8.2 2.8-8.2 2.8L16 25.5l-2.8-8.2L5 14.5l8.2-2.8z" fill="#F6C445"/><path d="M25.5 21l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" fill="#F2A33A"/>',
 sleep:'<ellipse cx="16" cy="19" rx="11" ry="7.5" fill="#B9B3CC"/><path d="M8 18.5q8 3 16 0" fill="none" stroke="#8E86B8" stroke-width="1.4" stroke-linecap="round"/><path d="M19 4h5l-5 5h5M25.5 9.5h3.5l-3.5 3.5h3.5" fill="none" stroke="#8C6BD1" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'};
const speaker='<svg class="msnspk" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 4.5h2L6 2.2v7.6L3.5 7.5h-2z" fill="currentColor"/><path d="M7.8 4.2q1.2 1.8 0 3.6M9.4 2.8q2.2 3.2 0 6.4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg>';
const svg=k=>'<svg class="msnsvg" viewBox="0 0 32 32" aria-hidden="true" stroke-linejoin="round">'+(SV[k]||SV.sparkle)+'</svg>';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
M.guide=GUIDE;
// ---- offline example sounds (Web Audio, no files). Each returns its length in seconds.
let PV={nodes:[],timer:null,btn:null,bus:null};
function pvStop(){PV.nodes.forEach(n=>{try{n.stop()}catch(e){}});PV.nodes=[];clearTimeout(PV.timer);PV.timer=null;if(PV.btn){PV.btn.classList.remove('playing');PV.btn.setAttribute('aria-pressed','false');PV.btn=null}}
M.stopPreview=pvStop;
function pvOn(){try{const S=W.__echo&&W.__echo.state;if(S&&S.voice===false)return false}catch(e){}return !(W.Sound&&W.Sound.held)}
let NOISE=null;
function noiseBuf(c){if(NOISE&&NOISE.sampleRate===c.sampleRate)return NOISE;const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;NOISE=b;return b}
function tone(c,out,o){const t=o.t,d=o.d,s=c.createOscillator(),g=c.createGain();s.type=o.type||'sine';s.frequency.setValueAtTime(o.f,t);
  if(o.f2)s.frequency.exponentialRampToValueAtTime(o.f2,t+d);
  if(o.vib){const l=c.createOscillator(),lg=c.createGain();l.frequency.value=o.vib;lg.gain.value=o.vibd||o.f*.02;l.connect(lg);lg.connect(s.frequency);l.start(t);l.stop(t+d+.05);PV.nodes.push(l)}
  const a=o.a==null?.015:o.a,v=o.v==null?.3:o.v;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.setValueAtTime(v,t+Math.max(a,d-(o.r==null?.06:o.r)));g.gain.linearRampToValueAtTime(0,t+d);
  let tail=g;if(o.lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=o.lp;g.connect(f);tail=f}
  s.connect(g);tail.connect(out);s.start(t);s.stop(t+d+.02);PV.nodes.push(s)}
function noise(c,out,o){const t=o.t,d=o.d,s=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter();s.buffer=noiseBuf(c);s.loop=true;f.type=o.ft||'bandpass';f.frequency.setValueAtTime(o.f,t);if(o.f2)f.frequency.exponentialRampToValueAtTime(o.f2,t+d);f.Q.value=o.q||1;
  const v=o.v==null?.3:o.v,a=o.a==null?.01:o.a;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);
  if(o.hold){g.gain.setValueAtTime(v,t+Math.max(a,d-(o.r||.1)));g.gain.linearRampToValueAtTime(0,t+d)}else g.gain.exponentialRampToValueAtTime(.001,t+d);
  s.connect(f);f.connect(g);g.connect(out);s.start(t);s.stop(t+d+.02);PV.nodes.push(s)}
function chirp(c,out,t,f1,f2,d,v){tone(c,out,{t,d,f:f1,f2,v:v||.22,a:.008,r:.03})}
const EXSND={
 bird(c,o,t){[[0,2200,3400],[.16,3000,2300],[.34,2400,3600],[.62,2600,3800],[.78,3200,2400]].forEach(([dt,a,b])=>chirp(c,o,t+dt,a,b,.11));return 1},
 whistle(c,o,t){tone(c,o,{t,d:.55,f:1500,f2:2300,v:.22,a:.05,vib:6,vibd:25});tone(c,o,{t:t+.7,d:.6,f:2300,f2:1700,v:.22,a:.05,vib:6,vibd:25});return 1.4},
 bell(c,o,t){[0,.75].forEach(dt=>{[[1,.3],[2.76,.12],[5.4,.05]].forEach(([h,v])=>tone(c,o,{t:t+dt,d:1.1,f:880*h,v,a:.004,r:1.05}))});return 1.9},
 truck(c,o,t){tone(c,o,{t,d:1.8,f:62,f2:78,type:'sawtooth',lp:260,v:.34,a:.3,r:.5});tone(c,o,{t,d:1.8,f:124,type:'triangle',lp:400,v:.16,a:.3,r:.5});noise(c,o,{t,d:1.8,f:180,f2:240,q:.8,v:.22,a:.3,hold:1,r:.5});tone(c,o,{t,d:1.8,f:372,f2:468,v:.065,a:.3,r:.5,vib:8,vibd:12});tone(c,o,{t,d:1.8,f:496,f2:624,v:.055,a:.3,r:.5,vib:8,vibd:16});noise(c,o,{t,d:1.8,f:450,f2:520,q:.8,v:.16,a:.3,hold:1,r:.5});return 1.9},
 thunder(c,o,t){noise(c,o,{t,d:.25,f:900,ft:'lowpass',v:.35,a:.005});noise(c,o,{t:t+.08,d:2.1,f:320,f2:140,ft:'lowpass',v:.6,a:.06,hold:1,r:.9});tone(c,o,{t:t+.1,d:1.8,f:70,f2:48,v:.3,a:.1,r:.8});noise(c,o,{t:t+.08,d:2.1,f:650,f2:380,q:.7,v:.65,a:.06,hold:1,r:.9});return 2.2},
 cow(c,o,t){tone(c,o,{t,d:1.3,f:170,f2:125,type:'sawtooth',lp:520,v:.3,a:.18,r:.35,vib:5,vibd:4});tone(c,o,{t:t+.05,d:1.2,f:340,f2:250,type:'triangle',lp:700,v:.1,a:.2,r:.35});return 1.4},
 clock(c,o,t){for(let i=0;i<5;i++){const tt=t+i*.5,hi=i%2===0;noise(c,o,{t:tt,d:.06,f:hi?3200:2400,q:3,v:.45,a:.002});tone(c,o,{t:tt,d:.07,f:hi?1800:1400,v:.18,a:.002,r:.06})}return 2.6},
 heart(c,o,t){for(let i=0;i<3;i++){const tt=t+i*.8;[0,.2].forEach((dd,k)=>{tone(c,o,{t:tt+dd,d:.14,f:k?95:110,f2:55,v:.28,a:.006,r:.12});[3,4,5,6].forEach((h,j)=>tone(c,o,{t:tt+dd,d:.14,f:(k?95:110)*h,f2:55*h,v:[.09,.13,.13,.09][j],a:.006,r:.12}));noise(c,o,{t:tt+dd,d:.1,f:500,q:.8,v:.22,a:.004})})}return 2.5},
 feet(c,o,t){for(let i=0;i<6;i++){const tt=t+i*.38;noise(c,o,{t:tt,d:.09,f:i%2?700:600,ft:'lowpass',v:.55,a:.003});noise(c,o,{t:tt,d:.1,f:i%2?850:700,q:.8,v:.65,a:.003});tone(c,o,{t:tt,d:.08,f:140,f2:80,v:.3,a:.003,r:.07});tone(c,o,{t:tt,d:.08,f:420,f2:300,v:.12,a:.003,r:.07})}return 2.3},
 dog(c,o,t){[0,.42].forEach(dt=>{tone(c,o,{t:t+dt,d:.2,f:520,f2:260,type:'sawtooth',lp:1400,v:.3,a:.01,r:.12});noise(c,o,{t:t+dt,d:.18,f:1100,f2:600,q:1.2,v:.3,a:.008})});noise(c,o,{t:t+1.0,d:.9,f:900,ft:'lowpass',v:.12,a:.05,hold:1,r:.7});return 2},
 car(c,o,t){noise(c,o,{t,d:2,f:300,f2:1400,q:.7,v:.5,a:.9,hold:1,r:.9});tone(c,o,{t:t+.1,d:1.8,f:110,f2:80,type:'sawtooth',lp:300,v:.14,a:.8,r:.8});return 2.1},
 rain(c,o,t){noise(c,o,{t,d:2.2,f:3500,ft:'highpass',v:.22,a:.3,hold:1,r:.5});for(let i=0;i<26;i++)noise(c,o,{t:t+.1+i*.075+(i%3)*.012,d:.035,f:2500+(i*377)%2500,q:4,v:.3,a:.002});return 2.3},
 drum(c,o,t){for(let i=0;i<4;i++){const tt=t+i*.7;tone(c,o,{t:tt,d:.4,f:150,f2:60,v:.3,a:.003,r:.36});[2,3,4,5].forEach((h,j)=>tone(c,o,{t:tt,d:.4,f:150*h,f2:90*h,v:[.08,.16,.11,.06][j],a:.003,r:.36}));noise(c,o,{t:tt,d:.08,f:800,q:.8,v:.3,a:.002})}return 2.6},
 sing(c,o,t){const mel=[392,440,494,392,440,494];mel.forEach((f,i)=>tone(c,o,{t:t+i*.26,d:i%3===2?.4:.24,f,type:'triangle',v:.26,a:.04,r:.08,vib:5.5,vibd:6}));return 1.9},
 birdsong(c,o,t){const ph=[[0,2600,3100],[.13,3100,2700],[.26,2900,3500]];[0,.62].forEach(off=>ph.forEach(([dt,a,b])=>chirp(c,o,t+off+dt,a,b,.1)));return 1.2},
 bells(c,o,t){[[0,784],[.3,659],[.6,784],[.9,659],[1.25,784],[1.55,659]].forEach(([dt,f])=>{[[1,.26],[2.7,.08]].forEach(([h,v])=>tone(c,o,{t:t+dt,d:.6,f:f*h,v,a:.004,r:.58}))});return 2.2}};
M.examples=EXSND;
function playPreview(key,btn){pvStop();const fn=EXSND[key];if(!fn)return false;const c=W.Sound&&W.Sound.ctx;if(!c)return false;
  if(c.state!=='running'&&!(W.Sound&&W.Sound.held)){try{c.resume()}catch(e){}}
  btn.classList.add('playing');btn.setAttribute('aria-pressed','true');PV.btn=btn;
  let dur=1;if(pvOn()){const bus=c.createGain();bus.gain.value=.8;bus.connect((W.Sound&&W.Sound.out)||c.destination);PV.bus=bus;
    try{dur=fn(c,bus,c.currentTime+.03)||1}catch(e){}}
  PV.timer=setTimeout(()=>{if(PV.btn===btn){btn.classList.remove('playing');btn.setAttribute('aria-pressed','false');PV.btn=null}PV.nodes=[]},Math.round((dur+.1)*1000));
  M.lastPreview=key;return true}
function close(){pvStop();const o=document.querySelector('.msn');if(o)o.remove()}
M.offer=function(){if(!DATA||!host||document.querySelector('.msn'))return false;const sc=host.sc();if(!sc)return false;
  let m=null;host.state(st=>{m=M.canOffer(DATA,st,host.level(),{now:Date.now(),sessions:host.sessions(),care:host.care(),offered:SES.offered})});if(!m)return false;
  SES.offered=true;const l=host.line(m.give),G=GUIDE[m.id];const d=document.createElement('div');d.className='msn msncard';
  const chips=G?G.ex.map(([k,lab])=>'<button type="button" class="msnchip" data-ex="'+k+'" aria-pressed="false" aria-label="Hear '+esc(lab)+'">'+svg(k)+'<span class="msnlab">'+esc(lab)+'</span>'+speaker+'</button>').join(''):'';
  d.innerHTML='<div class="msnsoft"><img src="px/missions/pic_'+m.id+'.png" class="msnc" alt="" draggable="false" hidden><div class="msnline">'+esc((l&&l.text)||'')+'</div>'+
    (G?'<div class="msnhint">'+esc(G.hint)+'</div><div class="msnex" role="group" aria-label="Sound examples">'+chips+'</div>':'')+
    '<button class="btn msnok" id="msnok">Let\'s listen!</button></div>';sc.appendChild(d);   // Dec 29: explanation + labelled example chips you can tap to hear
  d.querySelectorAll('.msnchip').forEach(b=>b.onclick=e=>{e.stopPropagation();playPreview(b.dataset.ex,b)});
  d.querySelector('#msnok').onclick=e=>{e.stopPropagation();host.state(st=>M.give(st,m.id,Date.now()));close();if(W.SFX)try{W.SFX('ui_confirm')}catch(_){}};
  return m.id};
M.ask=function(){if(!DATA||!host||SES.asked||document.querySelector('.msn'))return false;const sc=host.sc();if(!sc)return false;
  let id=null;host.state(st=>{id=M.canAsk(st,{now:Date.now(),sessStart:SES.start,asked:SES.asked,care:host.care()})});const m=id&&M.findMission(DATA,id);if(!m)return false;
  SES.asked=true;const l=host.line(m.ask);const d=document.createElement('div');d.className='msn msnask';
  const pic=a=>a.id==='bird'&&m.id==='song_back'?'birdsong':a.id==='bell'&&m.id==='song_back'?'bells':(ASKICON[a.id]||a.id);
  const btn=(a,key,lab,k)=>'<button class="msnans" data-a="'+key+'" aria-label="'+esc(lab)+'">'+svg(k)+'<span class="msnlab">'+esc(lab)+'</span></button>';
  d.innerHTML='<div class="msnbox msnaskbox"><div class="msnline msnq">'+esc((l&&l.text)||'')+'</div><div class="msnrow">'+m.answers.slice(0,4).map(a=>btn(a,a.id,ANSLAB[a.id]||a.id,pic(a))).join('')+btn(null,'not_yet','Not yet','sleep')+'</div></div>';
  sc.appendChild(d);
  d.querySelectorAll('.msnans').forEach(b=>b.onclick=e=>{e.stopPropagation();const k=b.dataset.a;close();
    if(k==='not_yet'){host.state(st=>M.notYet(st,m.id,Date.now()));setTimeout(()=>host.talk(host.line('mission_not_yet')),300);return}
    const a=m.answers.find(x=>x.id===k);host.state(st=>M.answer(st,m.id,k,Date.now()));playAnswer(a);host.event('mission_back');host.react('delighted');
    setTimeout(()=>host.talk(host.line('mission_back')),400)});
  return m.id};
M.hasTab=()=>{let on=false;if(host)host.state(st=>{on=Object.keys(norm(st).given).length>0});return on};
M.page=function(parent){if(!DATA||!host)return;let R=null;host.state(st=>{R=M.rows(DATA,st)});const n=R.rows.length+(R.next?1:0);
  const d=document.createElement('div');d.className='msnpage';let h=img('px/missions/listen_page_top.png',8,52)+R.rows.map((r,i)=>{const y=52+34+30*i;
    return img('px/missions/listen_page_row.png',8,y)+img(r.mini,22,y+3)+(r.found?img('px/missions/bubble_found.png',132,y+2)+img(r.found,137,y+7):img('px/missions/bubble_listening.png',132,y+2))}).join('');
  if(R.next)h+=img('px/missions/listen_page_row.png',8,52+34+30*R.rows.length)+img('px/missions/listen_next.png',22,52+34+30*R.rows.length+3);
  h+=img('px/missions/listen_page_bottom.png',8,52+34+30*n);
  d.innerHTML=`<button class="btn small ico msnx" aria-label="Close">✕</button><div class="msntitle">Listening</div>`+h;(parent||document.getElementById('screen')||document.body).appendChild(d);
  d.querySelector('.msnx').onclick=()=>d.remove();return d};
W.Missions=M;
})();
