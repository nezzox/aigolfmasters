import {galleryComment} from './gallery-comments.mjs';
function hash(s){
 let h=2166136261;
 for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);
 return h>>>0;
}
export function galleryBatch(round,key,event){
 const seed=round+'|'+key, size=3+hash(seed)%3;
 const used=new Set(),batch=[];
 for(let i=0;batch.length<size&&i<32;i++){
   const line=galleryComment(seed,event,i);
   if(used.has(line.name)||used.has(line.text))continue;
   used.add(line.name);used.add(line.text);batch.push(line);
 }
 return batch;
}

// The public room state may already know the whole turn. Until your own
// replay has been shown, film where that shot began, not where it will end.
export function dronePlayerPosition(self,replay){
 const pending=replay?.queue?.slice(Math.max(0,replay.index-(replay.current?1:0))).find(s=>s.playerId===self.id);
 return pending?.from??self.ball;
}

export function mountGallery(root){
 const button=root.querySelector('button'),body=root.querySelector('.drone-gallery-body'),screen=root.querySelector('.drone-screen');
 const log=root.querySelector('[role=log]'),live=root.querySelector('.drone-signal'),chat=root.querySelector('.drone-chat');
 const compact=matchMedia('(max-width: 700px), (max-height: 640px)');
 let userOpen=null,round=null,queue=[],active=null,next=0,keys=new Set(),lastRect=null,measureAt=-Infinity;
 function show(){
   const opened=userOpen??!compact.matches;
   body.hidden=!opened;
   button.setAttribute('aria-expanded',String(opened));
   root.dataset.open=String(opened);
   measureAt=-Infinity;
 }
 button.addEventListener('click',()=>{userOpen=body.hidden;show();});
 compact.addEventListener('change',show);
 addEventListener('resize',()=>{measureAt=-Infinity;});
 show();
 function reset(id){
   if(id===round)return;
   round=id;queue=[];active=null;next=0;keys.clear();log.replaceChildren();
 }
 function react(id,key,event){
   reset(id);
   if(keys.has(key))return;
   keys.add(key);
   if(keys.size>96)keys.delete(keys.values().next().value);
   const batch=galleryBatch(id,key,event);
   if(queue.length>=4)queue.shift();
   if(batch.length)queue.push(batch);
 }
 function tick(now,visible,resultSlot=null){
   const host=resultSlot??body;
   if(chat.parentElement!==host)host.append(chat);
   if(root.hidden===visible){root.hidden=!visible;measureAt=-Infinity;}
   if(!resultSlot&&(!visible||body.hidden))return;
   if(now<next)return;
   if(!active?.length)active=queue.shift();
   if(!active?.length)return;
   const nearBottom=log.scrollHeight-log.scrollTop-log.clientHeight<24;
   const item=active.shift(),row=document.createElement('p'),name=document.createElement('b');
   name.textContent=item.name;
   row.append(name,document.createTextNode(' '+item.text));log.append(row);
   while(log.children.length>18)log.firstElementChild.remove();
   if(nearBottom)log.scrollTop=log.scrollHeight;
   next=now+1450;
 }
 function rect(now,canvas){
   if(root.hidden||body.hidden)return null;
   if(now-measureAt>=180){
     measureAt=now;
     const r=screen.getBoundingClientRect(),c=canvas.getBoundingClientRect();
     lastRect={left:r.left-c.left,top:r.top-c.top,width:r.width,height:r.height,viewWidth:c.width,viewHeight:c.height};
   }
   return lastRect;
 }
 function signal(on){
   const value=on?'LIVE':'STANDBY';
   if(live.textContent!==value){live.textContent=value;root.dataset.live=String(on);}
 }
 return {react,tick,rect,signal};
}
