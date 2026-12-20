/** Visual first cut. Never changes the course's lie or its ball interaction. */
export const FIRST_CUT_WIDTH=.96;
const isRough=lie=>lie==='rough'||lie==='heavy';
const compass=Array.from({length:8},(_,i)=>[
 Math.cos(i*Math.PI/4)*FIRST_CUT_WIDTH,Math.sin(i*Math.PI/4)*FIRST_CUT_WIDTH,
]);
export function firstCutAt(lieAt,x,z,lie=lieAt(x,z)){
 return isRough(lie)&&compass.some(([dx,dz])=>lieAt(x+dx,z+dz)==='fairway');
}
/** Stamp the narrow apron out from fairway boundaries in metric coordinates. */
export function paintFirstCut(raw,{width,height,bounds:[x0,z0,spanX,spanZ]},lieAt){
 const dx=spanX/width,dz=spanZ/height,half=Math.min(dx,dz)*.5;
 const sx=Math.ceil((FIRST_CUT_WIDTH+half)/dx),sz=Math.ceil((FIRST_CUT_WIDTH+half)/dz),offsets=[];
 const mask=new Uint8Array(width*height),checked=new Uint8Array(width*height);
 for(let j=-sz;j<=sz;j++)for(let i=-sx;i<=sx;i++){
  const opacity=Math.round(255*Math.max(0,Math.min(1,(FIRST_CUT_WIDTH+half-Math.hypot(i*dx,j*dz))/(2*half))));
  if(opacity&&(i||j))offsets.push([i,j,opacity]);
 }
 const fair=i=>raw[4*i]>127;
 for(let z=0,k=0;z<height;z++)for(let x=0;x<width;x++,k++){
  if(!fair(k))continue;
  if(x>0&&z>0&&x+1<width&&z+1<height&&fair(k-1)&&fair(k+1)&&fair(k-width)&&fair(k+width))continue;
  for(const [i,j,opacity] of offsets){
   const u=x+i,v=z+j,at=k+j*width+i;
   if(u<0||u>=width||v<0||v>=height||fair(at)||mask[at]>=opacity)continue;
   if(!checked[at])checked[at]=isRough(lieAt(x0+(u+.5)*dx,z0+(v+.5)*dz))?1:2;
   if(checked[at]===1)mask[at]=opacity;
  }
 }
 return mask;
}
