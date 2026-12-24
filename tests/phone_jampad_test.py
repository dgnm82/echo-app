#!/usr/bin/env python3
"""Playwright phone verification: 12-Pad Jam Pad + Free Starter Voices + Phase 1 Games-to-Music.
Uses /usr/bin/google-chrome --headless=new on port 8838 (own server, shut down at the end).
Dec 22 v2: instant taps (AudioBuffer start(0)), 2/4/8-bar looper (default 4), count-in, metronome, Overdub, Undo, hybrid drum pack,
rendered melodic voices, schema v2 migration, and a 375x667 / 390x844 / 430x932 layout audit with screenshots in SHOT_DIR.
"""
import asyncio, os, sys, threading, http.server, socketserver
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from origin_pick import pick, nocam, through_invite

PORT = 8838
SHOT_DIR = "/workspace/echo/pm/jampad_save_shots"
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
        const ctls = [...document.querySelectorAll('.jp-ctl, .jp-tool')];
        let ctlClip = false;
        for (const c of ctls) {
            const r = c.getBoundingClientRect();
            if (r.right > vw + 1 || r.left < -1 || r.bottom > vh + 1 || c.scrollWidth > c.clientWidth + 1 || r.height < 24) ctlClip = true;
        }
        const tops = [...document.querySelectorAll('.jp-ctl')].map(c => c.getBoundingClientRect().top);
        const ctlRows = tops.length && Math.max(...tops) - Math.min(...tops) < 6 ? 1 : 2;
        const st = document.querySelector('.jp-status');
        let statusClip = false;
        if (st) {   // every status word must fit whole (a text range wider than the box means an ellipsis)
            const keep = st.textContent;
            for (const t of ['Tap a pad!', 'Tap \u25b6 to jam!', 'Pick a loop!', 'Recording!', 'Adding on!', 'Get ready\u2026 4', 'Tap to clear', 'Undone!', keep]) {
                st.textContent = t; const rg = document.createRange(); rg.selectNodeContents(st);
                if (rg.getBoundingClientRect().width > st.getBoundingClientRect().width + .5) statusClip = t;
            }
            st.textContent = keep;
        }
        let padTextClip = false;   // pad number / icon / label never overlap or spill out of a loop pad
        const hit = (a, b) => a.left < b.right - .5 && a.right > b.left + .5 && a.top < b.bottom - .5 && a.bottom > b.top + .5;
        for (const p of document.querySelectorAll('.jp-pad')) {
            const pr = p.getBoundingClientRect();
            const tags = [...p.querySelectorAll('.jp-pad-num,.jp-pad-len')].map(e => e.getBoundingClientRect());
            for (const c of p.querySelectorAll('.jp-pad-num,.jp-pad-len,.jp-pad-ico,.jp-pad-lbl,.jp-pad-rec,.jp-pad-big,.jp-pad-plus')) {
                const r = c.getBoundingClientRect();
                if (r.top < pr.top - .5 || r.bottom > pr.bottom + .5 || r.left < pr.left - .5 || r.right > pr.right + .5) padTextClip = p.dataset.slot + ':' + c.className + ' outside pad ' + [r.left,r.top,r.right,r.bottom].map(Math.round) + ' in ' + [pr.left,pr.top,pr.right,pr.bottom].map(Math.round);
                if (!c.matches('.jp-pad-num,.jp-pad-len') && tags.some(t => hit(r, t))) padTextClip = p.dataset.slot + ':' + c.className + ' over number';
            }
        }
        const hOverflow = document.documentElement.scrollWidth > vw + 1 || root.scrollWidth > root.clientWidth + 1;
        const ok = noScroll && !headerClip && !titleClip && !padClip && !ctlClip && ctlRows === 1 && !statusClip && !padTextClip && !hOverflow;
        return { ok, noScroll, headerClip, titleClip, padClip, ctlClip, ctlRows, statusClip, padTextClip, hOverflow, padCount: pads.length, ctlCount: ctls.length, vw, vh, rootH: Math.round(rootR.height) };
    }""")

# Every AudioBufferSourceNode start + every pointerdown, to measure tap -> sound start (handler delay + scheduled offset)
TAP_HOOK = r'''
window.__st=[];window.__tap=0;
document.addEventListener('pointerdown',()=>{window.__tap=performance.now()},true);
(()=>{const o=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(w){
  window.__st.push({w:w==null?0:w,now:this.context.currentTime,wall:performance.now()});return o.apply(this,arguments)}})();
'''
TAP_DELAY = """(()=>{const t=window.__tap,s=window.__st.filter(x=>x.wall>=t);if(!s.length)return null;const f=s[0];
  const sched=Math.max(0,(f.w>0?f.w-f.now:0))*1000;return {handler:+(f.wall-t).toFixed(2),sched:+sched.toFixed(2),total:+(f.wall-t+sched).toFixed(2)}})()"""
ALL_INST = ['cozy_kit','sub_bass','natural','musicbox','marimba','flute','bouncy_beat','funky_clav','kalimba','steel_drum','space_pad','synth_lead','kit_808']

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
        await ctx.add_init_script(TAP_HOOK)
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
        st0 = await pg.evaluate("JamPad.state()")
        check(st0["bars"] == 4 and st0["metronome"] and not st0["countIn"] and not st0["overdub"],
              f"v2 defaults: 4-bar loops, click on, count-in off, overdub off: {st0}")
        await pg.click('.jp-pad[data-slot="0"]')
        check(await wait_js(pg, "JamPad.state().recSlot === 0 && JamPad.state().recLen === 64", 400),
              "Tapping empty Pad 1 records at once (no count-in by default), 4 bars = 64 steps")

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
        check(await wait_js(pg, "JamPad.state().recSlot === 1", 3000), "Pad 2 (loops playing) arms and starts recording Deep Sub Bass on the next bar line")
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

        # 6b. Dec 22 v2: instant taps, hybrid sounds, real looper (bars, click, count-in, overdub, undo)
        await pg.evaluate("[...JamPad.INSTRUMENTS].filter(x=>!x.starter).forEach(x=>SongJar.unlockJam(x.id))")
        await pg.evaluate("JamPad.selectInstrument('cozy_kit')")
        if await pg.evaluate("JamPad.state().playing"):
            await pg.click("#jp-play")
        await wait_js(pg, "JamAudio.drumsReady()", 5000)
        await pg.wait_for_timeout(600)   # background renders finish

        # all 14 instruments have every pad ready as a decoded / rendered buffer
        ready = await pg.evaluate("Object.fromEntries(JamPad.INSTRUMENTS.map(x=>[x.id, JamPad.ready(x.id)]))")
        check(len(ready) == 14 and all(ready.values()), f"All 14 instruments (6 starter + 8 bonus incl. Glockenspiel) have every pad ready as a decoded / rendered buffer (incl. Echo's preloaded notes): {ready}")
        lat = {}
        for inst in ALL_INST:
            await pg.evaluate(f"JamPad.selectInstrument('{inst}')")
            await pg.wait_for_timeout(120)
            sel = ".jp-dpad" if inst in ("cozy_kit", "bouncy_beat", "kit_808") else ".jp-mpad"
            vals = []
            for note in ([0, 1, 2, 3] if sel == ".jp-dpad" else [0, 3, 5, 7]):
                await pg.evaluate("window.__st=[]")
                await pg.locator(f'{sel}[data-note="{note}"]').dispatch_event("pointerdown")
                await pg.wait_for_timeout(110)
                vals.append(await pg.evaluate(TAP_DELAY))
            lat[inst] = vals
        worst = {k: (max(v["total"] for v in vs) if all(vs) else None) for k, vs in lat.items()}
        check(all(w is not None and w < 10 for w in worst.values()), f"Live taps on all 14 instruments start sound in < 10 ms (worst per instrument, ms): {worst}")
        check(all(v["sched"] == 0 for vs in lat.values() for v in vs if v), "Live taps have 0 ms scheduling delay (AudioBufferSourceNode.start(0))")
        live = await pg.evaluate("JamAudio.live.map(x=>x.delayMs)")
        check(len(live) > 0 and max(live) < 1, f"JamAudio reports 0 ms start offset for live taps (max {max(live) if live else None} ms)")
        drums = await pg.evaluate("""() => { const out = {}; for (const k of JamAudio.DRUM_KITS) for (let p = 0; p < 4; p++) {
              const b = JamAudio.buffer(k, p); const d = b.getChannelData(0); let mx = 0; for (const v of d) mx = Math.max(mx, Math.abs(v));
              let i = 0; while (i < d.length && Math.abs(d[i]) < mx * .01) i++;
              out[k + '_' + p] = { leadMs: +(i / b.sampleRate * 1000).toFixed(2), ms: Math.round(b.duration * 1000) }; } return out; }""")
        check(all(v["leadMs"] < 2 for v in drums.values()), f"Decoded drum one-shots start within 2 ms (no MP3 leading silence): {drums}")
        notes_ok = await pg.evaluate("""() => { let n = 0, bad = []; for (const inst of JamPad.INSTRUMENTS) { if (inst.type !== 'melody' || inst.id === 'natural') continue;
              for (const m of [40, 62, 77, 89]) { const b = JamAudio.renderNote(inst.id, m); const d = b && b.getChannelData(0); let pk = 0, nan = false;
                if (d) for (const v of d) { if (!(v === v)) nan = true; pk = Math.max(pk, Math.abs(v)); }
                if (!d || nan || pk > 1 || pk < .3) bad.push(inst.id + ':' + m); n++; } } return { n, bad }; }""")
        check(not notes_ok["bad"], f"Rendered melodic voices are clean (no NaN, peak 0.3-1.0) across {notes_ok['n']} test notes: {notes_ok['bad']}")
        await pg.evaluate("JamPad.selectInstrument('cozy_kit')")
        await pg.wait_for_timeout(150)

        # 2 / 4 / 8 bar selector
        seen = []
        for _ in range(3):
            await pg.click("#jp-bars"); await pg.wait_for_timeout(80)
            seen.append((await pg.evaluate("JamPad.state().bars"), await pg.evaluate("document.getElementById('jp-bars').textContent.trim()")))
        check([s[0] for s in seen] == [8, 2, 4] and all(f"{b} bars" in t for b, t in seen), f"Loop length pill cycles 4 -> 8 -> 2 -> 4 bars: {seen}")
        await pg.evaluate("JamPad.setBars(2)")

        # record a 2-bar Cozy Kit loop on Pad 5 with the click on
        m0 = await pg.evaluate("JamAudio.metroCount")
        await pg.click('.jp-pad[data-slot="4"]')
        check(await wait_js(pg, "JamPad.state().recSlot === 4 && JamPad.state().recLen === 32", 400), "With 2 bars chosen, Pad 5 records a 32-step loop at once")
        for note in [0, 2, 1, 2]:
            await pg.locator(f'.jp-dpad[data-note="{note}"]').dispatch_event("pointerdown")
            await pg.wait_for_timeout(260)
        await pg.screenshot(path=f"{SHOT_DIR}/recording_390.png")
        check(await wait_js(pg, "JamPad.state().recSlot === -1 && JamPad.state().tracks[4]", 6000), "Pad 5 take ends by itself after one 2-bar pass and keeps looping")
        st5 = await pg.evaluate("JamPad.state()")
        m1 = await pg.evaluate("JamAudio.metroCount")
        check(st5["tracks"][4]["len"] == 32 and st5["tracks"][4]["count"] >= 3 and st5["undoDepth"] >= 1 and m1 - m0 >= 6,
              f"Pad 5 saved a 2-bar loop with the soft click ticking through the take: {st5['tracks'][4]}, clicks {m1 - m0}")

        # armed state: loops playing -> an empty pad pulses until the next bar line
        await pg.click('.jp-pad[data-slot="5"]')
        armed = await pg.evaluate("(()=>{const s=JamPad.state();const p=document.querySelector('.jp-pad[data-slot=\"5\"]');return {arm:s.armSlot,rec:s.recSlot,cls:p.className}})()")
        check(armed["arm"] == 5 or armed["rec"] == 5, f"While loops play, tapping an empty pad arms it for the next bar line: {armed}")
        if armed["arm"] == 5:
            check("armed" in armed["cls"], f"Armed pad shows the pulsing ring: {armed['cls']}")
            await pg.screenshot(path=f"{SHOT_DIR}/armed_390.png")
        check(await wait_js(pg, "JamPad.state().recSlot === 5", 2600), "Armed Pad 6 starts recording on the next bar line")
        pos = await pg.evaluate("JamPad.position()")
        await pg.click('.jp-pad[data-slot="5"]'); await pg.wait_for_timeout(120)
        check(await pg.evaluate("JamPad.state().recSlot === -1 && JamPad.state().tracks[5] === null"), "Tapping a recording pad with no notes ends the take and leaves it empty")

        # metronome off: no clicks while a pad records
        await pg.click("#jp-metro"); await pg.wait_for_timeout(80)
        check(await pg.evaluate("JamPad.state().metronome === false && document.getElementById('jp-metro').getAttribute('aria-pressed') === 'false'"), "Click toggle turns the metronome off")
        await pg.click('.jp-pad[data-slot="6"]')
        await wait_js(pg, "JamPad.state().recSlot === 6", 2600)
        mc = await pg.evaluate("JamAudio.metroCount"); await pg.wait_for_timeout(1200)
        check(await pg.evaluate("JamAudio.metroCount") == mc, "No metronome clicks while recording with the click off")
        await pg.click('.jp-pad[data-slot="6"]'); await pg.wait_for_timeout(100)
        await pg.click("#jp-metro"); await pg.wait_for_timeout(80)
        check(await pg.evaluate("JamPad.state().metronome === true"), "Click toggle turns the metronome back on")

        # Overdub: layer onto Pad 5 without clearing it, then Undo the layer, then Undo the original take
        c5 = st5["tracks"][4]["count"]
        await pg.click("#jp-overdub"); await pg.wait_for_timeout(80)
        check(await pg.evaluate("JamPad.state().overdub === true && document.querySelector('.jp-pad[data-slot=\"4\"]').classList.contains('layerable')"), "Overdub toggle on; filled pads show they can take a layer")
        await pg.click('.jp-pad[data-slot="4"]')
        check(await wait_js(pg, "JamPad.state().recSlot === 4 && JamPad.state().recOverdub", 2600), "Overdub arms Pad 5 and records a layer pass on the next bar line")
        for note in [3, 3, 1]:
            await pg.locator(f'.jp-dpad[data-note="{note}"]').dispatch_event("pointerdown")
            await pg.wait_for_timeout(380)
        fit = await layout_fit(pg)
        check(fit["ok"], f"Overdub state fits cleanly: {fit}")
        await pg.screenshot(path=f"{SHOT_DIR}/overdub_390.png")
        check(await wait_js(pg, "JamPad.state().recSlot === -1", 5000), "Overdub pass ends after one loop")
        od = await pg.evaluate("JamPad.state()")
        check(od["tracks"][4] and od["tracks"][4]["count"] > c5 and od["tracks"][4]["len"] == 32 and not od["tracks"][4]["muted"],
              f"Overdub layered new hits onto Pad 5 (was {c5}): {od['tracks'][4]}")
        await pg.click("#jp-undo"); await pg.wait_for_timeout(120)
        check(await pg.evaluate(f"JamPad.state().tracks[4] && JamPad.state().tracks[4].count === {c5}"), "Undo removes only the last overdub pass")
        await pg.click("#jp-undo"); await pg.wait_for_timeout(120)
        check(await pg.evaluate("JamPad.state().tracks[4] === null && JamPad.state().tracks[0] !== null"), "Undo again takes back Pad 5's first take; Pad 1 is untouched")
        await pg.click("#jp-overdub"); await pg.wait_for_timeout(80)

        # Undo during a take cancels just that take
        await pg.click('.jp-pad[data-slot="7"]')
        await wait_js(pg, "JamPad.state().recSlot === 7", 2600)
        await pg.locator('.jp-dpad[data-note="0"]').dispatch_event("pointerdown"); await pg.wait_for_timeout(150)
        await pg.click("#jp-undo"); await pg.wait_for_timeout(150)
        check(await pg.evaluate("JamPad.state().recSlot === -1 && JamPad.state().tracks[7] === null && JamPad.state().tracks[0] !== null"), "Undo during a take cancels it cleanly")

        # optional count-in: off by default; on -> 4 beats, an early tap just before beat 1 lands on step 1
        await pg.click("#jp-play"); await pg.wait_for_timeout(100)
        await pg.click("#jp-count"); await pg.wait_for_timeout(80)
        check(await pg.evaluate("JamPad.state().countIn === true"), "Count-in toggle turns the 4-beat count-in on")
        await pg.click('.jp-pad[data-slot="8"]')
        check(await wait_js(pg, "JamPad.state().countInSlot === 8 && /Get ready/.test(document.getElementById('jp-status').textContent)", 500), "With count-in on, Pad 9 counts 4 beats first")
        fit = await layout_fit(pg)
        check(fit["ok"] and await pg.evaluate("/Get ready… [1-4]$/.test(document.getElementById('jp-status').textContent)"), f"Count-in state fits and counts 4-3-2-1: {fit}")
        await pg.screenshot(path=f"{SHOT_DIR}/countin_390.png")
        await wait_js(pg, "JamPad.position() !== null && JamPad.position() > -1.6", 3000)
        await pg.locator('.jp-dpad[data-note="1"]').dispatch_event("pointerdown")
        check(await wait_js(pg, "JamPad.state().recSlot === 8", 1500), "Recording starts right after the count-in")
        await pg.wait_for_timeout(500)
        await pg.locator('.jp-dpad[data-note="0"]').dispatch_event("pointerdown")
        check(await wait_js(pg, "JamPad.state().recSlot === -1 && JamPad.state().tracks[8]", 5000), "Count-in take saves after one pass")
        early = await pg.evaluate("JamPad.load().tracks[8]")
        check(early and any(e["tick"] == 0 and e["note"] == 1 for e in early["events"]), f"A tap just before beat 1 is kept on step 1, not dropped: {early}")
        await pg.click("#jp-count"); await pg.wait_for_timeout(80)
        await pg.evaluate("JamPad.clearSlot(8); JamPad.setBars(4)")

        # layout + screenshots on 3 phones: idle drums, recording, armed, melodic deck
        for (w, h) in [(375, 667), (390, 844), (430, 932)]:
            await pg.set_viewport_size({"width": w, "height": h}); await pg.wait_for_timeout(250)
            if await pg.evaluate("JamPad.state().playing"):
                await pg.click("#jp-play"); await pg.wait_for_timeout(100)
            await pg.evaluate("JamPad.selectInstrument('kit_808')"); await pg.wait_for_timeout(120)
            fit = await layout_fit(pg)
            check(fit["ok"], f"{w}x{h}: Jam Pad + loop controls fit with 0 scroll / overflow / clipping: {fit}")
            await pg.screenshot(path=f"{SHOT_DIR}/drums808_{w}.png")
            await pg.click('.jp-pad[data-slot="9"]'); await pg.wait_for_timeout(200)
            await pg.locator('.jp-dpad[data-note="3"]').dispatch_event("pointerdown"); await pg.wait_for_timeout(120)
            fit = await layout_fit(pg)
            check(fit["ok"] and await pg.evaluate("JamPad.state().recSlot === 9"), f"{w}x{h}: recording state fits: {fit}")
            await pg.screenshot(path=f"{SHOT_DIR}/recording_{w}.png")
            await pg.click("#jp-undo"); await pg.wait_for_timeout(120)
            await pg.click('.jp-pad[data-slot="10"]'); await pg.wait_for_timeout(60)
            st = await pg.evaluate("JamPad.state()")
            if st["armSlot"] == 10:
                fit = await layout_fit(pg)
                check(fit["ok"], f"{w}x{h}: armed state fits: {fit}")
                await pg.screenshot(path=f"{SHOT_DIR}/armed_{w}.png")
            await pg.click("#jp-undo"); await pg.wait_for_timeout(60)
            if await pg.evaluate("JamPad.state().recSlot === 10"):
                await pg.click("#jp-undo")
            await pg.evaluate("JamPad.selectInstrument('marimba')"); await pg.wait_for_timeout(120)
            fit = await layout_fit(pg)
            check(fit["ok"], f"{w}x{h}: melodic deck (8 note pads) fits: {fit}")
            await pg.screenshot(path=f"{SHOT_DIR}/melodic_{w}.png")
            txt = await pg.evaluate("document.querySelector('.jp-root').innerText + ' ' + document.querySelector('.top').innerText")
            check(not any(b in txt.lower() for b in ["jamming", "bond", "secret song", "undefined"]), f"{w}x{h}: no Jamming!/bond/secret song/undefined on screen")
            fonts = await pg.evaluate("[...document.querySelectorAll('.jp-root button, .jp-topbtn')].every(b=>/Fredoka/.test(getComputedStyle(b).fontFamily))")
            check(fonts, f"{w}x{h}: every Jam Pad button uses Fredoka")
        await pg.set_viewport_size({"width": 390, "height": 844}); await pg.wait_for_timeout(200)
        await pg.evaluate("JamPad.selectInstrument('cozy_kit')")
        check(await pg.evaluate("JamPad.state().tracks[0] && JamPad.state().tracks[0].inst === 'cozy_kit'"), "Pad 1's Cozy Kit loop is intact after all v2 checks")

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
        if not await pg.evaluate("!!document.querySelector('.sjwrap')"):
            print("  DEBUG Song Jar gone:", page_errors[-5:], console_errors[-5:], await pg.evaluate("[...document.querySelectorAll('.full,.screen.active,[id]')].slice(0,12).map(e=>e.className+'#'+e.id).join(' | ')"))
        await pg.evaluate("document.querySelector('.sjwrap').click()")
        await pg.wait_for_timeout(2000)
        bg = await pg.evaluate(BG)
        check(not await pg.evaluate("!!document.querySelector('.sjwrap')") and bg["level"] > 0.5 and bool(bg["playing"]),
              f"Closing the Song Jar brings the Home theme back: {bg}")

        # 11. Dec 23 (Daniel): Save Jam Pad jams to the Song Jar, play them there, open them back in Jam Pad.
        SAVE_FIT = """(() => {
            const b = document.getElementById('jp-save'), top = document.querySelector('.top');
            if (!b) return { ok: false, why: 'no save button' };
            const r = b.getBoundingClientRect(), vw = innerWidth;
            const kids = [...top.children].map(e => ({ id: e.id || e.tagName, l: e.getBoundingClientRect().left, r: e.getBoundingClientRect().right,
                clip: e.scrollWidth > e.clientWidth + 1 }));
            let overlap = false, gaps = [];
            for (let i = 1; i < kids.length; i++) { const g = kids[i].l - kids[i-1].r; gaps.push(Math.round(g)); if (g < 2) overlap = true; }
            const rg = document.createRange(); rg.selectNodeContents(b);
            const txtClip = rg.getBoundingClientRect().width > r.width + .5;
            const inside = r.left >= -1 && r.right <= vw + 1 && r.top >= -1 && r.height >= 24 && r.width >= 24;
            return { ok: inside && !overlap && !txtClip && !kids.some(k => k.clip), inside, overlap, txtClip, gaps, kids: kids.map(k => k.id + ':' + Math.round(k.l) + '-' + Math.round(k.r) + (k.clip ? ' CLIP' : '')),
                disabled: b.disabled, label: b.textContent.trim(), h: Math.round(r.height) };
        })()"""
        SJ_FIT = """(() => {
            const card = document.querySelector('.sjcard');
            if (!card) return { ok: false, why: 'no song jar' };
            const cr = card.getBoundingClientRect();
            const hOver = card.scrollWidth > card.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1;
            const items = [...document.querySelectorAll('.sjjitem')];
            const bad = [];
            const hit = (a, b) => a.left < b.right - .5 && a.right > b.left + .5 && a.top < b.bottom - .5 && a.bottom > b.top + .5;
            for (const it of items) {
                const ir = it.getBoundingClientRect();
                if (ir.left < cr.left - .5 || ir.right > cr.right + .5) bad.push('item outside card');
                const parts = [...it.querySelectorAll('.sjph-t, small, .sjdel, .sjjbtn')];
                for (const p of parts) {
                    const r = p.getBoundingClientRect();
                    if (r.left < ir.left - .5 || r.right > ir.right + .5 || r.top < ir.top - .5 || r.bottom > ir.bottom + .5) bad.push(p.className + ' outside item');
                    const rg = document.createRange(); rg.selectNodeContents(p);
                    if (rg.getBoundingClientRect().width > r.width + .5) bad.push(p.className + ' text wider than box');
                }
                for (let i = 0; i < parts.length; i++) for (let k = i + 1; k < parts.length; k++) if (hit(parts[i].getBoundingClientRect(), parts[k].getBoundingClientRect())) bad.push('overlap ' + parts[i].className + '/' + parts[k].className);
                const btns = [...it.querySelectorAll('.sjjbtn')];
                if (btns.length !== 2 || btns.some(b => b.getBoundingClientRect().height < 24)) bad.push('buttons ' + btns.length);
            }
            const txt = card.innerText.toLowerCase();
            const banned = ['bond', 'secret song', 'undefined'].filter(w => txt.includes(w));
            const bands = items.reduce((n, it) => n + it.querySelectorAll('.sjbj, [data-sjbj]').length, 0);
            return { ok: !hOver && !bad.length && !banned.length && !bands && items.length > 0, hOver, bad, banned, bands, items: items.length,
                titles: items.map(it => it.querySelector('.sjph-t').textContent), info: items.map(it => it.querySelector('small').textContent) };
        })()"""
        STARTS = "window.__st.length"

        await pg.set_viewport_size({"width": 390, "height": 844}); await pg.wait_for_timeout(200)
        await pg.evaluate("document.querySelectorAll('.full,.sjwrap').forEach(f=>f.remove());document.getElementById('overlay').innerHTML=''")
        if await pg.evaluate("!!document.querySelector('.jp-root')"):
            await pg.click("#quit"); await pg.wait_for_timeout(400)
        await pg.evaluate("(() => { JamPad.clearStorage(); const j = SongJar.load(); j.jamSongs = []; SongJar.save(j); })()")
        await pg.evaluate("__echo.openJamPad()"); await wait_js(pg, "document.querySelector('.jp-root')"); await pg.wait_for_timeout(300)
        sf = await pg.evaluate(SAVE_FIT)
        check(sf["ok"] and sf["disabled"] and sf["label"] == "Save", f"Empty board: Save sits in the top bar, dimmed/disabled, header fits: {sf}")
        await pg.screenshot(path=f"{SHOT_DIR}/jampad_save_empty_390.png")

        # record jam A: Cozy Kit on pad 1 + Deep Sub Bass on pad 2, 4 bars, 118 bpm
        await pg.evaluate("JamPad.setBpm(118); JamPad.setBars(4); JamPad.selectInstrument('cozy_kit')")
        await pg.click('.jp-pad[data-slot="0"]')
        await wait_js(pg, "JamPad.state().recSlot === 0", 2000)
        for note in [0, 1, 0, 2]:
            await pg.locator(f'.jp-dpad[data-note="{note}"]').dispatch_event("pointerdown"); await pg.wait_for_timeout(300)
        await wait_js(pg, "JamPad.state().recSlot === -1 && JamPad.state().tracks[0]", 12000)
        await pg.evaluate("JamPad.selectInstrument('sub_bass')"); await pg.wait_for_timeout(100)
        await pg.click('.jp-pad[data-slot="1"]')
        await wait_js(pg, "JamPad.state().recSlot === 1", 4000)
        for note in [0, 4, 2]:
            await pg.locator(f'.jp-mpad[data-note="{note}"]').dispatch_event("pointerdown"); await pg.wait_for_timeout(300)
        await wait_js(pg, "JamPad.state().recSlot === -1 && JamPad.state().tracks[1]", 12000)
        if await pg.evaluate("JamPad.state().playing"):
            await pg.click("#jp-play"); await pg.wait_for_timeout(200)
        sf = await pg.evaluate(SAVE_FIT)
        check(sf["ok"] and not sf["disabled"], f"With loops recorded, Save is enabled: {sf}")
        board_before = await pg.evaluate("localStorage.getItem('echo-jampad-v1')")
        jamA = await pg.evaluate("JSON.stringify(JamPad.load().tracks)")
        await pg.click("#jp-save"); await pg.wait_for_timeout(150)
        st_saved = await pg.evaluate("document.getElementById('jp-status').textContent")
        songs = await pg.evaluate("SongJar.jamSongs()")
        check(st_saved == "Saved!" and len(songs) == 1 and songs[0]["title"] == "My Jam 1" and songs[0]["bpm"] == 118 and songs[0]["bars"] == 4,
              f"Tapping Save shows 'Saved!' and stores the jam in the Song Jar: status={st_saved!r}, songs={[(s['title'], s['bpm'], s['bars']) for s in songs]}")
        check(await pg.evaluate("localStorage.getItem('echo-jampad-v1')") == board_before, "Saving never changes the active Jam Pad board (echo-jampad-v1)")
        got = [t and (t["inst"], len(t["events"])) for t in songs[0]["tracks"]] if songs else []
        check(got[:2] == [("cozy_kit", 4), ("sub_bass", 3)], f"Saved jam A keeps its tracks: {got}")
        await pg.screenshot(path=f"{SHOT_DIR}/jampad_saved_390.png")
        await pg.click("#jp-save"); await pg.click("#jp-save"); await pg.wait_for_timeout(150)
        check(len(await pg.evaluate("SongJar.jamSongs()")) == 1, "Tapping Save again on the same unchanged jam does not store a duplicate")

        # jam B: change tempo + add a Marimba loop on pad 3 -> a second distinct saved jam
        await pg.evaluate("JamPad.setBpm(85); JamPad.selectInstrument('marimba')"); await pg.wait_for_timeout(100)
        await pg.click('.jp-pad[data-slot="2"]')
        await wait_js(pg, "JamPad.state().recSlot === 2", 4000)
        for note in [2, 4, 5]:
            await pg.locator(f'.jp-mpad[data-note="{note}"]').dispatch_event("pointerdown"); await pg.wait_for_timeout(300)
        await wait_js(pg, "JamPad.state().recSlot === -1 && JamPad.state().tracks[2]", 12000)
        if await pg.evaluate("JamPad.state().playing"):
            await pg.click("#jp-play"); await pg.wait_for_timeout(200)
        await pg.click("#jp-save"); await pg.wait_for_timeout(150)
        songs = await pg.evaluate("SongJar.jamSongs()")
        jamB = await pg.evaluate("JSON.stringify(JamPad.load().tracks)")
        check(len(songs) == 2 and [s["title"] for s in songs] == ["My Jam 2", "My Jam 1"] and songs[0]["bpm"] == 85 and songs[1]["bpm"] == 118,
              f"Saving a second, different jam keeps both: {[(s['title'], s['bpm']) for s in songs]}")
        await pg.click("#quit"); await wait_js(pg, "document.getElementById('play')"); await pg.wait_for_timeout(400)

        # Song Jar on 3 phones
        for (w, h) in [(375, 667), (390, 844), (430, 932)]:
            await pg.set_viewport_size({"width": w, "height": h}); await pg.wait_for_timeout(300)
            await pg.evaluate("document.querySelectorAll('.full').forEach(f=>f.remove())")
            await pg.evaluate("__echo.openSongJar()"); await wait_js(pg, "document.querySelector('.sjwrap .sjjitem')"); await pg.wait_for_timeout(500)
            await pg.screenshot(path=f"{SHOT_DIR}/songjar_top_{w}.png")
            await pg.evaluate("(()=>{const c=document.querySelector('.sjcard'),h=document.querySelector('.sjjams').previousElementSibling;c.scrollTop = Math.max(0, Math.min(c.scrollTop + h.getBoundingClientRect().top - c.getBoundingClientRect().top - 6, c.scrollTop + document.querySelector('.sjjitem').getBoundingClientRect().bottom - c.getBoundingClientRect().bottom + 6))})()")
            await pg.wait_for_timeout(200)
            jf = await pg.evaluate(SJ_FIT)
            check(jf["ok"] and jf["items"] == 2 and all("Jam" in i and "tracks" in i and "bars" in i for i in jf["info"]),
                  f"{w}x{h}: saved Jam Pad songs render in the Song Jar with 0 horizontal scroll / clipping / overlap, no Band Jam pills: {jf}")
            await pg.screenshot(path=f"{SHOT_DIR}/songjar_jams_{w}.png")

            # Jam Pad with the Save button, on this phone size
            await pg.click("#sjx"); await pg.wait_for_timeout(300)
            await pg.evaluate("__echo.openJamPad()"); await wait_js(pg, "document.querySelector('.jp-root')"); await pg.wait_for_timeout(300)
            fit = await layout_fit(pg); sf = await pg.evaluate(SAVE_FIT)
            check(fit["ok"] and sf["ok"] and not sf["disabled"], f"{w}x{h}: Jam Pad with the Save button fits (0 clipping / overlap / scroll): {sf} / {fit['ok']}")
            await pg.screenshot(path=f"{SHOT_DIR}/jampad_save_{w}.png")
            await pg.evaluate("document.getElementById('jp-status').textContent='Saved!'")
            fit2 = await layout_fit(pg)
            check(fit2["ok"], f"{w}x{h}: 'Saved!' status fits: {fit2}")
            await pg.screenshot(path=f"{SHOT_DIR}/jampad_saved_{w}.png")
            await pg.click("#quit"); await wait_js(pg, "document.getElementById('play')"); await pg.wait_for_timeout(300)

        # playback in the Song Jar
        await pg.set_viewport_size({"width": 390, "height": 844}); await pg.wait_for_timeout(300)
        await settle_home()
        await pg.evaluate("__echo.openSongJar()"); await wait_js(pg, "document.querySelector('.sjwrap .sjjitem')"); await pg.wait_for_timeout(600)
        n0 = await pg.evaluate(STARTS)
        await pg.locator('[data-sjjplay]').first.click()
        await wait_js(pg, "JamPad.songPlaying()", 4000); await pg.wait_for_timeout(2500)
        n1 = await pg.evaluate(STARTS)
        lab = await pg.evaluate("document.querySelector('[data-sjjplay]').textContent.trim()")
        bg = await pg.evaluate(BG)
        check(n1 > n0 + 3 and "Stop" in lab and bg["level"] <= 0.01, f"Play on a saved jam starts its multi-track loop (button shows Stop, theme stays silent): starts {n0}->{n1}, {lab!r}, {bg}")
        await pg.screenshot(path=f"{SHOT_DIR}/songjar_jam_playing_390.png")
        await pg.locator('[data-sjjplay]').first.click(); await pg.wait_for_timeout(300)
        n2 = await pg.evaluate(STARTS); await pg.wait_for_timeout(1500)
        n3 = await pg.evaluate(STARTS)
        lab = await pg.evaluate("document.querySelector('[data-sjjplay]').textContent.trim()")
        check(not await pg.evaluate("JamPad.songPlaying()") and n3 <= n2 + 1 and "Play" in lab, f"Stop ends the saved jam playback: starts {n2}->{n3}, {lab!r}")

        # plays through 2 loop cycles then stops by itself (jam B: 4 bars at 85 bpm = 11.3 s per cycle)
        await pg.locator('[data-sjjplay]').first.click(); await wait_js(pg, "JamPad.songPlaying()", 4000)
        ended = await wait_js(pg, "!JamPad.songPlaying()", 30000)
        lab = await pg.evaluate("document.querySelector('[data-sjjplay]').textContent.trim()")
        check(ended and "Play" in lab, f"A saved jam plays 2 full loop cycles and then stops by itself: {lab!r}")

        # starting another Song Jar song stops the jam
        await pg.locator('[data-sjjplay]').first.click(); await wait_js(pg, "JamPad.songPlaying()", 4000); await pg.wait_for_timeout(500)
        if await pg.locator('[data-sjmy]').count():
            await pg.locator('[data-sjmy]').first.click(); await pg.wait_for_timeout(300)
            check(not await pg.evaluate("JamPad.songPlaying()"), "Playing a saved tune stops the saved jam")
        # closing the Song Jar stops the jam and brings the theme back
        await pg.locator('[data-sjjplay]').first.click(); await wait_js(pg, "JamPad.songPlaying()", 4000); await pg.wait_for_timeout(500)
        await pg.click("#sjx"); await pg.wait_for_timeout(2000)
        bg = await pg.evaluate(BG)
        check(not await pg.evaluate("JamPad.songPlaying()") and not await pg.evaluate("!!document.querySelector('.sjwrap')") and bg["level"] > 0.5,
              f"Closing the Song Jar stops the saved jam and brings the Home theme back: {bg}")

        # Open loads the saved jam back into Jam Pad
        await pg.evaluate("JamPad.clearStorage()")
        await pg.evaluate("__echo.openSongJar()"); await wait_js(pg, "document.querySelector('.sjwrap .sjjitem')"); await pg.wait_for_timeout(500)
        await pg.locator('[data-sjjopen]').nth(1).click()   # My Jam 1 (118 bpm)
        await wait_js(pg, "document.querySelector('.jp-root')"); await pg.wait_for_timeout(400)
        opened = await pg.evaluate("({jar: !!document.querySelector('.sjwrap'), st: JamPad.state(), tracks: JSON.stringify(JamPad.load().tracks), songs: SongJar.jamSongs().length})")
        check(not opened["jar"] and opened["st"]["bpm"] == 118 and opened["st"]["bars"] == 4 and opened["tracks"] == jamA and opened["songs"] == 2,
              f"Open on My Jam 1 loads its tracks, bpm and bars into Jam Pad (saved songs kept): bpm={opened['st']['bpm']} bars={opened['st']['bars']} tracksMatch={opened['tracks'] == jamA}")
        await pg.screenshot(path=f"{SHOT_DIR}/jampad_opened_saved_390.png")
        await pg.click("#quit"); await wait_js(pg, "document.getElementById('play')"); await pg.wait_for_timeout(300)
        await pg.evaluate("__echo.openSongJar()"); await wait_js(pg, "document.querySelector('.sjwrap .sjjitem')"); await pg.wait_for_timeout(400)
        await pg.locator('[data-sjjopen]').nth(0).click()   # My Jam 2 (85 bpm)
        await wait_js(pg, "document.querySelector('.jp-root')"); await pg.wait_for_timeout(400)
        opened = await pg.evaluate("({st: JamPad.state(), tracks: JSON.stringify(JamPad.load().tracks)})")
        check(opened["st"]["bpm"] == 85 and opened["tracks"] == jamB, f"Open on My Jam 2 restores its own tracks and 85 bpm: bpm={opened['st']['bpm']} tracksMatch={opened['tracks'] == jamB}")
        await pg.click("#quit"); await wait_js(pg, "document.getElementById('play')"); await pg.wait_for_timeout(300)

        # delete a saved jam
        await pg.evaluate("__echo.openSongJar()"); await wait_js(pg, "document.querySelector('.sjwrap .sjjitem')"); await pg.wait_for_timeout(400)
        await pg.locator('[data-sjjdel]').first.click(); await pg.wait_for_timeout(300)
        left = await pg.evaluate("SongJar.jamSongs().map(s=>s.title)")
        check(left == ["My Jam 1"] and await pg.locator('.sjjitem').count() == 1, f"Deleting a saved jam removes only that jam: {left}")

        # saved jams carry across Farewell -> New Echo
        await pg.click("#sjx"); await pg.wait_for_timeout(300)
        await pg.evaluate("window.__wiped=1;localStorage.removeItem('echo-proto-v1');")
        await pg.reload(wait_until="networkidle"); await pg.wait_for_timeout(300)
        await adopt(pg, "fox", "Mia")
        carry = await pg.evaluate("({kind: __echo.state.kind, songs: SongJar.jamSongs().map(s=>[s.title, s.bpm, s.tracks.filter(Boolean).length])})")
        check(carry["kind"] == "fox" and carry["songs"] == [["My Jam 1", 118, 2]], f"Saved Jam Pad songs stay in the Song Jar after Farewell -> New Echo: {carry}")
        await pg.evaluate("__echo.openSongJar()"); await wait_js(pg, "document.querySelector('.sjwrap .sjjitem')"); await pg.wait_for_timeout(400)
        check(await pg.locator('.sjjitem').count() == 1, "The new Echo's Song Jar shows the saved jam")
        await pg.click("#sjx"); await pg.wait_for_timeout(300)


        await br.close()

    httpd.shutdown()
    check(len(page_errors) == 0, f"0 page errors (got {page_errors})")
    check(len(console_errors) == 0, f"0 console errors (got {console_errors})")
    check(len(bad_responses) == 0, f"0 404/5xx responses (got {bad_responses})")

    print(f"\nSUMMARY: {PASS} passed, {FAIL} failed")
    sys.exit(1 if FAIL else 0)

if __name__ == "__main__":
    asyncio.run(main())
