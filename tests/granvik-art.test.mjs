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

test('Granvik structures clear both sides of a hillside with a grounded stone plinth',()=>{
 const groundHeight=(x,z)=>.62*x+.44*z+1.6*Math.exp(-((x-1.6)**2+(z-.9)**2));
 const tri=(out,c,m,...p)=>out.push(...p.map(v=>({y:v[1],m})));
 const quad=(out,c,m,...p)=>tri(out,c,m,...p);
 const bar=(out,a,b,w,c,m)=>tri(out,c,m,a,b);
 for(const kind of ['swedish-cottage','swedish-boathouse']){
  const built=[],yaw=.46,u=Math.cos(yaw),v=Math.sin(yaw);
  const [w,d]=kind==='swedish-cottage'?[2.9,2.5]:[1.75,2.9];
  drawGranvikScenery({tri,quad,bar,built,MAT,groundHeight,points:[{kind,location:[0,0],tag:{yaw}}]});
  const sill=built.slice(0,20);
  assert.ok(sill.every(p=>p.m===MAT.stone));
  const top=sill[0].y,bottom=Math.min(...sill.map(p=>p.y));
  for(let i=0;i<=40;i++)for(let j=0;j<=40;j++){
   const x=(w+.1)*(i/20-1),z=(d+.09)*(j/20-1);
   const ground=groundHeight(u*x-v*z,v*x+u*z);
   assert.ok(ground<top-.1 && ground>bottom+.1,kind+' sill crosses hillside');
  }
  assert.ok(built[20].y>top+1,kind+' wall stays level');
 }
});
