import {height,surface,palette,bounds,burnZ,pin} from './course.mjs';
const shaderV=`#version 300 es
in vec3 p;in vec3 col;uniform mat4 vp;out vec3 c;out vec3 pos;
void main(){pos=p;c=col;gl_Position=vp*vec4(p,1.);}`;
const shaderF=`#version 300 es
precision highp float;in vec3 c;in vec3 pos;uniform vec3 eye;uniform float wet;uniform float sky;uniform vec2 size;out vec4 outColor;
void main(){
 if(sky>.5){
   vec2 uv=gl_FragCoord.xy/size;
   vec3 zenith=mix(vec3(.30,.50,.66),vec3(.39,.46,.49),wet);
   vec3 horizon=mix(vec3(.76,.80,.73),vec3(.59,.65,.62),wet);
   float cloud=pow(max(0.,sin(uv.x*10.+sin(uv.y*13.)*.55)*sin(uv.y*16.+uv.x*3.)),2.)*.23;
   outColor=vec4(mix(mix(horizon,zenith,smoothstep(.15,.95,uv.y)),vec3(.86,.87,.80),cloud*smoothstep(.25,.68,uv.y)),1.);
   return;
 }
 vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));if(n.y<0.)n=-n;
 float diff=.69+.31*max(0.,dot(n,normalize(vec3(-.6,.8,-.4))));
 float fog=1.-exp(-length(eye-pos)*.00235);
 float grit=fract(sin(dot(floor(pos.xz*18.),vec2(12.9898,78.233)))*43758.5453)*mix(.027,.047,smoothstep(.16,.42,c.r));
 vec3 tint=mix(c*diff,vec3(.11,.19,.15),wet*.14);
 outColor=vec4(mix(tint+grit,vec3(.60,.71,.72),fog*.86),1.);
}`;
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function view3d(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
 if(!gl)throw Error('WebGL 2 behövs för 3D-vyn.');
 const program=gl.createProgram();
 for(const [type,src] of [[gl.VERTEX_SHADER,shaderV],[gl.FRAGMENT_SHADER,shaderF]]){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(program,s);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 const loc=Object.fromEntries(['vp','eye','wet','sky','size'].map(k=>[k,gl.getUniformLocation(program,k)]));
 const attrs=['p','col'].map(k=>gl.getAttribLocation(program,k));
 function bind(buf){gl.bindBuffer(gl.ARRAY_BUFFER,buf);attrs.forEach((v,i)=>{gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,3,gl.FLOAT,false,24,i*12);});}
 const land=[], dynamic=[], buffer=gl.createBuffer(),moving=gl.createBuffer(),background=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,background);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,0,0,0,3,-1,0,0,0,0,-1,3,0,0,0,0]),gl.STATIC_DRAW);
 const tri=(arr,c,...ps)=>{for(const p of ps)arr.push(...p,...c);};
 function quad(arr,c,a,b,d,e){tri(arr,c,a,b,d);tri(arr,c,a,d,e);}
 function box(arr,x,y,z,w,h,d,c){
   const ps=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]
    .map(a=>[x+a[0]*w/2,y+a[1]*h/2,z+a[2]*d/2]);
   for(const f of [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]])quad(arr,c,...f.map(i=>ps[i]));
 }
 function bar(arr,a,b,w,c){
   const n=norm(sub(b,a)),u=norm(cross(n,Math.abs(n[1])>.9?[1,0,0]:[0,1,0])).map(v=>v*w/2),v=cross(n,u);
   const p=(s,k,l)=>s.map((o,i)=>o+k*u[i]+l*v[i]);
   const f=[p(a,1,1),p(a,-1,1),p(a,-1,-1),p(a,1,-1)],g=[p(b,1,1),p(b,-1,1),p(b,-1,-1),p(b,1,-1)];
   quad(arr,c,...f);quad(arr,c,...g);
   for(let i=0;i<4;i++){const j=(i+1)%4;quad(arr,c,f[i],f[j],g[j],g[i]);}
 }
 const at=(x,z)=>[x,height(x,z),z];
 const [west,east,south,north]=[bounds[0],bounds[1],bounds[2]-12,bounds[3]+12];
 const fringe=(x,z)=>{
   const d=Math.max(0,west-x,x-east,south-z,z-north);
   const v=Math.min(d/25,1),base=height(Math.max(west,Math.min(east,x)),Math.max(south,Math.min(north,z)));
   return [x,base*(1-v)+v*(-.65-d*.009+.58*Math.sin(x*.027)+Math.sin(z*.019)),z];
 };
 for(const [x0,x1,z0,z1] of [[-455,west,-330,760],[east,465,-330,760],[west,east,-330,south],[west,east,north,760]]){
   for(let z=z0;z<z1;z+=10)for(let x=x0;x<x1;x+=10){
      const zz=Math.min(z+10,z1),xx=Math.min(x+10,x1), c=[.31+.02*Math.sin(z*.053),.38+.015*Math.sin(x*.05),.28];
      quad(land,c,fringe(x,z),fringe(x,zz),fringe(xx,zz),fringe(xx,z));
   }
 }
 for(let z=bounds[2]-12;z<bounds[3]+12;z+=1.5)for(let x=bounds[0];x<bounds[1];x+=1.5){
   const cx=x+.75,cz=z+.75,s=surface(cx,cz);
   const mow=(s==='fairway'?.023*Math.sin((x+z*.52)*.75):.011*Math.sin(x*4.3+z*2));
   const c=palette[s].map(v=>v+mow);
   quad(land,c,at(x,z),at(x,z+1.5),at(x+1.5,z+1.5),at(x+1.5,z));
 }
 // Architectural silhouettes by the first tee, not imported venue assets.
 for(let i=0;i<8;i++){
   const x=-63+i*13,z=-19+(i%2)*2,h=6+i%3*1.6;
   box(land,x,h/2,z,12.3,h,10,[.48,.46,.38]);
   const a=[x-6.2,h,z-5],b=[x+6.2,h,z-5],d=[x-6.2,h+3,z],e=[x+6.2,h+3,z];
   quad(land,[.34,.27,.25],a,b,e,d);quad(land,[.36,.29,.26],d,e,[x+6.2,h,z+5],[x-6.2,h,z+5]);
   tri(land,[.48,.46,.38],b,e,[x+6.2,h,z+5]);tri(land,[.48,.46,.38],a,[x-6.2,h,z+5],d);
   for(let j=0;j<4;j++)for(let row=0;row<2;row++)box(land,x-4+j*2.7,1.7+row*2.5,z+5.05,.82,1.2,.1,[.19,.25,.24]);
 }
 // Hand-built stone bridge by the 18th side of the shared fairway.
 const bx=44,bz=burnZ(bx),bridgeAt=z=>height(bx,z)+.45+1.23*Math.max(0,1-((z-bz)/5.7)**2);
 for(let i=0;i<19;i++){
    const z=bz-6+i*.63,n=z+.63;
    quad(land,[.51,.49,.39],[bx-1.10,bridgeAt(z),z],[bx+1.10,bridgeAt(z),z],[bx+1.10,bridgeAt(n),n],[bx-1.10,bridgeAt(n),n]);
    for(const side of [-1,1]){
      const x=bx+side*1.07,h=bridgeAt(z),g=bridgeAt(n);
      const underside=(v,u)=>u-.25-.8*Math.min(1,Math.abs(v-bz)/4.2);
      const stone=i%3===0?[.47,.45,.37]:[.42,.41,.35];
      quad(land,stone,[x,underside(z,h),z],[x,underside(n,g),n],[x,g+.31,n],[x,h+.31,z]);
      quad(land,[.56,.54,.43],[x-.15,h+.31,z],[x+.15,h+.31,z],[x+.15,g+.31,n],[x-.15,g+.31,n]);
    }
 }
 for(let z=9;z<379;z+=3.8)box(land,-67-7*Math.sin(z*.023),height(-67-7*Math.sin(z*.023),z)+.2,z,.06,.45,.06,[.75,.71,.58]);
 function disk(arr,x,y,z,r,c){
   for(let i=0;i<20;i++){const a=i*Math.PI/10,b=(i+1)*Math.PI/10;tri(arr,c,[x,y,z],[x+r*Math.cos(a),y,z+r*Math.sin(a)],[x+r*Math.cos(b),y,z+r*Math.sin(b)]);}
 }
 const hy=height(...pin);
 disk(land,pin[0],hy+.014,pin[1],.18,[.08,.12,.08]);
 box(land,pin[0],hy+1.07,pin[1],.025,2.14,.025,[.87,.86,.72]);
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(land),gl.STATIC_DRAW);
 const mul=(a,b)=>{const m=[];for(let i=0;i<4;i++)for(let j=0;j<4;j++)m[i*4+j]=[0,1,2,3].reduce((s,k)=>s+a[k*4+j]*b[i*4+k],0);return m;};
 const color=s=>s.match(/\w\w/g).map(t=>parseInt(t,16)/255);
 function render({eye,look,ball,robot,aim,swing,wet=0,clock=0,parts,fly=false}){
   const dpr=Math.min(1.5,devicePixelRatio||1),w=Math.ceil(canvas.clientWidth*dpr),h=Math.ceil(canvas.clientHeight*dpr);
   if(w<1||h<1)return;
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   gl.viewport(0,0,w,h);gl.clearColor(.50-wet*.15,.66-wet*.16,.73-wet*.14,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   const k=norm(sub(eye,look)),r=norm(cross([0,1,0],k)),u=cross(k,r);
   const v=[r[0],u[0],k[0],0,r[1],u[1],k[1],0,r[2],u[2],k[2],0,-dot(r,eye),-dot(u,eye),-dot(k,eye),1];
   const q=1/Math.tan(.82/2),n=.06,g=1050;
   const p=[q*h/w,0,0,0,0,q,0,0,0,0,(g+n)/(n-g),-1,0,0,2*g*n/(n-g),0];
   gl.uniform1f(loc.wet,wet);gl.uniform2f(loc.size,w,h);
   gl.disable(gl.DEPTH_TEST);
   gl.uniform1f(loc.sky,1);gl.uniformMatrix4fv(loc.vp,false,new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]));
   bind(background);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.enable(gl.DEPTH_TEST);
   gl.uniform1f(loc.sky,0);gl.uniformMatrix4fv(loc.vp,false,new Float32Array(mul(p,v)));gl.uniform3fv(loc.eye,eye);
   bind(buffer);gl.drawArrays(gl.TRIANGLES,0,land.length/6);
   dynamic.length=0;
   const fw=Math.sin(clock*.008)*.17;
   tri(dynamic,[.70,.20,.10],[pin[0],hy+2.10,pin[1]],[pin[0]+.72,hy+1.91,pin[1]+fw],[pin[0],hy+1.68,pin[1]]);
   if(!fly){
    const dx=aim[0]-robot[0],dz=aim[1]-robot[1],d=Math.hypot(dx,dz)||1,ux=dz/d,uz=-dx/d,fx=dx/d,fz=dz/d;
    const rx=robot[0]-.52*ux,rz=robot[1]-.52*uz,y=height(rx,rz);
    const pt=(a,b,c)=>[rx+a*ux+c*fx,y+b,rz+a*uz+c*fz];
    const cs=parts.map(p=>color(p.color.slice(1))),styles=parts.map(p=>p.model);
    const hip=pt(0,.70,0),chest=pt(0,1.25,0),head=pt(0,1.65,0);
    disk(dynamic,rx,y+.01,rz,.49,[.23,.27,.15]);
    const boxAt=(p,w,h,d,c)=>box(dynamic,...p,w,h,d,c);
    const dark=[.20,.25,.24],accent=[.82,.81,.41],detail=styles.map(s=>Math.floor(s/10));
    const torso=.37+styles[2]%10*.019,headW=.22+styles[0]%10*.021,footW=.13+styles[3]%10*.007;
    boxAt(chest,torso,.40+detail[2]*.019,.28,cs[2]);
    boxAt(pt(0,1.12,-.15),torso*.43,.08,.025,dark);
    boxAt(pt(0,1.13,-.166),torso*(.2+.06*detail[2]),.019,.015,accent);
    boxAt(head,headW,.23+detail[0]*.013,.27,cs[0]);
    boxAt(pt(0,1.67,-.14),headW*.77,.062,.025,dark);
    boxAt(pt(0,1.68,-.153),headW*.52,.016,.014,accent);
    const ant=pt(headW*.32,1.95+.026*detail[0],.02);
    bar(dynamic,pt(headW*.32,1.72,.02),ant,.026,dark);boxAt(ant,.042,.036,.042,accent);
    bar(dynamic,pt(0,1.38,0),pt(0,1.58,0),.115,dark);
    boxAt(pt(0,.76,0),.31,.16,.22,cs[3]);
    bar(dynamic,hip,chest,.17,dark);
    for(const a of [-1,1]){
     const foot=pt(a*.17,.08,.04),knee=pt(a*.15,.40,.04),start=pt(a*.10,.73,0);
     bar(dynamic,start,knee,footW*.90,cs[3]);bar(dynamic,knee,foot,footW*.77,cs[3]);
     boxAt(knee,footW,.10,.10,dark);boxAt(foot,footW,.12,.23+detail[3]*.018,dark);
     const shoulder=pt(a*(torso*.45),1.34,0),grip=pt(.30+.25*Math.sin(swing),.72+.65*Math.abs(Math.sin(swing)),.46*Math.cos(swing));
     const elbow=shoulder.map((v,i)=>(v+grip[i])/2+(i===0?a*.12:i===1?-.08:-.02));
     const arm=.083+styles[1]%10*.006;
     boxAt(shoulder,arm*1.37,.11+detail[1]*.015,arm*1.26,dark);
     bar(dynamic,shoulder,elbow,arm,cs[1]);bar(dynamic,elbow,grip,arm*.79,cs[1]);boxAt(grip,arm*.82,.10,arm*.82,dark);
    }
    const grip=pt(.30+.25*Math.sin(swing),.72+.65*Math.abs(Math.sin(swing)),.46*Math.cos(swing));
    let end=pt(.62,.10+1.15*Math.abs(Math.sin(swing)),.86*Math.sin(swing));
    // At impact the clubhead actually reaches the ball's address.
    if(Math.abs(swing)<.01)end=[robot[0],height(...robot)+.055,robot[1]];
    bar(dynamic,grip,end,.026,[.59,.66,.68]);boxAt(end,.13,.06,.06,[.83,.77,.59]);
    const radius=.055+Math.min(.33,Math.hypot(...sub(eye,[ball.x,ball.y,ball.z]))*.008);
    const top=[ball.x,ball.y+radius,ball.z],bot=[ball.x,ball.y-radius,ball.z];
    for(let i=0;i<16;i++){const a=i*Math.PI/8,b=(i+1)*Math.PI/8;const q=[ball.x+radius*Math.cos(a),ball.y,ball.z+radius*Math.sin(a)],s=[ball.x+radius*Math.cos(b),ball.y,ball.z+radius*Math.sin(b)];tri(dynamic,[1,.97,.82],top,q,s);tri(dynamic,[.91,.89,.73],bot,s,q);}
   }
   bind(moving);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(dynamic),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,dynamic.length/6);
 }
 return render;
}
