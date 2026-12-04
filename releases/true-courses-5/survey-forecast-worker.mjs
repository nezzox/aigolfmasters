import {loadCourse,selectHole} from './course.mjs';
import {forecastShot} from './shot-forecast.mjs';

// Keep surveyed terrain evaluation and sampling off the render thread.
// Course loading is shared; a later request cancels an older one.
let latest=null;
self.addEventListener('message',async event=>{
 const {id,course,hole,spec,cancel}=event.data;
 if(cancel){
  if(latest?.id===id)latest.abort.abort();
  return;
 }
 latest?.abort.abort();
 const task={id,abort:new AbortController()};
 latest=task;
 try{
  await loadCourse(course,{allowDraft:true});
  if(task!==latest||task.abort.signal.aborted)return;
  selectHole(hole,course);
  const result=await forecastShot(spec,{hole,signal:task.abort.signal,budgetMs:14});
  if(task===latest&&!task.abort.signal.aborted)self.postMessage({id,result});
 }catch(error){
  if(task===latest&&!task.abort.signal.aborted)self.postMessage({id,error:error?.message??'Estimate unavailable'});
 }
});
