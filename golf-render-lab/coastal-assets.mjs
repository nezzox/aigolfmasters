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

export function makeShoreMap(hole,wide){
 const area=wide?new T.Vector4(-317,-34,503,275):new T.Vector4(-225,8,425,236);
 const cols=512,rows=288,depth=new Uint8Array(cols*rows);
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=area.x+i*area.z/(cols-1),z=area.y+j*area.w/(rows-1);
  const shore=hole.coastDistance(x,z)??-42;
  depth[j*cols+i]=Math.round(255*T.MathUtils.clamp((shore+42)/48,0,1));
 }
 const shoreMap=new T.DataTexture(depth,cols,rows,T.RedFormat);
 shoreMap.minFilter=shoreMap.magFilter=T.LinearFilter;shoreMap.needsUpdate=true;
 return {shoreMap,area,seaLevel:hole.seaLevel};
}

// DEM in the swash zone is not bathymetry. Hide shallow land triangles
// leaking through wave troughs seaward of the mapped shoreline.
export function maskOffshore(material,shore){
 const compile=material.onBeforeCompile.bind(material);
 material.onBeforeCompile=shader=>{
  compile(shader);
  Object.assign(shader.uniforms,{
   coastCut:{value:shore.shoreMap},coastCutArea:{value:shore.area},coastSea:{value:shore.seaLevel},
  });
  shader.vertexShader='varying vec3 vCoastLand;\n'+shader.vertexShader.replace('#include <project_vertex>',
   'vCoastLand=(modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>');
  shader.fragmentShader='varying vec3 vCoastLand; uniform sampler2D coastCut; uniform vec4 coastCutArea; uniform float coastSea;\n'
   +shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   vec2 cut=(vCoastLand.xz-coastCutArea.xy)/coastCutArea.zw;
   float wetSide=texture2D(coastCut,cut).r*48.-42.;
   if(all(greaterThan(cut,vec2(.0))) && all(lessThan(cut,vec2(1.))) &&
      wetSide<-.63 && vCoastLand.y<coastSea+2.7) discard;
   `);
 };
}

export function coastalSky(scene,texture){
 const shell=new T.Mesh(new T.SphereGeometry(800,32,16),new T.ShaderMaterial({
  uniforms:{panorama:{value:texture}},side:T.BackSide,depthWrite:false,transparent:false,
  vertexShader:`varying vec3 vSkyRay;
    void main(){vSkyRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 vSkyRay;uniform sampler2D panorama;
    void main(){
     vec3 ray=normalize(vSkyRay);
     float lon=atan(ray.z,ray.x)-.54,lat=asin(ray.y);
     float u=fract(lon*.15915494+.5), v=lat*.31830989+.5;
     vec3 clouds=texture2D(panorama,vec2(clamp(u,.003,.997),v)).rgb;
     // Wrap the photograph without a sharp edge through the coastal camera.
     float nearSeam=1.-smoothstep(.0,.053,min(u,1.-u));
     vec3 seamMix=mix(texture2D(panorama,vec2(.003,v)).rgb,
                      texture2D(panorama,vec2(.997,v)).rgb,.50);
     clouds=mix(clouds,seamMix,nearSeam);
     float luma=dot(clouds,vec3(.2126,.7152,.0722));
     clouds=mix(vec3(luma),clouds,.69)*vec3(.83,.82,.79);
     vec3 haze=vec3(.35,.391,.418);
     float warm=pow(max(0.,dot(ray.xz,normalize(vec2(-.61,.80)))),4.);
     haze=mix(haze,vec3(.53,.438,.34),warm*.66);
     clouds=mix(clouds,haze,.75*exp(-abs(ray.y)*10.));
     gl_FragColor=vec4(clouds,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`,
 }));
 shell.frustumCulled=false;shell.renderOrder=-10;
 shell.onBeforeRender=(_renderer,_scene,camera)=>{
  shell.matrixWorld.setPosition(camera.position);
 };
 scene.add(shell);
}

export function installCoastalProps(scene,props,spectrum,hole,wind,ground,cliffs,shore) {
 const {shoreMap,area}=shore;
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
   float nearShore=smoothstep(-23.,-2.,signedCoast)*inCoastMap;
   float distanceWater=length(cameraPosition.xz-waterPoint);
   float detailFade=1.-smoothstep(95.,550.,distanceWater);
   float breakDist=signedCoast+2.2*noise(waterPoint*.19)+1.4*swell.r;
   float breakPhase=abs(fract(breakDist*.34-oceanClock*.29)-.5);
   float strip=(1.-smoothstep(.028,.145,breakPhase))*smoothstep(.31,.67,noise(waterPoint*.83+oceanClock*.11));
   float backwash=smoothstep(.57,.84,noise(waterPoint*1.72+vec2(oceanClock*.34,-oceanClock*.14)));
   float surf=nearShore*(strip*.75+backwash*.52);
   ${cliffs?`// Foam fractures on the rock contour, instead of forming a repetitive grid.
   float beach=1.-smoothstep(2.2,14.,abs(signedCoast+1.6));
   float contour=abs(fract((signedCoast+2.35*noise(waterPoint*.28))*.38-oceanClock*.23)-.50);
   float surge=(1.-smoothstep(.024,.23,contour))*smoothstep(.27,.65,noise(waterPoint*.48+vec2(-oceanClock*.14,.0)));
   float lace=noise(waterPoint*vec2(4.5,2.4)+vec2(oceanClock*.44,-oceanClock*.28));
   surf=nearShore*(.31*strip+.21*backwash)+beach*surge*(.30+.60*lace);
   `:''}
   float whitecaps=smoothstep(.792,.935,swell.r*.70+chop.r*.30+.10*tintNoise)*.30*detailFade;
   float foamAmount=clamp(surf+whitecaps,0.,.84);
   vec3 deep=mix(vec3(.016,.052,.075),vec3(.042,.101,.132),tintNoise*.72);
   vec3 coastal=mix(deep,vec3(.030,.112,.115),nearShore*.61);
   diffuseColor.rgb=mix(coastal,vec3(.58,.68,.67),foamAmount);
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
 if(cliffs)installCliffStrata(scene,cliffs);
 scatterShore(scene,stones,hole,ground,cliffs);
 const ball=props.getObjectByName('Golf_Ball');
 if(!ball)throw new Error('Blender golf ball missing');
 ball.castShadow=true;
 scene.add(props);
 return ball;
}


function scatterShore(scene,stones,hole,ground,cliffs) {
 let state=71821;
 const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const scattered=stones.map(()=>[]);
 const ring=[[-1.45,0],[1.45,0],[0,-1.45],[0,1.45]];
 for(let z=32;z<187;z+=2.35)for(let x=-147;x<72;x+=2.35){
  const px=x+rand()*2.2,pz=z+rand()*2.2,dd=hole.coastDistance(px,pz);
  if(dd===null||dd< -4.5||dd>2.65||rand()<(cliffs ? .83 : .26))continue;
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

function installCliffStrata(scene,cliffs) {
 const rock=cliffs.getObjectByName('Pebble7_Connected_Rock_Strata');
 if(!rock)throw new Error('Blender coast has no connected strata');
 rock.traverse(mesh=>{
  if(!mesh.isMesh)return;
  mesh.receiveShadow=true;
  const mat=mesh.material;
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vRockPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvRockPoint=(modelMatrix*vec4(position,1.)).xyz;');
   shader.fragmentShader=`varying vec3 vRockPoint;
    float rockHash(vec3 v){v=fract(v*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
    float rockGrain(vec3 p){
     vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
     return mix(mix(mix(rockHash(i),rockHash(i+vec3(1,0,0)),f.x),
                    mix(rockHash(i+vec3(0,1,0)),rockHash(i+vec3(1,1,0)),f.x),f.y),
                mix(mix(rockHash(i+vec3(0,0,1)),rockHash(i+vec3(1,0,1)),f.x),
                    mix(rockHash(i+vec3(0,1,1)),rockHash(i+vec3(1,1,1)),f.x),f.y),f.z);
    }
    `+shader.fragmentShader
    .replace('#include <color_fragment>',`
    #include <color_fragment>
    float chips=rockGrain(vRockPoint*vec3(6.,10.,6.));
    float bed=(vRockPoint.y+17.076)*1.96+vRockPoint.x*.034-vRockPoint.z*.042;
    bed+=.27*rockGrain(vRockPoint*.20)+.13*rockGrain(vRockPoint*.87);
    float ledge=smoothstep(.57,.98,sin(bed*6.28318));
    float stones=.52*rockGrain(vRockPoint*vec3(1.7,3.8,1.7))+.48*chips;
    float distanceFade=1.-smoothstep(34.,122.,length(vRockPoint-cameraPosition));
    diffuseColor.rgb*=.84+stones*.42-ledge*.12-vec3(.027,.009,.0)*chips;
    `)
    .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    float bump=distanceFade*(stones*.027-ledge*.025);
    vec3 a=cross(dFdy(vViewPosition),normal),b=cross(normal,dFdx(vViewPosition));
    float w=dot(dFdx(vViewPosition),a);
    if(abs(w)>.0000001) normal=normalize(normal-(a*dFdx(bump)+b*dFdy(bump))/w*.70);
    `)
    .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(.56,.94,smoothstep(-17.05,-14.5,vRockPoint.y));
    `);
  };
 });
 scene.add(cliffs);
}
