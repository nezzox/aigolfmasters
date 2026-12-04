const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const tau=2*Math.PI;
export const FLAG_COLUMNS=22,FLAG_ROWS=6;
const width=.85,drop=.43,stride=FLAG_ROWS+1;

// A replay knows where the ball will go. Start lifting just before it
// enters the low space around the cup, even for a fast approach.
const approachRadius=.85,approachHeight=.40;
export function flagApproachTime(frames,[cx,cz],cupY){
 const limit=cupY+approachHeight;
 for(let i=0;i<frames.length;i++){
  const a=frames[i],b=frames[i+1]??a;
  const x=a.x-cx,z=a.z-cz,dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
  let start=0,end=1;
  if(dy>0)end=Math.min(end,(limit-a.y)/dy);
  else if(dy<0)start=Math.max(start,(limit-a.y)/dy);
  else if(a.y>limit)continue;
  if(start>end)continue;
  const A=dx*dx+dz*dz,B=x*dx+z*dz,C=x*x+z*z-approachRadius*approachRadius;
  if(A>0){
   const discriminant=B*B-A*C;
   if(discriminant<0)continue;
   const root=Math.sqrt(discriminant);
   start=Math.max(start,(-B-root)/A);end=Math.min(end,(-B+root)/A);
   if(start>end)continue;
  }else if(C>0)continue;
  const t=a.time??i,u=b.time??Math.min(i+1,frames.length-1);
  return t+(u-t)*start;
 }
 return Infinity;
}
export function flagLiftProgress(time,approach,lead){
 if(!Number.isFinite(approach))return 0;
 const t=clamp(1+(time-approach)/lead,0,1);
 return t*t*(3-2*t);
}

// Gusts change the phase rate, not the timestamp. A changing wind cannot
// jump the flag hundreds of cycles midway through a frame.
export function stepFlagWind(state,windX,windZ,clock){
 const dt=Number.isFinite(state.clock)?clamp((clock-state.clock)/1000,0,.12):0;
 state.clock=clock;
 windX=Number.isFinite(windX)?windX:0;windZ=Number.isFinite(windZ)?windZ:0;
 const wind=Math.hypot(windX,windZ),amount=wind/(wind+3.8);
 const direction=wind>.10?Math.atan2(windZ,windX):(state.direction??0);
 state.amount=state.amount==null?amount:state.amount+(amount-state.amount)*-Math.expm1(-dt*3);
 const delta=direction-(state.direction??direction);
 state.direction=(state.direction??direction)+Math.atan2(Math.sin(delta),Math.cos(delta))*-Math.expm1(-dt*2.7);
 state.phase=((state.phase??0)+dt*(2.15+4.4*state.amount))%tau;
 return state;
}
export function flagCloth({x,y,z,amount,direction,phase},points=new Float32Array((FLAG_COLUMNS+1)*stride*3),normals=new Float32Array(points.length)){
 let ax=x,ay=y,az=z;
 const co=Math.cos(direction),si=Math.sin(direction);
 for(let i=0;i<=FLAG_COLUMNS;i++){
  const u=i/FLAG_COLUMNS;
  if(i){
   const q=(i-.5)/FLAG_COLUMNS,flap=phase-6.75*q;
   // Integrate an inextensible upper seam, instead of scaling a rigid
   // rectangle. In a lull, the loose end drops under its own weight.
   const turn=direction+q*((.63+.18*amount)*Math.sin(flap)+.17*Math.sin(2*phase-13.1*q+.7));
   const pitch=-(.94-.94*amount)*(.10+.88*q)+q*(.17+.08*amount)*Math.sin(flap+.95);
   const length=width/FLAG_COLUMNS,reach=length*Math.cos(pitch);
   ax+=reach*Math.cos(turn);az+=reach*Math.sin(turn);ay+=length*Math.sin(pitch);
  }
  for(let j=0;j<=FLAG_ROWS;j++){
   const v=j/FLAG_ROWS,k=(i*stride+j)*3;
   const flare=u*v*((.07+.075*amount)*Math.sin(phase-7.9*u+1.6*v)+.031*Math.sin(2*phase-12*u-3.1*v));
   const fold=u*v*(1-v)*(.07*Math.sin(phase-9*u+v*3.8));
   points[k]=ax-si*flare+co*fold;
   points[k+1]=ay-v*drop+u*v*(.071+(.052+.04*amount)*Math.sin(phase-6.1*u+1.8*v));
   points[k+2]=az+co*flare+si*fold;
  }
 }
 for(let i=0;i<=FLAG_COLUMNS;i++)for(let j=0;j<=FLAG_ROWS;j++){
  const a=(Math.max(0,i-1)*stride+j)*3,b=(Math.min(FLAG_COLUMNS,i+1)*stride+j)*3;
  const c=(i*stride+Math.max(0,j-1))*3,d=(i*stride+Math.min(FLAG_ROWS,j+1))*3;
  const ux=points[b]-points[a],uy=points[b+1]-points[a+1],uz=points[b+2]-points[a+2];
  const vx=points[d]-points[c],vy=points[d+1]-points[c+1],vz=points[d+2]-points[c+2];
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,scale=1/(Math.hypot(nx,ny,nz)||1),k=(i*stride+j)*3;
  normals[k]=nx*scale;normals[k+1]=ny*scale;normals[k+2]=nz*scale;
 }
 return {points,normals};
}
export function makeFlagClothMesh(material){
 const grid=flagCloth({x:0,y:0,z:0,amount:0,direction:0,phase:0});
 const vertexCount=FLAG_COLUMNS*FLAG_ROWS*6,pos=new Float32Array(vertexCount*7),normal=new Float32Array(vertexCount*4);
 const indices=new Uint16Array(vertexCount);
 for(let i=0,k=0;i<FLAG_COLUMNS;i++)for(let j=0;j<FLAG_ROWS;j++){
  const a=i*stride+j,b=a+stride;
  indices[k++]=a;indices[k++]=b;indices[k++]=b+1;indices[k++]=a;indices[k++]=b+1;indices[k++]=a+1;
 }
 function update(shape,color){
  flagCloth(shape,grid.points,grid.normals);
  for(let k=0;k<indices.length;k++){
   const index=indices[k],g=index*3,p=k*7,n=k*4;
   pos[p]=grid.points[g];pos[p+1]=grid.points[g+1];pos[p+2]=grid.points[g+2];
   const hem=(index%stride===FLAG_ROWS||Math.floor(index/stride)===FLAG_COLUMNS)?.95:1;
   pos[p+3]=color[0]*hem;pos[p+4]=color[1]*hem;pos[p+5]=color[2]*hem;pos[p+6]=material;
   normal[n]=grid.normals[g];normal[n+1]=grid.normals[g+1];normal[n+2]=grid.normals[g+2];
  }
 }
 return {pos,normal,update};
}
