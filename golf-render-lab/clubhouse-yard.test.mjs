import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {yardLayout} from './clubhouse-yard-layout.mjs';

const padY=()=>0;
const plan=[{id:2,front:0,outer:[[-12,0],[12,0],[12,9],[-12,9]],holes:[],character:'clubhouse'}];
const sites=[{id:2,character:'clubhouse',wall:[0,0,0]}];
const hole={tee:[45,0],pin:[0,60],mappedAt:()=>null};
const state=()=>yardLayout(hole,{plan,sites},padY,()=> 'rough');
test('empty grounds do not spawn traffic or invented parking',()=>{
 assert.deepEqual(yardLayout(hole,{plan:[],sites:[]},padY,()=> 'rough'),[]);
});
test('a clubhouse receives repeatable cars, golf carts and small details clear of its own walls',()=>{
 const rows=state();
 assert.deepEqual(rows,state());
 assert.equal(rows.length,1);
 const items=rows[0].items;
 for(const wanted of ['Golf_Cart','Estate_Car','Yard_Bench','Flower_Planter','Bag_Stand'])assert.ok(items.some(i=>i.kind===wanted),wanted);
 assert.ok(items.every(i=>i.z<0&&Number.isFinite(i.y)));
 assert.ok(items.length<=7);
});
test('no footprints fall on live playing surfaces, cart routes or water',()=>{
 for(const lie of ['fairway','green','tee','sand','water','heavy'])
  assert.deepEqual(yardLayout(hole,{plan,sites},padY,()=>lie),[]);
 assert.deepEqual(yardLayout(hole,{plan,sites},padY,()=> 'out'),state());
 assert.deepEqual(yardLayout({...hole,mappedAt:()=> 'water'},{plan,sites},padY,()=> 'out'),[]);
 assert.deepEqual(yardLayout(hole,{plan,sites},(x,z)=>z,()=> 'rough'),[]);
});


test('Blender pack is complete and stays small for browser loading', async()=>{
 const bytes=await readFile(new URL('./assets/clubhouse-yard.glb',import.meta.url));
 assert.ok(bytes.length<300_000);
 const doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
 for(const key of ['Golf_Cart','Estate_Car','Yard_Bench','Flower_Planter','Bag_Stand','Wayfinding'])
  assert.ok(doc.nodes.find(node=>node.name===key)?.mesh>=0,key);
 assert.ok(doc.extensionsRequired.includes('KHR_draco_mesh_compression'));
});
