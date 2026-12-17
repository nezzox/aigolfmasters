import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawGranvikScenery} from '../granvik-art.mjs';
import {MAT} from '../world-art.mjs';

test('Nordic scenery uses finite world geometry and nearby supports on varied ground',()=>{
 const tri=(out,c,m,...p)=>p.forEach(v=>out.push(...v,...c,m));
 const quad=(out,c,m,a,b,d,e)=>{tri(out,c,m,a,b,d);tri(out,c,m,a,d,e);};
 const bar=(out,a,b,w,c,m)=>tri(out,c,m,a,b,[b[0]+w,b[1],b[2]]);
 function mesh(kind,yaw){
  const built=[];
  drawGranvikScenery({tri,quad,bar,built,MAT,groundHeight:(x,z)=>.055*x-.021*z,
   points:[{kind,location:[10,5],tag:{yaw,length:8,width:2.6,height:1.9}}],waterAt:()=>.56});
  assert.ok(built.length&&built.length%21===0&&built.every(Number.isFinite));
  assert.ok(built.length<50000);
  return built;
 }
 for(const kind of ['swedish-cottage','swedish-boathouse','swedish-pier','swedish-outcrop']){
  const a=mesh(kind,0),b=mesh(kind,Math.PI*.48);
  assert.notDeepEqual(a,b);assert.equal(a.length,b.length);
 }
});
