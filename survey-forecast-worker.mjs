import {currentHole,loadCourse,selectHole} from './course.mjs';
import {forecastShot} from './shot-forecast.mjs';
import {simulate} from './golf.mjs?v=bag2';

// Keep surveyed terrain evaluation and sampling off the render thread.
// Course loading is shared; a later request cancels an older one.
const latest={};
self.addEventListener('message',async event=>{
 const {id,course,hole,spec,cancel,kind='forecast'}=event.data;
 if(cancel){
  if(latest[kind]?.id===id)latest[kind].abort.abort();
  return;
 }
 if(kind==='committed')for(const earlier of ['preview','forecast'])latest[earlier]?.abort.abort();
 latest[kind]?.abort.abort();
 const task={id,abort:new AbortController()};
 latest[kind]=task;
 try{
  await loadCourse(course,{allowDraft:true});
  if(task!==latest[kind]||task.abort.signal.aborted)return;
  if(currentHole.number!==hole||currentHole.courseId!==course)selectHole(hole,course);
  const result=kind==='preview'||kind==='committed'||kind==='recap'?simulate(spec):await forecastShot(spec,{hole,signal:task.abort.signal,budgetMs:14,includeRollout:false});
  if(task===latest[kind]&&!task.abort.signal.aborted)self.postMessage({id,result});
 }catch(error){
  if(task===latest[kind]&&!task.abort.signal.aborted)self.postMessage({id,error:error?.message??'Estimate unavailable'});
 }
});
