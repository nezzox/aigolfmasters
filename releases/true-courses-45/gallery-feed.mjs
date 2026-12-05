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

export function mountGallery(root){
 const button=root.querySelector('button'),body=root.querySelector('.fan-chat-body');
 const log=root.querySelector('[role=log]'),chat=root.querySelector('.fan-chat-panel');
 const compact=matchMedia('(max-width: 700px), (max-height: 640px)');
 let userOpen=null,round=null,queue=[],active=null,next=0,keys=new Set();
 function show(){
   const opened=userOpen??!compact.matches;
   body.hidden=!opened;
   button.setAttribute('aria-expanded',String(opened));
   root.dataset.open=String(opened);
 }
 button.addEventListener('click',()=>{userOpen=body.hidden;show();});
 compact.addEventListener('change',show);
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
   if(root.hidden===visible)root.hidden=!visible;
   if(!resultSlot&&(!visible||body.hidden))return;
   if(now<next)return;
   if(!active?.length)active=queue.shift();
   if(!active?.length)return;
   const item=active.shift(),row=document.createElement('p'),name=document.createElement('b');
   name.textContent=item.name;
   row.append(name,document.createTextNode(' '+item.text));
   while(log.children.length>=5)log.firstElementChild.remove();
   log.append(row);
   next=now+1450;
 }
 return {react,tick};
}
