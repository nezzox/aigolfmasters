// Edge resolve adapted from Dangerous Waters. Keep low-contrast surface detail intact.
export const vertex=`#version 300 es
precision highp float;
out vec2 uv;
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
export const fragment=`#version 300 es
precision highp float;
uniform sampler2D image;uniform vec2 pixel;
in vec2 uv;out vec4 color;
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec3 c=texture(image,uv).rgb;
vec3 nw=texture(image,uv+vec2(-1.,-1.)*pixel).rgb,ne=texture(image,uv+vec2(1.,-1.)*pixel).rgb;
vec3 sw=texture(image,uv+vec2(-1.,1.)*pixel).rgb,se=texture(image,uv+pixel).rgb;
float m=luma(c),a=luma(nw),b=luma(ne),d=luma(sw),e=luma(se);
float lo=min(m,min(min(a,b),min(d,e))),hi=max(m,max(max(a,b),max(d,e)));
float contrast=hi-lo;
float edge=smoothstep(max(.061,hi*.15),max(.145,hi*.28),contrast);
// Do not amplify every shaft, blade or thin alternating terrain edge.
float fine=clamp((m-.25*(a+b+d+e))*.10,-.009,.009)*smoothstep(.013,.041,contrast)*(1.-edge);
vec3 crisp=c+vec3(clamp(fine,lo-m,hi-m));
if(edge<.015){color=vec4(crisp,1.);return;}
vec2 dir=vec2(-((a+b)-(d+e)),(a+d)-(b+e));
float reduce=max((a+b+d+e)*.03125,.0078125);
dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),vec2(-4.),vec2(4.))*pixel;
vec3 narrow=.5*(texture(image,uv-dir/6.).rgb+texture(image,uv+dir/6.).rgb);
vec3 wide=narrow*.5+.25*(texture(image,uv-dir*.5).rgb+texture(image,uv+dir*.5).rgb);
float w=luma(wide);color=vec4(mix(crisp,w<lo||w>hi?narrow:wide,edge*.53),1.);}`;
// At high native resolution with four real multisamples the second
// image-copy/filter pass offers very little, but costs an entire resolved
// framebuffer read/write on every ultrawide frame. Keep it when geometry
// coverage is not already provided by hardware or the pixel grid is coarse.
export const needsEdgeResolve=(w,h,samples)=>samples<4||w*h<3_300_000;
export function createAntialias(gl,makeProgram,samples=0){
 const p=makeProgram(gl,vertex,fragment),tex=gl.createTexture(),vao=gl.createVertexArray();
 const image=gl.getUniformLocation(p,'image'),pixel=gl.getUniformLocation(p,'pixel');
 let width=0,height=0,unavailable=false;
 return (w,h)=>{
   if(unavailable||!needsEdgeResolve(w,h,samples))return;
   gl.activeTexture(gl.TEXTURE7);
   gl.bindTexture(gl.TEXTURE_2D,tex);
   const resized=width!==w||height!==h;
   if(resized){
     width=w;height=h;
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,w,h,0,gl.RGB,gl.UNSIGNED_BYTE,null);
     for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
     for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
   }
   gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
   // If the device can't allocate the resolved texture, keep its native AA.
   if(resized&&gl.getError()!==gl.NO_ERROR){unavailable=true;gl.deleteTexture(tex);gl.activeTexture(gl.TEXTURE0);return;}
   gl.disable(gl.DEPTH_TEST);
   gl.useProgram(p);
   gl.uniform1i(image,7);gl.uniform2f(pixel,1/w,1/h);
   gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,0,3);
   gl.activeTexture(gl.TEXTURE0);
 };
}
