"""Wylewisko Klapowo, GUGiK 17.10.2024, PL-1992, PL-EVRF2007-NH.
Pobierz dwa pliki LAZ wymienione w CZYTAJ.txt do wskazanego katalogu.
W grze X rośnie na wschód, Z na południe, początek E=346661, N=430085.
"""
from pathlib import Path
import numpy as np, laspy,sys
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
folder=Path(sys.argv[1] if len(sys.argv)>1 else '.')
def cut(year):
 files=[folder/name for name in ('81099_1569554_M-33-10-D-c-1-3-4.laz',
                                 '81099_1569557_M-33-10-D-c-1-4-3.laz')]
 pieces=[]
 for f in files:
  with laspy.open(f) as reader:
   for c in reader.chunk_iterator(600000):
    xx=np.asarray(c.x)-346661
    zz=430085-np.asarray(c.y)
    ok=(abs(xx)<166)&(abs(zz)<166)
    if ok.any():
     pieces.append(np.column_stack([xx[ok],zz[ok],np.asarray(c.z)[ok],np.asarray(c.classification)[ok]]).astype('f'))
 pts=np.concatenate(pieces)
 print(year,pts.shape,'klasy',np.unique(pts[:,3],return_counts=True),flush=True)
 np.save(folder/f'points{year}.npy',pts)
 return pts
def dem(year):
 p=folder/f'points{year}.npy'
 pts=np.load(p) if p.exists() else cut(year)
 ground=pts[pts[:,3]==2,:3]
 kd=cKDTree(ground[:,:2])
 size=1281
 x=np.linspace(-160,160,size)
 heights=np.empty((size,size),dtype='f')
 nearest=np.empty_like(heights)
 for off in range(0,size,32):
  coords=np.stack(np.meshgrid(x,x[off:off+32]),axis=-1)
  dist,ix=kd.query(coords,k=10,workers=4)
  near=ground[ix,2]
  # Lokalny odporny na pojedyncze odstające odbicia estymator ważony odległością.
  med=np.median(near,axis=-1,keepdims=True)
  mad=np.median(abs(near-med),axis=-1,keepdims=True)
  weights=np.exp(-0.5*(dist/np.maximum(.225,dist[:,:,-1:]*.365))**2)
  weights*=1/np.maximum(1,abs(near-med)/(.10+3.5*mad))**2
  heights[off:off+32]=np.sum(near*weights,axis=-1)/np.sum(weights,axis=-1)
  nearest[off:off+32]=dist[:,:,0]
 canopy=np.zeros((641,641),dtype='f')
 veg=pts[(pts[:,3]>=3)&(pts[:,3]<=5)&(abs(pts[:,0])<160)&(abs(pts[:,1])<160)]
 ix,iz=np.rint(veg[:,:2]*2+320).astype(int).T
 np.maximum.at(canopy,(iz,ix),np.clip(veg[:,2]-heights[iz*2,ix*2],0,32))
 np.savez(folder/f'dem{year}.npz',height=heights,nearest=nearest,canopy=canopy)
 print(year,'NMT',np.percentile(heights,[0,50,100]),'odległości',np.percentile(nearest,[50,90,99]),flush=True)
dem(2024)

