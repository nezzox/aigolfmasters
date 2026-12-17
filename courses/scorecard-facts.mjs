/** Factual game-scorecard corrections, separate from the ODbL map database.
 * Routes, tee positions, terrain elevations and yardage are unchanged. */
const shinnecock='https://www.usopen.com/2026/articles/fast-facts-for-2026-us-open-shinnecock.html';
const royalMelbourne='https://www.royalmelbourne.com.au/courses/the-west-course/';
const ailsa='https://www.turnberry.co.uk/ailsa-golf-course-scotland';

export function scorecardFacts(id,{number,name}){
 if(id==='ullna')return {scorecardMeters:[487,311,145,432,194,334,349,360,324,401,143,521,546,368,387,175,387,372][number-1]};
 if(id==='ulriksdal')return {scorecardMeters:[235,110,254,296,105,135,75,150,125][number-1]};
 if(id==='shinnecock'&&number===12)return {par:4,parSource:shinnecock};
 if(id==='royal-melbourne'&&(number===4||number===12))return {par:5,parSource:royalMelbourne};
 if(id==='turnberry'){
  // Map route labels spelled the venue "Alisa". Keep the small, factual
  // course label and hole number; do not copy the guide or move a tee.
  const label=/^Alisa \d+$/.test(name??'')?{name:`Ailsa ${number}`,nameSource:ailsa}:{};
  return number===5?{...label,par:5,parSource:ailsa}:label;
 }
 return {};
}
