"""Generate three linear channels for ribbed shell and snow normal detail."""
import numpy as np
from PIL import Image
from pathlib import Path
base=Path(__file__).resolve().parents[1]/'fjordrush/src/art'
sky=Image.open(base/'dawn.webp')
assert sky.size==(4096,2048)
sky.save(base/'sky.webp',quality=68,method=6)
sky.close()
(base/'dawn.webp').unlink()
y,x=np.mgrid[0:1024,0:1024]
rng=np.random.default_rng(8134)
for cloth in [True,False]:
 if cloth:
  f=np.sin(x*np.pi/4)*np.sin(y*np.pi/4)+.28*np.cos((x-y)*np.pi/2)
 else:
  f=.27*np.sin(x*np.pi/4)+.22*rng.standard_normal(x.shape)
  for k in range(7):
   t=x-148*k-42*np.sin(y*np.pi/512+k)
   for q in (0,35):f-=2.75*np.exp(-(((t-q+512)%1024-512)/3)**2)
 dy,dx=np.gradient(f)
 def write(name,pixels):
  Image.fromarray(np.uint8(np.clip(pixels,0,255))).save(base/name,quality=65,method=6)
 write('braid.webp' if cloth else 'piste.webp',np.stack([128-54*dx,128-54*dy,np.full(x.shape,250)],axis=-1))
 if cloth:
  write('shell.webp',234+f*19)
  write('sheen.webp',172+f*37)
