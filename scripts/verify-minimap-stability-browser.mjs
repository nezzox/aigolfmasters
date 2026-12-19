import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const b=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 const profiles=[{name:'desktop',viewport:{width:1440,height:840}},{name:'mobile',viewport:{width:393,height:860},isMobile:true,hasTouch:true},{name:'short desktop',viewport:{width:1150,height:640}}];
 for(const {name,...viewport} of profiles){
  const c=await b.newContext(viewport);
  await c.addInitScript(()=>{
   localStorage.setItem('agm.career', JSON.stringify({introPlayed:true,bank:205,golfer:{parts:[8,17,3,11].map(model=>({model,color:'#d8d2c2'})),skills:{power:13,control:15,curve:11,spin:11}}}));
   localStorage.setItem('agm.playerName','Minimap QA');
   localStorage.setItem('agm.mute','true');
  });
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(process.env.QA_PAGE??'http://127.0.0.1:8897/');
  await p.locator('#main-menu[open]').waitFor();await p.locator('#menu-single').click();
  await p.locator('#skip-fly:visible').or(p.locator('#shot-planner:visible')).first().waitFor();
  if(await p.locator('#skip-fly').isVisible())await p.locator('#skip-fly').click();
  const map=p.locator('#map');
  await map.waitFor();await map.focus();
  const box=await map.boundingBox();
  await p.evaluate(()=>{
   window.mapSizes=[];
   const map=document.querySelector('#map');
   const record=()=>{const {x,y,width,height}=map.getBoundingClientRect();window.mapSizes.push({x,y,width,height,w:map.width,h:map.height});};
   record();
   new ResizeObserver(record).observe(map);
   new MutationObserver(record).observe(document.querySelector('#shot-forecast'),{attributes:true,attributeFilter:['aria-busy']});
  });
  const pts=[[.58,.5],[.57,.65],[.54,.66],[.51,.65],[.48,.65],[.46,.65],[.45,.63]];
  if(viewport.hasTouch){
    for(const [x,y] of pts)await p.touchscreen.tap(box.x+x*box.width,box.y+y*box.height);
  }else{
    const [x,y]=pts[0];await p.mouse.move(box.x+x*box.width,box.y+y*box.height);await p.mouse.down();
    for(const [x,y] of pts.slice(1)) await p.mouse.move(box.x+x*box.width,box.y+y*box.height,{steps:5});
    await p.mouse.up();
  }
  await p.waitForFunction(()=>document.querySelector('#map-shot-description').textContent.includes('Dots show individual simulated stops'));
  // Repeat after an already-visible forecast: this triggered the strongest jumping.
  for(let i=0;i<8;i++)await p.keyboard.press('ArrowUp');
  // A dimmed previous area may still be painted while the new estimate runs.
  await p.waitForFunction(()=>document.querySelector('#shot-forecast').getAttribute('aria-busy')==='false'
    &&document.querySelector('#map-shot-description').textContent.includes('Dots show individual simulated stops'));
  const sizes=await p.evaluate(()=>window.mapSizes),distinct=[...new Set(sizes.map(({height})=>height))];
  const baseline=process.env.QA_BASELINE==='1';
  console.log(name+': '+distinct.join(' ↔ ')+' CSS pixels; '+sizes.length+' measurements');
  if(baseline)assert(Math.max(...distinct)-Math.min(...distinct)>5,name+' should reproduce the jump');
  else{
   assert(sizes.length>=5);
   for(const prop of ['x','y','width','height','w','h'])assert.equal(new Set(sizes.map(s=>s[prop])).size,1,name+' '+prop+' shifted');
   assert.match(await p.locator('#map-shot-description').textContent(),/Dots show individual simulated stops/);
   assert.equal(await p.locator('#map-forecast-key').count(),0);
   assert.equal(await p.locator('#shot-forecast').isVisible(),false);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  assert.deepEqual(errors,[]);await c.close();
 }
}finally{await b.close()}
