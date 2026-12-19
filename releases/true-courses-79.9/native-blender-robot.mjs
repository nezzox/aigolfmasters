/** GPU-only rigid Blender shells; original robot3d owns all gameplay poses and contact geometry. */
export const BLENDER_ROBOT_MODEL=new URL('../../golf-render-lab/assets/links-golfer-joint-fit.glb',import.meta.url);
export const hasLinksRobotTrim=courseId=>['prestwick','royal-county-down','turnberry-ailsa','pebble-beach'].includes(courseId);
const group={torso:2,pelvis:2,upper_arm:1,forearm:1,thigh:3,shin:3};
const axes={up:[0,1,0],front:[0,0,1]};
const minus=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,n)=>a.map(v=>v*n);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), len=a=>Math.hypot(...a);
const unit=(a,or=axes.up)=>len(a)>1e-6?mul(a,1/len(a)):or;
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const reject=(a,b)=>minus(a,mul(b,dot(a,b)));
const basis=(up,hint,fallback=axes.front)=>{
 const y=unit(up),first=reject(hint,y),z=unit(len(first)>.03?first:reject(fallback,y),[1,0,0]);
 return [unit(cross(y,z)),y,z];
};
const rgb=(c)=>c.map(x=>Math.max(0,x)**(1/2.2));
const warmIvory=[.96,.93,.87];
const materials=new Map([
 ['Anodized hardware',23],['Brushed titanium',23],['Ceramic recessed seal',22],
 ['Graphite joint elastomer',22],['Ivory powder coat',21],['Satin ceramic joint cap',21],
 ['Braided harness sheath',22],
]);

function frame(name,p){
 if(name==='torso')return [p.chest,basis(p.torsoUp,p.torsoFront),1];
 if(name==='pelvis')return [p.hip,basis(p.pelvisUp,p.hipFront),1];
 const [part,side]=name.split('.'),i=side==='R'?0:1,a=p.arms[i],leg=p.legs[i];
 const origin={upper_arm:a.shoulder,forearm:a.elbow,thigh:leg.hip,shin:leg.knee}[part];
 const end={upper_arm:a.elbow,forearm:a.wrist,thigh:leg.knee,shin:leg.ankle}[part];
 const guide=part==='upper_arm'?a.skinRoll?.upper:part==='forearm'?a.skinRoll?.fore:null;
 const forward=part==='thigh'||part==='shin'?p.hipFront:p.torsoFront;
 const delta=minus(end,origin);
 return [origin,basis(delta,guide??forward,p.torsoSide),len(delta)];
}

/** For moving links, keep both endpoints on the unchanged animated joints. */
export function armorTransform(name,pose,rest,output=new Float32Array(16)){
 const [origin,now,length]=frame(name,pose);
 const scale=rest?length/rest.length:1;
 const columns=rest?[0,1,2].map(j=>[0,1,2].map(i=>now[0][i]*rest.axes[0][j]+now[1][i]*rest.axes[1][j]*scale+now[2][i]*rest.axes[2][j])):now;
 output.set([...columns[0],0,...columns[1],0,...columns[2],0,...origin,1]);
 return output;
}
export function armorRest(source,target){
 const delta=minus(target,source);
 return {axes:basis(delta,axes.front,[1,0,0]),length:len(delta)};
}

const armorNames=['torso','pelvis',...['L','R'].flatMap(s=>['upper_arm','forearm','thigh','shin'].map(k=>k+'.'+s))];
const children={upper_arm:'forearm',forearm:'hand',thigh:'shin',shin:'boot'};
const named=(root,name)=>root.getObjectByName(name)??root.getObjectByName(name.replaceAll('.',''));

function textureFrom(gl,image){
 const active=gl.getParameter(gl.ACTIVE_TEXTURE),original=gl.getParameter(gl.TEXTURE_BINDING_2D);
 const tex=gl.createTexture();
 try{
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
  gl.generateMipmap(gl.TEXTURE_2D);
 }finally{gl.bindTexture(gl.TEXTURE_2D,original);gl.activeTexture(active);}
 return tex;
}

function buffers(gl,entries){
 const count=entries.reduce((sum,e)=>sum+e.mesh.geometry.attributes.position.count,0);
 const indexCount=entries.reduce((sum,e)=>sum+e.mesh.geometry.index.count,0);
 const data=new Float32Array(count*8),indices=new Uint32Array(indexCount);
 let vertex=0,idx=0;
 for(const entry of entries){
  const {mesh}=entry,{attributes,index}=mesh.geometry,m=mesh.matrix.elements;
  const P=attributes.position,N=attributes.normal,U=attributes.uv;
  for(let i=0;i<P.count;i++){
   const x=P.getX(i),y=P.getY(i),z=P.getZ(i),nx=N.getX(i),ny=N.getY(i),nz=N.getZ(i),k=(vertex+i)*8;
   data[k]=m[0]*x+m[4]*y+m[8]*z+m[12];data[k+1]=m[1]*x+m[5]*y+m[9]*z+m[13];data[k+2]=m[2]*x+m[6]*y+m[10]*z+m[14];
   data[k+3]=m[0]*nx+m[4]*ny+m[8]*nz;data[k+4]=m[1]*nx+m[5]*ny+m[9]*nz;data[k+5]=m[2]*nx+m[6]*ny+m[10]*nz;
   data[k+6]=U?.getX(i)??0;data[k+7]=U?.getY(i)??0;
  }
  entry.offset=idx*4;entry.count=index.count;
  for(let i=0;i<index.count;i++)indices[idx+i]=index.getX(i)+vertex;
  vertex+=P.count;idx+=index.count;
 }
 const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
 for(const [loc,size,offset] of [[0,3,0],[3,3,12],[5,2,24]]){
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,32,offset);
 }
 gl.bindVertexArray(null);
 return vao;
}

export async function makeBlenderArmor(gl,{scene,depth,stoneTexture}){
 const {loadCompressedGlb}=await import('../../golf-render-lab/dryland.mjs');
 const {scene:asset}=await loadCompressedGlb(BLENDER_ROBOT_MODEL);
 const root=named(asset,'LINKS_GOLFER');
 if(!root)throw new Error('Blender robot asset is missing its rig');
 const entries=[];
 const parts=armorNames.map(name=>{
  const pivot=named(root,name);
  if(!pivot)throw new Error('Blender robot asset is missing '+name);
  const [type,side]=name.split('.');
  const target=children[type]?named(root,children[type]+'.'+side):null;
  const owned=pivot.children.map(mesh=>{
   const mat=mesh.material,kind=materials.get(mat?.name);
   if(!kind||!mesh.geometry?.index||!mesh.geometry.attributes.normal)throw new Error('Unexpected mesh/material on Blender robot '+name);
   mesh.updateMatrix();
   const base=mat.name==='Ivory powder coat'?warmIvory:rgb(mat.color.toArray());
   const textured=mat.name==='Ivory powder coat'&&Boolean(mat.map?.image&&mesh.geometry.attributes.uv);
   const item={mesh,kind,base,textured};
   entries.push(item);
   return item;
  });
  const matrix=new Float32Array(16),rest=target?armorRest(pivot.position.toArray(),target.position.toArray()):null;
  return {name,matrix,normal:new Float32Array(9),rest,group:group[type],owned};
 });
 const powderImage=entries.find(x=>x.textured)?.mesh.material.map.image;
 if(!powderImage)throw new Error('Blender robot is missing its ceramic texture');
 const tex=textureFrom(gl,powderImage),vao=buffers(gl,entries);
 const sceneLoc=Object.fromEntries(['armorPass','armorModel','armorNormal','armorPigment','armorHasMap'].map(k=>[k,gl.getUniformLocation(scene,k)]));
 const depthLoc=depth&&Object.fromEntries(['armorPass','armorModel'].map(k=>[k,gl.getUniformLocation(depth,k)]));
 let paints;
 function update(pose,colors){
  paints=colors;
  for(const p of parts){
   armorTransform(p.name,pose,p.rest,p.matrix);
   // Columns of the cofactor matrix, equivalent to inverse-transpose
   // up to a shared scalar which the fragment shader normalizes away.
   const a=p.matrix.subarray(0,3),b=p.matrix.subarray(4,7),c=p.matrix.subarray(8,11);
   p.normal.set([...cross(b,c),...cross(c,a),...cross(a,b)]);
  }
 }
 function draw(shadow){
  if(!paints)return;
  const loc=shadow?depthLoc:sceneLoc;
  gl.uniform1i(loc.armorPass,1);gl.bindVertexArray(vao);
  if(!shadow){
   gl.activeTexture(gl.TEXTURE2);
   gl.bindTexture(gl.TEXTURE_2D,tex); // Reuse stoneMap only during the armor pass.
  }
  for(const part of parts){
   gl.uniformMatrix4fv(loc.armorModel,false,part.matrix);
   if(shadow){
    // Each pivot owns a contiguous range in the index buffer. All of its
    // opaque material regions can cast a silhouette in one draw.
    const first=part.owned[0].offset,last=part.owned.at(-1);
    gl.vertexAttrib1f(2,23);
    gl.drawElements(gl.TRIANGLES,(last.offset-first)/4+last.count,gl.UNSIGNED_INT,first);
    continue;
   }
   gl.uniformMatrix3fv(loc.armorNormal,false,part.normal);
   for(const e of part.owned){
    const paint=paints[part.group];
    const base=e.textured?paint:e.kind===21?e.base.map((v,i)=>v*(paint[i]*.29+.71)):e.base;
    gl.vertexAttrib1f(2,e.kind);
    gl.uniform3fv(loc.armorPigment,base);
    gl.uniform1i(loc.armorHasMap,Number(e.textured));
    gl.drawElements(gl.TRIANGLES,e.count,gl.UNSIGNED_INT,e.offset);
   }
  }
  gl.uniform1i(loc.armorPass,0);
  if(!shadow){gl.bindTexture(gl.TEXTURE_2D,stoneTexture??null);gl.activeTexture(gl.TEXTURE0);}
 }
 return {update,draw};
}
