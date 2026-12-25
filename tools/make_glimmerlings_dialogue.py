#!/usr/bin/env python3
"""Wave 6C Glimmerlings (Crystal Cavern): dialogue/glimmerlings.json, derived from the reviewed Tidelings pools (same structure, keys,
moods and reading level, ages 5-10 / 7-8 reading) with every sea line rewritten for the crystal cave by hand (REWRITE), new per-animal
lines and chats for the 8 cave looks, and cave food lines. Deterministic; re-run after dialogue/tidelings.json changes, then the lints.
Kid-safe rules kept: no scary dark, no predators, all plant-based foods, no "bond" / "secret song", nothing addressed to grown-ups."""
import copy, json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
src = json.load(open(os.path.join(R, 'dialogue/tidelings.json')))
REWRITE = {
 "A big wave from me, too!": "A big wave from me, too!",
 "A cozy kelp bed, a full tummy and a sleepy song.": "A cozy crystal nest, a full tummy and a sleepy song.",
 "A glowing pearl!": "A glowing gem!",
 "A glowing shell!": "A glowing crystal!",
 "A gold pearl! Sparkle!": "A gold gem! Sparkle!",
 "A golden shell! Lucky us!": "A golden crystal! Lucky us!",
 "A little bump, but the pearl helped. We’re still going.": "A little bump, but the gem helped. We’re still going.",
 "A little bump, but the shell helped. We're still going!": "A little bump, but the crystal helped. We're still going!",
 "A nap? Not yet. My flippers want to splash!": "A nap? Not yet. My toes want to twinkle!",
 "A sea-lettuce wrap! Crunchy outside, yummy inside.": "Glow-mushroom caps! Soft, squishy and yummy.",
 "A tiny crab waved at me! I waved back with a flipper.": "A tiny glowworm waved at me! I waved back with my whole self.",
 "A wave and a little splash. That's my hello.": "A wave and a little twinkle. That's my hello.",
 "A whistle has a different sound from a splashing wave.": "A whistle has a different sound from a tinkly crystal.",
 "Ah, cool water. Just what I needed.": "Ah, cool cave water. Just what I needed.",
 "Bubble clams go whoosh! Let's ride the bubbles.": "Gem springs go boing! Let's bounce along the rail.",
 "Bye again! It's nice to wave twice.": "Bye again! It's nice to wave twice.",
 "Clouds are drifting over my cove. What should I do?": "Little glow motes are drifting through my cave. What should I do?",
 "Coral candy rocks! Crunchy, sweet and very pink.": "Crystal candy! Crunchy, sweet and very sparkly.",
 "Current Glide! Hold to help me swim up.": "Crystal-Rail Dash! Tap to help me bounce.",
 "Current Glide! Hold to swim up. Let go to drift down.": "Crystal-Rail Dash! Tap to bounce. Hold to glide.",
 "Dear {child}, a little crab sat on my head today. I stayed very still. Well, almost. — {name}": "Dear {child}, a little glowworm sat on my nose today. I stayed very still. Well, almost. — {name}",
 "Dear {child}, a sea star waved at me today. I waved back for as long as I could, which was a very long time. — {name}": "Dear {child}, a crystal sang a tiny note today. I sang one back for as long as I could, which was a very long time. — {name}",
 "Did that move? I think it's just a bubble.": "Did that move? I think it's just a glow mote.",
 "Did you spot me? I was hiding as a clump of kelp!": "Did you spot me? I was hiding as a crystal clump!",
 "Every sea sponge added a higher note. We built a song and a tower!": "Every geode added a higher note. We built a song and a tower!",
 "Fog is hiding my lighthouse. How's the sky where you are?": "Fog is hiding the cave door. How's the sky where you are?",
 "Good game! My flippers are still cheering.": "Good game! My toes are still cheering.",
 "Good morning! My whiskers are doing something very silly today.": "Good morning! My sparkles are doing something very silly today.",
 "Good morning! The seagulls beat me to hello.": "Good morning! The cave drips beat me to hello.",
 "Good morning! The sun feels lovely on my whiskers.": "Good morning! The sunbeam feels lovely on my nose.",
 "Ha! I nearly tumbled into the tide pool.": "Ha! I nearly tumbled into the crystal pool.",
 "Happy splash!": "Happy twinkle!",
 "Have a good trip! I'm going to try out new floating spots.": "Have a good trip! I'm going to try out new glowing spots.",
 "Hello! I swam all the way over here.": "Hello! I tiptoed all the way over here.",
 "Hello! My flippers are ready to play. The rest of me might need a minute.": "Hello! My toes are ready to play. The rest of me might need a minute.",
 "Hello, hello! Here's a wave for you.": "Hello, hello! Here's a wave for you.",
 "Help me catch the drifting treats. Move me under them!": "Help me catch the falling treats. Move me under them!",
 "Here's a sea-glass chime for you. It's a keepsake from our time together.": "Here's a crystal chime for you. It's a keepsake from our time together.",
 "Here's a song shell for you. It's a keepsake from our time together.": "Here's a song crystal for you. It's a keepsake from our time together.",
 "Hi! I found a bit of seaweed on my nose. Again.": "Hi! I found a bit of moss on my nose. Again.",
 "Hi! I tried to chase a bubble. We both went in circles.": "Hi! I tried to chase a glow mote. We both went in circles.",
 "Hi! The water is extra sparkly today.": "Hi! The crystals are extra sparkly today.",
 "I can find a pretty shell on any beach.": "I can find a pretty gem in any cave.",
 "I counted three shells and one sea star.": "I counted three crystals and one glowworm.",
 "I found a seashell. It tickled me first.": "I found a little gem. It tickled me first.",
 "I found a shiny piece of sea glass. I'm saving it for later.": "I found a shiny piece of quartz. I'm saving it for later.",
 "I found a shiny pink shell. It's perfect for sharing.": "I found a shiny pink gem. It's perfect for sharing.",
 "I found a soft sandy spot. Want to sit for a bit?": "I found a soft mossy spot. Want to sit for a bit?",
 "I found my little sea-glass chime! It was hiding in the sand.": "I found my little crystal chime! It was hiding in the moss.",
 "I had fun. My flippers are still in game mode.": "I had fun. My toes are still in game mode.",
 "I have a cozy kelp bed, a full tummy and no plans. Lovely.": "I have a cozy crystal nest, a full tummy and no plans. Lovely.",
 "I learned a tide song. It goes la-la-splash!": "I learned a cave song. It goes ting-a-ling-glow!",
 "I sang to the sea-glass mobile. It chimed back!": "I sang to the crystal chime. It rang back!",
 "I think this bubble is challenging me to a game. What should I do?": "I think this glow mote is challenging me to a game. What should I do?",
 "I thought I heard a snack. It was just a bubble.": "I thought I heard a snack. It was just a drip.",
 "I tried to sit on a bubble. The bubble had other plans.": "I tried to sit on a glow mote. The glow mote had other plans.",
 "I was batting this bubble around. It makes a surprisingly good toy.": "I was batting this glow mote around. It makes a surprisingly good toy.",
 "I will watch the drifting clouds from here for a while.": "I will watch the glowing crystals from here for a while.",
 "I'm as happy as a sunny day at the beach.": "I'm as happy as a sunny day in a sparkly cave.",
 "I'm awake! I have sand on my nose.": "I'm awake! I have moss on my nose.",
 "I'm holding a pretend contest for the softest thing in the cove. What's your entry?": "I'm holding a pretend contest for the softest thing in the cave. What's your entry?",
 "I'm listening to the waves. My tummy is listening for lunch.": "I'm listening to the crystal drips. My tummy is listening for lunch.",
 "I'm one of the Tidelings. We're the Echoes of sea animals!": "I'm one of the Glimmerlings. We're the Echoes of cave animals!",
 "I'm wide awake. Even my whiskers are dancing.": "I'm wide awake. Even my sparkles are dancing.",
 "I've decided this tide pool is my office.": "I've decided this crystal nook is my office.",
 "It's a fine day to be a Tideling.": "It's a fine day to be a Glimmerling.",
 "Juicy watermelon! Whoops, a little drip.": "Juicy watermelon! Whoops, a little drip.",
 "La-la! Hello, I'm {name}. I'm one of the Tidelings. Want to explore together?": "La-la! Hello, I'm {name}. I'm one of the Glimmerlings. Want to explore together?",
 "Let's float in the warm water for a bit.": "Let's sit by the glowing pool for a bit.",
 "Look at all this kelp! It sways like a slow dance.": "Look at all these crystals! They shine like a rainbow.",
 "Look at all those stars. They look like tiny pearls.": "Look at all those stars. They look like tiny crystals.",
 "Look, a golden pearl.": "Look, a golden gem.",
 "Look, a shiny gold shell.": "Look, a shiny gold crystal.",
 "Moon-jelly drops are made from sea plants. Wobbly and sweet!": "Gem gumdrops are made from cave berries. Chewy and sweet!",
 "Morning! The tide pool is shiny with sunlight.": "Morning! The crystals are shiny with sunlight.",
 "My flippers say hello too.": "My toes say hello too.",
 "My kelp bed is a fine place for a rest.": "My crystal nest is a fine place for a rest.",
 "My kelp bed is soft and snug. Want to peek inside?": "My crystal nest is soft and snug. Want to peek inside?",
 "My kelp bed smells like sunshine and sea air. Time for a nap.": "My crystal nest smells like soft moss. Time for a nap.",
 "Okay! My flippers are ready.": "Okay! My toes are ready.",
 "Oops! A little tumble in the sand.": "Oops! A little tumble on the rail.",
 "Our sea sponge tower is {n} sponges tall!": "Our geode tower is {n} geodes tall!",
 "Our very first song, made from your music. My flippers are all wiggly!": "Our very first song, made from your music. I'm all sparkly!",
 "Paddle, flop, and snuggle into my kelp bed. Perfect.": "Tiptoe, flop, and snuggle into my crystal nest. Perfect.",
 "Pearl melon is cool and sweet. Perfect on a sunny day.": "Glowmelon is cool and sweet. It even glows a little!",
 "Pop! Bubble berries fizz a little on my tongue.": "Pop! Dewdrop berries are cool and juicy.",
 "Rainbow seaweed chips go crunch! I like the purple ones.": "Rainbow prism chips go crunch! I like the purple ones.",
 "Remember our chat about bubbles? I enjoyed that one.": "Remember our chat about glow motes? I enjoyed that one.",
 "Sea grapes go pop, pop, pop. What a fun snack!": "Moss cakes are soft and fluffy. What a fun snack!",
 "Sea sponges are great for naps and also for bouncing.": "Geodes are great for sitting on and also for stacking.",
 "Seafoam pudding is soft and wobbly. Very silly.": "Moonbeam pudding is soft and wobbly. Very silly.",
 "Slurp! Kelp noodles are long and wiggly. My favorite!": "Crunch! Crystal candy sparkles on my tongue. My favorite!",
 "Snow is falling on my cove. What should I do?": "Snow is falling outside my cave. What should I do?",
 "Snowflakes are drifting past my window. Is it snowing where you are?": "Snowflakes are drifting past the skylight. Is it snowing where you are?",
 "So many shells! I don't know which one to look at first.": "So many gems! I don't know which one to look at first.",
 "Soft clouds are floating over my cove. What's your sky like?": "Soft clouds are floating over the skylight. What's your sky like?",
 "Sparkle! A gold pearl.": "Sparkle! A gold gem.",
 "Splish-splash!": "Twinkle-twinkle!",
 "Splish-splash, happy five! Very nicely done.": "Twinkle-twinkle, happy five! Very nicely done.",
 "Tap a shell, and I’ll step. Or just listen if you like.": "Tap a crystal, and I’ll step. Or just listen if you like.",
 "Tap when the sea sponges line up. Let's build a tower!": "Tap when the geodes line up. Let's build a tower!",
 "Tap! Oh, the bubble floated away. A fine opponent.": "Tap! Oh, the glow mote floated away. A fine opponent.",
 "That clump of kelp was me! I was very convincing.": "That crystal clump was me! I was very convincing.",
 "That one floats up high. My ears just learned something!": "That one floats up high. My ears just learned something!",
 "That seaweed moved. I saw it. Don't worry, I've got it under control.": "That shadow moved. I saw it. Don't worry, I've got it under control.",
 "That sky looks as bright as my favorite pearl.": "That sky looks as bright as my favorite gem.",
 "That thunder is loud! I am staying under cover.": "That thunder is loud! I am staying deep in my cozy cave.",
 "The cove feels cozy when you're here.": "The cave feels cozy when you're here.",
 "The kelp leaves go swish, swish.": "The crystals go ting, ting.",
 "The kelp smells fresh and green today.": "The moss smells fresh and green today.",
 "The lighthouse blinks like a friendly old song.": "The crystals glow like a friendly old song.",
 "The lighthouse is blinking. It's like a big friendly wink.": "The gem lantern is glowing. It's like a big friendly wink.",
 "The open sea looks very inviting. Someday I'll explore what lies beyond it.": "The deep caves look very inviting. Someday I'll explore what lies beyond them.",
 "The pearl helped us past that bump!": "The gem helped us past that bump!",
 "The sea air smells fresh and salty.": "The cave air smells cool and fresh.",
 "The sea breeze tickles my whiskers.": "The cave breeze tickles my nose.",
 "The shell helped us past that bump!": "The crystal helped us past that bump!",
 "The sky is turning pink over the lighthouse.": "The skylight is turning pink.",
 "The stars are out over the cove. They twinkle like tiny pearls.": "The stars are out over the skylight. They twinkle like tiny crystals.",
 "The sun is going down. I'll snuggle into my kelp bed soon.": "The sun is going down. I'll snuggle into my crystal nest soon.",
 "The waves go in and out. I like to count them.": "The cave drips go plink, plink. I like to count them.",
 "There are places to explore and other Tidelings to meet.": "There are places to explore and other Glimmerlings to meet.",
 "They swim in the waves, play and make music together.": "They explore the caves, play and make music together.",
 "This pile of seaweed is surprisingly good for jumping into.": "This pile of moss is surprisingly good for jumping into.",
 "Tidelings have all sorts of sea songs. Mine is one of them!": "Glimmerlings have all sorts of cave songs. Mine is one of them!",
 "Up, up on the bubbles! Wheee!": "Up, up on the gem springs! Wheee!",
 "Wait, a shell! I nearly missed a very important shell.": "Wait, a gem! I nearly missed a very important gem.",
 "Watch this! I can blow a whole stream of bubbles!": "Watch this! I can make my crystals twinkle!",
 "We're at the edge of the tide pool. Look at all that sea!": "We're at the edge of the crystal cave. Look at all those tunnels!",
 "We're stacking sea sponges. Up, up, up!": "We're stacking geodes. Up, up, up!",
 "Welcome home! I found a shell with a tiny pearl inside. Lucky!": "Welcome home! I found a geode with tiny crystals inside. Lucky!",
 "What a nap! I dreamed of kelp noodles.": "What a nap! I dreamed of crystal candy.",
 "When it is time, we can go to the edge of the tide pool.": "When it is time, we can go to the edge of the crystal cave.",
 "When my song is ready, I will take it home to the open sea. We have time to play before then.": "When my song is ready, I will take it home to the deep crystal caves. We have time to play before then.",
 "When the shell glows, you'll know a postcard has arrived.": "When the crystal glows, you'll know a postcard has arrived.",
 "Where did the far end of the sea go? Oh, fog!": "Where did the far end of the cave go? Oh, fog!",
 "Whoosh! A gold shell.": "Boing! A gold crystal.",
 "Whoosh! Bubble clams are bouncy!": "Boing! Gem springs are bouncy!",
 "Whoosh, whoosh! I love bubbles.": "Boing, boing! I love gem springs.",
 "Wide awake and wiggly! What shall we play?": "Wide awake and twinkly! What shall we play?",
 "You found me! I was pretending to be a sea sponge.": "You found me! I was pretending to be a geode.",
 "You found me! I was pretending to be part of the rock. A very wiggly part.": "You found me! I was pretending to be part of the rock. A very sparkly part.",
 "You found my kelp bed! It's the coziest spot in the cove.": "You found my crystal nest! It's the coziest spot in the cave.",
 "Yum! That was a sea-fresh treat.": "Yum! That was a cave-fresh treat.",
 "a wiggle toward the open sea": "a twinkle toward the deep caves",
 "eyes bright, little splash": "eyes bright, little twinkle",
 "gives a happy wiggle": "gives a happy twinkle",
 "glances at the waves and back": "glances at the tunnels and back",
 "little bow, happy eyes, notes drift back": "little bow, happy eyes, notes drift back",
 "little splash": "little twinkle",
 "little splash, then drifts off": "little twinkle, then drifts off",
 "looks at the far waves, then back at you": "looks at the far tunnels, then back at you",
 "looks toward the open sea": "looks toward the deep caves",
 "nose up toward the open sea": "nose up toward the deep caves",
 "paddles onto the path": "tiptoes onto the path",
 "sets a little spiral shell down at your side": "sets a little crystal down at your side",
 "splashes and waves": "twinkles and waves",
 "stops in the shallow water, looks back once, gives a little wave": "stops by the glowing pool, looks back once, gives a little wave",
 "swims to the path, looks back, waits": "tiptoes to the path, looks back, waits",
 "taps a flipper on the sand": "taps a toe on the cave floor",
 "tidelings": "glimmerlings",
 "turns to look at the far waves": "turns to look at the far tunnels",
 "wave": "wave",
 "{n} sea sponges! Our tallest tower yet.": "{n} geodes! Our tallest tower yet."
}
TOPIC_RENAME = {'tidelings_bubble_chase': 'glimmerlings_glowmote_chase', 'tidelings_tune_and_hum': 'glimmerlings_tune_and_hum'}
def T(o, key=None):
    if isinstance(o, str):
        if o in REWRITE: return REWRITE[o]
        if o in TOPIC_RENAME: return TOPIC_RENAME[o]
        return o.replace('tidelings', 'glimmerlings').replace('Tidelings', 'Glimmerlings').replace('Tideling', 'Glimmerling')
    if isinstance(o, list): return [T(x) for x in o]
    if isinstance(o, dict): return {k: T(v, k) for k, v in o.items()}
    return o
d = T(copy.deepcopy(src))
d['species'] = 'glimmerlings'
B = d['barks']
A = lambda a: {'var': {'origin_animal': a}}
LOOK = {
 'glow_axolotl': [("My frilly gills wiggle when I'm happy. Look, they're wiggling now!", 'delighted'), ("I always look like I'm smiling. That's because I usually am!", 'happy'),
                  ("I glow a little pink in the dark. It's my night-light.", 'happy'), ("A slow swim in the crystal pool is my favorite thing.", 'sleepy')],
 'crystal_bat': [("I hang upside down to think. Everything looks silly that way!", 'delighted'), ("My big ears can hear a tiny drip across the whole cave.", 'happy'),
                 ("I flap my wings and say hello. Flap, flap!", 'delighted'), ("I like fruit best. Berries are my favorite snack.", 'happy')],
 'gem_gecko': [("My sticky toes can climb right up the crystal walls!", 'delighted'), ("I have a row of tiny gems down my back. Can you count them?", 'happy'),
               ("I lick my eye to keep it clean. It's a gecko thing!", 'giggling'), ("A warm rock in the sunbeam is a perfect spot for me.", 'happy')],
 'crystal_hedgehog': [("My spines look like little crystals, but I'm a soft friend.", 'happy'), ("When I feel shy, I curl into a sparkly ball.", 'shy'),
                      ("Sniff, sniff! My nose finds the best snacks.", 'delighted'), ("I like to roll around in the soft moss.", 'happy')],
 'quartz_mole': [("I dig tunnels with my big pink paws. Dig, dig, dig!", 'delighted'), ("I can't see very far, but my nose knows the way.", 'happy'),
                 ("My crystal hat helps me find sparkly spots.", 'happy'), ("Digging makes me sleepy. Time for a little nap.", 'sleepy')],
 'glow_beetle': [("My tail lights up like a little lantern. Blink, blink!", 'delighted'), ("I buzz around the cave to light the way for friends.", 'happy'),
                 ("My round shell has tiny golden dots. Do you like them?", 'happy'), ("I can fly, but walking is nice too.", 'happy')],
 'opal_snail': [("I go slow and steady. There's no rush in a cozy cave.", 'happy'), ("My shell shines like a rainbow. It's my little house.", 'delighted'),
                ("I leave a sparkly trail wherever I go.", 'happy'), ("A slow day is a happy day.", 'sleepy')],
 'lumen_moth': [("My fuzzy wings glow softly. I'm a little night-light.", 'happy'), ("I love to flutter near the gem lanterns.", 'delighted'),
                ("My fluffy antennae can smell flowers from far away.", 'happy'), ("I'm very fluffy. Would you like a gentle wing hug?", 'happy')],
}
for k in [k for k in B if k.startswith('look_') and k not in ('look_back', 'look_tap', 'look_sing')]: del B[k]
for a, ls in LOOK.items(): B['look_' + a] = [{'text': t, 'expr': e, 'cond': A(a)} for t, e in ls]
for old, new in (('talent_Bubble Blower', 'talent_Crystal Glow'), ('talent_Shell Finder', 'talent_Gem Finder'), ('talent_Tide Song', 'talent_Cavern Song'), ('found_kelpbed', 'found_gemnest')):
    B[new] = B.pop(old)
B['talent_Crystal Glow'][0]['text'] = 'Watch this! I can make my crystals glow and twinkle!'
B['talent_Gem Finder'][0]['text'] = 'I can find a pretty gem in any cave.'
B['talent_Cavern Song'][0]['text'] = 'I learned a cave song. It goes ting-a-ling-glow!'
B['found_gemnest'] = [{'text': "You found my crystal nest! It's the coziest spot in the cave.", 'expr': 'happy'}, {'text': 'My crystal nest is soft and mossy. Want to peek inside?', 'expr': 'happy'}]
B['run_boing'] = [{'text': 'Boing! Gem springs are bouncy!', 'expr': 'delighted'}, {'text': 'Up, up on the crystal ledges! Wheee!', 'expr': 'delighted'}, {'text': 'Ting, ting! I love the ringing ledges.', 'expr': 'delighted'}]
FOODS = json.load(open(os.path.join(R, 'families/glimmerlings.json')))['profile']['foods']
CAVE_FOOD_LINES = {
 'crystal_candy': 'Crunch! Crystal candy sparkles on my tongue. My favorite!', 'glowshroom_caps': 'Glow-mushroom caps! Soft, squishy and yummy.',
 'dewdrop_berries': 'Pop! Dewdrop berries are cool and juicy.', 'moss_cakes': 'Moss cakes are soft and fluffy. What a fun snack!',
 'stardust_sprinkles': 'Stardust sprinkles make everything sparkle. Yum!', 'moonbeam_pudding': 'Moonbeam pudding is soft and wobbly. Very silly.',
 'glowmelon': 'Glowmelon is cool and sweet. It even glows a little!', 'gem_gumdrops': 'Gem gumdrops are made from cave berries. Chewy and sweet!',
 'honey_rock_crackers': 'Honey rock crackers go crunch! They only look like rocks.', 'prism_chips': 'Rainbow prism chips go crunch! I like the purple ones.',
}
for k, t in CAVE_FOOD_LINES.items(): B['food_' + k] = [{'text': t, 'expr': 'delighted'}]
for k in [k for k in B if k.startswith('food_') and k != 'food_decline']:
    if k[5:] not in FOODS: del B[k]
CH = lambda i, l, g: {'icon': i, 'label': l, 'goto': g}
def convo(cid, topic, cond, a_say, choices, replies, expr='curious'):
    n = {'a': {'say': a_say, 'expr': expr, 'choices': [CH(i, l, 'b%d' % k) for k, (i, l) in enumerate(choices)]}}
    for k, r in enumerate(replies): n['b%d' % k] = {'say': r, 'expr': 'happy'}
    c = {'id': cid, 'topic': topic, 'trigger': 'idle'}
    if cond: c['cond'] = cond
    c['start'] = 'a'; c['nodes'] = n; return c
NEW = [
 convo('echo2.glimmerlings.glow_axolotl.gill_wiggle', 'glimmerlings_glow_axolotl_gill_wiggle', A('glow_axolotl'), "My gills wiggle when I'm happy. What should make them wiggle next?",
       [('\U0001F3B5', 'A happy song'), ('\U0001F367', 'A yummy snack'), ('\U0001F917', 'A big hug')],
       ["La-la-la! Look, wiggle, wiggle!", "Crunch! Crystal candy makes them wiggle the most.", "A hug! My gills are wiggling so fast now!"]),
 convo('echo2.glimmerlings.crystal_bat.upside_down', 'glimmerlings_crystal_bat_upside_down', A('crystal_bat'), "I'm hanging upside down. What does the cave look like to you?",
       [('\U0001F643', 'Upside down!'), ('\U0001F308', 'All sparkly'), ('\U0001F634', 'Cozy and sleepy')],
       ["Upside down! The floor is the sky and the sky is the floor.", "All sparkly! The crystals look like a rainbow from up here.", "Cozy and sleepy. Bats nap like this, you know."]),
 convo('echo2.glimmerlings.gem_gecko.wall_climb', 'glimmerlings_gem_gecko_wall_climb', A('gem_gecko'), "My sticky toes can climb the crystal wall. How high should I go?",
       [('\U0001F45F', 'Just a little'), ('\U0001F48E', 'To the big crystal'), ('\u2600\uFE0F', 'Up to the sunbeam')],
       ["Just a little. Step, step. Safe and sound!", "To the big crystal! It's cool and shiny up here.", "Up to the sunbeam! Ahh, warm toes."]),
 convo('echo2.glimmerlings.crystal_hedgehog.curl_up', 'glimmerlings_crystal_hedgehog_curl_up', A('crystal_hedgehog'), "When I feel shy, I curl into a sparkly ball. Can you guess what helps me uncurl?",
       [('\U0001F3B6', 'A soft song'), ('\U0001F44B', 'A little wave'), ('\U0001F34E', 'A tasty snack')],
       ["A soft song. La-la... here I come!", "A wave! Hello! I feel brave now.", "A snack! My nose pops out first. Sniff, sniff!"], 'shy'),
 convo('echo2.glimmerlings.quartz_mole.tunnel_dig', 'glimmerlings_quartz_mole_tunnel_dig', A('quartz_mole'), "I'm digging a new tunnel. Where should it go?",
       [('\U0001F48E', 'To a gem'), ('\U0001F344', 'To the mushrooms'), ('\U0001F3E0', 'Back to the nest')],
       ["To a gem! Dig, dig... found a shiny purple one!", "To the glow-mushrooms! They light up the whole tunnel.", "Back to the nest. Digging is sleepy work."]),
 convo('echo2.glimmerlings.glow_beetle.light_show', 'glimmerlings_glow_beetle_light_show', A('glow_beetle'), "I can make a light show with my lantern tail. What kind should I make?",
       [('\u2728', 'Blinky'), ('\U0001F308', 'Rainbow'), ('\U0001F319', 'Soft and sleepy')],
       ["Blink, blink, blink! Like tiny stars.", "A rainbow glow! Well, mostly yellow. But very happy.", "A soft, slow glow. Just right for bedtime."]),
 convo('echo2.glimmerlings.opal_snail.slow_trip', 'glimmerlings_opal_snail_slow_trip', A('opal_snail'), "I'm going on a slow trip across the cave. Want to come?",
       [('\U0001F40C', 'Yes, slowly!'), ('\U0001F4A7', 'To the pool'), ('\U0001F48E', 'To the crystals')],
       ["Slowly, slowly. We'll get there by snack time.", "To the pool! I'll watch the ripples shine.", "To the crystals! My shell will shine like a rainbow."]),
 convo('echo2.glimmerlings.lumen_moth.lantern_dance', 'glimmerlings_lumen_moth_lantern_dance', A('lumen_moth'), "I love to flutter near the gem lanterns. Which dance should I do?",
       [('\U0001F300', 'A twirl'), ('\U0001F98B', 'A flutter'), ('\U0001F31F', 'A sparkle dance')],
       ["Twirl, twirl! Round the lantern I go.", "Flutter, flutter! My fuzzy wings feel so light.", "A sparkle dance! Little glints float all around me."]),
 convo('echo2.glimmerlings.ledge_bounce', 'glimmerlings_ledge_bounce', {'bondMin': 70}, "The crystal ledges ring when I land. Pick a sound for me to try!",
       [('\U0001F514', 'A high ting'), ('\U0001F3B5', 'A middle ting'), ('\U0001F4A4', 'A low bong')],
       ["Ting! A high, sparkly note.", "Ting-tong! Right in the middle. Just right.", "Bong... That one sounds like a sleepy bell."]),
 convo('echo2.glimmerlings.crystal_count', 'glimmerlings_crystal_count', None, "Let's count the crystals on the wall. Ready?",
       [('1\uFE0F\u20E3', 'One'), ('3\uFE0F\u20E3', 'Three'), ('\U0001F522', 'Lots!')],
       ["One big, shiny crystal. That's a good one.", "One, two, three. A happy little sparkle.", "Lots and lots! They never stop shining."]),
 convo('echo2.glimmerlings.cave_band', 'glimmerlings_cave_band', {'bondMin': 210}, "Let's make a cave band! What should I play?",
       [('\U0001F514', 'The crystal bells'), ('\U0001FA98', 'The drip drum'), ('\U0001F3B5', 'The glass harp')],
       ["Ting, ting! The crystal bells sparkle.", "Plink, plonk! The drip drum keeps the beat.", "Strum, shimmer! The glass harp sounds like starlight."]),
]
d['conversations'] = d['conversations'][:21] + NEW
TG = d['topicGroups']
for g in TG: TG[g] = [x for x in TG[g] if not re.match(r'glimmerlings_(sea_otter|seal|dolphin|sea_turtle|penguin|octopus|seahorse|hermit_crab|bubble_bounce|shell_count|tide_band)', x)]
TG['discovery'] += ['glimmerlings_crystal_count', 'glimmerlings_quartz_mole_tunnel_dig', 'glimmerlings_opal_snail_slow_trip']
TG['pretend'] += ['glimmerlings_crystal_bat_upside_down', 'glimmerlings_crystal_hedgehog_curl_up']
TG['humor'] += ['glimmerlings_ledge_bounce', 'glimmerlings_glow_axolotl_gill_wiggle', 'glimmerlings_gem_gecko_wall_climb']
TG['music'] += ['glimmerlings_cave_band', 'glimmerlings_glow_beetle_light_show', 'glimmerlings_lumen_moth_lantern_dance']
json.dump(d, open(os.path.join(R, 'dialogue/glimmerlings.json'), 'w'), indent=1, ensure_ascii=False)
strs = []
def walk(o, p=''):
    if isinstance(o, str): strs.append((p, o))
    elif isinstance(o, list): [walk(x, p + '[%d]' % i) for i, x in enumerate(o)]
    elif isinstance(o, dict): [walk(v, p + '/' + k) for k, v in o.items()]
walk(d)
SEA = re.compile(r"\b(sea\w*|ocean\w*|tide\w*|tidelings?|beach\w*|sand\w*|shell\w*|kelp\w*|flipper\w*|swim\w*|swam|splash\w*|bubble\w*|coral\w*|pearl\w*|cove\w*|lighthouse\w*|fish\w*|crab\w*|seagull\w*|whisker\w*|paddl\w*|lagoon\w*|reef\w*|otter\w*|seal\w*|dolphin\w*|turtle\w*|penguin\w*|octopus\w*|seahorse\w*|sponge\w*|clam\w*|current\w*|salty|pier\w*|surf\w*|farm\w*|barn\w*|hay|clover\w*|meadow\w*|hoof|hooves)\b", re.I)
left = [(p, s) for p, s in strs if SEA.search(s) and not re.search(r'/(id|topic)$', p)]
bad = [(p, s) for p, s in strs if re.search(r'\bbond\b|secret song|undefined', s, re.I) and not re.search(r'/(cond|id|topic)', p)]
print('strings', len(strs), 'sea-left', len(left), 'bad', len(bad))
for p, s in left: print('  LEFT', p[-50:], '|', s)
for p, s in bad: print('  BAD', p[-50:], '|', s)
