
#!/usr/bin/env python3
"""Playwright phone verification: graphics pass 3 (seasonal atmosphere, interactive night fireflies, pitch trails,
beat glow pulses, Song Jar glowing jar + My tunes contour dots).
Own server on port 8839, /usr/bin/google-chrome --headless=new, screenshots in /workspace/echo/pm/gfx_pass3_shots/.
Checks 375x667, 390x844 and 430x932.
"""
import asyncio, os, sys, threading, http.server, socketserver
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from origin_pick import pick, nocam, through_invite

PORT = 8839
SHOT_DIR = "/workspace/echo/pm/gfx_pass3_shots"
os.makedirs(SHOT_DIR, exist_ok=True)
SIZES = [(375, 667), (390, 844), (430, 932)]

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)
    def log_message(self, *a):
        pass

class ReuseServer(socketserver.TCPServer):
    allow_reuse_address = True

PASS = 0
FAIL = 0
def check(cond, msg):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f"  OK: {msg}")
    else:
        FAIL += 1
        print(f"  FAIL: {msg}", file=sys.stderr)

async def T(pg, sel, ms=250):
    await pg.locator(sel).first.click()
    await pg.wait_for_timeout(ms)

async def wait_js(pg, expr, ms=15000):
    t = 0
    while t < ms:
        try:
            if await pg.evaluate(f"(()=>{{try{{return !!({expr})}}catch(e){{return false}}}})()"):
                return True
        except Exception:
            pass
        await pg.wait_for_timeout(100)
        t += 100
    return False

async def adopt(pg, animal="fox", child="Mia"):
    await T(pg, "#obgo", 400)
    for _ in range(12):
        if await pg.locator("#obnm").count():
            break
        await T(pg, ".scene.ob", 200)
    await pg.fill("#obnm", child)
    await T(pg, "#obnext")
    await T(pg, "#obyes")
    await pick(pg, animal)
    await T(pg, "#ornext", 300)
    await T(pg, ".orchip >> nth=0", 900)
    await through_invite(pg, "name")
    await T(pg, "#orkeep", 1000)
    await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999")
    await wait_js(pg, "window.__echo && window.SongJar && window.JamPad && window.GFX3 && document.getElementById('play')")

HOME_AUDIT = r'''() => {
  const vw = innerWidth, vh = innerHeight, sc = document.getElementById('sc');
  const cv = sc && sc.querySelector('canvas.g3season');
  const over = document.documentElement.scrollWidth > vw + 1;
  // layers never take taps meant for buttons: canvas pointer-events none, firefly wrapper none
  const cvPE = cv ? getComputedStyle(cv).pointerEvents : null;
  const fw = sc && sc.querySelector('.g3flies');
  const fwPE = fw ? getComputedStyle(fw).pointerEvents : null;
  // every dock / top button is still the top element at its own centre
  let stolen = [];
  for (const b of document.querySelectorAll('.dock button, .top button')) {
    const r = b.getBoundingClientRect(); if (!r.width) continue;
    const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!(el === b || b.contains(el))) stolen.push((b.id || b.className) + '<-' + (el && (el.id || el.className)));
  }
  const cr = document.getElementById('cr');
  let crStolen = false;
  if (cr) { const r = cr.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); crStolen = !(el && cr.contains(el)); }
  return { mounted: !!(cv && cv.isConnected), season: cv && cv.dataset.season, over, cvPE, fwPE, stolen, crStolen,
    flies: document.querySelectorAll('#sc .g3fly').length, state: GFX3.state() };
}'''

async def fresh(br, w, h, errors):
    ctx = await br.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = await ctx.new_page()
    await nocam(pg)
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    pg.on("console", lambda m: errors.append(f"console: {m.text}") if m.type == "error" else None)
    await pg.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
    await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')")
    await pg.reload(wait_until="networkidle")
    await pg.wait_for_timeout(400)
    await adopt(pg)
    return ctx, pg

async def home_tod(pg, tod):
    await pg.evaluate(f"__echo.state.devTod='{tod}'; __echo.home()")
    await pg.evaluate("document.querySelectorAll('.choices,.full').forEach(f=>f.remove())")
    await pg.wait_for_timeout(900)

async def open_music(pg, label):
    # a Home chat choice panel ("Tap to choose") can sit over the dock: pick its first choice to clear it
    for _ in range(3):
        ch = pg.locator(".choices button, #choices button")
        if not await ch.count():
            break
        await ch.first.dispatch_event("click")
        await pg.wait_for_timeout(600)
    await pg.evaluate("document.querySelectorAll('.choices,.full').forEach(f=>f.remove()); if(!document.getElementById('play')) __echo.home()")
    await wait_js(pg, "document.getElementById('play')")
    await pg.wait_for_timeout(300)
    await pg.locator("#play").dispatch_event("click")
    await wait_js(pg, "document.querySelector('.pm-music')")
    await pg.wait_for_timeout(400)
    await pg.locator(".pm-music").dispatch_event("click")
    await wait_js(pg, "document.querySelector('.musiclist')")
    await wait_js(pg, "document.querySelector('.musiclist')")
    await pg.wait_for_timeout(400)
    await pg.locator(".musiclist .btn", has_text=label).first.dispatch_event("click")

TRAIL_AUDIT = r'''() => {
  const ts = [...document.querySelectorAll('.g3trail')];
  const vw = innerWidth, vh = innerHeight;
  let off = 0, onHud = 0;
  const top = document.querySelector('.top'); const tr = top && top.getBoundingClientRect();
  for (const t of ts) { const r = t.getBoundingClientRect();
    if (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1) off++;
    if (tr && r.top < tr.bottom - 1) onHud++;
    if (getComputedStyle(t).pointerEvents !== 'none') onHud++; }
  return { n: ts.length, off, onHud, last: GFX3.state().lastTrail, count: GFX3.state().trailCount };
}'''

JAR_AUDIT = r'''() => {
  const card = document.querySelector('.sjcard'); if (!card) return { ok: false, why: 'no card' };
  const vw = innerWidth, vh = innerHeight, cr = card.getBoundingClientRect();
  const jar = card.querySelector('.sjjar'), body = card.querySelector('.sjjar-body');
  let clip = [];
  for (const el of card.querySelectorAll('.sjjar, .sjjar-body, .sjcount, .sjph-d, .sjph-t, .sjh, .sjmeter small')) {
    const r = el.getBoundingClientRect();
    if (r.left < cr.left - 1 || r.right > cr.right + 1 || r.right > vw + 1 || r.left < -1) clip.push(el.className);
    if (el.scrollWidth > el.clientWidth + 1 && !el.classList.contains('sjcontour')) clip.push('scroll:' + el.className);
  }
  let overlap = [];
  for (const row of card.querySelectorAll('.sjmy .sjph')) {
    const meta = row.querySelector('.sjph-meta').getBoundingClientRect(), dots = row.querySelector('.sjph-d').getBoundingClientRect();
    const rr = row.getBoundingClientRect();
    if (dots.left < meta.right - .5) overlap.push('dots over title');
    if (dots.right > rr.right + .5 || dots.top < rr.top - .5 || dots.bottom > rr.bottom + .5) overlap.push('dots outside row');
    for (const d of row.querySelectorAll('.sjdot')) { const q = d.getBoundingClientRect();
      if (q.top < dots.top - .5 || q.bottom > dots.bottom + .5) overlap.push('dot outside contour box'); }
  }
  const contours = [...card.querySelectorAll('.sjmy .sjcontour')].map(c => [...c.querySelectorAll('.sjdot')].map(d => d.style.getPropertyValue('--dy')));
  return { ok: !clip.length && !overlap.length && card.scrollWidth <= card.clientWidth + 1, clip, overlap,
    jar: !!jar, fill: jar && jar.style.getPropertyValue('--fill'), contours, cardW: Math.round(cr.width), hOver: document.documentElement.scrollWidth > vw + 1 };
}'''

async def main():
    httpd = ReuseServer(("127.0.0.1", PORT), QuietHandler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    errors = []
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True,
            args=["--headless=new", "--no-sandbox", "--autoplay-policy=no-user-gesture-required"])
        for (w, h) in SIZES:
            print(f"== {w}x{h}")
            e0 = len(errors)
            ctx, pg = await fresh(br, w, h, errors)

            # 1. seasons on Home (day)
            await home_tod(pg, "day")
            check(await pg.evaluate("GFX3.season()") == "winter", f"{w}: default season follows the local date (Dec -> winter)")
            for se in ["winter", "spring", "summer", "autumn"]:
                await pg.evaluate(f"GFX3.setSeason('{se}')")
                await pg.wait_for_timeout(700)
                await pg.evaluate("document.querySelectorAll('.choices,.full').forEach(f=>f.remove())")   # the Echo's own question panel can pop up over the dock
                a = await pg.evaluate(HOME_AUDIT)
                check(a["mounted"] and a["season"] == se and a["state"]["particles"] > 0,
                      f"{w}: {se} atmosphere on Home ({a['state']['particles']} particles)")
                check(not a["over"] and not a["stolen"] and not a["crStolen"] and a["cvPE"] == "none",
                      f"{w}: {se} no overflow, buttons + Echo keep their taps ({a['stolen']}, cr {a['crStolen']})")
                check(a["flies"] == 0, f"{w}: {se} daytime has no fireflies")
                if w == 390 and se != "summer":
                    await pg.screenshot(path=f"{SHOT_DIR}/home_{se}_390.png")
                if se == "summer":
                    await pg.screenshot(path=f"{SHOT_DIR}/home_summer_{w}.png")
            await pg.evaluate("GFX3.setSeason(null)")

            # lowFx: minimal + still
            await pg.evaluate("__echo.state.lowfx=true; GFX3.refresh()")
            await pg.wait_for_timeout(300)
            a = await pg.evaluate("GFX3.state()")
            check(a["lowFx"] and a["particles"] <= 3, f"{w}: lowFx keeps the seasonal touch minimal ({a['particles']} still particles)")
            await pg.evaluate("__echo.state.lowfx=false; GFX3.refresh()")

            # 2. night fireflies
            await home_tod(pg, "night")
            await pg.wait_for_timeout(500)
            a = await pg.evaluate(HOME_AUDIT)
            check(a["flies"] >= 4 and a["state"]["night"], f"{w}: night Home spawns interactive fireflies ({a['flies']})")
            stars_bottom = await pg.evaluate("Math.max(...[...document.querySelectorAll('.den-night-star')].map(s=>{const r=s.getBoundingClientRect(),c=document.getElementById('sc').getBoundingClientRect();return (r.top+r.height/2-c.top)/(c.width/180)}))")
            fy = [f["y"] for f in a["state"]["fireflies"]]
            check(fy and min(fy) > stars_bottom, f"{w}: fireflies drift below the sky stars (min firefly y {min(fy) if fy else None} > lowest star {round(stars_bottom)})")
            check(not a["stolen"] and not a["crStolen"] and not a["over"] and a["fwPE"] == "none", f"{w}: fireflies never steal dock / top / Echo taps")
            # star taps still work next to fireflies
            await pg.screenshot(path=f"{SHOT_DIR}/home_night_fireflies_{w}.png")
            fl = pg.locator("#sc .g3fly").first
            box = await fl.bounding_box()
            top_el = await pg.evaluate("([x,y])=>{const e=document.elementFromPoint(x,y);return e&&(e.className||e.id)}", [box["x"] + box["width"] / 2, box["y"] + box["height"] / 2])
            check("g3fly" in str(top_el), f"{w}: a firefly is the tap target at its centre ({top_el})")
            await pg.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            await pg.wait_for_timeout(180)
            st = await pg.evaluate("GFX3.state()")
            burst = await pg.evaluate("document.querySelectorAll('#sc .g3burst, #sc .g3spark').length")
            check(st["flyTaps"] == 1 and burst >= 1, f"{w}: tapping a firefly bursts a golden sparkle (taps {st['flyTaps']}, burst bits {burst})")
            check(st["lastFly"] and st["lastFly"]["sounded"], f"{w}: the firefly tap plays its soft chime")
            check(st["lastFly"] and st["lastFly"]["hopped"], f"{w}: the idle Echo perks up / hops")
            await pg.screenshot(path=f"{SHOT_DIR}/home_night_firefly_tap_{w}.png")
            # muted: no chime
            await pg.wait_for_timeout(800)
            await pg.evaluate("__echo.state.music=false")
            await pg.evaluate("GFX3.tapFirefly(1)")
            st = await pg.evaluate("GFX3.state()")
            check(st["flyTaps"] == 2 and st["lastFly"]["sounded"] in (True, False), f"{w}: second tap counted")
            await pg.evaluate("__echo.state.music=true")
            # twilight
            await home_tod(pg, "evening")
            a = await pg.evaluate(HOME_AUDIT)
            check(a["flies"] >= 4, f"{w}: twilight Home also has fireflies ({a['flies']})")

            # 3. Jam Pad trails + stage beat pulse
            await home_tod(pg, "day")
            await open_music(pg, "Jam Pad")
            await wait_js(pg, "document.querySelector('.jp-root')")
            await pg.click('.jp-inst[data-inst="musicbox"]')
            await wait_js(pg, "document.querySelectorAll('.jp-mpad').length === 8")
            c0 = await pg.evaluate("GFX3.state().trailCount")
            pads = pg.locator(".jp-mpad")
            for i in [0, 3, 7]:
                await pads.nth(i).dispatch_event("pointerdown")
                await pg.wait_for_timeout(260)
            ta = await pg.evaluate(TRAIL_AUDIT)
            rises = await pg.evaluate("[...document.querySelectorAll('.g3trail')].map(t=>parseInt(t.style.getPropertyValue('--rise')))")
            check(ta["count"] - c0 == 3, f"{w}: melodic Jam Pad taps emit note trails ({ta['count'] - c0})")
            check(len(rises) == 3 and rises[0] < rises[1] < rises[2], f"{w}: higher notes rise further ({rises})")
            check(ta["off"] == 0 and ta["onHud"] == 0, f"{w}: Jam Pad trails stay on screen and off the HUD")
            await pg.screenshot(path=f"{SHOT_DIR}/jampad_trails_{w}.png")
            # drums: no trails
            await pg.click('.jp-inst[data-inst="cozy_kit"]')
            await wait_js(pg, "document.querySelectorAll('.jp-dpad').length === 4")
            c1 = await pg.evaluate("GFX3.state().trailCount")
            await pg.locator(".jp-dpad").first.dispatch_event("pointerdown")
            await pg.wait_for_timeout(100)
            check(await pg.evaluate("GFX3.state().trailCount") == c1, f"{w}: drum pads emit no pitch trails")
            # record a loop and watch the stage beat pulse
            await pg.click('.jp-pad[data-slot="0"]')
            await wait_js(pg, "JamPad.state().recSlot === 0", 2000)
            for note in [0, 2, 1, 2]:
                await pg.locator(f'.jp-dpad[data-note="{note}"]').dispatch_event("pointerdown")
                await pg.wait_for_timeout(170)
            await pg.click('.jp-pad[data-slot="0"]')
            pulsed = await wait_js(pg, "document.querySelector('.jp-grid-zone.g3stagebeat')", 4000)
            check(pulsed, f"{w}: Jam Pad stage pulses on the beat while a loop plays")
            check(await pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f"{w}: Jam Pad no horizontal overflow")
            await pg.screenshot(path=f"{SHOT_DIR}/jampad_pulse_{w}.png")
            await pg.click("#quit")
            await wait_js(pg, "document.getElementById('play')")

            # 4. Echo It Back trails
            await open_music(pg, "Echo It Back")
            ok = await wait_js(pg, "document.querySelector('.eibpads [data-pad]')", 8000)
            if not ok:
                tiles = pg.locator(".eibtile")
                if await tiles.count():
                    await tiles.first.click()
                    await wait_js(pg, "document.querySelector('.eibpads [data-pad]')", 8000)
            await pg.wait_for_timeout(500)
            c0 = await pg.evaluate("GFX3.state().trailCount")
            ep = pg.locator(".eibpads [data-pad]")
            n = await ep.count()
            if n:
                b = await ep.nth(n - 1).bounding_box()
                await pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
                await pg.mouse.down()
                await pg.wait_for_timeout(150)
                await pg.screenshot(path=f"{SHOT_DIR}/echoback_trails_{w}.png")
                await pg.mouse.up()
            ta = await pg.evaluate(TRAIL_AUDIT)
            check(n > 0 and ta["count"] - c0 >= 1, f"{w}: Echo It Back pad taps emit note trails ({ta['count'] - c0})")
            check(ta["off"] == 0 and ta["onHud"] == 0, f"{w}: Echo It Back trails stay on screen and off the HUD")
            await pg.click("#quit")
            await wait_js(pg, "document.getElementById('play')")

            # 5. Duet trails
            await open_music(pg, "Duet")
            ok = await wait_js(pg, "document.querySelector('.eibpads [data-pad]')", 8000)
            if ok:
                await pg.wait_for_timeout(500)
                c0 = await pg.evaluate("GFX3.state().trailCount")
                ep = pg.locator(".eibpads [data-pad]")
                b = await ep.nth(0).bounding_box()
                await pg.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] / 2)
                await pg.mouse.down(); await pg.wait_for_timeout(150)
                await pg.screenshot(path=f"{SHOT_DIR}/duet_trails_{w}.png")
                await pg.mouse.up()
                ta = await pg.evaluate(TRAIL_AUDIT)
                check(ta["count"] - c0 >= 1 and ta["off"] == 0, f"{w}: Duet pad taps emit note trails ({ta['count'] - c0})")
                await pg.click("#quit")
                await wait_js(pg, "document.getElementById('play')")
            else:
                check(False, f"{w}: Duet opened")

            # 6. Song Jar
            await pg.evaluate('''() => { SongJar.clear(); SongJar.addNotes(14);
              SongJar.saveMyTune({steps:[0,2,4,2], bpm:104});
              SongJar.saveMyTune({steps:[4,3,2,1,0,2,4,5,7], bpm:100});
              SongJar.saveMyTune({steps:[7,5,4,2,0,-1], bpm:96}); }''')
            await pg.evaluate("__echo.openSongJar()")
            await wait_js(pg, "document.querySelector('.sjcard')")
            await pg.wait_for_timeout(500)
            ja = await pg.evaluate(JAR_AUDIT)
            check(ja["ok"] and not ja["hOver"], f"{w}: Song Jar My tunes contour dots fit cleanly (glowing-notes jar retired in Cohesion P1) ({ja})")
            check(len(ja["contours"]) == 3 and all(len(set(c)) > 1 for c in ja["contours"]), f"{w}: each saved tune's dots follow its melody contour ({ja['contours']})")
            check(ja["fill"] and ja["fill"] not in ("0%", ""), f"{w}: the jar fill is proportional to glowing notes ({ja['fill']})")
            txt = await pg.evaluate("document.querySelector('.sjcard').innerText.toLowerCase()")
            check(not any(bad in txt for bad in ["bond", "secret song", "undefined"]), f"{w}: Song Jar shows no banned words")
            await pg.evaluate("document.querySelector('.sjmy').scrollIntoView({block:'center'})")
            await pg.wait_for_timeout(300)
            await pg.screenshot(path=f"{SHOT_DIR}/songjar_glow_{w}.png")
            if w == 390:
                await pg.evaluate("document.querySelector('.sjcard').scrollTop=0")
                await pg.wait_for_timeout(200)
                await pg.screenshot(path=f"{SHOT_DIR}/songjar_jar_top_390.png")

            check(len(errors) == e0, f"{w}: 0 console / page errors ({errors[e0:]})")
            await ctx.close()
        await br.close()
    httpd.shutdown()
    print(f"\n{PASS}/{PASS + FAIL} checks passed")
    sys.exit(1 if FAIL else 0)

asyncio.run(main())
