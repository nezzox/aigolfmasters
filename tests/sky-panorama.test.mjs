import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('cloud panorama uses direction gradients instead of differentiating a wrapped longitude',async()=>{
 const shader=await readFile(new URL('../view3d.mjs',import.meta.url),'utf8');
 const sky=shader.slice(shader.indexOf('vec3 skyColor(vec3 ray,float sunHalo)'),shader.indexOf('float visibilityUV'));
 assert.match(sky,/atan\(ray\.z,ray\.x\)/);
 assert.match(sky,/textureGrad\(skyMap,vec2\(u,v\),skyDx,skyDy\)/);
 assert.match(sky,/dot\(azimuth,dFdx\(ray\.xz\)\)/);
 assert.match(sky,/dot\(azimuth,dFdy\(ray\.xz\)\)/);
 assert.doesNotMatch(sky,/texture\(skyMap/);
});

test('the analytic longitude derivative stays finite at the texture wrap',()=>{
 const around=-.31*2*Math.PI,eps=1e-4;
 const wrap=u=>u-Math.floor(u);
 const lon=a=>wrap(1.31+Math.atan2(Math.sin(a),Math.cos(a))/(2*Math.PI));
 const x=Math.cos(around),z=Math.sin(around);
 const expected=eps/Math.PI;
 const wrappedDifference=lon(around+eps)-lon(around-eps);
 const analytic=(-z*(Math.cos(around+eps)-Math.cos(around-eps))+x*(Math.sin(around+eps)-Math.sin(around-eps)))/(2*Math.PI);
 assert(Math.abs(wrappedDifference)>.999);
 assert(Math.abs(analytic-expected)<1e-11);
 assert(Math.abs(analytic)<.001);
});
