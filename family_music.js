// Wave 6+ Music Curriculum (Dec 24): each live family's own scale colour, harmony intervals and ear-training motifs.
// Scale degrees are diatonic steps (the same step numbers Echo It Back, Duet and Jam Pad already use), so every saved tune, song and
// pad keeps its meaning; only the pitch a step sounds changes for the families whose mode is not plain major:
//   Purrlings (twitchel)  F Lydian      cozy, a little dreamy (raised 4th)
//   Wingsongs (whimber)   B-flat Lydian airy and bright (raised 4th)
//   Howlings  (slyte)     D Dorian      cozy folk twilight (minor 3rd, natural 6th)
//   Cloverkin (cloverkin) G Mixolydian  sunny barn-dance folk (flat 7th)
//   Tidelings (tidelings) D Dorian      shimmering, flowing tide colour (minor 3rd, natural 6th)
//   Glimmerlings (glimmerlings) E Lydian  crystal sparkle: celesta + glass bells (raised 4th)
// Echo's recorded notes: when the modal pitch has no recording, the nearest recorded note is played a semitone away with playbackRate
// (never more than 1 semitone for any pad), so the family timbre stays. Synth voices (Music Box, Marimba, Flute...) play the exact pitch.
(function(W){'use strict';
const MAJ=[0,2,4,5,7,9,11];
const DO={slyte:62,whimber:70,twitchel:65,cloverkin:67,tidelings:62,glimmerlings:64};
const F={
  twitchel:{family:'Purrlings',mode:'Lydian',deg:[0,2,4,6,7,9,11],harm:[2,-2],colour:6,voice:'flute',
    motif:[0,2,4,6,4],phrase:'soft purr-plucks'},
  whimber:{family:'Wingsongs',mode:'Lydian',deg:[0,2,4,6,7,9,11],harm:[2,-2],colour:6,voice:'musicbox',
    motif:[0,2,4,7,6],phrase:'bright flutter arpeggios'},
  slyte:{family:'Howlings',mode:'Dorian',deg:[0,2,3,5,7,9,10],harm:[4,-4],colour:3,voice:'marimba',
    motif:[0,4,7,4,0],phrase:'twilight fifths'},
  cloverkin:{family:'Cloverkin',mode:'Mixolydian',deg:[0,2,4,5,7,9,10],harm:[2,-2],colour:10,voice:'marimba',
    motif:[0,2,4,2,0,4],phrase:'bouncy barn-dance calls'},
  tidelings:{family:'Tidelings',mode:'Dorian',deg:[0,2,3,5,7,9,10],harm:[4,-3],colour:3,voice:'musicbox',
    motif:[0,2,4,5,4,2],phrase:'tide-swell waves'},
  glimmerlings:{family:'Glimmerlings',mode:'Lydian',deg:[0,2,4,6,7,9,11],harm:[2,-2],colour:6,voice:'musicbox',
    motif:[0,4,6,7,4],phrase:'crystal-bell sparkles'}
};
// recorded Echo notes (music/notes/<fam>_<name>.ogg), midi -> file stem
const S={
 twitchel:{60:'c4',61:'db4',62:'d4',64:'e4',65:'f4',66:'gb4',67:'g4',68:'ab4',69:'a4',70:'bb4',71:'b4',72:'c5',73:'db5',74:'d5',75:'eb5',76:'e5',77:'f5',79:'g5',80:'ab5',81:'a5',84:'c6'},
 whimber:{62:'d4',63:'eb4',64:'e4',65:'f4',66:'gb4',67:'g4',68:'ab4',69:'a4',70:'bb4',71:'b4',72:'c5',73:'db5',74:'d5',75:'eb5',76:'e5',77:'f5',78:'gb5',79:'g5',81:'a5',82:'bb5',83:'b5',84:'c6',86:'d6'},
 slyte:{61:'cs4',62:'d4',64:'e4',66:'fs4',67:'g4',68:'gs4',69:'a4',70:'as4',71:'b4',72:'c5',73:'cs5',74:'d5',76:'e5',77:'f5',78:'fs5',79:'g5',80:'gs5',81:'a5',83:'b5'},
 cloverkin:{62:'d4',63:'eb4',64:'e4',65:'f4',66:'gb4',67:'g4',68:'ab4',69:'a4',70:'bb4',71:'b4',72:'c5',73:'db5',74:'d5',75:'eb5',76:'e5',77:'f5',78:'gb5',79:'g5',80:'ab5',81:'a5',82:'bb5',83:'b5',84:'c6',85:'db6',86:'d6',87:'eb6',88:'e6'},
 tidelings:{62:'d4',63:'eb4',64:'e4',65:'f4',66:'gb4',67:'g4',68:'ab4',69:'a4',70:'bb4',71:'b4',72:'c5',73:'db5',74:'d5',75:'eb5',76:'e5',77:'f5',78:'gb5',79:'g5',80:'ab5',81:'a5',82:'bb5',83:'b5',84:'c6',85:'db6',86:'d6',87:'eb6',88:'e6'},
 glimmerlings:{64:'e4',65:'f4',66:'gb4',67:'g4',68:'ab4',69:'a4',70:'bb4',71:'b4',72:'c5',73:'db5',74:'d5',75:'eb5',76:'e5',77:'f5',78:'gb5',79:'g5',80:'ab5',81:'a5',82:'bb5',83:'b5',84:'c6',85:'db6',86:'d6',87:'eb6',88:'e6',89:'f6',90:'gb6'}
};
const prof=fam=>F[fam]||null;
const doOf=fam=>DO[fam]==null?65:DO[fam];
const degOf=fam=>(F[fam]||{}).deg||MAJ;
// diatonic step -> modal midi
function midi(fam,s){s=s|0;const o=Math.floor(s/7),d=s-7*o;return doOf(fam)+degOf(fam)[d]+12*o}
const majorMidi=(fam,s)=>{s=s|0;const o=Math.floor(s/7),d=s-7*o;return doOf(fam)+MAJ[d]+12*o};
// a major-scale midi of this family (an Ancient Echo note, a guest) -> the same degree in the family mode; chromatic notes stay
function colourMidi(fam,m){if(!F[fam]||m==null)return m;const rel=m-doOf(fam),pc=((rel%12)+12)%12,i=MAJ.indexOf(pc);return i<0?m:m-pc+F[fam].deg[i]}
// recorded sample for a sounding midi: {name, rate, midi}. Exact recording when there is one, else the nearest one re-pitched.
function sample(fam,m){const T=S[fam]||S.twitchel;let best=null;
  for(const k in T){const km=+k,d=Math.abs(km-m);if(best==null||d<Math.abs(best-m)||(d===Math.abs(best-m)&&km<best))best=km}
  // outside the recorded range, prefer an octave-related recording (rate a power of two) over a big semitone bend
  if(m<Math.min(...Object.keys(T).map(Number))||m>Math.max(...Object.keys(T).map(Number))){for(const oct of [12,-12,24,-24])if(T[m-oct]){best=m-oct;break}}
  return {name:'notes/'+fam+'_'+T[best],rate:Math.pow(2,(m-best)/12),midi:m,src:best}}
// harmony partner of a step: the family's own interval (a third, or a fifth for the Howlings / Tidelings), kept on steps that exist
function harmStep(fam,s,top){const H=(F[fam]||{}).harm||[2,-2];let h=s+H[0];if(top!=null&&h>top)h=s+H[1];if(h<-7)h=s+Math.abs(H[1]);return h}
const motif=fam=>((F[fam]||{}).motif||[0,2,4]).slice();
const colourNote=(fam,oct)=>F[fam]?doOf(fam)+F[fam].colour+12*(oct||0):null;   // the family's colour tone as midi (raised 4th / minor 3rd / flat 7th)
const W6={F,MAJ,prof,midi,majorMidi,colourMidi,sample,harmStep,motif,colourNote,doOf,families:Object.keys(F)};
W.FamilyMusic=W6;if(typeof module!=='undefined')module.exports=W6;
})(typeof window!=='undefined'?window:globalThis);
