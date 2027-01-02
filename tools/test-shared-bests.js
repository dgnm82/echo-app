// Each arcade game keeps one personal best when its quiet difficulty changes.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const game=fs.readFileSync(path.join(__dirname,'..','game.js'),'utf8');
const a=game.indexOf('function bestStore(){'),b=game.indexOf('function v2State(',a);
assert(a>=0&&b>a);
for(const gm of ['run','dig','catch','stack']){
  const ctx={S:{best:{[gm]:{standard:{score:52,at:10,haul:3},easy:{score:6,at:20,haul:1}}}},now:()=>30};
  vm.createContext(ctx);vm.runInContext(game.slice(a,b),ctx);
  for(const l of ['easy','standard','bigkid'])assert.strictEqual(ctx.bestGet(gm,l),52);
  assert.strictEqual(ctx.bestGet(gm==='run'?'catch':'run','easy'),0);
  let r=ctx.bestPut(gm,'easy',8,2);
  assert.strictEqual(r.isBest,false);assert.strictEqual(r.was,52);assert.strictEqual(r.haul,3);assert.strictEqual(r.haulBest,false);
  assert.strictEqual(ctx.bestGet(gm,'easy'),52);
  r=ctx.bestPut(gm,'bigkid',52);
  assert.strictEqual(r.isBest,false);
  r=ctx.bestPut(gm,'bigkid',53,4);
  assert.strictEqual(r.isBest,true);assert.strictEqual(r.was,52);assert.strictEqual(r.haulBest,true);
  assert.strictEqual(ctx.bestGet(gm,'standard'),53);
}
const empty={S:{},now:()=>1};vm.createContext(empty);vm.runInContext(game.slice(a,b),empty);
assert.strictEqual(empty.bestGet('run','easy'),0);
assert.strictEqual(empty.bestPut('run','easy',0).isBest,false);
assert.strictEqual(empty.bestPut('run','easy',4).isBest,true);
console.log('shared arcade bests: ok');
