import {loadCourse,selectHole,surface,currentHole} from './course.mjs';
import {courseBotany,decorationLie} from './course-botany.mjs';
import {roughTile} from './world-art.mjs';
import {shortTurfTile} from './short-turf.mjs';

// Placement is expensive on surveyed terrain. Keep the CPU classification
// and seeding off the drawing thread; the renderer will apply its exact
// mesh height to each returned root before uploading the instance buffer.
let latest=-1,cached='';
self.addEventListener('message',async ({data:{epoch,course,hole,x,z,density,arid,short,anime,heavyArt,roughPreview}})=>{
 latest=Math.max(latest,epoch);
 try{
  await loadCourse(course,{allowDraft:true});
  if(epoch!==latest)return;
  const key=course+':'+hole;
  if(cached!==key){selectHole(hole,course);cached=key;}
  const classify=(x,z)=>currentHole.voidDistance&&currentHole.voidDistance(x,z)<1.9?'out':
   arid?decorationLie(surface(x,z),currentHole.mappedAt(x,z),true):surface(x,z);
  const data=short?shortTurfTile(x,z,classify,()=>0,anime,roughPreview):roughTile(x,z,classify,()=>0,density,courseBotany(course),4,heavyArt,roughPreview);
  self.postMessage({epoch,x,z,data},[data.buffer]);
 }catch{
  if(epoch===latest)self.postMessage({epoch,error:true});
 }
});
