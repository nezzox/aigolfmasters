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

// A finish 9 m from the predicted stop on a 180 m shot is 5% off plan.
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export function shotPhysicalPoint(shot,airborne=false){
 if(!shot)return null;
 if(airborne&&shot.landing&&(!shot.frames||shot.frames.some(frame=>frame.phase==='contact')))return shot.landing;
 const last=shot.frames?.at(-1);
 return last?[last.x,last.z]:shot.end;
}
export function shotFinishStats(from,shot,planned,aim){
 const actual=shotPhysicalPoint(shot);
 if(!point(from)||!point(actual))return null;
 const meters=shotDistanceMeters(from,shot),predicted=shotPhysicalPoint(planned);
 const expected=point(predicted)?predicted:aim;
 const plannedLength=point(expected)?Math.hypot(expected[0]-from[0],expected[1]-from[1]):0;
 const deviation=plannedLength>=.01
  ?100*Math.hypot(actual[0]-expected[0],actual[1]-expected[1])/plannedLength
  :null;
 return {meters,deviation:Number.isFinite(deviation)?deviation:null};
}
