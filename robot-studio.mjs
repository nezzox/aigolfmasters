import {drawRobot,robotPose} from './robot3d.mjs';
import {makeProgram,lookAxes} from './view3d.mjs';

const vert=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 pigment;
layout(location=2) in vec3 normal;
layout(location=3) in float finish;
uniform vec3 center, rightDir, upDir, eyeDir;
uniform vec2 scale;
out vec3 p,c,n;
flat out int surfaceType;
void main(){
 p=position;c=pigment;n=normal;surfaceType=int(finish+.5);
 vec3 d=position-center;
 gl_Position=vec4(dot(d,rightDir)*scale.x,dot(d,upDir)*scale.y,-dot(d,eyeDir)*.42,1.);
}`;
const frag=`#version 300 es
precision highp float;
in vec3 p,c,n;flat in int surfaceType;
uniform vec3 rightDir,upDir,eyeDir;
out vec4 outColor;
void main(){
 vec3 N=dot(n,n)>.001?normalize(n):normalize(cross(dFdx(p),dFdy(p)));
 if(dot(N,eyeDir)<0.)N=-N;
 // Long softboxes separate gloss from dark elastomer and reveal how the
 // curved shells change as the player turns the preview.
 vec3 key=normalize(eyeDir*.83-rightDir*.72+upDir*1.14);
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

const finishes={lacquer:0,ceramic:1,rubber:2,metal:3,emissive:4,matte:5};
function triSurface(a,c,finish,points,normals){
 for(let i=0;i<points.length;i++)a.push(...points[i],...c,...(normals?.[i]??[0,0,0]),finishes[finish]??3);
}
// A workshop model lives on its own level floor, not the current hole's tee.
const studioPose={robot:[0,0],aim:[0,100],groundHeight:()=>0,studio:true,phase:'studio'};
const faceCenter=robotPose(studioPose).head;
const studioArt={
 triSurface,
 tri:(a,c,...pts)=>triSurface(a,c,'metal',pts),
 quad:(a,c,p,q,r,s)=>triSurface(a,c,'metal',[p,q,r,p,r,s]),
};

export function robotStudio(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false});
 if(!gl)throw Error('The robot preview requires WebGL 2.');
 const program=makeProgram(gl,vert,frag),vao=gl.createVertexArray(),buffer=gl.createBuffer();
 const loc=Object.fromEntries(['center','rightDir','upDir','eyeDir','scale'].map(k=>[k,gl.getUniformLocation(program,k)]));
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 [3,3,3,1].forEach((size,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,40,i*12);});
 let parts,faceCloseUp=false,angle=.43,rotation=null,pending=false,modelKey='',count=0;
 const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(render);}};
 function render(){
  pending=false;
  if(!parts||!canvas.clientWidth||!canvas.clientHeight)return;
  const scale=Math.min(2,window.devicePixelRatio||1);
  const w=Math.ceil(canvas.clientWidth*scale),h=Math.ceil(canvas.clientHeight*scale);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const key=JSON.stringify(parts);
  if(key!==modelKey){
   const data=[];
   drawRobot(data,{...studioPose,parts},studioArt);
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
   count=data.length/10;modelKey=key;
  }
  const center=faceCloseUp?faceCenter:[-.75,.953,0],rad=2.6;
  const eye=[center[0]+Math.cos(angle)*rad,center[1]+.28,center[2]+Math.sin(angle)*rad];
  const {r,k,u}=lookAxes(eye,center),fit=Math.min(.93,w/h*2.35)*(faceCloseUp?3.2:1);
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.useProgram(program);gl.bindVertexArray(vao);
  gl.uniform3fv(loc.center,center);gl.uniform3fv(loc.rightDir,r);gl.uniform3fv(loc.upDir,u);
  gl.uniform3fv(loc.eyeDir,k);gl.uniform2f(loc.scale,h/w*fit,fit);gl.drawArrays(gl.TRIANGLES,0,count);
 }
 canvas.addEventListener('pointerdown',e=>{rotation={id:e.pointerId,x:e.clientX,angle};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(rotation?.id===e.pointerId){angle=rotation.angle+(e.clientX-rotation.x)*.012;schedule();}});
 for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,()=>{rotation=null;});
 canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();angle+=e.key==='ArrowLeft'?-.20:.20;schedule();});
 new ResizeObserver(schedule).observe(canvas);
 return (next,close=false)=>{parts=next;faceCloseUp=close;schedule();};
}
