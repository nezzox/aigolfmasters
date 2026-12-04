import test from 'node:test';
import assert from 'node:assert/strict';
import {greenElevationRange,greenPalette,greenShade,cellContours,drawGreenContours} from '../green-relief.mjs';
test('green palette is darker at higher measured elevations and ignores adjacent hazards',()=>{
 const r=greenElevationRange([0,0],(x,z)=>Math.abs(x)>8?90:.21*x-.061*z,(x,z)=>Math.hypot(x,z)<8);
 assert(r.span>2&&r.span<4);
 const low=greenShade(r.lo,r),high=greenShade(r.hi,r);
 assert.equal(low,0);assert.equal(high,32);
 const colors=s=>s.match(/\d+/g).map(Number);
 assert(colors(greenPalette[low]).every((c,i)=>c>colors(greenPalette[high])[i]));
});
test('marching squares uses actual height interpolation and resolves saddles without crossing',()=>{
 const p=[[0,0],[2,0],[2,2],[0,2]];
 assert.deepEqual(cellContours(p,[0,2,2,0],.5),[[[.5,0],[.5,2]]]);
 assert.equal(cellContours(p,[4,0,4,0],1).length,2);
 assert.deepEqual(cellContours(p,[0,0,0,0],.5),[]);
});
test('contours do not print across a non-green lie',()=>{
 const lines=[],ctx={save(){},restore(){},beginPath(){},stroke(){},moveTo(x,y){this.from=[x,y];},lineTo(x,y){lines.push([this.from,[x,y]]);}};
 drawGreenContours(ctx,40,40,p=>p,(x,y)=>x/15,(x,y)=>x>=0&&x<=24&&y<=24,{interval:.15});
 assert(lines.length>0);
 assert(lines.every(([a,b])=>(a[0]+b[0])/2<=24&&(a[1]+b[1])/2<=24));
});
