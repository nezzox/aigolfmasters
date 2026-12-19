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
 await page.addInitScript(()=>{
  localStorage.setItem('agm.career', JSON.stringify({introPlayed:true,bank:205,golfer:{parts:[8,17,3,11].map(model=>({model,color:'#d8d2c2'})),skills:{power:13,control:15,curve:11,spin:11}}}));
  localStorage.setItem('agm.playerName','Forecast QA');
  localStorage.setItem('agm.mute','true');
  // Record redraws of the actual map: background, stop area, roll and
  // aim colours/opacity. Ignore other canvases and the legend.
  const proto=CanvasRenderingContext2D.prototype,{drawImage,stroke}=proto;
  const qa=window.forecastQA={frames:[]};
  let frame;
  proto.drawImage=function(...args){
   if(this.canvas.id==='map'){
    frame={mapWidth:this.canvas.width,mapHeight:this.canvas.height,key:this.canvas.getBoundingClientRect().toJSON()};
    qa.frames.push(frame);
   }
   return drawImage.apply(this,args);
  };
  proto.stroke=function(...args){
   if(this.canvas.id==='map'&&frame){
    if(/(#a1ecfbaf|rgba\(161, 236, 251)/.test(this.strokeStyle))frame.area=this.globalAlpha;
    if(this.strokeStyle==='#89e2fa'&&this.lineWidth===2)frame.roll=this.globalAlpha;
    if(this.strokeStyle==='#f5cf7a')frame.aim=this.globalAlpha;
   }
   return stroke.apply(this,args);
  };
 });
 await page.goto(process.env.QA_PAGE??'http://127.0.0.1:8899/');
 await page.locator('#main-menu[open]').waitFor();
 await page.locator('#menu-single').click();
 await page.locator('#skip-fly:visible').or(page.locator('#shot-planner:visible')).first().waitFor();
 if(await page.locator('#skip-fly').isVisible())await page.locator('#skip-fly').click();
 const map=page.locator('#map'),forecast=page.locator('#shot-forecast');
 await page.locator('#club').selectOption({label:'Pitching wedge'});
 await map.focus();
 for(let i=0;i<42;i++)await page.keyboard.press('ArrowUp');
 await page.waitForFunction(()=>window.forecastQA.frames.at(-1)?.area===1&&document.querySelector('#shot-forecast').getAttribute('aria-busy')==='false');
 const n=await page.evaluate(()=>forecastQA.frames.length);
 // Nudge after a settled estimate, then change aim again before the new
 // calculation finishes; previously both edits blanked the rendered area.
 for(const code of ['ArrowRight','ArrowRight','ArrowUp','ArrowLeft','ArrowUp'])await page.keyboard.press(code);
 await page.waitForFunction(n=>window.forecastQA.frames.length>n&&window.forecastQA.frames.at(-1)?.area===1&&document.querySelector('#shot-forecast').getAttribute('aria-busy')==='false',n);
 const frames=await page.evaluate(n=>forecastQA.frames.slice(n),n);
 console.log('frames after aim edits:',JSON.stringify(frames.map(({area,roll,aim})=>[area,roll,aim])));
 assert(frames.length>=5);
 assert(frames.every(f=>f.area>0&&f.roll>0&&f.aim===1),'the trajectory and stop area must not disappear, and the aim cross stays fully visible');
 assert(frames.some(f=>f.area<1&&f.roll===f.area),'previous complete estimate is visibly dimmed while updating');
 assert.equal(frames.at(-1).area,1);
 assert.equal(new Set(frames.map(f=>JSON.stringify([f.mapWidth,f.mapHeight,f.key]))).size,1,'map geometry stays fixed');
 assert.equal(await forecast.getAttribute('aria-busy'),'false');
 assert.equal(await forecast.isVisible(),false);
 assert.match(await page.locator('#map-shot-description').textContent(),/Dots show individual simulated stops/);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
