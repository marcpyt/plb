# Pętla Radomia. Układ PL-1992, środek mapy E=648450, N=397268.
# Punkty ze szkicu po dopasowaniu do ortofotomapy i cieniowanego NMT z 2017 r.
# 3 px/m. Pierwszy punkt to żółta linia. Na północny zachód w kierunku normalnym.
loop=[
 (614,550),(601,532),(587,509),(577,497),(563,492),(546,494),(528,505),
 (508,513),(487,514),(472,508),(462,494),(453,470),(447,441),(439,423),
 (427,409),(412,410),(401,417),(396,430),(404,451),(415,475),(423,501),
 (422,517),(412,524),(395,524),(372,515),(354,497),(345,476),(337,452),
 (326,427),(324,407),(330,393),(345,380),(369,366),(398,350),(411,339),
 (418,322),(415,302),(399,286),(379,278),(361,277),(337,283),(308,302),
 (279,323),(257,348),(243,375),(239,403),(249,435),(269,467),(288,504),
 (311,538),(334,561),(371,577),(412,591),(445,605),(476,606),(502,598),
 (530,586),(551,577),(569,576),(589,584),(603,598),(618,622),(636,657),
 (645,687),(645,715),(653,740),(668,759),(687,770),(706,783),(712,797),
 (710,804),(700,811),(680,812),(660,807),(632,799),(602,796),(569,783),
 (544,761),(533,745),(519,739),(510,742),(505,753),(506,775),(519,796),
 (538,812),(564,831),(583,854),(600,880),(617,891),(646,893),(679,887),
 (710,881),(737,880),(752,886),(757,899),(753,913),(739,925),(713,937),
 (692,951),(683,967),(686,985),(699,1008),(723,1038),(752,1066),(777,1086),
 (796,1094),(818,1095),(848,1089),(895,1072),(950,1051),(1006,1030),
 (1049,1018),(1068,1010),(1078,996),(1075,979),(1061,962),(1038,952),
 (1016,951),(997,958),(974,975),(939,996),(907,1019),(883,1034),
 (860,1041),(838,1044),(818,1042),(800,1032),(792,1017),(796,996),
 (807,980),(826,965),(847,957),(879,953),(911,950),(944,940),(965,931),
 (975,921),(975,908),(967,897),(952,892),(936,892),(915,898),(890,902),
 (877,912),(860,920),(848,921),(837,914),(834,902),(834,883),
 (830,853),(819,822),(808,788),(791,754),(771,734),(748,713),
 (730,690),(712,662),(685,625),(655,593),(630,569)]
# Pięć rzędów. Czoło stawki na początku niebieskiego odcinka.
grid=[(829,504),(785,512),(737,522),(696,531)]
entry=grid+[(674,537),(653,550),(640,559),(626,559),loop[0]]
back=grid+[(673,532),(653,525),(632,512),(612,511),(601,521),(603,536),loop[0]]

from pathlib import Path
import numpy as np, base64, json, sys
from scipy import ndimage as ndi
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
from PIL import Image
folder=Path(sys.argv[1] if len(sys.argv)>1 else '.')
dist=Path(__file__).resolve().parents[1]/'dist'
def path(a):
 return np.asarray(a,dtype='d')/3-220
def densely(a,delta,closed=True):
 v=np.vstack([a,a[0]]) if closed else np.array(a)
 d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(v,axis=0),axis=1))]
 return CubicSpline(d,v,bc_type='periodic' if closed else 'natural')(np.linspace(0,d[-1],round(d[-1]/delta),endpoint=not closed))
def sample(a,p):
 scale=a.shape[0]/440 if a.shape[0]==1760 else (a.shape[0]-1)/440
 u=(p+220)*scale-(.5 if a.shape[0]==1760 else 0)
 return ndi.map_coordinates(a,[u[...,1],u[...,0]],order=1)
ground=np.load(folder/'nmt2017.npy')[120:561,98:539].astype('d')
height=np.load(folder/'height2017.npy')[240:1121,196:1077].astype('d')
assert np.isfinite(ground).all() and np.isfinite(height).all()
red,green,blue=np.moveaxis(np.asarray(Image.open(dist/'textures/radom-orto.jpg')).astype('f'),2,0)
def normal(p):
 t=np.roll(p,-1,axis=0)-np.roll(p,1,axis=0)
 return np.c_[-t[:,1],t[:,0]] / np.linalg.norm(t,axis=1)[:,None]
def fit(p):
 # Przekroje co metr. Na otwartym terenie szukamy jasnego, odsłoniętego pasa ziemi.
 # Pod koronami drzew zanikający sygnał optyczny zastępuje kształt wymytej drogi.
 perp=normal(p)
 offset=np.arange(-6,6.01,.25)
 q=p[:,None,:]+offset[None,:,None]*perp[:,None,:]
 h=sample(ndi.gaussian_filter(ground,.57),q)
 top=sample(ndi.gaussian_filter(height,1.9),q)
 r,g,b=[sample(a,q) for a in (red,green,blue)]
 dirt=np.clip((r-93)/57,0,1)*np.clip((r-g+11)/10,0,1)
 dirt=ndi.gaussian_filter(dirt,(1.05,3.8))
 canopy=np.clip((top-2)/6,0,1)
 concave=ndi.gaussian_filter1d(h,12,axis=1)-h
 slope=np.abs(np.gradient(h,.25,axis=1))
 flat=1-np.clip(ndi.gaussian_filter1d(slope,3.2,axis=1)/.32,0,1)
 visibility=np.clip((dirt.max(axis=1)-.2)/.48,0,1)[:,None]
 rating=(1.34*dirt-.13*canopy)*visibility + .37*flat + np.clip(concave,-.42,.42)*(.55+.85*(1-visibility))
 cost=(.049*offset**2-ndi.gaussian_filter(rating,(1.45,1.6),mode=['wrap','nearest']))[:,8:-8]
 # Płynność toru i ciągłość między linią pomiaru a ostatnim zakrętem.
 choices=offset[8:-8]
 transition=2.15*(choices[:,None]-choices[None,:])**2
 dp=cost[0]+100*choices**2
 parents=[]
 for row in cost[1:]:
  score=dp[:,None]+transition
  parents.append(np.argmin(score,axis=0))
  dp=score.min(axis=0)+row
 idx=[int(np.argmin(dp+2.15*choices**2))]
 for layer in reversed(parents):idx.append(int(layer[idx[-1]]))
 corrected=ndi.gaussian_filter1d(choices[idx[::-1]],2.25,mode='wrap')
 corrected*=np.minimum(1,np.minimum(np.arange(len(p)),np.arange(len(p),0,-1))/10)
 q=p+corrected[:,None]*perp
 return q[::3].round(2)
center=fit(densely(path(loop),1))
axis=densely(center,.25)
a,b=path(entry),path(back)
roads=cKDTree(np.concatenate([axis,densely(a,.3,False),densely(b,.3,False)]))
z,x=np.mgrid[-220:221,-220:221]
d=roads.query(np.stack([x,z],axis=-1))[0]
# Wygładzamy głównie szum i ostre krawędzie na poszerzonym pasie jazdy.
# Zachowujemy wysokość podjazdów, przeciwstoków i zakrętów z NMT.
clean=ndi.gaussian_filter(ground,.47)
smooth=ndi.gaussian_filter(ground,1.08)
terrain=clean+(smooth-clean)*np.clip((5.45-d)/2.35,0,1)
# Tylko nadmierne pochylenia poprzeczne ograniczamy przy skarpach,
# bez usuwania skoków i falistości wzdłuż drogi.
norm=normal(axis)
left=sample(terrain,axis-norm*2.35)
right=sample(terrain,axis+norm*2.35)
middle=sample(terrain,axis)
pitch=ndi.gaussian_filter1d(np.clip((right-left)/4.7,-.125,.125),5,mode="wrap")
mid=ndi.gaussian_filter1d(.78*middle+.11*(left+right),3,mode='wrap')
gridpts=np.stack([x,z],axis=-1)
distance,k=cKDTree(axis).query(gridpts)
lateral=np.sum((gridpts-axis[k])*norm[k],axis=-1)
fitheight=mid[k]+pitch[k]*lateral
strength=.77*np.clip((5.15-distance)/2.35,0,1)*np.clip((np.abs(terrain-fitheight)-.035)*3.2+.22,0,1)
terrain+=(fitheight-terrain)*strength
base=152
elev=base64.b64encode(np.rint((terrain-base+30)*100).astype('<u2').tobytes()).decode()
# Wysokości roślinności pochodzą z różnicy NMPT-NMT, lokalne maksima są wierzchołkami koron.
# Pobliskie maksima łączymy w jedną koronę. Omijamy strefę przejazdu i oba wjazdy.
tops=ndi.gaussian_filter(np.clip(height,0,32),1.85)
i,j=np.where((tops==ndi.maximum_filter(tops,size=7))&(tops>1.3))
sel=np.argsort(-tops[i,j])
crowns=np.zeros_like(tops,dtype=bool)
trees=[]
for n in sel:
 u,v=i[n],j[n]
 if min(u,v,880-u,880-v)<28 or crowns[u,v]:continue
 xx,zz=v/2-220,u/2-220
 h=round(float(np.percentile(height[u-2:u+3,v-2:v+3],94)),1)
 if h<1.65 or roads.query([xx,zz])[0]<5.65:continue
 trees.append([xx,zz,h])
 radius=np.clip(h*.30+1.6,2.4,8.35)*2
 rr,cc=np.ogrid[-17:18,-17:18]
 crowns[u-17:u+18,v-17:v+18]|=(rr*rr+cc*cc<radius**2)
data={'loop':center.tolist(),'start':center[0].tolist(),'entry':a.round(2).tolist(),'entryReverse':b.round(2).tolist(),'size':440,'base':base,'ortho':'textures/radom-orto.jpg','trees':trees,'elevation':elev}
out=dist/'assets/radom.js'
out.write_text('// Radom. Ortofotomapa 19.05.2017, NMT i NMPT 15.11.2017, GUGiK. PL-1992 E=648450 N=397268.\nexport const radomRoute = '+json.dumps(data,separators=(',',':'))+';\n',encoding='utf8')
road=sample(terrain,axis)
print("Długość osi",np.linalg.norm(np.diff(np.vstack([axis,axis[0]]),axis=0),axis=1).sum(),"NMT na pętli",road.min(),road.max(),"Drzewa i krzewy",len(trees))

