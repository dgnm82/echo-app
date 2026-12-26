#!/usr/bin/env python3
"""Cohesion Phase 1 (Dec 25, 2026): 16x16 pixel icons for Play -> Music, in the house icon palette (outline #3B2A5C, cream, gold,
pink, lilac, mint; same size and 1 px outline style as px/i_echoback.png, px/i_duet.png, px/i_jampad.png).
  px/i_harmonies.png  a chord: lilac + pink note heads on one gold stem, a mint sparkle (two voices that sound good together)
  px/i_songjar.png    a glass jar with a lilac lid and a gold note inside
Usage: python3 tools/bake_music_icons.py"""
import os
from PIL import Image
PX=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'px')
A=(59,42,92,255);PINK=(255,143,184,255);W=(255,255,255,255);GOLD=(255,210,122,255);CREAM=(255,246,230,255);LIL=(183,156,240,255);MINT=(126,224,184,255)
def harmonies():
  im=Image.new('RGBA',(16,16));px=im.load()
  def shape(pts,col):
    S=set(pts)
    for (x,y) in S:
      for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
        q=(x+dx,y+dy)
        if q not in S and 0<=q[0]<16 and 0<=q[1]<16:px[q]=A
    for p in S:px[p]=col
  def head(ox,oy):
    return [(ox+1,oy),(ox+2,oy),(ox+3,oy),(ox+4,oy),(ox,oy+1),(ox+1,oy+1),(ox+2,oy+1),(ox+3,oy+1),(ox+4,oy+1),(ox,oy+2),(ox+1,oy+2),(ox+2,oy+2),(ox+3,oy+2)]
  shape(head(3,10),PINK);shape(head(3,6),LIL)
  shape([(8,y) for y in range(1,12)]+[(9,2),(10,2),(10,3),(11,4),(11,5),(12,6)],GOLD)
  for p in head(3,10):px[p]=PINK
  for p in head(3,6):px[p]=LIL
  px[(4,11)]=W;px[(4,7)]=W   # highlights
  shape([(13,10),(12,11),(13,11),(14,11),(13,12)],MINT)
  return im
JAR=[
"................",
"....aaaaaaaa....",
"...afffffffca...",
"...affffffffa...",
"....aaaaaaaa....",
"....aeeeeeea....",
"...aeeeeeeeea...",
"..aeceeeaaaaea..",
"..aeceeeaddaea..",
"..aeceeeadaeea..",
"..aeeeaaadaeea..",
"..aeeaddddaeea..",
"..aeeaddddaeea..",
"..aeeeaaaaeeea..",
"...aeeeeeeeea...",
"....aaaaaaaa....",
]
def songjar():
  P={'a':A,'b':PINK,'c':W,'d':GOLD,'e':CREAM,'f':LIL,'g':MINT,'.':(0,0,0,0)}
  im=Image.new('RGBA',(16,16))
  for y,r in enumerate(JAR):
    for x,ch in enumerate(r):im.putpixel((x,y),P[ch])
  return im
if __name__=='__main__':
  harmonies().save(os.path.join(PX,'i_harmonies.png'));songjar().save(os.path.join(PX,'i_songjar.png'))
  print('baked px/i_harmonies.png, px/i_songjar.png (16x16)')
