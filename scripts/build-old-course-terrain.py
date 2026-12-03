"""Resample Scottish Public Sector LiDAR Phase 5 DTM. Requires numpy and rasterio."""
from base64 import b64encode
from pathlib import Path
import numpy as np
import rasterio
from rasterio.windows import from_bounds

B="https://srsp-open-data.s3.eu-west-2.amazonaws.com/lidar/phase-5/dtm/27700/gridded/"
W,E,S,N,STEP=348930,350570,716920,719150,10
xx,yy=np.meshgrid(np.arange(W,E+1,STEP),np.arange(S,N+1,STEP))
grid=np.full(xx.shape,np.nan)
for tile in ["NO41NE","NO51NW"]:
    with rasterio.open(B+tile+"_50CM_DTM_PHASE5.tif") as src:
        left=max(W-4,src.bounds.left);right=min(E+4,src.bounds.right)
        win=from_bounds(left,S-4,right,N+4,src.transform).round_offsets().round_lengths()
        raw=src.read(1,window=win,masked=True)
        tr=src.window_transform(win)
        iy=np.clip(((yy-tr.f)/tr.e).astype(int),3,raw.shape[0]-4)
        ix=np.clip(((xx-tr.c)/tr.a).astype(int),3,raw.shape[1]-4)
        vals=np.ma.median(np.ma.stack([raw[iy+j,ix+i] for i in (-3,0,3) for j in (-3,0,3)]),axis=0).filled(np.nan)
        ok=(xx>=src.bounds.left)&(xx<src.bounds.right)&np.isfinite(vals)
        grid[ok]=vals[ok]
        print(tile, int(ok.sum()), flush=True)
print("Missing grid points before coastal fill:", int((~np.isfinite(grid)).sum()), flush=True)
# NoData at the water's edge is given a low exterior height. Ground under
# the in-play polygons and all tee/pin anchors is tested separately.
grid=np.nan_to_num(grid,nan=-.25)
r=np.rint((grid+1)*8)
assert np.all((r>=0)&(r<=255)), (float(r.min()),float(r.max()))
v=r.astype(np.uint8)
# Pack smooth rows into four-bit deltas (-7…7). Nibble 15 marks an
# eight-bit absolute value; row starts reset to zero.
nibbles=[]
for row in v:
    prev=0
    for value in row:
        value=int(value)
        d=value-prev
        nibbles.extend([d+7] if -7<=d<=7 else [15,value>>4,value&15])
        prev=value
if len(nibbles)%2:nibbles.append(0)
data=b64encode(bytes((a<<4)|b for a,b in zip(nibbles[::2],nibbles[1::2]))).decode()
parts=" +\n".join(f" '{data[i:i+200]}'" for i in range(0,len(data),200))
out=Path(__file__).resolve().parents[1]/"old-course-dtm.mjs"
out.write_text(f"""// Scottish Public Sector LiDAR Phase 5, OGL v3; see docs/old-course-18.md.
const X0={W},Y0={S},STEP={STEP},W={v.shape[1]},H={v.shape[0]};
const data=atob(
{parts}
);
const heights=new Uint8Array(W*H);
let k=0;
function nibble(){{const byte=data.charCodeAt(k>>1);return k++&1?byte&15:byte>>4;}}
for(let y=0;y<H;y++){{
 let last=0;
 for(let x=0;x<W;x++){{
  const d=nibble();last=d===15?(nibble()<<4)|nibble():last+d-7;
  heights[y*W+x]=last;
 }}
}}
// Smooth the local gradient, without changing samples at grid points.
const smooth=x=>x*x*(3-2*x);
export function surveyedHeight(e,n){{
 const px=Math.max(0,Math.min(W-1,(e-X0)/STEP)),py=Math.max(0,Math.min(H-1,(n-Y0)/STEP));
 const i=Math.min(W-2,Math.floor(px)),j=Math.min(H-2,Math.floor(py)),fx=smooth(px-i),fy=smooth(py-j);
 const a=heights[j*W+i]*(1-fx)+heights[j*W+i+1]*fx,b=heights[(j+1)*W+i]*(1-fx)+heights[(j+1)*W+i+1]*fx;
 return (a*(1-fy)+b*fy)*.125-1;
}}
""")
print(v.shape,out.stat().st_size,"bytes")
