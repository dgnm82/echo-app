#!/usr/bin/env python3
"""Tier 2 sprite redraws (Dec 22): richer 48x48 Echo sprites + family idle-quirk frames.

Home sheets px/<family>[_<look>]_<pal>_f<fl>.png (28 cols) get:
  * richer eyes on every open-eye frame: warm lower-iris glow + a tiny secondary sparkle (palette-derived),
  * 6 appended quirk columns (28..33), original columns keep their index:
      Purrlings (twitchel) 28..31 biscuits: alternating kneading front paws + content closed eyes
      Wingsongs (whimber)  28..31 head tilt: lean right, lean further, lean left, lean further
      Howlings  (slyte)    28..31 tail chase: tail swings out/low, head turns toward it (twice)
      Cloverkin (Wave 6)   28..31 ear-wiggle hop: ear flick, ear flick, a little happy hop, happy landing
      Tidelings (Wave 6B)  28..31 bubble-bob: blows a bubble, bobs as it rises, fin wiggles while more bubbles float up
      Glimmerlings (6C)    28..31 crystal-twinkle gem-bob: crystal sparkles twinkle round the head while the Echo bobs its gem
                           (every sparkle and the bob keep >= 2 px clear of all 4 cell edges; tools/audit_glimmerlings_edges.py)
      all families         32..33 dance: paws/wings raised + happy eyes, then a swaying happy bounce
                           (Cloverkin / Tidelings: a happy bounce-sway that never leaves the 48x48 cell)
Stage-1 light sheets (_light.png, 6 cols) get the richer eyes only.
Cloverkin / Tidelings eyes are small dots with one shine pixel: they get a warm lower glint + a soft second sparkle.
Idempotent: a home sheet that already has 34 cols is skipped, and its _light sheet is enriched only in the same run as its
home sheet (so re-running never double-brightens eyes).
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

# ---- Wave 6 / 6B / 6C families: Cloverkin + Tidelings + Glimmerlings
NEW_FAMS=('cloverkin','tidelings','glimmerlings')
SHINE=((255,255,255),(255,246,240))+tuple(tuple(int(h[i:i+2],16) for i in (0,2,4)) for h in ('FFF8FF','F4FFFD','FFF6FA','F4F8FF','FFFCF0','F2FFF6','F0F0FF','FFF8F0'))   # + the Glimmerling palettes' eye shines
def small_eyes(f):
  res=[]
  for c in comps(f,lambda p:p[3]>0 and lum(p)<260):
    xs=[p[0] for p in c];ys=[p[1] for p in c]
    x0,y0,x1,y1=min(xs),min(ys),max(xs),max(ys)
    if not(1<=x1-x0+1<=5 and 2<=y1-y0+1<=6) or y0<4 or y1>40: continue
    near=[(x,y) for x in range(x0-1,x1+2) for y in range(y0-1,y1+2) if 0<=x<48 and 0<=y<48 and f.getpixel((x,y))[3]>0 and f.getpixel((x,y))[:3] in SHINE]
    if near: res.append((c,near))
  return res
def enrich_small(f):
  f=f.copy();n=0
  for c,near in small_eyes(f):
    ymax=max(p[1] for p in c)
    for p in c:
      if p[1]==ymax: f.putpixel(p,mix(f.getpixel(p),(255,214,150),0.42));n+=1
    lo=[p for p in c if p[1]==ymax-1]
    if lo and len(c)>=4:
      q=max(lo,key=lambda p:p[0]); f.putpixel(q,mix(f.getpixel(q),(150,200,255),0.30))
  return f,n
def enrich_new(f):
  g=enrich(f)
  if g.tobytes()!=f.tobytes(): return g
  return enrich_small(f)[0]
def shift(f,dy,dx=0):
  g=Image.new('RGBA',(48,48),T); g.paste(f,(dx,dy)); return g
def top_margin(fr):
  return min(c.getbbox()[1] for c in fr if c.getbbox())
BUB_O=(110,196,228,255);BUB_W=(255,255,255,255);BUB_I=(196,240,255,255)
def free(f,x,y,w,h):
  for yy in range(y-1,y+h+1):
    for xx in range(x-1,x+w+1):
      if not(0<=xx<48 and 0<=yy<48) or f.getpixel((xx,yy))[3]>0: return False
  return True
def bubble(f,x,y,big):
  if big:
    for (dx,dy) in ((1,0),(2,0),(0,1),(3,1),(0,2),(3,2),(1,3),(2,3)): f.putpixel((x+dx,y+dy),BUB_O)
    f.putpixel((x+1,y+1),BUB_W)
  else:
    f.putpixel((x,y),BUB_O);f.putpixel((x+1,y),BUB_I);f.putpixel((x,y+1),BUB_I);f.putpixel((x+1,y+1),BUB_O)
def bubbles(f,rise):
  """blow bubbles into the empty water above / beside the head; rise = how far they have floated (0..3)"""
  g=f.copy();placed=0
  for (tx,ty,big) in ((40,14,True),(36,6,False),(43,4,False)):
    ty=ty-rise*3;best=None
    for y in range(1,44):
      for x in range(1,44):
        w=4 if big else 2
        if free(g,x,y,w,w):
          d=abs(x-tx)+abs(y-ty)*1.2
          if best is None or d<best[0]: best=(d,x,y)
    if best and best[0]<20: bubble(g,best[1],best[2],big);placed+=1
    if rise==0: break
  return g
# Glimmerlings: crystal twinkles (4-point sparkles) in the empty cave air round the head; 2 px edge margin kept
TW_W=(255,255,255,255);TW_C=(159,240,232,255);TW_L=(216,200,255,255)
def free_m(f,x,y,r,m=2):
  for yy in range(y-r-1,y+r+2):
    for xx in range(x-r-1,x+r+2):
      if not(m<=xx<48-m and m<=yy<48-m) or f.getpixel((xx,yy))[3]>0: return False
  return True
def twinkle(f,x,y,big,col):
  f.putpixel((x,y),TW_W)
  for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)): f.putpixel((x+dx,y+dy),col)
  if big:
    for dx,dy in ((2,0),(-2,0),(0,2),(0,-2)): f.putpixel((x+dx,y+dy),col)
TWINKLES=(((40,8,1),(8,12,0)),((43,14,0),(34,5,1)),((6,20,1),(42,6,0)),((38,4,0),(10,8,1)))
def twinkles(f,phase):
  g=f.copy()
  for (tx,ty,big) in TWINKLES[phase]:
    r=2 if big else 1;best=None
    for y in range(2+r,46-r):
      for x in range(2+r,46-r):
        if free_m(g,x,y,r):
          d=abs(x-tx)+abs(y-ty)*1.2
          if best is None or d<best[0]: best=(d,x,y)
    if best and best[0]<24: twinkle(g,best[1],best[2],big,TW_C if (phase+big)%2 else TW_L)
  return g
def glim_dance(fr,happy):
  h=sway(happy,-1);top=h.getbbox()[1];up=min(2,max(0,top-2))   # the bounce never comes within 2 px of the top edge
  return [shift(h,-up),sway(happy,1)]
def new_quirk(fam,fr,happy,f0):
  m=top_margin(fr)
  if fam=='glimmerlings':
    b=1 if min(f.getbbox()[1] for f in (f0,fr[10]) if f.getbbox())>=3 else 0   # the gem-bob keeps >= 2 px above the art
    return [twinkles(f0,0),twinkles(shift(f0,-b),1),twinkles(fr[9],2),twinkles(shift(fr[10],-b),3)]
  if fam=='cloverkin':
    h=min(2,m)
    return [fr[7],shift(fr[8],-min(1,m)),shift(happy,-h),happy]
  b=min(1,m)
  return [bubbles(f0,0),bubbles(shift(f0,-b),1),bubbles(fr[9],2),bubbles(shift(fr[10],-b),3)]
def new_dance(fr,happy):
  m=top_margin(fr)
  h=sway(happy,-1);up=min(2,m,max(0,h.getbbox()[1]-1))   # the bounce keeps >= 1 px above the art (a star over the head never touches y=0)
  return [shift(h,-up),sway(happy,1)]

def frames(im):
  return [im.crop((c*48,0,c*48+48,48)) for c in range(im.width//48)]

def bake_home(path):
  im=Image.open(path).convert('RGBA')
  if im.width!=28*48: return False
  fam=os.path.basename(path).split('_')[0]
  if fam in NEW_FAMS:
    fr=[enrich_new(f) for f in frames(im)]
    cols=fr+new_quirk(fam,fr,fr[11],fr[0])+(glim_dance(fr,fr[11]) if fam=='glimmerlings' else new_dance(fr,fr[11]))
    out=Image.new('RGBA',(len(cols)*48,48),T)
    for i,c in enumerate(cols): out.paste(c,(i*48,0))
    out.save(path,optimize=True); return True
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
  fam=os.path.basename(path).split('_')[0]
  fr=frames(im); out=Image.new('RGBA',im.size,T)
  for i,c in enumerate(fr): out.paste(enrich_new(c) if fam in NEW_FAMS else enrich(c),(i*48,0))
  out.save(path,optimize=True); return True

if __name__=='__main__':
  n=l=0
  for p in sorted(glob.glob(os.path.join(PX,'*_f[0-3].png'))):
    if os.path.basename(p).split('_')[0] in ('slyte','twitchel','whimber')+NEW_FAMS and bake_home(p):
      n+=1; lp=p[:-4]+'_light.png'
      if os.path.exists(lp): l+=bake_light(lp)
  print('baked home sheets',n,'light sheets',l)
