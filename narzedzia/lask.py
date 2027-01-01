"""Zbuduj pomiarowy tor Wrak Race Łask. Uruchom po lask-lidar.py."""
from lask_os import *
from scipy.interpolate import LinearNDInterpolator
from zipfile import ZipFile
from PIL import Image
import base64,json
folder=Path(sys.argv[1] if len(sys.argv)>1 else '.')
dist=Path(__file__).resolve().parents[1]/'dist'
def historic():
 # Archiwalne NMT PL-EVRF2007, identyczny układ jak w danych ALS 2024.
 # Część plików GUGiK kończy się urwanym rekordem poza obszarem trasy.
 out=[]
 for prefix in ['70014_809761','70015_810242']:
  with ZipFile(next(folder.glob(prefix+'*.xyz.zip'))) as z:
   with z.open(next(n for n in z.namelist() if n.lower().endswith('.xyz'))) as src:
    while buf:=src.read(4*1024*1024):
     buf+=src.readline()
     a=np.fromstring(buf.decode('utf-8-sig').strip(),sep=' ')
     a=a[:len(a)//3*3].reshape(-1,3)
     east,north,h=a.T
     sel=(east>=510780)&(east<=510940)&(north>414245)&(north<=414360)
     # Stare wyrobisko pod łukiem nie jest śladem wyjeżdżonym przez auta.
     sel&=~((east>510865)&(east<510913)&(north>414299)&(h<173.03))
     out.append(a[sel])
 p=np.vstack(out)
 p=p[np.unique(p[:,:2],axis=0,return_index=True)[1]]
 model=LinearNDInterpolator(np.c_[(p[:,0]-510657)*4,(414346-p[:,1])*4],p[:,2])
 return model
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
  power*=np.clip((xy[:,1]+81)/12,0,1)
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
 rgb=np.asarray(Image.open(dist/'textures/lask-orto.jpg')).astype('f')
 view=ndi.gaussian_filter(rgb[:,:,0],4)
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
  if view[2*i,2*k]>111 or (x>8 and z>0) or (i<145 and 285<k<530):continue
  trees.append([x,z,round(h,1)])
  radius=np.clip(h*.30+1.6,2.3,7.8)*2
  a,b=np.ogrid[-16:17,-16:17]
  used[i-16:i+17,k-16:k+17]|=(a*a+b*b<radius**2)
 return trees
def build():
 p=np.load(folder/'dem2024.npz')
 h=p['height'].astype('d')
 # Zastąp cały obszar późniejszych zwałów gruzu, także od strony pobocza.
 # Zastosuj łagodne przejście od skanu do archiwalnego wysokościowego modelu lotniczego.
 z,x=np.mgrid[0:381,530:1081]
 w=np.clip(np.minimum.reduce([(x-559)/88,(1070-x)/75,(356-z)/61]),0,1)
 historic_ground=historic()(x,z)
 assert np.isfinite(historic_ground[w>0]).all()
 w=w*w*(3-2*w)
 old=ndi.gaussian_filter(np.nan_to_num(historic_ground,nan=174.0),5.5)
 patch=h[:381,530:1081]
 patch+=(old-patch)*w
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
 base=176
 quant=np.rint((t-base+30)*100)
 assert quant.min()>0 and quant.max()<65535
 elev=base64.b64encode(quant.astype('<u2').tobytes()).decode()
 trees=vegetation(p['canopy'],axis)
 ruts=track_marks(t)
 data={'loop':loop.tolist(),'start':loop[0].tolist(),'size':320,'cells':1280,'base':base,
       'distRange':13,'borderScale':.375,'ortho':'textures/lask-orto.jpg','trees':trees,'ruts':ruts,'elevation':elev}
 out=dist/'assets/lask.js'
 out.write_text('// Torfianka. GUGiK, ALS 27.04.2024, ortofotomapa i uzupełnienie łuku 22.04.2018. PL-1992 510817,414186.\nexport const laskRoute = '+json.dumps(data,separators=(',',':'))+';\n',encoding='utf8')
 road=sample(t,xy)
 print('Tor',length,road.min(),road.max(),'drzewa',len(trees),'ślady',len(ruts),'największa zmiana / 25 cm',np.abs(np.diff(road)).max())
 np.save(folder/'wrakrace.npy',t)
build()
