const TAU=2*Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

// A seeded stream of intermittent showers, rather than a sine front that
// rains during every cycle. Sampling is stateless: polling frequency and
// replays do not change the weather a given round clock will see.
const WEATHER_WINDOW=255;
const SHOWER_CHANCE=.40;
function weatherRoll(seed,window,salt){
 let n=(seed|0)^Math.imul(window+1,0x9e3779b1)^Math.imul(salt+1,0x85ebca6b);
 n=Math.imul(n^(n>>>16),0x7feb352d);
 n=Math.imul(n^(n>>>15),0x846ca68b);
 return ((n^(n>>>16))>>>0)/2**32;
}
function precipitation(seed,t){
 const slot=Math.floor(t/WEATHER_WINDOW);
 let rain=0,wet=0;
 for(let i=Math.max(0,slot-1);i<=slot;i++){
  if(weatherRoll(seed,i,0)>SHOWER_CHANCE)continue;
  const age=t-i*WEATHER_WINDOW;
  const starts=28+weatherRoll(seed,i,1)*121;
  const duration=58+weatherRoll(seed,i,2)*41;
  const ends=starts+duration;
  const strength=.76+weatherRoll(seed,i,3)*.24;
  const shower=smooth((age-starts)/14)*(1-smooth((age-ends+19)/19));
  const moisture=smooth((age-starts-7)/28)*(1-smooth((age-ends+4)/47));
  rain=Math.max(rain,strength*shower);
  wet=Math.max(wet,strength*moisture);
 }
 return {rain,wet};
}

// Atmosphere evolves by round time, not by whether the player changes screens.
// Wind components are world-space east and north, just as on the course sketch.
export function weatherAt(seed,seconds){
 const t=Math.max(0,seconds),turn=(seed%365)*.0174533;
 const {rain,wet}=precipitation(seed,t);
 const gust=Math.sin(t/6.4+turn)*.95+Math.sin(t/3.15+turn*2)*.49;
 const speed=clamp(5.1+2.25*Math.sin(t/24+turn)+2.35*rain+gust,2,12);
 const direction=turn+(t/184)+.29*Math.sin(t/28+turn);
 return {side:Math.sin(direction)*speed,tail:Math.cos(direction)*speed,gust,rain,wet};
}

export function windRead({side,tail}){
 const speed=Math.hypot(side,tail);
 const angle=(Math.atan2(side,tail)+TAU)%TAU;
 const sector=Math.round(angle/TAU*8)%8;
 const arrow=['↑','↗','→','↘','↓','↙','←','↖'][sector];
 const direction=['top','top right','right','bottom right','bottom','bottom left','left','top left'][sector];
 return {speed,arrow,direction,angle:angle*180/Math.PI};
}

// Rotate geographic east/north into a hole's local right/forward axes.
export function windOnHole(weather,bearing=0){
 const a=bearing*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
 return {...weather,side:weather.side*c-weather.tail*s,tail:weather.side*s+weather.tail*c};
}

// Sample the evolving atmosphere when a hole begins. A solo checkpoint can
// preserve the original local vector, including the wetness and rain shown
// before closing the page. Invalid or pre-snapshot saves use round time.
export function weatherForHole(seed,elapsedMs,bearing,snapshot){
 if(snapshot&&!Array.isArray(snapshot)&&
    ['side','tail','gust'].every(key=>Number.isFinite(snapshot[key])&&Math.abs(snapshot[key])<=16)&&
    ['rain','wet'].every(key=>Number.isFinite(snapshot[key])&&snapshot[key]>=0&&snapshot[key]<=1)){
   const {side,tail,gust,rain,wet}=snapshot;return {side,tail,gust,rain,wet};
 }
 // Start at a deterministic point in the atmosphere, not before the
 // first possible shower every round. A saved hole still wins above.
 const offset=weatherRoll(seed,0,9)*850;
 return windOnHole(weatherAt(seed,offset+Math.max(0,elapsedMs)/1000),bearing);
}

// Physical and visual weather agree across local play and multiplayer.
export function weatherForVenue(hole,seed,elapsedMs,snapshot){
 if(hole.theme==='mycelium-deep')return {side:0,tail:0,gust:0,rain:0,wet:0};
 if(hole.theme==='hangar'||hole.theme==='tilt-arcade')return {side:0,tail:0,gust:0,rain:0,wet:0};
 const weather=weatherForHole(seed,elapsedMs,hole.bearing,snapshot);
 return ['polar','desert-canyon','ragnarok','zephyr-crown'].includes(hole.theme)?{...weather,rain:0,wet:0}:weather;
}
