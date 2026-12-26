// H1: Magic Window, the on-device closest-Echo matcher (phone/web). 100% offline, RAM only: frames are sampled into one reusable
// 360x360 canvas and overwritten. Nothing is ever uploaded, stored or saved (no toDataURL, no Blob, no storage, no network).
//  Stage 0  person/face drop gate: on-device BlazeFace (via window.ECHO_VISION.detectFaces) or native FaceDetector when present,
//           plus a skin-tone gate on the centre crop. Any hit drops the frame and shows the wordless "animals & toys only" badge.
//  Stage 1  closest Echo species: on-device EfficientNet-Lite0 / native classifier via window.ECHO_VISION mapped through the
//           taxonomy matrix. Without one, the web testbed uses dominant colour + shape/texture features against per-species
//           prototypes. A low-confidence result means unmatched (H2: the picker is the fallback).
//  Stage 2  OKLab colour snap: the subject's dominant coat colour snaps to the nearest chip in that Echo's family (f.chips).
//  Stage 3  is UI (game.js orCamera): freeze 120 ms, 24-note dissolve within 450 ms, home sound, then straight to orInvite().
(function(){'use strict';const W=typeof window!=='undefined'?window:globalThis;
// ---------- colour
function hex2rgb(h){h=String(h).replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return [(n>>16)&255,(n>>8)&255,n&255]}
function lin(c){c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)}
function oklab(r,g,b){const R=lin(r),G=lin(g),B=lin(b);
  const l=Math.cbrt(0.4122214708*R+0.5363325363*G+0.0514459929*B),m=Math.cbrt(0.2119034982*R+0.6806995451*G+0.1073969566*B),s=Math.cbrt(0.0883024619*R+0.2817188376*G+0.6299787005*B);
  return [0.2104542553*l+0.7936177850*m-0.0040720468*s,1.9779984951*l-2.4285922050*m+0.4505937099*s,0.0259040371*l+0.7827717662*m-0.8086757660*s]}
const okHex=h=>oklab(...hex2rgb(h));
const dE=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
// ---------- taxonomy matrix (ImageNet-1k + native vision labels -> closest Echo species in families.js)
const TAXONOMY={
  // generic canines & dogs
  dog:['dog'],puppy:['dog'],hound:['dog'],retriever:['dog'],terrier:['dog'],poodle:['dog'],spaniel:['dog'],
  shepherd:['dog'],collie:['dog'],corgi:['dog'],canine:['dog','fox','wolf','coyote'],
  // ImageNet-1k dog breeds (indices 151-268)
  chihuahua:['dog'],'japanese spaniel':['dog'],'maltese dog':['dog'],maltese:['dog'],pekinese:['dog'],pekingese:['dog'],
  'shih-tzu':['dog'],'blenheim spaniel':['dog'],papillon:['dog'],'toy terrier':['dog'],'rhodesian ridgeback':['dog'],
  'afghan hound':['dog'],basset:['dog'],'basset hound':['dog'],beagle:['dog'],bloodhound:['dog'],bluetick:['dog'],
  'black-and-tan coonhound':['dog'],'walker hound':['dog'],'english foxhound':['dog'],redbone:['dog'],borzoi:['dog'],
  'irish wolfhound':['dog'],'italian greyhound':['dog'],greyhound:['dog'],whippet:['dog'],'ibizan hound':['dog'],
  'norwegian elkhound':['dog'],otterhound:['dog'],saluki:['dog'],'scottish deerhound':['dog'],weimaraner:['dog'],
  'staffordshire bullterrier':['dog'],'american staffordshire terrier':['dog'],'bedlington terrier':['dog'],
  'border terrier':['dog'],'kerry blue terrier':['dog'],'irish terrier':['dog'],'norfolk terrier':['dog'],
  'norwich terrier':['dog'],'yorkshire terrier':['dog'],'wire-haired fox terrier':['dog'],'lakeland terrier':['dog'],
  'sealyham terrier':['dog'],airedale:['dog'],cairn:['dog'],'australian terrier':['dog'],'dandie dinmont':['dog'],
  'boston bull':['dog'],'boston terrier':['dog'],'miniature schnauzer':['dog'],'giant schnauzer':['dog'],
  'standard schnauzer':['dog'],schnauzer:['dog'],'scotch terrier':['dog'],'scottish terrier':['dog'],
  'tibetan terrier':['dog'],'silky terrier':['dog'],'soft-coated wheaten terrier':['dog'],
  'west highland white terrier':['dog'],lhasa:['dog'],'lhasa apso':['dog'],'flat-coated retriever':['dog'],
  'curly-coated retriever':['dog'],'golden retriever':['dog'],'labrador retriever':['dog'],
  'chesapeake bay retriever':['dog'],'german short-haired pointer':['dog'],vizsla:['dog'],'english setter':['dog'],
  'irish setter':['dog'],'gordon setter':['dog'],'brittany spaniel':['dog'],clumber:['dog'],'english springer':['dog'],
  'welsh springer spaniel':['dog'],'cocker spaniel':['dog'],'sussex spaniel':['dog'],'irish water spaniel':['dog'],
  kuvasz:['dog'],schipperke:['dog'],groenendael:['dog'],malinois:['dog'],briard:['dog'],kelpie:['dog'],
  komondor:['dog'],'old english sheepdog':['dog'],'shetland sheepdog':['dog'],'border collie':['dog'],
  'bouvier des flandres':['dog'],rottweiler:['dog'],'german shepherd':['dog'],doberman:['dog'],
  'miniature pinscher':['dog'],'greater swiss mountain dog':['dog'],'bernese mountain dog':['dog'],
  appenzeller:['dog'],entlebucher:['dog'],boxer:['dog'],'bull mastiff':['dog'],bullmastiff:['dog'],
  'tibetan mastiff':['dog'],mastiff:['dog'],'french bulldog':['dog'],bulldog:['dog'],'great dane':['dog'],
  'saint bernard':['dog'],'eskimo dog':['dog'],malamute:['dog'],'siberian husky':['dog'],husky:['dog','wolf'],
  dalmatian:['dog'],affenpinscher:['dog'],basenji:['dog'],pug:['dog'],leonberg:['dog'],newfoundland:['dog'],
  'great pyrenees':['dog'],samoyed:['dog'],pomeranian:['dog'],chow:['dog'],'chow chow':['dog'],keeshond:['dog'],
  'brabancon griffon':['dog'],pembroke:['dog'],'pembroke welsh corgi':['dog'],cardigan:['dog'],'cardigan welsh corgi':['dog'],
  'toy poodle':['dog'],'miniature poodle':['dog'],'standard poodle':['dog'],'mexican hairless':['dog'],
  dachshund:['dog'],'pit bull':['dog'],'pitbull':['dog'],akita:['dog'],'shiba inu':['dog'],
  // wild canines (ImageNet-1k 269-280)
  fox:['fox'],'red fox':['fox'],'kit fox':['fox'],'arctic fox':['fox'],'grey fox':['fox'],'gray fox':['fox'],
  wolf:['wolf'],'timber wolf':['wolf'],'white wolf':['wolf'],'red wolf':['wolf'],'grey wolf':['wolf'],'gray wolf':['wolf'],
  coyote:['coyote'],jackal:['coyote'],dingo:['coyote'],dhole:['coyote'],'african hunting dog':['coyote'],hyena:['coyote'],
  // domestic cats & big cats (ImageNet-1k 281-293)
  cat:['cat'],kitten:['cat'],kitty:['cat'],tabby:['cat'],'tiger cat':['cat'],'persian cat':['cat'],
  'siamese cat':['cat'],'egyptian cat':['cat'],'domestic cat':['cat'],
  feline:['cat','lion','tiger','leopard','cheetah','snowleopard','lynx'],
  lion:['lion'],lioness:['lion'],tiger:['tiger'],leopard:['leopard'],jaguar:['leopard'],panther:['leopard'],
  cheetah:['cheetah'],'snow leopard':['snowleopard'],lynx:['lynx'],bobcat:['lynx'],caracal:['lynx'],cougar:['lynx'],puma:['lynx'],'mountain lion':['lynx'],
  // birds (ImageNet-1k 7-24, 80-100, 127-146 + common backyard/wild birds)
  bird:['bird'],songbird:['bird'],sparrow:['bird'],robin:['bird'],finch:['bird'],parrot:['bird'],
  brambling:['bird'],goldfinch:['bird'],'house finch':['bird'],junco:['bird'],'indigo bunting':['bird'],
  bulbul:['bird'],jay:['bird'],'blue jay':['bird'],chickadee:['bird'],'water ouzel':['bird'],ostrich:['bird'],
  'african grey':['bird'],macaw:['bird'],'sulphur-crested cockatoo':['bird'],cockatoo:['bird'],lorikeet:['bird'],
  coucal:['bird'],'bee eater':['bird'],hornbill:['bird'],hummingbird:['bird'],jacamar:['bird'],toucan:['bird'],
  kingfisher:['bird'],cardinal:['bird'],bluebird:['bird'],canary:['bird'],wren:['bird'],swallow:['bird'],
  starling:['bird'],woodpecker:['bird'],flamingo:['bird'],
  owl:['owl'],'great grey owl':['owl'],'barn owl':['owl'],'snowy owl':['owl'],'horned owl':['owl'],'screech owl':['owl'],
  duck:['duck'],drake:['duck'],mallard:['duck'],'red-breasted merganser':['duck'],goose:['duck'],swan:['duck'],'black swan':['duck'],
  'american coot':['duck'],'european gallinule':['duck'],
  dove:['dove'],'mourning dove':['dove'],pigeon:['pigeon'],'rock pigeon':['pigeon'],
  crow:['crow'],raven:['crow'],magpie:['crow'],jackdaw:['crow'],
  eagle:['eagle'],'bald eagle':['eagle'],'golden eagle':['eagle'],hawk:['eagle'],falcon:['eagle'],kite:['eagle'],vulture:['eagle'],osprey:['eagle'],
  chicken:['chicken'],hen:['chicken'],cock:['chicken'],rooster:['chicken'],chick:['chicken'],'prairie chicken':['chicken'],
  'black grouse':['chicken'],ptarmigan:['chicken'],'ruffed grouse':['chicken'],quail:['chicken'],partridge:['chicken'],peacock:['chicken'],turkey:['chicken'],
  gull:['gull'],seagull:['gull'],albatross:['gull'],pelican:['gull'],'king penguin':['penguin'],penguin:['penguin'],
  oystercatcher:['gull'],'ruddy turnstone':['gull'],'red-backed sandpiper':['gull'],redshank:['gull'],dowitcher:['gull'],
  'white stork':['gull'],'black stork':['gull'],spoonbill:['gull'],'little blue heron':['gull'],'american egret':['gull'],
  bittern:['gull'],crane:['gull'],limpkin:['gull'],bustard:['gull'],
  // nearest semantic neighbour for backyard/wild mammals, bears & plushies
  bear:['dog'],'brown bear':['dog'],'american black bear':['dog'],'ice bear':['dog'],'polar bear':['dog'],'sloth bear':['dog'],
  'giant panda':['dog'],panda:['dog'],teddy:['dog'],'teddy bear':['dog'],
  raccoon:['fox'],squirrel:['fox'],'fox squirrel':['fox'],'lesser panda':['fox'],'red panda':['fox'],
  deer:['fox'],marmot:['fox'],beaver:['fox'],badger:['fox'],otter:['sea_otter'],skunk:['fox'],weasel:['fox'],mink:['fox'],'black-footed ferret':['fox'],
  rabbit:['bunny'],'wood rabbit':['bunny'],hare:['bunny'],angora:['bunny'],bunny:['bunny'],hamster:['cat'],'guinea pig':['cat'],
  bat:['crystal_bat'],butterfly:['bird'],monarch:['bird'],'cabbage butterfly':['bird'],'sulphur butterfly':['bird'],
  // Wave 6 farm animals -> the Cloverkin roster (lamb, piglet, highland_cow, pony, goat, bunny, donkey)
  horse:['pony'],sorrel:['pony'],pony:['pony'],foal:['pony'],cow:['highland_cow'],ox:['highland_cow'],calf:['highland_cow'],cattle:['highland_cow'],'water buffalo':['highland_cow'],
  sheep:['lamb'],lamb:['lamb'],ram:['lamb'],bighorn:['lamb'],pig:['piglet'],piglet:['piglet'],hog:['piglet'],'wild boar':['piglet'],
  goat:['goat'],ibex:['goat'],donkey:['donkey'],mule:['donkey'],burro:['donkey'],
  // Wave 6B sea animals -> the Tidelings roster (sea_otter, seal, dolphin, sea_turtle, penguin, octopus, seahorse, hermit_crab)
  'sea otter':['sea_otter'],seal:['seal'],'harbor seal':['seal'],'sea lion':['seal'],walrus:['seal'],
  dolphin:['dolphin'],porpoise:['dolphin'],'killer whale':['dolphin'],orca:['dolphin'],whale:['dolphin'],'grey whale':['dolphin'],
  'sea turtle':['sea_turtle'],'loggerhead':['sea_turtle'],'leatherback turtle':['sea_turtle'],'mud turtle':['sea_turtle'],terrapin:['sea_turtle'],turtle:['sea_turtle'],tortoise:['sea_turtle'],
  octopus:['octopus'],devilfish:['octopus'],squid:['octopus'],'sea horse':['seahorse'],seahorse:['seahorse'],
  'hermit crab':['hermit_crab'],crab:['hermit_crab'],'rock crab':['hermit_crab'],'fiddler crab':['hermit_crab'],'dungeness crab':['hermit_crab'],'king crab':['hermit_crab'],
  // Wave 6C cave animals -> the Glimmerlings roster (glow_axolotl, crystal_bat, gem_gecko, crystal_hedgehog, quartz_mole, glow_beetle, opal_snail, lumen_moth)
  axolotl:['glow_axolotl'],'common newt':['glow_axolotl'],newt:['glow_axolotl'],eft:['glow_axolotl'],salamander:['glow_axolotl'],'spotted salamander':['glow_axolotl'],'european fire salamander':['glow_axolotl'],
  'fruit bat':['crystal_bat'],'flying fox':['crystal_bat'],gecko:['gem_gecko'],'banded gecko':['gem_gecko'],lizard:['gem_gecko'],'alligator lizard':['gem_gecko'],'green lizard':['gem_gecko'],'whiptail lizard':['gem_gecko'],anole:['gem_gecko'],'american chameleon':['gem_gecko'],
  hedgehog:['crystal_hedgehog'],porcupine:['crystal_hedgehog'],echidna:['crystal_hedgehog'],mole:['quartz_mole'],shrew:['quartz_mole'],'star-nosed mole':['quartz_mole'],
  beetle:['glow_beetle'],'ground beetle':['glow_beetle'],'leaf beetle':['glow_beetle'],'dung beetle':['glow_beetle'],'rhinoceros beetle':['glow_beetle'],'long-horned beetle':['glow_beetle'],ladybug:['glow_beetle'],ladybird:['glow_beetle'],firefly:['glow_beetle'],
  snail:['opal_snail'],slug:['opal_snail'],'sea slug':['opal_snail'],moth:['lumen_moth'],'luna moth':['lumen_moth'],'atlas moth':['lumen_moth'],
  'stuffed animal':[],plush:[],toy:[]};
// Non-animal labels that contain animal words as substrings/compounds — never match these.
const NON_ANIMAL_BLOCK=new Set([
  'rocking horse','horse cart','pommel horse','sawhorse','ox cart','oxcart','piggy bank',
  'catamaran','hotdog','hot dog','dogsled','dog sled','birdhouse','bird house','foxglove','owlery',
  'lionfish','tiger shark','tiger beetle','wolf spider','bearskin','piggy bank',
  'howler monkey','squirrel monkey','polecat','madagascar cat','box turtle','soup bowl','mixing bowl',
  'horse cart','oxcart','hen-of-the-woods','computer keyboard','typewriter keyboard','oxygen mask','mailbox','pencil box']);
// Word-boundary fallback rules for native vision / multi-word labels not listed verbatim above (ordered specific -> general).
const KEYWORD_RULES=[
  [/\b(?:fox terrier|foxhound|wolfhound|sheepdog|mountain dog|hunting dog)\b/,'dog'],
  [/\b(?:terrier|retriever|spaniel|hound|shepherd|collie|setter|pointer|poodle|corgi|pomeranian|chihuahua|beagle|pug|bulldog|boxer|dachshund|schnauzer|shih-tzu|maltese|husky|malamute|samoyed|mastiff|pinscher|puppy|dog)\b/,'dog'],
  [/\b(?:tiger cat|persian cat|siamese cat|egyptian cat|tabby|kitten|kitty|cat)\b/,'cat'],
  [/\b(?:snow leopard)\b/,'snowleopard'],
  [/\b(?:leopard|jaguar|panther)\b/,'leopard'],
  [/\b(?:cheetah)\b/,'cheetah'],
  [/\b(?:lynx|bobcat|caracal|cougar|puma)\b/,'lynx'],
  [/\b(?:lion|lioness)\b/,'lion'],
  [/\b(?:tiger)\b/,'tiger'],
  [/\b(?:fox)\b/,'fox'],
  [/\b(?:wolf)\b/,'wolf'],
  [/\b(?:coyote|dingo|jackal)\b/,'coyote'],
  [/\b(?:owl)\b/,'owl'],
  [/\b(?:eagle|hawk|falcon|vulture|osprey)\b/,'eagle'],
  [/\b(?:duck|mallard|goose|swan|merganser)\b/,'duck'],
  [/\b(?:dove)\b/,'dove'],
  [/\b(?:pigeon)\b/,'pigeon'],
  [/\b(?:crow|raven|magpie)\b/,'crow'],
  [/\b(?:chicken|rooster|hen|grouse|quail|partridge|peacock)\b/,'chicken'],
  [/\b(?:penguin)\b/,'penguin'],
  [/\b(?:gull|seagull|pelican|albatross|heron|egret|stork)\b/,'gull'],
  [/\b(?:bird|robin|finch|jay|sparrow|parrot|macaw|cockatoo|hummingbird|toucan|kingfisher|chickadee|bunting|cardinal|woodpecker)\b/,'bird'],
  [/\b(?:sea ?otter|otter)\b/,'sea_otter'],
  [/\b(?:sea ?horse)\b/,'seahorse'],
  [/\b(?:sea lion|seal|walrus)\b/,'seal'],
  [/\b(?:dolphin|porpoise|orca|whale)\b/,'dolphin'],
  [/\b(?:turtle|tortoise|terrapin)\b/,'sea_turtle'],
  [/\b(?:octopus|squid)\b/,'octopus'],
  [/\b(?:crab)\b/,'hermit_crab'],
  [/\b(?:axolotl|newt|eft|salamander)\b/,'glow_axolotl'],
  [/\b(?:bat|fruit bat|flying fox)\b/,'crystal_bat'],
  [/\b(?:gecko|lizard|anole|chameleon|skink)\b/,'gem_gecko'],
  [/\b(?:hedgehog|porcupine|echidna)\b/,'crystal_hedgehog'],
  [/\b(?:mole|shrew)\b/,'quartz_mole'],
  [/\b(?:beetle|ladybug|ladybird|firefly|lightning bug)\b/,'glow_beetle'],
  [/\b(?:snail|slug)\b/,'opal_snail'],
  [/\b(?:moth)\b/,'lumen_moth'],
  [/\b(?:cave|cavern|crystal|crystals|gem|gems|geode|quartz|amethyst|stalactite|stalagmite)\b/,'glow_axolotl'],
  [/\b(?:squirrel|raccoon|deer|badger|beaver)\b/,'fox'],
  [/\b(?:rabbit|hare|bunny)\b/,'bunny'],
  [/\b(?:hamster|guinea pig)\b/,'cat'],
  [/\b(?:horse|pony|foal|sorrel)\b/,'pony'],
  [/\b(?:cow|ox|calf|cattle|bull)\b/,'highland_cow'],
  [/\b(?:sheep|lamb|ram)\b/,'lamb'],
  [/\b(?:pig|piglet|hog|boar)\b/,'piglet'],
  [/\b(?:goat|ibex)\b/,'goat'],
  [/\b(?:donkey|mule|burro)\b/,'donkey'],
  [/\b(?:bear|teddy)\b/,'dog']
];
function lookupLabel(k,animals){
  // ImageNet synonyms can arrive with underscores or as a comma list ("Pembroke, Pembroke Welsh corgi").
  k=String(k||'').toLowerCase().replace(/_/g,' ').replace(/\s+/g,' ').trim();
  if(k.includes(',')){if(NON_ANIMAL_BLOCK.has(k))return null;const whole=lookupOne(k,animals);if(whole)return whole;
    for(const part of k.split(',')){const hit=lookupOne(part.trim(),animals);if(hit)return hit}return null}
  return lookupOne(k,animals)}
function lookupOne(k,animals){
  if(!k||NON_ANIMAL_BLOCK.has(k))return null;
  if(Object.prototype.hasOwnProperty.call(TAXONOMY,k))return TAXONOMY[k];
  if(animals&&animals[k])return [k];
  for(let i=0;i<KEYWORD_RULES.length;i++){if(KEYWORD_RULES[i][0].test(k))return [KEYWORD_RULES[i][1]]}
  return null;
}
function mapLabels(labels,animals){const score={};for(const L of labels||[]){const k=String(L.id||L.label||'').toLowerCase().trim(),c=+L.conf||+L.confidence||0;
    const to=lookupLabel(k,animals);if(!to||!to.length)continue;to.forEach((a,i)=>{if(animals&&!animals[a])return;score[a]=(score[a]||0)+c*(i===0?1:0.6)/to.length*(to.length>1?1.5:1)})}
  const r=Object.entries(score).sort((a,b)=>b[1]-a[1]);if(!r.length)return null;return {animal:r[0][0],conf:Math.min(1,r[0][1]),second:r[1]?r[1][1]:0}}
// ---------- web testbed prototypes (dominant coat colour + pattern + shape)
const PROTO={
  dog:{coat:['#8A5A3C','#E8B860','#3B2A5C','#FFF6E6'],pattern:'solid',shape:'wide'},
  fox:{coat:['#E8772E','#D9622B'],pattern:'mask',shape:'wide'},
  wolf:{coat:['#B8B4C8','#8C8C96'],pattern:'mask',shape:'wide'},
  coyote:{coat:['#C8A070','#A88660'],pattern:'solid',shape:'wide'},
  owl:{coat:['#8A6A4C','#C8A882'],pattern:'spots',shape:'tall'},
  bird:{coat:['#4A90E2','#E84A4A','#F2D23C'],pattern:'solid',shape:'round'},
  duck:{coat:['#2E7D4F','#F2D23C','#FFF6E6'],pattern:'solid',shape:'round'},
  dove:{coat:['#FFFFFF','#EDEAF2'],pattern:'solid',shape:'round'},
  pigeon:{coat:['#8C8CA0','#6E7A8C'],pattern:'solid',shape:'round'},
  crow:{coat:['#1E1A26','#24162C'],pattern:'solid',shape:'round'},
  eagle:{coat:['#5A3C28','#FFFFFF'],pattern:'mask',shape:'tall'},
  chicken:{coat:['#FFFFFF','#C8642E','#E84A3C'],pattern:'solid',shape:'round'},
  gull:{coat:['#FFFFFF','#C8CCD4'],pattern:'mask',shape:'round'},
  cat:{coat:['#3B2A5C','#E8A060','#B8B4C8','#FFF6E6'],pattern:'solid',shape:'round'},
  lion:{coat:['#D8A458','#C88C40'],pattern:'solid',shape:'wide'},
  tiger:{coat:['#E8772E','#1E1A26'],pattern:'stripes',shape:'wide'},
  leopard:{coat:['#E8B860','#3B2A22'],pattern:'spots',shape:'wide'},
  cheetah:{coat:['#E8C078','#2A2018'],pattern:'spots',shape:'wide'},
  snowleopard:{coat:['#E8E4DC','#7A7680'],pattern:'spots',shape:'wide'},
  lynx:{coat:['#B89878','#8C7058'],pattern:'mask',shape:'round'}};
const PROTO_LAB={};for(const k in PROTO)PROTO_LAB[k]=PROTO[k].coat.map(okHex);
// ---------- features from an RGBA frame (w*h*4). Pure: testable in node with synthetic frames.
function features(px,w,h){
  // border mean = background estimate; foreground = pixels far from it in OKLab
  let br=0,bg=0,bb=0,bn=0;const step=Math.max(1,Math.floor(w/60));
  for(let x=0;x<w;x+=step){for(const y of [0,1,h-2,h-1]){const i=(y*w+x)*4;br+=px[i];bg+=px[i+1];bb+=px[i+2];bn++}}
  for(let y=0;y<h;y+=step){for(const x of [0,1,w-2,w-1]){const i=(y*w+x)*4;br+=px[i];bg+=px[i+1];bb+=px[i+2];bn++}}
  const bgLab=oklab(br/bn,bg/bn,bb/bn);
  let minX=w,minY=h,maxX=0,maxY=0,fg=0,tot=0;const fgLabs=[];let lumPrev=null,edges=0,edgeN=0,skin=0,center=0;
  const s2=Math.max(1,Math.floor(w/90));
  for(let y=0;y<h;y+=s2){lumPrev=null;for(let x=0;x<w;x+=s2){const i=(y*w+x)*4,r=px[i],g=px[i+1],b=px[i+2],L=oklab(r,g,b);tot++;
      const inC=x>w*.25&&x<w*.75&&y>h*.2&&y<h*.8;if(inC){center++;const Y=.299*r+.587*g+.114*b,Cb=128-.168736*r-.331264*g+.5*b,Cr=128+.5*r-.418688*g-.081312*b;if(Y>60&&Cb>=77&&Cb<=127&&Cr>=133&&Cr<=173)skin++}
      if(dE(L,bgLab)>0.09){fg++;fgLabs.push(L);if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
        if(lumPrev!=null){edgeN++;if(Math.abs(L[0]-lumPrev)>0.12)edges++}lumPrev=L[0]}else lumPrev=null}}
  const fgFrac=fg/Math.max(1,tot);
  // 2-means on foreground lightness/colour -> dominant + secondary coat
  let c1=fgLabs[0]||bgLab,c2=fgLabs[Math.floor(fgLabs.length/2)]||bgLab;
  for(let it=0;it<6&&fgLabs.length;it++){let a=[0,0,0,0],b=[0,0,0,0];for(const L of fgLabs){const t=dE(L,c1)<=dE(L,c2)?a:b;t[0]+=L[0];t[1]+=L[1];t[2]+=L[2];t[3]++}
    if(a[3])c1=[a[0]/a[3],a[1]/a[3],a[2]/a[3]];if(b[3])c2=[b[0]/b[3],b[1]/b[3],b[2]/b[3]];if(it===5){c1.n=a[3];c2.n=b[3]}}
  let dom=c1,sec=c2;if((c2.n||0)>(c1.n||0)){dom=c2;sec=c1}
  const bw=Math.max(1,maxX-minX),bh=Math.max(1,maxY-minY);
  return {fgFrac,aspect:bw/bh,dom,sec,secFrac:(sec.n||0)/Math.max(1,fgLabs.length),texture:edges/Math.max(1,edgeN),skinFrac:skin/Math.max(1,center),contrast:dE(dom,sec)}}
function patternOf(f){if(f.contrast<0.12||f.secFrac<0.12)return 'solid';if(f.texture>0.18)return f.aspect>1.15?'stripes':'spots';return 'mask'}
function shapeOf(f){return f.aspect<0.8?'tall':f.aspect>1.3?'wide':'round'}
function classify(f,opts){opts=opts||{};if(!f||f.fgFrac<0.08||f.fgFrac>0.92)return {animal:null,conf:0,reason:'no_subject'};
  const pat=patternOf(f),shp=shapeOf(f),out=[];
  for(const k in PROTO){const P=PROTO[k],coat=Math.min(...PROTO_LAB[k].map(c=>dE(c,f.dom)));
    let s=-coat*6;if(P.pattern===pat)s+=0.6;else if(P.pattern!=='solid'&&pat!=='solid')s+=0.2;if(P.shape===shp)s+=0.45;out.push([k,s])}
  out.sort((a,b)=>b[1]-a[1]);const margin=out[0][1]-out[1][1];const conf=Math.max(0,Math.min(1,0.35+margin*1.2));
  return {animal:out[0][0],conf,second:out[1][0],pattern:pat,shape:shp,ranked:out.slice(0,5)}}
// Stage 2: OKLab snap to the family's chips (real chips first; toy chips only if clearly closer)
function snapChip(fam,lab){const chips=(fam&&fam.chips)||[];let best=null,bd=1e9;for(const c of chips){const d=dE(okHex(c.hex),lab)+(c.real?0:0.05);if(d<bd){bd=d;best=c}}return best?{chip:best,dE:+bd.toFixed(4)}:null}
// Stage 0: person gate on one frame (FaceDetector result count + skin fraction)
// H1 (conservative, PM Oct 25): when in doubt, show the picker rather than mis-match.
//  - SKIN_GATE: frames with more skin tone than this in the centre are dropped as "person" (badge shows).
//  - DOUBT_SKIN: frames between DOUBT_SKIN and SKIN_GATE are "doubtful": never analysed, never vote, and they break a streak.
//  - a match needs STREAK consecutive frames >= CONF_MIN on the same species AND a clean session (person+doubt frames <= 15% of the scan).
const SKIN_GATE=0.30,DOUBT_SKIN=0.14,DOUBT_MAX=0.15;
function personGate(f,faces){return (faces||0)>0||(f&&f.skinFrac>SKIN_GATE)}
function doubtful(f){return !!f&&f.skinFrac>DOUBT_SKIN}
// streak voting: a match needs STREAK consecutive confident frames agreeing on the species
const CONF_MIN=0.70,STREAK=4,SCAN_TIMEOUT_MS=12000,FPS=2.5,SIZE=360;
// On-device EfficientNet labels: a single breed often scores 0.45-0.70 while the animal is clear (golden retriever 0.60-0.70).
// Breed scores for the same animal are already summed by mapLabels. 4 agreeing frames still required.
const ML_CONF_MIN=0.45;
// Model/WASM loading used to hold the scan timeout un-armed, so a stalled load never timed out. Cap the whole session from open.
const LOAD_TIMEOUT_MS=20000;
function voter(){let last=null,n=0;return {push(r){const min=(r&&r.minConf!=null)?r.minConf:CONF_MIN;if(!r||!r.animal||r.conf<min){last=null;n=0;return null}if(r.animal===last)n++;else{last=r.animal;n=1}return n>=STREAK?last:null},reset(){last=null;n=0}}}
// one scan decision over a sequence of frames (pure; the live loop uses the same steps). frame: {f:features, faces, r?:classify result}
// returns {animal,frames} on a match or {animal:null,reason:'person'|'doubt'|'timeout',frames}
function decide(frames,maxFrames){const V=voter();let n=0,person=0,doubt=0;const cap=maxFrames||Math.round(SCAN_TIMEOUT_MS/1000*FPS);
  for(const fr of frames){if(n>=cap)break;n++;
    if(personGate(fr.f,fr.faces)){person++;V.reset();continue}
    if(doubtful(fr.f)){doubt++;V.reset();continue}
    const hit=V.push(fr.r||classify(fr.f));if(hit){if((person+doubt)/n>DOUBT_MAX)return {animal:null,reason:person?'person':'doubt',frames:n};return {animal:hit,frames:n}}}
  return {animal:null,reason:person>n/2?'person':doubt>n/2?'doubt':'timeout',frames:n}}
// ---------- live session (browser only). cb: {onState(s), onStatus(st), onMatch({animal,family,chip,conf}), onUnmatched(reason), onPerson(bool)}
function supported(){return !!(W.navigator&&W.navigator.mediaDevices&&W.navigator.mediaDevices.getUserMedia)}
function start(video,families,cb){cb=cb||{};let stream=null,timer=null,scanTo=null,loadTo=null,dead=false,busy=false,nFr=0,nDoubt=0,visionReady=false;const V=voter();
  const cv=W.document.createElement('canvas');cv.width=SIZE;cv.height=SIZE;const cx=cv.getContext('2d',{willReadFrequently:true});
  const FD=W.FaceDetector?new W.FaceDetector({fastMode:true,maxDetectedFaces:1}):null;
  function stop(){dead=true;if(timer){clearInterval(timer);timer=null}if(scanTo){clearTimeout(scanTo);scanTo=null}if(loadTo){clearTimeout(loadTo);loadTo=null}if(stream)stream.getTracks().forEach(t=>{try{t.stop()}catch(e){}});stream=null;if(video){try{video.srcObject=null}catch(e){}}try{cx.clearRect(0,0,SIZE,SIZE)}catch(e){}}
  function unmatched(why){if(dead)return;stop();cb.onUnmatched&&cb.onUnmatched(why)}
  function armTimeout(){if(!dead&&!scanTo)scanTo=setTimeout(()=>unmatched('timeout'),SCAN_TIMEOUT_MS)}
  function beginScanning(){if(dead||timer||!stream||!visionReady)return;cb.onState&&cb.onState('scanning');timer=setInterval(tick,Math.round(1000/FPS))}
  async function tick(){if(dead||busy||!video||video.readyState<2||!(video.videoWidth>0)||!(video.videoHeight>0))return;busy=true;
    try{const vw=video.videoWidth,vh=video.videoHeight,s=Math.min(vw,vh);cx.drawImage(video,(vw-s)/2,(vh-s)/2,s,s,0,0,SIZE,SIZE);
      let faces=0;
      const vis=W.ECHO_VISION,visOn=!!(vis&&(!vis.isReady||vis.isReady()));
      const mlReady=!!(vis&&vis.isReady&&vis.isReady()&&vis.classify);
      const img=cx.getImageData(0,0,SIZE,SIZE),f=features(img.data,SIZE,SIZE);
      let r=null;
      // When the on-device classifier is ready, look for the animal FIRST. The skin-tone gate and BlazeFace were built for the
      // colour prototype and treat tan fur (golden retriever, pug, chihuahua) and dog faces as a person, which dropped every
      // frame before classification and ran the scan out to the timeout.
      if(mlReady){try{const out=await vis.classify(img);r=mapLabels(out&&out.labels,families.animals)}catch(e){r=null}
        if(dead)return;
        if(r&&r.animal&&r.conf>=ML_CONF_MIN){r.minConf=ML_CONF_MIN;nFr++;cb.onPerson&&cb.onPerson(false)}
        else r=null}
      if(!r){
      if(visOn&&vis.detectFaces){try{const det=await vis.detectFaces(cv);faces=det?det.length:0}catch(e){}}
      else if(FD){try{faces=(await FD.detect(cv)).length}catch(e){}}
      if(dead)return;
      if(personGate(f,faces)){nFr++;nDoubt++;cx.clearRect(0,0,SIZE,SIZE);V.reset();cb.onPerson&&cb.onPerson(true);return}   // dropped immediately, never analysed further
      cb.onPerson&&cb.onPerson(false);nFr++;if(doubtful(f)){nDoubt++;cx.clearRect(0,0,SIZE,SIZE);V.reset();return}   // H1: in doubt -> no vote
      if(!mlReady&&visOn&&vis.classify){try{const out=await vis.classify(img);r=mapLabels(out&&out.labels,families.animals)}catch(e){r=null}}
      if(dead)return;
      if(!r&&!(vis&&vis.isReady&&vis.isReady()))r=classify(f);}
      cx.clearRect(0,0,SIZE,SIZE);
      const hit=V.push(r);if(hit&&nDoubt/Math.max(1,nFr)>DOUBT_MAX){unmatched('doubt');return}if(hit){const A=families.animals[hit],fam=families[A.family],sn=snapChip(fam,f.dom);if(dead)return;stop();cb.onMatch&&cb.onMatch({animal:hit,family:A.family,chip:sn&&sn.chip,conf:r.conf})}}
    finally{busy=false}}
  // Lazy-load on-device ML before arming SCAN_TIMEOUT_MS so first-time model download never eats the scan window.
  if(W.ECHO_VISION&&typeof W.ECHO_VISION.init==='function'){
    cb.onState&&cb.onState('loading');
    // Armed at open, not after init: a hung model/WASM load must still reach the miss + Pick fallback.
    loadTo=setTimeout(()=>{loadTo=null;unmatched('timeout')},LOAD_TIMEOUT_MS);
    Promise.resolve(W.ECHO_VISION.init(st=>{if(!dead&&cb.onStatus)cb.onStatus(st)})).catch(()=>({ready:false})).then(()=>{
      if(dead)return;if(loadTo){clearTimeout(loadTo);loadTo=null}visionReady=true;armTimeout();beginScanning();
    });
  }else{
    visionReady=true;armTimeout();
  }
  W.navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:640},height:{ideal:640}},audio:false}).then(s=>{if(dead){s.getTracks().forEach(t=>t.stop());return}stream=s;video.srcObject=s;video.setAttribute('playsinline','');video.muted=true;
    const p=video.play();if(p&&p.catch)p.catch(()=>{});beginScanning()})
   .catch(e=>{unmatched(e&&e.name==='NotAllowedError'?'denied':'no_camera')});
  return {stop,get live(){return !dead}}}
const API={oklab,okHex,dE,hex2rgb,TAXONOMY,mapLabels,PROTO,features,classify,patternOf,shapeOf,snapChip,personGate,voter,supported,start,
  CONF_MIN,ML_CONF_MIN,STREAK,SCAN_TIMEOUT_MS,LOAD_TIMEOUT_MS,FPS,SIZE,SKIN_GATE,DOUBT_SKIN,DOUBT_MAX,doubtful,decide};
W.CamMatch=API;if(typeof module!=='undefined')module.exports=API;
})();
