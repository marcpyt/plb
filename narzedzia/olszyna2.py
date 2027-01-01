# Olszyna Motopark II. Wersja ze szkicu 2017.
# Współrzędne w wycinku mapy PL-1992 69928_656540 od 2106,1670, 0.5 m/px.
# Zaczynamy od żółtej linii. Z drogi na południe w lewo, potem północny nawrót.
road=[
 (692,238),(692,258),(695,278),(702,296),(715,308),(733,315),(749,314),
 (765,307),(779,295),(791,275),(800,250),(808,223),(818,193),(829,164),
 (835,136),(838,110),(842,96),(851,86),(864,84),(877,88),(887,98),
 (896,114),(904,131),(914,148),(925,160),(941,168),(959,175),(977,181),
 (986,189),(988,198),(984,207),(975,213),(959,215),(936,212),(911,205),
 (888,202),(868,204),(852,211),(839,224),(827,243),(819,263),(813,285),
 (810,311),(811,348),(811,375),(806,396),(795,416),(779,434),(767,451),
 (762,467),(762,484),(769,506),(781,521),(798,535),(815,541),(831,543),
 (846,539),(858,529),(865,516),(868,500),(866,474),(859,445),(854,417),
 (850,383),(847,344),(846,313),(848,278),(850,256),(857,238),(867,231),
 (878,231),(885,237),(887,247),(883,269),(874,294),(872,321),(875,353),
 (883,385),(899,412),(921,444),(945,482),(964,517),(980,546),(989,563),
 (989,578),(984,590),(972,598),(955,601),(930,598),(899,593),(869,593),
 (842,595),(802,598),(778,596),(753,589),(733,582),(717,568),(710,551),
 (711,529),(717,505),(726,480),(734,455),(737,433),(735,420),(729,413),
 (718,410),(704,414),(682,425),(662,431),(644,431),(625,426),(611,415),
 (602,400),(595,377),(588,344),(581,321),(564,292),(546,271),(520,245),
 (492,225),(464,207),(435,191),(412,178),(395,173),(381,175),(368,182),
 (360,194),(358,211),(363,230),(375,251),(392,273),(411,299),(425,323),
 (433,349),(435,373),(432,400),(422,434),(413,463),(403,492),(392,512),
 (378,522),(362,522),(347,517),(329,503),(313,496),(299,493),(282,496),
 (262,505),(239,517),(217,521),(194,518),(177,510),(166,498),(162,484),
 (163,459),(166,430),(164,401),(155,375),(143,357),(128,342),(118,326),
 (117,313),(123,301),(140,286),(164,268),(198,245),(235,221),(263,204),
 (298,187),(336,172),(373,159),(407,150),(441,149),(475,150),(510,153),
 (550,156),(586,158),(612,155),(638,150),(661,149),(677,155),(689,167),
 (694,186),(694,212)]


from pathlib import Path
import numpy as np
from zipfile import ZipFile
from scipy import ndimage as ndi
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
import json,base64

# Środek w układzie PL-1992. Mapa gry jest wycinkiem 1120 x 1120 od (2098,1450) z ortofotomapy 2016.
east,north=247417.5,362639.5
loop=(np.asarray(road)-[552,340])/2
closed=np.vstack([loop,loop[0]])
s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(closed,axis=0),axis=1))]
curve=CubicSpline(s,closed,axis=0,bc_type="periodic")
axis=curve(np.arange(0,s[-1],.35))
z,x=np.mgrid[-280:281,-280:281]
dist=cKDTree(axis).query(np.c_[x.ravel(),z.ravel()])[0].reshape(x.shape)
def crop(a):
 return ndi.map_coordinates(a,[363644-north+z,east-246089+x],order=1)
def source_xyz():
 f=next(Path('.').glob('66664_764826*.xyz.zip'))
 a=np.full((2423,2302),np.nan,dtype='f')
 with ZipFile(f) as arc:
  with arc.open(next(n for n in arc.namelist() if n.lower().endswith('.xyz'))) as handle:
   while chunk:=handle.read(8192000):
    chunk+=handle.readline()
    rows=np.fromstring(chunk.decode('ascii'),sep=' ',dtype=np.float64).reshape(-1,3)
    col,row=rows[:,0].round().astype(int)-246089,363644-rows[:,1].round().astype(int)
    ok=(col>=0)&(row>=0)&(col<a.shape[1])&(row<a.shape[0])
    a[row[ok],col[ok]]=rows[ok,2]
 return crop(a).astype('f8')

def asc(prefix):
 return crop(np.loadtxt(next(Path('.').glob(prefix+'*.asc')),skiprows=6))
old=source_xyz()
ground=asc('75004_1092822')
surface=asc('75003_1092586')
if not (np.all(np.isfinite(old)) and np.min(ground)>250 and np.min(surface)>250):
 raise ValueError('Niepełny obszar gry')
# Duże formy terenu i poziom odniesienia z roku 2016. Przenosimy jedynie lokalny detal
# z LiDAR. Usunięcie długofalowej różnicy eliminuje zmianę układu wysokościowego.
residual=ground-old
detail=residual-ndi.gaussian_filter(residual,7.)
# Osłabiamy różnice przy pracach ziemnych między nalotami, szczególnie na nowej pętli centralnej.
gain=(.76-.26*np.clip((dist-5)/7,0,1))*np.exp(-np.maximum(abs(detail)-.28,0)**2/.25)
terrain=ndi.gaussian_filter(old+gain*np.clip(detail,-.57,.57),.48)
# Wygładzenie pasa jazdy i ograniczenie nierówności w poprzek pochyłych trawersów.
lane=ndi.gaussian_filter(terrain,1.07)
terrain+=np.clip((6.4-dist)/3.,0,1)*(lane-terrain)
heights=ndi.map_coordinates(terrain,[280+axis[:,1],280+axis[:,0]],order=1)
base=291
print('Oś',heights.min(),heights.max(),'zakres',terrain.min(),terrain.max())
if terrain.min()<base-30:raise ValueError('Przekroczony zakres kodowania')
elev=base64.b64encode(np.rint((terrain-base+30)*100).astype('<u2').tobytes()).decode()

# Maska pokrycia z fotointerpretacji kanałów CIR z 2016 oraz wysokości koron z NMPT–NMT 2021.
cir=np.fromfile('veg-cir.bin',dtype='u1').reshape((1120,1120,3)).astype('f')
nir,red,green=cir.transpose(2,0,1)
cover=ndi.gaussian_filter(((nir>red*.94)&(nir<173)&(red<138)).astype('f'),3)
cover=ndi.map_coordinates(cover,[2*z+559.5,2*x+559.5],order=1,mode='nearest')
tops=np.clip(surface-ground,0,34)
smooth=ndi.gaussian_filter(tops,.84)
possible=(smooth==ndi.maximum_filter(smooth,5))&(smooth>1.55)&(dist>6.15)&(np.maximum(abs(x),abs(z))<252)&(cover>.28)
r,c=np.where(possible)
covered=np.zeros_like(tops,dtype=bool)
trees=[]
for n in np.argsort(-smooth[r,c]):
 i,j=r[n],c[n]
 if covered[i,j]:continue
 ht=round(float(np.percentile(tops[i-1:i+2,j-1:j+2],93)),1)
 if ht<1.6:continue
 trees.append([int(j-280),int(i-280),ht])
 radius=np.clip((ht*.32+1.6)*(1+.45*np.clip((dist[i,j]-30)/75,0,1)),3.6,12.5)
 rr,cc=np.ogrid[-13:14,-13:14]
 covered[i-13:i+14,j-13:j+14]|=(rr*rr+cc*cc<radius**2)
print('Korony i krzewy',len(trees))
data={'loop':loop.tolist(),'start':loop[0].tolist(),'size':560,'cells':560,'base':base,
      'ortho':'textures/olszyna2-orto.jpg','trees':trees,'elevation':elev}
out=Path(__file__).resolve().parents[1]/'dist/assets/olszyna2.js'
out.write_text('// Olszyna Motopark II. Układ 2017 na podstawie szkicu, ortofotomapa i NMT 2016, skan 2021, GUGiK.\nexport const olszyna2Route = '+json.dumps(data,separators=(',',':'))+';\n',encoding='utf8')

