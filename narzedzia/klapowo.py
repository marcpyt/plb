"""Wylewisko Klapowo. Uruchom po klapowo-lidar.py.
Oś w pikselach ortofotomapy PL-1992 E 346501–346821, N 429925–430245,
4 px/m. Żółta linia to punkt początkowy. Domyślnie w kierunku stawu.
"""
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
import sys,base64,json
folder=Path(sys.argv[1] if len(sys.argv)>1 else '.')
dist=Path(__file__).resolve().parents[1]/'dist'
points=[
 (717,756),(709,788),(700,823),(684,860),(664,893),(635,927),(618,953),
 (613,983),(616,1015),(627,1041),(647,1057),(678,1065),(723,1067),
 (775,1066),(817,1061),(846,1053),(867,1036),(877,1011),(878,978),
 (873,928),(862,868),(855,814),(856,769),(863,730),(877,676),
 (881,639),(880,564),(880,479),(881,402),(881,342),(878,309),
 (868,284),(847,266),(819,251),(783,233),(747,215),
 # Północne przedłużenie ze szkicu, nieobecne w dniu nalotu.
 (712,198),(676,180),(640,170),(602,164),(564,161),(524,160),
 (487,162),(462,167),(445,176),(439,191),(444,206),(457,215),
 (474,219),(509,215),(549,211),(589,213),(628,219),(670,232),
 (710,249),(751,269),
 # Przy drzewach wracamy na istniejącą nitkę prowadzącą wzdłuż pola.
 (782,284),(803,302),(814,328),(815,368),(812,417),(814,466),
 (821,520),(827,574),(833,621),(834,660),(825,700),(808,739),
 (783,778),(773,810),(774,846),(787,882),(806,919),(823,952),
 (827,975),(821,994),(805,1007),(786,1008),(774,995),(767,972),
 (754,928),(739,878),(735,837),(740,799),(755,750),(777,697),
 (790,657),(786,628),(770,608),(744,596),(705,593),(658,598),
 (605,604),(547,611),(499,623),(459,641),(422,665),(401,687),
 (391,717),(389,753),(396,793),(410,824),(435,844),(466,854),
 (495,851),(521,836),(528,820),(520,807),(496,801),(474,793),
 (465,778),(463,759),(476,737),(508,710),(546,680),(580,664),
 (615,655),(653,647),(683,649),(706,661),(719,682),(725,706),(722,731)]
loop=(np.asarray(points,dtype='d')-640)/4
def dense(p,step=.25):
 v=np.vstack((p,p[0]))
 d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(v,axis=0),axis=1))]
 curve=CubicSpline(d,v,bc_type='periodic')
 u=curve(np.linspace(0,d[-1],len(v)*40))
 s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(u,axis=0),axis=1))]
 coords=np.linspace(0,s[-1],round(s[-1]/step),endpoint=False)
 return np.column_stack([np.interp(coords,s,c) for c in u.T]),s[-1]
xy,length=dense(loop)
tang=np.roll(xy,-1,axis=0)-np.roll(xy,1,axis=0)
tang/=np.linalg.norm(tang,axis=1)[:,None]
norm=np.c_[-tang[:,1],tang[:,0]]
def sample(grid,p):
 q=p*4+640
 return ndi.map_coordinates(grid,[q[...,1],q[...,0]],order=1)

def align(h):
 # Przekroje poprzeczne co 25 cm. Szukamy pasa między skarpami, bez
 # prostowania podjazdów i kolein. Wygładzenie przesunięć wzdłuż drogi.
 global loop,xy,length,tang,norm
 side=np.arange(-5,5.01,.25)
 q=xy[:,None]+norm[:,None]*side[None,:,None]
 v=sample(ndi.gaussian_filter(h,2.1),q)
 slopes=np.abs(np.gradient(v,.25,axis=1))
 cost=ndi.uniform_filter1d(np.minimum(slopes,.65)**2,23,axis=1)
 cost+=.0023*side**2
 cost=ndi.gaussian_filter1d(cost,9,axis=0,mode='wrap')
 shift=side[12:-12][cost[:,12:-12].argmin(axis=1)]
 shift=ndi.gaussian_filter1d(shift,14,mode='wrap')
 indices=cKDTree(xy).query(loop)[1]
 loop=np.round(loop+norm[indices]*shift[indices,None],3)
 xy,length=dense(loop)
 tang=np.roll(xy,-1,axis=0)-np.roll(xy,1,axis=0)
 tang/=np.linalg.norm(tang,axis=1)[:,None]
 norm=np.c_[-tang[:,1],tang[:,0]]

def local(pt):
 return [(pt[0]-640)/4,(pt[1]-640)/4]

def pond_data(h,base):
 # Poziom wody z gruntu przy linii brzegowej. Skan nie podaje głębokości.
 shore=[(657,994),(661,984),(677,976),(697,972),(724,973),(730,980),
        (736,1004),(743,1029),(748,1040),(718,1042),(695,1040),
        (676,1032),(665,1021),(659,1009)]
 edge=np.array([local(q) for q in shore])
 level=round(float(np.median(sample(h,edge)))+.04,2)
 return {'shore':edge.tolist(),'level':round(level-base,2)}

def track_marks(t):
 # Stare bruzdy oznaczamy tylko w miejscach zmierzonego obniżenia. Bez dodawania głębokości.
 offset=np.arange(-4.75,4.76,.25)
 q=xy[:,None,:]+norm[:,None,:]*offset[None,:,None]
 v=sample(t,q)
 dep=(v[:,:-10]+v[:,10:])/2-v[:,5:-5]
 dep=ndi.gaussian_filter(dep,(1.8,.7),mode=('wrap','nearest'))
 paths=[]
 for first,last in [(-3,-1.5),(-1.5,0),(0,1.5),(1.5,3.01)]:
  r=np.where((offset[5:-5]>=first)&(offset[5:-5]<last))[0]
  win=r[np.argmax(dep[:,r],axis=1)]
  shift=ndi.gaussian_filter1d(offset[win+5],3,mode='wrap')
  center=xy+norm*shift[:,None]
  power=np.clip((dep[np.arange(len(v)),win]-.038)/.145,0,1)
  path=[]
  for pt,weight in zip(center[::2],power[::2]):
   if weight<.07:
    if len(path)>3:paths.append(path)
    path=[]
   else:path.append([round(float(pt[0]),2),round(float(pt[1]),2),round(float(weight),2)])
  if len(path)>3:paths.append(path)
 return paths
def vegetation(canopy,axis):
 t=ndi.gaussian_filter(canopy,2.1)
 choose=(t==ndi.maximum_filter(t,7))&(t>1.3)
 u,v=np.where(choose)
 used=np.zeros_like(t,dtype=bool)
 trees=[]
 for j in np.argsort(-t[u,v]):
  i,k=u[j],v[j]
  if min(i,k,640-i,640-k)<34 or used[i,k]:continue
  x,z=k/2-160,i/2-160
  h=float(np.percentile(canopy[i-2:i+3,k-2:k+3],95))
  if not 1.65<h<30 or axis.query([x,z])[0]<6:continue
  if ((x-15)/12)**2+((z-92)/10)**2<1:continue
  trees.append([x,z,round(h,1)])
  radius=np.clip(h*.30+1.6,2.3,7.8)*2
  a,b=np.ogrid[-16:17,-16:17]
  used[i-16:i+17,k-16:k+17]|=(a*a+b*b<radius**2)
 return trees
def build():
 p=np.load(folder/'dem2024.npz')
 h=p['height'].astype('d')
 align(h)
 # Na północnym przedłużeniu w 2024 r. nie było jeszcze wyjeżdżonej nitki.
 # Zachowaj poziom i spadek gruntu, łagodząc nierówności pod koronami.
 rows,cols=np.mgrid[100:300,390:780]
 delta=cKDTree(xy).query(np.stack([cols*.25-160,rows*.25-160],axis=-1))[0]
 mask=np.clip((6-delta)/2,0,1)*np.clip((756-cols)/75,0,1)
 patch=h[100:300,390:780]
 patch+=(ndi.gaussian_filter(patch,5.2)-patch)*mask
 # Przy jezdni tylko filtr dla pojedynczych odchyleń i bardzo stromych krawędzi.
 # Pomiary wyjeżdżonych obniżeń zachowujemy w polu fizyki.
 axis=cKDTree(xy)
 high=ndi.gaussian_filter(h,.78)
 coarse=ndi.gaussian_filter(h,2.25)
 g=np.hypot(*np.gradient(high,.25))
 danger=ndi.gaussian_filter(np.clip((g-.38)/.32,0,1),2.1)
 surface=high+(coarse-high)*danger
 # Poza pasem jazdy obniżamy także rozdzielczość wizualną do 1 m.
 wide=ndi.gaussian_filter(surface,1.55)
 for j in range(0,1281,96):
  z,x=np.mgrid[j:min(j+96,1281),0:1281]
  d=axis.query(np.stack([x*.25-160,z*.25-160],axis=-1),distance_upper_bound=12,workers=4)[0]
  width=1-np.clip((d-5.0)/3,0,1)
  wide[j:j+96]+=(surface[j:j+96]-wide[j:j+96])*width
 t=wide
 base=round(float(np.median(h)))
 quant=np.rint((t-base+30)*100)
 assert quant.min()>0 and quant.max()<65535
 elev=base64.b64encode(quant.astype('<u2').tobytes()).decode()
 trees=vegetation(p['canopy'],axis)
 ruts=track_marks(t)
 data={'loop':loop.tolist(),'start':loop[0].tolist(),'size':320,'cells':1280,'base':base,
       'distRange':13,'borderScale':.375,'ortho':'textures/klapowo-orto.jpg','trees':trees,'ruts':ruts,'elevation':elev}
 out=dist/'assets/klapowo.js'
 data['pond']=pond_data(h,base)
 data['dividers']=[local((a,b))+local((c,d)) for a,b,c,d in [
  (639,941,645,931),(733,932,737,947),(777,925,782,943),
  (841,935,847,954),(844,506,860,506),(732,231,736,242),
  (592,582,612,581),(600,628,617,626),(627,680,639,692)]]
 out.write_text('// Wylewisko Klapowo. GUGiK 16–17.10.2024, PL-1992 346661,430085. Północ według szkicu.\nexport const klapowoRoute = '+json.dumps(data,separators=(',',':'))+';\n',encoding='utf8')
 road=sample(t,xy)
 print('Tor',length,road.min(),road.max(),'drzewa',len(trees),'ślady',len(ruts),'największa zmiana / 25 cm',np.abs(np.diff(road)).max())
 np.save(folder/'klapowo.npy',t)
 np.savetxt(folder/'path.csv',xy*4+640,fmt='%.1f',delimiter=',')
build()
