"""Przetworzenie NMT i skanu ISOK dla toru Dakar Drift. Python, numpy, scipy, pyproj, laspy[lazrs].
Pliki ruda2012.asc oraz cztery arkusze 4991_23394*.laz należy umieścić w katalogu roboczym.
Orto 2015 (arkusz 6.130.28.15) - wycinek 1760 x 1760 od kolumny 1664, wiersza 184, 0.25 m/piksel.
"""
import base64, json, glob, pathlib
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
import pyproj
# Oś zdigitalizowana w wycinku 1440 x 720 od piksela 1824,764. Start na zachód.
route=[
 (605,432),(504,417),(382,393),(252,358),(161,322),(123,298),(92,265),
 (66,220),(58,193),(65,165),(83,137),(108,122),(139,115),(168,118),
 (196,132),(222,157),(247,193),(269,232),(292,257),(331,279),(389,308),
 (447,330),(498,359),(538,380),(587,395),(654,399),(724,404),(766,402),
 (803,392),(846,366),(876,337),(898,316),(918,303),(945,301),(985,313),
 (1044,326),(1071,325),(1097,313),(1118,282),(1127,247),(1122,219),
 (1107,197),(1086,179),(1064,170),(1036,166),(1006,171),(971,188),
 (943,198),(910,199),(875,189),(838,171),(803,161),(772,161),(741,173),
 (716,193),(697,220),(677,259),(658,286),(633,300),(602,303),(568,300),
 (538,288),(513,265),(498,235),(493,204),(499,175),(516,145),(544,123),
 (588,106),(639,84),(682,70),(723,60),(760,60),(829,72),(923,87),(1031,102),
 (1084,111),(1124,125),(1159,149),(1195,188),(1228,234),(1245,276),(1249,315),
 (1243,346),(1229,371),(1208,394),(1176,410),(1135,416),(1098,411),(1053,395),
 (993,385),(953,375),(924,364),(903,369),(887,384),(879,410),(884,440),
 (902,468),(925,489),(949,501),(989,508),(1032,502),(1065,492),(1095,491),
 (1121,499),(1144,517),(1165,551),(1187,582),(1217,601),(1249,608),(1275,605),
 (1306,591),(1332,581),(1352,585),(1369,602),(1374,626),(1368,647),(1351,666),
 (1328,678),(1300,681),(1260,673),(1220,656),(1156,618),(1104,588),(1062,572),
 (969,547),(879,519),(805,487),(738,453),(678,441)]
loop=(np.array(route)-[720,300])/4.
# Densyfikacja tylko na potrzeby maski jezdni
axis=np.vstack([np.linspace(a,b,int(np.linalg.norm(b-a)*3)+1) for a,b in zip(loop,np.roll(loop,-1,axis=0))])
tree=cKDTree(axis)
z,x=np.mgrid[-220:221,-220:221]
d=tree.query(np.c_[x.ravel(),z.ravel()])[0].reshape(x.shape)
E,N=6563036.,5572733.990731717
forward=pyproj.Transformer.from_crs(2177,2180,always_xy=True)
back=pyproj.Transformer.from_crs(2180,2177,always_xy=True)
east,north=forward.transform(E+x,N-z)
print('center',forward.transform(E,N))
m=np.loadtxt('ruda2012.asc',skiprows=6)
assert m.shape==(2319,2229)
raw=ndi.map_coordinates(m,[269395-north,east-491095],order=1)
assert raw.min()>270 and raw.max()<340
# usuwanie lokalnych artefaktów NMT i wygładzenie nawierzchni na styku nalotów
clean=raw+np.clip(ndi.median_filter(raw,3)-raw,-1,1)*.52
terrain=ndi.gaussian_filter(clean,.61)
terrain+=(ndi.gaussian_filter(terrain,1.22)-terrain)*np.clip((6-d)/2,0,1)
a=ndi.map_coordinates(terrain,[220+axis[:,1],220+axis[:,0]],order=1)
print('bounds',raw.min(),raw.max(),'road',a.min(),a.max(), 'slopes %',np.percentile(np.abs(np.diff(a))*300,[50,90,99,100]))
elev=base64.b64encode(np.rint((terrain-270)*100).astype('<u2').tobytes()).decode()
def canopy():
 import laspy
 files=sorted(glob.glob('4991_23394*.laz'))
 assert len(files)==4
 tops=np.zeros_like(raw)
 hits=np.zeros_like(raw)
 roofs=np.zeros_like(raw)
 totals=np.zeros(256)
 for f in files:
  with laspy.open(f) as reader:
   for p in reader.chunk_iterator(600000):
    xx,yy=np.asarray(p.x),np.asarray(p.y)
    sel=(xx>east.min())&(xx<east.max())&(yy>north.min())&(yy<north.max())
    if not sel.any():continue
    u,v=back.transform(xx[sel],yy[sel])
    row=np.rint(N-v+220).astype(int);col=np.rint(u-E+220).astype(int)
    ok=(row>=0)&(row<=440)&(col>=0)&(col<=440)
    row,col=row[ok],col[ok]
    cl=np.asarray(p.classification)[sel][ok]
    totals+=np.bincount(cl,minlength=256)
    high=np.asarray(p.z)[sel][ok]-raw[row,col]
    veg=(cl>=3)&(cl<=5)&(high>1)&(high<32)
    np.maximum.at(tops,(row[veg],col[veg]),high[veg])
    np.add.at(hits,(row[veg],col[veg]),1)
    np.maximum.at(roofs,(row[cl==6],col[cl==6]),high[cl==6])
 print('classes',totals[:10])
 np.savez('dakar-las.npz',tops=tops,hits=hits,roofs=roofs)
if not pathlib.Path('dakar-las.npz').exists():canopy()
cloud=np.load('dakar-las.npz')
tops=cloud['tops']
# Lokalne maksima koron i podszytu, odrzucanie pojedynczych odbić oraz krawędzi dachów
smooth=ndi.gaussian_filter(tops,.84)
possible=(smooth==ndi.maximum_filter(smooth,5))&(smooth>1.3)&(d>5.45)&(np.maximum(abs(x),abs(z))<204)&(ndi.maximum_filter(cloud['roofs'],7)<2)
r,c=np.where(possible)
covered=np.zeros_like(tops,dtype=bool)
trees=[]
for n in np.argsort(-smooth[r,c]):
 i,j=r[n],c[n]
 if covered[i,j]:continue
 ht=round(float(np.percentile(tops[i-1:i+2,j-1:j+2],93)),1)
 if ht<1.6:continue
 trees.append([int(j-220),int(i-220),ht])
 radius=np.clip(ht*.39+1,3.2,7)
 rr,cc=np.ogrid[-7:8,-7:8]
 covered[i-7:i+8,j-7:j+8]|=(rr*rr+cc*cc<radius**2)
print('objects',len(trees),'heights',np.histogram([t[2] for t in trees],[1,4,8,12,16,20,32])[0])
data={'loop':loop.tolist(),'start':loop[0].tolist(),'size':440,'ortho':'textures/dakar-orto.jpg','trees':trees,'elevation':elev}
out=pathlib.Path(__file__).resolve().parents[1]/'dist/assets/dakar.js'
out.write_text('// Ruda Śląska, Dakar Drift. Orto 2015, NMT i LiDAR 2012, GUGiK.\nexport const dakarRoute = '+json.dumps(data,separators=(',',':'))+';\n',encoding='utf8')
