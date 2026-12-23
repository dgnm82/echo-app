#!/usr/bin/env python3
"""Tier 2 sprite redraws (Dec 22): richer 48x48 Echo sprites + family idle-quirk frames.

Home sheets px/<family>[_<look>]_<pal>_f<fl>.png (28 cols) get:
  * richer eyes on every open-eye frame: warm lower-iris glow + a tiny secondary sparkle (palette-derived),
  * 6 appended quirk columns (28..33), original columns keep their index:
      Purrlings (twitchel) 28..31 biscuits: alternating kneading front paws + content closed eyes
      Wingsongs (whimber)  28..31 head tilt: lean right, lean further, lean left, lean further
      Howlings  (slyte)    28..31 tail chase: tail swings out/low, head turns toward it (twice)
      all families         32..33 dance: paws/wings raised + happy eyes, then a swaying happy bounce
Stage-1 light sheets (_light.png, 6 cols) get the richer eyes only.
Run from a clean checkout of the pre-Tier-2 sheets (idempotent: already-baked sheets are skipped).
"""
import glob, os, sys
from PIL import Image
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PX=os.path.join(ROOT,'px')
T=(0,0,0,0)
def lum(c): return c[0]+c[1]+c[2]
def mix(a,b,t): return tuple(int(round(a[i]+(b[i]-a[i])*t)) for i in range(3))+(255,)

def comps(f,pred):
  W,H=f.size;seen=set();out=[]
  for y in range(H):
    for x in range(W):
      if (x,y) in seen or not pred(f.getpixel((x,y))): continue
      q=[(x,y)];seen.add((x,y));c=[]
      while q:
        a,b=q.pop();c.append((a,b))
        for dx in (-1,0,1):
          for dy in (-1,0,1):
            n=(a+dx,b+dy)
            if 0<=n[0]<W and 0<=n[1]<H and n not in seen and pred(f.getpixel(n)): seen.add(n);q.append(n)
      out.append(c)
  return out

def open_eyes(f):
  res=[]
  for c in comps(f,lambda p:p[3]>0 and lum(p)<260):
    xs=[p[0] for p in c];ys=[p[1] for p in c]
    x0,y0,x1,y1=min(xs),min(ys),max(xs),max(ys);w=x1-x0+1;h=y1-y0+1
    if not(3<=w<=8 and 3<=h<=8) or y0<10 or y1>32: continue
    inner=[(x,y) for x in range(x0+1,x1) for y in range(y0+1,y1) if f.getpixel((x,y))[3]>0 and lum(f.getpixel((x,y)))>=260]
    if sum(1 for p in inner if f.getpixel(p)[:3]==(255,255,255))<1 or len(inner)<2: continue
    res.append(inner)
  return res

def enrich(f):
  f=f.copy()
  for inner in open_eyes(f):
    iris=[p for p in inner if f.getpixel(p)[:3]!=(255,255,255)]
    if not iris: continue
    ymax=max(p[1] for p in iris)
    for p in iris:
      c=f.getpixel(p)
      if p[1]==ymax: f.putpixel(p,mix(c,(255,226,170),0.45))
      elif p[1]==ymax-1: f.putpixel(p,mix(c,(255,226,170),0.18))
    if len(iris)>=3:
      br=max(iris,key=lambda p:(p[1],p[0])); f.putpixel(br,mix(f.getpixel(br),(255,255,255),0.55))
  return f

def ink_of(f):
  return min([p for p in f.get_flattened_data() if p[3]>0],key=lum)

def shift_region(f,pix,dx,dy):
  src={p:f.getpixel(p) for p in pix}
  for p in pix: f.putpixel(p,T)
  for (x,y),c in src.items():
    nx,ny=x+dx,y+dy
    if 0<=nx<48 and 0<=ny<48: f.putpixel((nx,ny),c)

def bottom(f):
  return max(y for y in range(48) if any(f.getpixel((x,y))[3]>0 for x in range(48)))

def foot_groups(f):
  bot=bottom(f); cols=[x for x in range(48) if f.getpixel((x,bot))[3]>0]
  groups=[];cur=[cols[0]]
  for x in cols[1:]:
    if x==cur[-1]+1: cur.append(x)
    else: groups.append((cur[0],cur[-1]));cur=[x]
  groups.append((cur[0],cur[-1])); return bot,groups

def happy_eyes(g,a,h):
  for y in range(18,26):
    for x in range(10,29):
      if (a.getpixel((x,y))[3]>0)==(h.getpixel((x,y))[3]>0): g.putpixel((x,y),h.getpixel((x,y)))

def biscuits(f0,happy,phase):
  g=f0.copy(); bot,groups=foot_groups(g)
  if len(groups)>=4: front=sorted(groups,key=lambda gp:(gp[0]+gp[1])/2)[1:3]
  elif len(groups)>=2: front=sorted(sorted(groups,key=lambda gp:abs((gp[0]+gp[1])/2-19))[:2])
  else: front=None
  if front:
    gp=front[phase%2]; lift=2 if phase%4<2 else 1
    pix=[(x,y) for y in range(bot-3,bot+1) for x in range(gp[0]-1,gp[1]+2) if 0<=x<48 and g.getpixel((x,y))[3]>0]
    shift_region(g,pix,0,-lift)
    ink=ink_of(f0)
    for x in range(gp[0],gp[1]+1):
      if g.getpixel((x,bot))[3]==0: g.putpixel((x,bot),ink)
  happy_eyes(g,f0,happy)
  return g

def head_lean(f,amt,neck):
  g=f.copy(); top=min(y for y in range(48) if any(f.getpixel((x,y))[3]>0 for x in range(48)))
  head={(x,y):f.getpixel((x,y)) for y in range(0,neck) for x in range(48) if f.getpixel((x,y))[3]>0}
  for p in head: g.putpixel(p,T)
  H=neck-top
  for (x,y),c in head.items():
    t=(neck-1-y)/max(1,H-1); dx=int(round(amt*t)); dy=0
    if abs(amt)>=3 and ((amt>0 and x>24) or (amt<0 and x<23)) and t>0.3: dy=1
    nx,ny=x+dx,y+dy
    if 0<=nx<48 and 0<=ny<48:
      if ny>=neck and g.getpixel((nx,ny))[3]>0: continue
      g.putpixel((nx,ny),c)
  for _ in range(2):
    fills=[]
    for y in range(1,min(47,neck+2)):
      for x in range(1,47):
        if g.getpixel((x,y))[3]>0: continue
        l=g.getpixel((x-1,y));r=g.getpixel((x+1,y));u=g.getpixel((x,y-1));d=g.getpixel((x,y+1))
        if l[3]>0 and r[3]>0: fills.append(((x,y),l if lum(l)>lum(r) else r))
        elif u[3]>0 and d[3]>0: fills.append(((x,y),u if lum(u)>lum(d) else d))
    for p,c in fills: g.putpixel(p,c)
  return g

def side_limbs(f,fam):
  g=f.copy()
  if fam!='whimber':
    bot,groups=foot_groups(g)
    if len(groups)>=4: front=sorted(groups,key=lambda gp:(gp[0]+gp[1])/2)[1:3]
    elif len(groups)>=2: front=sorted(sorted(groups,key=lambda gp:abs((gp[0]+gp[1])/2-19))[:2])
    else: return g
    pix=[]
    for gp in front:
      pix+=[(x,y) for y in range(bot-3,bot+1) for x in range(gp[0]-1,gp[1]+2) if 0<=x<48 and g.getpixel((x,y))[3]>0]
    shift_region(g,pix,0,-2); ink=ink_of(f)
    for gp in front:
      for x in range(gp[0],gp[1]+1):
        if g.getpixel((x,bot))[3]==0: g.putpixel((x,bot),ink)
    return g
  for side in (0,1):
    pix=[]
    for y in range(22,38):
      xs=[x for x in range(48) if g.getpixel((x,y))[3]>0]
      if not xs: continue
      rng=range(min(xs),15) if side==0 else range(32,max(xs)+1)
      for x in rng:
        if g.getpixel((x,y))[3]>0: pix.append((x,y))
    shift_region(g,pix,0,-2)
  return g

def sway(f,dx):
  g=Image.new('RGBA',(48,48),T)
  for y in range(48):
    for x in range(48):
      p=f.getpixel((x,y))
      if p[3]>0 and 0<=x+dx<48: g.putpixel((x+dx,y),p)
  return g

def frames(im):
  return [im.crop((c*48,0,c*48+48,48)) for c in range(im.width//48)]

def bake_home(path):
  im=Image.open(path).convert('RGBA')
  if im.width!=28*48: return False
  fam=os.path.basename(path).split('_')[0]
  fr=[enrich(f) for f in frames(im)]
  f0=fr[0]; happy=fr[11]
  if fam=='twitchel': q=[biscuits(f0,happy,p) for p in range(4)]
  elif fam=='whimber': q=[head_lean(f0,2,25),head_lean(f0,3,25),head_lean(f0,-2,25),head_lean(f0,-3,25)]
  else: q=[fr[9],head_lean(fr[9],2,27),fr[10],head_lean(fr[9],3,27)]
  d0=side_limbs(f0,fam); happy_eyes(d0,f0,happy)
  d1=sway(happy,1)
  cols=fr+q+[d0,d1]
  out=Image.new('RGBA',(len(cols)*48,48),T)
  for i,c in enumerate(cols): out.paste(c,(i*48,0))
  out.save(path,optimize=True); return True

def bake_light(path):
  im=Image.open(path).convert('RGBA')
  fr=frames(im); out=Image.new('RGBA',im.size,T)
  for i,c in enumerate(fr): out.paste(enrich(c),(i*48,0))
  out.save(path,optimize=True); return True

if __name__=='__main__':
  n=l=0
  for p in sorted(glob.glob(os.path.join(PX,'*_f[0-3].png'))):
    if os.path.basename(p).split('_')[0] in ('slyte','twitchel','whimber'): n+=bake_home(p)
  for p in sorted(glob.glob(os.path.join(PX,'*_f[0-3]_light.png'))):
    if os.path.basename(p).split('_')[0] in ('slyte','twitchel','whimber'): l+=bake_light(p)
  print('baked home sheets',n,'light sheets',l)
