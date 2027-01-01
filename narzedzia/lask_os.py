"""Położenie trasy i pomiar względnych lokalnych obniżeń.
Rysunek użytkownika określa kolejność odcinków. Współrzędne 4 px/m
na ortofotomapie z kwietnia 2018 dopasowano do śladów w terenie.
"""
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
import csv,sys
# Wspólny start i meta. Najpierw północny nawrót, potem las po zachodniej stronie.
points=[
 (861,259),(889,269),(913,275),(937,272),(956,259),(971,239),(978,213),
 (975,188),(962,166),(936,148),(902,135),(855,125),(805,120),(766,126),
 (736,139),(715,158),(692,196),(674,216),(648,221),(624,213),(598,198),
 (578,190),(559,194),(549,210),(550,233),(563,266),(592,311),(626,352),
 (640,372),(644,397),(637,432),(623,469),(606,505),(581,541),(550,576),
 (514,608),(481,637),(450,669),(433,700),(422,736),(419,770),(424,800),
 (440,838),(458,873),(466,901),(466,932),(455,958),(434,978),(421,1001),
 (415,1031),(421,1061),(438,1093),(460,1123),(491,1146),(521,1158),
 (551,1160),(580,1150),(602,1132),(613,1102),(614,1066),(608,1030),
 (592,1000),(565,978),(549,960),(544,940),(551,917),(570,897),
 (593,879),(605,855),(612,823),(611,791),(607,758),(602,721),(603,682),
 (610,641),(623,596),(641,549),(658,506),(673,463),(687,421),(697,383),
 (708,341),(719,301),(735,270),(754,254),(783,247),(814,248),(838,252)]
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
def compare(folder):
 maps={y:np.load(folder/f'dem{y}.npz') for y in (2012,2022,2024)}
 # Te same przekroje co 25 cm wzdłuż osi, środek pasa do 2 m z każdej strony.
 # Wyłączenie terenu po robotach ziemnych i przekrojów z lukami w odbiciach gruntu.
 off=np.arange(-3.5,3.51,.25)
 q=xy[:,None,:]+norm[:,None,:]*off[None,:,None]
 common=(xy[:,1]>-68)[:,None]&np.logical_and.reduce([sample(m['nearest'],q)<.68 for m in maps.values()])
 valid=common[:,6:-6]&common[:,:-12]&common[:,12:]
 valid=ndi.minimum_filter(valid.astype('u1'),size=(5,1),mode='wrap').astype(bool)
 output={}
 print(round(length,1),'m. Porównywalne profile',valid.any(axis=1).sum()*.25,'m')
 for year,m in maps.items():
  g=m['height']
  # Ten sam filtr dla każdego rocznika. Wzdłużna niecka pomiędzy próbkami
  # oddalonymi o 1,5 m oraz poprzeczne wyżłobienie między barkami ±1,5 m.
  h=sample(ndi.gaussian_filter(g,1.05),q)
  mid=h[:,6:-6]
  across=(h[:,:-12]+h[:,12:])/2-mid
  along=(np.roll(mid,-6,axis=0)+np.roll(mid,6,axis=0))/2-mid
  rut=ndi.median_filter(across,size=(7,1),mode='wrap')
  pit=ndi.median_filter(np.minimum(along,across),size=(3,3),mode='wrap')
  a,b=[np.where(valid,d,-np.inf).max(axis=1) for d in (rut,pit)]
  good=valid.any(axis=1)
  for label,v in (('bruzda',a),('niecka',b)):
   j=np.argmax(v)
   print(year,label,'P50,P90,P95,P99,max [cm]',np.round(np.percentile(v[good],[50,90,95,99,100])*100,1),'max na',round(j*length/len(xy),2),'m',((xy[j]+160)*4).round(1),'powyżej 8 cm', round((v>.08).sum()*length/len(xy),1),'m')
  output[year]={'ruta':a,'pit':b,'valid':valid,'across':rut,'along':pit}
 with (folder/'porownanie.csv').open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f,delimiter=';');w.writerow(['rok','s_m','E_PL1992','N_PL1992','zaglebienie_poprzeczne_cm','niecka_cm'])
  for year,row in output.items():
   for i in np.flatnonzero(row['valid'].any(axis=1)):
    w.writerow([year,round(i*length/len(xy),2),round(510817+xy[i,0],2),round(414186-xy[i,1],2),round(max(0,row['ruta'][i])*100,2),round(max(0,row['pit'][i])*100,2)])
 return output
if __name__=='__main__':compare(Path(sys.argv[1] if len(sys.argv)>1 else '.'))
