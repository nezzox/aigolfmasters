// Adapt to shots actually presented by the game. Neither planner results nor
// interrupted playback are ever eligible input for the announcer.
export function liveMultiplayerStroke(previous,next,{online,paused=false}={}){
 return Boolean(online&&!paused&&previous?.phase==='planning'&&next?.phase==='replay'&&
  previous.code&&previous.code===next.code&&previous.hole===next.hole&&previous.turn===next.turn&&
  previous.prize?.roundId===next.prize?.roundId);
}

export function startStrokeCommentary(audio,lines,details,{eligible=true}={}){
 if(!eligible||!audio.enabled)return null;
 const play=(primary,followup,info,urgent=false)=>{
  try{
   const category=primary==='commentaryLanding'?lines[primary](info.run,info.putter,info.observedTime):lines[primary](info);
   if(category)audio.play(category,{urgent,followups:lines[followup]?.(info)??[]});
  }catch{/* An unavailable optional cue cannot interrupt the round. */}
 };
 let landing=false,closed=false;
 play('commentaryOpening','openingFollowups',details);
 return {
  observe(run,observedTime){
   if(closed||landing||details.putter)return;
   const hit=run.events?.find(e=>e.kind==='impact');
   const moment=run.frames?.[hit?.frame]?.time;
   if(!Number.isFinite(moment)||moment>observedTime)return;
   landing=true; // No retries if this cue was busy or unavailable at contact.
   play('commentaryLanding','landingFollowups',{...details,run,observedTime});
  },
  finish(run,endLie){
   if(closed)return;
   closed=true;
   play('commentaryFinish','finishFollowups',{...details,run,endLie},['water','out','holed'].includes(run.result));
  },
  interrupt(){
   if(closed)return;
   closed=true;try{audio.stop();}catch{}
  },
 };
}
