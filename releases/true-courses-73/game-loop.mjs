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
   const run=(source,stamp)=>{
     if(stopped||token!==epoch)return;
     clear(source);
     const state=observe(),time=now(),catchUp=state.background||previousBackground||catchUpNext||mode!=='frame';
     // In a visible unfocused window delivered RAF frames can play normal
     // cues; never replay a burst of old sounds after tab throttling.
     const staleCues=state.hidden||previousHidden||(catchUp&&lastTick!=null&&time-lastTick>backgroundMs*1.35);
     previousBackground=state.background;previousHidden=state.hidden;lastTick=time;catchUpNext=false;
     try{update(time,{hidden:state.hidden,background:state.background,catchUp,staleCues},stamp);}finally{schedule();}
   };
   if(mode!=='timer')pending.frame=requestFrame(stamp=>run('frame',stamp));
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

// A deadline rather than a time-since-last-frame threshold. At 60Hz a
// 40ms threshold paints every *third* refresh (~20Hz), and timing jitter
// pushes frames onto a fourth; a 30Hz deadline aligns to every other refresh.
export function makePresentationPacer(){
 let kind,deadline;
 function due(time,nextKind,urgent=false){
  if(urgent||kind!==nextKind||!Number.isFinite(deadline)){
   kind=nextKind;deadline=time+period(kind);return true;
  }
  const span=period(kind);
  if(!span)return true;
  if(time+.65<deadline)return false;
  deadline+=span*Math.max(1,Math.floor((time+.65-deadline)/span)+1);
  return true;
 }
 function reset(){kind=undefined;deadline=undefined;}
 const period=mode=>mode==='moving'?0:mode==='standing'?1000/30:50;
 return {due,reset};
}
