// Display the horizontal start-to-finish distance, not accumulated travel.
// For penalties, the ball's last simulated point is separate from relief.
export function shotDistanceNotice({lie,from,shot,loft}){
 if((lie!=='tee'&&lie!=='fairway')||!(loft>0))return null;
 const last=shot?.frames?.at(-1),end=last?[last.x,last.z]:shot?.end;
 if(!from||!end||![from[0],from[1],end[0],end[1]].every(Number.isFinite))return null;
 return {label:lie==='tee'?'Tee shot':'Fairway shot',meters:Math.round(Math.hypot(end[0]-from[0],end[1]-from[1]))};
}
