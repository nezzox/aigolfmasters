/** Rendering only: semantic coverage follows the lie map, not the height grid.
 * Coordinates are local X/Z metres with texels sampled at their centres. */
export function turfAtlasLayout([west,east,south,north]){
 const margin=20, x0=west-margin,z0=south-margin,dx=east-west+2*margin,dz=north-south+2*margin;
 const scale=Math.min(4.5,2048/Math.max(dx,dz));
 return {width:Math.ceil(dx*scale),height:Math.ceil(dz*scale),bounds:[x0,z0,dx,dz]};
}

// Exclusive classes share an RGB atlas. Water keeps its three-channel
// encoding for the existing wet-bank material in the renderer.
export const turfPaintColor=kind=>kind==='green'?'#ff0000':kind==='sand'?'#00ff00':
 kind==='tee'||kind==='fairway'||kind==='short-grass'?'#0000ff':kind==='water'?'#ffffff':'#000000';

export function sampleTurfClasses({width,height,bounds},classify){
 const [x0,z0,dx,dz]=bounds,data=new Uint8Array(width*height*4);
 for(let j=0,i=0;j<height;j++){
  const z=z0+(j+.5)*dz/height;
  for(let k=0;k<width;k++,i+=4){
   const kind=classify(x0+(k+.5)*dx/width,z);
   if(kind==='green')data[i]=255;
   else if(kind==='tee'||kind==='fairway')data[i+2]=255;
   else if(kind==='sand')data[i+1]=255;
   else if(kind==='water')data[i]=data[i+1]=data[i+2]=255;
  }
 }
 return data;
}

// Survey vegetation classes that resolve to the existing Heavy Rough lie.
export const heavyRoughPaintColor=kind=>['heavy','wetland','heath','scrub','wood'].includes(kind)?'#fff':'#000';

export function sampleHeavyRoughMask({width,height,bounds},classify){
 const [x0,z0,dx,dz]=bounds,data=new Uint8Array(width*height);
 for(let j=0,i=0;j<height;j++){
  const z=z0+(j+.5)*dz/height;
  for(let k=0;k<width;k++,i++)if(classify(x0+(k+.5)*dx/width,z)==='heavy')data[i]=255;
 }
 return data;
}

/** Add a narrow intermediate cut, outward from (never part of) the green's
 * lie. Only boundary texels stamp an apron, with true metric X/Z costs. */
export function markGreenCollar(data,{width,height,bounds},metres=.70){
 const dx=bounds[2]/width,dz=bounds[3]/height,half=Math.min(dx,dz)*.5;
 const xSpan=Math.ceil((metres+half)/dx),zSpan=Math.ceil((metres+half)/dz),offsets=[];
 const row=width*4;
 for(let z=-zSpan;z<=zSpan;z++)for(let x=-xSpan;x<=xSpan;x++){
  const opacity=Math.round(255*Math.max(0,Math.min(1,(metres+half-Math.hypot(x*dx,z*dz))/(2*half))));
  if(opacity>0&&(x||z))offsets.push([x,z,opacity]);
 }
 for(let k=3;k<data.length;k+=4)data[k]=0;
 const isGreen=k=>data[k]-data[k+1]>127&&data[k]-data[k+2]>127;
 for(let z=0,k=0;z<height;z++)for(let x=0;x<width;x++,k+=4){
  if(!isGreen(k))continue;
  data[k+3]=255;
  if(x>0&&x+1<width&&z>0&&z+1<height&&isGreen(k-4)&&isGreen(k+4)&&isGreen(k-row)&&isGreen(k+row)&&
    isGreen(k-row-4)&&isGreen(k-row+4)&&isGreen(k+row-4)&&isGreen(k+row+4))continue;
  for(const [ox,oz,opacity] of offsets){
   if(x+ox<0||x+ox>=width||z+oz<0||z+oz>=height)continue;
   const dest=k+ox*4+oz*row;
   if(data[dest+1]===0&&opacity>data[dest+3])data[dest+3]=opacity;
  }
 }
 return data;
}
