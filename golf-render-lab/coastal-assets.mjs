import * as T from 'three';
import { pacificTerrain } from '../pebble-world.mjs';

export async function oceanSpectrum(url) {
 const response=await fetch(url);
 if(!response.ok) throw new Error('Blender ocean spectrum could not be loaded');
 const pixels=new Uint8Array(await response.arrayBuffer()),size=64;
 if(pixels.length!==size*size*4) throw new Error('Invalid Blender ocean spectrum');
 const map=new T.DataTexture(pixels,size,size);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.minFilter=map.magFilter=T.LinearFilter;
 map.needsUpdate=true;
 return map;
}

export function installCoastalProps(scene,props,spectrum,hole,wind,ground) {
 const area=new T.Vector4(-225,8,425,236),cols=384,rows=224,depth=new Uint8Array(cols*rows);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=area.x+i*area.z/(cols-1),z=area.y+j*area.w/(rows-1);
  const shore=hole.coastDistance(x,z)??-42;
  depth[j*cols+i]=Math.round(255*T.MathUtils.clamp((shore+42)/48,0,1));
 }
 const shoreMap=new T.DataTexture(depth,cols,rows,T.RedFormat);
 shoreMap.minFilter=shoreMap.magFilter=T.LinearFilter;shoreMap.needsUpdate=true;
 const sea=new T.MeshStandardMaterial({color:0xffffff,metalness:.18,roughness:.29,fog:false,envMapIntensity:1.55});
 const shared=`
 uniform float oceanClock;
 uniform sampler2D spectrum;
 varying vec2 vSeaXZ;
 vec3 mainWave(vec2 p){return texture2D(spectrum,p/95. + vec2(oceanClock*.019,oceanClock*.012)).rgb;}
 vec3 crossWave(vec2 p){return texture2D(spectrum,vec2(p.y,-p.x)/26. + vec2(-oceanClock*.030,oceanClock*.021)).rgb;}
 `;
 sea.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{oceanClock:wind,spectrum:{value:spectrum},shoreMap:{value:shoreMap},shoreArea:{value:area}});
  shader.vertexShader=shared+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vSeaXZ=(modelMatrix*vec4(position,1.)).xz;
   float range=length(vSeaXZ-cameraPosition.xz);
   float edge=(1.-smoothstep(66.,150.,range))*smoothstep(-230.,-200.,vSeaXZ.x)*
       (1.-smoothstep(105.,145.,vSeaXZ.x))*smoothstep(8.,35.,vSeaXZ.y)*(1.-smoothstep(210.,237.,vSeaXZ.y));
   transformed.y+=edge*((mainWave(vSeaXZ).r-.5)*.81+(crossWave(vSeaXZ).r-.5)*.24);
  `);
  shader.fragmentShader=shared+`
   uniform sampler2D shoreMap;
   uniform vec4 shoreArea;
   float h(vec2 p){return fract(sin(dot(mod(p,509.),vec2(12.9898,78.233)))*43758.5453);}
   float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1)),f.x),f.y);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 waterPoint=vSeaXZ,coastUV=(waterPoint-shoreArea.xy)/shoreArea.zw;
   float inCoastMap=step(0.,coastUV.x)*step(coastUV.x,1.)*step(0.,coastUV.y)*step(coastUV.y,1.);
   float signedCoast=(texture2D(shoreMap,coastUV).r*48.-42.)*inCoastMap-42.*(1.-inCoastMap);
   vec3 swell=mainWave(waterPoint),chop=crossWave(waterPoint);
   float tintNoise=noise(waterPoint*.12+vec2(oceanClock*.19,-oceanClock*.10));
   float nearShore=smoothstep(-29.,-2.,signedCoast)*inCoastMap;
   float distanceWater=length(cameraPosition.xz-waterPoint);
   float detailFade=1.-smoothstep(95.,550.,distanceWater);
   float breakDist=signedCoast+1.6*noise(waterPoint*.16)+.65*swell.r;
   float breakPhase=abs(fract(breakDist*.34-oceanClock*.29)-.5);
   float strip=(1.-smoothstep(.028,.145,breakPhase))*smoothstep(.31,.67,noise(waterPoint*.83+oceanClock*.11));
   float backwash=smoothstep(.57,.84,noise(waterPoint*1.72+vec2(oceanClock*.34,-oceanClock*.14)));
   float surf=nearShore*(strip*.75+backwash*.52);
   float whitecaps=smoothstep(.792,.935,swell.r*.70+chop.r*.30+.10*tintNoise)*.30*detailFade;
   float foamAmount=clamp(surf+whitecaps,0.,.84);
   vec3 deep=mix(vec3(.016,.052,.075),vec3(.042,.101,.132),tintNoise*.72);
   vec3 coastal=mix(deep,vec3(.030,.112,.115),nearShore*.61);
   diffuseColor.rgb=mix(coastal,vec3(.64,.74,.72),foamAmount);
  `).replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   vec2 slope=(swell.gb-.5)*mix(.36,1.08,detailFade)+vec2(-(chop.b-.5),chop.g-.5)*.80*detailFade;
   normal=normalize(mat3(viewMatrix)*vec3(-slope.x,1.,slope.y));
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor=mix(.22+.17*nearShore,.82,foamAmount);
  `).replace('#include <metalnessmap_fragment>',`
   #include <metalnessmap_fragment>
   metalnessFactor=mix(.23,.015,foamAmount);
  `);
 };
 const level=hole.seaLevel+.065;
 props.traverse(mesh=>{
  if(!mesh.isMesh||(!mesh.name.startsWith('Coastal_Shelf')&&!mesh.name.startsWith('Outer_Water')))return;
  mesh.material=sea;mesh.position.y+=level;
 });
 const stones=props.children.filter(o=>o.name.startsWith('Shore_Stone_'));
 scatterShore(scene,stones,hole,ground);
 const ball=props.getObjectByName('Golf_Ball');
 if(!ball)throw new Error('Blender golf ball missing');
 ball.castShadow=true;
 scene.add(props);
 return ball;
}


function scatterShore(scene,stones,hole,ground) {
 let state=71821;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const scattered=stones.map(()=>[]);
 const ring=[[-1.45,0],[1.45,0],[0,-1.45],[0,1.45]];
 for(let z=32;z<187;z+=2.35)for(let x=-147;x<72;x+=2.35){
  const px=x+rand()*2.2,pz=z+rand()*2.2,dd=hole.coastDistance(px,pz);
  if(dd===null||dd< -4.5||dd>2.65||rand()<.26)continue;
  const localGround=ground(px,pz);
  const y=Number.isFinite(localGround)?localGround:pacificTerrain(hole,px,pz);
  if(y<hole.seaLevel-1.42||y>hole.seaLevel+4.0)continue;
  if(ring.some(([dx,dz])=>(hole.coastDistance(px+dx,pz+dz)??99)>4.4))continue;
  const breadth=.38+Math.pow(rand(),1.45)*1.87;
  const index=Math.min(stones.length-1,Math.floor(stones.length*rand()));
  scattered[index].push([px,y+.12,pz,breadth,.43+rand()*.83,rand()*6.2831853,rand()]);
 }
 for(const [i,stone] of stones.entries()){
  stone.removeFromParent();
  if(!scattered[i].length)continue;
  const rock=new T.InstancedMesh(stone.geometry,stone.material,scattered[i].length);
  rock.name='Measured-shore stone decoration';rock.receiveShadow=true;
  const obj=new T.Object3D();
  for(const [j,[x,y,z,scale,aspect,yaw,v]] of scattered[i].entries()){
   obj.position.set(x,y,z);obj.scale.set(scale,scale*aspect,scale*(.67+.34*v));
   obj.rotation.set((v-.5)*.24,yaw,(.5-v)*.25);obj.updateMatrix();
   rock.setMatrixAt(j,obj.matrix);rock.setColorAt(j,new T.Color().setScalar(.65+.37*v));
  }
  scene.add(rock);
 }
}
