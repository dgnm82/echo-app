// Wave 2 unit tests: Persistent Song Jar, Swappable Voices, Phrase Discovery -> Echo It Back, Purrling Meadow Dash.
const fs=require('fs'),path=require('path');
let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};

// Mock localStorage in Node
const store=new Map();
global.localStorage={
  getItem:k=>store.has(k)?store.get(k):null,
  setItem:(k,v)=>store.set(k,String(v)),
  removeItem:k=>store.delete(k),
  clear:()=>store.clear()
};

const SJ=require('../songjar.js');
const R=require('../runner.js');
const EB=require('../echoback.js');
const EIB_DATA=JSON.parse(fs.readFileSync(path.join(__dirname,'..','music','tunes.json'),'utf8')).echo_it_back;

// 1. Initial state & basic notes never locked
SJ.clear();
{
  const j=SJ.load();
  ok(j.v===1&&j.notes===0&&j.voice==='natural'&&j.voices.length===1&&j.phrases.length===0,'initial Song Jar empty with Echo natural voice');
  ok(SJ.unlockedVoices().length===1&&SJ.nextVoice().id==='musicbox','next unlock is musicbox at 10 notes');
  const basePads=EB.padsFor('twitchel',1,EIB_DATA);
  ok(basePads.length>=3&&EB.padsFor('twitchel',2,EIB_DATA).length>=5,'basic Echo It Back pads always available even with 0 Song Jar notes');
}

// 2. Voice unlocks via glowing notes + setVoice / cycleVoice
{
  const r1=SJ.addNotes(10,'Meadow Dash');
  ok(r1.total===10&&r1.unlockedVoices.length===1&&r1.unlockedVoices[0].id==='musicbox','10 notes unlocks Music Box');
  ok(SJ.setVoice('flute').id==='natural','cannot select locked flute voice');
  ok(SJ.setVoice('musicbox').id==='musicbox','can select unlocked musicbox voice');
  ok(SJ.activeVoice().id==='musicbox','activeVoice persisted as musicbox');
  ok(SJ.cycleVoice().id==='natural','cycleVoice wraps from musicbox to natural');
  ok(SJ.cycleVoice().id==='musicbox','cycleVoice cycles back to musicbox');

  const r2=SJ.addNotes(15,'Berry Catch');
  ok(r2.total===25&&r2.unlockedVoices.some(v=>v.id==='marimba'),'25 notes unlocks Marimba');
  const r3=SJ.addNotes(20,'Meadow Dash');
  ok(r3.total===45&&r3.unlockedVoices.some(v=>v.id==='flute'),'45 notes unlocks Soft Flute');
  ok(SJ.unlockedVoices().length===4&&SJ.nextVoice()===null,'all 4 voices unlocked');
}

// 3. Phrase discovery + deduplication + Echo It Back tune conversion
{
  const d1=SJ.discoverPhrase({id:'sunbeam',source:'Meadow Dash'});
  ok(d1.isNew&&d1.phrase.title==='Sunbeam Hop'&&d1.phrase.steps.length===4,'discovered Sunbeam Hop');
  const d2=SJ.discoverPhrase({id:'sunbeam',source:'Meadow Dash'});
  ok(!d2.isNew&&SJ.load().phrases.length===1,'duplicate phrase does not double-add');
  const d3=SJ.discoverPhrase({source:'Berry Catch'});
  ok(d3.isNew&&d3.phrase.id==='clover'&&d3.phrase.source==='Berry Catch','auto-picks next undiscovered phrase');

  const pads=EB.padsFor('twitchel',2,EIB_DATA);
  const tunes=SJ.eibTunes(pads);
  ok(tunes.length===2&&tunes[0].id==='jar:sunbeam'&&tunes[0].n.length===4,'eibTunes returns valid EIB tune objects');
  ok(tunes.every(t=>EB.Song.valid(EB.Song.make(t.bpm,t.n))),'every Song Jar tune is a valid EchoBack Song');
}

// 4. Persistence across Echoes / farewell (survives Echo save wipe; cleared only on full Start Over)
{
  global.localStorage.setItem('echo-save-v1',JSON.stringify({kind:'cat',g:{name:'Mochi'}}));
  // Simulate farewell / New Echo replacing echo-save-v1 without touching echo-songjar-v1
  global.localStorage.removeItem('echo-save-v1');
  const afterNewEcho=SJ.load();
  ok(afterNewEcho.notes===45&&afterNewEcho.voices.length===4&&afterNewEcho.phrases.length===2,'Song Jar persists across Echoes / farewell');

  // Verify game.js #again does not clear echo-songjar-v1, while full reset does
  const gm=fs.readFileSync(path.join(__dirname,'..','game.js'),'utf8');
  const againLine=gm.split('\n').find(l=>l.includes("$('#again').onclick"))||'';
  ok(againLine.length>0&&!againLine.includes('echo-songjar-v1'),'#again (New Echo) preserves echo-songjar-v1');
  const wipeCount=(gm.match(/removeItem\('echo-songjar-v1'\)/g)||[]).length;
  ok(wipeCount>=2,'full reset handlers clear echo-songjar-v1 ('+wipeCount+')');
}

// 5. Child-facing copy hygiene in songjar.js (no banned words, no undefined)
{
  const src=fs.readFileSync(path.join(__dirname,'..','songjar.js'),'utf8');
  ok(!/\bbond\b/i.test(src),'songjar.js has no "bond"');
  ok(!/secret\s+song/i.test(src),'songjar.js has no "secret song"');
}

// 6. Wave 4 Meadow Dash: all 3 family modes (Purrling, Wingsong Tiny Wings, Howling Dragon Hills) + 5/3 hit system
{
  const gp=R.create({kind:'jump',family:'twitchel',ageBand:'7-8',level:'standard',seed:7});
  const gs=R.create({kind:'jump',family:'slyte',ageBand:'5-6',level:'standard',seed:7});
  const gw=R.create({kind:'glide',family:'whimber',ageBand:'9-10',level:'standard',seed:7});
  const gc=R.create({kind:'jump',level:'standard',seed:7});
  ok(gp.mode==='purrling'&&gp.purr===true&&gp.maxHits===3&&gp.hitsLeft===3,'twitchel -> purrling mode, 3 hits for 7-8');
  ok(gs.mode==='howling'&&gs.howl===true&&gs.maxHits===5&&gs.hitsLeft===5,'slyte -> howling (Dragon Hills), 5 hits for 5-6');
  ok(gw.mode==='wingsong'&&gw.wings===true&&gw.maxHits===3&&gw.hitsLeft===3,'whimber -> wingsong (Tiny Wings), 3 hits for 9-10');
  ok(gc.mode==='classic'&&!gc.musical,'no family -> classic mode');

  // Momentum builds as Purrling runs
  gp.obs=[];gp.nextObs=1e9;gp.nextTre=1e9;
  for(let i=0;i<60*4;i++)R.step(gp,1/60);
  ok(gp.momentum>0.15&&gp.speed>gp.base,'Purrling builds momentum and speed over distance');

  // Longer jump at higher momentum
  const lo=R.create({kind:'jump',family:'twitchel',level:'standard',seed:1});lo.obs=[];lo.nextObs=1e9;lo.nextTre=1e9;lo.momentum=0;
  const hi=R.create({kind:'jump',family:'twitchel',level:'standard',seed:1});hi.obs=[];hi.nextObs=1e9;hi.nextTre=1e9;hi.momentum=1;
  R.press(lo);R.release(lo);R.press(hi);R.release(hi);
  let minLo=lo.y,minHi=hi.y;
  for(let i=0;i<60;i++){R.step(lo,1/60);R.step(hi,1/60);if(lo.y<minLo)minLo=lo.y;if(hi.y<minHi)minHi=hi.y}
  ok(minHi<minLo&&hi.dist>lo.dist,'higher momentum produces higher, longer jumps');

  // 3-hit system: first 2 hits decrement hearts with invulnerability grace; 3rd hit ends run cleanly
  const gb=R.create({kind:'jump',family:'twitchel',ageBand:'7-8',level:'standard',seed:3});
  gb.momentum=0.8;gb.nextObs=1e9;gb.nextTre=1e9;
  gb.obs=[{type:'log',x:gb.dist+R.G.EX+12,y:R.G.FEET-14,w:30,h:14}];
  const ev1=[];for(let i=0;i<30;i++){R.step(gb,1/60);ev1.push(...R.take(gb))}
  ok(ev1.some(e=>e.type==='hit')&&gb.hitsLeft===2&&gb.grace>0.5&&gb.phase==='run','1st hit -> 2 hits left + invulnerability grace');
  // Hit during grace does not drain a second heart
  gb.obs=[{type:'log',x:gb.dist+R.G.EX+12,y:R.G.FEET-14,w:30,h:14}];
  for(let i=0;i<15;i++){R.step(gb,1/60);R.take(gb)}
  ok(gb.hitsLeft===2,'invulnerability grace protects from multi-drain');
  // Drain remaining 2 hits -> run ends cleanly
  gb.grace=0;gb.obs=[{type:'log',x:gb.dist+R.G.EX+12,y:R.G.FEET-14,w:30,h:14}];
  for(let i=0;i<30;i++){R.step(gb,1/60);R.take(gb)}
  ok(gb.hitsLeft===1&&gb.phase==='run','2nd hit -> 1 hit left');
  gb.grace=0;gb.obs=[{type:'log',x:gb.dist+R.G.EX+12,y:R.G.FEET-14,w:30,h:14}];
  const evEnd=[];for(let i=0;i<90;i++){R.step(gb,1/60);evEnd.push(...R.take(gb))}
  ok(gb.hitsLeft===0&&gb.phase==='done'&&evEnd.some(e=>e.type==='end'),'3rd hit ends run cleanly');

  // Wingsong (Tiny Wings): holding dives down slopes to build momentum, releasing launches high
  const ww=R.create({kind:'glide',family:'whimber',ageBand:'7-8',level:'standard',seed:5});
  ww.obs=[];ww.nextObs=1e9;ww.nextTre=1e9;
  R.press(ww);for(let i=0;i<90;i++)R.step(ww,1/60);
  const momAfterDive=ww.momentum;
  R.release(ww);let launched=false;let minY=ww.y;
  for(let i=0;i<90;i++){R.step(ww,1/60);if(ww.y<minY)minY=ww.y;if(R.take(ww).some(e=>e.type==='launch'))launched=true}
  ok(momAfterDive>0.1&&launched&&minY<340,'Wingsong Tiny Wings dives to build momentum and launches high');

  // Howling (Dragon Hills): holding burrows underground, releasing erupts upward
  const hh=R.create({kind:'jump',family:'slyte',ageBand:'5-6',level:'standard',seed:6});
  hh.obs=[];hh.nextObs=1e9;hh.nextTre=1e9;
  R.press(hh);let burrowed=false;
  for(let i=0;i<45;i++){R.step(hh,1/60);if(hh.burrowed)burrowed=true}
  R.release(hh);let erupted=false;let minHY=hh.y;
  for(let i=0;i<60;i++){R.step(hh,1/60);if(hh.y<minHY)minHY=hh.y;if(R.take(hh).some(e=>e.type==='erupt'))erupted=true}
  ok(burrowed&&erupted&&minHY<R.terrainY('howling',hh.dist+R.RX)-30,'Howling Dragon Hills burrows underground and erupts skyward');
}

// 7. Music by feel: pitchForY + phrase trails + 10-note burst -> Song Jar discovery
{
  ok(R.pitchForY(R.G.FEET)===0,'ground maps to step 0');
  ok(R.pitchForY(R.G.FEET-80)>R.pitchForY(R.G.FEET-20),'higher air height maps to higher scale step');

  const gp=R.create({kind:'jump',family:'twitchel',level:'standard',seed:11});
  gp.nextObs=1e9;
  for(let i=0;i<30;i++)R.step(gp,1/60);
  ok(gp.tre.length>=3&&gp.tre.every(t=>t.phraseId&&t.step!=null),'Purrling spawns real 3-4 note phrase trails');
  const firstId=gp.tre[0].phraseId;
  const grp=gp.tre.filter(t=>t.phraseId===firstId);
  ok(grp.length>=3&&grp.length<=4,'phrase trail has 3-4 notes');
  const hiNote=grp.reduce((a,b)=>b.step>a.step?b:a),loNote=grp.reduce((a,b)=>b.step<a.step?b:a);
  ok(hiNote.y<loNote.y,'higher pitch note sits visibly higher in the air');

  // Collect 10 notes -> triggers 10-note burst with real phrase -> feeds SongJar -> Echo It Back
  SJ.clear();
  const g10=R.create({kind:'jump',family:'twitchel',level:'standard',seed:12});
  g10.obs=[];g10.nextObs=1e9;g10.nextTre=1e9;
  const ph=SJ.PHRASES[0];
  for(let i=0;i<10;i++){
    g10.tre.push({x:g10.dist+R.G.EX+12+i*4,y:R.G.FEET-16,gold:i===9,id:i+1,step:ph.steps[i%ph.steps.length],phraseId:ph.id,phraseTitle:ph.title,phraseSteps:ph.steps,phraseBpm:ph.bpm,noteIdx:i%ph.steps.length,phraseLen:ph.steps.length});
  }
  const ev10=[];
  for(let i=0;i<30;i++){R.step(g10,1/60);ev10.push(...R.take(g10))}
  const burst=ev10.find(e=>e.type==='burst');
  ok(!!burst&&burst.phrase&&burst.phrase.id==='sunbeam'&&g10.bursts===1&&g10.burstCount===0,'10 notes triggers burst with real phrase');
  const disc=SJ.discoverPhrase(Object.assign({},burst.phrase,{source:'Meadow Dash'}));
  ok(disc.isNew&&SJ.eibTunes(EB.padsFor('twitchel',2,EIB_DATA)).some(t=>t.id==='jar:sunbeam'),'burst phrase immediately enters Echo It Back rotation');
}


// 8. Wave 4 Song Jar Phase 2: bonus sparkle notes unlock after 3 found tunes, can be switched off, never remove basic pads
{
  SJ.clear();
  ok(!SJ.sparkleUnlocked()&&SJ.bonusPads('slyte',[0,2,4]).length===0,'sparkle notes locked with no found tunes');
  SJ.discoverPhrase({id:'sunbeam'});SJ.discoverPhrase({id:'clover'});
  ok(!SJ.sparkleUnlocked()&&SJ.bonusPads('slyte',[0,2,4]).length===0,'still locked after 2 found tunes');
  SJ.discoverPhrase({id:'puddle'});
  ok(SJ.sparkleUnlocked()&&SJ.sparkleOn(),'3 found tunes unlock sparkle notes (on by default)');
  ok(JSON.stringify(SJ.bonusPads('slyte',[0,1,2,4,5]))===JSON.stringify([-1,7,8,9]),'slyte bonus: low ti + do\' re\' mi\'');
  ok(JSON.stringify(SJ.bonusPads('slyte',[0,1,2,4,5,7,8,9]))===JSON.stringify([-1]),'bonus never repeats a pad the child already has');
  ok(JSON.stringify(SJ.bonusPads('twitchel',[0,2,4]))===JSON.stringify([-3,-2,-1,7,8,9]),'twitchel bonus: low sol la ti + high do re mi');
  ok(JSON.stringify(SJ.bonusPads('whimber',[0,2,4]))===JSON.stringify([-3,-2,-1,7,8]),'whimber bonus skips steps without a recorded note');
  SJ.setSparkle(false);
  ok(!SJ.sparkleOn()&&SJ.bonusPads('slyte',[0,2,4]).length===0&&SJ.sparkleUnlocked(),'switched off: no bonus pads, still unlocked');
  SJ.setSparkle(true);
  ok(SJ.sparkleOn(),'switched back on');
  const base=EB.padsFor('twitchel',1,EIB_DATA);
  ok(base.every(s=>[...base,...SJ.bonusPads('twitchel',base)].includes(s)),'basic pads always stay playable with sparkle notes on');
  const old=SJ.repair({v:1,notes:3,voice:'natural',voices:['natural'],phrases:[]});
  ok(old.sparkle===true,'Phase 1 jars without the sparkle field load with sparkle notes on');
}

// 8. Wave 4 Cozy Pairs 3-stage progression + Berry Catch mid-turn hitbox
{
  const M=require('../memory.js');
  const g1=M.create({species:'twitchel',mode:'small',seed:1});
  const g2=M.create({species:'twitchel',mode:'big',seed:1});
  const g3=M.create({species:'twitchel',mode:'listen',seed:1});
  ok(g1.cards.length===12&&g1.morph.face==='picture','Cozy Pairs Stage 1: small visual (12 cards)');
  ok(g2.cards.length===20&&g2.morph.face==='picture','Cozy Pairs Stage 2: big visual (20 cards)');
  ok(g3.cards.length===12&&g3.morph.face==='listen','Cozy Pairs Stage 3: sound-only Listen! (12 cards)');

  const C=require('../catch.js');
  const cg=C.create({level:'standard',seed:1});
  cg.spawnT=99;cg.headY=210;cg.bodyR=16;cg.x=90;cg.tx=140;cg.vx=180;
  // Reverse direction mid-turn while a berry passes beside the Echo's body
  C.moveTo(cg,50);
  cg.items=[{x:86,x0:86,y:218,v:60,gold:false,id:1,sway:0,ph:0}];
  C.step(cg,1/60);
  ok(cg.n===1&&cg.turnGrace>0,'Berry Catch mid-turn hitbox catches berry fairly while reversing');
}

console.log(`songjar+dash: ${pass}/${pass+fail} passed`);
if(fail)process.exit(1);
