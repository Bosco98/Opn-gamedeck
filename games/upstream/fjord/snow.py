"""Deterministic ski tracks, packed powder and sun crust."""
from PIL import Image
import numpy as np
rng=np.random.default_rng(27)
y,x=np.mgrid[0:1024,0:1024]
h=rng.normal(0,.15,x.shape)
for n in (8,32,128,512):
 h+=np.asarray(Image.fromarray(rng.normal(0,.25,(n,n)).astype('f')).resize((1024,1024)))
for i in range(12):
 t=x-rng.uniform(0,1024)-rng.uniform(8,65)*np.sin(y*np.pi/512+i)
 for v in (0,26):
  d=(t-v+512)%1024-512
  h-=np.exp(-d*d/18)*1.9
dy,dx=np.gradient(h)
for name,a in [('crust',236+13*h),('rough',189+h*28),('grain',np.stack([-dx*72+128,-dy*72+128,np.full_like(dx,251)],axis=2))]:
 Image.fromarray(np.uint8(a.clip(0,255))).save('art/'+name+'.webp',quality=96)
