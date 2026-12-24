# Wave 4.1 (Dec 21): Play menu is 2 top-level choices: Games (single list of all unlocked games) and Music (Echo It Back, Song Jar).
# These helpers let the phone playthroughs reach a game the way a child does now.
LAB="[...document.querySelectorAll('.choices button')].map(b=>b.textContent)"
async def _labs(pg):return await pg.evaluate(LAB)
async def _in_game(pg):return await pg.evaluate("!!document.getElementById('gs')")
async def _menu_open(pg):return await pg.locator('.choices.playmenu').count()>0
async def _ensure(pg):
  for _ in range(4):
    if await _menu_open(pg) or await _in_game(pg):return
    if not await pg.locator('#play').count():return
    await pg.evaluate("document.getElementById('overlay').innerHTML=''");await pg.click('#play');await pg.wait_for_timeout(400)
async def _tap(pg,txt,ms=350):
  await pg.locator('.choices.playmenu button',has_text=txt).first.click();await pg.wait_for_timeout(ms)
async def _top(pg):
  L=await _labs(pg);return await _menu_open(pg) and any('Games' in l for l in L) and any('Music' in l for l in L) and await pg.locator('#playback').count()==0
async def _sub_page(pg):
  return await _menu_open(pg) and await pg.locator('#playback').count()>0
async def play_labels(pg):
  """Labels showing after #play was tapped. On the top menu, opens Games and returns every game label in the single list."""
  for attempt in range(3):
    await _ensure(pg)
    L=await _labs(pg)
    if not await _top(pg):return L
    await _tap(pg,'Games')
    if not await _sub_page(pg):continue
    return await _labs(pg)
  return await _labs(pg)
async def play_pick(pg,label,ms=350):
  """After #play was tapped, start the named game or music activity through the Wave 4.1 menu."""
  for attempt in range(3):
    await _ensure(pg)
    L=await _labs(pg)
    if not await _menu_open(pg):
      if any(label in l for l in L):await pg.locator('.choices button',has_text=label).first.click();await pg.wait_for_timeout(ms)
      return
    if 'Echo It Back' in label or 'Song Jar' in label:
      if await _top(pg):await _tap(pg,'Music')
      elif await _sub_page(pg) and not any(label in l for l in await _labs(pg)):
        await pg.locator('#playback').click();await pg.wait_for_timeout(300)
        if await _top(pg):await _tap(pg,'Music')
      if any(label in l for l in await _labs(pg)):await _tap(pg,label,ms)
    else:
      if await _top(pg):await _tap(pg,'Games')
      elif await _sub_page(pg) and not any(label in l for l in await _labs(pg)):
        await pg.locator('#playback').click();await pg.wait_for_timeout(300)
        if await _top(pg):await _tap(pg,'Games')
      if any(label in l for l in await _labs(pg)):await _tap(pg,label,ms)
    await pg.wait_for_timeout(250)
    if await _in_game(pg) or 'Song Jar' in label:return
    if await _menu_open(pg):return
  raise AssertionError(f'{label!r}: could not start it from the Play menu: {await _labs(pg)}')
async def pairs_board(pg,mode="small",ms=600):
  """Wave 4.1: picking Pairs opens the Small / Big / Listen! pre-game picker; start the chosen board (Small = 6 pairs, the old first-game board; Listen! = the sound-only round)."""
  small=pg.locator('.mempickbtn[data-mode="%s"]'%mode)
  if await small.count():await small.first.click();await pg.wait_for_timeout(ms)
