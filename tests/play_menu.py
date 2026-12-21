# Wave 3 (Dec 20): the Play menu is 3 options: Music (Echo It Back) / Games / Song Jar.
# Games opens the family games (Pairs, Dig, Catch, Dash/Glide, Tower as unlocked), paged with "More games" so each page shows <=3 options.
# These helpers let the phone playthroughs reach a game the way a child does now.
# A chat queued just before Play was tapped can still open its own choices over the menu (runConv's 1.8 s timer does not check for an open
# panel). The extra taps make that more likely, so when the Play menu is gone and no game started, the helper closes the chat choices and opens Play again.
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
  L=await _labs(pg);return await _menu_open(pg) and any('Music' in l for l in L) and any('Song Jar' in l for l in L)
async def _games_page(pg):
  return await _menu_open(pg) and await pg.locator('#playback').count()>0
async def _first_games_page(pg):
  for _ in range(5):
    if not await pg.locator('#playback',has_text='Back to games').count():return
    await pg.locator('#playback').click();await pg.wait_for_timeout(350)
async def play_labels(pg):
  """Labels showing after #play was tapped. On the new top menu, returns the labels of every Games page (then goes back to the first Games page)."""
  for attempt in range(3):
    await _ensure(pg)
    L=await _labs(pg)
    if not await _top(pg):return L
    await _tap(pg,'Games');out=[];lost=False
    for _ in range(5):
      if not await _games_page(pg):lost=True;break
      out+=await _labs(pg)
      if not await pg.locator('.choices.playmenu button',has_text='More games').count():break
      await _tap(pg,'More games')
    if lost:continue
    await _first_games_page(pg)
    return out
  return await _labs(pg)
async def play_pick(pg,label,ms=350):
  """After #play was tapped, start the named game through the new menu. Old flat menus (label already showing) are clicked directly."""
  for attempt in range(3):
    await _ensure(pg)
    L=await _labs(pg)
    if not await _menu_open(pg):
      if any(label in l for l in L):await pg.locator('.choices button',has_text=label).first.click();await pg.wait_for_timeout(ms)
      return
    if 'Echo It Back' in label:await _tap(pg,'Music',ms)
    elif 'Song Jar' in label:await _tap(pg,'Song Jar',ms)
    else:
      if await _top(pg):await _tap(pg,'Games')
      await _first_games_page(pg)
      for _ in range(5):
        if not await _games_page(pg):break
        if any(label in l for l in await _labs(pg)):await _tap(pg,label,ms);break
        if not await pg.locator('.choices.playmenu button',has_text='More games').count():break
        await _tap(pg,'More games')
    await pg.wait_for_timeout(250)
    if await _in_game(pg) or 'Song Jar' in label:return
    if await _menu_open(pg):return   # a follow-up choice of the game itself (e.g. a level pick) is left to the test
  raise AssertionError(f'{label!r}: could not start it from the Play menu: {await _labs(pg)}')
