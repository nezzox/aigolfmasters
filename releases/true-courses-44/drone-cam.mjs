const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const mixed=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

// A real gimbal perspective, orbiting on the golfer's front quarter,
// with a small wind sway. Never follows the airborne ball.
export function dronePose(robot,aim,clock,ground,previous=null,pickup=null){
 const [x,z]=robot,dx=aim[0]-x,dz=aim[1]-z,d=Math.hypot(dx,dz);
 const ax=d>1e-6?dx/d:0,az=d>1e-6?dz/d:1;
 const walking=pickup==null?0:Math.sin(Math.PI*pickup)**2;
 const rx=x-az*.40-ax*.65*walking,rz=z+ax*.40-az*.65*walking;
 const t=clock/1000,bearing=.55+.15*Math.sin(t*.55),radius=3.12+.14*Math.sin(t*.79);
 const cx=rx+radius*(az*Math.cos(bearing)+ax*Math.sin(bearing));
 const cz=rz+radius*(-ax*Math.cos(bearing)+az*Math.sin(bearing));
 const base=ground(rx,rz);
 const eye=[cx,Math.max(base+2.42+.12*Math.sin(t*.94),ground(cx,cz)+1.2),cz];
 const look=[rx,base+.95,rz];
 if(!previous||Math.hypot(previous.look[0]-rx,previous.look[2]-rz)>8||clock-previous.clock>750)
   return {eye,look,clock};
 const speed=1-Math.exp(-clamp(clock-previous.clock,0,100)/135);
 return {eye:mixed(previous.eye,eye,speed),look:mixed(previous.look,look,speed),clock};
}

// Map a DOM aperture to drawing-buffer pixels without layout reads in
// the renderer. The same transform works at any DPR or render scale.
export function droneViewport(rect,w,h){
 if(!rect||rect.width<=0||rect.height<=0||rect.viewWidth<=0||rect.viewHeight<=0)return null;
 const x=Math.round(rect.left*w/rect.viewWidth),top=Math.round(rect.top*h/rect.viewHeight);
 const right=Math.round((rect.left+rect.width)*w/rect.viewWidth),bottom=Math.round((rect.top+rect.height)*h/rect.viewHeight);
 if(x<0||top<0||right>w||bottom>h||right<=x||bottom<=top)return null;
 return [x,h-bottom,right-x,bottom-top];
}

export function makeDroneTarget(gl,makeProgram){
 const width=320,height=180,texture=gl.createTexture(),depth=gl.createRenderbuffer(),framebuffer=gl.createFramebuffer();
 gl.activeTexture(gl.TEXTURE13);
 gl.bindTexture(gl.TEXTURE_2D,texture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
 gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
 const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 gl.bindRenderbuffer(gl.RENDERBUFFER,null);
 if(!ok){gl.deleteFramebuffer(framebuffer);gl.deleteRenderbuffer(depth);gl.deleteTexture(texture);return null;}
 const p=makeProgram(gl,`#version 300 es
 out vec2 uv;
 void main(){vec2 pos=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=pos;gl_Position=vec4(pos*2.-1.,0.,1.);}`,
 `#version 300 es
 precision mediump float;
 in vec2 uv;out vec4 outColor;uniform sampler2D cameraFeed;
 void main(){
   vec3 c=texture(cameraFeed,uv).rgb;
   float shade=1.-.15*dot(uv-.5,uv-.5);
   outColor=vec4(c*shade,1.);
 }`);
 const vao=gl.createVertexArray();
 gl.useProgram(p);gl.uniform1i(gl.getUniformLocation(p,'cameraFeed'),13);
 return {width,height,
   begin(){gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,width,height);gl.clear(gl.DEPTH_BUFFER_BIT);},
   present(rect){
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);
     gl.viewport(...rect);gl.disable(gl.DEPTH_TEST);
     gl.useProgram(p);gl.activeTexture(gl.TEXTURE13);gl.bindTexture(gl.TEXTURE_2D,texture);
     gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,0,3);
   },
 };
}
