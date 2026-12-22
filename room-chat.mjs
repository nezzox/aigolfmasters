export function mountRoomChat(toggle,panel,send){
 const log=panel.querySelector('[role=log]'),list=log.querySelector('ol');
 const empty=panel.querySelector('.mp-chat-empty'),form=panel.querySelector('form');
 const input=form.querySelector('input'),submit=form.querySelector('button');
 const error=panel.querySelector('[role=status]'),badge=toggle.querySelector('.mp-chat-unread');
 let room=null,online=false,open=false,last=0,unread=0,sending=false;
 function controls(){
  input.disabled=!online;
  submit.disabled=!online||sending||!input.value.trim();
 }
 function drawUnread(){
  badge.hidden=!unread;
  badge.textContent=String(unread);
  toggle.setAttribute('aria-label',unread?'Round chat, '+unread+' unread':'Round chat');
 }
 function show(expanded,focus=false){
  open=expanded;
  panel.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open));
  if(open){
   unread=0;drawUnread();log.scrollTop=log.scrollHeight;
   if(focus)(online?input:panel.querySelector('.mp-chat-close')).focus();
  }else if(focus)toggle.focus();
 }
 toggle.onclick=()=>show(!open,true);
 panel.querySelector('.mp-chat-close').onclick=()=>show(false,true);
 panel.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();show(false,true);}
 });
 input.oninput=controls;
 form.onsubmit=async e=>{
  e.preventDefault();
  const draft=input.value,text=draft.trim();
  if(!room||!online||sending||!text)return;
  const targetRoom=room;
  sending=true;error.textContent='';controls();
  try{
   await send(text);
   if(room===targetRoom&&input.value===draft)input.value='';
  }catch(err){
   if(room===targetRoom)error.textContent=err.message||'Message could not be sent.';
  }finally{
   if(room===targetRoom){sending=false;controls();}
  }
 };
 return function update(nextRoom,connected,messages,selfId){
  if(room!==nextRoom){
   room=nextRoom;last=0;unread=0;sending=false;
   list.replaceChildren();input.value='';error.textContent='';drawUnread();show(false);
  }
  toggle.hidden=!room;
  if(!room)return;
  online=connected;controls();
  const follow=log.scrollHeight-log.scrollTop-log.clientHeight<24;
  for(const message of messages){
   if(message.id<=last)continue;
   last=message.id;
   const row=document.createElement('li'),author=document.createElement('strong'),body=document.createElement('span');
   const own=message.playerId===selfId;
   author.textContent=message.name;
   if(own)row.dataset.self='';
   body.textContent=message.text;body.dir='auto';
   row.append(author,body);list.append(row);
   if(!open&&!own)unread=Math.min(32,unread+1);
  }
  while(list.childElementCount>32)list.firstElementChild.remove();
  empty.hidden=Boolean(list.childElementCount);
  if(open&&follow)log.scrollTop=log.scrollHeight;
  drawUnread();
 };
}
