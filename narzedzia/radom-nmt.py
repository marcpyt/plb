# Przygotowanie wycinka NMT i wysokości koron w układzie PL-1992.
from pathlib import Path
from zipfile import ZipFile
import numpy as np
from scipy import ndimage

E, N, width = 648132, 397608, 800
def terrain():
    f = next(Path().glob('67258_782920*.asc'))
    with f.open('rt') as file:
        head = dict(file.readline().split() for _ in range(6))
        assert float(head['cellsize']) == 1
        col = E - int(float(head['xllcenter']))
        row = int(float(head['yllcenter'])) + int(head['nrows']) - 1 - N
        a = np.loadtxt(file, dtype='f', skiprows=row, max_rows=width+1)[:,col:col+width+1].copy()
    a[a == float(head['nodata_value'])] = np.nan
    print('NMT',a.shape, np.nanpercentile(a,[0,50,100]), 'missing', np.isnan(a).sum())
    np.save('nmt2017.npy',a)
    return a

def surface(a):
    sm = np.full((width*2+1,width*2+1),np.nan,dtype='f')
    with ZipFile(next(Path().glob('67259_782880*.xyz.zip'))) as arc:
        with arc.open(next(n for n in arc.namelist() if n.lower().endswith('.xyz'))) as f:
            while buf := f.read(4*1024*1024):
                buf += f.readline()
                xyz = np.fromstring(buf.decode('ascii'),sep=' ',dtype='d').reshape(-1,3)
                x, y = np.rint(2*(xyz[:,0]-E)).astype(int), np.rint(2*(N-xyz[:,1])).astype(int)
                ok = (x>=0)&(x<sm.shape[1])&(y>=0)&(y<sm.shape[0])
                sm[y[ok], x[ok]] = xyz[ok, 2]
    np.save('nmpt2017.npy',sm)
    rel=sm-ndimage.zoom(a,sm.shape[0]/a.shape[0],order=1)
    print('nMPT-NMT',rel.shape, np.nanpercentile(rel,[0,50,100]),'missing',np.isnan(rel).sum())
    np.save('height2017.npy',rel)


if __name__ == '__main__':
    surface(terrain())
