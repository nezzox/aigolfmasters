/** Temporary bunker-only visual marks. Simulation frames and lie classification
 * are read, never modified. The renderer owns one small buffer per hole. */
export const SAND_TRACE_MATERIAL=33;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const point=f=>f&&Number.isFinite(f.x)&&Number.isFinite(f.z)?[f.x,f.z]:null;
const grounded=f=>f?.phase==='contact'||f?.phase==='roll'||f?.phase==='rest';
const at=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

export function makeSandTraces(lieAt,{maxMarks=240}={}){
 const marks=[];
 let frames=null,id=null,cursor=-1,tail=null;
 function push(mark){
  const limit=Math.max(1,maxMarks);
  if(marks.length>=limit)marks.shift();
  marks.push(mark);
 }
 function track(next){
  const dist=Math.hypot(next[0]-tail[0],next[1]-tail[1]);
  if(dist<.055)return false; // Subpixel creep near rest should not make a black dot.
  const prev=tail;tail=next;
  if(dist>1.8)return false; // A drop, hazard replacement or replay discontinuity.
  const ux=(next[0]-prev[0])/dist,uz=(next[1]-prev[1])/dist;
  const sand=p=>lieAt(...p)==='sand'&&lieAt(p[0]-uz*.03,p[1]+ux*.03)==='sand'&&lieAt(p[0]+uz*.03,p[1]-ux*.03)==='sand';
  const n=Math.max(1,Math.ceil(dist/.12));
  let changed=false,begin=null;
  for(let i=0;i<n;i++){
   const a=at(prev,next,i/n),b=at(prev,next,(i+1)/n),m=at(prev,next,(i+.5)/n);
   if(sand(a)&&sand(m)&&sand(b)){
    if(!begin)begin=a;
    if(i===n-1){push({kind:'trace',a:begin,b});changed=true;}
   }else if(begin){
    push({kind:'trace',a:begin,b:a});begin=null;changed=true;
   }
  }
  return changed;
 }
 return {
  marks,
  reset(){marks.length=0;frames=id=tail=null;cursor=-1;},
  advance(progress){
   if(!Array.isArray(progress?.frames)||!progress.frames.length||!Number.isFinite(progress.index))return false;
   const source=progress.frames,key=progress.startId??source;
   if(key!==id){frames=source;id=key;cursor=-1;tail=null;}
   // A still frame or a backwards seek must not stamp the same line twice.
   const end=clamp(Math.floor(progress.index),-1,frames.length-1);
   if(end<=cursor)return false;
   let changed=false;
   for(let i=cursor+1;i<=end;i++){
    const f=frames[i],next=point(f);
    if(!next||!grounded(f)){tail=null;continue;}
    if(f.phase==='contact'){
     tail=next;
     if(lieAt(...next)==='sand'){
      // Keep splash marks within the sand even if contact is on the lip.
      const fit=[[.068,0],[-.068,0],[0,.068],[0,-.068],[.049,.049],[-.049,.049],[.049,-.049],[-.049,-.049]]
       .every(([dx,dz])=>lieAt(next[0]+dx,next[1]+dz)==='sand');
      if(fit){push({kind:'impact',a:next});changed=true;}
     }
    }else if(tail){if(track(next))changed=true;}
    else tail=next;
   }
   cursor=end;
   return changed;
  }
 };
}

function lerp(a,b,t){return a+(b-a)*t;}
export function sandTraceMesh(marks,ground){
 const data=[];
 const vertex=(x,z,alpha,kind)=>[x,ground(x,z)+.0065,z,alpha,kind,0,SAND_TRACE_MATERIAL];
 const tri=(a,b,c)=>{data.push(...a,...b,...c);};
 const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
 for(const m of marks){
  const [x,z]=m.a;
  if(m.kind==='impact'){
   const middle=vertex(x,z,.92,1),rim=[],lip=[];
   for(let j=0;j<12;j++){
    const t=j*Math.PI/6,dx=Math.cos(t),dz=Math.sin(t);
    const r=.058+.008*Math.sin(t*5+x*.29+z*.687);
    lip.push(vertex(x+dx*r*.58,z+dz*r*.58,.64,1));
    rim.push(vertex(x+dx*r,z+dz*r,0,1));
   }
   for(let j=0;j<12;j++){
    const n=(j+1)%12;
    tri(middle,lip[j],lip[n]);quad(lip[j],rim[j],rim[n],lip[n]);
   }
   continue;
  }
  const dx=m.b[0]-x,dz=m.b[1]-z,len=Math.hypot(dx,dz);
  if(len<.002)continue;
  const width=.028,ux=-dz/len*width,uz=dx/len*width,n=Math.max(1,Math.ceil(len/.15));
  const section=t=>{
   const px=lerp(x,m.b[0],t),pz=lerp(z,m.b[1],t);
   return [vertex(px+ux,pz+uz,0,0),vertex(px,pz,.70,0),vertex(px-ux,pz-uz,0,0)];
  };
  let a=section(0);
  for(let j=1;j<=n;j++){
   const b=section(j/n);
   quad(a[0],a[1],b[1],b[0]);quad(a[1],a[2],b[2],b[1]);a=b;
  }
 }
 return data;
}
