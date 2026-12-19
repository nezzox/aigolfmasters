import {drawRobot,robotPose,robotHelmetCenter} from './robot3d.mjs';
import {makeProgram,lookAxes} from './view3d.mjs';
import {makeBlenderArmor} from './native-blender-robot.mjs';

const vert=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 pigment;
layout(location=2) in float finish;
layout(location=3) in vec3 normal;
layout(location=5) in vec2 armorTexcoord;
uniform bool armorPass;
uniform mat4 armorModel;
uniform mat3 armorNormal;
uniform vec3 armorPigment;
uniform vec3 center, rightDir, upDir, eyeDir;
uniform vec2 scale;
out vec3 p,c,n;
out vec2 armorUV;
flat out int surfaceType;
void main(){
 p=armorPass?(armorModel*vec4(position,1.)).xyz:position;
 c=armorPass?armorPigment:pigment;
 n=armorPass?armorNormal*normal:normal;
 armorUV=armorTexcoord;
 surfaceType=int(finish+.5);
 vec3 d=p-center;
 gl_Position=vec4(dot(d,rightDir)*scale.x,dot(d,upDir)*scale.y,-dot(d,eyeDir)*.42,1.);
}`;
const frag=`#version 300 es
precision highp float;
in vec3 p,c,n;flat in int surfaceType;
in vec2 armorUV;
uniform vec3 rightDir,upDir,eyeDir;
uniform bool animeStyle,armorPass,armorHasMap;
uniform sampler2D armorMap;
out vec4 outColor;
void main(){
 vec3 N=dot(n,n)>.001?normalize(n):normalize(cross(dFdx(p),dFdy(p)));
 if(dot(N,eyeDir)<0.)N=-N;
 // Long softboxes separate gloss from dark elastomer and reveal how the
 // curved shells change as the player turns the preview.
 vec3 key=normalize(eyeDir*.83-rightDir*.72+upDir*1.14);
 if(animeStyle){
   // Match the course's anime palette under a fixed workshop light, rather
   // than reflecting a different room in the same ceramic and visor.
   vec3 base=pow(clamp(c,0.,1.),vec3(2.2));
   if(surfaceType==21)base=min(vec3(.94),base*1.1);
   if(armorPass&&armorHasMap)base*=mix(vec3(.64),vec3(1.05),texture(armorMap,armorUV).rgb);
   if(surfaceType==5||surfaceType==21)
    base+=vec3(.006,.007,.008)*(1.-smoothstep(.035,.33,max(c.r,max(c.g,c.b))));
   vec3 pigment=pow(max(base,0.),vec3(1./2.2));
   float light=.17+.83*max(0.,dot(N,key));
   float mid=smoothstep(.43,.48,light),bright=smoothstep(.69,.735,light);
   vec3 ink=mix(vec3(.61,.74,.96),vec3(.91,.97,.99),mid);
   ink=mix(ink,vec3(1.09,1.08,.99),bright);
   vec3 ceramic=mix(vec3(.44,.53,.74),vec3(.88,.91,1.),mid);
   ceramic=mix(ceramic,vec3(1.,.969,.857),bright);
   float white=smoothstep(.33,.73,dot(pigment,vec3(.21,.72,.07)));
   float contour=1.-smoothstep(.065,.195,max(0.,dot(N,eyeDir)));
   vec3 color=mix(mix(pigment*ink,ceramic,white*.83),vec3(.075,.118,.218),contour*.72);
   if(surfaceType==35)color+=vec3(.085,.29,.45)*smoothstep(.60,.68,dot(N,normalize(key+eyeDir)))*(1.-contour);
   if(surfaceType==4)color=mix(color,pigment,.45);
   outColor=vec4(color,1.);return;
 }
 vec3 rimLight=normalize(rightDir*.93-eyeDir*.68+upDir*.42);
 float lambert=max(.0,dot(N,key)), rim=max(0.,dot(N,rimLight));
 float fresnel=pow(1.-clamp(dot(N,eyeDir),0.,1.),3.);
 float sharp=surfaceType==0?105.:surfaceType==1?17.:surfaceType==2?13.:62.;
 float spec=pow(max(0.,dot(N,normalize(key+eyeDir))),sharp);
 float soft=pow(max(0.,dot(N,normalize(rimLight+eyeDir))),11.);
 vec3 reflected=reflect(-eyeDir,N);
 float strip=smoothstep(.35,.68,dot(reflected,key))*
   exp(-17.*pow(dot(reflected,normalize(rightDir*.89+eyeDir*.30))+.34,2.));
 float dark=1.-smoothstep(.055,.38,max(c.r,max(c.g,c.b)));
 float sheen=surfaceType==5?0.:surfaceType==2?.09:surfaceType==1?mix(.13,.027,dark):.70;
 vec3 base=pow(clamp(c,0.,1.),vec3(2.2));
 if(surfaceType==1||surfaceType==5)base+=vec3(.006,.007,.008)*dark;
 vec3 lit=base*(vec3(.27,.32,.37)+vec3(1.34,1.26,1.18)*lambert+vec3(.18,.30,.42)*rim);
 lit+=sheen*(vec3(1.,.92,.81)*(.68*spec+.34*strip)+vec3(.40,.63,.89)*(.17*soft+.115*fresnel));
 if(surfaceType==4)lit+=base*.65;
 outColor=vec4(pow(lit/(1.+.18*lit),vec3(1./2.2)),1.);
}`;

const finishes={lacquer:0,ceramic:1,rubber:2,metal:3,emissive:4,matte:5,visor:35};
function triSurface(a,c,finish,points,normals){
 for(let i=0;i<points.length;i++)a.push(...points[i],...c,...(normals?.[i]??[0,0,0]),finishes[finish]??3);
}
// A workshop model lives on its own level floor, not the current hole's tee.
const studioPose={robot:[0,0],aim:[0,100],groundHeight:()=>0,studio:true,phase:'studio'};
const faceCenter=robotHelmetCenter(robotPose(studioPose));
const studioArt={
 triSurface,
 tri:(a,c,...pts)=>triSurface(a,c,'metal',pts),
 quad:(a,c,p,q,r,s)=>triSurface(a,c,'metal',[p,q,r,p,r,s]),
};

export function robotStudio(canvas,{anime=false,linksTrim=()=>false}={}){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false});
 if(!gl)throw Error('The robot preview requires WebGL 2.');
 const program=makeProgram(gl,vert,frag),vao=gl.createVertexArray(),buffer=gl.createBuffer();
 const loc=Object.fromEntries(['center','rightDir','upDir','eyeDir','scale','animeStyle','armorMap'].map(k=>[k,gl.getUniformLocation(program,k)]));
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 for(const [loc,size,offset] of [[0,3,0],[1,3,12],[2,1,36],[3,3,24]]){
  gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,40,offset);
 }
 let parts,faceCloseUp=false,angle=.43,rotation=null,pending=false,modelKey='',count=0;
 let armor=null;
 const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(render);}};
 if(anime&&document.querySelector('script[type="importmap"][data-native-3d]'))
  makeBlenderArmor(gl,{scene:program}).then(asset=>{armor=asset;schedule();})
   .catch(error=>console.warn('Kept procedural workshop robot.',error));
 function render(){
  pending=false;
  if(!parts||!canvas.clientWidth||!canvas.clientHeight)return;
  const scale=Math.min(2,window.devicePixelRatio||1);
  const w=Math.ceil(canvas.clientWidth*scale),h=Math.ceil(canvas.clientHeight*scale);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const armorPreview=anime&&linksTrim();
  const key=JSON.stringify([parts,!!armor,armorPreview]);
  if(key!==modelKey){
   const data=[];
   drawRobot(data,{...studioPose,parts,anime,armorPreview},{...studioArt,blenderArmor:armor?.update});
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
   count=data.length/10;modelKey=key;
  }
  const center=faceCloseUp?faceCenter:[-.75,1.015,0],rad=2.6,yaw=angle-(faceCloseUp?.34:0);
  const eye=[center[0]+Math.cos(yaw)*rad,center[1]+.28,center[2]+Math.sin(yaw)*rad];
  const {r,k,u}=lookAxes(eye,center),fit=Math.min(.93,w/h*2.35)*(faceCloseUp?3.65:1);
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.useProgram(program);gl.bindVertexArray(vao);
  gl.uniform3fv(loc.center,center);gl.uniform3fv(loc.rightDir,r);gl.uniform3fv(loc.upDir,u);
  gl.uniform3fv(loc.eyeDir,k);gl.uniform2f(loc.scale,h/w*fit,fit);
  gl.uniform1i(loc.animeStyle,Number(anime));gl.uniform1i(loc.armorMap,2);
  gl.drawArrays(gl.TRIANGLES,0,count);armor?.draw(false);
  canvas.dataset.style=anime?'anime':'studio';
  canvas.dataset.robotRenderer=armor?'blender':'procedural';
 }
 canvas.addEventListener('pointerdown',e=>{rotation={id:e.pointerId,x:e.clientX,angle};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(rotation?.id===e.pointerId){angle=rotation.angle+(e.clientX-rotation.x)*.012;schedule();}});
 for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,()=>{rotation=null;});
 canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();angle+=e.key==='ArrowLeft'?-.20:.20;schedule();});
 new ResizeObserver(schedule).observe(canvas);
 return (next,close=false)=>{parts=next;faceCloseUp=close;schedule();};
}
