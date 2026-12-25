// All tunables in one place (spec §5 / Appendix A). First guesses — change freely.
window.CONFIG = {
  demoSpeed: 1,            // bond multiplier so the full arc is reachable in one sitting (1 = spec values)
  decayPerHour: {food:5, play:4, rest:3, comfort:3},   // needs v2 (NeedsV2.rate is what drains; awake hours only)
  restore: {food:30, foodFav:40, play:15, playFinish:15, rest:50, restFav:60, pet:5, sit:15},
  affection: [{"id": "pet", "kind": "touch", "icon": "✋", "label": {"slyte": "Pet", "whimber": "Pet", "twitchel": "Pet", "cloverkin": "Pet", "tidelings": "Pet", "glimmerlings": "Pet"}, "pool": "pet"}, {"id": "sit", "kind": "touch", "icon": "🌙", "label": {"slyte": "Sit together", "whimber": "Sit together", "twitchel": "Sit together", "cloverkin": "Sit together", "tidelings": "Sit together", "glimmerlings": "Sit together"}, "pool": "sit"}, {"id": "hug", "kind": "touch", "icon": "🤗", "label": {"slyte": "Hug", "whimber": "Hug", "twitchel": "Hug", "cloverkin": "Hug", "tidelings": "Hug", "glimmerlings": "Hug"}, "pool": "after_hug"}, {"id": "groom", "kind": "touch", "icon": {"slyte": "👂", "whimber": "🪶", "twitchel": "👂", "cloverkin": "👂", "tidelings": "🫧", "glimmerlings": "✨"}, "label": {"slyte": "Scratch your ears", "whimber": "Smooth your feathers", "twitchel": "Scratch your ears", "cloverkin": "Scratch your ears", "tidelings": "Pat your head", "glimmerlings": "Pat your head"}, "pool": "aff_groom"}, {"id": "five", "kind": "play", "icon": {"slyte": "🐾", "whimber": "✨", "twitchel": "🐾", "cloverkin": "🍀", "tidelings": "🐚", "glimmerlings": "💎"}, "label": {"slyte": "Paw five!", "whimber": "Wing five!", "twitchel": "Paw five!", "cloverkin": "Happy five!", "tidelings": "Happy five!", "glimmerlings": "Happy five!"}, "pool": "aff_five"}, {"id": "wave", "kind": "play", "icon": "👋", "label": {"slyte": "Wave hello", "whimber": "Wave hello", "twitchel": "Wave hello", "cloverkin": "Wave hello", "tidelings": "Wave hello", "glimmerlings": "Wave hello"}, "pool": "aff_wave"}, {"id": "hum", "kind": "play", "icon": "🎵", "label": {"slyte": "Hum a song", "whimber": "Hum a song", "twitchel": "Hum a song", "cloverkin": "Hum a song", "tidelings": "Hum a song", "glimmerlings": "Hum a song"}, "pool": "aff_hum"}, {"id": "amazing", "kind": "words", "icon": "🌟", "label": {"slyte": "You're an amazing Echo!", "whimber": "You're an amazing Echo!", "twitchel": "You're an amazing Echo!", "cloverkin": "You're an amazing Echo!", "tidelings": "You're an amazing Echo!", "glimmerlings": "You're an amazing Echo!"}, "pool": "aff_amazing"}, {"id": "smile", "kind": "words", "icon": "😄", "label": {"slyte": "You make me smile!", "whimber": "You make me smile!", "twitchel": "You make me smile!", "cloverkin": "You make me smile!", "tidelings": "You make me smile!", "glimmerlings": "You make me smile!"}, "pool": "aff_smile"}, {"id": "friend", "kind": "words", "icon": "💗", "label": {"slyte": "You're my friend!", "whimber": "You're my friend!", "twitchel": "You're my friend!", "cloverkin": "You're my friend!", "tidelings": "You're my friend!", "glimmerlings": "You're my friend!"}, "pool": "aff_friend"}],   // affection v2 (handoff/affection_v2/options.json)
  affShow: 3,
  sessionLimits: {feeds:3, games:2, naps:1},
  bond: {feed:3, feedFav:6, round:4, signatureDaily:3, pet:1, sit:5, nap:3, reply:3, hello:5},   // legacy: bond amounts live in needs.js (NeedsV2 bond/perDay/capDay); only bond.hello is passed and needs.js overrides it
  milestones: [
    {bond:20,  id:'name',    label:'First friend sticker'},
    {bond:70,  id:'talent1', label:'Talent 1'},
    {bond:140, id:'place',   label:'Favorite place opens'},
    {bond:210, id:'talent2', label:'Talent 2'},
    {bond:290, id:'trust',   label:'Trust gesture'},
    {bond:370, id:'talent3', label:'Talent 3'},
    {bond:440, id:'talent4', label:'Talent 4 + restless signs'},
    {bond:500, id:'ready',   label:'Ready for the wild'}],
  maxDecayHours: 48, callbackMinAgeHours: 24, carryOnSeconds: 45, maxConversationsPerSession: 2, ambientMin: 25, ambientMax: 60, graceDays: 3,
  foundMinAwayMinutes: 20, livingSpeed: 1,   // living_echo.md: Found vignette after >= 20 min away; wander idle 8-20 s (Slyte) / 10-25 s (Whimber) x livingSpeed
  unlock: {run:70, catch:20, stack:210}, // game spec v0.6 §0: the runner (Meadow Dash / Moonlight Glide) at Talent 1 (bond 70); bond 140 = the home milestone only
  checkins: [[1,'postcard'],[3,'postcard'],[7,'postcard'],[14,'postcard'],[30,'postcard'],[60,'postcard']], // Echo_Postcards.docx v0.5 (postcards.js builds the text)
  napSeconds: 20, sitSeconds: 8, // nap/sit shortened from 120s/20s for demo
};
// Creature profiles (spec v0.3), keyed by kind. They live in the family manifests (families/<id>.json `creature`, built into
// families.js); spoken text lives in dialogue/*.json.
window.CREATURES = (()=>{const F=typeof window!=="undefined"&&window.FAMILIES,o={};if(F)for(const f of F.order)o[F[f].kind]=Object.assign({name:F[f].label},F[f].creature);return o})();
