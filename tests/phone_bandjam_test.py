#!/usr/bin/env python3
"""Wave 5.1A Playwright verification: Tone.js Band Jam + Optional Save tune ("My tunes") + Cross-Echo persistence.
Uses /usr/bin/google-chrome --headless=new on port 8821 (never 8765).
"""
import asyncio, os, sys, threading, http.server, socketserver
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from origin_pick import pick, nocam, through_invite

PORT = 8821
SHOT_DIR = "/workspace/echo/pm/wave51_shots/bandjam"
os.makedirs(SHOT_DIR, exist_ok=True)

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)
    def log_message(self, *a):
        pass

class ReuseServer(socketserver.TCPServer):
    allow_reuse_address = True

def start_server():
    httpd = ReuseServer(("127.0.0.1", PORT), QuietHandler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd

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
        await pg.wait_for_timeout(120)
        t += 120
    return False

async def main():
    httpd = start_server()
    url = f"http://127.0.0.1:{PORT}/"
    page_errs = []
    console_errs = []

    async with async_playwright() as p:
        br = await p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=["--headless=new", "--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
        )
        ctx = await br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        pg = await ctx.new_page()
        await nocam(pg)
        pg.on("pageerror", lambda e: page_errs.append(str(e)))
        pg.on("console", lambda m: console_errs.append(m.text) if m.type == "error" else None)

        await pg.goto(url, wait_until="networkidle")
        await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')")
        await pg.reload(wait_until="networkidle")
        await pg.wait_for_timeout(500)

        # Adopt an Echo cleanly via real onboarding
        await T(pg, "#obgo", 400)
        for _ in range(12):
            if await pg.locator("#obnm").count():
                break
            await T(pg, ".scene.ob", 200)
        await pg.fill("#obnm", "Mia")
        await T(pg, "#obnext")
        await T(pg, "#obyes")
        await pick(pg, "owl")
        await T(pg, "#ornext", 300)
        await T(pg, ".orchip >> nth=0", 900)
        await through_invite(pg, "name")
        await T(pg, "#orkeep", 1000)
        await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());CONFIG.ambientMin=999;CONFIG.ambientMax=999")

        # Unlock Song Jar voices & seed 2 Found Tunes (and 0 My tunes initially)
        await pg.evaluate("""() => {
            SongJar.clear();
            SongJar.addNotes(50, 'test');
            SongJar.discoverPhrase({ id: 'sunbeam', source: 'Meadow Dash' });
            SongJar.discoverPhrase({ id: 'clover', source: 'Berry Catch' });
            if (window.ToneVoices) ToneVoices.load();
            __echo.state.eib = { rounds: 1, heard: [0, 1, 2, 3, 4, 5] };
            
        }""")
        await pg.wait_for_timeout(500)

        # 1. Start Echo It Back & verify ToneVoices + BandJam loaded cleanly
        await pg.evaluate("__echo.eib('play')")
        check(await wait_js(pg, "EchoBack.cur && EchoBack.cur.phase === 'child'", 18000), "Echo It Back reaches child turn")
        check(await wait_js(pg, "window.ToneVoices && ToneVoices.state === 'ready'", 8000), "ToneVoices ready (vendored Tone.js)")
        check(await pg.evaluate("typeof ToneVoices.bus === 'function' && !!ToneVoices.bus()"), "ToneVoices.bus() exposes shared warm chain")

        # 2. Test "a new one" does NOT auto-save; optional Save tune button appears & saves only when tapped
        asked = await pg.evaluate("EchoBack.cur.asked")
        pads = await pg.evaluate("EchoBack.cur.pads")
        invented = [pads[-1], pads[0], pads[-1], pads[1], pads[0]]
        if invented[:len(asked)] == asked:
            invented = [pads[1], pads[-1], pads[0], pads[-1], pads[1]]
        for s in invented:
            await pg.click(f'.eibpad[data-pad="{s}"]')
            await pg.wait_for_timeout(120)

        check(await wait_js(pg, "!!EchoBack.cur.lastCopy", 6000), "Echo copies back child's invented tune (lastCopy)")
        check(await wait_js(pg, "!document.getElementById('eibsavewrap').hidden", 4000), "Optional Save tune button appears after inventing a tune")
        before_count = await pg.evaluate("SongJar.load().myTunes.length")
        check(before_count == 0, f"Invented tune is NOT auto-saved (myTunes={before_count})")

        # Screenshot: Echo It Back showing optional Save tune button
        await pg.screenshot(path=f"{SHOT_DIR}/eib_save_tune_390.png")

        # Tap Save tune!
        await pg.click("#eibsave")
        await pg.wait_for_timeout(300)
        after_count = await pg.evaluate("SongJar.load().myTunes.length")
        saved_title = await pg.evaluate("SongJar.load().myTunes[0] && SongJar.load().myTunes[0].title")
        check(after_count == 1 and saved_title == "My Tune 1", f"Tapping Save tune stores it in Song Jar My tunes ({after_count}, {saved_title})")

        # 3. Complete 5 matches to reach Echo It Back round end & verify Band Jam bar
        for m in range(6):
            ok = await wait_js(pg, "EchoBack.cur && (EchoBack.cur.phase === 'child' || EchoBack.cur.phase === 'end')", 38000)
            st_dbg = await pg.evaluate("EchoBack.cur ? {phase: EchoBack.cur.phase, matches: EchoBack.cur.round && EchoBack.cur.round.matches, tunes: EchoBack.cur.round && EchoBack.cur.round.tunes} : null")
            print(f"    step {m}: {st_dbg}")
            if not ok or not st_dbg or st_dbg["phase"] == "end":
                break
            cur_asked = await pg.evaluate("EchoBack.cur.asked")
            for s in cur_asked:
                await pg.click(f'.eibpad[data-pad="{s}"]')
                await pg.wait_for_timeout(130)
            await wait_js(pg, "EchoBack.cur && EchoBack.cur.phase !== 'child'", 6000)

        check(await wait_js(pg, "document.getElementById('eibband') && !document.getElementById('eibband').hidden", 22000), "Round-end Band Jam bar appears after 5 matches")

        bj_info = await pg.evaluate("""() => {
            const bar = document.getElementById('eibband');
            const btns = [...bar.querySelectorAll('[data-bj]')];
            const rects = btns.map(b => { const r = b.getBoundingClientRect(); return { id: b.dataset.bj, text: b.textContent.trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; });
            const title = document.querySelector('#screen .top > b');
            return { count: btns.length, rects, inView: rects.every(x => x.l >= 0 && x.r <= innerWidth && x.b <= innerHeight), titleText: title ? title.textContent : '', titleCut: title ? title.scrollWidth > title.clientWidth + 1 : false };
        }""")
        check(bj_info["count"] == 3 and bj_info["inView"], f"3 Band Jam pills fit cleanly in 390x844 ({bj_info})")
        check(not bj_info["titleCut"], f"Header title '{bj_info['titleText']}' not truncated")

        # Tap Jazzy -> plays, then switch to Classical -> switches smoothly, then Rocky -> plays, then tap Rocky again -> stops
        await pg.click('#eibband [data-bj="jazzy"]')
        await pg.wait_for_timeout(350)
        st1 = await pg.evaluate("BandJam.status()")
        check(st1["playing"] and st1["style"] == "jazzy", f"Band Jam plays Jazzy ({st1})")

        await pg.screenshot(path=f"{SHOT_DIR}/eib_round_end_390.png")

        await pg.click('#eibband [data-bj="classical"]')
        await pg.wait_for_timeout(250)
        st2 = await pg.evaluate("BandJam.status()")
        check(st2["playing"] and st2["style"] == "classical", f"Band Jam switches to Classical ({st2})")

        await pg.click('#eibband [data-bj="rocky"]')
        await pg.wait_for_timeout(250)
        st3 = await pg.evaluate("BandJam.status()")
        check(st3["playing"] and st3["style"] == "rocky", f"Band Jam switches to Rocky ({st3})")

        await pg.click('#eibband [data-bj="rocky"]')
        await pg.wait_for_timeout(200)
        st4 = await pg.evaluate("BandJam.status()")
        check(not st4["playing"], f"Re-tapping active Band Jam pill stops cleanly ({st4})")

        # Tap Done -> returns Home cleanly
        await pg.click("#eibdone")
        check(await wait_js(pg, "!document.getElementById('eib') && !EchoBack.cur", 6000), "Round-end Done button returns Home cleanly")

        # 4. Verify cross-Echo persistence: simulate farewell / new Echo reset and confirm My tunes survives!
        persist = await pg.evaluate("""() => {
            const st = JSON.parse(localStorage.getItem('echo-proto-v1'));
            st.g = { name: 'Lumi', quirk: 'twirls', pat: 1, col: 2, eye: 0, acc: 0 };
            st.fam = 'slyte'; st.days = 1; st.bond = 0; st.bandStyle = 'rocky';
            localStorage.setItem('echo-proto-v1', JSON.stringify(st));
            return SongJar.load().myTunes;
        }""")
        check(len(persist) == 1 and persist[0]["title"] == "My Tune 1", f"My tunes survives cross-Echo farewell ({persist})")

        # 5. Open Song Jar at 390x844, verify My tunes + Found Tunes + Band Jam pills
        await pg.reload(wait_until="networkidle")
        await wait_js(pg, "window.__echo && window.SongJar && window.BandJam", 10000)
        await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")
        await T(pg, "#play", 300)
        await pg.evaluate("const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Song Jar')); if(b) b.click();")
        if not await wait_js(pg, "!!document.querySelector('.sjcard')", 1500):
            await pg.evaluate("const m=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Music')); if(m) m.click();")
            await pg.wait_for_timeout(250)
            await pg.evaluate("const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Song Jar')); if(b) b.click();")
        check(await wait_js(pg, "!!document.querySelector('.sjcard')", 6000), "Song Jar modal opens")
        await pg.wait_for_timeout(250)

        sj_check = await pg.evaluate("""() => {
            const card = document.querySelector('.sjcard');
            const txt = card.textContent;
            const myItems = card.querySelectorAll('[data-sjmy]').length;
            const bjBtns = card.querySelectorAll('[data-sjbj]');
            const r = card.getBoundingClientRect();
            const fit = [...bjBtns].every(b => { const br = b.getBoundingClientRect(); return br.left >= r.left && br.right <= r.right + 1; });
            return { hasMyHead: txt.includes('My tunes (1)'), myItems, bjCount: bjBtns.length, fit };
        }""")
        check(sj_check["hasMyHead"] and sj_check["myItems"] == 1 and sj_check["bjCount"] == 3 and sj_check["fit"], f"Song Jar shows My tunes + 3 Band Jam pills cleanly at 390x844 ({sj_check})")

        await pg.click('[data-sjbj="my:0"][data-bjstyle="jazzy"]')
        await pg.wait_for_timeout(300)
        check(await pg.evaluate("BandJam.status().playing && BandJam.status().style === 'jazzy'"), "Song Jar Band Jam plays My Tune 1 in Jazzy")
        await pg.screenshot(path=f"{SHOT_DIR}/songjar_bandjam_390.png")

        await pg.click("#sjx")
        await pg.wait_for_timeout(200)
        check(await pg.evaluate("!BandJam.status().playing"), "Closing Song Jar stops Band Jam cleanly")

        # 6. Test Song Jar at 375x667 (iPhone SE)
        await pg.set_viewport_size({"width": 375, "height": 667})
        await pg.wait_for_timeout(250)
        await T(pg, "#play", 300)
        await pg.evaluate("const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Song Jar')); if(b) b.click();")
        if not await wait_js(pg, "!!document.querySelector('.sjcard')", 1500):
            await pg.evaluate("const m=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Music')); if(m) m.click();")
            await pg.wait_for_timeout(250)
            await pg.evaluate("const b=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Song Jar')); if(b) b.click();")
        check(await wait_js(pg, "!!document.querySelector('.sjcard')", 6000), "Song Jar opens at 375x667")
        await pg.click('[data-sjbj="my:0"][data-bjstyle="rocky"]')
        await pg.wait_for_timeout(300)
        fit375 = await pg.evaluate("""() => {
            const card = document.querySelector('.sjcard');
            const cr = card.getBoundingClientRect();
            const btns = [...card.querySelectorAll('[data-sjbj]')];
            return cr.left >= 0 && cr.right <= innerWidth && btns.length === 3 && btns.every(b => { const br = b.getBoundingClientRect(); return br.left >= cr.left && br.right <= cr.right + 1; });
        }""")
        check(fit375, "Song Jar + Band Jam pills fit cleanly at 375x667")
        await pg.screenshot(path=f"{SHOT_DIR}/songjar_bandjam_375.png")
        await pg.click("#sjx")

        # 7. Zero page/console errors
        check(len(page_errs) == 0, f"0 page errors (got {page_errs})")
        check(len(console_errs) == 0, f"0 console errors (got {console_errs})")

        await br.close()
    httpd.shutdown()
    print(f"\nBAND JAM TEST SUMMARY: {PASS} passed, {FAIL} failed")
    sys.exit(1 if FAIL else 0)

if __name__ == "__main__":
    asyncio.run(main())
