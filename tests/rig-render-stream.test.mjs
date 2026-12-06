import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRigStream,RIG_SHADOW_HALF,terrainTileVisible,terrainClipPlanes} from '../view3d.mjs';

test('rig stream preserves vertex order, materials and normals through growth and reuse',()=>{
 const s=makeRigStream(),c=[.1,.4,.7],a=[1,2,3],b=[5,8,13],d=[-1,-2,-3],n=[1,0,0],m=[0,1,0],k=[0,0,-1];
 for(let i=0;i<800;i++)s.triangle(c,21,a,b,d,n,m,k);
 const pos=new Float32Array([...a,...c,21,...b,...c,21,...d,...c,21]);
 const norm=new Float32Array([...n,0,...m,0,...k,0]);
 assert.equal(s.count,2400);
 assert.deepEqual(s.positions.slice(0,21),pos);
 assert.deepEqual(s.positions.slice(799*21,800*21),pos);
 assert.deepEqual(s.normals.slice(799*12,800*12),norm);
 const old=s.positions;
 s.count=0;s.triangle(c,24,d,b,a,k,m,n);
 assert.equal(s.positions,old);
 assert.equal(s.positions[6],24);
 assert.deepEqual([...s.normals.slice(0,4)],[0,0,-1,0]);
});

test('local shadow stays submitted at the frame edge and is culled far behind the chase camera',()=>{
 const eye=[0,2,0],planes=terrainClipPlanes([0,0,-1],[1,0,0],[0,1,0],1.45,.43);
 const visible=(x,z)=>terrainTileVisible({center:[x,1,z],half:RIG_SHADOW_HALF},eye,planes);
 assert.equal(visible(0,5),true);
 assert.equal(visible(27,4),true);
 assert.equal(visible(0,-10),true);
 assert.equal(visible(0,-45),false);
 assert.equal(visible(90,5),false);
});
