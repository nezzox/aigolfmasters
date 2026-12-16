import test from 'node:test';
import assert from 'node:assert/strict';
import {robotStudio} from '../robot-studio.mjs';
import {height,selectHole,tee} from '../course.mjs';

test('workshop framing and mesh stay fixed when the active tee changes elevation',()=>{
 const oldRaf=globalThis.requestAnimationFrame,oldRO=globalThis.ResizeObserver,oldWindow=globalThis.window;
 const frames=[],uploads=[],centers=[];
 const canvas={width:0,height:0,clientWidth:270,clientHeight:240,dataset:{},addEventListener(){}};
 const noop=()=>{};
 const gl=new Proxy({
  getShaderParameter:()=>true,getProgramParameter:()=>true,
  getUniformLocation:(_program,name)=>name,bufferData:(_,mesh)=>uploads.push(mesh),
  uniform3fv:(name,values)=>{if(name==='center')centers.push([...values]);},
 },{get:(target,name)=>target[name]??noop});
 canvas.getContext=()=>gl;
 globalThis.requestAnimationFrame=fn=>frames.push(fn);
 globalThis.ResizeObserver=class{observe(){}};
 globalThis.window={devicePixelRatio:1};
 try{
  selectHole(2);const high=height(...tee);
  const paint=robotStudio(canvas),parts=[8,17,3,11].map(model=>({model,color:'#305080'}));
  const draw=close=>{paint(parts,close);frames.shift()();return centers.at(-1);};
  const body=draw(false),face=draw(true);
  selectHole(1);assert(high-height(...tee)>2);
  assert.deepEqual(draw(false),body);
  assert.deepEqual(draw(true),face);
  assert.equal(uploads.length,1);
  const mesh=uploads[0];assert(mesh.length>500);
  let minY=Infinity,maxY=-Infinity;
  for(let i=1;i<mesh.length;i+=10){minY=Math.min(minY,mesh[i]);maxY=Math.max(maxY,mesh[i]);}
  assert(Math.abs(minY)<.05,'feet rest near the workshop floor');
  assert(maxY>1.8&&maxY<2.1,'head remains in the workshop viewport');
  assert(face[1]>1.65&&face[1]<maxY);
 }finally{
  globalThis.requestAnimationFrame=oldRaf;
  globalThis.ResizeObserver=oldRO;
  globalThis.window=oldWindow;
  selectHole(1);
 }
});
