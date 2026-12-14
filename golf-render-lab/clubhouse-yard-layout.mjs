const allowed=new Set(['rough','gravel','out']);
const blocked=new Set(['green','fairway','short-grass','tee','sand','water','wetland','building','wood','heath','scrub']);
const footprint={
 Golf_Cart:[.72,1.35],Estate_Car:[1.00,2.38],Yard_Bench:[.40,1.01],
 Flower_Planter:[.48,.57],Bag_Stand:[.44,.70],Wayfinding:[.30,.42],
};
function distanceToBuilding(ring,x,z){
 let hit=false,d=Infinity;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[j],[c,e]=ring[i],dx=c-a,dz=e-b;
  if((b>z)!==(e>z)&&x<a+dx*(z-b)/dz)hit=!hit;
  const u=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
  d=Math.min(d,Math.hypot(x-a-dx*u,z-b-dz*u));
 }
 return hit?0:d;
}

export function yardCanDecorate(hole,plan,lie,x,z){
 return allowed.has(lie(x,z))&&!blocked.has(hole.mappedAt?.(x,z))&&
   (hole.coastDistance?.(x,z)??2)>=.65&&![hole.tee,hole.pin].filter(Boolean).some(p=>Math.hypot(x-p[0],z-p[1])<10)&&
   !plan.some(h=>distanceToBuilding(h.outer,x,z)<.28);
}

export function yardLayout(hole,{plan,sites},ground,lie){
 const used=[],yards=[];
 const byId=new Map(plan.map(b=>[b.id,b]));
 const candidates=sites.slice().sort((a,b)=>Number(b.character==='clubhouse')-Number(a.character==='clubhouse'));
 for(const site of candidates){
  if(yards.length>=3)break;
  const b=byId.get(site.id);
  if(!b||b.character==='outbuilding')continue;
  const [a,c]=[b.outer[b.front],b.outer[(b.front+1)%b.outer.length]];
  const length=Math.hypot(c[0]-a[0],c[1]-a[1]);
  if(length<4)continue;
  const [ux,uz]=[(c[0]-a[0])/length,(c[1]-a[1])/length];
  const sign=Math.sign(b.outer.reduce((sum,[x,z],i)=>{
   const [q,w]=b.outer[(i+1)%b.outer.length];return sum+x*w-z*q;
  },0));
  const [nx,nz]=[uz*sign,-ux*sign],x0=(a[0]+c[0])*.5,z0=(a[1]+c[1])*.5;
  const local=(u,n)=>[x0+ux*u+nx*n,z0+uz*u+nz*n];
  const courtyard=Math.min(8.5,length*.34);
  const items=[];
  function place(kind,spots,right=[nx,nz]){
   const [wx,wz]=footprint[kind],yaw=Math.atan2(-right[1],right[0]),xx=Math.cos(yaw),xz=-Math.sin(yaw);
   const zx=Math.sin(yaw),zz=Math.cos(yaw),rad=Math.hypot(wx,wz);
   for(const [u,n] of spots){
    const [x,z]=local(u,n);
    if(used.some(p=>Math.hypot(x-p.x,z-p.z)<rad+p.rad+.33))continue;
    const points=[...[-1,0,1].flatMap(a=>[-1,0,1].map(b=>[x+a*wx*xx+b*wz*zx,z+a*wx*xz+b*wz*zz]))];
    if(points.some(([x,z])=>!yardCanDecorate(hole,plan,lie,x,z)))continue;
    const y=ground(x,z),dx=(ground(x+.5,z)-ground(x-.5,z)),dz=(ground(x,z+.5)-ground(x,z-.5));
    const maxTilt=kind==='Estate_Car'?.15:kind==='Golf_Cart'?.21:.28;
    if(![y,dx,dz].every(Number.isFinite)||Math.hypot(dx,dz)>maxTilt)continue;
    if(points.some(([X,Z])=>Math.abs(ground(X,Z)-y-(X-x)*dx-(Z-z)*dz)>.18))continue;
    const row={kind,x,y,z,yaw,normal:[-dx,1,-dz],rad,site:site.id};
    used.push(row);items.push(row);break;
   }
  }
  const carSpots=[[courtyard,5.4],[-courtyard,4.7],[courtyard+2.9,7.3],[-courtyard-3,7.1],[courtyard+5.4,9]];
  const cartSpots=[[-courtyard,3.8],[courtyard,3.7],[-courtyard-1.6,6.6],[courtyard+1.6,6],[0,6.6]];
  if(b.character==='clubhouse'||yards.length===0)place('Estate_Car',carSpots);
  place('Golf_Cart',cartSpots);
  place('Bag_Stand',[[-2.2,1.7],[2.5,2.25],[-3.5,3.8]],[ux,uz]);
  place('Yard_Bench',[[courtyard*.60,1.05],[-courtyard*.56,1.2],[1.8,3.1],[-2.3,1.6]],[nx,nz]);
  place('Flower_Planter',[[1.65,1.2],[-1.42,1.2],[3.3,2.1],[-3.6,2.2]]);
  place('Wayfinding',[[0,4.1],[courtyard+1.2,3.2],[-courtyard-1.3,3.4],[2.8,5.1]],[ux,uz]);
  if(items.length>=2)yards.push({site:site.id,wall:[x0,z0],out:[nx,nz],side:[ux,uz],items});
  else used.length-=items.length;
 }
 return yards;
}
