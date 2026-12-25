#!/usr/bin/env python3
"""Wave 6B Tidelings (Ocean): dialogue/tidelings.json, derived from the reviewed Cloverkin pools (same structure, keys, moods and
reading level, ages 7-8) with every farm line rewritten for the sea by hand (REWRITE), new per-animal lines and chats for the 8
ocean looks, and ocean food lines. Deterministic; re-run after dialogue/cloverkin.json changes, then run the dialogue lints.
Kid-safe rules kept: no predators, never fish or shellfish as food, the hermit crab's shell is its home, no "bond" / "secret song",
nothing addressed to grown-ups."""
import copy, json, os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
src = json.load(open(os.path.join(R, 'dialogue/cloverkin.json')))
REWRITE = {
 "Hello! I hopped all the way over here.": "Hello! I swam all the way over here.",
 "Hi! The clover is extra green today.": "Hi! The water is extra sparkly today.",
 "Hi! I found a hay piece in my ear. Again.": "Hi! I found a bit of seaweed on my nose. Again.",
 "Hello! My tail's ready to play. The rest of me might need a minute.": "Hello! My flippers are ready to play. The rest of me might need a minute.",
 "Look at all those stars. I wish they were little bells.": "Look at all those stars. They look like tiny pearls.",
 "Hi! I tried to catch my tail. We both got dizzy.": "Hi! I tried to chase a bubble. We both went in circles.",
 "La-la! Hello, I'm {name}. I'm one of the Cloverkin. Want to explore together?": "La-la! Hello, I'm {name}. I'm one of the Tidelings. Want to explore together?",
 "Yum! That was a farm-fresh treat.": "Yum! That was a sea-fresh treat.",
 "Let's sit in the soft grass for a bit.": "Let's float in the warm water for a bit.",
 "Hop, flop, and snuggle into the hay. Perfect.": "Paddle, flop, and snuggle into my kelp bed. Perfect.",
 "The hay nest smells like sunshine. Time for a nap.": "My kelp bed smells like sunshine and sea air. Time for a nap.",
 "A cozy nest, a full tummy and a sleepy song.": "A cozy kelp bed, a full tummy and a sleepy song.",
 "A nap? Not yet. My hooves want to hop!": "A nap? Not yet. My flippers want to splash!",
 "I'm wide awake. Even my ears are dancing.": "I'm wide awake. Even my whiskers are dancing.",
 "Good game! My tail is still cheering.": "Good game! My flippers are still cheering.",
 "Good morning! The rooster beat me to hello.": "Good morning! The seagulls beat me to hello.",
 "Morning! The meadow is shiny with dew.": "Morning! The tide pool is shiny with sunlight.",
 "Good morning! My fur is doing something very silly today.": "Good morning! My whiskers are doing something very silly today.",
 "The sky is turning pink over the barn.": "The sky is turning pink over the lighthouse.",
 "The stars are out over the farm. They twinkle like tiny bells.": "The stars are out over the cove. They twinkle like tiny pearls.",
 "The windmill goes round and round. I like to count the turns.": "The waves go in and out. I like to count them.",
 "I found a four-leaf clover. I'm saving it for later.": "I found a shiny piece of sea glass. I'm saving it for later.",
 "Hay is great for naps and also for jumping.": "Sea sponges are great for naps and also for bouncing.",
 "The barn door creaks like a funny old song.": "The lighthouse blinks like a friendly old song.",
 "Apple blossoms smell like spring.": "The sea air smells fresh and salty.",
 "That leaf moved. I saw it. Don't worry, I've got it under control.": "That seaweed moved. I saw it. Don't worry, I've got it under control.",
 "I tried to sit on my tail. My tail had other plans.": "I tried to sit on a bubble. The bubble had other plans.",
 "I thought I heard a snack. It was just a leaf.": "I thought I heard a snack. It was just a bubble.",
 "A butterfly landed on me! I tried to be a flower.": "A tiny crab waved at me! I waved back with a flipper.",
 "I've decided this patch of grass is my office.": "I've decided this tide pool is my office.",
 "One ear is listening to the birds. The other is waiting for lunch.": "I'm listening to the waves. My tummy is listening for lunch.",
 "I found a leaf. It tickled me first.": "I found a seashell. It tickled me first.",
 "Wait, a leaf! I nearly missed a very important leaf.": "Wait, a shell! I nearly missed a very important shell.",
 "Did that move? I think it's just my tail.": "Did that move? I think it's just a bubble.",
 "Ha! I nearly tumbled into the hay.": "Ha! I nearly tumbled into the tide pool.",
 "Okay! My hooves are ready.": "Okay! My flippers are ready.",
 "I was batting this leaf around. It makes a surprisingly good toy.": "I was batting this bubble around. It makes a surprisingly good toy.",
 "I found my little cowbell! It was hiding in the hay.": "I found my little sea-glass chime! It was hiding in the sand.",
 "Good morning! The sun feels lovely on my ears.": "Good morning! The sun feels lovely on my whiskers.",
 "I found a soft hay spot. Want to sit for a bit?": "I found a soft sandy spot. Want to sit for a bit?",
 "I found a comfortable spot by the tree. Want to sit for a bit?": "I found a comfortable spot by the rocks. Want to sit for a bit?",
 "The sun is going down. I'll snuggle into my hay nest soon.": "The sun is going down. I'll snuggle into my kelp bed soon.",
 "Look at all these apple trees! It smells so sweet here.": "Look at all this kelp! It sways like a slow dance.",
 "You found me! I was pretending to be a hay bale.": "You found me! I was pretending to be a sea sponge.",
 "You found me! I was pretending to be part of the log. A very furry part.": "You found me! I was pretending to be part of the rock. A very wiggly part.",
 "This pile of leaves is surprisingly good for jumping into.": "This pile of seaweed is surprisingly good for jumping into.",
 "So many flowers! I don't know which one to sniff first.": "So many shells! I don't know which one to look at first.",
 "nose up toward the meadow edge": "nose up toward the open sea",
 "one ear turns to the far grass": "turns to look at the far waves",
 "looks toward the meadow edge": "looks toward the open sea",
 "ears flick to the edge and back": "glances at the waves and back",
 "taps a hoof on the ground": "taps a flipper on the sand",
 "looks at the far grass, then back at you": "looks at the far waves, then back at you",
 "The meadow looks very inviting. Someday I'll explore what lies beyond it.": "The open sea looks very inviting. Someday I'll explore what lies beyond it.",
 "trots to the path, looks back, waits": "swims to the path, looks back, waits",
 "trots onto the path": "paddles onto the path",
 "We're at the edge of the clover meadow. Look at all that space!": "We're at the edge of the tide pool. Look at all that sea!",
 "stops, ears up": "stops, eyes wide",
 "Here's a song clover for you. It's a keepsake from our time together.": "Here's a song shell for you. It's a keepsake from our time together.",
 "sets a little four-leaf clover down at your side": "sets a little spiral shell down at your side",
 "When the clover glows, you'll know a postcard has arrived.": "When the shell glows, you'll know a postcard has arrived.",
 "Here's a cowbell for you. It's a keepsake from our time together.": "Here's a sea-glass chime for you. It's a keepsake from our time together.",
 "sets a little bell down at your side": "sets a little chime down at your side",
 "When the bell jingles, you'll know a postcard has arrived.": "When the chime tinkles, you'll know a postcard has arrived.",
 "stops in the tall grass, looks back once, tail curls up": "stops in the shallow water, looks back once, gives a little wave",
 "hops and waves": "splashes and waves",
 "Meadow Dash! Tap to hop. Tap again for a clover hop!": "Current Glide! Hold to swim up. Let go to drift down.",
 "Hay bales go boing! Let's bounce along.": "Bubble clams go whoosh! Let's ride the bubbles.",
 "Meadow Dash! Tap to help me jump.": "Current Glide! Hold to help me swim up.",
 "Oops! A little tumble in the grass.": "Oops! A little tumble in the sand.",
 "A golden clover! Lucky us!": "A golden shell! Lucky us!",
 "Look, a shiny gold clover.": "Look, a shiny gold shell.",
 "A gold bell! Jingle!": "A gold pearl! Sparkle!",
 "Look, a golden bell.": "Look, a golden pearl.",
 "The clover helped us past that bump!": "The shell helped us past that bump!",
 "A little bump, but the clover helped. We're still going!": "A little bump, but the shell helped. We're still going!",
 "The bell helped us past that bump!": "The pearl helped us past that bump!",
 "A little bump, but the bell helped. We\u2019re still going.": "A little bump, but the pearl helped. We\u2019re still going.",
 "A glowing clover!": "A glowing shell!",
 "Boing! A gold clover.": "Whoosh! A gold shell.",
 "A glowing bell!": "A glowing pearl!",
 "Jingle! A gold bell.": "Sparkle! A gold pearl.",
 "I have a cozy nest, a full tummy and no plans. Lovely.": "I have a cozy kelp bed, a full tummy and no plans. Lovely.",
 "I'm as happy as a sunny day in the meadow.": "I'm as happy as a sunny day at the beach.",
 "It's a fine day to be a Cloverkin.": "It's a fine day to be a Tideling.",
 "I had fun. My tail is still in game mode.": "I had fun. My flippers are still in game mode.",
 "I'm awake! I have hay in my ears.": "I'm awake! I have sand on my nose.",
 "What a nap! I dreamed of clover pancakes.": "What a nap! I dreamed of kelp noodles.",
 "ears up, little hop": "eyes bright, little splash",
 "tail curls up": "gives a happy wiggle",
 "little hop": "little splash",
 "note-form, ears up, two happy notes": "note-form, eyes bright, two happy notes",
 "little hop, then drifts off": "little splash, then drifts off",
 "tail swish toward the meadow": "a wiggle toward the open sea",
 "Help me catch the falling apples. Move me under them!": "Help me catch the drifting treats. Move me under them!",
 "Apples are dropping. Catch them in the basket!": "Treats are sinking slowly. Let's catch them!",
 "Tap when the hay bales line up. Let's build a tower!": "Tap when the sea sponges line up. Let's build a tower!",
 "We're stacking hay bales. Up, up, up!": "We're stacking sea sponges. Up, up, up!",
 "Our hay bale tower is {n} bales tall!": "Our sea sponge tower is {n} sponges tall!",
 "{n} hay bales! Our tallest tower yet.": "{n} sea sponges! Our tallest tower yet.",
 "Snuggle received! My tail is curled up all cozy now.": "Snuggle received! I'm curled up all cozy now.",
 "Dear {child}, a butterfly sat on my ear today. I stayed very still. Well, almost. \u2014 {name}": "Dear {child}, a little crab sat on my head today. I stayed very still. Well, almost. \u2014 {name}",
 "Dear {child}, a butterfly landed on my tail today. I stayed still for as long as I could, which was not very long. \u2014 {name}": "Dear {child}, a sea star waved at me today. I waved back for as long as I could, which was a very long time. \u2014 {name}",
 "Have a good trip! I'm going to try out new hay spots.": "Have a good trip! I'm going to try out new floating spots.",
 "Welcome home! I found a clover with four leaves. Lucky!": "Welcome home! I found a shell with a tiny pearl inside. Lucky!",
 "A wave and a little hop. That's my hello.": "A wave and a little splash. That's my hello.",
 "My tail says hello too.": "My flippers say hello too.",
 "Ah, behind the ears. That's the spot.": "Ah, right on top of my head. That's the spot.",
 "Clip-clop, happy five! Very nicely done.": "Splish-splash, happy five! Very nicely done.",
 "That carrot was me! I was very convincing.": "That clump of kelp was me! I was very convincing.",
 "Tap a flower, and I\u2019ll step. Or just listen if you like.": "Tap a shell, and I\u2019ll step. Or just listen if you like.",
 "My hay nest is a fine place for a rest.": "My kelp bed is a fine place for a rest.",
 "I sang to the cowbell. It rang back!": "I sang to the sea-glass mobile. It chimed back!",
 "The barn feels cozy when you're here.": "The cove feels cozy when you're here.",
 "The apple trees smell so sweet today.": "The kelp smells fresh and green today.",
 "I found a shiny red apple. It's perfect for sharing.": "I found a shiny pink shell. It's perfect for sharing.",
 "The orchard leaves go swish, swish.": "The kelp leaves go swish, swish.",
 "The windmill is spinning. It's like a big pinwheel.": "The lighthouse is blinking. It's like a big friendly wink.",
 "I counted three daisies and one bumblebee.": "I counted three shells and one sea star.",
 "The pasture grass tickles my ears.": "The sea breeze tickles my whiskers.",
 "That sky looks as bright as my favorite bell.": "That sky looks as bright as my favorite pearl.",
 "Soft clouds are floating over my meadow. What's your sky like?": "Soft clouds are floating over my cove. What's your sky like?",
 "Where did the far end of the meadow go? Oh, fog!": "Where did the far end of the sea go? Oh, fog!",
 "Fog is hiding my meadow flowers. How's the sky where you are?": "Fog is hiding my lighthouse. How's the sky where you are?",
 "Our very first song, made from your music. My tail is all fluffy!": "Our very first song, made from your music. My flippers are all wiggly!",
 "A bell and a drum can make very different kinds of sounds.": "A chime and a drum can make very different kinds of sounds.",
 "A whistle has a different sound from a rustling leaf.": "A whistle has a different sound from a splashing wave.",
 "Every hay bale added a higher note. We built a song and a tower!": "Every sea sponge added a higher note. We built a song and a tower!",
 "Did you spot me? I was hiding as a hay bale!": "Did you spot me? I was hiding as a clump of kelp!",
 "I'm one of the Cloverkin. We're the Echoes of farm animals!": "I'm one of the Tidelings. We're the Echoes of sea animals!",
 "Cloverkin have all sorts of farm songs. Mine is one of them!": "Tidelings have all sorts of sea songs. Mine is one of them!",
 "When my song is ready, I will take it home to the wild meadows. We have time to play before then.": "When my song is ready, I will take it home to the open sea. We have time to play before then.",
 "I'm holding a pretend contest for the softest thing in the meadow. What's your entry?": "I'm holding a pretend contest for the softest thing in the cove. What's your entry?",
 "I think this leaf is challenging me to a game. What should I do?": "I think this bubble is challenging me to a game. What should I do?",
 "Tap! Oh, the leaf has moved. A fine opponent.": "Tap! Oh, the bubble floated away. A fine opponent.",
 "When it is time, we can go to the edge of the meadow.": "When it is time, we can go to the edge of the tide pool.",
 "There are places to explore and other Cloverkin to meet.": "There are places to explore and other Tidelings to meet.",
 "They hop in the clover, play and make music together.": "They swim in the waves, play and make music together.",
 "Clouds are drifting over my meadow. What should I do?": "Clouds are drifting over my cove. What should I do?",
 "Snow is falling in my meadow. What should I do?": "Snow is falling on my cove. What should I do?",
 "Clip-clop!": "Splish-splash!", "Hop, hop!": "Bloop, bloop!", "Happy hop!": "Happy splash!", "woolly-soft": "silky-soft",
}
TOPIC_RENAME = {'cloverkin_pounce_leaf': 'tidelings_bubble_chase', 'cloverkin_tune_and_purr': 'tidelings_tune_and_hum'}
def T(o, key=None):
    if isinstance(o, str):
        if o in REWRITE: return REWRITE[o]
        if o in TOPIC_RENAME: return TOPIC_RENAME[o]
        return o.replace('cloverkin', 'tidelings').replace('Cloverkin', 'Tidelings')
    if isinstance(o, list): return [T(x) for x in o]
    if isinstance(o, dict): return {k: T(v, k) for k, v in o.items()}
    return o
d = T(copy.deepcopy(src))
d['species'] = 'tidelings'
B = d['barks']
A = lambda a: {'var': {'origin_animal': a}}
LOOK = {
 'sea_otter': [("I keep my favorite shell in a pocket of fur. Want to see?", 'happy'), ("I float on my back. It's the comfiest way to eat a snack.", 'delighted'),
               ("Sharing a snack makes it taste twice as good.", 'happy'), ("Splash! That's my happy hello.", 'delighted')],
 'seal': [("I'm a champion floater. Watch me nap on the waves!", 'happy'), ("Arf-la-la! I sing the loudest song in the cove.", 'delighted'),
          ("My whiskers can feel the tiniest ripples.", 'happy'), ("A sunny rock is the best place for a nap.", 'sleepy')],
 'dolphin': [("Splash-hurray! That means hello!", 'delighted'), ("I can jump right out of the water. Watch me go!", 'delighted'),
             ("I click and whistle to talk to my friends.", 'happy'), ("A big wave makes a great slide.", 'happy')],
 'sea_turtle': [("I swim slow and steady. There's no rush in the sea.", 'happy'), ("Long ago, I swam all the way past the lighthouse. What a trip!", 'happy'),
                ("My shell is my cozy home wherever I go.", 'happy'), ("A slow swim is a happy swim.", 'sleepy')],
 'penguin': [("Do you like my bow tie? I wear it every day.", 'delighted'), ("I waddle very carefully. One foot, then the other.", 'happy'),
             ("On land I waddle, but in the water I zoom!", 'delighted'), ("A penguin always stands up straight and proud.", 'happy')],
 'octopus': [("I have eight arms. That's eight high fives!", 'delighted'), ("When I feel shy, I blush pink all over.", 'shy'),
             ("I like to make little crafts out of shells.", 'happy'), ("I can squeeze into the tiniest tide pool cave.", 'happy')],
 'seahorse': [("Thank you kindly! A seahorse always says please and thank you.", 'happy'), ("I love to twirl. Round and round I go!", 'delighted'),
              ("Seahorses like to dance in pairs. Will you twirl with me?", 'happy'), ("I hold on to the seagrass with my curly tail.", 'happy')],
 'hermit_crab': [("Tap, tap, tap! I drum on my shell to say hello.", 'delighted'), ("I was shy at first. Now I'm brave!", 'happy'),
                 ("My shell is my home. I carry it everywhere.", 'happy'), ("I walk on my tiptoes, very gently. I never pinch.", 'happy')],
}
for k in [k for k in B if k.startswith('look_') and k not in ('look_back', 'look_tap', 'look_sing')]: del B[k]
for a, ls in LOOK.items(): B['look_' + a] = [{'text': t, 'expr': e, 'cond': A(a)} for t, e in ls]
for old, new in (('talent_Happy Hop', 'talent_Bubble Blower'), ('talent_Clover Finder', 'talent_Shell Finder'), ('talent_Barn Song', 'talent_Tide Song'), ('found_haynest', 'found_kelpbed')):
    B[new] = B.pop(old)
B['talent_Bubble Blower'][0]['text'] = 'Watch this! I can blow a whole stream of bubbles!'
B['talent_Shell Finder'][0]['text'] = 'I can find a pretty shell on any beach.'
B['talent_Tide Song'][0]['text'] = 'I learned a tide song. It goes la-la-splash!'
B['found_kelpbed'] = [{'text': "You found my kelp bed! It's the coziest spot in the cove.", 'expr': 'happy'}, {'text': 'My kelp bed is soft and snug. Want to peek inside?', 'expr': 'happy'}]
B['run_boing'] = [{'text': 'Whoosh! Bubble clams are bouncy!', 'expr': 'delighted'}, {'text': 'Up, up on the bubbles! Wheee!', 'expr': 'delighted'}, {'text': 'Whoosh, whoosh! I love bubbles.', 'expr': 'delighted'}]
FOODS = json.load(open(os.path.join(R, 'families/tidelings.json')))['profile']['foods'] if os.path.exists(os.path.join(R, 'families/tidelings.json')) else None
OCEAN_FOOD_LINES = {
 'kelp_noodles': 'Slurp! Kelp noodles are long and wiggly. My favorite!', 'bubble_berries': 'Pop! Bubble berries fizz a little on my tongue.',
 'sea_grapes': 'Sea grapes go pop, pop, pop. What a fun snack!', 'sea_lettuce_wraps': 'A sea-lettuce wrap! Crunchy outside, yummy inside.',
 'plankton_sprinkles': 'Plankton sprinkles make everything sparkle. Yum!', 'seafoam_pudding': 'Seafoam pudding is soft and wobbly. Very silly.',
 'pearl_melon': 'Pearl melon is cool and sweet. Perfect on a sunny day.', 'coral_candy': 'Coral candy rocks! Crunchy, sweet and very pink.',
 'moon_jelly_drops': 'Moon-jelly drops are made from sea plants. Wobbly and sweet!', 'seaweed_chips': 'Rainbow seaweed chips go crunch! I like the purple ones.',
}
for k, t in OCEAN_FOOD_LINES.items(): B['food_' + k] = [{'text': t, 'expr': 'delighted'}]
for k in [k for k in B if k.startswith('food_') and k != 'food_decline']:
    if k == 'food_smoked_fish' or (FOODS is not None and k[5:] not in FOODS): del B[k]
CH = lambda i, l, g: {'icon': i, 'label': l, 'goto': g}
def convo(cid, topic, cond, a_say, choices, replies, expr='curious'):
    n = {'a': {'say': a_say, 'expr': expr, 'choices': [CH(i, l, 'b%d' % k) for k, (i, l) in enumerate(choices)]}}
    for k, r in enumerate(replies): n['b%d' % k] = {'say': r, 'expr': 'happy'}
    c = {'id': cid, 'topic': topic, 'trigger': 'idle'}
    if cond: c['cond'] = cond
    c['start'] = 'a'; c['nodes'] = n; return c
NEW = [
 convo('echo2.tidelings.sea_otter.shell_share', 'tidelings_sea_otter_shell_share', A('sea_otter'), "I have two shells. Which one should I keep in my pocket?",
       [('\U0001F41A', 'The pink one'), ('\u2B50', 'The sparkly one'), ('\U0001F91D', 'Share one with a friend')],
       ["The pink one! It matches my blush.", "The sparkly one. It shines like a little star.", "Sharing is the best idea. My friend will be so happy!"]),
 convo('echo2.tidelings.seal.loud_song', 'tidelings_seal_loud_song', A('seal'), "I like to sing very loudly. How loud should my next song be?",
       [('\U0001F4E2', 'Super loud!'), ('\U0001F3B5', 'Just right'), ('\U0001F92B', 'Very soft')],
       ["ARF-LA-LA! Oops, I think the seagulls heard that.", "La-la-la. Just right for a sunny day.", "La... la... That's my sleepy floating song."]),
 convo('echo2.tidelings.dolphin.big_jump', 'tidelings_dolphin_big_jump', A('dolphin'), "I want to do a big jump! What kind should it be?",
       [('\U0001F308', 'A rainbow jump'), ('\U0001F300', 'A spinning jump'), ('\U0001F4A6', 'A splashy jump')],
       ["A rainbow jump! Up and over. Splash-hurray!", "Spin, spin, splash! I'm a little dizzy now.", "SPLASH! Did that get you wet? Sorry!"]),
 convo('echo2.tidelings.sea_turtle.long_ago', 'tidelings_sea_turtle_long_ago', A('sea_turtle'), "Long ago, I swam to a faraway beach. Want to hear what I saw?",
       [('\U0001F3DD', 'A sandy island'), ('\U0001F42C', 'Dolphin friends'), ('\U0001F305', 'A big sunrise')],
       ["A tiny sandy island with one palm tree. I said hello to it.", "Three dolphins swam beside me and sang the whole way.", "The sunrise turned the whole sea gold. I still remember it."]),
 convo('echo2.tidelings.penguin.bow_tie', 'tidelings_penguin_bow_tie', A('penguin'), "I'm picking a fancy outfit. What goes best with my bow tie?",
       [('\U0001F3A9', 'A tall hat'), ('\U0001F338', 'A flower'), ('\U0001F60A', 'A big smile')],
       ["A tall hat! I'll waddle very carefully so it doesn't fall.", "A flower! Very dapper.", "A big smile. That always looks best!"]),
 convo('echo2.tidelings.octopus.shy_craft', 'tidelings_octopus_shy_craft', A('octopus'), "I made something with my eight arms. Can you guess what it is?",
       [('\U0001F451', 'A crown'), ('\U0001F3F0', 'A sandcastle'), ('\U0001F381', 'A present')],
       ["A shell crown! Oh, I'm blushing. Thank you.", "A sandcastle with eight towers. One for each arm!", "A present for you! It's a shiny pebble. I'm blushing pink."], 'shy'),
 convo('echo2.tidelings.seahorse.twirl_dance', 'tidelings_seahorse_twirl_dance', A('seahorse'), "Would you like to twirl with me? Please pick a dance.",
       [('\U0001F483', 'A twirly dance'), ('\U0001F46F', 'A partner dance'), ('\U0001F422', 'A slow sway')],
       ["Twirl, twirl, twirl! Thank you kindly for the dance.", "Seahorses dance in pairs. You're a wonderful partner!", "Sway left, sway right. A lovely, gentle dance."]),
 convo('echo2.tidelings.hermit_crab.shell_drum', 'tidelings_hermit_crab_shell_drum', A('hermit_crab'), "I drum on my shell. Tap, tap! Want to make a beat with me?",
       [('\U0001F941', 'Tap, tap!'), ('\U0001F3C3', 'Faster!'), ('\U0001F422', 'Slower')],
       ["Tap, tap! You've got the beat.", "Tap-tap-tap-tap! Whew, my claws are tired.", "Tap... tap... That's my sleepy beat."]),
 convo('echo2.tidelings.bubble_bounce', 'tidelings_bubble_bounce', {'bondMin': 70}, "Bubble clams puff out big bubbles. How high can I float?",
       [('\U0001FAE7', 'Bubble high'), ('\U0001F3DD', 'Lighthouse high'), ('\u2601\uFE0F', 'Cloud high')],
       ["Bubble high! Pop! That was fun.", "Lighthouse high! I'll wave to the seagulls.", "Cloud high? Maybe if I blow a really big bubble!"]),
 convo('echo2.tidelings.shell_count', 'tidelings_shell_count', None, "Let's count the shells on the beach. Ready?",
       [('1\uFE0F\u20E3', 'One'), ('3\uFE0F\u20E3', 'Three'), ('\U0001F522', 'Lots!')],
       ["One perfect shell. That's all we need.", "One, two, three. A happy little pile.", "Lots and lots! We'll be counting all day."]),
 convo('echo2.tidelings.tide_band', 'tidelings_tide_band', {'bondMin': 210}, "Let's make a beach band! What should I play?",
       [('\U0001F41A', 'The shell horn'), ('\U0001FA98', 'The wave drum'), ('\U0001F3B5', 'The sea-glass chimes')],
       ["Toot, toot! The shell horn sounds like the sea.", "Boom, swish! The wave drum keeps the beat.", "Ting, ting! The chimes sparkle like the water."]),
]
d['conversations'] = d['conversations'][:21] + NEW
TG = d['topicGroups']
for g in TG: TG[g] = [x for x in TG[g] if not re.match(r'tidelings_(lamb|piglet|highland_cow|pony|goat|bunny|donkey|haybale|clover|barn|apple)', x)]
TG['discovery'] += ['tidelings_shell_count', 'tidelings_sea_turtle_long_ago']
TG['pretend'] += ['tidelings_penguin_bow_tie', 'tidelings_octopus_shy_craft']
TG['humor'] += ['tidelings_bubble_bounce', 'tidelings_dolphin_big_jump', 'tidelings_sea_otter_shell_share']
TG['music'] += ['tidelings_tide_band', 'tidelings_seal_loud_song', 'tidelings_hermit_crab_shell_drum', 'tidelings_seahorse_twirl_dance']
json.dump(d, open(os.path.join(R, 'dialogue/tidelings.json'), 'w'), indent=1, ensure_ascii=False)
# report: anything farm-flavoured left, and the hard rules
strs = []
def walk(o, p=''):
    if isinstance(o, str): strs.append((p, o))
    elif isinstance(o, list): [walk(x, p + '[%d]' % i) for i, x in enumerate(o)]
    elif isinstance(o, dict): [walk(v, p + '/' + k) for k, v in o.items()]
walk(d)
FARM = re.compile(r"\b(farm\w*|barn\w*|hay|clover\w*|meadow\w*|lamb\w*|sheep|piglet\w*|cow\w*|pony|goat\w*|bunn\w*|donkey\w*|hoof|hooves|wool\w*|baa|oink|neigh|hee-haw|windmill\w*|fence\w*|orchard\w*|apple\w*|carrot\w*|cowbell\w*|pasture\w*|tail|tails|fur|furry|hop|hops|hopped|trot\w*|paw\w*|smoked fish)\b", re.I)
left = [(p, s) for p, s in strs if FARM.search(s) and not re.search(r'/(id|topic)$', p)]
bad = [(p, s) for p, s in strs if re.search(r'\bbond\b|secret song|undefined', s, re.I) and not re.search(r'/(cond|id|topic)', p)]
print('strings', len(strs), 'farm-left', len(left), 'bad', len(bad))
for p, s in left: print('  LEFT', p[-50:], '|', s)
for p, s in bad: print('  BAD', p[-50:], '|', s)
