import test from 'node:test';
import assert from 'node:assert/strict';
import {panMapCentre,zoomMapCentre} from '../planner.mjs';

test('map view follows the right drag in screen coordinates at different zoom levels',()=>{
 assert.deepEqual(panMapCentre([5,12],18,8,2,[-25,25,-20,90]),[-4,16]);
 assert.deepEqual(panMapCentre([5,12],18,8,4,[-25,25,-20,90]),[.5,14]);
});
test('extreme map drags keep the hole in recoverable bounds',()=>{
 assert.deepEqual(panMapCentre([5,12],500,-500,2,[-25,25,-20,90]),[-25,-20]);
 assert.deepEqual(panMapCentre([5,12],-500,500,2,[-25,25,-20,90]),[25,90]);
});

test('repeated zoom in and out around the flag leaves its screen position and map centre unchanged',()=>{
 const centre=[12,87],pin=[-3,150];let c=centre;
 const project=(centre,zoom)=>pin.map((v,i)=>(v-centre[i])*zoom);
 const screen=project(c,1);
 for(let i=0;i<8;i++){
  c=zoomMapCentre(c,pin,1,1.5);
  assert(project(c,1.5).every((v,k)=>Math.abs(v-screen[k])<1e-10));
  c=zoomMapCentre(c,pin,1.5,1);
 }
 assert(c.every((v,k)=>Math.abs(v-centre[k])<1e-10));
});
