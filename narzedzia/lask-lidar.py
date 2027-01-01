"""Wytnij obszar Torfianki z plików LAZ. EPSG:2180, E=510817 N=414186.
Wysokości roczników 2022 i 2024 są w EVRF2007, 2012 w KRON86.
Porównywane są różnice lokalne, bez porównywania wysokości bezwzględnych między układami.
"""
from pathlib import Path
import numpy as np, laspy,sys
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
folder=Path(sys.argv[1] if len(sys.argv)>1 else '.')
prefix={2012:'4810',2022:'76780',2024:'79462'}
def cut(year):
 files=sorted(folder.glob(prefix[year]+'_*_M-34-15-A-b-3-*.laz'))
 if len(files)!=4: raise ValueError(f'Potrzebne cztery arkusze LAZ dla roku {year}')
 pieces=[]
 for f in files:
  with laspy.open(f) as reader:
   for c in reader.chunk_iterator(600000):
    xx=np.asarray(c.x)-510817
    zz=414186-np.asarray(c.y)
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
  weights=np.exp(-0.5*(dist/np.maximum(.195,dist[:,:,-1:]*.44))**2)
  weights*=1/np.maximum(1,abs(near-med)/(.10+3.5*mad))**2
  heights[off:off+32]=np.sum(near*weights,axis=-1)/np.sum(weights,axis=-1)
  nearest[off:off+32]=dist[:,:,0]
 canopy=np.zeros((641,641),dtype='f')
 veg=pts[(pts[:,3]>=3)&(pts[:,3]<=5)&(abs(pts[:,0])<160)&(abs(pts[:,1])<160)]
 ix,iz=np.rint(veg[:,:2]*2+320).astype(int).T
 np.maximum.at(canopy,(iz,ix),np.clip(veg[:,2]-heights[iz*2,ix*2],0,32))
 np.savez(folder/f'dem{year}.npz',height=heights,nearest=nearest,canopy=canopy)
 print(year,'NMT',np.percentile(heights,[0,50,100]),'odległości',np.percentile(nearest,[50,90,99]),flush=True)
for year in [2022,2024,2012]:dem(year)

