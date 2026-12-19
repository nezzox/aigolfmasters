// Fixed strike-error draws shared by solo play, the server and the preview.
// A live shot selects exactly one draw. Enumerating all of them gives a
// genuine bound even if slopes, trees or hazards make outcomes non-linear.
export const SHOT_OUTCOME_COUNT=96;
function mix(n){
 n=Math.imul(n^(n>>>16),0x85ebca6b);
 n=Math.imul(n^(n>>>13),0xc2b2ae35);
 return (n^(n>>>16))>>>0;
}
const draws=Array.from({length:SHOT_OUTCOME_COUNT},(_,i)=>(mix((0x4535ab21+Math.imul(i+1,0x9e3779b9))|0)>>>2)+1);
export function shotNoiseSeed(seed,index){
 if(Number.isInteger(index)&&index>=0&&index<draws.length)return draws[index];
 if(!seed)return 0; // The blue marker uses the nominal, no-miss swing.
 return draws[mix((Number(seed)|0)^0x69e2af4d)%draws.length];
}
