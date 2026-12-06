// Only one tile per worker can be in flight. The remainder stay on the
// main thread as *descriptions*, not jobs the moving camera can't cancel.
export function makeRoughTileQueue(makeWorker,fallback,workers=1,{
 schedule=fn=>typeof requestIdleCallback==='function'?requestIdleCallback(fn,{timeout:60}):setTimeout(fn,0),
 cancel=id=>typeof cancelIdleCallback==='function'?cancelIdleCallback(id):clearTimeout(id),
 now=()=>performance.now(),
}={}){
 const lanes=[];
 let disabled=false,epoch=0,config=null,height=null,slice=null,wanted=null;
 const waiting=new Map(),moving=new Map(),projecting=new Map(),ready=new Map();
 const key=(x,z)=>x+':'+z;
 const size=()=>waiting.size+moving.size+projecting.size+ready.size;
 function stop(){
  for(const lane of lanes)lane.worker.terminate?.();
  lanes.length=0;disabled=true;
  moving.clear();
  if(height)queueSlice();
 }
 function start(){
  if(lanes.length||disabled)return;
  try{
   for(let i=0;i<workers;i++){
    const worker=makeWorker(),lane={worker,job:null};
    lanes.push(lane);
    worker.onmessage=({data})=>{
     const job=lane.job;
     if(!job||data.epoch!==job.epoch)return;
     // Failures used to be unlabelled. A current failed worker switches to
     // the exact fallback; stale failures must not disable the new hole.
     if(!data.error&&(data.x!==job.x||data.z!==job.z))return;
     lane.job=null;
     if(moving.get(job.key)===job)moving.delete(job.key);
     if(job.epoch===epoch&&(!wanted||wanted.has(job.key))){
      if(data.error){
       if(height)waiting.set(job.key,job);
       stop();return;
      }
      if(height&&data.data.length){
       projecting.set(job.key,{data:data.data,offset:0});
       queueSlice();
      }else ready.set(job.key,data.data);
     }
     pump();
    };
    worker.onerror=worker.onmessageerror=()=>{
     for(const job of moving.values())if(job.epoch===epoch&&(!wanted||wanted.has(job.key)))waiting.set(job.key,job);
     stop();
    };
   }
  }catch{stop();}
 }
 function nextJob(){
  if(wanted){
   for(const k of wanted)if(waiting.has(k))return waiting.get(k);
  }
  return waiting.values().next().value;
 }
 function pump(){
  if(disabled){if(height)queueSlice();return;}
  for(const lane of lanes){
   if(lane.job)continue;
   const job=nextJob();
   if(!job)break;
   waiting.delete(job.key);moving.set(job.key,job);lane.job=job;
   try{lane.worker.postMessage({...config,epoch:job.epoch,x:job.x,z:job.z});}
   catch{
    for(const j of moving.values())if(j.epoch===epoch&&(!wanted||wanted.has(j.key)))waiting.set(j.key,j);
    stop();return;
   }
  }
 }
 function setHole(next,drawnHeight=null){
  epoch++;config=next;height=drawnHeight;wanted=null;
  waiting.clear();moving.clear();projecting.clear();ready.clear();
  if(slice!==null){cancel(slice);slice=null;}
  // Keep each lane busy until its outstanding reply arrives. Otherwise
  // a course switch can build a hidden, obsolete worker backlog.
 }
 function queueSlice(){
  if(!height||slice!==null||(!projecting.size&&(!disabled||!waiting.size)))return;
  slice=schedule(deadline=>{
   slice=null;
   const end=now()+Math.max(.5,Math.min(1.7,deadline?.timeRemaining?.()??1.7));
   if(disabled&&waiting.size){
    const job=nextJob();
    waiting.delete(job.key);
    ready.set(job.key,fallback(job.x,job.z));
   }else if(projecting.size){
    let k;for(const interest of wanted??[])if(projecting.has(interest)){k=interest;break;}
    k??=projecting.keys().next().value;
    const job=projecting.get(k),{data}=job;
    // At most a small batch between deadline tests. Complete all tufts
    // before enabling the one upload; visual positions stay identical.
    do{
     const limit=Math.min(data.length,job.offset+72);
     for(;job.offset<limit;job.offset+=6)data[job.offset+1]=height(data[job.offset],data[job.offset+2])-(config?.rootSink??.009);
    }while(job.offset<data.length&&now()<end);
    if(job.offset>=data.length){projecting.delete(k);ready.set(k,data);}
   }
   queueSlice();
  });
 }
 function peek(x,z){return (!height&&disabled)||ready.has(key(x,z));}
 function request(x,z){
  start();
  if((!lanes.length&&!height)||size()>=20)return false;
  const k=key(x,z);
  if(waiting.has(k)||moving.has(k)||projecting.has(k)||ready.has(k))return false;
  waiting.set(k,{key:k,x,z,epoch});pump();return true;
 }
 function retain(visible){
  // The drawing code calls this before requesting tiles in nearest-first
  // order. Cancel unstarted and half-projected work outside that view.
  wanted=new Set(visible.map(p=>key(p.x,p.z)));
  for(const jobs of [waiting,projecting,ready])for(const k of jobs.keys())if(!wanted.has(k))jobs.delete(k);
 }
 function take(x,z,heightNow){
  if(disabled&&!height)return fallback(x,z);
  const k=key(x,z),data=ready.get(k);
  if(!data)return null;
  ready.delete(k);
  if(!height&&heightNow)for(let i=0;i<data.length;i+=6)data[i+1]=heightNow(data[i],data[i+2])-(config?.rootSink??.009);
  return data;
 }
 return {setHole,peek,request,retain,take};
}
