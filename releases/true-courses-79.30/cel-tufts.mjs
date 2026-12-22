// Display-only, deterministic clumps of overlapping blades. Choose roots from
// the intrinsic lie map; no clump becomes a physics or camera obstacle.
export const CEL_TUFT=40;
const palette=[[.18,.53,.27],[.26,.62,.27],[.34,.66,.23],[.42,.70,.24],[.24,.57,.30]];
const hash=(x,z,s)=>{let v=Math.imul(x^s,2246822519)^Math.imul(z^s,3266489917);v=Math.imul(v^(v>>>15),668265263);return ((v^(v>>>13))>>>0)/4294967296;};
export function celTufts({tee,pin,height,lie}){
 const tiles=new Map(),step=.76;
 const tileSize=9;
 const limits=[Math.min(tee[0],pin[0])-34,Math.max(tee[0],pin[0])+34,Math.min(tee[1],pin[1])-34,Math.max(tee[1],pin[1])+34];
 const rough=(x,z)=>lie(x,z)==='rough';
 const v=[pin[0]-tee[0],pin[1]-tee[1]],l=v[0]*v[0]+v[1]*v[1]||1;
 for(let j=Math.floor(limits[2]/step);j*step<limits[3];j++)for(let i=Math.floor(limits[0]/step);i*step<limits[1];i++){
  const h=s=>hash(i,j,s),x=(i+.13+h(5)*.74)*step,z=(j+.13+h(17)*.74)*step;
  const u=Math.max(0,Math.min(1,((x-tee[0])*v[0]+(z-tee[1])*v[1])/l));
  if(Math.hypot(x-tee[0]-u*v[0],z-tee[1]-u*v[1])>32||!rough(x,z))continue;
  const scale=.7+h(19)*.60;
  if(![[-.34,0],[.34,0],[0,-.34],[0,.34]].every(([dx,dz])=>rough(x+dx*scale,z+dz*scale)))continue;
  const y=height(x,z);
  if(!Number.isFinite(y))continue;
  const key=Math.floor(x/tileSize)+':'+Math.floor(z/tileSize);
  if(!tiles.has(key))tiles.set(key,{positions:[],normals:[],lo:[x,y,z],hi:[x,y,z]});
  const tile=tiles.get(key),{positions,normals,lo,hi}=tile;
  [x,y,z].forEach((value,i)=>{lo[i]=Math.min(lo[i],value);hi[i]=Math.max(hi[i],value);});
  const tint=palette[Math.floor(h(89)*palette.length)],angle=h(31)*Math.PI*2;
  for(let k=0;k<6;k++){
   const direction=angle+k*2.39,dx=Math.cos(direction),dz=Math.sin(direction);
   const spread=(.045+h(k+41)*.116)*scale,cx=x+dz*spread,cz=z-dx*spread;
   const up=(.19+h(k+51)*.16)*scale,w=(.008+h(k+77)*.012)*scale;
   const bend=Math.min(up*.35,(.035+h(k+71)*.066)*scale),cy=height(cx,cz)-.025;
   const emit=(width,rise)=>{
    const lean=rise*rise*bend;
    positions.push(cx+dx*width+dz*lean,cy+up*rise,cz+dz*width-dx*lean,...tint,CEL_TUFT);
    normals.push(-dz,.46,dx,up*rise);
   };
   emit(-w,0);emit(w,0);emit(w*.68,.55);
   emit(-w,0);emit(w*.68,.55);emit(-w*.68,.55);
   emit(-w*.68,.55);emit(w*.68,.55);emit(0,1);
  }
 }
 let count=0;
 for(const {positions} of tiles.values())count+=positions.length/7;
 const positions=new Float32Array(count*7),normals=new Float32Array(count*4),ranges=[];
 let start=0;
 for(const tile of tiles.values()){
  positions.set(tile.positions,start*7);normals.set(tile.normals,start*4);
  const count=tile.positions.length/7;
  ranges.push({start,count,center:tile.lo.map((v,i)=>(v+tile.hi[i])*.5),half:tile.lo.map((v,i)=>(tile.hi[i]-v)*.5+1.)});
  start+=count;
 }
 return {positions,normals,ranges};
}
