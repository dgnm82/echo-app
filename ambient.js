// Audio Polish (Dec 24): living ambient soundscapes on the home scene. 100% offline, synthesized with Web Audio (no files, no network).
// Per family + time of day, always soft and well under the music:
//   Meadow / Woods (slyte, whimber, twitchel): day = airy breeze + occasional distant bird chirps; night = softer breeze + gentle crickets
//   Farm (cloverkin): day = warm pasture breeze + light birdsong; night = cozy crickets + calm evening hush
//   Ocean Cove (tidelings): day = gentle rhythmic cove surf; night = calm, slow tide hush
//   Crystal Cavern (glimmerlings): day = soft cave air + water drips + shimmering crystal chimes (E Lydian); night = still pool hush +
//   a slow, rare chime and the odd drip
// Safety: starts only after Sound.unlock (a user gesture); silent at once when muted (S.voice / S.music off), the page is hidden, or
// Sound.hold is on; ducks smoothly to silence off the home scene (Jam Pad, Duet, Echo It Back, mini-games...), while the Song Jar is
// open, while Band Jam or a saved jam plays, and while the Sing it! mic is open. It follows the family and the day/night phase.
(function(W){
'use strict';
const A={level:.05,fadeIn:1.2,fadeOut:.45,tick:200};
let ctx=null,master=null,noise=null,beds={},key=null,timer=0,built=false,birds=0,nextBird=0,chirps=0,nextDrip=0,nextChime=0,drips=0,chimes=0;
const FARM=new Set(['cloverkin']),OCEAN=new Set(['tidelings']),CAVE=new Set(['glimmerlings']);
function state(){try{return W.__echo&&W.__echo.state}catch(e){return null}}
function famId(){const S=state();if(!S||!S.kind)return null;try{return W.FAMILIES?W.FAMILIES.idOf(S.kind):S.kind}catch(e){return S.kind}}
function night(){try{if(W.__echo&&W.__echo.band){const t=W.__echo.band();return t==='evening'||t==='night'}}catch(e){}
  const h=new Date().getHours();return h>=17||h<6}
function scene(){const f=famId();if(!f)return null;const place=CAVE.has(f)?'cavern':OCEAN.has(f)?'ocean':FARM.has(f)?'farm':'meadow';return place+'_'+(night()?'night':'day')}
// why the soundscape is silent right now (null = it may play)
function blocked(){
  const S=state(),Sd=W.Sound;
  if(!Sd||!Sd.unlocked||!Sd.ctx)return 'locked';
  if(typeof document!=='undefined'&&document.hidden)return 'hidden';
  if(Sd.held)return 'hold';
  if(S&&(S.voice===false||S.music===false))return 'muted';
  if(W.MicListen&&MicListen.live)return 'mic';
  if(!document.getElementById('home')||document.getElementById('gs'))return 'away';
  if(document.querySelector('.sjwrap'))return 'songjar';
  try{if(W.BandJam&&BandJam.status&&BandJam.status().playing)return 'bandjam'}catch(e){}
  try{if(W.JamPad&&JamPad.songPlaying&&JamPad.songPlaying())return 'song'}catch(e){}
  return null;
}
function noiseBuf(c){const n=c.sampleRate*4,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);let br=0;
  for(let i=0;i<n;i++){const w=Math.random()*2-1;br=(br+.02*w)/1.02;d[i]=br*3.2}   // brown-ish noise: soft, no hiss
  // crossfade the loop seam so the loop never clicks
  const f=Math.floor(c.sampleRate*.25);for(let i=0;i<f;i++){const k=i/f;d[i]=d[i]*k+d[n-f+i]*(1-k)}
  return b}
function loopNoise(c,dest){const s=c.createBufferSource();s.buffer=noise;s.loop=true;s.loopEnd=noise.duration-.25;s.connect(dest);s.start(0,Math.random()*2);return s}
function lfo(c,param,hz,depth,base){param.value=base;const o=c.createOscillator(),g=c.createGain();o.frequency.value=hz;g.gain.value=depth;o.connect(g);g.connect(param);o.start(0);return o}
function filt(c,type,f,q){const b=c.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q==null?.7:q;return b}
// a steady bed: filtered noise with a slow swell (breeze) ; o.wave: surf swell period in seconds
function windBed(c,out,o){const g=c.createGain(),lp=filt(c,'lowpass',o.cut,.6),hp=filt(c,'highpass',o.hp||120);
  loopNoise(c,hp);hp.connect(lp);lp.connect(g);g.connect(out);
  lfo(c,g.gain,o.swell,o.depth,o.level);if(o.cutSwell)lfo(c,lp.frequency,o.swell*.7,o.cutSwell,o.cut);return g}
// crickets: little groups of 3-4 tiny soft high pulses, a new group every ~1.2-2.4 s (scheduled ahead on the audio clock)
function cricketBed(c,out,o){const g=c.createGain();g.gain.value=o.level;g.connect(out);return {g,o,next:0}}
function cricketGroup(c,b){const o=b.o,t=c.currentTime+.03,n=3+Math.floor(Math.random()*2);
  for(let i=0;i<n;i++){const t0=t+i*.055,d=.035;
    const os=c.createOscillator(),g=c.createGain();os.type='sine';os.frequency.value=o.hz*(.99+Math.random()*.02);
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(1,t0+.008);g.gain.linearRampToValueAtTime(0,t0+d);
    os.connect(g);g.connect(b.g);os.start(t0);os.stop(t0+d+.01)}
  chirps++}
function bird(c,out,o){   // one soft distant chirp: 2-3 tiny sine notes with a quick glide
  const t=c.currentTime+.02,n=2+Math.floor(Math.random()*2),base=o.hz*(.92+Math.random()*.16);
  for(let i=0;i<n;i++){const t0=t+i*(.09+Math.random()*.05),d=.07+Math.random()*.04;
    const os=c.createOscillator(),g=c.createGain();os.type='sine';
    os.frequency.setValueAtTime(base*(i%2?.94:1.06),t0);os.frequency.exponentialRampToValueAtTime(base*(i%2?1.08:.9),t0+d);
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(o.level,t0+.015);g.gain.linearRampToValueAtTime(0,t0+d);
    os.connect(g);g.connect(out);os.start(t0);os.stop(t0+d+.02)}
  chirps++}
// a cave water drip: one tiny sine 'plip' gliding down, with a faint echo a moment later
function drip(c,out,o){const t=c.currentTime+.02,f=o.hz*(.85+Math.random()*.3);
  for(const [dt,v] of [[0,1],[.16,.28]]){const t0=t+dt,os=c.createOscillator(),g=c.createGain();os.type='sine';
    os.frequency.setValueAtTime(f,t0);os.frequency.exponentialRampToValueAtTime(f*.55,t0+.07);
    g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(o.level*v,t0+.006);g.gain.exponentialRampToValueAtTime(.0001,t0+.12);
    os.connect(g);g.connect(out);os.start(t0);os.stop(t0+.14)}
  drips++;chirps++}
// a crystal shimmer: one soft glass-bell note of the E Lydian scale (two sine partials, long gentle decay)
const CAVE_NOTES=[76,78,80,82,83,85,88];   // E5 F#5 G#5 A#5 B5 C#6 E6
function chime(c,out,o){const t=c.currentTime+.02,m=CAVE_NOTES[Math.floor(Math.random()*CAVE_NOTES.length)],f=440*Math.pow(2,(m-69)/12);
  for(const [k,v] of [[1,1],[2.76,.22]]){const os=c.createOscillator(),g=c.createGain();os.type='sine';os.frequency.value=f*k;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(o.level*v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+o.decay/k);
    os.connect(g);g.connect(out);os.start(t);os.stop(t+o.decay/k+.05)}
  chimes++;chirps++}
const BEDS={
  meadow_day:{wind:{cut:700,swell:.11,depth:.35,level:.55},birds:{hz:3100,level:.16,gap:[5,11]}},
  meadow_night:{wind:{cut:480,swell:.07,depth:.3,level:.45},crickets:{hz:4300,rate:24,phrase:.22,level:.07}},
  farm_day:{wind:{cut:560,swell:.09,depth:.32,level:.6},birds:{hz:2700,level:.15,gap:[4,9]}},
  farm_night:{wind:{cut:380,swell:.05,depth:.25,level:.4},crickets:{hz:4000,rate:20,phrase:.16,level:.075}},
  ocean_day:{wind:{cut:900,hp:90,swell:.14,depth:.5,level:.75,cutSwell:500}},
  ocean_night:{wind:{cut:520,hp:80,swell:.075,depth:.45,level:.6,cutSwell:220}},
  cavern_day:{wind:{cut:420,hp:60,swell:.06,depth:.25,level:.5},drips:{hz:1500,level:.14,gap:[2.5,6]},chimes:{level:.07,decay:2.2,gap:[6,12]}},
  cavern_night:{wind:{cut:300,hp:50,swell:.04,depth:.2,level:.42},drips:{hz:1300,level:.1,gap:[6,12]},chimes:{level:.055,decay:3,gap:[11,20]}}
};
function build(){const c=W.Sound&&W.Sound.ctx;if(!c)return false;if(built&&ctx===c)return true;
  ctx=c;beds={};key=null;
  master=c.createGain();master.gain.value=0;master.connect((W.Sound.out)||c.destination);
  noise=noiseBuf(c);built=true;return true}
function bed(k){if(beds[k])return beds[k];const o=BEDS[k],g=ctx.createGain();g.gain.value=0;g.connect(master);
  if(o.wind)windBed(ctx,g,o.wind);const cr=o.crickets?cricketBed(ctx,g,o.crickets):null;
  return beds[k]={g,o,birds:o.birds||null,crickets:cr,drips:o.drips||null,chimes:o.chimes||null}}
function ramp(p,v,sec){const t=ctx.currentTime;try{p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);p.linearRampToValueAtTime(v,t+sec)}catch(e){p.value=v}}
function hush(now){if(!master)return;const t=ctx.currentTime;try{master.gain.cancelScheduledValues(t);if(now)master.gain.setValueAtTime(0,t);else{master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(0,t+A.fadeOut)}}catch(e){master.gain.value=0}A._rising=0}
function update(){
  const why=blocked();
  if(why){if(built)hush(why==='hidden'||why==='muted'||why==='hold');A.why=why;return}
  if(!build())return;
  const k=scene();if(!k||!BEDS[k])return;
  if(k!==key){const nb=bed(k);if(key&&beds[key])ramp(beds[key].g.gain,0,1.4);ramp(nb.g.gain,1,1.4);key=k;nextBird=performance.now()+2500;nextDrip=performance.now()+1500;nextChime=performance.now()+3500}
  const b=beds[key];
  if(b.crickets&&performance.now()>=b.crickets.next){try{cricketGroup(ctx,b.crickets)}catch(e){}b.crickets.next=performance.now()+1200+Math.random()*1200}
  if(b.birds&&performance.now()>=nextBird){try{bird(ctx,b.g,b.birds)}catch(e){}birds++;nextBird=performance.now()+(b.birds.gap[0]+Math.random()*(b.birds.gap[1]-b.birds.gap[0]))*1000}
  if(b.drips&&performance.now()>=nextDrip){try{drip(ctx,b.g,b.drips)}catch(e){}nextDrip=performance.now()+(b.drips.gap[0]+Math.random()*(b.drips.gap[1]-b.drips.gap[0]))*1000}
  if(b.chimes&&performance.now()>=nextChime){try{chime(ctx,b.g,b.chimes)}catch(e){}nextChime=performance.now()+(b.chimes.gap[0]+Math.random()*(b.chimes.gap[1]-b.chimes.gap[0]))*1000}
  if(master.gain.value<A.level-.0005){const t=ctx.currentTime;if(!A._rising||A._rising<t){ramp(master.gain,A.level,A.fadeIn);A._rising=t+A.fadeIn}}
  A.why=null;
}
function startPoll(){if(timer)return;timer=setInterval(()=>{try{update()}catch(e){}},A.tick)}
if(typeof document!=='undefined'){
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hush(true);else try{update()}catch(e){}});
  startPoll();
}
A.info=()=>({built,key,why:blocked(),scene:scene(),level:master?master.gain.value:0,target:A.level,
  beds:Object.fromEntries(Object.entries(beds).map(([k,b])=>[k,+b.g.gain.value.toFixed(3)])),chirps,drips,chimes,ctx:ctx?ctx.state:null});
A.update=update;A.BEDS=BEDS;
W.Ambient=A;
})(typeof window!=='undefined'?window:globalThis);
