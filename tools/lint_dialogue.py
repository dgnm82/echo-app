#!/usr/bin/env python3
"""Lint Echo dialogue JSON (schema v2, /workspace/echo-app/DIALOGUE_SCHEMA.md).
Checks: schema, graph integrity, substitution tokens, banned words (Overhaul A4 + guide 8.3),
duplicate Echo lines (per species, shared pooled in), and species voice rules (Overhaul D4).
3-family reference copy (Purrlings v1, Oct 18): species twitchel (Purrlings) voice rules, Purrling kid-safety bans,
the naive-voice -ish check, lion-only playful "roar" (lintAllow ["roar"] + cond var origin_animal "lion"), lintAllow on barks.
Usage: python3 lint_dialogue.py [dir] [--strict]   (default: ../dialogue relative to this script). Exit 1 on any error."""
import json, re, sys, os
from collections import defaultdict

EXPR = {"neutral","happy","excited","eating","love","curious","surprised","sleepy","sad","delighted","thinking","giggling","proud","shy","wistful","concentrating"}
REACT = {"happy","excited","pet","eat","sad","sleepy"}
KNOWN_KEYS = {"feed_full_play","not_sleepy_play","bye_for_now","food_decline","hug_full","play_full","away_note","leave_postcard","away_postcard_day7","holiday_start","holiday_end","hello","grace_hello","last_day","ready_hint","ask_ready","stay_more","reveal","reveal_reply","fed","fed_fav",
  "full","pet","sit","nap","napping","not_sleepy","game_tired","game_end","stack_start","stack_roof","stack_roof_best","stack_floor_next","stack_row","stack_floor","stack_high","stack_disguise","stack_done","first_gift","favplace","trust",
  "hug_more","walk_memory","gift_ask","gift_got","farewell","look_back"}
FAREWELL_KEYS = {"wild_glance","bondup_after_3","bondup_after_4","bondup_after_5","restless","almost_hello","list_nudge","list_play_done","list_food_done",
  "list_place_done","list_trail_done","list_memory_done","list_cozy_done","list_complete","time_to_go","one_more_game","after_one_more","walk_start","walk_list",
  "edge_arrive","edge_explain","keepsake_give","thanks","next_postcards","two_goodbyes","resume_edge","path_tap_early","last_call","thanks_hug","thanks_wave",
  "thanks_nose","thanks_words","write_a_lot"}   # farewell_arc.md v0.2 (release_invite / release_forced / goodbye_ask / walk_end retired)
ORIGIN_KEYS = {"name_call","name_changed","invite_hum","invite_yes","invite_not_today","named_reply","named_kept","next_postcards_v2"}   # onboarding v1 + origin_v2.md v0.2
NEW_KEYS = {"carry_on","drift_bridge","lost_thought","ambient","tangent","callback","time_morning","time_day","time_evening","time_night"}  # wired in game.js (v3): ambient timer, conversation tangents, aged-memory callbacks, time-of-day greeting
_PFX = ("mission_","music_","wu_","talent_","bond_up_","found_","routine_","pairs_","fallback_","run_","need_","after_","wake_","look_","weather_","food_","catch_","tower_","aff_","dig_","eib_")
KEY_PREFIX = {"twitchel": _PFX, "cloverkin": _PFX, "slyte": ("mission_","music_","wu_","talent_","bond_up_","found_","routine_","pairs_","fallback_","run_","need_","after_","wake_","look_","weather_","food_","catch_","tower_","aff_","dig_","eib_"), "whimber": ("mission_","music_","wu_","talent_","bond_up_","found_","routine_","pairs_","fallback_","run_","need_","after_","wake_","look_","weather_","food_","catch_","tower_","aff_","dig_","eib_"), "shared": ("wu_","talent_","fallback_","ui_")}
COND_KEYS = {"recent","mood","bondMin","bondMax","stageMin","stageMax","time","talent","hasMemory","notMemory","var","varSet","varUnset","notSeen","any","weather"}   # weather: Batch H / H9 (ctx.weather)
WEATHER = ("clear","cloudy","rain","snow","fog","storm")
HOO = re.compile(r"\bhoo(?!f|ves)", re.I)   # Batch H / H14: owl-only (Wave 6: hoof/hooves are farm words, not owl calls)
NODE_KEYS = {"music","caption","voice","gesture","lintAllow","say","expr","react","choices","next","wait","branch","set","memory","memoryTag","bond","sing"}
CHOICE_KEYS = {"caption","voice","gesture","intent","lintAllow","icon","label","cond","reply","expr","react","set","memory","memoryTag","bond","goto"}
CONV_KEYS = {"topic","id","trigger","weight","once","cond","start","nodes","privacy","lintAllow","context"}   # context: selector metadata (H9)
TOKENS = {"name","child","fav","treasure","place","release","trust","quirk","token","gift","memory","spot","hint","guess","constellation","goal","dist","rows","n"}  # games v2: dist/rows/n

BANNED = [r"traitor", r"cheat\w*", r"rude", r"liars?", r"stupid", r"dumb", r"fat", r"skinny", r"thin", r"diet\w*",
  r"don'?t tell", r"our secret", r"keep a secret", r"secrets?", r"I watched you", r"I saw you", r"watching you", r"watch(ed|ing)? you",
  r"you look", r"I went looking", r"miss(ed)? you", r"come back(?! around)", r"without you", r"alone", r"lonely", r"die[sd]?", r"dying", r"dead",
  r"hunt\w*", r"eat you", r"see you", r"again tomorrow", r"tomorrow\?", r"scary", r"spooky", r"monsters?", r"nightmares?", r"afraid", r"kill\w*",
  r"he", r"she", r"him", r"his", r"her", r"hers", r"boys?", r"girls?", r"school", r"rude", r"silly[- ]billy", r"shut up", r"hate"]
FAMILY_BANNED = {"twitchel": [("claws", r"claw(s|ed|ing)?"), ("fangs", r"fangs?"), ("teeth", r"teeth|toothy"), ("bite", r"bite|bites|biting|bitten"),
  ("hiss", r"hiss(es|ed|ing)?"), ("growl", r"growl(s|ed|ing)?"), ("snarl", r"snarl(s|ed|ing)?"), ("prey", r"prey"), ("stalk", r"stalk(s|ed|ing)?"),
  ("scratch", r"scratch(es|ed|ing)?"), ("roar", r"roar(s|ed|ing)?"),
  ("chase-animal", r"(chase[sd]?|chasing|pounce[sd]?|pouncing)\b[^.!?…]{0,12}\b(mouse|mice|birds?|bunn(y|ies)|rabbits?|squirrels?|fish|frogs?|lizards?|bugs?|butterfl(y|ies))")]}
FAMILY_BANNED_RE = {sp: [(i, re.compile(r"(?<![\w'])(" + b + r")(?![\w'])", re.I)) for i, b in L] for sp, L in FAMILY_BANNED.items()}
ISH_OK = {"fish","wish","dish","swish","squish","finish","radish","polish","relish","splish","vanish","punish","cherish","perish","nourish","establish","parish","famish","furnish","garnish","banish","blemish","diminish","flourish","abolish","replenish","lavish","english","publish","whish"}
def is_owl(c):
    return isinstance(c, dict) and ((c.get("var") or {}).get("origin_animal") == "owl" or (bool(c.get("any")) and all(is_owl(x) for x in c["any"])))
def check_hoo(text, where, owl):
    if not owl and isinstance(text, str) and HOO.search(text): err(where, f"H14: 'hoo' is owl-only (line is not owl-gated): {text!r}")
# Batch H / H9 (Daniel, Oct 25): the app is offline + season-driven, so an Echo line may describe ITS OWN weather and ASK
# about the child's, but must never assert the child's weather / location. A sentence that talks about the child's place
# ("where you are", "by you", "your sky", "outside your window", ...) must be a question; "your weather is" / "I can see
# your sky" are always errors.
WX_WORD = re.compile(r"\b(weather|sky|skies|sun\w*|cloud\w*|rain\w*|snow\w*|fog\w*|mist\w*|storm\w*|wind(y|s|storm)?|thunder\w*|drizzl\w*|frost\w*)\b", re.I)
WX_ALWAYS = re.compile(r"\byour weather (is|looks|was)\b|\bI (can )?(see|hear) your (sky|skies|window|weather|street|town|house|yard)\b|\b(it'?s|it is) \w+ (outside|out) your window\b", re.I)
WX_WHERE = re.compile(r"\bwhere you (are|live)\b", re.I)
WX_PLACE = re.compile(r"\b(by|near|around) you\b|\b(at|outside|out of) your (house|home|place|window)\b|\byour (sky|skies|window|street|town|yard|city)\b", re.I)
def check_child_weather(text, where):
    if not isinstance(text, str): return
    if WX_ALWAYS.search(text): return err(where, f"H9: asserts the child's weather/location: {text!r}")
    for seg in re.split(r"(?<=[.!?…])\s*", text):
        seg = seg.strip()
        if not seg or seg.endswith("?"): continue
        if WX_WHERE.search(seg) or (WX_PLACE.search(seg) and WX_WORD.search(seg)):
            return err(where, f"H9: only ASK about the child's weather/place (sentence must be a question): {text!r}")
# Batch H / H14 part 2: a non-owl whimber line must not speak as an owl ("from a small owl", "one owl. Me", "in owl").
# Owls as other creatures ("an owl friend", "Moths, owls… and you") are fine.
SELF_OWL = re.compile(r"\b(i'?m|i am|i was|i'll be|from)\s+(an?|the|one|this)?\s*(\w+\s+){0,2}owls?\b|\bowls?\b\W{1,6}(that'?s\s+)?me\b|\bowl\b[^.!?…]{0,40}\bthat'?s me\b|\b(we|us)\s+owls\b|\bfellow owls\b|\bowls like (me|us)\b|\bin owl\b|\bpart owl\b|\bowl'?s?\b[^.!?]{0,40}\b(my kind|like me)\b|\bowls? (do|are|write|blink)\b[^.!?…]{0,30}\b(like me|too)\b", re.I)
def check_self_owl(text, where, sp, owl):
    if sp == "whimber" and not owl and isinstance(text, str) and SELF_OWL.search(re.sub(r"\{[^}]*\}", "", text)):
        err(where, f"H14: non-owl whimber line speaks as an owl (owl-gate or reword bird-neutral): {text!r}")
def is_lion(c):
    return isinstance(c, dict) and ((c.get("var") or {}).get("origin_animal") == "lion" or any(is_lion(x) for x in c.get("any", [])))
# Music School Phase 1 step 4: no quiz forms, never "bond", no lyrics / quoted song words; titles only in 7-8 / 9-10
MUSIC_TAGS = {"pulse","highlow","loudsoft","fastslow","timbre","contour","rhythm","mood","form","song"}
MUSIC_RE = [("music-quiz", re.compile(r"\b(what note|which note( is)?|can you name|name (that|this|the) (note|song|tune)|what('?s| is) (that|this|the) (song|tune|note) called|guess (the|that|which) (note|song|tune))\b", re.I)),
  ("bond", re.compile(r"\bbond(s|ed|ing)?\b", re.I)),
  ("lyrics", re.compile(r"\b(sing|sings|sang|singing|hum|hums|hummed|lyrics?|the words( go)?|song goes|tune goes)\b[,:]?\s*(it )?[\"“'‘][^\"“”'’]*\s[^\"“”'’]*[\"”'’]|[\"“][^\"“”]*\s[^\"“”]*[\"”],? (I|we|you|they|it) (sang|sing|hummed)\b|♪\s*[A-Za-z]+\s+[A-Za-z]+", re.I))]
def _titles():
    try:
        T = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "songbook_src", "ancient_titles.json"), encoding="utf-8"))["titles"]
        return sorted({re.sub(r"^the ", "", v.get("tune", ""), flags=re.I) for v in T.values()} - {""})
    except Exception: return []
TITLE_RE = re.compile(r"\b(" + "|".join(re.escape(t) for t in _titles() if " " in t or "ü" in t) + r")\b|\{var:ancient_tune\}", re.I)
def line_bands(b):
    out = set()
    def v(c):
        if not isinstance(c, dict): return
        if isinstance(c.get("var"), dict) and c["var"].get("eib_band"): out.add(c["var"]["eib_band"])
        for x in c.get("any", []): v(x)
    v(b.get("cond")); a = (b.get("context") or {}).get("age_band")
    if a: out.add(a)
    return out
BANNED_RE = [(b, re.compile(r"(?<![\w'])" + b + r"(?![\w'])", re.I)) for b in BANNED]

errors, warns = [], []
def err(where, msg): errors.append(f"ERROR {where}: {msg}")
def warn(where, msg): warns.append(f"warn  {where}: {msg}")

def check_cond(c, where):
    if not isinstance(c, dict): return err(where, "cond must be an object")
    for k, v in c.items():
        if k not in COND_KEYS: err(where, f"unknown cond key {k!r}")
        if k == "any":
            for x in v: check_cond(x, where + ".any")
        if k in ("mood", "time", "weather") and not isinstance(v, list): err(where, f"{k} must be a list")
        if k == "weather" and any(x not in WEATHER for x in v): err(where, f"bad weather value (use {'/'.join(WEATHER)})")
        if k == "time" and any(x not in ("morning","day","evening","night") for x in v): err(where, "bad time value")
        if k == "var" and not isinstance(v, dict): err(where, "var must be an object")

def check_tokens(text, where):
    for t in re.findall(r"\{([^{}]*)\}", text):
        if t in TOKENS or t == "pet_phrase" or t.startswith(("var:","pick:","word:")): continue
        err(where, f"unknown substitution {{{t}}}")
    if re.search(r"\{[^}]*$|^[^{]*\}", text): err(where, "unbalanced braces")

def check_banned(text, where, sp=None, allow=()):
    for b, rx in BANNED_RE:
        if rx.search(text): err(where, f"banned word/phrase /{b}/ in: {text!r}")
    for i, rx in MUSIC_RE:
        if rx.search(text) and i not in allow: err(where, f"music rule ({i}) in: {text!r}")
    for i, rx in FAMILY_BANNED_RE.get(sp, []):
        if rx.search(text) and i not in allow: err(where, f"banned for this family ({i}) in: {text!r}")

# Dialogue Overhaul v2 (consultant package, adopted Dec 2026): "normally 5-24 words" per bark, "avoid repeated ellipses",
# "a natural exclamation is fine". The old per-family voice caps (Slyte sentence <=12, Purrling <=10, Whimber pause or <=10,
# Whimber '!' budget 1 per 20) contradicted that approved style, so the length cap is now the v2 guide's 24 words.
V2_VOICE = True
VOICE_MAX_WORDS = 24
def words(s): return re.findall(r"[A-Za-z']+", s)
def caps_words(s): return [w for w in words(s) if len(w) >= 2 and w.isupper() and w not in ("OK", "HA")]  # Ha-HA is a Slyte pet phrase
def sentences(s):
    s = re.sub(r"\([^)]*\)", "", s)  # stage directions don't count
    return [x for x in re.split(r"(?<=[.!?…])\s+", s.strip()) if words(x)]
def counted_sentences(s):  # 1–2 word bursts ("Okay.", "Hi!", "Basically.") are Slyte rhythm, not sentences
    return [x for x in sentences(s) if len(words(x)) > 2]

def voice(sp, text, where, stats):
    if sp == "slyte":
        ss = sentences(text)
        for x in ss:
            if len(words(x)) > VOICE_MAX_WORDS: err(where, f"Slyte sentence >{VOICE_MAX_WORDS} words: {x!r}")
        if len(counted_sentences(text)) > 4: err(where, f"Slyte line >4 sentences: {text!r}")
        if len(caps_words(text)) > 1: err(where, f"Slyte line >1 CAPS word: {text!r}")
    elif sp == "twitchel":
        for x in sentences(text):
            if len(words(x)) > VOICE_MAX_WORDS: err(where, f"Purrling sentence >{VOICE_MAX_WORDS} words: {x!r}")
        if len(counted_sentences(text)) > 4: err(where, f"Purrling line >4 sentences: {text!r}")
        if len([w for w in caps_words(text) if w != "AND"]) > 1: err(where, f"Purrling line >1 CAPS word: {text!r}")
        ish = [w for w in re.findall(r"[A-Za-z]{2,}-?ish\b", text) if w.lower() not in ISH_OK]
        if ish: err(where, f"naive voice: -ish word {ish} in: {text!r}")
    elif sp == "cloverkin":   # Wave 6 Cloverkin (Farm): Purrling-style short, bouncy sentences
        for x in sentences(text):
            if len(words(x)) > VOICE_MAX_WORDS: err(where, f"Cloverkin sentence >{VOICE_MAX_WORDS} words: {x!r}")
        if len(counted_sentences(text)) > 4: err(where, f"Cloverkin line >4 sentences: {text!r}")
        if len([w for w in caps_words(text) if w not in ("AND", "HEE-HAW")]) > 1: err(where, f"Cloverkin line >1 CAPS word: {text!r}")
    elif sp == "whimber":
        if caps_words(text): err(where, f"Whimber CAPS word: {text!r}")
        for x in sentences(text):
            if len(words(x)) > VOICE_MAX_WORDS: err(where, f"Whimber sentence >{VOICE_MAX_WORDS} words: {x!r}")
        stats["lines"] += 1; stats["excl"] += text.count("!")

def lint_file(path, seen_ids, dup_pool):
    try: d = json.load(open(path, encoding="utf-8"))
    except Exception as e: return err(path, f"invalid JSON: {e}")
    fn = os.path.basename(path); sp = d.get("species")
    if d.get("version") != 2: err(fn, "version must be 2")
    if sp not in ("shared","slyte","whimber","twitchel","cloverkin"): err(fn, f"bad species {sp!r}")
    for k in ("vars","barks","conversations"):
        if k not in d: err(fn, f"missing top-level {k}")
    stats = {"lines": 0, "excl": 0}
    def echo_line(text, where, act=False, allow=(), owl=False):
        check_hoo(text, where, owl); check_child_weather(text, where); check_self_owl(text, where, sp, owl)
        if act and text == "": return  # P5 act-out only: nothing spoken, the gesture plays
        if not isinstance(text, str) or not text.strip(): return err(where, "empty text")
        check_tokens(text, where); check_banned(text, where, sp, allow); voice(sp, text, where, stats)
        if not words(text): return  # pure beats like "…" are not lines
        dup_pool[re.sub(r"\s+", " ", text.strip().lower())].append(f"{fn}:{where}")
    for key, lines in d.get("barks", {}).items():
        if key not in KNOWN_KEYS and key not in NEW_KEYS and key not in FAREWELL_KEYS and key not in ORIGIN_KEYS and not key.startswith(KEY_PREFIX.get(sp, ())):
            err(fn, f"unknown bark key {key!r}")
        if not isinstance(lines, list) or not lines: err(fn, f"bark {key} must be a non-empty list"); continue
        if all(b.get("cut") for b in lines): err(fn, f"bark {key}: every line is cut")
        for i, b in enumerate(lines):
            w = f"bark {key}[{i}]"
            if b.get("cut"):   # Phase B tombstone: keeps the ids after it stable; dialogue.js D.use drops it at load
                if b != {"text": "", "cut": True}: err(fn, f'{w} a cut line must be exactly {{"text": "", "cut": true}}')
                continue
            extra = set(b) - {"music","text","expr","react","cond","weight","gesture","short","caption","voice","lintAllow","context"}
            bowl = is_owl(b.get("cond")); check_hoo(b.get("short"), w + ".short", bowl); check_hoo(b.get("caption"), w + ".caption", bowl)
            if "roar" in b.get("lintAllow", []) and not is_lion(b.get("cond")): err(fn, f"{w} roar allowed only on a lion line (cond var origin_animal 'lion')")
            if "caption" in b: check_banned(b["caption"], w)
            if b.get("voice", "soft") != "soft": err(fn, f"{w} voice must be 'soft'")
            if extra: err(fn, f"{w} unknown fields {extra}")
            if "music" in b and b["music"] not in MUSIC_TAGS: err(fn, f"{w} unknown music tag {b['music']!r}")
            if isinstance(b.get("text"), str) and TITLE_RE.search(b["text"]) and (not line_bands(b) or line_bands(b) - {"7-8", "9-10"}):
                err(fn, f"{w} tune titles only in 7-8 / 9-10 lines: {b['text']!r}")
            if b.get("expr") not in EXPR: err(fn, f"{w} bad expr {b.get('expr')!r}")
            if "react" in b and b["react"] not in REACT: err(fn, f"{w} bad react {b['react']!r}")
            if "cond" in b: check_cond(b["cond"], f"{fn} {w}")
            echo_line(b.get("text"), w, bool(b.get("gesture")), b.get("lintAllow", []), bowl)
    for c in d.get("conversations", []):
        cid = c.get("id", "?"); w0 = f"conv {cid}"
        if cid in seen_ids: err(fn, f"duplicate conversation id {cid}")
        seen_ids.add(cid)
        if set(c) - CONV_KEYS: warn(fn, f"{w0} unknown fields {set(c)-CONV_KEYS}")
        if c.get("trigger") not in ("idle","first_home","ready"): err(fn, f"{w0} trigger must be idle, first_home or ready")
        if "cond" in c: check_cond(c["cond"], f"{fn} {w0}")
        nodes = c.get("nodes", {})
        callow = c.get("lintAllow", [])
        cowl = is_owl(c.get("cond"))
        if "roar" in callow and not is_lion(c.get("cond")): err(fn, f"{w0} roar allowed only in a lion conversation")
        if c.get("start") not in nodes: err(fn, f"{w0} start node missing"); continue
        edges = defaultdict(set)
        for nid, n in nodes.items():
            w = f"{w0}.{nid}"
            if set(n) - NODE_KEYS: err(fn, f"{w} unknown fields {set(n)-NODE_KEYS}")
            check_hoo(n.get("caption"), w + ".caption", cowl); check_hoo(n.get("memory"), w + ".memory", cowl)
            if "say" in n: echo_line(n["say"], w, bool(n.get("gesture")), callow + n.get("lintAllow", []), cowl)
            elif "branch" not in n: err(fn, f"{w} has neither say nor branch")
            if n.get("expr", "neutral") not in EXPR: err(fn, f"{w} bad expr")
            if "react" in n and n["react"] not in REACT: err(fn, f"{w} bad react")
            if "memory" in n: check_tokens(n["memory"], w); check_banned(n["memory"], w)
            if "choices" in n:
                if not 2 <= len(n["choices"]) <= 4: err(fn, f"{w} needs 2–4 choices")
                if "next" in n: err(fn, f"{w} has both choices and next")
                for j, ch in enumerate(n["choices"]):
                    cw = f"{w}.choice{j}"
                    if set(ch) - CHOICE_KEYS: err(fn, f"{cw} unknown fields {set(ch)-CHOICE_KEYS}")
                    if not ch.get("icon") or not ch.get("label"): err(fn, f"{cw} needs icon and label")
                    check_banned(ch.get("label", ""), cw, sp, callow + ch.get("lintAllow", []))
                    chowl = cowl or is_owl(ch.get("cond"))
                    for fld in ("label", "memory", "caption"): check_hoo(ch.get(fld), f"{cw}.{fld}", chowl)
                    if "reply" in ch: echo_line(ch["reply"], cw, bool(ch.get("gesture")), callow + n.get("lintAllow", []) + ch.get("lintAllow", []), chowl)
                    if ch.get("expr", "neutral") not in EXPR: err(fn, f"{cw} bad expr")
                    if "react" in ch and ch["react"] not in REACT: err(fn, f"{cw} bad react")
                    if "cond" in ch: check_cond(ch["cond"], cw)
                    if "memory" in ch: check_tokens(ch["memory"], cw); check_banned(ch["memory"], cw)
                    if "goto" in ch: edges[nid].add(ch["goto"])
            if "next" in n: edges[nid].add(n["next"])
            for br in n.get("branch", []):
                check_cond(br.get("cond", {}), w); edges[nid].add(br.get("goto"))
        for a, bs in edges.items():
            for b in bs:
                if b not in nodes: err(fn, f"{w0}.{a} points to missing node {b!r}")
        reach, st = set(), [c["start"]]
        while st:
            x = st.pop()
            if x in reach or x not in nodes: continue
            reach.add(x); st.extend(edges[x])
        for nid in nodes:
            if nid not in reach: err(fn, f"{w0}.{nid} unreachable")
        turns = len(reach)
        if turns < 2: warn(fn, f"{w0} has only {turns} node(s)")
    per = d.get("persona") or {}
    for i, x in enumerate(per.get("petPhrases", [])): check_hoo(x, f"{fn} persona.petPhrases[{i}]", False)
    for lk, xs in (per.get("lookPetPhrases") or {}).items():
        for i, x in enumerate(xs): check_hoo(x, f"{fn} persona.lookPetPhrases.{lk}[{i}]", lk == "owl")
    if sp == "whimber" and stats["lines"] and stats["excl"] > stats["lines"] / 20 and not V2_VOICE:
        err(fn, f"Whimber exclamation budget exceeded: {stats['excl']} '!' in {stats['lines']} lines (max 1 per 20)")
    return d

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    root = args[0] if args else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dialogue')
    shared_pool = defaultdict(list); ids = set()
    lint_file(os.path.join(root, "shared.json"), ids, shared_pool)
    shared_bark_keys = set((json.load(open(os.path.join(root, "shared.json"), encoding="utf-8")).get("barks") or {}))
    for sp in [x for x in ("slyte", "whimber", "twitchel", "cloverkin") if os.path.exists(os.path.join(root, f"{x}.json"))]:  # FAMILIES.order
        pool = defaultdict(list, {k: list(v) for k, v in shared_pool.items()})
        spd = lint_file(os.path.join(root, f"{sp}.json"), ids, pool)
        # dialogue.js D.use: species barks REPLACE shared barks with the same key (except time_* pools, which are concatenated),
        # so a shared line under an overridden key is never spoken by this species and cannot duplicate a species line.
        overridden = {k for k in ((spd or {}).get("barks") or {}) if k in shared_bark_keys and k not in ("time_morning", "time_day", "time_evening", "time_night")}
        for text in list(pool):
            pool[text] = [w for w in pool[text] if not (w.startswith("shared.json:bark ") and w[len("shared.json:bark "):].rsplit("[", 1)[0] in overridden)]
        for text, where in pool.items():
            if len(where) > 1 and all(w.startswith("shared.json:bark ui_") for w in where):
                continue   # indexed shared ui_* pools are on-screen button labels / screen copy read by index, not spoken Echo lines
            if len(where) > 1: err(sp, f"duplicate line ×{len(where)}: {text!r} at {where[:4]}")
    for w in warns: print(w)
    for e in errors: print(e)
    print(f"\n{len(errors)} error(s), {len(warns)} warning(s)")
    sys.exit(1 if errors else 0)
if __name__ == "__main__": main()
