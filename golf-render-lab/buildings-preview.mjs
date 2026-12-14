import * as T from 'three';
import {loadCourse,selectHole,height,surface} from '../course.mjs';
import {linksSky} from '../links-sky.mjs';
import {linksTurf} from '../links-turf.mjs';
import {loadBuildings,installBuildings} from './buildings.mjs';

const scenes={
  pebble:['pebble-beach',18,259485342,'Pebble Beach · hål 18'],
  old:['st-andrews-old',18,-1800,'St Andrews Old Course · hål 18'],
  links:['royal-county-down',18,1274592701,'Royal County Down · hål 18'],
  sand:['emirates-majlis',18,1135618460,'Emirates Majlis · hål 18'],
};
const chosen=scenes[new URLSearchParams(location.search).get('course')]??scenes.pebble;
const [key,index,target,title]=chosen;
const v=(x,y,z)=>new T.Vector3(x,y,z),$=s=>document.querySelector(s);

function land(scene,terrain,c,turf){
 const nx=150,dx=2.2,s=new T.PlaneGeometry(nx*dx,nx*dx,nx,nx);
 s.rotateX(-Math.PI*.50);s.translate(c[0],0,c[1]);
 const p=s.getAttribute('position'),uv=s.getAttribute('uv'),tint=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),h=terrain.height(x,z);
  p.setY(i,h);
  uv.setXY(i,x*.74,z*.74);
  const type=terrain.surface(x,z);
  const lit=new T.Color(type==='green'?0x879a50:type==='fairway'?0x859349:type==='sand'?0xc7aa81:target===scenes.sand[2]?0xb69b64:0x7d7a49);
  lit.multiplyScalar(.91+.068*Math.sin(x*.73+z*.37));
  tint.push(lit.r,lit.g,lit.b);
 }
 s.setAttribute('color',new T.Float32BufferAttribute(tint,3));s.computeVertexNormals();
 const ground=new T.Mesh(s,new T.MeshStandardMaterial({map:turf,vertexColors:true,roughness:.93}));
 ground.receiveShadow=true;scene.add(ground);
 if(Number.isFinite(terrain.seaLevel)){
  const water=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.MeshStandardMaterial({color:0x275873,roughness:.43}));
  water.rotation.x=-Math.PI*.50;water.position.set(c[0],terrain.seaLevel+.02,c[1]);scene.add(water);
 }
}

try{
 const initial=key==='st-andrews-old'?import('../course.mjs').then(m=>m.getCourse(key)):loadCourse(key);
 const [course,kit,sky,turf]=await Promise.all([initial,loadBuildings(),new T.TextureLoader().loadAsync(linksSky),
    new T.TextureLoader().loadAsync(linksTurf)]);
 selectHole(index,key);
 const raw=course.holes[index-1],h={...raw,courseId:key,height:raw.height??height,surface:raw.surface??surface};
 const source=raw.scenery?.()?.polygons?.find(p=>p.id===target);
 const center=source?source.outline.reduce((a,p)=>[a[0]+p[0]/source.outline.length,a[1]+p[1]/source.outline.length],[0,0]):
   [h.pin[0]-18,h.pin[1]+36];
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,innerWidth/innerHeight,.1,1200);
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(1.3,devicePixelRatio));
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.25;$('#stage').append(renderer.domElement);
 scene.background=sky;scene.environment=sky;scene.backgroundIntensity=.83;scene.environmentIntensity=.58;
 sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping;
 turf.colorSpace=T.SRGBColorSpace;turf.wrapS=turf.wrapT=T.RepeatWrapping;turf.anisotropy=8;
 scene.fog=new T.FogExp2(0xa6abad,.0034);
 const bases=(source?.outline??[center]).map(p=>h.height(...p)).sort((a,b)=>a-b),y=bases[Math.floor(bases.length/2)];
 const installed=installBuildings(scene,kit,h,h.height,{anchor:center,radius:180,courseId:key,detailDistance:127});
 land(scene,h,center,turf);
 const sun=new T.DirectionalLight(0xffdfb9,3.2);
 sun.position.set(center[0]-25,y+27,center[1]-32);sun.target.position.set(center[0],y,center[1]);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 Object.assign(sun.shadow.camera,{near:1,far:130,left:-81,right:81,top:82,bottom:-82});
 sun.shadow.normalBias=.021;scene.add(sun,sun.target,new T.HemisphereLight(0xd8e2f1,0xa48d69,1.05));
 const building=installed.plan.find(p=>p.id===target);
 const {camera:from,target:to}=installed.sites.find(p=>p.id===target);
 const place=(from,to,fov=42)=>{
  camera.position.fromArray(from);camera.lookAt(v(...to));camera.fov=fov;camera.updateProjectionMatrix();renderer.render(scene,camera);
 };
 place(from,to,target===scenes.pebble[2]?46:43);
 const shadowCount=installed.group.children.length;
 $('#title').textContent=title;
 $('#status').textContent=building.source==='mapped'?'Illustrerad arkitektur · inmätta kartkonturer':'Illustrerad arkitektur · spelets befintliga stadsläge';
 window.buildingPreview={place,stats:()=>({models:kit.templates.size,materials:kit.materials.size,structures:installed.count,
     drawGroups:shadowCount,props:installed.instances,triangles:installed.triangles,
     footprint:building.outer,center,base:y,active:building.character,sites:installed.sites,renderer:renderer.info.render})};
 window.addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.render(scene,camera);});
}catch(e){
 $('#status').textContent='Kunde inte ladda byggnader: '+e.message;
 console.error(e);
}
