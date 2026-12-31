// Delayed home conversations must wait while the child has a choice menu open.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const root=path.resolve(__dirname,'..');
const game=fs.readFileSync(path.join(root,'game.js'),'utf8');

function setup(){
  let menu=null,home=true;
  const timers=[],events=[];
  let random=0.9;
  const ov={querySelector:s=>s==='.choices'?menu:null};
  const conv={id:'test',nodes:{a:{say:'Hello'}}};
  let done;
  const ctx={
    S:{needs:{},napUntil:0,g:{}},sess:{chats:0},ov,
    document:{getElementById:id=>id==='feed'&&home?{}:null,querySelector:()=>null},
    fwCalm:()=>false,obMaxConv:()=>99,
    Math:Object.assign(Object.create(Math),{random:()=>random}),
    callbackLine:()=>({text:'Remember this?'}),fwTick:()=>{},
    needCtx:()=>({}),window:{NeedSelect:{pickConversation:()=>conv}},
    setTimeout:fn=>{timers.push(fn);return timers.length},
    talk:l=>events.push(['talk',l&&l.text]),
    save:()=>{},addBond:()=>{},remember:()=>{},react:()=>{},readMs:()=>100,B:x=>x,
    Dialogue:{run:(c,ui,finish)=>{events.push(['conversation',c.id]);done=finish},afterConversation:()=>ctx.next||null}
  };
  ctx.NeedSelect=ctx.window.NeedSelect;
ctx.now=()=>1000;
vm.createContext(ctx);
  const a=game.indexOf('function maybeChat(){'),b=game.indexOf('function initDialogue()',a);
  const c=game.indexOf('function runConv(',b),d=game.indexOf('// F2: bigger food list',c);
  assert(a>=0&&b>a&&c>b&&d>c);
  vm.runInContext(game.slice(a,b)+game.slice(c,d),ctx);
  return {
    ctx,events,conv,
    open:name=>{menu={name};ov.innerHTML=name},close:()=>{menu=null},leave:()=>{home=false},
    menu:()=>menu&&menu.name,
    random:v=>{random=v},
    flush:()=>{const pending=timers.splice(0);pending.forEach(fn=>fn());},
    finish:()=>done({}),pending:()=>timers.length
  };
}
for(const name of ['Play','Games','Feed']){
 const t=setup();t.ctx.maybeChat();t.open(name);t.flush();
 assert.deepStrictEqual(t.events,[],name+' menu must not be interrupted');
 t.close();t.flush();
 assert.deepStrictEqual(t.events,[['conversation','test']],'conversation starts after '+name+' closes');
}
{
 const t=setup();t.ctx.maybeChat();t.flush();
 assert.deepStrictEqual(t.events,[['conversation','test']],'normal conversation still starts');
}
{
 const t=setup();t.ctx.maybeChat();t.open('Play');t.flush();t.close();t.leave();t.flush();
 assert.deepStrictEqual(t.events,[],'leaving home drops the delayed conversation');
}
{
 const t=setup();const vals=[.9,.1];t.ctx.Math=Object.assign(Object.create(Math),{random:()=>vals.length?vals.shift():.9});
 t.ctx.maybeChat();t.open('Feed');t.flush();
 assert.deepStrictEqual(t.events,[],'callback speech waits for the open menu');
 t.close();t.flush();
 assert.deepStrictEqual(t.events,[['talk','Remember this?']]);
}
{
 const t=setup();t.ctx.runConv(t.conv);t.events.length=0;
 t.ctx.next={type:'drift',line:{text:'That reminds me'},conv:{id:'next'}};
 t.finish();t.open('Play');t.events.length=0;t.flush();
 assert.deepStrictEqual(t.events,[],'follow-up conversation waits for the open menu');
 t.close();t.flush();
 assert.deepStrictEqual(t.events,[['conversation','next']]);
}
console.log('delayed chat menu tests passed');
