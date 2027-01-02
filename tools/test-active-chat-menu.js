// Active conversations pause for home menus and resume when those menus close.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'..');
const J=f=>JSON.parse(fs.readFileSync(path.join(root,'dialogue',f+'.json'),'utf8'));

function setup(){
  const module={exports:{}};
  vm.runInNewContext(fs.readFileSync(path.join(root,'dialogue.js'),'utf8'),{module});
  const D=module.exports;
  D.use('slyte',J('shared'),J('slyte'));D.rand=()=>0.99;D.afterConversation=()=>null;
  let clock=0,q=[],id=0;
  D.timers={set:(f,ms)=>{const t={f,at:clock+ms,id:++id};q.push(t);return t},clear:t=>{q=q.filter(x=>x!==t)}};
  function advance(ms){const end=clock+ms;for(;;){q.sort((a,b)=>a.at-b.at||a.id-b.id);if(!q.length||q[0].at>end)break;const t=q.shift();clock=t.at;t.f()}clock=end}
  const state={menu:null,said:[],done:0,home:true,game:false};
  const ov={querySelector(sel){
    const m=state.menu;if(!m)return null;
    if(sel==='.choices')return m;
    if(sel==='.choices:not(.talkchoices)')return m.classes.has('talkchoices')?null:m;
    if(sel==='.sjwrap')return m.classes.has('sjwrap')?m:null;   // Jan 2: the Song Jar is an open menu too
    throw new Error('Unexpected selector '+sel);
  }};
  Object.defineProperty(ov,'innerHTML',{set(){state.menu=null},get(){return state.menu?'open':''}});
  function show(name,labels){const m={name,labels,classes:new Set()};m.classList={add:c=>m.classes.add(c)};state.menu=m;return m}
  const S={g:{playful:.75},napUntil:0};
  const ctx={S,Dialogue:D,ov,now:()=>clock,
    document:{getElementById:n=>(n==='feed'&&state.home)||(n==='gs'&&state.game)?{}:null},
    B:x=>({text:x}),talk:l=>state.said.push(l.text),
    choices:(list,cb,opts)=>{const m=show('conversation',list.map(c=>c[1]));Object.assign(m,{cb,opts})},
    save(){},addBond(){},remember(){},react(){},onHome:()=>state.home};
  vm.createContext(ctx);
  const game=fs.readFileSync(path.join(root,'game.js'),'utf8');
  const a=game.indexOf('function runConv('),b=game.indexOf('// F2: bigger food list',a);
  assert(a>=0&&b>a);
  vm.runInContext(game.slice(a,b),ctx);
  return {D,state,ov,S,advance,show,start:c=>ctx.runConv(c,()=>state.done++)};
}
const conversation=()=>({id:'test',start:'a',nodes:{
  a:{say:'Every animal has a song.',next:'b'},
  b:{say:'What would you like?',choices:[{icon:'🎵',label:'Sing your song',goto:'c'}]},
  c:{say:'Thanks!'}
}});
for(const name of ['Play','Games','Feed','Rest']){
  const t=setup(),c=conversation();t.start(c);t.advance(100);
  const menu=t.show(name,[name]);
  const before=t.state.said.length;
  t.advance(20000);
  assert.equal(t.state.menu,menu,name+' remains open');
  assert.equal(t.state.said.length,before,name+' pauses conversation');
  t.D.advance();
  assert.equal(t.state.menu,menu,name+' remains open after advancing dialogue');
  t.ov.innerHTML='';t.advance(300);
  assert.equal(t.state.menu.name,'conversation','conversation resumes after '+name);
  t.state.menu.cb(0);t.advance(20000);
  assert.equal(t.state.done,1,'conversation completes');
}
{
  const t=setup();const menu=t.show('Play',['Games']);t.start(conversation());
  assert.equal(t.state.menu,menu);assert.equal(t.state.said.length,0);
  t.advance(1000);t.ov.innerHTML='';t.advance(300);
  assert.equal(t.state.said[0],'Every animal has a song.');
}
{
  const t=setup();t.start({id:'timeout',start:'a',nodes:{a:{say:'Hello?',choices:[{icon:'🎵',label:'Sing',goto:'b'}]},b:{say:'Next'}}});
  const menu=t.show('Play',['Games']);t.advance(60000);
  assert.equal(t.state.menu,menu,'choice timeout preserves the menu');
  t.ov.innerHTML='';t.advance(300);
  assert.equal(t.state.menu,null);
  t.advance(20000);assert.equal(t.state.done,1,'choice timeout completes after closing');
}
{
  const t=setup();t.start({id:'timeout-normal',start:'a',nodes:{a:{say:'Hello?',choices:[{icon:'🎵',label:'Sing',goto:'b'}]},b:{say:'Next'}}});
  t.advance(60000);assert.equal(t.state.done,1,'own conversation choices still time out');
}
{
  const t=setup();t.start(conversation());t.show('Play',['Games']);
  t.advance(10000);t.ov.innerHTML='';t.state.home=false;t.state.game=true;
  const before=t.state.said.length;t.advance(90000);
  assert.equal(t.state.said.length,before,'conversation stays out of a started game');
  assert.equal(t.state.menu,null);assert.equal(t.state.done,1);
}
console.log('active chat menu tests passed');
for(const name of ['Song Jar']){
  const t=setup(),c=conversation();t.start(c);t.advance(100);
  const menu=t.show(name,[name]);menu.classes.add('sjwrap');
  const before=t.state.said.length;
  t.advance(20000);
  assert.equal(t.state.menu,menu,name+' remains open');
  assert.equal(t.state.said.length,before,name+' pauses conversation');
  t.ov.innerHTML='';t.advance(300);
  assert.equal(t.state.menu.name,'conversation','conversation resumes after '+name);
}
console.log('active chat menu tests passed');
