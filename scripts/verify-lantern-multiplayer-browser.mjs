import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {loadCourse,selectHole,surface} from '../course.mjs';
import {simulate} from '../golf.mjs';
import {clubById} from '../equipment.mjs';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const address=process.env.QA_PAGE??'http://127.0.0.1:8899/?mpPort=8896';
const api=process.env.QA_API??'http://127.0.0.1:8896';
const course=await loadCourse('lantern-district'),h=course.holes[0];
selectHole(1,course.id);
const block=h.cityBlocks.find(b=>b.role==='obstacle');
const errors=[],cleanup=[];
const b=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 const [a,c]=await Promise.all(['City QA Direct','City QA Dogleg'].map(async name=>{
  const ctx=await b.newContext({viewport:{width:1250,height:840}});
  await ctx.addInitScript(name=>{
   localStorage.setItem('agm.career', JSON.stringify({introPlayed:true,bank:205,golfer:{parts:[8,17,3,11].map(model=>({model,color:'#d8d2c2'})),skills:{power:13,control:15,curve:11,spin:11}}}));
   localStorage.setItem('agm.playerName',name);
   localStorage.setItem('agm.mute','true');
  },name);
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(45000);
  await p.goto(address);
  await p.locator('#main-menu[open]').waitFor();
  await p.locator('#menu-multiplayer').click();
  return p;
 }));
 await a.locator('#mp-course').click();
 await a.getByRole('region',{name:'Creative Courses'}).getByRole('button',{name:/Lantern District/}).click();
 await a.locator('#mp-length').selectOption('18');
 const created=a.waitForResponse(r=>r.url().endsWith('/api/create')&&r.ok());
 await a.locator('#mp-create').click();
 const host=await (await created).json();
 cleanup.push(host);
 assert.equal(host.state.courseId,course.id);
 assert.equal(host.state.lastHole,18);
 await c.locator('#mp-code-input').fill(host.code);
 const joined=c.waitForResponse(r=>r.url().endsWith('/api/join')&&r.ok());
 await c.locator('#mp-join').click();
 const guest=await (await joined).json();
 cleanup.push(guest);
 await a.locator('#mp-players').getByText('City QA Dogleg',{exact:false}).first().waitFor();
 const started=a.waitForResponse(r=>r.url().endsWith('/api/command')&&r.ok());
 await a.locator('#mp-start').click();
 const planning=(await (await started).json()).state;
 for(const p of [a,c]){
  await p.waitForFunction(()=>!document.querySelector('#skip-fly').hidden||document.body.dataset.state==='plan');
  if(await p.locator('#skip-fly').isVisible())await p.locator('#skip-fly').click();
  await p.waitForFunction(()=>document.body.dataset.state==='plan'&&document.querySelector('#scene').dataset.creativeVenue==='lantern-city');
  await p.locator('#map:visible').or(p.locator('#hole-goal-dialog[open]')).first().waitFor();
  if(await p.locator('#hole-goal-dialog').isVisible())await p.locator('#hole-goal-dialog button').click();
  await p.locator('#map:visible').waitFor();
  assert.equal(await p.locator('#scene').evaluate(c=>c.getContext('webgl2').getError()),0);
  assert.match(await p.locator('#course-title').textContent(),/Lantern District/);
 }
 const club=clubById('starter/driver');
 const spec={from:h.tee,club,spin:0,curve:0,pace:1,skills:planning.players.find(p=>p.id===guest.playerId).skills,weather:planning.weather??{side:0,tail:0,wet:0}};
 const around=h.route.slice(9,15).find(target=>[-1,0,1,77].every(seed=>{
  const s=simulate({...spec,target,seed});
  return s.result==='stopped'&&!s.events.some(e=>e.kind==='building')&&['fairway','rough','heavy'].includes(surface(...s.end));
 }))??h.route[13];
 const direct=[block.x,block.z+19];
 const aim=async(p,[x,z])=>{
  const map=p.locator('#map'),box=await map.boundingBox();
  const [cw,ch]=await map.evaluate(e=>[e.width,e.height]);
  const [x0,x1,z0,z1]=h.bounds,scale=Math.min((ch-45)/(z1-z0),(cw-32)/(x1-x0));
  const X=cw/2+(x-(x0+x1)/2)*scale,Y=ch/2-(z-(z0+z1)/2)*scale;
  await map.click({position:{x:X*box.width/cw,y:Y*box.height/ch}});
  await p.waitForFunction(()=>document.querySelector('#map-shot-description').textContent.includes('Dots show individual simulated stops')&&document.querySelector('#shot-forecast').getAttribute('aria-busy')==='false');
 };
 await Promise.all([aim(a,direct),aim(c,around)]);
 const watching=c.waitForResponse(async r=>r.url().includes('/api/')&&r.ok()&&(await r.json().catch(()=>null))?.state?.phase==='replay',{timeout:45000});
 await Promise.all([a,c].map(p=>p.locator('#swing').click()));
 const replay=(await (await watching).json()).state;
 assert.equal(replay.shots.length,2);
 for(const p of [a,c]){
  const local=await p.evaluate(async ({players,shots,hole,course})=>{
   const base='./releases/'+document.querySelector('meta[name=agm-build]').content+'/';
   const {loadCourse,selectHole,surface}=await import(base+'course.mjs');
   const {simulate}=await import(base+'golf.mjs?v=bag2');
   const {clubById}=await import(base+'equipment.mjs');
   await loadCourse(course);selectHole(hole,course);
   return shots.map(r=>{
    const player=players.find(p=>p.id===r.playerId);
    const s=simulate({from:r.from,target:r.target,club:clubById(r.clubId),curve:r.curve,spin:r.spin,pace:r.pace,skills:player.skills,weather:r.weather,seed:r.seed});
    return {player:r.playerId,ok:JSON.stringify(s.end)===JSON.stringify(r.end)&&s.result===r.result&&s.frames.length===r.frameCount,
     building:s.events.find(e=>e.kind==='building')?.buildingId,result:s.result,endLie:surface(...s.end)};
   });
  },{players:replay.players,shots:replay.shots,hole:replay.hole,course:replay.courseId});
  assert(local.every(k=>k.ok),JSON.stringify(local));
  const hit=local.find(k=>k.player===host.playerId),clear=local.find(k=>k.player===guest.playerId);
  assert.equal(hit?.building,block.id,JSON.stringify(hit));
  assert.equal(clear?.building,undefined,JSON.stringify(clear));
  assert.equal(clear?.result,'stopped',JSON.stringify(clear));
  assert.match(clear.endLie,/fairway|rough|heavy/);
 }
 for(const p of [a,c])await p.waitForFunction(()=>document.body.dataset.state==='plan'&&Number(document.querySelector('#strokes').textContent)>0);
 assert.deepEqual(errors,[]);
 console.log('Both clients matched the authoritative facade collision and a playable dogleg shot. Both advanced to planning.');
} finally {
 await b.close();
 for(const seat of cleanup)await fetch(api+'/api/command',{method:'POST',headers:{Origin:new URL(address).origin,'Content-Type':'application/json',Authorization:'Bearer '+seat.token},body:JSON.stringify({code:seat.code,action:'leave'})}).catch(()=>{});
}
