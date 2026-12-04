const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const contourSteps=[.004,.006,.01,.015,.025,.05,.075,.10,.15,.20,.25,.35,.50,.75,1,1.5,2,3,5];

export function greenElevationRange(pin,height,isGreen,{centre=pin,radius=45}={}){
 let lo=Infinity,hi=-Infinity;
 // Keep the scale fixed during panning and aiming. Short putts use a
 // close-range contour interval to reveal subtle breaks near the cup.
 const step=Math.max(.12,radius/30);
 for(let dz=-radius;dz<=radius;dz+=step)for(let dx=-radius;dx<=radius;dx+=step){
  const x=centre[0]+dx,z=centre[1]+dz;
  if(dx*dx+dz*dz>radius*radius||!isGreen(x,z))continue;
  const y=height(x,z);if(!Number.isFinite(y))continue;
  lo=Math.min(lo,y);hi=Math.max(hi,y);
 }
 if(!Number.isFinite(lo))lo=hi=height(...pin);
 const actual=hi-lo,span=Math.max(radius<=4?.035:.14,actual);
 const interval=contourSteps.find(n=>n>=span/13)??8;
 return {lo,hi,span,interval,datum:lo+interval*.43};
}

export function greenShade(y,{lo,span}){
 return clamp(Math.floor((y-lo)/span*32),0,32);
}

export const greenPalette=Object.freeze(Array.from({length:33},(_,i)=>{
 const f=i/32;
 return 'rgb('+[246-170*f,244-111*f,189-100*f].map(Math.round).join(',')+')';
}));
export const greenPaletteRamp='linear-gradient(to right,'+greenPalette[0]+','+greenPalette[16]+','+greenPalette[32]+')';

// Marching squares with interpolation at edges. For a saddle the bilinear
// sample at the cell's centre chooses which pair of crossings joins.
export function cellContours(points,values,level){
 const cuts=[];
 for(let i=0;i<4;i++){
  const j=(i+1)%4,a=values[i],b=values[j];
  if((a>=level)===(b>=level))continue;
  const t=(level-a)/(b-a),p=points[i],q=points[j];
  cuts.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
 }
 if(cuts.length!==4)return cuts.length===2?[cuts]:[];
 return (values.reduce((sum,y)=>sum+y,0)/4>=level)===(values[0]>=level)
  ? [[cuts[0],cuts[1]],[cuts[2],cuts[3]]]
  : [[cuts[3],cuts[0]],[cuts[1],cuts[2]]];
}

export function drawGreenContours(ctx,w,h,inverse,height,isGreen,{interval,datum=0},fast=false){
 const step=fast?12:7,columns=Math.ceil(w/step)+1,rows=Math.ceil(h/step)+1;
 const grid=Array.from({length:rows},(_,j)=>Array.from({length:columns},(_,i)=>{
  const pixel=[i*step,j*step],pos=inverse(pixel);
  return {pixel,y:height(...pos),in:isGreen(...pos)};
 }));
 const strokes=[[],[]];
 for(let j=1;j<rows;j++)for(let i=1;i<columns;i++){
  const corners=[grid[j-1][i-1],grid[j-1][i],grid[j][i],grid[j][i-1]];
  if(!corners.some(p=>p.in))continue;
  const points=corners.map(p=>p.pixel),values=corners.map(p=>p.y);
  const a=Math.ceil((Math.min(...values)-datum)/interval),b=Math.floor((Math.max(...values)-datum)/interval);
  for(let n=a;n<=Math.min(a+18,b);n++){
   for(const pair of cellContours(points,values,datum+n*interval)){
    const [u,v]=pair;
    if(!isGreen(...inverse([(u[0]+v[0])*.5,(u[1]+v[1])*.5])))continue;
    strokes[(n%4===0)?1:0].push(pair);
   }
  }
 }
 ctx.save();
 for(let major=0;major<2;major++){
  ctx.beginPath();
  for(const [a,b] of strokes[major]){ctx.moveTo(...a);ctx.lineTo(...b);}
  ctx.lineWidth=major?2.16:1.75;ctx.strokeStyle='rgba(246,244,189,.26)';ctx.stroke();
  ctx.lineWidth=major?1.12:.72;ctx.strokeStyle=major?'rgba(23,51,36,.76)':'rgba(32,66,42,.53)';ctx.stroke();
 }
 ctx.restore();
}
