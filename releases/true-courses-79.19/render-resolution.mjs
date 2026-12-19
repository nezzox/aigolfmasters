const PIXEL_BUDGET=7_450_000;
const clamp=(x,low,high)=>Math.max(low,Math.min(x,high));

// Start at the display's usable density. Adjust only during uninterrupted
// motion, not while the standing/planning scene intentionally runs slower.
export function makeResolutionController(maxSize=8192){
 let quality=10,slow=0,fast=0,last=null,lastPhase='';
 return (width,height,density,time,phase)=>{
  if(Math.min(width,height)<=0)return [0,0];
  const moving=phase==='fly'||phase==='flight'||phase==='swing';
  const elapsed=moving&&last!==null?time-last:0;
  if(!moving||phase!==lastPhase||elapsed>550){slow=0;fast=0;}
  else if(elapsed>34){
   slow++;fast=0;
   if(slow>=13){quality=Math.max(7,quality-1);slow=0;}
  }else if(elapsed>0&&elapsed<21){
   fast++;slow=Math.max(0,slow-2);
   if(fast>=130){quality=Math.min(10,quality+1);fast=0;}
  }else{
   slow=Math.max(0,slow-1);fast=Math.max(0,fast-3);
  }
  last=moving?time:null;lastPhase=phase;
  const dpi=clamp(density||1,.5,width<701?1.8:2);
  const ceiling=Math.min(dpi,Math.sqrt(PIXEL_BUDGET/(width*height)),maxSize/Math.max(width,height));
  const scale=ceiling*.1*quality;
  return [Math.max(1,Math.floor(width*scale)),Math.max(1,Math.floor(height*scale))];
 };
}
