"""Generate woven kit detail for the vertex-coloured rider."""
from pathlib import Path
import numpy as np
from PIL import Image
out=Path(__file__).resolve().parent.parent/'art'
y,x=np.mgrid[0:1024,0:1024]*np.pi/4
rng=np.random.default_rng(104)
fiber=np.sin(x)*np.cos(y)+rng.normal(size=x.shape)*.2
def write(name,data):
 Image.fromarray(data.clip(0,255).astype('uint8')).save(out/(name+'.webp'),quality=94)
write('weave',239+fiber*13)
write('finish',196+fiber*37)
dy,dx=np.gradient(fiber)
write('thread',np.stack([128-13*dx,128+13*dy,np.full_like(dx,253)],axis=2))
