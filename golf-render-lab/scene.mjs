import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { loadCourse, selectHole, height, surface, pin, currentCourse, currentHole, COURSE_CATALOG, burnZ } from '../course.mjs';
import { clubs, simulate, MOTION_FPS, MOTION_BALL_RADIUS, PHYSICAL_BALL_RADIUS, shotTimelineIndex } from '../golf.mjs';
import { robotPose, fitSwingClub, SWING_IMPACT } from '../robot3d.mjs';
import { linksSky } from '../links-sky.mjs';
import { pacificTerrain } from '../pebble-world.mjs';
import { landscapeProfile } from '../course-landscape.mjs';
import { flightPatches, previewSelection, puttingPoint } from './catalog.mjs';
import { installBunkerBanks } from './bunker-bank.mjs';
import { installLandforms, makeLandformBed } from './landforms.mjs';
import { installBuildings,loadBuildings } from './buildings.mjs';
import { installVegetation,loadVegetation } from './vegetation.mjs';
import { installClubhouseYard } from './clubhouse-yard.mjs';
import { commentaryFinish,commentaryLanding,commentaryOpening,finishFollowups,landingFollowups,openingFollowups } from './commentary-lines.mjs';
import { makeCommentary } from './commentary-audio.mjs';
import { loadDryland, addDryland, loadCompressedGlb } from './dryland.mjs';
import { layClippedTurf, layUndergrowth, loadSward } from './sward.mjs';
import { linksTurf } from '../links-turf.mjs';
import { coastalSky, installCoastalProps, maskOffshore, makeShoreMap, oceanSpectrum } from './coastal-assets.mjs';

const $=s=>document.querySelector(s),v=(a,b,c)=>Array.isArray(a)?new T.Vector3(...a):new T.Vector3(a,b,c);
const step=(n,s)=>{ $('#progress').value=n;$('#progressLabel').textContent=s; };
const raf=()=>new Promise(requestAnimationFrame);
const prep=async(n,s)=>{step(n,s);await raf();await raf();};
const up=v(0,1,0),ballPosition=[-4,98.3180353274767],yBallOffset=MOTION_BALL_RADIUS-PHYSICAL_BALL_RADIUS;
const mat=(params)=>new T.MeshStandardMaterial(params);
const lerp=(a,b,t)=>a+(b-a)*t;
const color=value=>new T.Color(value);
const wind={value:0};

function groundGrid(scene,turf,sand,patch,far=false,shore=null,art=null){
 const {x0,z0,nx,nz,dx,dz,xs,zs}=patch;
 const hole=currentCourse.holes[currentHole.number-1];
 const ground=art?.ground??((x,z)=>far?pacificTerrain(hole,x,z):height(x,z));
 const pos=[],uv=[],albedo=[],lies=[],ids=[];
 const base=Object.fromEntries(Object.entries({green:0x738a44,fairway:0x707d3f,rough:0x646539,heavy:0x625731,sand:0xc9ac83,water:0x5e5e58,out:0x67684a,gravel:0x776451}).map(([k,val])=>[k,color(val)]));
 if(art){
  const env=landscapeProfile(currentCourse.id);
  for(const [lie,chroma] of [['sand',env.sand],['fairway',env.grass],['rough',env.rough],['heavy',env.heavy]])
   base[lie].setRGB(...chroma.map((v,i)=>v*(lie==='sand' ? [.57,.54,.48][i] : [.42,.59,.30][i])));
  base.green.copy(base.fairway).multiplyScalar(1.14);
  base.tee=base.fairway;
  base.out.copy(base.rough).multiplyScalar(.84);
 }
 const mix=new T.Color(),weights=[[0,0,.42],[.22,0,.145],[-.22,0,.145],[0,.22,.145],[0,-.22,.145]];
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=xs?.[i]??x0+i*dx,z=zs?.[j]??z0+j*dz,y=ground(x,z);
  pos.push(x,y,z);uv.push(x*.75,z*.75);mix.setRGB(0,0,0);
  let bunker=0,rough=0,green=0,rock=0;
  for(const [ox,oz,w] of weights){
   const original=surface(x+ox,z+oz);
   const lie=far&&original==='out'?(y>currentHole.seaLevel+1.5?'rough':'water'):original;
   const c=base[lie]??base.rough;mix.r+=c.r*w;mix.g+=c.g*w;mix.b+=c.b*w;
   bunker+=(lie==='sand'?w:0);rough+=((lie==='rough'||lie==='heavy'||(art&&lie==='out'))?w:0);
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
  if(art) Object.assign(shader.uniforms,{
   fairwayTex:{value:art.sward.maps.fairway},greenTex:{value:art.sward.maps.green},roughTex:{value:art.sward.maps.rough},
  });
  shader.fragmentShader=`uniform sampler2D sandTile; varying vec4 vLie; varying vec2 worldGround;
   ${art?'uniform sampler2D fairwayTex,greenTex,roughTex;':''}
   float hashG(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float gradG(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hashG(i),hashG(i+vec2(1,0)),f.x),mix(hashG(i+vec2(0,1)),hashG(i+1.),f.x),f.y);}`+"\n"+shader.fragmentShader
    .replace('#include <map_fragment>',`
     vec3 tile=texture2D(map,vMapUv).rgb;vec3 tile2=texture2D(map,vec2(.80*vMapUv.x+.60*vMapUv.y,-.60*vMapUv.x+.80*vMapUv.y)*.71).rgb;
     float grain=(dot(tile,vec3(.2126,.7152,.0722)) + dot(tile2,vec3(.2126,.7152,.0722)))*.5;
     float strata=gradG(worldGround*vec2(.34,2.4));
     float turfPatch=gradG(worldGround*.39)*.24 + gradG(worldGround*2.7)*.15;
     float mowing=1.+.082*tanh(1.9*sin((worldGround.x*.80-worldGround.y*.38)*2.10))*(.10+.90*vLie.z);
     float grassShade=(.78+grain*.62+turfPatch)*mowing;
     ${art?`vec4 field=texture2D(fairwayTex,worldGround*1.14);
       vec4 putt=texture2D(greenTex,worldGround*2.35);
       vec4 wild=texture2D(roughTex,worldGround*.70);
       vec4 sw=mix(mix(field,putt,smoothstep(.04,.96,vLie.z)),wild,smoothstep(.08,.95,vLie.y));
       grassShade *= .77+sw.b*.40+sw.a*.14;
       grassShade *= 1.+.057*sin(worldGround.x*.43-worldGround.y*.19)*(1.-vLie.y);
       `:''}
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
      ${art?`materialHeight+=sw.b*(.005+.010*vLie.y)*(1.-max(vLie.x,vLie.w))*(1.-smoothstep(6.,29.,length(worldGround-cameraPosition.xz)));`:''}
      vec3 sgR=cross(dFdy(vViewPosition),normal),sgS=cross(normal,dFdx(vViewPosition));
      float determinant=dot(dFdx(vViewPosition),sgR);
      if(abs(determinant)>.00000001)normal=normalize(normal-sgn(sgR*dFdx(materialHeight)+sgS*dFdy(materialHeight), determinant));`.replace('sgn(sgR*dFdx(materialHeight)+sgS*dFdy(materialHeight), determinant)','(sgR*dFdx(materialHeight)+sgS*dFdy(materialHeight))/determinant*.8'));
 };
 if(shore)maskOffshore(material,shore);
 const geometry=new T.Mesh(mesh,material);geometry.receiveShadow=true;scene.add(geometry);return geometry;
}

function robotRig(robot, opts, scene, head){
 const names=['head','neck','torso','pelvis',...['L','R'].flatMap(s=>['boot','thigh','shin','upper_arm','forearm','hand'].map(p=>p+'.'+s))];
 const parts=Object.fromEntries(names.map(name=>{
  const pivot=robot.getObjectByName(T.PropertyBinding.sanitizeNodeName(name));if(!pivot)throw new Error('Missing Blender pivot: '+name);
  return [name,{pivot,base:pivot.position.clone()}];
 }));
 robot.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 scene.add(robot);
 // The Blender chest and pelvis are separate rigid parts. Bridge them with
 // a ribbed gaiter whose ends stay inside both shells as the torso bends.
 const waistProfile=[[.079,0],[.087,.06]];
 for(let i=1;i<=5;i++){
  const t=i/6;
  waistProfile.push([.081,t-.062],[.097,t-.030],[.099,t+.030],[.081,t+.062]);
 }
 waistProfile.push([.091,.94],[.082,1]);
 const waistGeometry=new T.LatheGeometry(waistProfile.map(([r,y])=>new T.Vector2(r,y)),32);
 const waist=new T.Mesh(waistGeometry,mat({color:0x342f2a,roughness:.83,metalness:.065}));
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
 for(const piece of [shaft,handle,head]){piece.traverse(o=>{if(o.isMesh)o.castShadow=true;});scene.add(piece);}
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
const loadTexture=(src)=>new T.TextureLoader().loadAsync(src).then(tex=>{tex.colorSpace=T.SRGBColorSpace;return tex;});
async function main(){
 const selection=previewSelection(location.search);
 const {id,number,pilot}=selection;
 const picker=$('#coursePicker'),courseSelect=picker.elements.course,holeSelect=picker.elements.hole;
 for(const {id:key,name} of COURSE_CATALOG)courseSelect.add(new Option(name,key,key===id,key===id));
 for(let n=1;n<=18;n++)holeSelect.add(new Option(String(n),String(n),n===number,n===number));
 picker.hidden=false;
 await prep(0,'Hämtar inmätt bana och material');
 const originalCoast=pilot&&new URLSearchParams(location.search).get('coast')==='original';
 const [_,sky,turf,gltf,dryland,sand,props,spectrum,sward,cliffs,houseKit,treeKit]=await Promise.all([
  loadCourse(id),loadTexture(linksSky),loadTexture(linksTurf),
  loadCompressedGlb(new URL('./assets/links-golfer.glb',import.meta.url)),pilot?loadDryland():null,loadTexture('./assets/raked-sand.webp'),
  new GLTFLoader().loadAsync('./assets/blender-coastal-props.glb'),oceanSpectrum('./assets/blender-ocean-spectrum.rgba'),loadSward(),
  !pilot||originalCoast?null:loadCompressedGlb(new URL('./assets/pebble-7-cliffs.glb',import.meta.url)),
  loadBuildings(),loadVegetation()
 ]);
 selectHole(number,id);
 const hole={...currentCourse.holes[number-1],courseId:id},start=pilot?ballPosition:puttingPoint(hole,surface);
 const scene=new T.Scene(),shore=pilot?makeShoreMap(currentHole,Boolean(cliffs)):null;
 $('#courseName').textContent=pilot?'Pebble Beach':currentCourse.name;
 $('#courseHole').textContent=`Hål ${number} · par ${hole.par} · originalterräng`;

 scene.fog=new T.FogExp2(0x9da1a1,pilot ? .0027 : .0021);
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.4));renderer.setSize(window.innerWidth,window.innerHeight);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
 $('#stage').append(renderer.domElement);
 sky.mapping=T.EquirectangularReflectionMapping;
 if(!pilot||cliffs)coastalSky(scene,sky);
 else scene.background=sky;
 scene.backgroundRotation.y=-.54;scene.environment=sky;scene.environmentRotation.y=-.54;
 scene.environmentIntensity=.54;scene.backgroundIntensity=.86;
 const camera=new T.PerspectiveCamera(43,window.innerWidth/window.innerHeight,.045,1500);
 scene.add(new T.HemisphereLight(0xb9c9e6,0xa48d69,.58));
 const sun=new T.DirectionalLight(0xffd0a0,3.35),[x,z]=start,y=height(x,z);
 sun.position.set(x-11,y+7.5,z+15);sun.target.position.set(x,y,z+1);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.radius=1.6;
 Object.assign(sun.shadow.camera,{left:-22,right:22,top:21,bottom:-21,near:1,far:64});
 sun.shadow.bias=-.00013;sun.shadow.normalBias=.008;scene.add(sun,sun.target);
 for(const tex of [turf,sand]){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());}
 await prep(1,'Bygger terräng, gräs och hav');
 const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const rawGround=Number.isFinite(hole.seaLevel)?(x,z)=>pacificTerrain(hole,x,z):height;
 let turfDetails,ball,landforms=null,bankSections=0;
 if(pilot){
  turfDetails=addDryland(scene,dryland,wind,anisotropy,sward);
  if(cliffs){
   const materials=new Set();
   dryland.scene.getObjectByName('Pebble7_terrain_render').traverse(o=>{if(o.isMesh)materials.add(o.material);});
   for(const material of materials)maskOffshore(material,shore);
  }
  for(const [x0,x1,z0,z1] of [[-480,-78,-180,353],[47.19,400,-180,353],[-78,47.19,-180,53],[-78,47.19,162.2,353]]){
   const nx=Math.ceil((x1-x0)/4),nz=Math.ceil((z1-z0)/4);
   groundGrid(scene,turf,sand,{x0,z0,nx,nz,dx:(x1-x0)/nx,dz:(z1-z0)/nz},true,cliffs?shore:null);
  }
  ball=installCoastalProps(scene,props.scene,spectrum,hole,wind,(x,z)=>x>=-78&&x<=47.19&&z>=53&&z<=162.2?height(x,z):pacificTerrain(hole,x,z),cliffs?.scene,shore);
 }else{
  for(const t of Object.values(sward.maps)){
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=anisotropy;t.needsUpdate=true;
  }
  const bed=makeLandformBed(hole,rawGround,{surface,burnZ:hole.hasBurn?burnZ:undefined});
  const ground=bed.height;
  const patches=flightPatches(hole,start);
  const meshes=patches.map(p=>groundGrid(scene,turf,sand,p,false,null,{ground,sward}));
  landforms=(await installLandforms(scene,hole,rawGround,{bed,anchor:start,radius:98,waterAnchor:hole.pin.map((v,i)=>(v+hole.tee[i])*.5),waterRadius:Math.max(355,hole.length*.55+265),wind})).counts;
  bankSections=installBunkerBanks(scene,hole,ground,surface,landscapeProfile(id));
  const ray=new T.Raycaster();
  turfDetails={
   terrainNodes:meshes.length,tuftCount:0,shadowTufts:0,
   undergrowthCount:layUndergrowth(scene,sward,start),clippedTurf:layClippedTurf(scene,sward,start),
   terrainCheck:(x,z)=>{
    ray.set(v(x,height(x,z)+8,z),v(0,-1,0));
    const hit=ray.intersectObjects(meshes)[0];return hit?{height:hit.point.y,material:surface(x,z)}:null;
   },
  };
  ball=props.scene.getObjectByName('Golf_Ball');ball.castShadow=true;scene.add(ball);
 }
 const radius=Math.max(235,hole.length+86);
 const tree=installVegetation(scene,treeKit,hole,rawGround,{anchor:start,radius});
 const structures=installBuildings(scene,houseKit,hole,rawGround,{anchor:start,radius,detailDistance:128,maxBuildings:150});
 const yard=await installClubhouseYard(scene,hole,structures,rawGround,surface);
 const yardInfo={items:yard.items,triangles:yard.triangles,sites:yard.showcases};
 const planting={trees:tree.treeCount,shrubs:tree.shrubCount,triangles:tree.triangles};
 const buildings={count:structures.count,details:structures.instances,triangles:structures.triangles};
 const sites=structures.sites??[];
 const animateFlag=flagAssembly(scene);
 const [bx,bz]=start,by=height(bx,bz)+PHYSICAL_BALL_RADIUS;
 ball.position.set(bx,by,bz);
 const {tuftCount,shadowTufts,terrainNodes,terrainCheck,undergrowthCount,clippedTurf}=turfDetails;
 const putter=clubs.find(c=>c.name==='Putter');
 const head=props.scene.getObjectByName('Mallet_Putter');
 if(!head)throw new Error('Blender putter head missing');
 const pose=robotRig(gltf.scene,{robot:start,aim:pin,selectedClub:putter,swingClub:'putt',ballCentreY:by},scene,head);
 pose(0);
 await prep(2,'Förbereder ljus och skuggor');
 const viewRefs=pilot?[
  {name:'green',from:[bx-3.31,y+1.69,bz-2.53],toward:[bx+1.67,y+.64,bz+2.87],fov:49},
  {name:'kust',from:[bx+9.4,y+3.5,bz-10.4],toward:[bx+5,y+.6,bz+11],fov:53},
  {name:'robot',from:[bx+2.46,y+1.26,bz-1.42],toward:[bx-.36,y+.92,bz+.12],fov:39},
  ...(cliffs?[{name:'havsbrant',from:[-15,y+1.4,131],toward:[-141,y-8,104],fov:52}]:[]),
 ]:[
  {name:'green',from:[bx+3.1,y+1.57,bz-3.1],toward:[bx-1.6,y+.37,bz+4.2],fov:48},
  {name:'överblick',from:[pin[0]+37,height(...pin)+25,pin[1]+35],toward:[bx-5,y-.9,bz-40],fov:52},
  {name:'robot',from:[bx-2.8,y+1.45,bz-1.5],toward:[bx-.15,y+.84,bz+.19],fov:40},
  {name:'utslag',from:[hole.tee[0]+1.6,height(...hole.tee)+2.5,hole.tee[1]-5.1],toward:[pin[0],height(...hole.tee)+1.5,pin[1]],fov:53},
 ];
 for(const site of [sites.find(s=>s.character==='clubhouse')??sites[0]].filter(Boolean))
  viewRefs.push({name:'byggnad',from:site.camera,toward:site.target,fov:49});
 const featured=yard.showcases.find(p=>p.kinds.includes('Golf_Cart')&&p.kinds.includes('Estate_Car'))??yard.showcases[0];
 if(featured){
  viewRefs.push({name:'klubbhusgård',from:featured.from,toward:featured.target,fov:55});
  viewRefs.push({name:'golfbilar',from:featured.detailFrom,toward:featured.detailTarget,fov:48});
 }
 const chosenTree=tree.installedTrees.reduce((a,p)=>!a||Math.hypot(p.x-bx,p.z-bz)<Math.hypot(a.x-bx,a.z-bz)?p:a,null);
 if(chosenTree){
  const {x,z}=chosenTree,H=12;
  const dx=bx-x,dz=bz-z,d=Math.hypot(dx,dz)||1;
  const cx=x+dx/d*15-dz/d*3,cz=z+dz/d*15+dx/d*3;
  viewRefs.push({name:'träd',from:[cx,Math.max(rawGround(cx,cz)+1.85,rawGround(x,z)+2.05),cz],toward:[x,rawGround(x,z)+H*.41,z],fov:48});
 }
 let selected=0;
 function setView(index){
  selected=index;const view=viewRefs[index];camera.position.fromArray(view.from);camera.lookAt(v(view.toward));
  camera.fov=view.fov;camera.updateProjectionMatrix();$('#view').textContent='Vy: '+view.name;
  if(!pilot||index>=4){
   const [u,h,w]=view.toward;
   sun.position.set(u-11,h+7.5,w+14);sun.target.position.set(u,h,w);
  }
 }
 setView(0);
 renderer.compile(scene,camera);renderer.render(scene,camera);
 await prep(4,'Klar');
 const ctx=renderer.getContext(),dbg=ctx.getExtension('WEBGL_debug_renderer_info');
 const ds=[],shot={ active:false, startsAt:0, run:null, last:null };
 const rollAxis=v(),rollAngle=new T.Quaternion();
 let first=0,previous=0,fixedWind=null;
 const announcer=makeCommentary($('#commentToggle'),$('#commentCaption'));
 let count=0,announcedLanding=false;
 const swingDuration=1.75;
 const press=()=>{
  const args={from:start,target:pin,club:putter,spin:0,curve:0,skills:{power:13,control:15,curve:11,spin:11},weather:{wet:0},seed:0};
  announcer.stop();announcer.unlock();
  shot.run=simulate(args);shot.last=shot.run.frames.at(-1);shot.startsAt=performance.now()/1000;shot.active=true;
  announcedLanding=false;
  if(count++%3===0&&shot.last.time>4.1*MOTION_FPS)
   {const info={from:start,pin,fromLie:surface(...start),putter:putter.loft===0};
    announcer.play(commentaryOpening(info),{followups:openingFollowups(info)});}
  ball.position.set(bx,by,bz);ball.quaternion.identity();$('#shot').disabled=true;$('#status').textContent='Putt · ordinarie bollfysik';
 };
 function frame(ms){
  if(previous&&ds.length<600)ds.push(ms-previous);previous=ms;if(!first)first=ms;
  const now=ms/1000;wind.value=fixedWind??(ms-first)/1000;animateFlag(wind.value);
  if(shot.active){
   const elapsed=now-shot.startsAt,progress=Math.max(0,Math.min(1,elapsed/swingDuration));
   pose(progress);
   if(progress>=SWING_IMPACT){
    const t=(elapsed-swingDuration*SWING_IMPACT)*MOTION_FPS,frames=shot.run.frames,idx=shotTimelineIndex(frames,t),i=Math.floor(idx),a=frames[i],b=frames[Math.min(i+1,frames.length-1)],f=idx-i;
    if(!announcedLanding&&announcer.enabled&&putter.loft!==0){
     const line=commentaryLanding(shot.run,false,t);
     if(line){announcedLanding=true;announcer.play(line,{followups:landingFollowups({run:shot.run,putter:false,observedTime:t,from:start,pin})});}
    }
    const nextX=lerp(a.x,b.x,f),nextZ=lerp(a.z,b.z,f);
    const dx=nextX-ball.position.x,dz=nextZ-ball.position.z;
    const distance=Math.hypot(dx,dz);
    if(distance>1e-8){
     rollAxis.set(dz/distance,0,-dx/distance);
     rollAngle.setFromAxisAngle(rollAxis,distance/PHYSICAL_BALL_RADIUS);
     ball.quaternion.premultiply(rollAngle).normalize();
    }
    ball.position.set(nextX,lerp(a.y,b.y,f)-yBallOffset,nextZ);
    if(elapsed>=swingDuration&&t>=shot.last.time){
     shot.active=false;$('#shot').disabled=false;
     const info={run:shot.run,pin,fromLie:surface(...start),endLie:surface(...shot.run.end),putter:putter.loft===0};
     announcer.play(commentaryFinish(info),{urgent:['holed','water','out'].includes(shot.run.result),followups:finishFollowups(info)});
     $('#status').textContent=shot.run.result==='holed'?'I hål · verifierad scen':'Bollen stannade · klar';
    }
   }
  }
  renderer.render(scene,camera);requestAnimationFrame(frame);
 }
 const resize=()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);};
 addEventListener('resize',resize);
 $('#shot').onclick=press;$('#view').onclick=()=>setView((selected+1)%viewRefs.length);
 $('#shot').disabled=false;$('#view').disabled=false;$('#commentToggle').disabled=false;$('#loading').hidden=true;$('#status').textContent='Grafikprov · inte live';
 window.lab={
  view:setView,
  viewNames:viewRefs.map(v=>v.name),
  sites,
  tune:(from,toward,fov)=>{camera.position.fromArray(from);camera.lookAt(v(toward));camera.fov=fov;camera.updateProjectionMatrix();},
  pose,
  freezeWind:(seconds)=>{fixedWind=seconds;},
  terrainCheck,
  commentary:announcer.status,
  frameInfo:()=>({gpu:dbg?ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL):ctx.getParameter(ctx.RENDERER),stats:{...renderer.info.render},ds:ds.slice(),tuftCount,shadowTufts,terrainNodes,undergrowthCount,clippedTurf,bankSections,landforms,planting,buildings,yard:yardInfo,coastalStrata:Boolean(cliffs),sea:currentHole.seaLevel,y,ball:ball.position.toArray(),ballRotation:ball.quaternion.toArray(),pin:pin.slice(),courseMode:currentCourse.terrainMode,initialLie:surface(...start),courseId:id,holeNumber:number,start:start.slice(),shot:shot.run&&{active:shot.active,end:shot.run.end,result:shot.run.result,frames:shot.run.frames.length,events:shot.run.events.map(e=>e.kind),last:shot.last}}),
 };
 requestAnimationFrame(frame);
}
main().catch(e=>{console.error(e);step(0,'Scenen gick inte att starta: '+e.message);});
