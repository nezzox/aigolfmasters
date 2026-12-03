import {height,surface,bounds,burnZ,pin} from './course.mjs';
import {drawRobot} from './robot3d.mjs';
import {MAT,buildWorld} from './world-art.mjs';
import {worldMaterials} from './world-materials.mjs';

const vertex=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 col;
layout(location=2) in float kind;
layout(location=3) in vec4 terrainNormal;
uniform mat4 vp;
out vec3 c;
out vec3 pos;
flat out int material;
out vec4 groundData;
void main(){pos=p;c=col;material=int(kind+.5);groundData=terrainNormal;gl_Position=vp*vec4(p,1.);}
`;
const fragment=`#version 300 es
precision highp float;
in vec3 c;
in vec3 pos;
flat in int material;
in vec4 groundData;
uniform vec3 eye, rightDir, upDir, forwardDir, sun;
uniform float wet, elapsed, skyPass, robotShadowOn;
uniform vec2 size, rayScale;
uniform mat4 staticLight, robotLight;
uniform sampler2D turfMap, roughMap, stoneMap, skyMap, staticShadow, robotShadow, leafMap;
out vec4 outColor;
const float PI=3.1415926536;
vec3 linearColor(vec3 a){return pow(max(a,0.),vec3(2.2));}
vec3 toDisplay(vec3 a){return pow(max(a,0.),vec3(1./2.2));}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 vec4 d=vec4(i.x+i.y*57.,i.x+1.+i.y*57.,i.x+(i.y+1.)*57.,i.x+1.+(i.y+1.)*57.);
 vec4 v=fract(d*.318309886); v=fract(v*(v+19.19)*48.31);
 return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
}
vec3 skyColor(vec3 ray){
 float u=fract(.5+atan(ray.z,ray.x)/(2.*PI)+.482);
 float v=acos(clamp(ray.y,-1.,1.))/PI;
 vec3 photo=texture(skyMap,vec2(u,clamp(v-.035*smoothstep(.03,.24,ray.y),.0,.501))).rgb;
 float luma=dot(photo,vec3(.21,.72,.07));
 photo=mix(vec3(luma),photo,1.30);
 photo=pow(clamp(photo,0.,1.),vec3(.87));
 float glow=pow(max(0.,dot(ray,sun)),19.)*.22;
 photo+=glow*vec3(1.,.72,.38);
 vec3 overcast=mix(vec3(.64,.69,.70),vec3(.39,.46,.54),smoothstep(0.,.86,ray.y));
 overcast*=mix(.68,1.10,dot(photo,vec3(.22,.71,.07)));
 vec3 fair=mix(vec3(.67,.75,.82),photo,smoothstep(-.008,.086,ray.y));
 return mix(fair,overcast,wet*.92);
}
float visibility(sampler2D map,mat4 camera,float stepSize,float bias){
 vec4 clip=camera*vec4(pos,1.);
 vec3 uvz=clip.xyz*.5+.5;
 if(any(lessThan(uvz,vec3(.004)))||any(greaterThan(uvz,vec3(.996))))return 1.;
 float d=uvz.z-bias;
 vec2 x=vec2(stepSize,0.),y=vec2(0.,stepSize);
 return (step(d,texture(map,uvz.xy+x+y).r)+step(d,texture(map,uvz.xy+x-y).r)
       +step(d,texture(map,uvz.xy-x+y).r)+step(d,texture(map,uvz.xy-x-y).r))*.25;
}
void main(){
 if(skyPass>.5){
   vec2 film=(gl_FragCoord.xy/size*2.-1.)*rayScale;
   vec3 ray=normalize(forwardDir+film.x*rightDir+film.y*upDir);
   vec3 bg=skyColor(ray);
   vec2 p=gl_FragCoord.xy/size;
   float vignette=1.-.085*dot(p-.5,p-.5);
   outColor=vec4(bg*vignette,1.);
   return;
 }
 vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
 if(!gl_FrontFacing)n=-n;
 vec3 toEye=eye-pos;float dist=length(toEye);
 vec3 view=toEye/max(dist,.001);
 if(dot(n,view)<0.)n=-n;
 vec3 base=linearColor(clamp(c,0.,1.));
 float rough=.82, metal=0., foliage=0.;
 bool lawn=material==1||material==2;
 bool trueGround=material==1;
 if(lawn){
   vec2 p=pos.xz;
   vec2 a=p*1.12,b=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)*.46;
   float irregular=trueGround?groundData.w:.92;
   if(trueGround)n=normalize(groundData.xyz);
   float detailed=texture(turfMap,a).r,t2=texture(roughMap,b).r;
   float g=mix(detailed,t2,.24+irregular*.49);
   float coarse=noise(p*.51)*.39+noise(p*.164)*.40+noise(p*.052)*.21;
   float sc=1.36+irregular*.2;
   float mow=1.+.037*(1.-irregular)*smoothstep(-.4,.4,sin((p.x*.37+p.y*.34)*PI));
   float v=(1.+((g-.43)*1.48+(coarse-.5)*.31)*sc)*mow;
   base*=v;
   base=mix(base,base*vec3(1.48,1.08,.72),smoothstep(.48,.82,coarse)*(.31+irregular*.45));
   vec2 normalDetail=vec2(texture(turfMap,a+vec2(.017,0.)).r-detailed,texture(turfMap,a+vec2(0.,.017)).r-detailed);
   n=normalize(n+vec3(normalDetail.x,0.,normalDetail.y)*.27*exp2(-dist*.043));
   base*=1.-wet*.25;
   rough=mix(.91,.42,wet*(.75+.25*coarse));
 }else if(material==3||material==15){
   vec2 q=pos.xz*(material==15?.29:1.);float t=elapsed;
   n=normalize(vec3(.071*sin(q.x*4.4-t*5.)+.038*sin(dot(q,vec2(7.5,4.0))+t*1.9),
     1.,.092*cos(q.y*5.0+q.x*3.1+t*3.7)+.035*sin(q.x*14.+q.y*8.-t*4.)));
   vec3 reflection=linearColor(skyColor(reflect(-view,n)));
   float f=mix(.12,.89,pow(1.-max(0.,dot(n,view)),3.));
   vec3 under=vec3(.036,.073,.065)*(.84+.23*noise(q*5.4));
   vec3 outLinear=mix(under,reflection,f);
   float glint=pow(max(0.,dot(sun,reflect(-view,n))),95.)*(1.-wet*.52);
   float flow=pow(max(0.,sin(q.x*1.27+q.y*12.7-t*1.18)),8.)*.046;
   vec3 w=toDisplay(outLinear+vec3(.85,.76,.53)*glint+flow);
   if(material==15)w=mix(w,vec3(.44,.60,.68),(.48+wet*.2)*smoothstep(80.,660.,dist));
   outColor=vec4(w,1.);
   return;
 }else if(material==4){
   float spot=noise(pos.xz*15.+pos.y*7.2)*.44+noise(pos.xz*3.+pos.y*2.7)*.56;
   base*=.69+.66*spot;
   foliage=1.;rough=.91;
 }else if(material==14){
   n=normalize(vec3(0.,1.,0.)*.83+n*.24);
   base*=.98;foliage=.5;rough=.94;
 }else if(material==13){
   vec4 leaf=texture(leafMap,c.xy);
   if(leaf.a<.32)discard;
   base=linearColor(leaf.rgb)*(.59+c.z*.69);
   foliage=1.;rough=.89;
 }else if(material==5||material==6){
   vec3 w=pow(abs(n),vec3(4.));
   w/=max(.001,w.x+w.y+w.z);
   vec3 photo=texture(stoneMap,pos.zy*.55).rgb*w.x+texture(stoneMap,pos.xz*.55).rgb*w.y+texture(stoneMap,pos.xy*.55).rgb*w.z;
   if(material==5){
    base*=mix(vec3(.70),photo*1.54,.66);
   }else{
    vec2 p=pos.xz;
    float seam=(1.-smoothstep(.04,.09,distance(fract(p.y*3.2+p.x*.03),.06)));
    base*=.74+photo.r*.52-.13*seam;
   }
   rough=mix(.88,.52,wet);
 }else if(material==7){
   vec3 rr=linearColor(skyColor(reflect(-view,n)));
   base=mix(base,rr,.39+.55*pow(1.-abs(dot(n,view)),4.));
   rough=.15;metal=.28;
 }else if(material==9){
   metal=.52;rough=.37;
 }else if(material==10){
   rough=.79;
 }else if(material==11){
   vec2 grid=(pos.xy+pos.z*.29)*180.;
   base*=.88+.12*smoothstep(.15,.43,length(fract(grid)-.5));
   rough=.64;
 }
 vec3 ambientSky=mix(vec3(.32,.43,.58),vec3(.52,.56,.58),wet);
 float up=.53+.47*max(n.y,0.);
 float NoL=max(0.,dot(n,sun)),NoV=max(.05,dot(n,view));
 vec3 h=normalize(sun+view);
 float NoH=max(0.,dot(n,h)), VoH=max(0.,dot(view,h));
 float bias=0.00032+.0010*(1.-NoL);
 float shadow=visibility(staticShadow, staticLight, 1./1536.,bias);
 if(robotShadowOn>.5 && (lawn||material==5||material==4||material==11||material==13))
  shadow=min(shadow,visibility(robotShadow,robotLight,1./512.,.0009+.0020*(1.-NoL)));
 float clearPatch=lawn?mix(.90,1.12,smoothstep(.16,.88,noise(pos.xz*.0105+vec2(.73,.19)))):1.;
 float sunAmt=(1.-wet*.83)*clearPatch*(mix(.15,1.,shadow));
 vec3 F0=mix(vec3(.042),base,metal);
 vec3 F=F0+(1.-F0)*pow(1.-VoH,5.);
 float a=rough*rough,a2=a*a;
 float spec=a2/(PI*pow(max(.002,NoH*NoH*(a2-1.)+1.),2.));
 float fres=max(.15,NoV+NoL);
 vec3 directColor=mix(vec3(1.80,1.45,.95),vec3(.79,.88,1.00),wet);
 vec3 diffuse=base*(ambientSky*up+NoL*sunAmt*directColor*(1.-metal*.65));
 diffuse+=base*max(0.,dot(-n,sun))*.21*foliage*sunAmt;
 vec3 reflected=vec3(0.);
 if(metal>.05||material==7||(lawn&&wet>.07)){
   reflected=linearColor(skyColor(reflect(-view,n)))*(.07+metal*.61+wet*.055)*(1.-rough*.53);
   reflected*=mix(.32,.90,up);
   if(metal>.4)reflected*=vec3(.11)+sqrt(base)*.82;
 }
 vec3 lit=diffuse+sunAmt*directColor*F*min(3.,spec*NoL/fres)*.72+reflected+max(c-1.,0.)*.83;
 lit=lit/(1.+.16*lit);
 vec3 srgb=toDisplay(lit);
 float fog=(1.-exp2(-dist*(.0010+.0029*wet)))*.89;
 vec3 fogCol=mix(vec3(.65,.73,.79),vec3(.54,.62,.65),wet);
 outColor=vec4(mix(srgb,fogCol,fog),1.);
}`;
const depthVertex=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 col;layout(location=2) in float kind;
uniform mat4 vp;
out vec2 uv;
flat out int material;
void main(){uv=col.xy;material=int(kind+.5);gl_Position=vp*vec4(p,1.);}`;
const depthFragment=`#version 300 es
precision highp float;
in vec2 uv;flat in int material;uniform sampler2D leafMap;
void main(){if(material==13&&texture(leafMap,uv).a<.39)discard;}`;

const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const sun=norm([-.52,.67,-.62]);
const ident=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const mul=(a,b)=>{const m=[];for(let i=0;i<4;i++)for(let j=0;j<4;j++)m[i*4+j]=[0,1,2,3].reduce((s,k)=>s+a[k*4+j]*b[i*4+k],0);return new Float32Array(m);};
function lookAxes(eye,look){
 const k=norm(sub(eye,look)),r=norm(cross([0,1,0],k)),u=cross(k,r);
 const v=[r[0],u[0],k[0],0,r[1],u[1],k[1],0,r[2],u[2],k[2],0,-dot(r,eye),-dot(u,eye),-dot(k,eye),1];
 return {v,k,r,u};
}
function sunMatrix(target,range,near,far){
 const p=[1/range,0,0,0,0,1/range,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1],
        eye=target.map((v,i)=>v+sun[i]*(near+far)/2);
 return mul(p,lookAxes(eye,target).v);
}
function concentric(arr,tri,x,y,z,r,c,mat){
 for(let i=0;i<24;i++){
   const a=i*Math.PI/12,b=a+Math.PI/12;
   tri(arr,c,mat,[x,y,z],[x+r*Math.cos(a),y,z+r*Math.sin(a)],[x+r*Math.cos(b),y,z+r*Math.sin(b)]);
 }
}
function makeProgram(gl,vs,fs){
 const p=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(p,s);gl.deleteShader(s);
 }
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 return p;
}
function makeDepthTarget(gl,size){
 const fb=gl.createFramebuffer(),tex=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
 for(const key of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Kunde inte skapa 3D-vyns skuggor.');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 return {fb,tex,size};
}
function addImage(gl,src,unit,fallback,clampVertical=false,onReady=null){
 const tex=gl.createTexture();
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(fallback.length===4?fallback:[...fallback,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,clampVertical?gl.CLAMP_TO_EDGE:gl.REPEAT);
 if(src){
   const image=new Image();
   image.addEventListener('load',()=>{
     gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
     gl.generateMipmap(gl.TEXTURE_2D);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
     if(onReady)onReady();
   },{once:true});
   image.src=src;
 }
 return tex;
}
export function view3d(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL 2 behövs för 3D-vyn.');
 const scene=makeProgram(gl,vertex,fragment),depth=makeProgram(gl,depthVertex,depthFragment);
 const loc=Object.fromEntries(['vp','eye','rightDir','upDir','forwardDir','sun','wet','elapsed','skyPass','robotShadowOn','size','rayScale','staticLight','robotLight','turfMap','roughMap','stoneMap','skyMap','staticShadow','robotShadow','leafMap'].map(k=>[k,gl.getUniformLocation(scene,k)]));
 const depthVP=gl.getUniformLocation(depth,'vp');
 gl.useProgram(depth);gl.uniform1i(gl.getUniformLocation(depth,'leafMap'),6);
 const stat=makeDepthTarget(gl,1536),dyn=makeDepthTarget(gl,512);

 const tri=(arr,c,M,...ps)=>{for(const p of ps)arr.push(...p,...c,M);};
 const quad=(arr,c,M,a,b,d,e)=>{tri(arr,c,M,a,b,d);tri(arr,c,M,a,d,e);};
 function box(arr,x,y,z,w,h,d,c,M){
   const ps=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(a=>[x+a[0]*w/2,y+a[1]*h/2,z+a[2]*d/2]);
   for(const f of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]])quad(arr,c,M,...f.map(i=>ps[i]));
 }
 function bar(arr,a,b,w,c,M){
   const n=norm(sub(b,a)),u=norm(cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0])).map(v=>v*w/2),v=cross(n,u);
   const p=(s,k,l)=>s.map((o,i)=>o+k*u[i]+l*v[i]);
   const f=[p(a,1,1),p(a,-1,1),p(a,-1,-1),p(a,1,-1)],g=[p(b,1,1),p(b,-1,1),p(b,-1,-1),p(b,1,-1)];
   quad(arr,c,M,...f);quad(arr,c,M,...g);
   for(let i=0;i<4;i++){const j=(i+1)%4;quad(arr,c,M,f[i],f[j],g[j],g[i]);}
 }
 const characterArt={
   tri:(a,c,...p)=>tri(a,c,MAT.metal,...p),
   quad:(a,c,...p)=>quad(a,c,MAT.metal,...p),
   box:(a,x,y,z,w,h,d,c)=>box(a,x,y,z,w,h,d,c,MAT.metal),
   bar:(arr,a,b,w,c)=>bar(arr,a,b,w,c,MAT.metal),
 };
 function mesh(data,usage=gl.STATIC_DRAW, ground=null){
   const buffer=gl.createBuffer(),vao=gl.createVertexArray();
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),usage);
   [3,3,1].forEach((size,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,i===2?24:i*12);});
   if(ground){
     const n=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,n);
     gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(ground),gl.STATIC_DRAW);
     gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.FLOAT,false,0,0);
   }
   gl.bindVertexArray(null);
   return {buffer,vao,count:data.length/7};
 }
 function upload(obj,data){
   gl.bindBuffer(gl.ARRAY_BUFFER,obj.buffer);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
   obj.count=data.length/7;
 }
 function draw(obj){gl.bindVertexArray(obj.vao);gl.drawArrays(gl.TRIANGLES,0,obj.count);}
 const turf=[.37,.43,.237], rough=[.39,.38,.213], heavy=[.36,.349,.197];
 const grass={tee:[.32,.42,.205],fairway:turf,green:[.35,.49,.254],rough,heavy,out:heavy,water:[.28,.302,.233]};
 const [west,east,south,north]=[bounds[0],bounds[1],bounds[2]-14,bounds[3]+14];
 const at=(x,z)=>[x,height(x,z),z];
 const shoreAt=z=>229-.057*Math.max(0,z)+12*Math.cos(z*.009)+5*Math.sin(z*.023);
 const terrainY=(x,z)=>{
   const d=Math.max(0,west-x,x-east,south-z,z-north), v=Math.min(d/33,1),
     base=height(clamp(x,west,east),clamp(z,south,north));
   const land=base*(1-v)+v*(-.68-d*.006+.84*Math.sin(x*.024+z*.004)+.62*Math.sin(z*.019));
   const b=x-shoreAt(z);
   const transition=clamp((b+52)/68,0,1);
   const coastal=-5.85-4.9*clamp(b*.025,0,1)+.75*Math.sin(z*.019)*Math.exp(-b*b*.0019);
   return land*(1-transition*transition)+coastal*transition*transition;
 };
 const fringe=(x,z)=>[x,terrainY(x,z),z];
 const axis=(a,b,c,d)=>{
   const result=[];
   for(const [l,h,k] of [[a,b,13],[b,c,1.30],[c,d,13]]){
     const n=Math.ceil((h-l)/k);
     for(let i=0;i<n;i++)result.push(l+(h-l)*i/n);
   }
   result.push(d);return result;
 };
 // All crossed LOD rows use the same positions and vertex normals. This avoids
 // gaps between mesh strips and the low-poly lighting of triangle derivatives.
 const xs=axis(-650,west,east,645),zs=axis(-465,south,north,1020);
 const points=zs.map(z=>xs.map(x=>{
   const geo=terrainY(x,z);
   const get=(dx,dz)=>grass[surface(x+dx,z+dz)];
   const a=get(0,0),b=get(.75,0),c=get(-.75,0),d=get(0,.75),e=get(0,-.75);
   const beach=clamp((x-shoreAt(z)+24)/27,0,1),ochre=[.58,.53,.398];
   const clr=a.map((v,k)=>((v*4+b[k]+c[k]+d[k]+e[k])/8)*(1-beach)+ochre[k]*beach);
   const normal=norm([terrainY(x-.29,z)-terrainY(x+.29,z),.58,terrainY(x,z-.29)-terrainY(x,z+.29)]);
   const s=surface(x,z);
   return {x,z,geo,clr,normal,irregular:s==='green'||s==='tee'||s==='fairway'?0:1};
 }));
 const land=[],landNormal=[];
 const landPoint=p=>{
   land.push(p.x,p.geo,p.z,...p.clr,MAT.ground);
   landNormal.push(...p.normal,p.irregular);
 };
 for(let j=0;j+1<points.length;j++)for(let i=0;i+1<xs.length;i++){
    const a=points[j][i],b=points[j+1][i],c=points[j+1][i+1],d=points[j][i+1];
    landPoint(a);landPoint(b);landPoint(c);landPoint(a);landPoint(c);landPoint(d);
 }
 const aesthetics=buildWorld({tri,quad,box,bar,at,fringe});
 const sea=[];
 for(let z=-465;z<1020;z+=11){
   const b=shoreAt(z)-7,c=shoreAt(z+11)-7;
   quad(sea,[.29,.44,.49],15,[b,-5.38,z],[b+980,-5.38,z],[c+980,-5.38,z+11],[c,-5.38,z+11]);
 }
 const hy=height(...pin);
 concentric(aesthetics.built,tri,pin[0],hy+.017,pin[1],.17,[.09,.098,.061],MAT.paint);
 box(aesthetics.built,pin[0],hy+1.07,pin[1],.020,2.14,.020,[.79,.766,.628],MAT.paint);
 const geometry={
   terrain:mesh(land,gl.STATIC_DRAW,landNormal),structures:mesh(aesthetics.built),plants:mesh(aesthetics.foliage),water:mesh(aesthetics.water),sea:mesh(sea),
   robot:mesh([],gl.DYNAMIC_DRAW),actors:mesh([],gl.DYNAMIC_DRAW),
   backdrop:mesh([-1,-1,0,0,0,0,0,3,-1,0,0,0,0,0,-1,3,0,0,0,0,0]),
 };
 const sm=sunMatrix([12,3,179],226,24,1120);
 function shadowPass(t,v,g){
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb);gl.viewport(0,0,t.size,t.size);
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
   gl.useProgram(depth);gl.uniformMatrix4fv(depthVP,false,v);
   gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1.1);
   for(const obj of g)draw(obj);
   gl.disable(gl.POLYGON_OFFSET_FILL);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 }
 let bakeStaticShadow=true;

 addImage(gl,worldMaterials.turf,0,[110,110,110]);
 addImage(gl,worldMaterials.rough,1,[119,119,119]);
 addImage(gl,worldMaterials.stone,2,[155,151,143]);
 addImage(gl,worldMaterials.sky,3,[128,155,182],true);
 addImage(gl,worldMaterials.leaf,6,[51,63,29,0],true,()=>{bakeStaticShadow=true;});
 for(const [unit,t] of [[4,stat],[5,dyn]]){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t.tex);}
 gl.useProgram(scene);
 ['turfMap','roughMap','stoneMap','skyMap','staticShadow','robotShadow','leafMap'].forEach((k,i)=>gl.uniform1i(loc[k],i));
 gl.uniformMatrix4fv(loc.staticLight,false,sm);gl.uniform3fv(loc.sun,sun);

 const agent=[],misc=[];
 let lastShadowRobot=null,lastShadowProgress=NaN,lastShadowKind='',lastShadowPose=null,rm=ident;
 function render({eye,look,ball,robot,aim,wet=0,clock=0,parts,fly=false,swingProgress=0,swingClub='full',phase='plan'}){
   const W=canvas.clientWidth,H=canvas.clientHeight;
   const dpr=Math.min(1.5,devicePixelRatio||1,Math.sqrt(2350000/Math.max(1,W*H)));
   const w=Math.ceil(W*dpr),h=Math.ceil(H*dpr);
   if(w<1||h<1)return;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   if(bakeStaticShadow){shadowPass(stat,sm,[geometry.structures,geometry.plants]);bakeStaticShadow=false;}
   agent.length=0;misc.length=0;
   // Maintain a watertight moving flag. The fixed pole is in the static shadow mesh.
   const anim=clock*.0055;
   for(let j=0;j<10;j++){
     const x0=j/10,x1=(j+1)/10;
     const cloth=(x,y)=>[pin[0]+x*.85,hy+2.10-y*.43-x*.045,pin[1]+Math.sin(anim-x*7)*x*.135];
     quad(misc,[.64,.225,.155],MAT.flag,cloth(x0,0),cloth(x1,0),cloth(x1,1-x1*.23),cloth(x0,1-x0*.23));
   }

   if(!fly){
     // The robot and club cast a real moving silhouette during the swing.
     const stamp=JSON.stringify([robot,aim,parts,swingClub,phase]);
     if(!lastShadowRobot||stamp!==lastShadowPose||lastShadowProgress!==swingProgress||lastShadowKind!==swingClub){
       drawRobot(agent,{robot,aim,parts,swingProgress,swingClub,phase,ball,clock},characterArt);
       upload(geometry.robot,agent);
       rm=sunMatrix([robot[0],height(...robot)+.9,robot[1]],7,3,38);
       shadowPass(dyn,rm,[geometry.robot]);
       lastShadowRobot=robot;lastShadowPose=stamp;lastShadowProgress=swingProgress;lastShadowKind=swingClub;
     }
     if(ball){
       const r=.024+Math.min(.075,Math.hypot(...sub(eye,[ball.x,ball.y,ball.z]))*.0014);
       const top=[ball.x,ball.y+r,ball.z],bot=[ball.x,ball.y-r,ball.z];
       const v=[];
       for(let j=0;j<18;j++){
         const a=j*Math.PI/9;
         v.push([ball.x+r*Math.cos(a),ball.y,ball.z+r*Math.sin(a)]);
       }
       for(let j=0;j<v.length;j++){
         const q=v[j],next=v[(j+1)%v.length];
         tri(misc,[.94,.941,.9],MAT.ball,top,q,next);
         tri(misc,[.91,.924,.89],MAT.ball,bot,next,q);
       }
     }
   }else lastShadowRobot=null;

   gl.viewport(0,0,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);
   gl.useProgram(scene);
   gl.uniform1f(loc.wet,wet);gl.uniform1f(loc.elapsed,clock/1000);gl.uniform2f(loc.size,w,h);
   gl.uniform3fv(loc.eye,eye);
   gl.uniform1f(loc.robotShadowOn,lastShadowRobot?1:0);gl.uniformMatrix4fv(loc.robotLight,false,rm);
   const {v,k,r,u}=lookAxes(eye,look), half=Math.tan(.82*.5),q=1/half,n=.055,g=1340;
   const p=[q*h/w,0,0,0,0,q,0,0,0,0,(g+n)/(n-g),-1,0,0,2*g*n/(n-g),0];
   gl.uniform3fv(loc.rightDir,r);gl.uniform3fv(loc.upDir,u);gl.uniform3fv(loc.forwardDir,k.map(x=>-x));
   gl.uniform2f(loc.rayScale,half*w/h,half);
   gl.disable(gl.DEPTH_TEST);gl.uniform1f(loc.skyPass,1);gl.uniformMatrix4fv(loc.vp,false,ident);draw(geometry.backdrop);
   gl.enable(gl.DEPTH_TEST);gl.uniform1f(loc.skyPass,0);gl.uniformMatrix4fv(loc.vp,false,mul(p,v));
   draw(geometry.terrain);draw(geometry.structures);draw(geometry.plants);draw(geometry.water);draw(geometry.sea);
   if(!fly)draw(geometry.robot);
   upload(geometry.actors,misc);draw(geometry.actors);
 }
 return render;
}
