// Display the horizontal start-to-finish distance, not accumulated travel.
// For penalties, the ball's last simulated point is separate from relief.
export function shotDistanceMeters(from,shot){
 const last=shot?.frames?.at(-1),end=last?[last.x,last.z]:shot?.end;
 if(!from||!end||![from[0],from[1],end[0],end[1]].every(Number.isFinite))return null;
 return Math.hypot(end[0]-from[0],end[1]-from[1]);
}
export function shotDistanceNotice({lie,from,shot,loft}){
 const label={tee:'Tee shot',fairway:'Fairway shot',rough:'Rough shot',heavy:'Heavy rough shot'}[lie];
 if(!label||!(loft>0))return null;
 const meters=shotDistanceMeters(from,shot);
 return meters===null?null:{label,meters:Math.round(meters)};
}
export function lastShotLabel(meters){
 return !Number.isFinite(meters)||meters<0?'—':(meters<10?meters.toFixed(1):Math.round(meters))+' m';
}
