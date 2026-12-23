# Tier 2 graphics — sprite redraws & expressive animation (gfx-tier2-v1, from origin/main aa87d375)

Scope (echo_vision_roadmap.md item 3, moved up Dec 22): "Richer 48×48 sprites with family idle quirks
(Purrlings make biscuits, Wingsongs tilt their heads, Howlings chase their tails), dancing to the beat in
Jam Pad, Band Jam and Duet, smoother sleep and wake transitions." Seasonal scenery is roadmap item 4 (separate round) — not in this batch.

Architecture: sprites stay 48×48 baked PNG sheets (all palettes / looks / fluff / growth stages). New Tier 2 art is
APPENDED as extra columns, so every existing column index keeps working (aura, reactions, walk/sleep poses untouched).

- [x] 1. Richer sprites: tools/bake_tier2.py redraws every home sheet (+ stage-1 _light sheets) with richer eyes
      (iris shading + sparkle), soft cheek blush and gentle fur/feather highlight, palette-derived colours only.
- [x] 2. Family idle quirks appended to home sheets: Purrlings biscuits (alternating kneading paws, content eyes),
      Wingsongs head tilt (head leans, curious look), Howlings tail chase (tail curls round to the front, eyes follow).
      pixel.js plays a quirk now and then while idle on Home (not asleep / walking / reacting; skipped in lowfx/calm/reduced motion).
- [x] 3. Dance to the beat: Duet (both Echoes), Band Jam (Song Jar) and Jam Pad — step-timed bob/sway on beats, off with lowfx/reduced motion.
- [x] 4. Smoother sleep & wake: falling-asleep frames (sleepy sit → settle) before the sleep pose; wake adds a stretch/blink settle.
- [x] 5. Keep Tier 1 motion + all 5 phone-test fixes (aa87d375) intact.
- [x] 6. python3 tools/bust.py; bash tools/check.sh; tests/phone_fixes_test.py; new tests/phone_gfx_tier2_test.py.
- [x] 7. Screenshots into /workspace/echo/pm/gfx_tier2_shots/ (390x844), visual pixel audit.
- [x] 8. Commit on gfx-tier2-v1 (no push).

## Review
- Tier 2 built on gfx-tier2-v1 from aa87d375: tools/bake_tier2.py redraws the home sheets (richer eyes, cheek blush,
  fur/feather highlight) and appends columns 28..33 (family quirk frames, dance up/sway), so existing column indexes are unchanged.
- pixel.js: idle quirks on Home only (not walking/asleep/reacting, skipped in lowfx/reduced motion); PIXEL.dance() driven per beat
  by Jam Pad (while a loop plays), Band Jam (Song Jar header dancer) and Duet (both Echoes); falling-asleep doze frames and a
  wake settle (slow blink + look-around). Small dancers added in game.js (Song Jar, Jam Pad echo), jampad.js, duet.js; pixel.css styles.
- phone_fixes_test.py: the one intermittent failure was test-side, not a Tier 2 regression. "390x844: screenshot at max-right wander"
  waited AFTER the sampling loop for the Echo to stand at x>=139.5 again, but the living-world wander can settle at a waypoint and
  stay there (same behaviour on baseline aa87d375, where probes showed the Echo parked at x=50 for 60+ s). The Echo had already
  reached x=140 during sampling. Fix: take the review screenshot the moment the Echo is at its right-most spot during sampling
  (still waits afterwards if it has not reached it yet). Assertions unchanged.
- Verification: bash tools/check.sh -> ALL CHECKS PASSED (cache-bust ok); phone_fixes_test.py -> 72 passed, 0 failed (twice);
  phone_gfx_tier2_test.py -> 36/36 passed. Screenshots refreshed in /workspace/echo/pm/gfx_tier2_shots/.
- Not pushed (needs Daniel's go).
