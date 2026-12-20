// Empirical golf-turf response. Speeds are m/s; spin is rim speed, positive
// for backspin. See docs/turf-calibration.md for measured reference cases.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const G=9.81;
export const STIMP_RELEASE_SPEED=1.83;
export const stimpDrag=feet=>STIMP_RELEASE_SPEED**2/(2*.3048*feet);
// The previous putting baseline corresponds to a slow ~7 ft green. Keep
// this baseline so slope reads and tap-in timing do not suddenly change.
export const GREEN_STIMP_FEET=STIMP_RELEASE_SPEED**2/(2*.3048*.79);
const turf={
 tee:     {bounce:.24, wetBounce:.29, brake:.40, compression:.20, wetBrake:.17, drag:2.6, skid:.66},
 fairway: {bounce:.29, wetBounce:.25, brake:.265, compression:.12, fastCompression:.18, retain:.23, wetBrake:.20, drag:2.35, skid:.51},
 green:   {bounce:.20, wetBounce:.24, brake:.215, compression:.13, wetBrake:.14, drag:stimpDrag(GREEN_STIMP_FEET), skid:.72},
 rough:   {bounce:.093,wetBounce:.27, brake:.52, compression:.31, retain:.32, wetBrake:.22, drag:4.7, skid:1.05},
 heavy:   {bounce:.043,wetBounce:.32, brake:.64, compression:.44, retain:.24, wetBrake:.24, drag:7.7, skid:1.75},
 sand:    {bounce:.024,wetBounce:.14, brake:.71, compression:.56, retain:.40, wetBrake:.12, drag:10,  skid:2.30},
 gravel:  {bounce:.35, wetBounce:.12, brake:.16, compression:.07, wetBrake:.10, drag:1.55,skid:.25},
};
const get=lie=>turf[lie]??turf.rough;
export const dryRollingResistance=lie=>get(lie).drag;
// Strengthen the grade only on settled fairway roll. Leave flat lies,
// green speed and every impact/bounce unchanged; cap the extra pull on banks.
export function fairwayRollSlopeBoost(lie,ax,az){
 if(lie!=='fairway')return 1;
 const downhill=Math.hypot(ax,az);
 return downhill>0?1+Math.min(1,.45/downhill):1;
}
export function rollingResistance(lie,speed,wet,lofted=false,runProfile=1){
 const s=get(lie),w=clamp(wet,0,1);
 return s.drag*(1+.27*w)+(lofted?(1+.25*w)*s.skid*speed*(1+.065*speed)/runProfile:0);
}
export function shotBackspinRimSpeed(loftClass,effort,command){
 // Typical approach and wedge landing spins are higher than driver spin.
 // Use a fraction of those elite figures for partial swings. These values
 // affect the impact only, not the existing lift/flight or shot preview.
 const rpm={long:2250,mid:4550,short:7400}[loftClass]??4550;
 return (rpm*Math.sqrt(clamp(effort,0,1)) + command*3200)*2*Math.PI*.02135/60;
}
export function turfImpact({lie,normalSpeed,tangentSpeed,backspin=0,wet=0,hop=0,runProfile=1,clippedTee=false}){
 const s=get(lie),v=Math.max(0,tangentSpeed),n=Math.max(0,normalSpeed);
 const w=clamp(wet,0,1), severity=clamp(n/17,0,1.4);
 // The ground yields on a hard landing. Small later contacts lose a
 // larger fraction to the blades and settle without chattering.
 const angle=Math.atan2(n,v)*180/Math.PI;
 const steep=lie==='green'&&hop===0?clamp((angle-53)/12,0,1)*clamp((n-13)/8,0,1):0;
 const fairwaySteep=lie==='fairway'?clamp((angle-55)/15,0,1):0;
 const restitution=s.bounce*(1-.66*steep-.32*fairwaySteep)*(.83+.20*clamp(n/13,0,1)-.13*clamp((n-17)/12,0,1))*(1-s.wetBounce*w);
 const slip=v+backspin;
 const spinBite=(lie==='green'?.30-.066*steep:.28)*clamp(backspin,-7,22);
 const scale=1+s.wetBrake*w;
 const compression=s.compression+(s.fastCompression??0)*clamp((v-23)/9,0,1);
 const absorption=v*(hop?.14*compression:compression)*(1+.12*w);
 // At low normal loads the slip impulse tends to zero; on a wedge it
 // can extinguish forward speed. A signed residual is allowed on more
 // tightly mown turf only when there was enough incoming backspin.
 const angleBrake=lie==='fairway'&&hop===0?clamp((angle-39)*.009,-.11,.16)*clamp((Math.hypot(n,v)-19)/8,0,1):0;
 // Lower-spin iron arrivals deform the tightly cut surface as well as
 // slipping on it. Taper that loss for severe wedges, light pitches and
 // later hops rather than reapplying a full iron impact at every skip.
 const turfYield=lie==='green'&&hop===0
   ?.27*clamp(22-backspin,0,17)*clamp((Math.hypot(n,v)-20)/4,0,1)*clamp((65-angle)/7.5,0,1)
   :0;
 const brake=((s.brake+angleBrake)*n+spinBite*severity+turfYield)*scale/runProfile;
 const friction=clamp(brake,0,Math.abs(slip)*(.78+.14*severity));
 const residual=v-absorption-Math.sign(slip)*friction;
 const drawBack=lie==='green'&&backspin>0&&n>1?Math.min(1.7,.105*backspin)*(1-.83*steep):0;
 let tangent=clamp(residual,s.retain?v*s.retain:-drawBack,v+Math.min(1,.08*Math.max(0,-backspin)));
 if(clippedTee)tangent=clamp(tangent,0,.32*v);
 const rebound=n*restitution;
 const normal=clippedTee||hop>=4||rebound<.43?0:rebound;
 // After a hop the ball is already nearer to rolling; do not reapply the
 // full incoming spin on every subsequent contact.
 const spinAfter=backspin*(hop?.23:.39);
 return {tangent,normal,spinAfter,height:normal*normal/(2*G)};
}
