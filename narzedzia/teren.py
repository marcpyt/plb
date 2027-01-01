"""Przetworzenie pomiarów GUGiK dla obecnej trasy. Współrzędne PL-1992, wysokości PL-EVRF2007-NH.
Uruchomienie: python teren.py plik.laz plik.asc wyjscie.js
Wymagane pakiety: numpy >= 2.1, scipy, laspy, lazrs.
"""
from pathlib import Path
import base64, json, re, sys
import laspy
import numpy as np
from scipy import ndimage as ndi, spatial
from scipy.interpolate import CubicSpline

if len(sys.argv)!=4:
    raise SystemExit(__doc__)
cloud, raster, dest = map(Path, sys.argv[1:])
route=Path(__file__).resolve().parents[1]/"dist"/"assets"/"route.js"
# Transformację dopasowano do referencyjnej siatki z wersji dist2 i usługi WCS.
east0, north0 = 247859.03392651153, 362730.67968646676
theta, sx, sz = 0.04849307750033377, 1.0020551067609675, 1.007581011712313
z,x=np.mgrid[-220:221,-220:221]
east=east0+x*sx*np.cos(theta)-z*sz*np.sin(theta)
north=north0-z*sz*np.cos(theta)-x*sx*np.sin(theta)
with raster.open() as f:
    fields=dict(f.readline().split() for _ in range(6))
    if (float(fields["xllcenter"]),float(fields["yllcenter"]),float(fields["cellsize"]),int(fields["nrows"]))!=(246089,361222,1,2423):
        raise ValueError("Oczekiwano arkusza NMT 83829_1793836_M-33-31-D-d-1-1.asc")
    src=np.loadtxt(f)
photo=ndi.map_coordinates(src,[363644-north,east-246089],order=1)
with laspy.open(cloud) as las:
    data=[]
    for p in las.chunk_iterator(1000000):
        mask=(p.x<248110)&(p.x>247610)&(p.y>362480)&(p.y<362980)&(p.classification==2)&(p.withheld==0)
        if mask.any():
            data.append(np.column_stack([p.x[mask],p.y[mask],p.z[mask]]))
pts=np.concatenate(data)
print('Punkty klasy gruntu w wycinku',len(pts))
tree=spatial.cKDTree(pts[:,:2])
coords=np.stack([east,north],axis=-1)
dd,ix=tree.query(coords,k=14,workers=4)
# Wyznaczamy płaszczyznę lokalną z wagami zależnymi od zagęszczenia pomiarów.
data=pts[ix]
design=data.copy()
design[:,:,:,:2]-=coords[:,:,None,:]
design[:,:,:,2]=1
weights=np.exp(-0.5*(dd/np.maximum(dd[:,:,-1:]*.48,.46))**2)
weighted=(design*weights[:,:,:,None]).swapaxes(-2,-1)
fit=np.linalg.solve(weighted@design+np.diag([1e-4,1e-4,0]),weighted@data[:,:,:,2:])
laser=fit[:,:,2,0]
gap=dd[:,:,0]
loop=np.array(json.loads(re.search('loop:(.*?),start:',route.read_text(encoding="utf-8"))[1]))
dense=[]
for i,p in enumerate(loop):
    end=loop[(i+1)%len(loop)]
    dense.extend(np.linspace(p,end,max(2,int(5*np.linalg.norm(p-end)))))
dist,_=spatial.cKDTree(dense).query(np.stack((x,z),axis=-1))
pts=np.vstack([loop,loop[0]])
s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=-1))]
sp=CubicSpline(s,pts,bc_type="periodic")
ds=np.arange(0,s[-1],.5)
path=sp(ds)
t=sp(ds,1)
t/=np.linalg.norm(t,axis=1)[:,None]
n=np.stack([-t[:,1],t[:,0]],axis=1)
def at(h,p):
    return ndi.map_coordinates(h,[p[...,1]+220,p[...,0]+220],order=1)
from scipy.ndimage import gaussian_filter as smooth, gaussian_filter1d as smooth1
import base64
# Miejsca bez dostatecznego pokrycia laserem lub po zmianach robót ziemnych.

def ease(a,b,v):
 f=np.clip((v-a)/(b-a),0,1);return f*f*(3-2*f)
reliability=(1-ease(.55,1.8,gap))*(1-ease(.18,1.,abs(laser-photo)))
weight=smooth(reliability,.9)*(.60+.25*ease(3,10,dist))
src=photo+weight*np.clip(laser-photo,-.9,.9)
print('laser mean weight',weight.mean(),weight[dist<4].mean())
# Oś jezdni traktowana jako łagodnie filtrowana powierzchnia ze zmiennym pochyleniem poprzecznym.
z,x=np.mgrid[-220:221,-220:221];coords=np.stack([x,z],axis=-1)
distance,index=spatial.cKDTree(path).query(coords)
offset=coords-path[index];side=(offset*n[index]).sum(axis=-1);along=(offset*t[index]).sum(axis=-1)
samples=at(src,path[:,None,:]+n[:,None,:]*np.arange(-2,3)[None,:,None])
center=smooth1(np.median(samples[:,1:4],axis=1),2.6,mode='wrap')
slope=np.clip(smooth1((samples[:,4]-samples[:,0])/4,4,mode='wrap'),-.155,.155)
long=np.gradient(center,.5)
long[0]=long[-1]=.5*(long[0]+long[-1])
road=center[index]+slope[index]*side+long[index]*along
raw=smooth(src,.56)
mix=.67*(1-ease(2.15,5.75,distance))
result=raw+(road-raw)*mix
# Przejście na pobocze bez skoków wysokości.
result=smooth(result,.55)
print('new',result.min(),result.max(),result.shape)
v=at(result,path[:,None,:]+n[:,None,:]*np.arange(-4,5)[None,:,None])
print('centerline',v[:,4].min(),v[:,4].max(),'along',np.percentile(np.abs(np.gradient(v[:,4],.5)),[50,90,95,99,100]),'cross',np.percentile(np.abs(v[:,6]-v[:,2])/4,[50,90,95,99,100]))
base=270
ints=np.rint((result-base)*100).astype('<u2')
with dest.open('w',encoding='utf8') as f:
 f.write('// GUGiK, PL-EVRF2007-NH, LiDAR 04.09.2021 + NMT 13.06.2025. Wierszami od północy, co metr, w cm ponad 270 m.\nexport const elevation = "' +base64.b64encode(ints.tobytes()).decode()+'";\n')

