#!/usr/bin/env python3
"""Warm-up moment 3 songbirds (Dec 31, 2026): two identical birds, bigger and clearer than the old 28 px chirps.
Frames (36x34 each, one row): 0 idle, 1 sing A (beak open, wings up), 2 sing B (beak wide, chest up), 3 happy (^ ^ eyes), 4 blink.
songbird_l.png faces right (the left bird), songbird_r.png is its mirror. songbird_perch.png: the mossy stump both birds stand on.
Run: python3 tools/make_songbirds.py   (writes px/warmup/)"""
import os
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','px','warmup')
INK=(59,42,92,255)
C=dict(b=(110,198,232,255),B=(74,156,200,255),h=(176,232,250,255),c=(255,241,214,255),C=(242,212,168,255),
       k=(255,179,71,255),K=(224,122,46,255),m=(214,74,110,255),e=(36,22,44,255),w=(255,255,255,255),p=(255,155,184,255),
       r=(63,134,184,255),R=(96,170,218,255),l=(224,122,46,255),t=(63,134,184,255))
FW,FH=36,34
def ell(px,cx,cy,rx,ry,col,cond=None):
  for y in range(FH):
    for x in range(FW):
      if ((x+.5-cx)/rx)**2+((y+.5-cy)/ry)**2<=1 and (cond is None or cond(x,y)):px[(x,y)]=col
def poly(px,pts,col):
  from PIL import ImageDraw
  m=Image.new('1',(FW,FH),0);ImageDraw.Draw(m).polygon(pts,fill=1)
  for y in range(FH):
    for x in range(FW):
      if m.getpixel((x,y)):px[(x,y)]=col
def frame(kind):
  px={}
  up=1 if kind in ('sa','sb') else 0          # singing: the whole bird stretches up 1 px
  hy=11-up-(1 if kind=='sb' else 0)
  # tail
  poly(px,[(9,20),(1,14),(2,18),(0,21),(8,24)],'t')
  # body + shading + belly
  ell(px,16,21-up,10,8+up*0.5,'b')
  ell(px,16,21-up,10,8+up*0.5,'B',lambda x,y:y>=25-up)
  ell(px,19,23-up,6,5,'c');ell(px,19,23-up,6,5,'C',lambda x,y:y>=26-up)
  # head
  ell(px,21,hy,7,7,'b');ell(px,19,hy-3,3,2,'h')
  # wing
  if kind=='sa':poly(px,[(9,19),(14,11),(18,15),(17,21),(11,23)],'r');poly(px,[(11,19),(14,13),(16,16),(15,20)],'R')
  elif kind=='sb':poly(px,[(8,20),(12,14),(18,17),(17,22),(10,24)],'r');poly(px,[(10,20),(12,16),(16,18),(15,21)],'R')
  else:ell(px,13,21-up,6,4,'r');ell(px,13,20-up,4,2,'R')
  # beak
  if kind in ('sa','sb'):
    o=2 if kind=='sb' else 1
    poly(px,[(27,hy-2),(33,hy-2-o),(28,hy)],'k')
    poly(px,[(27,hy+1),(32,hy+2+o),(27,hy+2+o)],'K')
    for y in range(hy,hy+2+o):
      for x in range(27,30):
        if (x,y) not in px or px[(x,y)] in ('b',):px[(x,y)]='m'
  else:
    poly(px,[(27,hy-1),(32,hy+1),(27,hy+2)],'k');px[(27,hy+2)]='K';px[(28,hy+1)]='K'
  # eye
  ex,ey=23,hy-2
  if kind=='hp':
    for (x,y) in [(ex-1,ey+1),(ex,ey),(ex+1,ey+1)]:px[(x,y)]='e'
  elif kind=='bl':
    for x in (ex-1,ex,ex+1):px[(x,ey+1)]='e'
  else:
    for (x,y) in [(ex,ey),(ex+1,ey),(ex,ey+1),(ex+1,ey+1),(ex,ey+2),(ex+1,ey+2)]:px[(x,y)]='e'
    px[(ex+1,ey)]='w'
  # cheek
  px[(23,hy+2)]='p';px[(24,hy+2)]='p'
  # legs
  for x in (15,20):
    for y in range(29-up,32):px[(x,y)]='l'
    px[(x+1,31)]='l';px[(x-1,31)]='l'
  im=Image.new('RGBA',(FW,FH),(0,0,0,0))
  for (x,y),v in px.items():
    if 0<=x<FW and 0<=y<FH:im.putpixel((x,y),C[v])
  # 1 px ink outline around the silhouette
  a=im.copy()
  for y in range(FH):
    for x in range(FW):
      if a.getpixel((x,y))[3]==0 and any(0<=x+dx<FW and 0<=y+dy<FH and a.getpixel((x+dx,y+dy))[3] and a.getpixel((x+dx,y+dy))!=C['l'] for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))):im.putpixel((x,y),INK)
  return im
def perch():
  W2,H2=40,14;im=Image.new('RGBA',(W2,H2),(0,0,0,0))
  bark=(122,74,48,255);dark=(90,52,36,255);top=(196,140,92,255);ring=(160,104,66,255);moss=(120,190,96,255);moss2=(86,156,80,255)
  for y in range(3,H2-1):
    for x in range(4,W2-4):im.putpixel((x,y),bark if (x+y)%5 else dark)
  for x in range(5,W2-5):im.putpixel((x,3),top);im.putpixel((x,4),top)
  for x in range(10,W2-10):im.putpixel((x,4),ring)
  for x in (6,7,8,9,30,31,32,33,18,19,20):im.putpixel((x,2),moss);im.putpixel((x,3),moss2)
  for x in range(2,W2-2):im.putpixel((x,H2-1),(60,120,70,255) if x%3 else moss2)
  a=im.copy()
  for y in range(H2):
    for x in range(W2):
      if a.getpixel((x,y))[3]==0 and any(0<=x+dx<W2 and 0<=y+dy<H2 and a.getpixel((x+dx,y+dy))[3] for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))):im.putpixel((x,y),INK)
  return im
fr=[frame(k) for k in ('id','sa','sb','hp','bl')]
sheet=Image.new('RGBA',(FW*len(fr),FH),(0,0,0,0))
for i,f in enumerate(fr):sheet.paste(f,(i*FW,0))
sheet.save(os.path.join(OUT,'songbird_l.png'))
mir=Image.new('RGBA',sheet.size,(0,0,0,0))
for i,f in enumerate(fr):mir.paste(f.transpose(Image.FLIP_LEFT_RIGHT),(i*FW,0))
mir.save(os.path.join(OUT,'songbird_r.png'))
perch().save(os.path.join(OUT,'songbird_perch.png'))
print('ok')
