// Echo dialogue engine v3. It loads the JSON libraries (shared + species), picks barks with no-repeat rules,
// runs multi-turn conversations with kid-reply phrasing pools, fallbacks, a 45 s carry-on, tangents, drift and lost thoughts,
// and fills in per-Echo pet phrases and invented words. Schema: DIALOGUE_SCHEMA.md
(()=>{
const W=typeof window!=='undefined'?window:globalThis;
const D={lib:null};
const DAY=864e5;
D.rand=Math.random;                       // injectable for tests
D.now=()=>Date.now();                     // the game injects its demo-aware clock
D.timers={set:(f,ms)=>setTimeout(f,ms),clear:t=>clearTimeout(t)};
// H13 young-reader pacing: every line stays up max(6.5s, 120ms/char) x age-band factor; a tap on #b (D.advance) skips the wait.
D.band='7-8';D.BAND_READ={'5-6':1.35,'7-8':1.15,'9-10':1.0};D.READ_MIN=6500;D.READ_PER_CHAR=120;
D.readMs=function(t){const n=typeof t==='string'?t.length:((t&&t.text)||'').length;return Math.round(Math.max(D.READ_MIN,n*D.READ_PER_CHAR)*(D.BAND_READ[D.band]||1.15))};
D._pend=null;
D.wait=function(f,ms){const T=D.timers;if(D._pend)T.clear(D._pend.t);const p={f};p.t=T.set(()=>{if(D._pend===p)D._pend=null;f()},ms);D._pend=p;return p.t};
D.advance=function(){const p=D._pend;if(!p)return false;D._pend=null;D.timers.clear(p.t);p.f();return true};
D.waiting=function(){return !!D._pend};
D.mem={};                                 // persisted by the game (S.dlg): lineAt, topicAt, phraseAt, petSince
D.persona=null;                           // {petPhrase, word}
D.cfg={lineDays:7,coreLineHours:24,topicDays:5,carryOnMs:45000,petEvery:10,driftChances:[0.6,0.3,0],lostThoughtChance:1/8};
const CORE=/^(fed|fed_fav|full|pet|sit|nap|napping|not_sleepy|hello|game_tired|game_end|pairs_|run_|time_|carry_on|fallback|drift_bridge|lost_thought)/;
const rand=a=>a[Math.floor(D.rand()*a.length)];
const hash=s=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return (h>>>0).toString(36)};

D.loader=async f=>{const r=await fetch('dialogue/'+f+'.json',{cache:'no-cache'});if(!r.ok)throw new Error('dialogue '+f+' '+r.status);return r.json()};
D.load=async function(species){
  const [sh,sp]=await Promise.all([D.loader('shared'),D.loader(species)]);
  return D.use(species,sh,sp);
};
D.use=function(species,sh,sp){
  // playtest (family leak): a shared line or conversation may carry family:"slyte"|"whimber"; the other family never gets it
  // Phase B (Nov 3): a cut line stays in the JSON as the tombstone {"text":"","cut":true} so the ids after it (<key>:<index>) never
  // shift; it is dropped here, once, so every picker (bark, orLine, wuLine, UB, ...) only ever sees live lines.
  const live=a=>Array.isArray(a)?a.filter(l=>!(l&&l.cut)):a,liveB=b=>{const o={};for(const k in b||{})o[k]=live(b[k]);return o};
  const own=x=>!x||!x.family||x.family===species,shB={};for(const k in sh.barks||{})shB[k]=Array.isArray(sh.barks[k])?live(sh.barks[k]).filter(own):sh.barks[k];sh={...sh,barks:shB,conversations:(sh.conversations||[]).filter(own)};
  sp={...sp,barks:liveB(sp.barks)};
  const barks={...sh.barks,...sp.barks};
  for(const k of ['time_morning','time_day','time_evening','time_night','callback'])if(sh.barks[k]&&sp.barks[k])barks[k]=sp.barks[k].concat(sh.barks[k]);
  const convs=[...(sh.conversations||[]),...(sp.conversations||[])];
  const groups=sp.topicGroups||{};const groupOf={};for(const g in groups)for(const t of groups[g])groupOf[t]=g;
  D.lib={species,barks,conversations:convs,vars:{...(sh.vars||{}),...(sp.vars||{})},replyPools:sh.replyPools||{},intentMap:sh.intentMap||{},
    persona:sp.persona||{petPhrases:[],words:[]},groupOf};
  return D.lib;
};
// topic = explicit conv.topic, else the second id segment (echo2.slyte.leaf_pile → explicit topic)
D.topic=c=>c.topic||(c.id.split('_')[1]||c.id);
// pick this Echo's pet phrase and invented word deterministically from its seed (Overhaul D3)
// Batch H / H14: persona.lookPetPhrases[look] (look = arg, else ctx vars.origin_animal) wins over the family list, so only owls say "Hoo"
D.setPersona=function(seed,look){const p=D.lib.persona;const s=Math.abs(seed|0)||1;
  const lk=String(look||((D.ctx()||{}).vars||{}).origin_animal||'').replace(/\s+/g,'').toLowerCase();const lp=(p.lookPetPhrases||{})[lk];const pets=lp&&lp.length?lp:(p.petPhrases||[]);
  D.persona={petPhrase:pets.length?pets[s%pets.length]:'',word:p.words.length?p.words[Math.floor(s/7)%p.words.length]:''};return D.persona};

D.ctx=()=>({});
function check(cond,ctx){
  if(!cond)return true; const c=cond;
  if(c.mood&&!c.mood.includes(ctx.mood))return false;
  if(c.bondMin!=null&&ctx.bond<c.bondMin)return false; if(c.bondMax!=null&&ctx.bond>c.bondMax)return false;
  if(c.stageMin!=null&&ctx.stage<c.stageMin)return false; if(c.stageMax!=null&&ctx.stage>c.stageMax)return false;
  if(c.hasMemory&&!(ctx.memTags||[]).includes(c.hasMemory))return false;
  if(c.notMemory&&(ctx.memTags||[]).includes(c.notMemory))return false;
  if(c.talent&&!(ctx.talents||[]).includes(c.talent))return false;
  if(c.time&&!c.time.includes(ctx.time))return false;
  if(c.weather&&!c.weather.includes(ctx.weather))return false;   // Batch H / H9: weather-gated lines need ctx.weather (clear|cloudy|rain|snow|fog|storm)
  if(c.var)for(const k in c.var){if((ctx.vars||{})[k]!==c.var[k])return false}
  if(c.varSet&&!(c.varSet in (ctx.vars||{})))return false;
  if(c.varUnset&&(c.varUnset in (ctx.vars||{})))return false;
  if(c.notSeen&&(ctx.seen||[]).includes(c.notSeen))return false;
  if(c.any&&!c.any.some(x=>check(x,ctx)))return false;
  if(c.recent&&!c.recent.some(e=>(ctx.recent||[]).includes(e)))return false;   // step 4: a recent music event (DialogueEngine.MUSIC_EVENTS, last 15 min)
  return true;
}
D.check=check;

// ---- pet phrases & invented words
function cap(src,w){return src[0]===src[0].toUpperCase()?w[0].toUpperCase()+w.slice(1):w}
// Nov 1 dialogue fix: fill values get their grammar at substitution time (BRIEF_FIX_NOV1 Jay #2):
//  - a/an agrees with the value that lands after it ("a {var:origin_animal}" + owl -> "an owl"; "an {treasure}" + pebble -> "a pebble")
//  - a value at the start of the line / of a sentence is capitalized ("{fav}! My favorite!" -> "Berries! My favorite!")
//  - {pet_phrase}: single spaces, no space before punctuation, no doubled punctuation ("How lovely.…That's" -> "How lovely. That's")
const AN_RX=/^(?:[aeiou]|hour|honest|honou?r|heir)/i,A_RX=/^(?:uni|use|usu|ur[aeiou]|eu|ewe|one\b|once\b|u\b)/i;
D.article=function(word,orig){const w=String(word).replace(/^[^A-Za-z0-9]+/,'');const a=AN_RX.test(w)&&!A_RX.test(w)?'an':'a';return orig&&orig[0]==='A'?a[0].toUpperCase()+a.slice(1):a};
const sentenceStart=pre=>/^[\s"\u201c'(\u2026]*$/.test(pre)||/[.!?]["\u201d')]?\s+$/.test(pre);
const capFirst=v=>v.replace(/^([^A-Za-z]*)([a-z])/,(m,p,c)=>p+c.toUpperCase());
// fix the article at the end of `pre` (the text up to the value) and capitalize the value at a sentence start
function placeValue(pre,v){if(!v)return [pre,v];const am=/(^|[^A-Za-z'\u2019-])([Aa]n?)(\s+)$/.exec(pre);
  if(am)pre=pre.slice(0,pre.length-am[2].length-am[3].length)+D.article(v,am[2])+am[3];else if(sentenceStart(pre))v=capFirst(v);return [pre,v]}
// replace every {key} / {key:arg} slot through resolve(m,k,a); null / the slot itself = leave it for a later pass
D.subst=function(t,resolve){t=String(t);const re=/\{(\w+)(?::([^}]+))?\}/g;let out='',last=0,m;
  while((m=re.exec(t))){let pre=out+t.slice(last,m.index),v=resolve(m[0],m[1],m[2]);last=re.lastIndex;
    if(v==null||v===m[0]){out=pre+m[0];continue}[pre,v]=placeValue(pre,String(v));out=pre+v}
  return out+t.slice(last)};
// every {pet_phrase} slot -> phrase (or nothing when the budget says no)
const PUN=/^[.,;:!?\u2026]/;
D.joinPet=function(t,phrase){const parts=String(t).split('{pet_phrase}');let out=parts[0];
  for(let i=1;i<parts.length;i++){const L=out.replace(/\s+$/,'');let R=parts[i].replace(/^\s+/,'');
    const mid=L&&phrase?L+' '+phrase:(L||phrase||'');
    if(/[.,;:!?\u2026]$/.test(mid)&&PUN.test(R))R=R.replace(/^[.,;:!?\u2026]+\s*/,'');   // "How lovely." + "…That's" -> "How lovely. That's"
    out=!R?mid:!mid?R:mid+(PUN.test(R)?'':' ')+R}
  return out.replace(/\s{2,}/g,' ').trim()};
D.personalize=function(text){
  const P=D.persona||{petPhrase:'',word:''};const p=(D.lib&&D.lib.persona)||{words:[]};let t=String(text);
  // invented word: {word:shiny} slot (this Echo's word; the slot's own word if there is no persona yet), and any sibling invented word from the species list becomes this Echo's word
  t=D.subst(t,(m,k,a)=>k==='word'?(P.word||a||''):null);
  if(P.word&&(p.words||[]).length){const re=new RegExp('(\\b[Aa]n?\\s+)?\\b('+p.words.map(w=>w.replace(/[-]/g,'\\-')).join('|')+')\\b','gi');
    t=t.replace(re,(m,art,w)=>{const v=cap(w,P.word);return art?D.article(v,art.trim())+art.slice(art.trim().length)+v:v})}
  // pet phrase slot: at most once per petEvery lines
  if(t.includes('{pet_phrase}')){const ok=!!D.persona&&petBudget();t=D.joinPet(t,ok?P.petPhrase:'');if(ok&&P.petPhrase)D.mem.petSince=0}
  return D.speciesCalls(t,D.lookOf(D.ctx&&D.ctx()));
};
// H14: "Hoo" belongs to owls only. Until the rebuilt corpus lands (Cole -> Zane EDZ1), any hoo / hoo-hoo / hoo-hum in a line spoken
// by a non-owl bird is swapped for that species' own call (spec table). Owls, and the other families, are untouched.
D.BIRD_CALLS={bird:['Chirp','Chirp-trill','tweet-trill'],duck:['Quack','Quack-quack','quack-flutter'],dove:['Coo','Coo-coo','soft-coo'],pigeon:['Roo','Coo-roo','roo-coo'],
  crow:['Caw','Caw-caw','caw-click'],eagle:['Kree','Kree-kree','high-kree'],chicken:['Cluck','Cluck-cluck','bawk-cluck'],gull:['Kree','Kree-kee','sea-call']};
D.lookOf=function(ctx){const v=(ctx&&ctx.vars)||{};let a=String(v.origin_animal||v.look||'').toLowerCase();if(a==='songbird'||a==='wingsong')a='bird';return a};
D.speciesCalls=function(t,look){const C=D.BIRD_CALLS[look];if(!C||!t||!/hoo/i.test(t))return t;
  const k=(m,w)=>m[0]===m[0].toUpperCase()?w[0].toUpperCase()+w.slice(1):w[0].toLowerCase()+w.slice(1);
  return String(t).replace(/\bhoo[\s-]hoo\b/gi,m=>k(m,C[1])).replace(/\bhoo-hum\b/gi,m=>k(m,C[2])).replace(/\bhoo-(?=\w)/gi,m=>k(m,C[0]+'-'))
    .replace(/\bho{3,}\b/gi,m=>k(m,C[0])).replace(/\bhoo\b/gi,m=>k(m,C[0]))};
function petBudget(){return (D.mem.petSince==null?99:D.mem.petSince)>=D.cfg.petEvery}
D.countLine=()=>{D.mem.petSince=(D.mem.petSince==null?99:D.mem.petSince)+1};
// approved insertion point: prepend the pet phrase to a line if the budget allows
D.withPet=function(line){if(!line||!D.persona||!D.persona.petPhrase||!petBudget())return line;D.mem.petSince=0;return {...line,text:D.speciesCalls(D.persona.petPhrase+' '+line.text,D.lookOf(D.ctx&&D.ctx())),pet:true}};

D.fill=function(t,extra){const ctx={...D.ctx(),...(extra||{})};
  const out=D.subst(t,(m,k,a)=>{
    if(k==='var')return (ctx.vars||{})[a]??'';if(k==='pick')return rand(String(a).split('|'));if(k==='word'||k==='pet_phrase')return null;
    return extra&&extra[k]!=null?extra[k]:(ctx.fill&&ctx.fill[k]!=null?ctx.fill[k]:null)});
  return D.personalize(out)};

// ---- no-repeat rules (Overhaul B10): exact line 7 days (core reactions 24 h); least-recently-used fallback
function lineKey(key,l){return key+':'+(l.text?hash(l.text):'act'+(((D.lib&&D.lib.barks[key])||[]).indexOf(l)))}
function recentWindow(key){return CORE.test(key)?D.cfg.coreLineHours*36e5:D.cfg.lineDays*DAY}
D.bark=function(key,extra,filter){
  const ctx={...D.ctx(),...(extra||{})};const all=((D.lib&&D.lib.barks[key])||[]).filter(l=>check(l.cond,ctx)&&(!filter||filter(l)));
  if(!all.length)return filter?null:{text:'…',expr:'neutral',key};
  const at=D.mem.lineAt=D.mem.lineAt||{};const now=D.now(),win=recentWindow(key);
  let pool=all.filter(l=>!(at[lineKey(key,l)]>now-win));
  if(!pool.length){const oldest=Math.min(...all.map(l=>at[lineKey(key,l)]||0));pool=all.filter(l=>(at[lineKey(key,l)]||0)===oldest)}
  const E=W.DialogueEngine,hist=ctx.history;
  if(E&&E.musicFactor){   // step 4 music quota (DialogueEngine): never in care/calm keys; elsewhere steer the share of music lines to 18-25%
    const lru=xs=>{const o=Math.min(...xs.map(l=>at[lineKey(key,l)]||0));return xs.filter(l=>(at[lineKey(key,l)]||0)===o)};
    const can=l=>E.musicFactor(l,key,0.2,null)>0;if(!pool.every(can)){pool=pool.filter(can);if(!pool.length){const a=all.filter(can);if(!a.length)return {text:'…',expr:'neutral',key};pool=lru(a)}}
    const tg=hist&&E.musicTarget?E.musicTarget(E.musicShare(hist),hist.length):null,pm=pool.filter(l=>l.music);
    if(tg!=null&&pm.length){const pp=pool.filter(l=>!l.music);if(pp.length)pool=D.rand()<tg?pm:pp;else if(tg===0){const a=all.filter(l=>!l.music);if(a.length)pool=lru(a)}}}
  const tot=pool.reduce((s,l)=>s+(l.weight||1),0);let r=D.rand()*tot,l=pool[0];for(const x of pool){r-=(x.weight||1);if(r<=0){l=x;break}}
  at[lineKey(key,l)]=now;D.countLine();
  return {text:D.fill(l.text,extra),expr:l.expr||'neutral',react:l.react,key,src:l,gesture:l.gesture,caption:l.caption&&D.fill(l.caption,extra),voice:l.voice};
};
D.prune=function(){const now=D.now();for(const m of ['lineAt','topicAt','phraseAt']){const o=D.mem[m]||{};for(const k in o)if(o[k]<now-8*DAY)delete o[k]}};

// ---- conversations: topic not re-offered within 5 days
D.topicFresh=c=>!((D.mem.topicAt||{})[D.topic(c)]>D.now()-D.cfg.topicDays*DAY);
D.eligible=function(trigger,extraFilter){const ctx=D.ctx();
  return D.lib.conversations.filter(v=>(v.trigger||'idle')===trigger&&check(v.cond,ctx)&&!(v.once&&(ctx.seen||[]).includes(v.id))&&D.topicFresh(v)&&(!extraFilter||extraFilter(v)))};
function weighted(pool){const tot=pool.reduce((s,v)=>s+(v.weight||1),0);let r=D.rand()*tot;for(const v of pool){r-=(v.weight||1);if(r<=0)return v}return pool[0]}
D.pickConversation=function(trigger,extraFilter){const c=D.eligible(trigger||'idle',extraFilter);if(!c.length)return null;
  const seen=D.ctx().seen||[];const fresh=c.filter(v=>!seen.includes(v.id));return weighted(fresh.length?fresh:c)};
D.markTopic=c=>{(D.mem.topicAt=D.mem.topicAt||{})[D.topic(c)]=D.now()};
// after a conversation: drift to a linked topic (0.6 → 0.3 → 0), or ~1 in 8 lose the thought (Overhaul B7)
D.afterConversation=function(conv,depth){
  if(D.rand()<D.cfg.lostThoughtChance)return {type:'lost',line:D.bark('lost_thought')};
  const p=D.cfg.driftChances[Math.min(depth||0,D.cfg.driftChances.length-1)];
  if(D.rand()<p){const g=D.lib.groupOf[D.topic(conv)];
    const next=D.pickConversation('idle',v=>D.topic(v)!==D.topic(conv)&&g&&D.lib.groupOf[D.topic(v)]===g);
    if(next)return {type:'drift',conv:next,line:D.bark('drift_bridge')}}
  return null;
};

// ---- kid reply phrasing (Overhaul B6): choices carry an intent; generic labels get a fresh phrasing from the pool
D.intentOf=function(c){if(c.intent)return c.intent;const m=D.lib.intentMap||{};const l=(c.label||'').trim();for(const i in m)if(m[i].includes(l))return i;return null};
D.phrase=function(intent,avoid){const pool=(D.lib.replyPools[intent]||{}).phrases||[];if(!pool.length)return null;
  const at=D.mem.phraseAt=D.mem.phraseAt||{};const ok=pool.filter(p=>!(avoid||[]).includes(p.text));const cand=ok.length?ok:pool;
  const min=Math.min(...cand.map(p=>at[intent+':'+p.text]||0));const lru=cand.filter(p=>(at[intent+':'+p.text]||0)===min);const p=rand(lru);at[intent+':'+p.text]=D.now();return p};
D.present=function(choices){const used=[];return choices.map(c=>{const intent=D.intentOf(c);let icon=c.icon||'💬',label=c.label||'';
  const pooled=/^@pool:/.test(label)||(intent&&(D.lib.intentMap[intent]||[]).includes(label.trim()));
  if(intent&&pooled){const p=D.phrase(/^@pool:/.test(label)?label.slice(6):intent,used);if(p){label=p.text;icon=c.icon&&!/^@pool:/.test(c.label)?c.icon:(p.icon||(D.lib.replyPools[intent]||{}).icon||icon)}}
  used.push(label);return {icon,label:D.fill(label),intent}})};
// fallback reply for anything unexpected: a choice with no reply and no destination, a broken goto, or no input at all
D.fallback=intent=>D.bark('fallback_'+(intent||'any'),null,null)||D.bark('fallback_any');

// run(conv, ui, done): ui = {say, choose(list, cb, opts), cancelChoices, setVar, remember, bond, react, seen, tangent, tangentRate}
D.run=function(conv,ui,done){
  if(typeof conv==='string')conv=D.lib.conversations.find(c=>c.id===conv);if(!conv)return done&&done();
  ui.seen&&ui.seen(conv.id);D.markTopic(conv);
  const finish=(info)=>{done&&done(info||{})};
  const apply=o=>{if(!o)return;if(o.set)for(const k in o.set)ui.setVar(k,D.fill(o.set[k]));if(o.memory)ui.remember(D.fill(o.memory),o.memoryTag);if(o.bond)ui.bond(o.bond);if(o.react)ui.react(o.react);if(o.sing&&ui.sing)ui.sing()};   // E5: the Echo sings its tune
  let tangentUsed=false;const T=D.timers;
  // Pause an active conversation while the child is using a menu.
  const waitForMenu=(f,ms)=>{
    if(!ui.menuOpen)return D.wait(f,ms);
    const step=()=>{if(ui.menuOpen()){D.wait(step,300);return}f()};
    return D.wait(step,ms);
  };
  const go=id=>{
    const n=conv.nodes[id];
    if(!n){if(id!=null){const f=D.fallback();ui.say(f);waitForMenu(()=>finish({fallback:true}),D.readMs(f))}else finish();return}
    const ctx=D.ctx();
    if(n.branch){const b=n.branch.find(x=>check(x.cond,ctx));return go(b?b.goto:n.next)}
    apply(n);
    const line={text:D.fill(n.say||''),expr:n.expr||'neutral',react:n.react,gesture:n.gesture,caption:n.caption&&D.fill(n.caption),voice:n.voice};D.countLine();
    const ch=(n.choices||[]).filter(c=>check(c.cond,ctx)).slice(0,3);
    if(ch.length){
      ui.say(line,600000);const shown=D.present(ch);let carry=null,answered=false;
      const pickChoice=(i,auto)=>{if(answered)return;answered=true;T.clear(carry);const c=ch[i];apply(c);
        let reply=c.reply!=null&&(c.reply||c.gesture)?{text:D.fill(c.reply||''),expr:c.expr||'happy',react:c.react,gesture:c.gesture,caption:c.caption&&D.fill(c.caption),voice:c.voice}:null;
        if(!reply&&!c.goto)reply=D.fallback(shown[i].intent);
        if(reply){ui.say(reply);D.countLine();waitForMenu(()=>go(c.goto),D.readMs(reply))}else go(c.goto)};
      const arm=ms=>{T.clear(carry);carry=T.set(function carryOn(){if(answered)return;if(ui.menuOpen&&ui.menuOpen()){carry=T.set(carryOn,300);return}ui.cancelChoices&&ui.cancelChoices();
        const cl=D.bark('carry_on');ui.say(cl);D.countLine();
        const li=shown.findIndex(s=>s.intent==='listen');
        waitForMenu(()=>{if(li>=0)pickChoice(li,true);else{answered=true;finish({carriedOn:true})}},D.readMs(cl))},ms==null?D.cfg.carryOnMs:ms)};
      arm();
      ui.choose(shown.map(s=>[s.icon,s.label,s.intent]),i=>pickChoice(i),{onTap:()=>arm(),onDismiss:()=>arm(0)});   // tapped away = nobody answered: carry on now (the talk never breaks)
    }else{ui.say(line);const wait=Math.max(n.wait||0,D.readMs(line));
      if(n.next&&!tangentUsed&&ui.tangent&&D.rand()<(ui.tangentRate||0.15)){tangentUsed=true;
        waitForMenu(()=>{const t=ui.tangent();if(!t)return go(n.next);ui.say(t);waitForMenu(()=>go(n.next),D.readMs(t))},wait)}
      else if(n.next)waitForMenu(()=>go(n.next),wait);else waitForMenu(()=>finish(),wait)}
  };
  const start=()=>go(conv.start||Object.keys(conv.nodes)[0]);
  if(ui.menuOpen&&ui.menuOpen())waitForMenu(start,300);else start();
};
W.Dialogue=D;
if(typeof module!=='undefined')module.exports=D;
})();
