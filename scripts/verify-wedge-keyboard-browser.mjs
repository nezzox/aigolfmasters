import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 const mobile=process.env.QA_MOBILE==='1';
 const page=await browser.newPage(mobile?{viewport:{width:393,height:860},isMobile:true,hasTouch:true}:{viewport:{width:1440,height:840}});
 page.setDefaultTimeout(20000);
 const errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 const green=process.env.QA_GREEN==='1';
 await page.addInitScript(green=>{
  const career={introPlayed:true,bank:205,golfer:{parts:[8,17,3,11].map(model=>({model,color:'#d8d2c2'})),skills:{power:13,control:15,curve:11,spin:11}}};
  if(green)career.round={courseId:'st-andrews-old',number:1,ball:[7,349],count:2,length:18,season:17,elapsed:0,results:[]};
  localStorage.setItem('agm.career', JSON.stringify(career));
  localStorage.setItem('agm.playerName','Wedge QA');
  localStorage.setItem('agm.mute','true');
  // Record the actual centre of the painted gold cross on the playing map.
  const ctx=CanvasRenderingContext2D.prototype,{beginPath,moveTo,stroke}=ctx;
  let points=[];
  ctx.beginPath=function(...args){if(this.canvas.id==='map')points=[];return beginPath.apply(this,args);};
  ctx.moveTo=function(x,y){if(this.canvas.id==='map')points.push([x,y]);return moveTo.call(this,x,y);};
  ctx.stroke=function(...args){
   if(this.canvas.id==='map'&&this.strokeStyle==='#f5cf7a'&&points.length===4)window.aimQA=points[0].map((v,i)=>(v+points[1][i])/2);
   return stroke.apply(this,args);
  };
 },green);
 await page.goto(process.env.QA_PAGE);
 await page.locator('#main-menu[open]').waitFor();
 await page.locator('#menu-single').click();
 await page.locator('#skip-fly:visible').or(page.locator('#shot-planner:visible')).first().waitFor();
 if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
 const map=page.locator('#map'),clubs=page.locator('#club'),aim=()=>page.evaluate(()=>window.aimQA);
 const select=async label=>{await clubs.selectOption({label});await map.focus();};
 const move=async key=>{
  const before=await aim();
  await page.keyboard.press(key);
  const after=await aim();
  return after.map((v,i)=>v-before[i]);
 };
 const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`Expected ${b}, got ${a}`);
 if(green){
  assert.match(await clubs.locator('option:checked').textContent(),/Putter/);
  await map.focus();
  for(let i=0;i<8;i++)await page.keyboard.press('ArrowUp');
  await page.waitForFunction(()=>window.aimQA);
  let fitPutt;
  for(let j=0;j<=9;j++){
   if(j)await page.keyboard.press('Equal');
   const [right,drift]=await move('ArrowRight');
   assert(right>0);near(drift,0);
   if(j===0)fitPutt=right;
   else near(right,fitPutt);
   near((await move('ArrowLeft'))[0],-right);
  }
  assert.equal(await page.locator('#zoom-value').textContent(),'25.6×');
  assert.deepEqual(errors,[]);
  console.log('Putter precision verified at every zoom through 25.6×.');
 }else{
  await select('Sand wedge');
  await page.keyboard.press('ArrowUp');
  assert(Array.isArray(await aim()),'a tiny first wedge nudge still shows the aim mark');
  assert(await page.locator('#swing').isDisabled(),'the minimum legal stroke is unchanged');
  await page.keyboard.press('ArrowDown');
  await select('Driver');
  for(let i=0;i<8;i++)await page.keyboard.press('ArrowUp');
  await page.waitForFunction(()=>window.aimQA);
  let fitStep;
  for(const zoom of ['fit','1.5×','2.25×','3.4×','5.1×','7.6×']){
   if(zoom!=='fit'){
    await map.focus();await page.keyboard.press('Equal');
    assert.equal(await page.locator('#zoom-value').textContent(),zoom);
   }
   await select('Driver');
   const [normal]=await move('ArrowRight');
   assert(normal>0);
   if(zoom==='fit')fitStep=normal;else near(normal,fitStep); // Higher map scale: same screen move, less ground covered.
   near((await move('ArrowLeft'))[0],-normal);
   near((await move('ArrowUp'))[1],-normal);
   near((await move('ArrowDown'))[1],normal);
   await select('9-iron');
   near((await move('ArrowRight'))[0],normal);
   await move('ArrowLeft');
   for(const name of ['Pitching wedge','Gap wedge','Sand wedge','Lob wedge']){
    await select(name);
    const [right,drift]=await move('ArrowRight');
    console.log(`${zoom}, ${name}: ${(100*right/normal).toFixed(1)}% of driver step`);
    near(right,normal/40);near(drift,0);
    near((await move('ArrowLeft'))[0],-right);
    near((await move('ArrowUp'))[1],-right);
    near((await move('ArrowDown'))[1],right);
    near((await move('Shift+ArrowRight'))[0],normal/2);
    near((await move('Shift+ArrowLeft'))[0],-normal/2);
   }
  }
  const zoomValue=page.locator('#zoom-value');
  const zoom=()=>zoomValue.textContent();
  const zoomIn=async()=>{
   if(mobile&&!await page.locator('#zoom-in').isDisabled())await page.locator('#zoom-in').tap();
   else{await map.focus();await page.keyboard.press('Equal');}
   await map.focus();
  };
  await select('Driver');
  for(let i=0;i<5;i++)await zoomIn();
  assert.equal(await zoom(),'25.6×','driver keeps the original maximum zoom');
  for(const name of ['Pitching wedge','Gap wedge','Sand wedge','Lob wedge']){
   await select(name);
   assert.equal(await zoom(),'25.6×','equipping a wedge does not auto-zoom');
   await zoomIn();
   assert.equal(await zoom(),'38.4×',name+' should have one closer map step');
   assert(await page.locator('#zoom-in').isDisabled());
   const [dx]=await move('ArrowRight');
   near(dx,fitStep/40);
   near((await move('ArrowLeft'))[0],-dx);
   await select('9-iron');
   assert.equal(await zoom(),'25.6×','changing club gently clamps to the standard cap');
   await zoomIn();
   assert.equal(await zoom(),'25.6×','9-iron cannot exceed the standard cap');
  }
  await map.focus();await page.keyboard.press('0');
  assert.equal(await zoom(),'1×','keyboard reset still works');
  assert.deepEqual(errors,[]);
 }
}finally{await browser.close();}
