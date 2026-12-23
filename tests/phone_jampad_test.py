#!/usr/bin/env python3
"""Playwright phone verification: 12-Pad Jam Pad + Free Starter Voices + Phase 1 Games-to-Music.
Uses /usr/bin/google-chrome --headless=new on port 8835.
"""
import asyncio, os, sys, threading, http.server, socketserver
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from origin_pick import pick, nocam, through_invite

PORT = 8835
SHOT_DIR = "/workspace/echo/pm/jampad_shots"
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
        await pg.wait_for_timeout(100)
        t += 100
    return False

async def adopt(pg, animal="cat", child="Mia"):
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
    await wait_js(pg, "window.__echo && window.SongJar && window.JamPad && document.getElementById('play')")

async def layout_fit(pg):
    return await pg.evaluate("""() => {
        const gs = document.getElementById('gs');
        const top = document.querySelector('.top');
        const root = document.querySelector('.jp-root');
        if (!gs || !top || !root) return { ok: false, reason: 'missing elements' };
        const vw = window.innerWidth, vh = window.innerHeight;
        const rootR = root.getBoundingClientRect();
        const noScroll = root.scrollHeight <= root.clientHeight + 2 && gs.scrollHeight <= gs.clientHeight + 2;
        let headerClip = false;
        const titleEl = top.querySelector('b');
        const titleClip = !!(titleEl && titleEl.scrollWidth > titleEl.clientWidth + 1);
        for (const el of top.querySelectorAll('b, button')) {
            const r = el.getBoundingClientRect();
            if (r.right > vw + 1 || r.left < -1 || r.width < 10) headerClip = true;
        }
        const pads = [...document.querySelectorAll('.jp-pad, .jp-dpad, .jp-mpad')];
        let padClip = false;
        for (const p of pads) {
            const r = p.getBoundingClientRect();
            if (r.bottom > vh + 2 || r.right > vw + 2 || r.height < 28 || r.width < 28) padClip = true;
        }
        return { ok: noScroll && !headerClip && !titleClip && !padClip, noScroll, headerClip, titleClip, padClip, padCount: pads.length, vw, vh, rootH: Math.round(rootR.height) };
    }""")

async def main():
    httpd = start_server()
    url = f"http://127.0.0.1:{PORT}/"
    page_errors = []
    console_errors = []
    bad_responses = []

    async with async_playwright() as p:
        br = await p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=["--headless=new", "--no-sandbox", "--autoplay-policy=no-user-gesture-required"]
        )
        ctx = await br.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        pg = await ctx.new_page()
        await nocam(pg)
        pg.on("pageerror", lambda e: page_errors.append(str(e)))
        pg.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        pg.on("response", lambda r: bad_responses.append(f"{r.status} {r.url}") if r.status >= 400 else None)

        await pg.goto(url, wait_until="networkidle")
        await pg.evaluate("localStorage.clear();localStorage.setItem('echo-dev-wu','0')")
        await pg.reload(wait_until="networkidle")
        await pg.wait_for_timeout(400)

        await adopt(pg, "cat", "Mia")

        # Reset SongJar & JamPad to fresh day-1 state
        await pg.evaluate("SongJar.clear(); JamPad.clearStorage();")

        # 1. Verify starter voices (Music Box, Marimba, Flute) are free from day 1 in SongJar & Echo It Back
        starter_voices = await pg.evaluate("SongJar.unlockedVoices().map(v=>v.id)")
        check(starter_voices == ["natural", "musicbox", "marimba", "flute"],
              f"Day-1 SongJar has all 4 starter voices free: {starter_voices}")

        # Open Play -> Music menu and capture screenshot
        await pg.click("#play")
        await wait_js(pg, "document.querySelector('.pm-music')")
        await pg.wait_for_timeout(300)
        await pg.click(".pm-music")
        await wait_js(pg, "document.querySelector('.musiclist')")
        await pg.wait_for_timeout(400)
        music_labels = await pg.evaluate("[...document.querySelectorAll('.musiclist .btn .lbl')].map(x=>x.textContent.trim())")
        check("Jam Pad" in music_labels, f"Play -> Music menu lists Jam Pad ({music_labels})")
        await pg.screenshot(path=f"{SHOT_DIR}/music_menu_390.png")

        # Verify Echo It Back shows the voice switcher pill immediately on day 1
        await pg.locator(".musiclist .btn", has_text="Echo It Back").click()
        await wait_js(pg, "document.getElementById('eibvoice') && !document.getElementById('eibvoice').hidden")
        eib_voice_visible = await pg.evaluate("(() => { const b = document.getElementById('eibvoice'); return b && !b.hidden; })()")
        check(eib_voice_visible, "Echo It Back shows voice pill immediately on day 1 (Music Box/Marimba/Flute free)")
        await pg.click("#quit")
        await wait_js(pg, "document.getElementById('play')")

        # 2. Open Jam Pad from Play -> Music
        await pg.click("#play")
        await wait_js(pg, "document.querySelector('.pm-music')")
        await pg.click(".pm-music")
        await wait_js(pg, "document.querySelector('.musiclist')")
        await pg.locator(".musiclist .btn", has_text="Jam Pad").click()
        await wait_js(pg, "document.querySelector('.jp-root') && document.querySelectorAll('.jp-pad').length === 12")
        await pg.wait_for_timeout(200)

        # Check 390x844 layout fit & starter instruments
        fit390 = await layout_fit(pg)
        check(fit390["ok"], f"Jam Pad fits 390x844 with 0 scroll / 0 clipping: {fit390}")
        inst_ids = await pg.evaluate("[...document.querySelectorAll('.jp-inst')].map(b=>b.dataset.inst)")
        check(inst_ids == ["cozy_kit", "sub_bass", "natural", "musicbox", "marimba", "flute"],
              f"Jam Pad shows ONLY the 6 free starter instruments (no locked slots): {inst_ids}")

        # 3. Record Cozy Kit drum loop on Pad 1 (slot 0)
        await pg.evaluate("JamPad.setBpm(118)")
        await pg.click('.jp-pad[data-slot="0"]')
        check(await wait_js(pg, "JamPad.state().countInSlot === 0", 2000), "Tapping empty Pad 1 starts 4-beat count-in")
        check(await wait_js(pg, "JamPad.state().recSlot === 0", 5000), "Count-in transitions Pad 1 into recording")

        for note in [0, 2, 1, 2, 0, 3]:
            await pg.locator(f'.jp-dpad[data-note="{note}"]').dispatch_event("pointerdown")
            await pg.wait_for_timeout(160)

        await pg.click('.jp-pad[data-slot="0"]')
        await pg.wait_for_timeout(200)
        st1 = await pg.evaluate("JamPad.state()")
        check(st1["tracks"][0] is not None and st1["tracks"][0]["inst"] == "cozy_kit" and not st1["tracks"][0]["muted"] and st1["tracks"][0]["count"] >= 2,
              f"Pad 1 recorded Cozy Kit loop and is playing: {st1['tracks'][0]}")

        await pg.screenshot(path=f"{SHOT_DIR}/jampad_drums_390.png")

        # 4. Switch to Deep Sub Bass and record a bass groove on Pad 2 (slot 1)
        await pg.click('.jp-inst[data-inst="sub_bass"]')
        await wait_js(pg, "document.querySelectorAll('.jp-mpad').length === 8")
        check(await pg.evaluate("document.querySelectorAll('.jp-mpad').length === 8"), "Deep Sub Bass renders 8 scale-locked note pads")

        await pg.click('.jp-pad[data-slot="1"]')
        check(await wait_js(pg, "JamPad.state().recSlot === 1", 5000), "Pad 2 enters recording for Deep Sub Bass")
        for note in [0, 3, 4, 0]:
            await pg.locator(f'.jp-mpad[data-note="{note}"]').dispatch_event("pointerdown")
            await pg.wait_for_timeout(180)
        await pg.click('.jp-pad[data-slot="1"]')
        await pg.wait_for_timeout(200)
        st2 = await pg.evaluate("JamPad.state()")
        check(st2["tracks"][0] is not None and st2["tracks"][1] is not None and st2["tracks"][1]["inst"] == "sub_bass",
              f"Both Pad 1 (Cozy Kit) and Pad 2 (Deep Sub Bass) are active together: {[st2['tracks'][0], st2['tracks'][1]]}")

        await pg.screenshot(path=f"{SHOT_DIR}/jampad_bass_390.png")

        # 5. Test 375x667 compact viewport layout fit
        await pg.set_viewport_size({"width": 375, "height": 667})
        await pg.wait_for_timeout(200)
        fit375 = await layout_fit(pg)
        check(fit375["ok"], f"Jam Pad fits 375x667 with 0 scroll / 0 clipping: {fit375}")
        await pg.screenshot(path=f"{SHOT_DIR}/jampad_375.png")
        await pg.set_viewport_size({"width": 390, "height": 844})
        await pg.wait_for_timeout(150)

        # 6. Toggle Pad 1 mute & clear Pad 2 with Clear mode
        await pg.click("#jp-play")
        await pg.wait_for_timeout(120)
        await pg.click('.jp-pad[data-slot="0"]')
        await pg.wait_for_timeout(100)
        check(await pg.evaluate("JamPad.state().tracks[0].muted === true"), "Tapping Pad 1 toggles mute state cleanly")
        await pg.click('.jp-pad[data-slot="0"]')
        await pg.wait_for_timeout(100)
        check(await pg.evaluate("JamPad.state().tracks[0].muted === false"), "Tapping Pad 1 again unmutes it")

        await pg.click("#jp-erase")
        await pg.click('.jp-pad[data-slot="1"]')
        await pg.wait_for_timeout(100)
        check(await pg.evaluate("JamPad.state().tracks[1] === null && JamPad.state().tracks[0] !== null"),
              "Clear mode wipes Pad 2 while keeping Pad 1 intact")

        # Exit Jam Pad cleanly
        await pg.click("#quit")
        await wait_js(pg, "document.getElementById('play')")
        check(await pg.evaluate("JamPad.state() === null && !document.getElementById('jp-tempo')"),
              "Done cleanly stops JamPad and removes top-bar controls")

        # 7. Verify Jam Pad persistence across page reload
        await pg.reload(wait_until="networkidle")
        await wait_js(pg, "window.__echo && window.JamPad && document.getElementById('play')")
        await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")
        persisted_reload = await pg.evaluate("(() => { const d = JamPad.load(); return d.bpm === 118 && d.tracks[0] && d.tracks[0].inst === 'cozy_kit'; })()")
        check(persisted_reload, "Jam Pad tracks & BPM persist across page reload")

        # 8. Verify Meadow Dash "Your run song" + Phase 1 game-milestone unlock banner + "Try in Jam Pad"
        await pg.evaluate("""() => {
            SongJar.clear();
            const res = SongJar.recordGameStats({ dashBursts: 1, dashBestDist: 145 });
            const unlock = res.newlyUnlocked[0];
            __echo.openJamPad();
            JamPad.stop();
            const topB = document.querySelector('.top b');
            if (topB) topB.textContent = 'Meadow Dash';
            const gs = document.getElementById('gs');
            gs.className = 'scene rungame';
            gs.style.background = 'linear-gradient(180deg,#8ED6FF 0%,#D8F4B8 100%)';
            __echo.endCard({
                game: 'run',
                unit: 'm',
                score: 145,
                was: 80,
                best: 145,
                isBest: true,
                firstEver: false,
                t0: Date.now() - 30000,
                extra: ['12 notes · 1 burst'],
                jarNotes: 12,
                jarPhrase: { id: 'sunbeam', title: 'Sunbeam Hop', steps: [0,2,4,2] },
                jamUnlock: unlock,
                runSong: { steps: [0, 2, 4, 2, 4, 5, 4, 2], bpm: 108, fam: 'twitchel' },
                onAgain: () => {}
            });
        }""")
        await wait_js(pg, "document.getElementById('g2runsong') && document.getElementById('g2unlock')")
        await pg.wait_for_timeout(300)
        end_checks = await pg.evaluate("""() => {
            const card = document.querySelector('.g2card');
            const unlockTxt = document.getElementById('g2unlock')?.textContent || '';
            const hasPlay = !!document.getElementById('g2rsplay');
            const hasSave = !!document.getElementById('g2rssave');
            const hasBandJam = !!(card && card.querySelector('.sjbj, .eibband, [data-bjstyle]'));
            const r = card.getBoundingClientRect();
            const fits = r.bottom <= window.innerHeight + 2 && r.top >= 0;
            return { unlockTxt, hasPlay, hasSave, hasBandJam, fits, bottom: Math.round(r.bottom), vh: window.innerHeight };
        }""")
        check(end_checks["hasPlay"] and end_checks["hasSave"] and not end_checks["hasBandJam"] and end_checks["fits"],
              f"Meadow Dash end card fits & shows Hear your run + Save tune with NO Band Jam pills: {end_checks}")
        check("New sound unlocked!" in end_checks["unlockTxt"] and "Steel Drum" in end_checks["unlockTxt"],
              f"End card shows Steel Drum unlock banner: {end_checks['unlockTxt']}")

        await pg.screenshot(path=f"{SHOT_DIR}/dash_run_song_390.png")

        # Click "Hear your run" and "Save tune" -> verify saved to Song Jar My tunes
        await pg.click("#g2rsplay")
        await pg.wait_for_timeout(150)
        await pg.click("#g2rssave")
        await pg.wait_for_timeout(150)
        saved_run = await pg.evaluate("SongJar.myTunes().some(t => t.title === 'My Run Song' && t.steps.length === 8)")
        check(saved_run, "Tapping Save tune on Meadow Dash end card saves 'My Run Song' to Song Jar My tunes")

        # Click "Try in Jam Pad" -> opens Jam Pad directly with Steel Drum selected!
        await pg.click("#g2tryjam")
        await wait_js(pg, "document.querySelector('.jp-root') && JamPad.state().selectedInst === 'steel_drum'")
        steel_selected = await pg.evaluate('''JamPad.state().selectedInst === 'steel_drum' && !!document.querySelector('.jp-inst.on[data-inst="steel_drum"]')''')
        check(steel_selected, "Tapping 'Try in Jam Pad' opens Jam Pad directly with Steel Drum selected")
        await pg.click("#quit")
        await wait_js(pg, "document.getElementById('play')")

        # 9. Verify persistence across Farewell -> New Echo (clear Echo save only, adopt brand-new fox Echo)
        await pg.evaluate("window.__wiped=1;localStorage.removeItem('echo-proto-v1');")
        await pg.reload(wait_until="networkidle")
        await pg.wait_for_timeout(300)
        await adopt(pg, "fox", "Mia")
        cross_echo = await pg.evaluate("""() => {
            const sj = SongJar.load();
            const jp = JamPad.load();
            return {
                newKind: __echo.state.kind,
                hasSteelDrum: sj.jamUnlocks.includes('steel_drum'),
                hasRunSong: sj.myTunes.some(t => t.title === 'My Run Song'),
                hasTrack0: !!(jp.tracks[0] && jp.tracks[0].inst === 'cozy_kit')
            };
        }""")
        check(cross_echo["newKind"] == "fox" and cross_echo["hasSteelDrum"] and cross_echo["hasRunSong"] and cross_echo["hasTrack0"],
              f"Jam Pad tracks, unlocked Steel Drum, and saved My Run Song survive Farewell -> New Echo: {cross_echo}")

        # 10. Dec 22 (Daniel): the background theme kept playing through Jam Pad. It must stop on entering Jam Pad, stay off while
        #     jamming, and come back on Done. Same for Duet; the Song Jar silences it while open (browse + playback) and restores it on close.
        BG="(()=>({playing:Music.playing||null,level:+Music.level.toFixed(2)}))()"
        async def settle_home():
            await wait_js(pg, "document.getElementById('play') && Music.playing && /^bg_/.test(Music.playing)")
            await pg.wait_for_timeout(2500)   # let any talk duck finish
        async def open_music(label):
            for _ in range(4):
                if 'Just listen' in await pg.evaluate("document.body.innerText"):
                    await pg.evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Just listen')).click()")
                    await pg.wait_for_timeout(1500)
                    for _ in range(10):
                        await pg.mouse.click(180, 250); await pg.wait_for_timeout(500)
                        if await pg.locator('#play').count(): break
                await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''")
                await pg.click("#play"); await pg.wait_for_timeout(400)
                if await pg.locator('.pm-music').count():
                    await pg.click('.pm-music'); await pg.wait_for_timeout(400)
                if await pg.locator('.choices .btn', has_text=label).count():
                    await pg.locator('.choices .btn', has_text=label).first.click(); return
            raise AssertionError('could not open ' + label)

        await settle_home()
        home_bg = await pg.evaluate(BG)
        check(bool(home_bg["playing"]) and home_bg["playing"].startswith("bg_"), f"Home theme loop is playing before Jam Pad: {home_bg}")
        await pg.evaluate("__echo.openJamPad()")
        await wait_js(pg, "document.querySelector('.jp-root')")
        await pg.wait_for_timeout(800)
        bg = await pg.evaluate(BG)
        check(bg["playing"] is None, f"Entering Jam Pad stops the background theme: {bg}")
        await pg.click('.jp-pad[data-slot="2"]'); await pg.wait_for_timeout(500)
        await pg.click('.jp-inst[data-inst="sub_bass"]'); await pg.wait_for_timeout(300)
        await pg.locator('.jp-mpad[data-note="0"]').dispatch_event("pointerdown"); await pg.wait_for_timeout(300)
        await pg.click("#jp-play"); await pg.wait_for_timeout(300)
        await pg.click("#jp-play"); await pg.wait_for_timeout(300)
        await pg.evaluate("document.body.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))"); await pg.wait_for_timeout(300)
        bg = await pg.evaluate(BG)
        check(bg["playing"] is None, f"Theme stays off while jamming (pad tap, instrument switch, pause/play, taps): {bg}")
        await pg.click("#quit")
        await settle_home()
        bg = await pg.evaluate(BG)
        check(bool(bg["playing"]) and bg["playing"].startswith("bg_") and bg["level"] > 0.5, f"Done from Jam Pad resumes the Home theme: {bg}")

        # Duet: theme off throughout, back on Done; 2 pad rows + 8-note Friend/You trays fit with row-2 pads and labels inside the viewport
        await pg.evaluate("""(()=>{const b=JSON.parse(localStorage.getItem('echo-songbook-v1')||'{}');b.progress=b.progress||{};
          for(const k in b.progress){const p=b.progress[k];p.ml=p.ml||{};p.ml.level=5;p.len=8}
          localStorage.setItem('echo-songbook-v1',JSON.stringify(b));try{SongJar.unlockAll(true)}catch(e){};try{SongJar.setSparkle(true)}catch(e){}})()""")
        DUET_FIT="""(()=>{const ps=[...document.querySelectorAll('#duet .eibpad')],vh=innerHeight;
          if(!ps.length)return {ok:false,why:'no pads'};
          const mt=Math.max(...ps.map(p=>p.getBoundingClientRect().top)),r2=ps.filter(p=>p.getBoundingClientRect().top>=mt-2);
          const bad=r2.filter(p=>{const r=p.getBoundingClientRect(),a=getComputedStyle(p,'::after');const lh=parseFloat(a.lineHeight)||8;
            const labBottom=a.content!=='none'&&p.dataset.sol?r.bottom+Math.abs(parseFloat(a.bottom)||0):r.bottom;return r.bottom>vh||labBottom>vh}).map(p=>p.dataset.sol);
          const bub=document.getElementById('b').getBoundingClientRect(),pair=document.getElementById('duetpair').getBoundingClientRect();
          return {ok:!bad.length&&pair.top>=bub.bottom-2,bad,vh,row2:r2.length,two:!!document.querySelector('#duet .eibpads.two'),
            askTwo:!!document.querySelector('#duet .eibask.two'),ansTwo:!!document.querySelector('#duet .eibans.two'),
            bubBottom:Math.round(bub.bottom),pairTop:Math.round(pair.top),appFits:document.getElementById('app').scrollHeight<=document.getElementById('app').clientHeight}})()"""
        for (w, h) in [(390, 844), (375, 667), (430, 932)]:
            await pg.set_viewport_size({"width": w, "height": h}); await pg.wait_for_timeout(300)
            await settle_home()
            await open_music("Duet")
            await wait_js(pg, "document.getElementById('duet') && window.Duet && Duet.cur")
            for _ in range(50):
                await pg.wait_for_timeout(300)
                if await pg.evaluate("Duet.cur && Duet.cur.phase==='child'"): break
            bg = await pg.evaluate(BG)
            check(bg["playing"] is None, f"{w}x{h}: entering Duet stops the background theme: {bg}")
            pads = await pg.evaluate("[...document.querySelectorAll('#duet .eibpad')].map(p=>+p.dataset.pad)")
            for k in range(8):
                if not await pg.evaluate("Duet.cur && Duet.cur.phase==='child'"): break
                await pg.locator(f'#duet .eibpad[data-pad="{pads[k % len(pads)]}"]').tap(); await pg.wait_for_timeout(220)
            await pg.wait_for_timeout(700)
            bg = await pg.evaluate(BG)
            check(bg["playing"] is None, f"{w}x{h}: theme stays off while playing Duet notes: {bg}")
            fit = await pg.evaluate(DUET_FIT)
            check(fit["two"] and fit["askTwo"] and fit["ansTwo"] and fit["ok"] and fit["appFits"],
                  f"{w}x{h}: Duet 2 pad rows + 2-row Friend/You trays: every row-2 pad and label inside the viewport, Echoes below the bubble: {fit}")
            if w in (390, 375):
                os.makedirs("/workspace/echo/pm/jampad_bgm_shots", exist_ok=True)
                await pg.screenshot(path=f"/workspace/echo/pm/jampad_bgm_shots/duet_2row_{w}.png")
            await pg.click("#quit")
            await settle_home()
            bg = await pg.evaluate(BG)
            check(bool(bg["playing"]) and bg["playing"].startswith("bg_") and bg["level"] > 0.5, f"{w}x{h}: Done from Duet resumes the Home theme: {bg}")
        await pg.set_viewport_size({"width": 390, "height": 844}); await pg.wait_for_timeout(300)

        # Song Jar
        await settle_home()
        await pg.evaluate("__echo.openSongJar()"); await pg.wait_for_timeout(1200)
        bg = await pg.evaluate(BG)
        check(bg["level"] <= 0.01, f"Opening the Song Jar silences the background theme: {bg}")
        if await pg.locator('.sjwrap [data-sjbj]').count():
            await pg.locator('.sjwrap [data-sjbj]').first.click(); await pg.wait_for_timeout(1200)
        bg = await pg.evaluate(BG)
        check(bg["level"] <= 0.01, f"Theme stays silent during Song Jar Band Jam playback: {bg}")
        await pg.evaluate("document.querySelector('.sjwrap').click()")
        await pg.wait_for_timeout(2000)
        bg = await pg.evaluate(BG)
        check(not await pg.evaluate("!!document.querySelector('.sjwrap')") and bg["level"] > 0.5 and bool(bg["playing"]),
              f"Closing the Song Jar brings the Home theme back: {bg}")

        await br.close()

    httpd.shutdown()
    check(len(page_errors) == 0, f"0 page errors (got {page_errors})")
    check(len(console_errors) == 0, f"0 console errors (got {console_errors})")
    check(len(bad_responses) == 0, f"0 404/5xx responses (got {bad_responses})")

    print(f"\nSUMMARY: {PASS} passed, {FAIL} failed")
    sys.exit(1 if FAIL else 0)

if __name__ == "__main__":
    asyncio.run(main())
