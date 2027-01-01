"""MX Stanisławka. Trasa 2014 według szkicu gracza, z dopasowaniem do ortofotomapy GUGiK.
Python z numpy, scipy, pyproj oraz laspy[lazrs]. Oryginalny ASC i dwa arkusze LAZ w bieżącym katalogu.
Wycinek referencyjny z ortofotomapy 2015 7.152.30.04 od piksela 2200,1448. 4 piksele = 1 m.
"""
import base64,json,glob,pathlib
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import pyproj
# Żółta linia. Pierwszy odcinek na południowy zachód, następnie zachodnia strona toru.
loop=[
 (496,355),(478,376),(450,411),(421,446),(398,481),(386,511),(371,558),
 (359,612),(356,668),(368,715),(380,769),(394,820),(396,862),(392,919),
 (385,965),(376,995),(363,1015),(347,1024),(327,1024),(314,1015),(309,996),
 (314,964),(323,930),(339,889),(345,861),(337,843),(320,835),(301,839),
 (289,855),(280,893),(271,940),(257,988),(239,1044),(221,1108),(200,1162),
 (194,1193),(199,1222),(219,1256),(240,1286),(248,1307),(244,1330),(225,1353),
 (190,1373),(159,1393),(134,1424),(119,1462),(110,1505),(110,1559),(122,1594),
 (147,1611),(181,1616),(203,1609),(222,1589),(244,1540),(262,1492),(281,1442),
 (298,1390),(311,1337),(309,1303),(297,1278),(276,1251),(262,1228),(259,1209),
 (266,1190),(282,1176),(307,1169),(338,1165),(367,1155),(386,1136),(397,1104),
 (403,1076),(418,1018),(439,960),(457,919),(472,869),(471,824),(453,777),
 (436,735),(427,699),(432,676),(447,655),(480,635),(523,614),(548,594),
 (562,570),(566,547),(558,534),(543,533),(521,546),(498,570),(474,586),
 (447,593),(430,587),(424,573),(431,552),(453,519),(480,486),(509,460),
 (551,439),(590,421),(609,406),(616,384),(611,366),(593,354),(554,345),(520,344)]
# Pole startowe przy budynkach jest wspólne. Ostatnie metry wjazdu dopasowano do kierunku.
grid=[(535,139),(529,176),(518,227),(505,280)]
entry=grid+[(500,311),(500,337),(496,355)]
back=grid+[(490,303),(480,320),(477,335),(481,348),(496,355)]
def meters(xy):return (np.array(xy,dtype=float)-[360.,760.])/4
def routepts(a,closed=False):
 path=meters(a)
 if closed:path=np.vstack([path,path[0]])
 return np.vstack([np.linspace(u,v,max(3,int(np.linalg.norm(v-u)*3))) for u,v in zip(path[:-1],path[1:])])
axis=routepts(loop,True)
roads=cKDTree(np.concatenate([axis,routepts(entry),routepts(back)]))
z,x=np.mgrid[-220:221,-220:221]*1.2
d=roads.query(np.c_[x.ravel(),z.ravel()])[0].reshape(x.shape)
E,N=7577439.998660001,5684448.000378
to92=pyproj.Transformer.from_crs(2178,2180,always_xy=True)
backproj=pyproj.Transformer.from_crs(2180,2178,always_xy=True)
u,v=to92.transform(E+x,N-z)
asc=np.loadtxt(glob.glob('5378_507461*.asc')[0],skiprows=6)
assert asc.shape==(2407,2277)
raw=ndi.map_coordinates(asc,[385191-v,u-715636],order=1)
# Fragment poza granicą północnego arkusza leży ponad 78 m od wyjazdu.
# Na obrzeżu scenerii przedłuż ostatnie poprawne wysokości, bez zmian na pętli i wjeździe.
bad=raw<140
if bad.any():
 assert d[bad].min()>70
 ix=ndi.distance_transform_edt(bad,return_distances=False,return_indices=True)
 raw[bad]=raw[tuple(ix[:,bad])]
assert raw.min()>140 and raw.max()<240
clean=raw+np.clip(ndi.median_filter(raw,3)-raw,-.7,.7)*.30
terrain=ndi.gaussian_filter(clean,.49)
# Wygładź szum na jezdni. Zachowaj naturalne garby, wzniesienia i poprzeczne pochylenia terenu.
terrain+=(ndi.gaussian_filter(clean,.95)-terrain)*np.clip((6.3-d)/2.5,0,1)
a=ndi.map_coordinates(terrain,[220+axis[:,1]/1.2,220+axis[:,0]/1.2],order=1)
base=round(float((a.min()+a.max())*.5))
print("NMT",raw.min(),raw.max(),"droga",a.min(),a.max(),"odniesienie",base,"szkic",np.linalg.norm(np.diff(axis,axis=0),axis=1).sum())
elev=base64.b64encode(np.rint((terrain-base+30)*100).astype('<u2').tobytes()).decode()
def canopy():
 import laspy
 files=sorted(glob.glob('5376_50809*.laz'))
 assert len(files)==2
 tops=np.zeros_like(raw)
 roofs=np.zeros_like(raw)
 for f in files:
  with laspy.open(f) as reader:
   for p in reader.chunk_iterator(600000):
    xx,yy=np.asarray(p.x),np.asarray(p.y)
    sel=(xx>u.min())&(xx<u.max())&(yy>v.min())&(yy<v.max())
    if not sel.any():continue
    east,north=backproj.transform(xx[sel],yy[sel])
    row=np.rint((N-north)/1.2+220).astype(int);col=np.rint((east-E)/1.2+220).astype(int)
    ok=(row>=0)&(row<=440)&(col>=0)&(col<=440)
    row,col=row[ok],col[ok]
    cl=np.asarray(p.classification)[sel][ok]
    high=np.asarray(p.z)[sel][ok]-raw[row,col]
    veg=(cl>=3)&(cl<=5)&(high>1)&(high<32)
    np.maximum.at(tops,(row[veg],col[veg]),high[veg])
    np.maximum.at(roofs,(row[cl==6],col[cl==6]),high[cl==6])
 np.savez('mx-las.npz',tops=tops,roofs=roofs)
if not pathlib.Path('mx-las.npz').exists():canopy()
cloud=np.load('mx-las.npz')
tops=cloud['tops']
smooth=ndi.gaussian_filter(tops,.79)
possible=(smooth==ndi.maximum_filter(smooth,3))&(smooth>1.1)&(d>5.65)&(np.maximum(abs(x),abs(z))<249)&(ndi.maximum_filter(cloud['roofs'],7)<1.9)
r,c=np.where(possible)
covered=np.zeros_like(tops,dtype=bool)
trees=[]
for n in np.argsort(-smooth[r,c]):
 i,j=r[n],c[n]
 if covered[i,j]:continue
 ht=round(float(np.percentile(tops[i-1:i+2,j-1:j+2],93)),1)
 if ht<1.6:continue
 trees.append([round(float(x[i,j]),1),round(float(z[i,j]),1),ht])
 radius=np.clip((ht*.30+1.6)/1.2,2.4,6.6)
 rr,cc=np.ogrid[-7:8,-7:8]
 covered[i-7:i+8,j-7:j+8]|=(rr*rr+cc*cc<radius**2)
print('obiekty',len(trees))
# Obrysy wybranych gospodarstw z północnej części ortofotomapy. Długość, szerokość i wysokość w metrach.
farm=[]
for col,row,w,l,angle in [(682,155,17,14,4),(634,204,8,24,7),(666,225,21,6,6),(702,199,8,21,16),
 (553,237,8,14,10),(521,264,19,7,17),(468,234,25,6,3),(543,161,10,10,-8),(502,201,14,7,14),
 (352,240,20,7,5),(370,200,7,10,8),(764,173,10,10,22),(297,197,11,8,-9),(175,235,12,10,-3)]:
 xx,zz=(col*32/55-311.25,row*32/55-301.)
 i,j=round(zz/1.2+220),round(xx/1.2+220)
 roof=cloud['roofs'][i-3:i+4,j-3:j+4]
 h=np.median(roof[roof>2]) if (roof>2).sum()>3 else (5.5 if w>10 else 4.5)
 farm.append([round(xx,1),round(zz,1),w,l,angle,round(float(np.clip(h,3.8,11)),1)])
data={'loop':meters(loop).tolist(),'start':meters(loop)[0].tolist(),'entry':meters(entry).tolist(),'entryReverse':meters(back).tolist(),'size':528,'base':base,'ortho':'textures/stanislawka-orto.jpg','farm':farm,'trees':trees,'elevation':elev}
out=pathlib.Path(__file__).resolve().parents[1]/'dist/assets/stanislawka.js'
out.write_text('// MX Stanisławka. Szkic 2014, ortofotomapa 2015, NMT i LiDAR 2013, GUGiK.\nexport const mxRoute = '+json.dumps(data,separators=(',',':'))+';\n',encoding='utf8')
