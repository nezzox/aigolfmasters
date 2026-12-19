import test from 'node:test';
import assert from 'node:assert/strict';
import {panMapCentre,zoomMapCentre,playerBallBadges,tacticalGridStep,planner,keyboardAimStep} from '../planner.mjs';
import {pin} from '../course.mjs';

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

test('five balls sharing the tee keep their exact anchor but separate their numbered badges',()=>{
 const points=Array.from({length:5},(_,i)=>({number:i+2,ball:[150,100]}));
 const badges=playerBallBadges(points,p=>p,300,200,[[150,100],[150,70]]);
 assert.equal(badges.length,5);
 for(const b of badges){
  assert.deepEqual(b.anchor,[150,100]);assert.equal(b.off,false);
  assert(Math.hypot(b.badge[0]-150,b.badge[1]-100)>=15);
 }
 for(let i=0;i<5;i++)for(let j=i+1;j<5;j++)
  assert(Math.hypot(...badges[i].badge.map((v,k)=>v-badges[j].badge[k]))>=15);
});
test('other players’ badges follow the projection when panning, with separate directional markers outside the map',()=>{
 const players=[{number:2,ball:[40,30]},{number:3,ball:[45,32]},{number:4,ball:[49,35]}];
 const direct=playerBallBadges(players,p=>p,200,140);
 assert.deepEqual(direct.map(b=>b.anchor),players.map(p=>p.ball));
 const off=playerBallBadges(players,([x,y])=>[x-210,y],200,140);
 assert(off.every(b=>b.off&&b.anchor[0]===13&&Math.cos(b.angle)<0));
 assert.equal(new Set(off.map(b=>b.badge.join(','))).size,3);
});

test('the world grid changes scale between an overview and a short putt and stays legible',()=>{
 for(const scale of [.18,.5,1.3,4,22,85,730]){
  const interval=tacticalGridStep(scale);
  assert(interval*scale>=36&&interval*scale<=100);
 }
 assert(tacticalGridStep(.4)>tacticalGridStep(20));
});


test('switching club can change contour mode without moving a manually framed map',()=>{
 const prior=globalThis.document, noop=()=>{};
 const canvas=()=>{
   const context=new Proxy({measureText:()=>({width:12})},{get:(target,key)=>target[key]??noop});
   return {width:160,height:112,getContext:()=>context};
 };
 globalThis.document={createElement:canvas};
 try{
   const view=planner(canvas());
   const from=[pin[0]+3,pin[1]-19],probe=[pin[0]-1,pin[1]+1];
   const draw={from,target:pin,max:18,enabled:true,curve:0,zoomLevel:2.5,centre:[pin[0]-3,pin[1]-4],greenProjection:false};
   view.draw({...draw,green:false,putting:false});
   const before=[view.tx(pin),view.tx(probe),view.scale];
   view.draw({...draw,green:true,putting:true});
   assert.deepEqual([view.tx(pin),view.tx(probe),view.scale],before);
   view.draw({...draw,green:true,putting:true,greenProjection:true});
   assert.notEqual(view.scale,before[2],'the explicit fit mode is still allowed to reset the framing');
 }finally{
   if(prior===undefined)delete globalThis.document;else globalThis.document=prior;
 }
});

test('keyboard precision increases in world space with every zoom stop',()=>{
 const stops=[.5,.75,1,1.5,2.25,3.4,5.1,7.6,11.4,17.1,25.6,38.4];
 for(const input of [{},{wedge:true},{wedge:true,shift:true},{green:true},{green:true,shift:true}]){
  const at=z=>keyboardAimStep({scale:12*z,zoom:z,...input});
  assert.equal(at(.5),at(1));
  assert.equal(at(.75),at(1));
  for(let i=3;i<stops.length;i++)assert(at(stops[i])>0&&at(stops[i])<at(stops[i-1]));
  for(const z of stops.slice(2))assert(Math.abs(at(z)*z-at(1))<1e-12);
 }
 assert.equal(keyboardAimStep({zoom:1,scale:12}),2);
 assert.equal(keyboardAimStep({zoom:1,scale:12,wedge:true}),.05);
 assert.equal(keyboardAimStep({zoom:1,scale:12,wedge:true,shift:true}),1);
 assert.equal(keyboardAimStep({zoom:38.4,scale:460.8,wedge:true}),.05/38.4);
 assert.equal(keyboardAimStep({zoom:1,scale:40,green:true}),.04375);
});
