import test from 'node:test';
import assert from 'node:assert/strict';
import {drawSakuraTree,drawSakuraProps} from '../sakura-art.mjs';

const MAT={bark:26,foliage:4,paint:8,roof:6,stone:5};
const tri=(out,c,m,...points)=>points.forEach(p=>out.push(...p,...c,m));
const quad=(out,c,m,a,b,d,e)=>{tri(out,c,m,a,b,d);tri(out,c,m,a,d,e);};
const track=t=>[2+.6*t*t,3+9*t,-7+.4*Math.sin(4.4*t)];
const mesh=(detail,seed)=>{
 const foliage=[];
 drawSakuraTree({tri,quad,foliage,MAT,track,H:9,R:.28,seed,detail});
 return foliage;
};

test('sakura meshes are deterministic, pink across every detail level, and within native art budget',()=>{
 let last=0;
 for(const [detail,limit] of [310,950,1725].entries()){
   const geometry=mesh(detail,-41729);
   assert.deepEqual(geometry,mesh(detail,-41729));
   assert.notDeepEqual(geometry,mesh(detail,-41728));
   assert.equal(geometry.length%21,0);
   assert(geometry.every(Number.isFinite));
   assert(geometry.length>last);
   assert(geometry.length/21<=limit,'triangles: '+geometry.length/21);
   last=geometry.length;
   let cherry=0;
   for(let i=0;i<geometry.length;i+=7)if(geometry[i+6]===MAT.foliage){
     assert(geometry[i+3]>=geometry[i+5]&&geometry[i+5]>geometry[i+4]);
     cherry++;
   }
   assert(cherry>geometry.length/7*.40);
 }
});

test('each authored garden prop produces finite mesh geometry at nonzero yaw',()=>{
 for(const kind of ['torii','lantern','pavilion','bridge']){
   const built=[];
   const bar=(out,a,b,w,c,m)=>quad(out,c,m,a,b,[b[0]+w,b[1],b[2]],[a[0]+w,a[1],a[2]]);
   drawSakuraProps({tri,quad,box(){throw Error('rotated slabs must not use axis-aligned boxes');},bar,built,MAT,
     groundHeight:(x,z)=>2+x/25+z/16,points:[{kind,location:[10,13],tag:{yaw:.3,length:12}}]});
   assert(built.length>=21*24,kind);
   assert.equal(built.length%21,0);
   assert(built.every(Number.isFinite));
 }
});
