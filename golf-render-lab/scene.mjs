import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadCourse, selectHole, height, surface, pin, currentCourse, currentHole } from '../course.mjs';
import { clubs, simulate, MOTION_FPS, MOTION_BALL_RADIUS, PHYSICAL_BALL_RADIUS, shotTimelineIndex } from '../golf.mjs';
import { robotPose, fitSwingClub, SWING_IMPACT } from '../robot3d.mjs';
import { linksSky } from '../links-sky.mjs';
import { pacificTerrain } from '../pebble-world.mjs';
import { linksTurf } from '../links-turf.mjs';

const $=s=>document.querySelector(s),v=(a,b,c)=>Array.isArray(a)?new T.Vector3(...a):new T.Vector3(a,b,c);
const step=(n,s)=>{ $('#progress').value=n;$('#progressLabel').textContent=s; };
const raf=()=>new Promise(requestAnimationFrame);
const prep=async(n,s)=>{step(n,s);await raf();await raf();};
const up=v(0,1,0),ballPosition=[-4,98.3180353274767],yBallOffset=MOTION_BALL_RADIUS-PHYSICAL_BALL_RADIUS;
const mat=(params)=>new T.MeshStandardMaterial(params);
const TAU=Math.PI*2;
let seed=149095;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const lerp=(a,b,t)=>a+(b-a)*t;
const color=value=>new T.Color(value);
const wind={value:0};

function groundGrid(scene, turf, sand, patch={x0:-78,z0:53,nx:321,nz:280,dx:.39,dz:.39}, far=false){
 const {x0,z0,nx,nz,dx,dz}=patch;
 const hole=currentCourse.holes[6];
 const ground=(x,z)=>far?pacificTerrain(hole,x,z):height(x,z);
 const pos=[],uv=[],albedo=[],lies=[],ids=[];
 const base=Object.fromEntries(Object.entries({green:0x738a44,fairway:0x707d3f,rough:0x646539,heavy:0x625731,sand:0xc9ac83,water:0x5e5e58,out:0x67684a,gravel:0x776451}).map(([k,val])=>[k,color(val)]));
 const mix=new T.Color(),weights=[[0,0,.42],[.22,0,.145],[-.22,0,.145],[0,.22,.145],[0,-.22,.145]];
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=x0+i*dx,z=z0+j*dz,y=ground(x,z);
  pos.push(x,y,z);uv.push(x*.75,z*.75);mix.setRGB(0,0,0);
  let bunker=0,rough=0,green=0,rock=0;
  for(const [ox,oz,w] of weights){
   const original=surface(x+ox,z+oz);
   const lie=far&&original==='out'?(y>currentHole.seaLevel+1.5?'rough':'water'):original;
   const c=base[lie]??base.rough;mix.r+=c.r*w;mix.g+=c.g*w;mix.b+=c.b*w;
   bunker+=(lie==='sand'?w:0);rough+=((lie==='rough'||lie==='heavy')?w:0);
   green+=(lie==='green'?w:0);rock+=((lie==='water'||lie==='out')?w:0);
  }
  const slope=Math.hypot(ground(x+.4,z)-ground(x-.4,z),ground(x,z+.4)-ground(x,z-.4))/.8;
  const exposed=Math.min(.91,Math.max(0,(slope-.47)*1.23))*rough;
  mix.lerp(color(0x756654),exposed);
  albedo.push(mix.r,mix.g,mix.b);lies.push(bunker,rough,green,Math.max(rock,exposed));
 }
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;ids.push(a,c,b,b,c,d);
 }
 const mesh=new T.BufferGeometry();
 for(const [name,arr,n] of [['position',pos,3],['uv',uv,2],['color',albedo,3],['lie',lies,4]])mesh.setAttribute(name,new T.Float32BufferAttribute(arr,n));
 mesh.setIndex(ids);mesh.computeVertexNormals();
 const material=mat({map:turf,color:0xffffff,vertexColors:true,roughness:.88,metalness:0});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 lie; varying vec4 vLie; varying vec2 worldGround;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLie = lie;worldGround=position.xz;');
  shader.uniforms.sandTile={value:sand};
  shader.fragmentShader=`uniform sampler2D sandTile; varying vec4 vLie; varying vec2 worldGround;
   float hashG(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float gradG(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashG(i),hashG(i+vec2(1,0)),f.x),mix(hashG(i+vec2(0,1)),hashG(i+1.),f.x),f.y);}`+"\n"+shader.fragmentShader
    .replace('#include <map_fragment>',`
     vec3 tile=texture2D(map,vMapUv).rgb;vec3 tile2=texture2D(map,vec2(.80*vMapUv.x+.60*vMapUv.y,-.60*vMapUv.x+.80*vMapUv.y)*.71).rgb;
     float grain=(dot(tile,vec3(.2126,.7152,.0722)) + dot(tile2,vec3(.2126,.7152,.0722)))*.5;
     float strata=gradG(worldGround*vec2(.34,2.4));
     float turfPatch=gradG(worldGround*.39)*.24 + gradG(worldGround*2.7)*.15;
     float mowing=1.+.082*tanh(1.9*sin((worldGround.x*.80-worldGround.y*.38)*2.10))*(.10+.90*vLie.z);
     float grassShade=(.78+grain*.62+turfPatch)*mowing;
     float grit=gradG(worldGround*29.)*.11 + gradG(worldGround*4.)*.18;
     float rake=.028*sin(worldGround.x*21.+worldGround.y*2.+turfPatch*7.);
     vec3 raked=texture2D(sandTile,worldGround*vec2(.80,.64)).rgb;
     float sandShade=dot(raked,vec3(.2126,.7152,.0722));
     float bare=.83+grit+strata*.16+rake*vLie.x;
     float erosion=gradG(worldGround*vec2(.73,8.5))*.14+gradG(worldGround*3.)*.085;
     bare-=erosion*vLie.w;
     bare *= mix(1.,.51+1.24*sandShade,vLie.x);
     diffuseColor.rgb *= mix(grassShade,bare,max(vLie.x,vLie.w));
     diffuseColor.rgb *= mix(vec3(1),vec3(1.05,.94,.80),turfPatch*vLie.y);`)
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float materialHeight=mix(grain*.006,grit*.003,max(vLie.x,vLie.w));
      vec3 sgR=cross(dFdy(vViewPosition),normal),sgS=cross(normal,dFdx(vViewPosition));
      float determinant=dot(dFdx(vViewPosition),sgR);
      if(abs(determinant)>.00000001)normal=normalize(normal-sgn(sgR*dFdx(materialHeight)+sgS*dFdy(materialHeight), determinant));`.replace('sgn(sgR*dFdx(materialHeight)+sgS*dFdy(materialHeight), determinant)','(sgR*dFdx(materialHeight)+sgS*dFdy(materialHeight))/determinant*.8'));
 };
 const geometry=new T.Mesh(mesh,material);geometry.receiveShadow=true;scene.add(geometry);
}
function turfBlades(scene){
 const positions=[],indices=[],colors=[];
 for(let blade=0;blade<5;blade++){
  const a=random()*TAU,wx=Math.cos(a),wz=Math.sin(a),cx=(random()-.5)*.11,cz=(random()-.5)*.11, h=lerp(.55,1,random()),w=lerp(.008,.018,random()),k=positions.length/3,lean=.10+random()*.27;
  positions.push(cx-w*wx,0,cz-w*wz,cx+w*wx,0,cz+w*wz,cx-w*wx*.53-wz*lean*.25,h*.57,cz-w*wz*.53+wx*lean*.25,cx+w*wx*.53-wz*lean*.25,h*.57,cz+w*wz*.53+wx*lean*.25,cx-wz*lean,h,cz+wx*lean);
  [0.49,0.49,.86,.86,1.15].forEach(t=>colors.push(t,t,t*.88));indices.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
 const basic=mat({vertexColors:true,roughness:1,side:T.DoubleSide});
 basic.onBeforeCompile=shader=>{
  shader.uniforms.wind=wind;
  shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec2 worldRoot=instanceMatrix[3].xz;
   float breeze=sin(wind*1.77-dot(worldRoot,vec2(.36,.19)))+sin(wind*3.1+worldRoot.x*.9)*.26;
   transformed.x += .093 * breeze * position.y*position.y;
   transformed.z += .074 * breeze * position.y*position.y;`);
 };
 const pts=[];
 for(let z=86;z<137;z+=.18)for(let x=-19;x<26;x+=.18){
  const u=x+random()*.18,w=z+random()*.18,lie=surface(u,w);
  const local=Math.hypot(u-ballPosition[0],w-ballPosition[1]),density=local<7?.87:local<16?.56:.19;
  if((lie==='rough'||lie==='heavy')&&local>9&&random()<density){
   if(Math.hypot(height(u+.35,w)-height(u-.35,w),height(u,w+.35)-height(u,w-.35))>.75)continue;
   pts.push([u,w,lie]);
  }
 }
 const mesh=new T.InstancedMesh(g,basic,pts.length),d=new T.Object3D();
 for(let i=0;i<pts.length;i++){
  const [x,z,lie]=pts[i],long=lie==='rough'||lie==='heavy',draw=random(),pattern=(Math.sin(x*.313)+Math.sin(z*.409)+Math.sin(.61*z+.79*x))*.17;
  const h=long?lerp(.044,.144,draw)*(1+pattern):lerp(.008,.029,draw);
  d.position.set(x,height(x,z)-.009,z);d.rotation.y=random()*TAU;d.scale.setScalar(long?lerp(.8,1.85,draw):lerp(.45,.7,draw));d.scale.y=h;d.updateMatrix();
  mesh.setMatrixAt(i,d.matrix);
  const col=color(long?(draw>.79?0xa9a261:0x85944d):0x9ca75a);
  mesh.setColorAt(i,col.multiplyScalar(lerp(.67,1.16,random())));
 }
 mesh.receiveShadow=true;scene.add(mesh);return pts.length;
}
function photographicTufts(scene,texture){
 const quad=new T.PlaneGeometry(1,1,1,3);
 quad.translate(0,.455,0);
 const g=new T.BufferGeometry(),p=[],n=[],uv=[],ids=[];
 for(const a of [0,Math.PI*.42,Math.PI*.81]){
  const placed=quad.clone().rotateY(a),start=p.length/3;
  p.push(...placed.getAttribute('position').array);n.push(...placed.getAttribute('normal').array);
  uv.push(...placed.getAttribute('uv').array);ids.push(...Array.from(placed.index.array,i=>i+start));
  placed.dispose();
 }
 quad.dispose();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ids);
 const material=mat({map:texture,alphaTest:.145,alphaToCoverage:true,roughness:.92,side:T.DoubleSide});
 material.onBeforeCompile=shader=>{
  shader.uniforms.wind=wind;
  shader.vertexShader='uniform float wind; varying float heightOnStalk;\n'+shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
   float gust=sin(wind*1.72-dot(instanceMatrix[3].xz,vec2(.34,.19))) + .22*sin(wind*3.9+instanceMatrix[3].z*.87);
   float weight=position.y*position.y;
   transformed.x += gust * weight * .091;transformed.z += gust * weight * .061; heightOnStalk=position.y;`);
  shader.fragmentShader='varying float heightOnStalk;\n'+shader.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb *= mix(.64,1.04,smoothstep(.03,.61,heightOnStalk));');
 };
 const pts=[];
 for(let z=83;z<137;z+=.34)for(let x=-23;x<26;x+=.34){
  const u=x+random()*.34,w=z+random()*.34,lie=surface(u,w);
  const local=Math.hypot(u-ballPosition[0],w-ballPosition[1]),density=local<9?.77:local<16?.56:.19;
  if((lie==='rough'||lie==='heavy')&&random()<density){
   if(Math.hypot(height(u+.35,w)-height(u-.35,w),height(u,w+.35)-height(u,w-.35))>.75)continue;
   pts.push([u,w]);
  }
 }
 const mesh=new T.InstancedMesh(g,material,pts.length),d=new T.Object3D();
 for(let i=0;i<pts.length;i++){
  const [x,z]=pts[i],preset=random(),u=.16+random()*.19;
  d.position.set(x,height(x,z)-.009,z);d.rotation.y=random()*TAU;
  d.scale.set(u,.10+preset*.26,u);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);
  const col=color(preset>.81?0xfef1c4:0xd9e4b7);col.multiplyScalar(.72+.24*random());mesh.setColorAt(i,col);
 }
 mesh.receiveShadow=true;scene.add(mesh);return pts.length;
}
function ocean(scene){
 const hole=currentCourse.holes[6],rows=256,cols=384,area=new T.Vector4(-225,48,410,178),seaY=currentHole.seaLevel;
 const bytes=new Uint8Array(rows*cols);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=area.x+i*area.z/(cols-1),z=area.y+j*area.w/(rows-1),coast=hole.coastDistance(x,z);
  bytes[j*cols+i]=coast===null||coast>.8?0:Math.round(255*Math.exp(-Math.abs(coast)*.19));
 }
 const foam=new T.DataTexture(bytes,cols,rows,T.RedFormat);
 foam.minFilter=foam.magFilter=T.LinearFilter;foam.needsUpdate=true;
 const water=new T.ShaderMaterial({
  uniforms:{clock:wind,foam:{value:foam},coastArea:{value:area}},fog:false,
  vertexShader:`varying vec3 worldPos;void main(){worldPos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(worldPos,1.);}`,
  fragmentShader:`uniform float clock;uniform sampler2D foam;uniform vec4 coastArea; varying vec3 worldPos;
  float roll(vec2 p,float t){return sin(dot(p,vec2(.73,.38))+t)+sin(dot(p,vec2(-.16,.65))+t*.72)*.66
    +sin(dot(p,vec2(.35,-.19))+t*.52+.41*sin(p.x*1.52-t))*.57;}
  void main(){
   vec2 p=worldPos.xz;vec3 view=normalize(cameraPosition-worldPos);
   float graze=pow(1.-clamp(view.y,0.,1.),5.);
   float waves=roll(p,clock*.94);
   float cap=smoothstep(.84,1.16,waves)*.055*(1.-graze);
   float ripple=roll(p*2.7,clock*1.45)*.014*(1.-graze);
   vec2 uv=(p-coastArea.xy)/coastArea.zw;
   float valid=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
   float nearCoast=texture2D(foam,uv).r*valid;
   float surf=nearCoast*nearCoast*smoothstep(.40,.98,sin(waves*1.65+clock*.61))*smoothstep(-.40,.64,roll(p*3.1,clock*.7));
   float sun=pow(max(0.,dot(normalize(vec3(-.60,.28,.48)),vec3(-view.x,view.y,-view.z))),35.);
   vec3 col=mix(vec3(.017,.086,.129),vec3(.096,.166,.223),graze)+vec3(.19,.30,.40)*cap+vec3(ripple)+sun*.12;
   gl_FragColor=vec4(mix(col,vec3(.45,.55,.57),surf*.44),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 });
 const sea=new T.Mesh(new T.PlaneGeometry(3900,3900),water);sea.rotation.x=-Math.PI*.5;sea.position.y=seaY+.065;scene.add(sea);
}
function robotRig(robot, opts, scene){
 const names=['head','neck','torso','pelvis',...['L','R'].flatMap(s=>['boot','thigh','shin','upper_arm','forearm','hand'].map(p=>p+'.'+s))];
 const parts=Object.fromEntries(names.map(name=>{
  const pivot=robot.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));if(!pivot)throw new Error('Missing Blender pivot: '+name);
  return [name,{pivot,base:pivot.position.clone()}];
 }));
 robot.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 scene.add(robot);
 // The Blender chest and pelvis are separate rigid parts. Bridge them with
 // a ribbed gaiter whose ends stay inside both shells as the torso bends.
 const waistProfile=[[.084,0],[.097,.06]];
 for(let i=1;i<=5;i++){
  const t=i/6;
  waistProfile.push([.092,t-.062],[.108,t-.030],[.110,t+.030],[.092,t+.062]);
 }
 waistProfile.push([.098,.94],[.087,1]);
 const waistGeometry=new T.LatheGeometry(waistProfile.map(([r,y])=>new T.Vector2(r,y)),32);
 const waist=new T.Mesh(waistGeometry,mat({color:0x282522,roughness:.8,metalness:.10}));
 waist.castShadow=true;waist.receiveShadow=true;waist.frustumCulled=false;scene.add(waist);
 const waistVertices=waistGeometry.attributes.position;
 const waistRest=waistVertices.array.slice();
 const waistLow=v(),waistHigh=v(),waistCenter=v(),waistPoint=v(),waistTurn=new T.Quaternion();
 function poseWaist(){
  const {pivot:pelvis}=parts.pelvis,{pivot:torso}=parts.torso;
  waistLow.set(0,.049,0).applyQuaternion(pelvis.quaternion).add(pelvis.position);
  waistHigh.set(0,-.165,0).applyQuaternion(torso.quaternion).add(torso.position);
  for(let i=0;i<waistVertices.count;i++){
   const j=i*3,t=waistRest[j+1];
   waistTurn.slerpQuaternions(pelvis.quaternion,torso.quaternion,t);
   waistCenter.lerpVectors(waistLow,waistHigh,t);
   waistPoint.set(waistRest[j],0,waistRest[j+2]*.74).applyQuaternion(waistTurn).add(waistCenter);
   waistVertices.setXYZ(i,waistPoint.x,waistPoint.y,waistPoint.z);
  }
  waistVertices.needsUpdate=true;
  waistGeometry.computeVertexNormals();
 }
 const shaft=new T.Mesh(new T.CylinderGeometry(.0065,.0055,1,16),mat({color:0xbfc6bf,roughness:.27,metalness:.8}));
 const handle=new T.Mesh(new T.CylinderGeometry(.014,.012,.22,14),mat({color:0x161b1b,roughness:.84}));
 const head=new T.Mesh(new T.BoxGeometry(.104,.030,.059),mat({color:0x646e6a,roughness:.29,metalness:.69}));
 for(const piece of [shaft,handle,head]){piece.castShadow=true;scene.add(piece);}
 function orient(pivot,origin,right,vertical,front){
  const y=v(vertical).normalize(),z=v(front).addScaledVector(y,-v(front).dot(y)).normalize(),x=v().crossVectors(y,z).normalize();

  pivot.position.fromArray(origin);pivot.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 }
 const segment=(name,origin,end,next)=>{
  const {pivot,base}=parts[name],rest=parts[next].base.clone().sub(base),delta=v(end).sub(v(origin));
  pivot.position.fromArray(origin);
  // Align each rigid modeled link to the original pose's joints.
  // Rig artist's nominal link lengths approximate (but need not equal) those of the game.
  pivot.quaternion.copy(new T.Quaternion().setFromUnitVectors(rest.clone().normalize(),delta.clone().normalize()));
 };
 const posture=p=>{
  orient(parts.pelvis.pivot,p.hip,p.hipLine,p.pelvisUp??[0,1,0],p.hipFront);
  orient(parts.torso.pivot,p.chest,p.torsoSide,p.torsoUp,p.torsoFront);
  poseWaist();
  orient(parts.neck.pivot,p.neck,p.torsoSide,p.torsoUp,p.torsoFront);
  orient(parts.head.pivot,p.head,p.headSide,p.headUp,p.gaze);
  for(const [i,s] of ['R','L'].entries()){
   const a=p.arms[i],leg=p.legs[i];
   segment('upper_arm.'+s,a.shoulder,a.elbow,'forearm.'+s);segment('forearm.'+s,a.elbow,a.wrist,'hand.'+s);
   segment('thigh.'+s,leg.hip,leg.knee,'shin.'+s);segment('shin.'+s,leg.knee,leg.ankle,'boot.'+s);
   const foot=v(leg.toe).sub(v(leg.heel)).normalize(),side=v().crossVectors(up,foot).normalize(),norm=v().crossVectors(foot,side).normalize();
   orient(parts['boot.'+s].pivot,leg.ankle,side.toArray(),norm.toArray(),foot.toArray());
   const gripLine=v(p.handleAxis).normalize(),handFront=v(a.hand).sub(v(a.wrist)).normalize(),palm=v(a.palm).normalize();
   orient(parts['hand.'+s].pivot,a.wrist,gripLine.toArray(),handFront.clone().negate().toArray(),palm.toArray());
  }
  const tip=v(p.shaftTip),top=v(p.grip).addScaledVector(v(p.handleAxis),-.13),axis=tip.clone().sub(top);
  shaft.position.copy(top).addScaledVector(axis,.50);
  shaft.scale.y=axis.length();shaft.quaternion.setFromUnitVectors(up,axis.clone().normalize());
  handle.position.copy(top).addScaledVector(axis.clone().normalize(),.10);handle.quaternion.copy(shaft.quaternion);
  orient(head,p.clubHead,p.clubSide,p.bladeUp,p.bladeF);
 };
 let fit=fitSwingClub(opts);
 return progress=>posture(robotPose({...opts,swingProgress:progress,swingFit:fit}));
}
function flagAssembly(scene){
 const [x,z]=pin, y=height(x,z), pole=new T.Mesh(new T.CylinderGeometry(.012,.012,2.2,12),mat({color:0xfff0cc,roughness:.43}));
 pole.position.set(x,y+1.1,z);pole.castShadow=true;scene.add(pole);
 const gg=new T.PlaneGeometry(.61,.32,25,9);
 const flag=new T.Mesh(gg,mat({color:0xbd3b29,roughness:.90,side:T.DoubleSide}));
 flag.position.set(x+.305,y+1.96,z);flag.castShadow=true;scene.add(flag);
 const cup=new T.Mesh(new T.CircleGeometry(.054,32),mat({color:0x151b16,roughness:1}));
 cup.position.set(x,y+.008,z);cup.rotation.x=-Math.PI*.50;scene.add(cup);
 const p=gg.getAttribute('position'),base=p.array.slice();
 return t=>{
  for(let i=0;i<p.count;i++){
   const u=base[i*3]+.305,a=t*4.85-u*13.9;
   p.setXYZ(i,base[i*3]-.081*u*(1+Math.cos(a)),base[i*3+1]-.12*u+.029*u*Math.sin(a),.22*u*Math.sin(a));
  }
  p.needsUpdate=true;gg.computeVertexNormals();
 };
}
function ballMesh(scene){
 const sphere=new T.Mesh(new T.SphereGeometry(PHYSICAL_BALL_RADIUS,24,16),mat({color:0xfff8e9,roughness:.32}));
 sphere.castShadow=true;scene.add(sphere);return sphere;
}
const loadTexture=(src)=>new T.TextureLoader().loadAsync(src).then(tex=>{tex.colorSpace=T.SRGBColorSpace;return tex;});
async function main(){
 await prep(0,'Hämtar inmätt bana och material');
 const [_,sky,turf,gltf,tufts,sand]=await Promise.all([loadCourse('pebble-beach'),loadTexture(linksSky),loadTexture(linksTurf),new GLTFLoader().loadAsync('./assets/links-golfer.glb'),loadTexture('./assets/grass-tufts.webp'),loadTexture('./assets/raked-sand.webp')]);
 selectHole(7,'pebble-beach');
 const scene=new T.Scene();
 scene.fog=new T.FogExp2(0x9ca9a6,.0032);
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.4));renderer.setSize(window.innerWidth,window.innerHeight);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
 $('#stage').append(renderer.domElement);
 sky.mapping=T.EquirectangularReflectionMapping;
 scene.background=sky;scene.backgroundRotation.y=-.54;scene.environment=sky;scene.environmentRotation.y=-.54;
 scene.environmentIntensity=.58;scene.backgroundIntensity=.99;
 const camera=new T.PerspectiveCamera(43,window.innerWidth/window.innerHeight,.045,1500);
 scene.add(new T.HemisphereLight(0xdbebff,0xa18a62,.89));
 const sun=new T.DirectionalLight(0xffd0a0,2.80),[x,z]=ballPosition,y=height(x,z);
 sun.position.set(x-16,y+11,z+5);sun.target.position.set(x,y,z+1);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{left:-22,right:22,top:21,bottom:-21,near:1,far:64});
 sun.shadow.bias=-.00014;sun.shadow.normalBias=.011;scene.add(sun,sun.target);
 for(const tex of [turf,sand]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}
 await prep(1,'Bygger terräng, gräs och hav');
 groundGrid(scene,turf,sand);
 for(const [x0,x1,z0,z1] of [[-480,-78,-180,353],[47.19,400,-180,353],[-78,47.19,-180,53],[-78,47.19,162.2,353]]){
  const nx=Math.ceil((x1-x0)/4),nz=Math.ceil((z1-z0)/4);
  groundGrid(scene,turf,sand,{x0,z0,nx,nz,dx:(x1-x0)/nx,dz:(z1-z0)/nz},true);
 }
 const tuftCount=turfBlades(scene)+photographicTufts(scene,tufts);ocean(scene);
 const animateFlag=flagAssembly(scene),ball=ballMesh(scene);
 const [bx,bz]=ballPosition,by=height(bx,bz)+PHYSICAL_BALL_RADIUS;
 ball.position.set(bx,by,bz);
 const putter=clubs.find(c=>c.name==='Putter');
 const pose=robotRig(gltf.scene,{robot:ballPosition,aim:pin,selectedClub:putter,swingClub:'putt',ballCentreY:by},scene);
 pose(0);
 await prep(2,'Förbereder ljus och skuggor');
 const viewRefs=[
  {name:'green',from:[bx-3.31,y+1.69,bz-2.53],toward:[bx+1.67,y+.64,bz+2.87],fov:49},
  {name:'kust',from:[bx+9.4,y+3.5,bz-10.4],toward:[bx+5,y+.6,bz+11],fov:53},
  {name:'robot',from:[bx+2.46,y+1.26,bz-1.42],toward:[bx-.36,y+.92,bz+.12],fov:39},
 ];
 let selected=0;
 function setView(index){
  selected=index;const view=viewRefs[index];camera.position.fromArray(view.from);camera.lookAt(v(view.toward));
  camera.fov=view.fov;camera.updateProjectionMatrix();$('#view').textContent='Vy: '+view.name;
 }
 setView(0);
 renderer.compile(scene,camera);renderer.render(scene,camera);
 await prep(4,'Klar');
 const ctx=renderer.getContext(),dbg=ctx.getExtension('WEBGL_debug_renderer_info');
 const ds=[],shot={ active:false, startsAt:0, run:null, last:null };
 let first=0,previous=0;
 const swingDuration=1.75;
 const press=()=>{
  const args={from:ballPosition,target:pin,club:putter,spin:0,curve:0,skills:{power:13,control:15,curve:11,spin:11},weather:{wet:0},seed:0};
  shot.run=simulate(args);shot.last=shot.run.frames.at(-1);shot.startsAt=performance.now()/1000;shot.active=true;
  ball.position.set(bx,by,bz);$('#shot').disabled=true;$('#status').textContent='Putt · ordinarie bollfysik';
 };
 function frame(ms){
  if(previous&&ds.length<600)ds.push(ms-previous);previous=ms;if(!first)first=ms;
  const now=ms/1000;wind.value=(ms-first)/1000;animateFlag(wind.value);
  if(shot.active){
   const elapsed=now-shot.startsAt,progress=Math.max(0,Math.min(1,elapsed/swingDuration));
   pose(progress);
   if(progress>=SWING_IMPACT){
    const t=(elapsed-swingDuration*SWING_IMPACT)*MOTION_FPS,frames=shot.run.frames,idx=shotTimelineIndex(frames,t),i=Math.floor(idx),a=frames[i],b=frames[Math.min(i+1,frames.length-1)],f=idx-i;
    ball.position.set(lerp(a.x,b.x,f),lerp(a.y,b.y,f)-yBallOffset,lerp(a.z,b.z,f));
    if(elapsed>=swingDuration&&t>=shot.last.time){
     shot.active=false;$('#shot').disabled=false;
     $('#status').textContent=shot.run.result==='holed'?'I hål · verifierad scen':'Bollen stannade · klar';
    }
   }
  }
  renderer.render(scene,camera);requestAnimationFrame(frame);
 }
 const resize=()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);};
 addEventListener('resize',resize);
 $('#shot').onclick=press;$('#view').onclick=()=>setView((selected+1)%viewRefs.length);
 $('#shot').disabled=false;$('#view').disabled=false;$('#loading').hidden=true;$('#status').textContent='Grafikprov · inte live';
 window.lab={
  view:setView,
  tune:(from,toward,fov)=>{camera.position.fromArray(from);camera.lookAt(v(toward));camera.fov=fov;camera.updateProjectionMatrix();},
  pose,
  frameInfo:()=>({gpu:dbg?ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL):ctx.getParameter(ctx.RENDERER),stats:{...renderer.info.render},ds:ds.slice(),tuftCount,sea:currentHole.seaLevel,y,ball:ball.position.toArray(),pin:pin.slice(),courseMode:currentCourse.terrainMode,initialLie:surface(...ballPosition),shot:shot.run&&{active:shot.active,end:shot.run.end,result:shot.run.result,frames:shot.run.frames.length,events:shot.run.events.map(e=>e.kind),last:shot.last}}),
 };
 requestAnimationFrame(frame);
}
main().catch(e=>{console.error(e);step(0,'Scenen gick inte att starta: '+e.message);});
