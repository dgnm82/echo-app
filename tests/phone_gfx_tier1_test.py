#!/usr/bin/env python3
"""Playwright phone verification: Tier 1 Motion & Living Scenery Upgrade.
Uses /usr/bin/google-chrome --headless=new on port 8837.
"""
import asyncio, os, sys, threading, http.server, socketserver
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from origin_pick import pick, nocam, through_invite

PORT = 8837
SHOT_DIR = "/workspace/echo/pm/gfx_tier1_shots"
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

async def adopt_fox(pg, child="Leo"):
    await T(pg, "#obgo", 400)
    for _ in range(12):
        if await pg.locator("#obnm").count():
            break
        await T(pg, ".scene.ob", 200)
    await pg.fill("#obnm", child)
    await T(pg, "#obnext")
    await T(pg, "#obyes")
    await pick(pg, "fox")
    await T(pg, "#ornext", 300)
    await T(pg, ".orchip >> nth=0", 900)
    await through_invite(pg, "name")
    await T(pg, "#orkeep", 1000)
    await pg.evaluate("""() => {
        document.querySelectorAll('.full').forEach(f => f.remove());
        CONFIG.ambientMin = 999; CONFIG.ambientMax = 999;
    }""")
    await wait_js(pg, "window.__echo && document.getElementById('sc') && document.getElementById('cr') && document.getElementById('feed')")

async def set_tod(pg, tod_val):
    await pg.evaluate("""(todVal) => {
        const S = window.__echo.state;
        S.devTod = todVal;
        S.scene = 'meadow';
        S.introDone = 1; S.introConvoDone = 1;
        document.querySelectorAll('.choices').forEach(c => c.remove());
        if (window.__echo.home) window.__echo.home();
        const b = document.getElementById('b');
        if (b) b.style.display = 'none';
    }""", tod_val)
    await pg.wait_for_timeout(550)

async def layout_check(pg, label):
    info = await pg.evaluate("""() => {
        const sc = document.getElementById('sc');
        const cr = document.getElementById('cr');
        const top = document.querySelector('.top');
        const dock = document.querySelector('.dock');
        if (!sc || !cr || !top || !dock) return { ok: false, reason: 'missing home elements' };
        const sr = sc.getBoundingClientRect();
        const crR = cr.getBoundingClientRect();
        const topR = top.getBoundingClientRect();
        const dockR = dock.getBoundingClientRect();
        const vw = window.innerWidth, vh = window.innerHeight;
        const echoInScene = crR.top >= topR.bottom - 2 && crR.bottom <= dockR.top + 4 && crR.left >= 0 && crR.right <= vw + 1;
        const dockFits = dockR.bottom <= vh + 2 && dockR.top >= topR.bottom;
        const dockBtns = [...dock.querySelectorAll('button')].every(b => {
            const r = b.getBoundingClientRect();
            return r.width > 30 && r.height > 28 && r.right <= vw + 1;
        });
        return { ok: echoInScene && dockFits && dockBtns, echoInScene, dockFits, dockBtns, vw, vh };
    }""")
    check(info.get("ok"), f"{label}: crisp unobstructed layout ({info})")

async def main():
    httpd = start_server()
    errors, console_errors, bad_status = [], [], []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            args=["--headless=new", "--no-sandbox", "--disable-gpu", "--autoplay-policy=no-user-gesture-required"],
        )
        ctx = await browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        await nocam(ctx)
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        pg.on("response", lambda r: bad_status.append((r.status, r.url)) if r.status >= 400 else None)

        print("1. Boot & adopt Howlings Echo in meadow (390x844)")
        await pg.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
        await adopt_fox(pg, "Leo")

        print("2. Daytime meadow scenery, breathing idle, and tap squash-and-stretch (390x844)")
        await set_tod(pg, "day")
        day_info = await pg.evaluate("""() => {
            const wrap = document.querySelector('#sc .den-wrap[data-scenery="day"][data-set="meadow"]');
            const planes = wrap ? wrap.querySelectorAll('.den-plane').length : 0;
            const px = document.querySelector('#cr .px-echo');
            const animName = px ? getComputedStyle(px).animationName : '';
            const cv = wrap ? wrap.querySelector('canvas.den-motes') : null;
            let nonZero = 0;
            if (cv) {
                const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
                for (let i = 3; i < d.length; i += 4) if (d[i] > 0) nonZero++;
            }
            return { hasWrap: !!wrap, planes, animName, nonZero };
        }""")
        check(day_info["hasWrap"], "Daytime meadow .den-wrap mounted")
        check(day_info["planes"] == 6, f"Daytime meadow has 6 parallax layers (got {day_info['planes']})")
        check("echobreathe" in day_info["animName"], f"Echo breathing idle active ({day_info['animName']})")
        check(day_info["nonZero"] > 0, f"Daytime ambient particles rendering on canvas ({day_info['nonZero']} px)")
        await layout_check(pg, "Day 390x844")
        await pg.screenshot(path=f"{SHOT_DIR}/meadow_day_390.png")

        # Tap Echo -> squash-and-stretch reaction
        await pg.locator("#cr").click()
        await pg.wait_for_timeout(120)
        tap_info = await pg.evaluate("""() => {
            const cr = document.getElementById('cr');
            const px = cr && cr.querySelector('.px-echo');
            const cls = cr ? cr.className : '';
            const animName = px ? getComputedStyle(px).animationName : '';
            return { cls, animName };
        }""")
        check("r-pet" in tap_info["cls"] or "r-happy" in tap_info["cls"], f"Tapping Echo triggers reaction class ({tap_info['cls']})")
        check("echobounce" in tap_info["animName"], f"Tapping Echo triggers squash-and-stretch bounce ({tap_info['animName']})")

        print("3. Nighttime meadow: true dark sky, moonlight glow, fireflies, >=7 tappable stars (390x844)")
        await set_tod(pg, "night")
        night_info = await pg.evaluate("""() => {
            const sc = document.getElementById('sc');
            const wrap = sc && sc.querySelector('.den-wrap[data-scenery="night"][data-set="meadow"]');
            const planes = wrap ? wrap.querySelectorAll('.den-plane').length : 0;
            const tint = wrap ? wrap.querySelector('.den-tint') : null;
            const tintBg = tint ? getComputedStyle(tint).backgroundColor : '';
            const moonGlow = !!(wrap && wrap.querySelector('.den-moon-glow'));
            const stars = wrap ? [...wrap.querySelectorAll('.den-night-star')] : [];
            const sr = sc ? sc.getBoundingClientRect() : null;
            const visibleStars = stars.filter(el => {
                const r = el.getBoundingClientRect();
                return sr && r.width > 0 && r.height > 0 && r.left >= sr.left && r.right <= sr.right && r.top >= sr.top && r.bottom <= sr.bottom;
            }).length;
            const cv = wrap ? wrap.querySelector('canvas.den-motes') : null;
            let nonZero = 0;
            if (cv) {
                const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
                for (let i = 3; i < d.length; i += 4) if (d[i] > 0) nonZero++;
            }
            return { hasWrap: !!wrap, planes, tintBg, moonGlow, totalStars: stars.length, visibleStars, nonZero };
        }""")
        check(night_info["hasWrap"], "Nighttime meadow .den-wrap mounted")
        check(night_info["planes"] == 7, f"Nighttime meadow has 7 layers incl. fireflies (got {night_info['planes']})")
        check(night_info["tintBg"] in ("rgba(0, 0, 0, 0)", "transparent"), f"No washed-out tint over true dark night sky ({night_info['tintBg']})")
        check(night_info["moonGlow"], "Soft moonlight glow present")
        check(night_info["nonZero"] > 0, f"Floating glowing fireflies rendering on canvas ({night_info['nonZero']} px)")
        check(night_info["visibleStars"] >= 7, f"At least 7 visible tappable musical night stars ({night_info['visibleStars']}/{night_info['totalStars']})")
        await layout_check(pg, "Night 390x844")
        await pg.screenshot(path=f"{SHOT_DIR}/meadow_night_390.png")

        print("4. Tap a musical night star -> visible glow, sparkle, floating note & pentatonic sound")
        # Tap the 3rd star (a hero big star near center-left upper sky)
        await pg.locator("#sc .den-night-star").nth(2).click()
        await pg.wait_for_timeout(160)
        star_tap = await pg.evaluate("""() => {
            const sc = document.getElementById('sc');
            const glow = sc.querySelectorAll('.env-star-glow').length;
            const core = sc.querySelectorAll('.env-star-core').length;
            const sparks = sc.querySelectorAll('.env-star-spark').length;
            const notes = sc.querySelectorAll('.env-note').length;
            const lit = sc.querySelectorAll('.den-night-star.lit').length;
            const lp = window.ENV_HOTSPOTS && window.ENV_HOTSPOTS.lastPlayed;
            return { glow, core, sparks, notes, lit, lpKind: lp && lp.kind, lpNotes: lp && lp.notes && lp.notes.length };
        }""")
        check(star_tap["glow"] >= 1 and star_tap["core"] >= 1, f"Night star tap spawns glow & core ({star_tap})")
        check(star_tap["sparks"] >= 4, f"Night star tap spawns radiating sparkles ({star_tap['sparks']})")
        check(star_tap["notes"] >= 1 and star_tap["lit"] >= 1, f"Night star tap lights star & floats note ({star_tap})")
        check(star_tap["lpKind"] == "star" and (star_tap["lpNotes"] or 0) >= 1, f"Night star tap plays pentatonic note ({star_tap})")
        await pg.screenshot(path=f"{SHOT_DIR}/meadow_night_star_tap_390.png")

        print("5. Reduced motion check (prefers-reduced-motion: reduce)")
        await pg.emulate_media(reduced_motion="reduce")
        await pg.wait_for_timeout(100)
        rm_anim = await pg.evaluate("""() => {
            const px = document.querySelector('#cr .px-echo');
            const st = document.querySelector('.den-night-star');
            return {
                echoAnim: px ? getComputedStyle(px).animationName : '',
                starBeforeAnim: st ? getComputedStyle(st, '::before').animationName : '',
            };
        }""")
        check(rm_anim["echoAnim"] == "none", f"prefers-reduced-motion disables Echo breathing ({rm_anim['echoAnim']})")
        check(rm_anim["starBeforeAnim"] == "none", f"prefers-reduced-motion disables star twinkle ({rm_anim['starBeforeAnim']})")
        await pg.emulate_media(reduced_motion="no-preference")

        print("6. Daytime meadow at 375x667 (iPhone SE)")
        await pg.set_viewport_size({"width": 375, "height": 667})
        await set_tod(pg, "day")
        await layout_check(pg, "Day 375x667")
        await pg.evaluate("document.querySelectorAll('.choices').forEach(c=>c.remove());const b=document.getElementById('b');if(b)b.style.display='none';const d=document.querySelector('.dock');if(d)d.style.display='';")
        await pg.wait_for_timeout(120)
        await pg.screenshot(path=f"{SHOT_DIR}/meadow_day_375.png")

        await browser.close()
    httpd.shutdown()

    check(len(errors) == 0, f"0 page errors (got {errors})")
    check(len(console_errors) == 0, f"0 console errors (got {console_errors})")
    check(len(bad_status) == 0, f"0 404/HTTP errors (got {bad_status})")
    print(f"\n=== RESULT: {PASS} passed, {FAIL} failed ===")
    sys.exit(1 if FAIL else 0)

if __name__ == "__main__":
    asyncio.run(main())
