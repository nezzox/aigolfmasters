// A small, bounded background pool per course renderer. Use the same
// deterministic main-thread builder when workers are unavailable.
export function makeRoughTileQueue(makeWorker,fallback,workers=1){
 const lanes=[];
 let disabled=false,epoch=0,config=null;
 const pending=new Map(),ready=new Map();
 const key=(x,z)=>x+':'+z;
 function stop(){
  for(const lane of lanes)lane.worker.terminate();
  lanes.length=0;disabled=true;
  pending.clear();ready.clear();
 }
 function start(){
  if(lanes.length||disabled)return;
  try{
   for(let i=0;i<workers;i++){
    const worker=makeWorker(),lane={worker,active:0};
    lanes.push(lane);
    worker.onmessage=({data})=>{
     if(data.epoch!==epoch)return;
     if(data.error){stop();return;}
     const k=key(data.x,data.z);
     if(pending.get(k)===lane){pending.delete(k);lane.active--;ready.set(k,data.data);}
    };
    worker.onerror=stop;
    worker.onmessageerror=stop;
   }
  }catch{stop();}
 }
 function setHole(next){
  epoch++;config=next;
  pending.clear();ready.clear();
  for(const lane of lanes)lane.active=0;
 }
 function peek(x,z){return disabled||ready.has(key(x,z));}
 function request(x,z){
  start();
  if(!lanes.length||pending.size+ready.size>=20)return false;
  const k=key(x,z);
  if(pending.has(k)||ready.has(k))return false;
  const lane=lanes.reduce((a,b)=>a.active<=b.active?a:b);
  lane.active++;pending.set(k,lane);
  try{lane.worker.postMessage({...config,epoch,x,z});return true;}catch{stop();return false;}
 }
 // Only retain tiles still relevant to the moving camera. Jobs already
 // queued can finish, but stale output cannot block fresh requests.
 function retain(visible){
  const keep=new Set(visible.map(p=>key(p.x,p.z)));
  for(const k of ready.keys())if(!keep.has(k))ready.delete(k);
 }
 function take(x,z,height){
  if(disabled)return fallback(x,z);
  const k=key(x,z),data=ready.get(k);
  if(!data)return null;
  ready.delete(k);
  for(let i=0;i<data.length;i+=6)data[i+1]=height(data[i],data[i+2])-.009;
  return data;
 }
 return {setHole,peek,request,retain,take};
}
