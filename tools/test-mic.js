// Wave 5.2 "Sing it! 🎤" mic core (mic_listen.js): pitch, note segmentation, claps, pad folding, and the on-device rule.
const fs=require('fs'),path=require('path');
const ML=require('../mic_listen.js'),P=ML._pure;
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const SR=48000,N=2048;
function tone(hz,amp,parts,ph){const x=new Float32Array(N);for(let i=0;i<N;i++){let v=0;(parts||[[1,1]]).forEach(([m,a])=>{v+=a*Math.sin(2*Math.PI*hz*m*(i+(ph||0))/SR)});x[i]=amp*v}return x}
function noise(amp,seed){let s=seed||7;const x=new Float32Array(N);for(let i=0;i<N;i++){s=(s*1664525+1013904223)>>>0;x[i]=amp*(s/2147483648-1)}return x}
// 1. pitch on pure tones and voice-like (harmonic) tones across a child's range
for(const hz of [130.8,196,261.6,329.6,440,523.3,698.5,880]){const p=P.pitch(tone(hz,.3),SR);ok(Math.abs(p.hz-hz)/hz<.01&&p.clarity>.9,'sine '+hz+' -> '+p.hz.toFixed(1)+' clarity '+p.clarity.toFixed(2))}
for(const hz of [220,293.7,392,587.3]){const p=P.pitch(tone(hz,.25,[[1,1],[2,.6],[3,.35],[4,.2]]),SR);ok(Math.abs(p.hz-hz)/hz<.012&&p.clarity>.85,'voice-like '+hz+' -> '+p.hz.toFixed(1))}
{const p=P.pitch(tone(300,.2,[[1,.4],[2,1],[3,.5]]),SR);ok(Math.abs(p.hz-300)/300<.012,'weak fundamental 300 Hz is not an octave error -> '+p.hz.toFixed(1))}
{const p=P.pitch(noise(.3),SR);ok(p.clarity<.6,'noise has low clarity '+p.clarity.toFixed(2))}
// 2. pad folding: any octave, nearest pitch class
const pads=[65,67,69,72,74];   // F G A C D (twitchel-like)
ok(P.nearestPad(77,pads)===0,'high F (an octave up) folds to the F pad');
ok(P.nearestPad(55,pads)===1,'low G folds to the G pad');
ok(P.nearestPad(69.4,pads)===2,'a slightly sharp A lands on A');
ok(P.nearestPad(84,[60,72])===1,'two C pads: the closer octave wins');
// 3. tracker: three sung notes with short gaps -> three notes; a held note sends once; a dip splits a repeated note
function run(segs,band){const tr=P.tracker({hold:ML.HOLD[band||'7-8']});tr.setFloor(.004);let t=0;const out=[];
  segs.forEach(([hz,ms,amp])=>{for(let k=0;k<ms/20;k++){const v=hz?{rms:amp||.1,hz,clarity:.95}:{rms:.001,hz:0,clarity:0};out.push(...tr.push(Object.assign({t,hi:-60},v)));t+=20}});return out}
{const e=run([[261.6,300],[0,80],[329.6,300],[0,80],[392,300]]);const n=e.filter(x=>x.type==='note').map(x=>Math.round(x.midi));ok(n.join()==='60,64,67','do-mi-sol -> '+n)}
{const e=run([[440,1200]]);ok(e.filter(x=>x.type==='note').length===1,'a long held note counts once')}
{const e=run([[440,300],[0,60],[440,300]]);ok(e.filter(x=>x.type==='note').length===2,'do do (with a breath) = two notes')}
{const e=run([[440,80]],'9-10');ok(e.filter(x=>x.type==='note').length===0,'a short scoop (80 ms) is not a note')}
{const e=run([[440,140]],'5-6');ok(e.filter(x=>x.type==='note').length===1,'younger band: 140 ms counts (hold 120 ms)')}
{const e=run([[440,300],[466.2,300]]);ok(e.filter(x=>x.type==='note').length===2,'a pitch move of a half step starts the next note (legato)')}
// 4. claps: high-band jump + loud + unpitched; refractory 120 ms; quiet room never claps
{const tr=P.tracker({hold:150});tr.setFloor(.004);let c=0,t=0;const f=(hi,r)=>{c+=tr.push({t,rms:r,hz:0,clarity:.2,hi}).filter(x=>x.type==='clap').length;t+=20};
  for(let k=0;k<5;k++)f(-70,.002);f(-40,.2);f(-45,.1);for(let k=0;k<10;k++)f(-70,.002);f(-38,.25);for(let k=0;k<7;k++)f(-70,.002);f(-36,.25);ok(c===3,'three claps -> '+c);
  const t2=P.tracker({hold:150});t2.setFloor(.004);let q=0;for(let k=0;k<50;k++)q+=t2.push({t:k*20,rms:.003,hz:0,clarity:.1,hi:-70+(k%2)*10}).length;ok(q===0,'quiet room: no claps, no notes')}
{const tr=P.tracker({hold:150});tr.setFloor(.004);let c=0;for(let k=0;k<3;k++)c+=tr.push({t:k*20,rms:.2,hz:0,clarity:.2,hi:k?-30:-70}).filter(x=>x.type==='clap').length;ok(c===1,'refractory: one clap per hit')}
// 5. highDb reads only the >= 2 kHz bins
{const fq=new Float32Array(1024).fill(-100);for(let i=100;i<1024;i++)fq[i]=-30;const a=P.highDb(fq,48000,2048);fq.fill(-100);const b=P.highDb(fq,48000,2048);ok(a>b+60,'high band dB rises with high-band energy')}
// 6. on-device rule: no network, no recording, no speech recognition, the analyser is never connected to the speakers
{const src=fs.readFileSync(path.join(__dirname,'..','mic_listen.js'),'utf8').replace(/\/\/.*$/gm,'');
  for(const w of ['fetch(','XMLHttpRequest','WebSocket','MediaRecorder','SpeechRecognition','sendBeacon','localStorage','.destination'])ok(!src.includes(w),'mic_listen.js never uses '+w);
  ok(/me\.src\.connect\(me\.an\)/.test(src)&&!/me\.an\.connect/.test(src),'mic -> analyser only (dead end)')}
console.log(fail?'MIC TESTS FAILED '+fail:'mic listen tests ok ('+pass+' checks)');process.exit(fail?1:0);
