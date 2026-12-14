import * as T from 'three';

const sandAt=(x,z,lie)=>lie(x,z)==='sand';
const shapeFor=hole=>{
 if(hole.scenery)return hole.scenery().polygons.filter(p=>p.kind==='sand').map(p=>p.outline);
 return (hole.bunkers??[]).filter(b=>Array.isArray(b)&&b.length>=4&&b.slice(0,4).every(Number.isFinite))
  .map(([x,z,a,b])=>Array.from({length:48},(_,i)=>[x+a*Math.cos(i/48*Math.PI*2),z+b*Math.sin(i/48*Math.PI*2)]));
};

export function installBunkerBanks(scene,hole,ground,lie,env){
 const points=[],indices=[],rgb=[];
 const {sand,rough}=env;
 const earth=new T.Color(sand[0]*.37,sand[1]*.32,sand[2]*.24);
 const sod=new T.Color(rough[0]*.41,rough[1]*.54,rough[2]*.29),tone=new T.Color();
 let sections=0;
 for(const ring of shapeFor(hole)){
  for(let i=0;i<ring.length;i++){
   const [x,z]=ring[i],[X,Z]=ring[(i+1)%ring.length],dx=X-x,dz=Z-z,length=Math.hypot(dx,dz);
   if(length<.025||length>70)continue;
   const n=Math.max(1,Math.ceil(length/.37));
   for(let j=0;j<n;j++){
    const a=j/n,b=(j+1)/n,c=(a+b)*.5,px=x+dx*c,pz=z+dz*c;
    let u=dz/length,v=-dx/length;
    const k=.38;
    if(sandAt(px-u*k,pz-v*k,lie)===sandAt(px+u*k,pz+v*k,lie)) continue;
    if(!sandAt(px+u*k,pz+v*k,lie)){u=-u;v=-v;}
    const rise=ground(px-u*.38,pz-v*.38)-ground(px+u*.36,pz+v*.36);
    if(rise<.032)continue;
    const lip=T.MathUtils.clamp(rise*.36,.017,.106);
    const start=points.length/3;
    for(const f of [a,b]){
     const xx=x+dx*f, zz=z+dz*f;
     const noise=.57+.28*Math.sin(xx*5.45+zz*3.48)+.11*Math.sin(xx*17.24-zz*10.51);
     for(const [offset,lift,t] of [[-.19,.005,1],[-.046,lip*.6,.96],[.069,lip*.40,.37],[.23,-.025,0]]){
      const U=xx+u*(offset+noise*.034),V=zz+v*(offset+noise*.034);
      points.push(U,ground(U,V)+lift,V);
      tone.copy(earth).lerp(sod,t).multiplyScalar(.82+noise*.32);rgb.push(tone.r,tone.g,tone.b);
     }
    }
    for(let strip=0;strip<3;strip++){
     const w=start+strip;
     indices.push(w,w+4,w+1,w+1,w+4,w+5);
    }
    sections++;
   }
  }
 }
 if(!sections)return 0;
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(indices);g.computeVertexNormals();
 const lip=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96}));
 lip.name='Rooted trim on the surveyed bunker bank';
 lip.receiveShadow=true;scene.add(lip);
 return sections;
}
