export const helmetNames=['Pilot','Blade','Crown','Scout','Prow','Halo','Dome','Wraith','Cowl','Aero'];
export const faceNames=['Friendly','Focused','Playful','Surprised','Calm'];
// Keep the four-part profile format so old careers and room snapshots
// still load. The tens digit of the former head model is the face mood.
export const fixedRobotModels=Object.freeze([8,17,3,11]);
export function robotFaceMood(model){
 return Number.isInteger(model)&&model>=0&&model<50?Math.floor(model/10):0;
}
export function robotFaceModel(mood){
 return fixedRobotModels[0]+10*(Number.isInteger(mood)&&mood>=0&&mood<faceNames.length?mood:0);
}
export function normalizeRobotParts(parts){
 return fixedRobotModels.map((model,i)=>({model:i===0?robotFaceModel(robotFaceMood(parts[0]?.model)):model,color:parts[i]?.color}));
}
const tints=[
 [.20,.89,1], [.39,.73,1], [.53,1,.85], [.97,.72,.34], [.73,.59,1],
 [.33,.87,1], [.72,.88,1], [.96,.57,.79], [.20,.90,1], [.70,1,.72],
];
export function headModelLabel(id){
 return helmetNames[id%10]+' / '+faceNames[Math.floor(id/10)];
}

// Each stroke is a pair of rows in screen space, ready to project onto the
// same curved glass used by the shell. Nothing floats in front of the visor.
const strip=(n,point)=>Array.from({length:n+1},(_,i)=>point(i/n));
const ribbon=(x,y,n=14)=>strip(n,t=>{
 const px=x[0]+(x[1]-x[0])*t,v=2*t-1;
 const [center,half]=y(v);
 return [[px,center-half],[px,center+half]];
});
const cache=new Map();
export function screenFace(id){
 if(cache.has(id))return cache.get(id);
 const shape=id%10,mood=Math.floor(id/10),color=tints[shape],strokes=[];
 const spread=[.30,.35,.29,.34,.32,.38,.31,.29,.33,.32][shape];
 for(const sign of [-1,1]){
  const cx=sign*spread,wide=[.145,.178,.137,.157,.142,.156,.135,.138,.166,.151][shape];
  const eye=(rx,fn)=>strokes.push(ribbon([cx-rx,cx+rx],fn));
  if(mood===2&&sign===1){
   eye(wide,v=>[.22+.106*(1-v*v),.036*Math.sqrt(1-v*v)]);
  }else if(mood===4){
   eye(wide,v=>[.23+.065*(1-v*v),.035*Math.sqrt(1-v*v)]);
  }else{
   const h=mood===3?.190:mood===1?.091:.149;
   eye(wide,v=>[.20+(mood===1?sign*v*.065:0),h*(1-v**4)**.55]);
  }
  if(mood!==4)eye(wide*1.03,v=>[.45+.063*(1-v*v)+(mood===1?sign*v*.080:0),.019*Math.sqrt(1-v*v)]);
 }
 const width=mood===3?.098:mood===1?.153:mood===2?.208:.19;
 strokes.push(ribbon([-width,width],v=>{
  const end=Math.sqrt(1-v*v);
  if(mood===3)return [-.315,.138*end];
  if(mood===1)return [-.285+.032*v,.035*end];
  if(mood===2)return [-.32+.155*v*v+.035*v,.060*end];
  return [-.32+(mood===4?.090:.155)*v*v,.037*end];
 }));
 const face={color,strokes};
 cache.set(id,face);
 return face;
}
