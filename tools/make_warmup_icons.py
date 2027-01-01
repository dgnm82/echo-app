#!/usr/bin/env python3
"""Warm-up moment pips + cue badges (Dec 31, 2026; Daniel: "the small logo at top of the heart beat... what is it?").
moment_pips.png 64x32: 4 cols (copy notes, heartbeat, high/low, pat paw) x 2 rows (row 0 resting: soft lavender disc, muted icon;
row 1 now: white disc, solid ink ring, full-colour icon). cues.png 48x16: 0 ear (listen; Pixal's ear, kept in cue_ear.png), 1 finger tapping a dot (your turn),
2 the same with tap ripples. heart_beat.png 26x13 + heart_beat_static.png: the stage heartbeat as the same classic heart. Run: python3 tools/make_warmup_icons.py   (writes px/warmup/)"""
import os
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','px','warmup')
INK=(59,42,92,255)
def disc(im,ox,fill,ring):
  for y in range(16):
    for x in range(16):
      d=((x-7.5)**2+(y-7.5)**2)**.5
      if d<=7.6:im.putpixel((ox+x,y if fill!='r1' else y),ring if d>6.5 else fill)
def put(im,ox,oy,rows,pal):
  for y,r in enumerate(rows):
    for x,c in enumerate(r):
      if c in pal:im.putpixel((ox+x,oy+y),pal[c])
NOTE=["...OOOOOOO","...OOOOOOO","...O.....O","...O.....O","...O.....O",".OOO...OOO","OOOO..OOOO","OOOO..OOOO",".OO....OO."]
HEART=[".OOO...OOO.","OHHHO.ORRRO","OHRRROORRRRO"[:11],"ORRRRRRRRRO","ORRRRRRRRRO",".ORRRRRRRO.","..ORRRRRO..","...ORRRO...","....ORO....",".....O....."]
PITCH=[".......A..","......AAA.",".....AAAAA",".......A..","...O...A..","...O...A..","...O...A..",".OOO...A..","OOOO...A..",".OO......."]
PAW=["..PP..PP..","..PP..PP..","PP......PP","PP......PP","...PPPP...","..PPPPPP..",".PPPPPPPP.",".PPPPPPPP.","..PP..PP.."]
ICONS=[(NOTE,3,3),(HEART,3,3),(PITCH,3,3),(PAW,3,4)]
def pips():
  im=Image.new('RGBA',(64,32),(0,0,0,0))
  for row in (0,1):
    for i,(ic,ox,oy) in enumerate(ICONS):
      for y in range(16):
        for x in range(16):
          d=((x-7.5)**2+(y-7.5)**2)**.5
          if d<=7.7:
            if row:im.putpixel((i*16+x,16+y),INK if d>6.6 else (255,253,247,255))
            else:im.putpixel((i*16+x,y),(203,190,232,255) if d>6.6 else (232,225,246,255))
      if row:pal={'O':INK,'H':(255,214,222,255),'R':(240,80,110,255),'A':(224,122,46,255),'P':(240,150,60,255)}
      else:m=(140,123,184,255);pal={'O':m,'H':(200,186,230,255),'R':(176,160,214,255),'A':m,'P':(176,160,214,255)}
      put(im,i*16+ox,row*16+oy,ic,pal)
  im.save(os.path.join(OUT,'moment_pips.png'))
EAR=["....OOOOO.......","...OSSSSSO......","..OSSOOOSSO.....","..OSO...OSSO....","..OSO.OO.OSO....","..OSO.OSO.SO....","...OSO.OSSO.....","...OSSO.OSO.....","....OSO.OSO.....","....OSSOSSO.....","....OSSSSO......","...OSSSSO.......","...OSSSO........","....OOO........."]
def hand(im,ox,press):
  # "your turn": one fingertip (with its nail) coming down from the top onto a pink tap dot; frame 2 presses 1 px and adds ripples
  dy=1 if press else 0
  F=[".OSSSSSO.",".OSSSSSO.",".OSSSSSO.",".OSSSSSO.",".OSNNNSO.",".OSNNNSO.","..OSSSO..","...OOO..."]
  pal={'O':INK,'S':(255,201,138,255),'N':(255,230,214,255)}
  put(im,ox+3,dy,F,pal)
  D=["..PPPPP..",".PPPPPPP.","..PPPPP.."]
  put(im,ox+3,10+dy if press else 10,D,{'P':(240,80,110,255)})
  if press:
    for (x,y) in ((1,10),(0,11),(0,12),(1,13),(14,10),(15,11),(15,12),(14,13),(3,15),(4,15),(10,15),(11,15)):im.putpixel((ox+x,y),(224,122,46,255))
def cues():
  im=Image.new('RGBA',(48,16),(0,0,0,0));pal={'O':INK,'S':(255,201,138,255),'D':(240,80,110,255)}
  old=os.path.join(OUT,'cue_ear.png')
  if os.path.exists(old):im.paste(Image.open(old).convert('RGBA'),(0,0))
  else:put(im,1,1,EAR,pal)
  hand(im,16,False);hand(im,32,True)
  im.save(os.path.join(OUT,'cues.png'))
BIG=["..OOO...OOO..",".OHHHO.ORRRO.","OHHRRROORRRRO","OHRRRRRRRRRRO","ORRRRRRRRRRRO","ORRRRRRRRRRRO",".ORRRRRRRRRO.","..ORRRRRRRO..","...ORRRRRO...","....ORRRO....",".....ORO.....","......O......"]
def beat():
  # the heartbeat on the stage (13 px cells): 0 resting (the pip's heart), 1 the beat (one size up); static = resting
  pal={'O':INK,'H':(255,214,222,255),'R':(240,80,110,255)}
  im=Image.new('RGBA',(26,13),(0,0,0,0));put(im,1,2,HEART,pal);put(im,13,0,BIG,pal);im.save(os.path.join(OUT,'heart_beat.png'))
  st=Image.new('RGBA',(13,13),(0,0,0,0));put(st,1,2,HEART,pal);st.save(os.path.join(OUT,'heart_beat_static.png'))
pips();cues();beat();print('ok')
