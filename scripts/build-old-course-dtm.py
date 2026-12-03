"""Generate the low-pass terrain grid used by hole 1 (requires numpy and rasterio)."""
from base64 import b64encode
from pathlib import Path
import numpy as np
import rasterio
from rasterio.windows import from_bounds
URL='https://srsp-open-data.s3.eu-west-2.amazonaws.com/lidar/national-lidar-programme/dtm/27700/gridded/NO5017_50cm_DTM_ScotlandNationalLiDAR.tif'
# Approximate tee and green center anchors in British National Grid, EPSG:27700.
A=np.array([350477.22,717090.58]); B=np.array([350143.92,717118.97])
X0,Z0,X1,Z1,STEP=-96,-44,114,416,2
xx,zz=np.meshgrid(np.arange(X0,X1+1,STEP),np.arange(Z0,Z1+1,STEP))
xx=xx-7*(zz-10)/343
delta=(B-A)/343
e=A[0]+delta[0]*(zz-10)+delta[1]*xx
n=A[1]+delta[1]*(zz-10)-delta[0]*xx
with rasterio.open(URL) as src:
 win=from_bounds(e.min()-4,n.min()-4,e.max()+4,n.max()+4,src.transform).round_offsets().round_lengths()
 raw=src.read(1,window=win,masked=True)
 tr=src.window_transform(win)
 rr,cc=np.indices(raw.shape)
 ix=np.clip(((e-tr.c)/tr.a).astype(int),3,raw.shape[1]-4)
 iy=np.clip(((n-tr.f)/tr.e).astype(int),3,raw.shape[0]-4)
 samples=np.ma.stack([raw[iy+j,ix+i] for i in (-3,0,3) for j in (-3,0,3)])
 h=np.ma.median(samples,axis=0).filled(np.nan)
 if not np.all(np.isfinite(h)): raise RuntimeError('NoData inside chosen grid')
h=np.rint((h-6.18)*100).astype('<i2')
out=Path(__file__).resolve().parents[1]/'course-elevation.mjs'
data=b64encode(h.tobytes()).decode()
out.write_text(f"""// Low-pass resampling of Scottish National LiDAR DTM NO5017. See docs/hole-01.md.
const encoded='{data}';
const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
const view=new DataView(bytes.buffer);
const w={h.shape[1]},h={h.shape[0]},x0={X0},z0={Z0},step={STEP};
const point=(i,j)=>view.getInt16(2*(j*w+i),true)*.01;
export function measuredHeight(x,z){{
 const px=Math.max(0,Math.min(w-1,(x-x0)/step)), pz=Math.max(0,Math.min(h-1,(z-z0)/step));
 const i=Math.min(w-2,Math.floor(px)),j=Math.min(h-2,Math.floor(pz)),fx=px-i,fz=pz-j;
 const a=point(i,j)*(1-fx)+point(i+1,j)*fx,b=point(i,j+1)*(1-fx)+point(i+1,j+1)*fx;
 return a*(1-fz)+b*fz;
}}
""")
print(h.shape, float(h.min()/100), float(h.max()/100),out.name)
