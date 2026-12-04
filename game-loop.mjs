// Some browsers suspend animation frames when a window loses focus. Keep
// painting if the page is visible, but guard blurred frames with a timer.
// One guarded slot wins; a late/canceled callback cannot double-run a tick.
export function startGameLoop(update,{
 page=document,events=window,now=()=>performance.now(),
 requestFrame=fn=>requestAnimationFrame(fn),cancelFrame=id=>cancelAnimationFrame(id),
 scheduleTimer=(fn,ms)=>setTimeout(fn,ms),cancelTimer=id=>clearTimeout(id),
 backgroundMs=125,
}={}){
 let pending=null,epoch=0,stopped=false,previousBackground=false,previousHidden=false,catchUpNext=false,lastTick;
 const observe=()=>{
   const hidden=Boolean(page.hidden),background=hidden||!page.hasFocus();
   return {hidden,background,mode:hidden?'timer':background?'watchdog':'frame'};
 };
 function clear(source){
   if(!pending)return;
   const {frame,timer}=pending;
   pending=null;epoch++;
   if(frame!==null&&source!=='frame')cancelFrame(frame);
   if(timer!==null&&source!=='timer')cancelTimer(timer);
 }
 function schedule(immediate=false){
   if(stopped||pending)return;
   const {mode}=observe(),token=++epoch;
   pending={frame:null,timer:null,mode};
   const run=source=>{
     if(stopped||token!==epoch)return;
     clear(source);
     const state=observe(),time=now(),catchUp=state.background||previousBackground||catchUpNext||mode!=='frame';
     // In a visible unfocused window delivered RAF frames can play normal
     // cues; never replay a burst of old sounds after tab throttling.
     const staleCues=state.hidden||previousHidden||(catchUp&&lastTick!=null&&time-lastTick>backgroundMs*1.35);
     previousBackground=state.background;previousHidden=state.hidden;lastTick=time;catchUpNext=false;
     try{update(time,{hidden:state.hidden,background:state.background,catchUp,staleCues});}finally{schedule();}
   };
   if(mode!=='timer')pending.frame=requestFrame(()=>run('frame'));
   if(mode!=='frame')pending.timer=scheduleTimer(()=>run('timer'),mode==='timer'&&immediate?0:backgroundMs);
 }
 function reconcile(){
   catchUpNext=true;
   if(pending&&pending.mode!==observe().mode)clear();
   schedule(true);
 }
 page.addEventListener('visibilitychange',reconcile);
 events.addEventListener('blur',reconcile);
 events.addEventListener('focus',reconcile);
 events.addEventListener('pageshow',reconcile);
 schedule();
 return ()=>{
   stopped=true;clear();
   page.removeEventListener('visibilitychange',reconcile);
   events.removeEventListener('blur',reconcile);
   events.removeEventListener('focus',reconcile);
   events.removeEventListener('pageshow',reconcile);
 };
}
