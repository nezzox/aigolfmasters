import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const address=process.env.QA_PAGE??'http://127.0.0.1:8912/?mpPort=8913';
const b=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
const errors=[];
const profiles=[[800,600],[1024,768],[1280,720],[640,480]];
async function page(name,viewport,multiplayer){
 const c=await b.newContext({viewport});
 await c.addInitScript(name=>{
  localStorage.setItem('agm.career', JSON.stringify({introPlayed:true,bank:205,golfer:{parts:[8,17,3,11].map(model=>({model,color:'#d8d2c2'})),skills:{power:13,control:15,curve:11,spin:11}}}));
  localStorage.setItem('agm.playerName',name);localStorage.setItem('agm.mute','true');
 },name);
 const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));p.setDefaultTimeout(45000);
 await p.goto(address);await p.locator('#main-menu[open]').waitFor();await p.locator(multiplayer?'#menu-multiplayer':'#menu-single').click();
 return p;
}
async function ready(p){
 await p.locator('#skip-fly:visible').or(p.locator('#shot-planner:visible')).first().waitFor();
 if(await p.locator('#skip-fly').isVisible())await p.locator('#skip-fly').click();
 if(await p.locator('#hole-goal-dialog').isVisible())await p.locator('#hole-goal-dialog button').click();
 await p.waitForFunction(()=>{const m=document.querySelector('#map');return m.offsetWidth>0&&m.width===m.clientWidth&&m.height===m.clientHeight});
}
async function geometry(p){
 return p.locator('#map').evaluate(m=>{
   const {x,y,width,height}=m.getBoundingClientRect();
   return [x,y,width,height,m.width,m.height,document.querySelector('#planner-scroll').scrollTop];
 });
}
const settled=p=>p.waitForFunction(()=>document.querySelector('#map-shot-description').textContent.includes('Dots show individual simulated stops')&&document.querySelector('#shot-forecast').getAttribute('aria-busy')==='false');
async function aim(p){
 const m=p.locator('#map'),box=await m.boundingBox();
 await p.mouse.move(box.x+box.width*.65,box.y+box.height*.52);
 await p.mouse.down();
 await p.mouse.move(box.x+box.width*.51,box.y+box.height*.7,{steps:10});
 await p.mouse.up();
 await settled(p);
}
try{
 const [host,guest]=await Promise.all([page('Compact QA Host',{width:1280,height:720},true),page('Compact QA Guest',{width:800,height:600},true)]);
 const created=host.waitForResponse(r=>r.url().endsWith('/api/create')&&r.ok());
 await host.locator('#mp-create').click();
 const {code}=await (await created).json();
 await guest.locator('#mp-code-input').fill(code);
 await guest.locator('#mp-join').click();
 await host.locator('#mp-players').getByText('Compact QA Guest',{exact:false}).first().waitFor();
 await host.locator('#mp-start').click();
 await Promise.all([ready(host),ready(guest)]);
 for(const [width,height] of profiles){
  await guest.setViewportSize({width,height});
  await guest.waitForTimeout(100);
  await aim(guest);
  const a=await geometry(guest);
  // A real multiplayer session, exercising the HUD messages from its poll
  // retry, and match operation errors which may be longer than a line.
  const hud=guest.locator('#mp-turn-status'),saved=await hud.textContent();
  const after=[];
  for(const status of ['Connection interrupted. Reconnecting…','This round’s course data could not be loaded.',saved]){
   await hud.evaluate((e,s)=>{e.textContent=s;},status);
   await guest.waitForTimeout(100);
   after.push(await geometry(guest));
  }
  console.log(`Multiplayer ${width}×${height}: ${JSON.stringify([a,...after])}`);
  for(const m of after) assert.deepEqual(m,a,`${width}×${height}: minimap moved with status text`);
  const club=guest.locator('#club'),odds=guest.locator('#shot-forecast'),original=await club.inputValue();
  assert.equal(await odds.isVisible(),false);
  assert.equal(await guest.locator('.map-forecast-key,.green-grade-key').count(),0);
  await club.selectOption({label:'Putter'});
  await settled(guest);
  assert.equal(await odds.isVisible(),true);
  assert.match(await odds.textContent(),/^Cup chance · [≤≥]?\d+%$/);
  const [settings,forecast]=await Promise.all([guest.locator('.plan-controls').boundingBox(),odds.boundingBox()]);
  assert(forecast.y>=settings.y+settings.height,'putter odds are below the shot controls');
  assert.deepEqual(await geometry(guest),a,`${width}×${height}: minimap resized for putt controls or odds`);
  await club.selectOption(original);
  await settled(guest);
  assert.equal(await odds.isVisible(),false);
  assert.deepEqual(await geometry(guest),a,`${width}×${height}: minimap resized on switching back`);
 }
 assert.deepEqual(errors,[]);
}finally{await b.close()}
