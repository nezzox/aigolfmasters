const TAU=2*Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

// Atmosphere evolves by round time, not by whether the player changes screens.
// Wind components are world-space east and north, just as on the course sketch.
export function weatherAt(seed,seconds){
 const t=Math.max(0,seconds),turn=(seed%365)*.0174533;
 const front=(v)=>.5+.5*Math.sin(v/39+turn);
 const rain=smooth((front(t)-.52)/.43);
 const wet=smooth((front(t-11)-.39)/.55);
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
