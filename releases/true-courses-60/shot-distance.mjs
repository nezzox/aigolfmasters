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

// First contact, or the physical stopping point if an interrupted flight
// never touched down. The simulator's end can be a penalty relief point.
export function shotPhysicalPoint(shot,airborne){
 if(!shot)return null;
 if(airborne&&shot.landing&&(!shot.frames||shot.frames.some(frame=>frame.phase==='contact')))return shot.landing;
 const last=shot.frames?.at(-1);
 return last?[last.x,last.z]:shot.end;
}

// Compare the physical stopping position for every shot.
// Never measure the administrative relief position as part of a stroke.
export function shotRecap({from,aim,shot,planned,loft,ring}){
 if(!from||!aim||!shot)return null;
 const end=shotPhysicalPoint(shot,false);
 const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
 if(![from,aim,end].every(valid))return null;
 const airborne=loft>0;
 const actual=shotPhysicalPoint(shot,airborne);
 const validRing=valid(ring?.center)&&Number.isFinite(ring?.radius);
 const expected=validRing?ring.center:shotPhysicalPoint(planned,false);
 if(!valid(actual))return null;
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const carry=airborne?distance(from,actual):null,rollout=distance(actual,end),total=distance(from,end);
 const aimDistance=distance(from,aim);
 let comparison=null;
 if(valid(expected)&&aimDistance>0){
  const ux=(aim[0]-from[0])/aimDistance,uz=(aim[1]-from[1])/aimDistance;
  const dx=end[0]-expected[0],dz=end[1]-expected[1];
  comparison={right:dx*uz-dz*ux,ahead:dx*ux+dz*uz};
 }
 const zone=validRing?distance(end,ring.center)<=ring.radius+1e-8:null;
 return {carry,rollout,total,comparison,airborne,zone,ringRadius:validRing?ring.radius:null};
}
export function shotRecapText(recap){
 if(!recap)return '';
 const m=x=>lastShotLabel(Math.abs(x));
 const distance=recap.airborne?'Carry '+m(recap.carry)+' · Rollout '+m(recap.rollout)+' · Total '+m(recap.total):'Putt '+m(recap.total);
 if(!recap.comparison)return distance;
 const {ahead,right}=recap.comparison,where=[];
 if(Math.abs(ahead)>=.05)where.push(m(ahead)+(ahead>0?' long':' short'));
 if(Math.abs(right)>=.05)where.push(m(right)+(right>0?' right':' left'));
 return distance+' · '+(where.length?where.join(', ')+' vs plan':'On the planned spot')+(recap.zone===null?'':recap.zone?' · Within finish limit':' · Outside finish limit');
}

// Fit in the recap without changing the relation between the marker and
// the boundary. A genuine miss remains outside at any physical scale.
export function recapDiagram({comparison,ringRadius}){
 if(!comparison)return null;
 const {right,ahead}=comparison;
 const scale=19/Math.max(.05,ringRadius??0,Math.hypot(right,ahead));
 return {x:52+right*scale,y:25-ahead*scale,radius:ringRadius===null?null:ringRadius*scale};
}
