# Tier 2 graphics verification (Dec 22): richer 48x48 sprites + family idle quirks (Purrlings biscuits,
# Wingsongs head tilt, Howlings tail chase), dance-to-the-beat in Jam Pad / Band Jam / Duet, smoother sleep + wake,
# and the 5 phone-test fixes from aa87d375 still intact. Serves nothing itself.
# Usage: python3 tests/phone_gfx_tier2_test.py [base-url] [screenshot-dir]   (default http://127.0.0.1:8832/)
import asyncio, sys, os, io
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from origin_pick import pick, nocam, through_invite
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8832/'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/workspace/echo/pm/gfx_tier2_shots'
os.makedirs(OUT, exist_ok=True)
ok = 0; bad = []
def check(c, m):
    global ok
    if c: ok += 1; print('ok  ', m)
    else: bad.append(m); print('FAIL', m)

async def T(pg, sel, ms=250):
    await pg.locator(sel).first.click(); await pg.wait_for_timeout(ms)

async def adopt(b, animal, errs):
    ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    await nocam(ctx)
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'pageerror {animal}: {e}'))
    pg.on('console', lambda m: m.type == 'error' and errs.append(f'console {animal}: {m.text}'))
    pg.on('response', lambda r: r.status >= 400 and errs.append(f'{r.status} {r.url}'))
    await pg.goto(URL); await pg.evaluate("localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(800)
    if await pg.locator('#obgo').count(): await T(pg, '#obgo', 400)
    for _ in range(12):
        if await pg.locator('#obnm').count(): break
        if await pg.locator('.scene.ob').count(): await T(pg, '.scene.ob', 200)
        else: break
    if await pg.locator('#obnm').count():
        await pg.fill('#obnm', 'Leo'); await T(pg, '#obnext')
        if await pg.locator('#obyes').count(): await T(pg, '#obyes')
    await pick(pg, animal)
    await T(pg, '#ornext', 300)
    await T(pg, '.orchip >> nth=0', 900)
    await through_invite(pg, 'name')
    await T(pg, '#orkeep', 1000)
    await pg.evaluate("() => {document.querySelectorAll('.full').forEach(f => f.remove()); CONFIG.ambientMin = 999; CONFIG.ambientMax = 999;}")
    return ctx, pg

async def tod(pg, t):
    await pg.evaluate("""(t)=>{const S=__echo.state;S.devTod=t;S.scene='meadow';S.introDone=1;S.introConvoDone=1;
        document.querySelectorAll('.choices').forEach(c=>c.remove());document.querySelectorAll('.full').forEach(f=>f.remove());
        __echo.home();const b=document.getElementById('b');if(b)b.style.display='none'}""", t)
    await pg.wait_for_timeout(700)

STATE = """(()=>{const e=document.querySelector('#cr .px-echo');if(!e)return null;const r=e.getBoundingClientRect(),sc=document.getElementById('sc').getBoundingClientRect();
  return {col:String(e._col),img:e.style.backgroundImage,quirk:+(e.dataset.t2quirk||0),sleep:!!e._sleep,expr:e._expr,
  inside:r.left>=sc.left-1&&r.right<=sc.right+1,rect:[r.left,r.top,r.right,r.bottom]}})()"""

async def sheet_cols(pg):
    return await pg.evaluate("""async()=>{const e=document.querySelector('#cr .px-echo');const u=/url\\("?([^")]+)/.exec(e.style.backgroundImage)[1];
      const im=new Image();im.src=u;await im.decode();return [u,im.naturalWidth/48,im.naturalHeight]}""")

async def echo_crop(pg, pad=12):
    r = await pg.evaluate("(()=>{const r=document.querySelector('#cr .px-echo').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})()")
    im = Image.open(io.BytesIO(await pg.screenshot())).convert('RGB'); d = im.width / 390
    return im.crop((int((r[0]-pad)*d), int((r[1]-pad)*d), int((r[2]+pad)*d), int((r[3]+pad)*d)))

async def watch_quirks(pg, animal, secs=45):
    seen = {}; clips = 0; cols_seen = set()
    for i in range(int(secs / 0.06)):
        st = await pg.evaluate(STATE)
        if st:
            cols_seen.add(st['col'])
            if not st['inside']: clips += 1
            c = st['col']
            if c.isdigit() and 28 <= int(c) <= 31 and c not in seen:
                seen[c] = await echo_crop(pg)
        if len(seen) >= 4: break
        await pg.wait_for_timeout(60)
    return seen, clips

async def music_menu(pg, label):
    await pg.evaluate("__echo.home()"); await pg.wait_for_timeout(400)
    await pg.evaluate("document.querySelectorAll('.choices,.full').forEach(c=>c.remove())")
    await pg.click('#play'); await pg.wait_for_timeout(400)
    if await pg.locator('.pm-music').count(): await pg.click('.pm-music'); await pg.wait_for_timeout(400)
    await pg.locator('.musiclist .btn', has_text=label).click(); await pg.wait_for_timeout(1200)

FAMS = [('cat', 'twitchel', 'purrling'), ('bird', 'whimber', 'wingsong'), ('fox', 'slyte', 'howling')]

async def main():
    sheet_frames = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--headless=new', '--autoplay-policy=no-user-gesture-required'])
        for animal, fam, name in FAMS:
            errs = []
            ctx, pg = await adopt(b, animal, errs)
            await tod(pg, 'day')
            u, cols, h = await sheet_cols(pg)
            check(fam in u and cols == 34 and h == 48, f'{name}: home sheet is the Tier 2 34-column 48px sheet ({u}, {cols} cols)')
            st = await pg.evaluate(STATE)
            check(st and st['inside'], f'{name}: Echo inside the meadow edges on Home ({st and st["rect"]})')
            await pg.screenshot(path=f'{OUT}/{name}_home_day_390.png')
            base = await echo_crop(pg)
            seen, clips = await watch_quirks(pg, animal)
            check(len(seen) >= 3, f'{name}: family idle quirk frames play on Home (quirk columns seen: {sorted(seen)})')
            check(clips == 0, f'{name}: no edge clipping while idle/quirking ({clips} samples outside the scene)')
            await tod(pg, 'night')
            await pg.screenshot(path=f'{OUT}/{name}_home_night_390.png')
            # reaction
            await tod(pg, 'day')
            await pg.evaluate("PIXEL.react(document.querySelector('#cr .px-echo'),'happy')")
            await pg.wait_for_timeout(200)
            await pg.screenshot(path=f'{OUT}/{name}_reaction_390.png')
            happy = await echo_crop(pg)
            # sleep + wake transitions
            await pg.evaluate("PIXEL.sleep(document.querySelector('#cr .px-echo'),true)")
            seq = []
            for i in range(16):
                s = await pg.evaluate(STATE); seq.append((s['col'], '_sleep' in s['img'])); await pg.wait_for_timeout(70)
            first_sleep = next((i for i, (c, sl) in enumerate(seq) if sl), None)
            drowsy = [c for c, sl in seq[:first_sleep or 0] if not sl]
            check(first_sleep is not None and first_sleep >= 1 and any(c in ('20', '22') for c in drowsy),
                  f'{name}: falling asleep passes through drowsy frames before the sleep pose ({seq[:6]})')
            await pg.wait_for_timeout(600)
            if animal == 'cat': await pg.screenshot(path=f'{OUT}/{name}_nap_390.png')
            napcrop = await echo_crop(pg)
            await pg.evaluate("PIXEL.wake(document.querySelector('#cr .px-echo'))")
            wseq = []
            for i in range(30):
                s = await pg.evaluate(STATE); wseq.append((s['col'], '_sleep' in s['img'])); await pg.wait_for_timeout(70)
            after = [c for c, sl in wseq if not sl]
            check(any(sl for _, sl in wseq) and '6' in after and '16' in after, f'{name}: waking plays the sleep-pose reverse, then a slow blink + look-around settle ({wseq})')
            sheet_frames[name] = (base, seen, happy, napcrop)
            # dance: Jam Pad, Band Jam (Song Jar), Duet
            await pg.evaluate("document.querySelectorAll('.choices,.full').forEach(c=>c.remove()); __echo.openJamPad()")
            await pg.wait_for_timeout(1200)
            check(await pg.locator('#jp-dancer .px-echo').count() == 1, f'{name}: Jam Pad shows the Echo dancer')
            await pg.evaluate("JamPad.setBpm(118)")
            await pg.click('.jp-pad[data-slot="0"]'); await pg.wait_for_timeout(2600)
            for i in range(4):
                await pg.click('.jp-play-pads button >> nth=0'); await pg.wait_for_timeout(480)
            dcols = set()
            for i in range(30):
                dcols.add(await pg.evaluate("(()=>{const e=document.querySelector('#jp-dancer .px-echo');return e?String(e._col):null})()")); await pg.wait_for_timeout(100)
            check('t2d32' in dcols and 't2d33' in dcols, f'{name}: Jam Pad Echo dances on the beat ({sorted(c for c in dcols if c)})')
            if animal == 'fox': await pg.screenshot(path=f'{OUT}/jampad_dance_390.png')
            await pg.evaluate("__echo.home()"); await pg.wait_for_timeout(400)
            await pg.evaluate("document.querySelectorAll('.choices,.full').forEach(c=>c.remove()); SongJar.saveMyTune({steps:[0,2,4,2,0,4,2,0]}); __echo.openSongJar()")
            await pg.wait_for_timeout(800)
            if not await pg.locator('[data-sjbj]').count():
                await pg.evaluate("document.querySelector('[data-sjmy]') && document.querySelector('[data-sjmy]').click()"); await pg.wait_for_timeout(500)
            check(await pg.locator('#sjdancer .px-echo').count() == 1, f'{name}: Song Jar shows the Echo dancer for Band Jam')
            await pg.locator('[data-sjbj]').first.click()
            dcols = set()
            for i in range(8):
                dcols.add(await pg.evaluate("(()=>{const e=document.querySelector('#sjdancer .px-echo');return e?String(e._col):null})()")); await pg.wait_for_timeout(100)
            check('t2d32' in dcols or 't2d33' in dcols, f'{name}: Band Jam Echo dances on the kick beats ({sorted(c for c in dcols if c)})')
            if animal == 'bird': await pg.screenshot(path=f'{OUT}/bandjam_dance_390.png')
            await pg.evaluate("BandJam.stop(); document.querySelectorAll('.full').forEach(f=>f.remove())")
            await music_menu(pg, 'Duet with a Friend')
            dc = set(); df = set()
            for i in range(80):
                r = await pg.evaluate("(()=>{const a=document.querySelector('#gs #cr .px-echo'),f=document.querySelector('#duetfriend .px-echo');return [a&&String(a._col),f&&String(f._col)]})()")
                dc.add(r[0]); df.add(r[1])
                if i == 24 and animal == 'cat': await pg.screenshot(path=f'{OUT}/duet_dance_390.png')
                await pg.wait_for_timeout(100)
            check(any(c in dc for c in ('t2d32', 't2d33')) and any(c in df for c in ('t2d32', 't2d33')),
                  f'{name}: Duet both Echoes dance to the notes (you: {sorted(c for c in dc if c)}, friend: {sorted(c for c in df if c)})')
            check(not errs, f'{name}: zero console / page / HTTP errors ({errs[:4]})')
            await ctx.close()
        await b.close()
    # close-up sheets for visual audit
    for name, (base, seen, happy, napcrop) in sheet_frames.items():
        tiles = [('idle', base)] + [(f'quirk {c}', seen[c]) for c in sorted(seen)] + [('reaction', happy), ('sleep', napcrop)]
        S = 2
        W = sum(t.width * S for _, t in tiles) + 8 * len(tiles); H = max(t.height for _, t in tiles) * S + 18
        o = Image.new('RGB', (W, H), (36, 26, 56)); x = 0
        for lab, t in tiles:
            tt = t.resize((t.width * S, t.height * S), Image.NEAREST); o.paste(tt, (x, 18)); ImageDraw.Draw(o).text((x + 3, 3), f'{name} {lab}', fill=(255, 240, 200)); x += tt.width + 8
        o.save(f'{OUT}/{name}_closeup_sheet.png')
    print(f'{ok}/{ok+len(bad)} Tier 2 checks passed')
    sys.exit(1 if bad else 0)
asyncio.run(main())
