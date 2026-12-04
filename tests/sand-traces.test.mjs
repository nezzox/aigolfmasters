import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as C from '../course.mjs';
import {simulate} from '../golf.mjs';
import {starterClubs} from '../equipment.mjs';
import {makeSandTraces,sandTraceMesh,SAND_TRACE_MATERIAL} from '../sand-traces.mjs';

const f=(x,z,phase)=>Object.freeze({x,y:.055,z,phase});
test('bunker marks follow only shown contact/roll frames without duplicating after replay or a static camera frame',()=>{
 const frames=Object.freeze([f(1,1,'air'),f(1,2,'air'),f(1,3,'contact'),f(1,3.8,'roll'),f(1,4.2,'bounce'),f(1,5.1,'contact')]);
 const t=makeSandTraces(()=> 'sand');
 assert.equal(t.advance({frames,index:1.75}),false);
 assert.equal(t.marks.length,0);
 assert.equal(t.advance({frames,index:2}),true);
 assert.deepEqual(t.marks,[{kind:'impact',a:[1,3]}]);
 assert.equal(t.advance({frames,index:3.85}),true);
 assert.equal(t.marks.length,2);
 assert.equal(t.advance({frames,index:3.99}),false);
 assert.equal(t.advance({frames,index:1}),false);
 assert.equal(t.advance({frames,index:4}),false);
 assert.equal(t.advance({frames,index:5}),true);
 assert.equal(t.advance({frames,index:5}),false);
 assert.deepEqual(t.marks.map(m=>m.kind),['impact','trace','impact']);
 assert.deepEqual(t.marks[1].a,[1,3]);assert.deepEqual(t.marks[1].b,[1,3.8]);
});

test('sand-only traces do not bridge small turf strips or discontinuities; the tiny mark conforms to the mesh',()=>{
 const isSand=(x,z)=>Math.abs(z)<.18&&((x>=.14&&x<=.55)||(x>=.78&&x<=1.50))?'sand':'fairway';
 const frames=[f(0,0,'roll'),f(1.40,0,'roll'),f(7,0,'roll'),f(12,0,'rest')];
 const t=makeSandTraces(isSand);
 assert.equal(t.advance({frames,index:3}),true);
 assert.equal(t.marks.length,2);
 const ground=(x,z)=>.16*x+.33*z;
 const m=sandTraceMesh(t.marks,ground);
 assert(m.length%21===0&&m.length>21);
 for(let i=0;i<m.length;i+=7){
  const [x,y,z,alpha,kind,reserve,material]=m.slice(i,i+7);
  assert.equal(isSand(x,z),'sand');
  assert.equal(material,SAND_TRACE_MATERIAL);
  assert(Math.abs(y-ground(x,z)-.0065)<1e-12);
  assert(alpha>=0&&alpha<=1);
  assert.equal(kind,0);
 }
});

test('mark budget evicts the oldest traces and setCourse-style clear removes all marks',()=>{
 const t=makeSandTraces(()=> 'sand',{maxMarks:3});
 for(let i=0;i<8;i++){
  const frames=[f(i,0,'contact')];
  t.advance({frames,index:0,startId:i});
 }
 assert.deepEqual(t.marks.map(m=>m.a[0]),[5,6,7]);
 t.reset();
 assert.equal(t.marks.length,0);
 assert.equal(t.advance(null),false);
 assert.equal(t.advance({frames:[f(4,0,'contact')],index:0,startId:7}),true);
 assert.equal(t.marks.length,1);
});

test('an actual bunker landing on Oakmont shows the impact first, then its rolling track',async()=>{
 const fetchFile=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
 await C.loadCourse('oakmont',{fetchFile});
 try{
  C.selectHole(1,'oakmont');
  const from=[-4.175,436.892],target=[-18,436.892];
  const {frames,events}=simulate({from,target,club:starterClubs[3],skills:{power:13,control:13,curve:12,spin:12},weather:{side:0,tail:0,wet:.2},spin:0,curve:0,seed:0});
  const impact=events.find(e=>e.surface==='sand'&&e.kind==='impact').frame;
  const trail=makeSandTraces(C.surface);
  assert.equal(trail.advance({frames,index:impact-1}),false);
  assert.equal(trail.advance({frames,index:impact}),true);
  assert.equal(trail.marks[0].kind,'impact');
  assert.equal(trail.advance({frames,index:frames.length-1}),true);
  assert(trail.marks.some(m=>m.kind==='trace'));
  for(const m of trail.marks)assert.equal(C.surface(...m.a),'sand');
 }finally{C.selectHole(1);}
});
