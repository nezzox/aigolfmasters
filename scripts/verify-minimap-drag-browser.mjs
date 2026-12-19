import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const address=process.env.QA_PAGE??'http://127.0.0.1:8899/';
const browser=await chromium.launch({headless:true,args:['--enable-gpu','--use-gl=angle','--use-angle=gl','--ozone-platform=headless']});
try {
 const page=await browser.newPage({viewport:{width:1024,height:768}});
 page.setDefaultTimeout(45000);
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.addInitScript(()=>{
  localStorage.setItem('agm.career', JSON.stringify({introPlayed:true,bank:205,golfer:{parts:[8,17,3,11].map(model=>({model,color:'#d8d2c2'})),skills:{power:13,control:15,curve:11,spin:11}}}));
  localStorage.setItem('agm.playerName','Drag QA');localStorage.setItem('agm.mute','true');
  window.dragQA={requests:[],aim:[],draws:0};
  const post=Worker.prototype.postMessage;
  Worker.prototype.postMessage=function(v,...args){
   if(v.spec&&['forecast','preview'].includes(v.kind))dragQA.requests.push({kind:v.kind,target:v.spec.target,time:performance.now()});
   return post.call(this,v,...args);
  };
  const ctx=CanvasRenderingContext2D.prototype,{beginPath,moveTo,stroke}=ctx;
  let points=[];
  ctx.beginPath=function(...args){if(this.canvas.id==='map')points=[];return beginPath.apply(this,args);};
  ctx.moveTo=function(x,y){if(this.canvas.id==='map')points.push([x,y]);return moveTo.call(this,x,y);};
  ctx.stroke=function(...args){
   if(this.canvas.id==='map'&&this.strokeStyle==='#f5cf7a'&&points.length===4)
    dragQA.aim.push([performance.now(),...points[0].map((v,i)=>(v+points[1][i])/2)]);
   return stroke.apply(this,args);
  };
  const clear=WebGL2RenderingContext.prototype.clear;
  WebGL2RenderingContext.prototype.clear=function(...args){
   if(this.canvas?.id==='scene')dragQA.draws++;
   return clear.apply(this,args);
  };
 });
 await page.goto(address);
 await page.locator('#main-menu[open]').waitFor();
 if(process.env.QA_COURSE==='city'){
  await page.locator('#menu-courses').click();
  await page.getByRole('region',{name:'Creative Courses'}).getByRole('button',{name:/Lantern District/}).click();
  await page.waitForFunction(()=>document.querySelector('#course-title').textContent==='Lantern District'&&!document.querySelector('#course-loading').open);
 }
 await page.locator('#menu-single').click();
 await page.locator('#skip-fly:visible').or(page.locator('#shot-planner:visible')).first().waitFor();
 if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
 const map=page.locator('#map');await map.waitFor();
 const box=await map.boundingBox();
 const scale=await map.evaluate(m=>[m.width/m.clientWidth,m.height/m.clientHeight]);
 const xy=(x,y)=>[box.x+x*box.width,box.y+y*box.height];
 await page.mouse.click(...xy(.50,.75));
 await page.waitForFunction(()=>document.querySelector('#map-shot-description').textContent.includes('Dots show individual simulated stops'));
 const cdp=await page.context().newCDPSession(page);
 const cputhrottle=Number(process.env.QA_CPU??3);
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:cputhrottle});
 await page.mouse.move(...xy(.55,.74));
 await page.mouse.down();
 await page.evaluate(()=>{dragQA.requests=[];dragQA.aim=[];dragQA.draws=0;});
 for(let i=0;i<32;i++){
  await page.mouse.move(...xy(.55+i*.003,.74-i*.0021));
  if(i%4===0)await page.waitForTimeout(20);
 }
 const during=await page.evaluate(()=>structuredClone(dragQA));
 await map.evaluate(m=>m.addEventListener('pointerup',()=>{dragQA.released=performance.now();},{once:true,capture:true}));
 await page.mouse.up();
 await page.waitForFunction(()=>document.querySelector('#map-shot-description').textContent.includes('Dots show individual simulated stops')&&document.querySelector('#shot-forecast').getAttribute('aria-busy')==='false');
 const after=await page.evaluate(()=>structuredClone(dragQA));
 const deltas=during.aim.slice(1).map((a,i)=>a[0]-during.aim[i][0]).sort((a,b)=>a-b);
 const gap=deltas.at(-1),p95=deltas[Math.floor(deltas.length*.95)];
 const requestGaps=during.requests.slice(1).map((r,i)=>r.time-during.requests[i].time).sort((a,b)=>a-b);
 console.log(JSON.stringify({profile:process.env.QA_COURSE??'old',rate:cputhrottle,renderedAim:during.aim.length,worstGapMs:gap,p95GapMs:p95,workerRequestsDuring:during.requests.length,medianPreviewIntervalMs:requestGaps[Math.floor(requestGaps.length/2)],sceneClearsDuring:during.draws}));
 assert(new Set(during.aim.map(x=>x[1])).size>=25,'the gold cross must keep following the pointer during the gesture');
 assert(during.requests.length>=2&&during.requests.length<=20,'keep refreshing the nominal path at a bounded cadence while dragging');
 assert(during.requests.every(r=>r.kind==='preview'),'the full forecast must not compete with dragging');
 assert(during.draws<=16,'the 3D backdrop must yield to aim interaction');
 const [,x,y]=after.aim.at(-1),wanted=xy(.55+31*.003,.74-31*.0021);
 assert(Math.abs(x-(wanted[0]-box.x)*scale[0])<2&&Math.abs(y-(wanted[1]-box.y)*scale[1])<2,'the final cross matches pointerup: '+JSON.stringify({x,y,wanted,box,scale}));
 const finalPreview=after.requests.findLast(x=>x.kind==='preview'),finalForecast=after.requests.findLast(x=>x.kind==='forecast');
 assert.deepEqual(finalPreview?.target,finalForecast?.target,'final target is used by both calculations');
 assert(finalForecast&&finalForecast.time>=after.released);
 console.log('Final forecast dispatch after pointer release:',(finalForecast.time-after.released).toFixed(1)+' ms');
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
