import {SOLID_STONE_MIN} from './rough-stones.mjs';
import {baseGrassCount} from './grass-motion.mjs';
import {SHORT_REACH} from './short-turf.mjs';

export const CLOSE_STEM=21, SIMPLE_STEM=9, STONE_VERTEX_COUNT=120;
export const COVER_SHADOW_SIZE=768, COVER_SHADOW_RANGE=8;

// Keep the dense vegetation buffer in layer order, and draw the sparse
// stones separately so a rounded rock never costs extra vertices per blade.
export function packCover(instances){
 let stones=0,heavy=0;
 for(let i=5;i<instances.length;i+=6){
   const type=Math.floor(instances[i]);
   if(type===3)stones++;
   if(type>=7)heavy++;
 }
 if(!stones&&!heavy)return {data:instances,base:baseGrassCount(instances),plants:instances.length/6,heavy:0,stones:0};
 const data=new Float32Array(instances.length),plants=instances.length/6-stones-heavy;
 let grow=0,rough=plants*6,rock=(plants+heavy)*6,base=0;
 for(let i=0;i<instances.length;i+=6){
   const type=Math.floor(instances[i+5]),k=type===3?rock:type>=7?rough:grow;
   for(let j=0;j<6;j++)data[k+j]=instances[i+j];
   if(type===3)rock+=6;
   else if(type>=7)rough+=6;
   else{grow+=6;if(instances[i+4]<1)base++;}
 }
 return {data,base,plants,heavy,stones};
}

export const coverVertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 root;
layout(location=1) in vec3 shape;
uniform mat4 vp;
uniform vec3 eye,nearBall;
uniform vec2 plantWind;
uniform vec4 plantPhase;
uniform float growth,detailFade,roughPreview;
uniform int bladeSteps;
out vec3 vPos,stoneNormal;
out float bladeT,species,fade,seed,bendLight,bladeSide;
flat out int botanyKind;
const float TAU=6.28318530718;
const float levels[9]=float[9](0.,.56,.56,0.,.56,0.,.56,1.,.56);
const float sides[9]=float[9](-1.,1.,-1.,-1.,1.,1.,-1.,0.,1.);
const float smoothLevels[21]=float[21](0.,.29,.29,0.,.29,0.,.29,.56,.56,.29,.56,.29,.56,.81,.81,.56,.81,.56,.81,1.,.81);
const float smoothSides[21]=float[21](-1.,1.,-1.,-1.,1.,1.,-1.,1.,-1.,-1.,1.,1.,-1.,1.,-1.,-1.,1.,1.,-1.,0.,1.);
const int ringSector[15]=int[15](0,1,1,0,1,0,0,1,1,0,1,0,0,1,0);
const int ringLevel[15]=int[15](0,0,1,0,1,1,1,1,2,1,2,2,2,2,3);

vec3 stonePoint(float a,int tier,float id,out vec3 n){
 float ridges=sin(a*3.+id*13.)*.13+cos(a*5.-id*8.)*.078;
 float h=(.38+.24*fract(id*17.))*shape.x;
 float span=shape.x*(.93+.26*id),length=shape.x*(.63+.29*fract(id*21.));
 float width=tier==0?.79:tier==1?1.:tier==2?.70:0.;
 float rise=tier==0?-.033:tier==1?.34:tier==2?.82:1.;
 float wobble=sin(a*2.+id*17.)*(tier==1?.105:.095);
 float skew=(rise-.28)*.14;
 vec2 p=vec2(cos(a),sin(a))*width*(1.+ridges);
 vec2 shift=vec2(cos(id*25.),sin(id*25.))*skew;
 n=tier==3?vec3(0.,1.,0.):normalize(vec3(p.x,tier==0?-.25:tier==1?.24:.93,p.y));
 return vec3((p.x+shift.x)*span,(rise+(tier==1||tier==2?wobble:0.))*h,(p.y+shift.y)*length);
}

void main(){
 float placementSeed=fract(shape.y);
 int kind=int(shape.z);botanyKind=kind;
 float distanceToEye=distance(eye,root);
 species=fract(shape.z);stoneNormal=vec3(0.,1.,0.);bladeSide=0.;
 if(kind>=7&&kind!=9){
   bool ordinary=kind==8;
   int i=gl_VertexID%bladeSteps,stem=gl_VertexID/bladeSteps;
   float k=float(stem), r=fract(placementSeed*38.157+k*.379);
   // Additional cross sections only on the long ribbon. Short/fairway
   // geometry retains its own budget and the background uses fewer cuts.
   int segment=i/6, segments=(bladeSteps-3)/6, j=i%6;
   bool tip=i>=bladeSteps-3;
   float t=(float(segment)+(tip?(j==1?1.:0.):(j==1||j==2||j==4?1.:0.)))/float(segments+1);
   bladeSide=tip?(j==1?0.:j==2?1.:-1.):(j==1||j==4||j==5?1.:-1.);
   float wind=length(plantWind);
   vec2 gust=plantWind/(wind+2.6),prevailing=normalize(vec2(.85,.51)+gust*.69);
   float fan=roughPreview>.5&&!ordinary?(r-.5)*1.03:(r-.5)*2.18+(r>.95?1.12:0.);
   vec2 across0=vec2(-prevailing.y,prevailing.x);
   vec2 facing=normalize(prevailing*cos(fan)+across0*sin(fan));
   vec2 across=vec2(-facing.y,facing.x);
   float phase=dot(root.xz,vec2(.48,.28));
   float wave=.57+.32*sin(phase-plantPhase.z)+.11*sin(phase*1.91-plantPhase.w);
   fade=(1.-smoothstep(27.,48.,distanceToEye))*growth;
   if(stem>=3)fade*=detailFade*(1.-smoothstep(13.,24.,distanceToEye));
   if(shape.y>=1.)fade*=1.-smoothstep(20.,34.,distanceToEye);
   if(ordinary)fade*=1.-smoothstep(33.,46.,distanceToEye);
   vec2 sweep=facing*(shape.x*.31);
   float testT=clamp(dot(nearBall.xy-root.xz,sweep)/max(.001,dot(sweep,sweep)),0.,1.);
   float closeBall=nearBall.z*(1.-smoothstep(.12,.45,distance(root.xz+testT*sweep,nearBall.xy)));
   bool reed=!ordinary&&stem==2&&placementSeed>.92;
   float h=shape.x*(.57+.56*r)*(stem<3?1.:.65)*(1.-.91*closeBall)*fade;
   // Most blades track upward: a relaxed bend through the shoulder that
   // eases near its top. A minority leans over, with wind adding motion
   // rather than establishing a permanently horizontal tip.
   float outer=smoothstep(.71,.99,r);
   float curved=t*(.065+.075*r)+t*t*(.14+.15*r+.36*outer)-t*t*t*(.085+.08*r);
   float width=(.009+.022*r)*(1.-pow(t,1.37))*(.81+.22*sin(t*3.14159265))*sqrt(fade)*mix(.66,1.,smoothstep(.25,.68,species));
   if(roughPreview>.5&&!ordinary){
     curved=mix(curved,.13*t+(.24+.27*r)*t*t-.11*t*t*t,.83);
     width*=mix(.53,.87,smoothstep(.03,.40,t));
   }
   float crown=t*(1.-(.055+.083*r+.10*outer)*t*t);
   if(reed){h*=1.33;curved*=.42;crown=t*(1.-.049*t*t);width*=.29;}
   vec2 offset=across0*((r-.5)*.24)+prevailing*((fract(r*13.9)-.5)*.16);
   if(ordinary){
     // Shorter leaves keep the reference's fan and overlapping, angled faces.
     offset*=.74;
     curved*=1.24;
     width*=1.12-.13*outer;
   }
   vec2 curve=h*(curved*facing*(.78+.23*r)+gust*wave*t*t*.19);
   float twist=sin(t*3.+r*5.7)*t*.26;
   vec2 pos=offset+curve+(across+twist*facing)*width*bladeSide;
   vPos=root+vec3(pos.x,h*crown-h*.09*bladeSide*t,pos.y);
   bladeT=t;seed=r;
   bendLight=.44+.56*abs(dot(facing,vec2(.58,.814)));
   gl_Position=vp*vec4(vPos,1.);
   return;
 }
 if(kind>=4){
   int id=gl_VertexID%9,stem=gl_VertexID/9;
   float f=float(stem),t=levels[id],a=placementSeed*TAU+2.094395*f;
   vec2 axis=vec2(cos(a),sin(a)),side=vec2(-axis.y,axis.x);
   float r=fract(placementSeed*29.31+f*.251);
   vec2 anchor=axis*(.007+.024*r)*(kind==6?1.32:kind==9?1.13:1.);
   float near=nearBall.z*(1.-smoothstep(.064,.16,length(root.xz+anchor-nearBall.xy)));
   float wind=length(plantWind);
   vec2 breeze=plantWind/(wind+4.);
   float wave=.70+.30*sin(dot(root.xz,vec2(.51,.68))-plantPhase.z+t*.8);
   float h=shape.x*(.72+.28*r);
   fade=(1.-smoothstep(5.5,${SHORT_REACH.toFixed(1)},distanceToEye))*growth;
   if(kind==5)fade*=mix(1.,smoothstep(.016,.040,length(root.xz-nearBall.xy)),nearBall.z);
   fade=clamp(fade,0.,1.);
   h*=fade*(1.-.94*near);
   vec2 point=anchor+side*sides[id]*(.0037+.0042*r)*(1.-t*.8)+h*t*t*(axis*(.50+.32*r)+breeze*wave*(kind==6?1.05:.62));
   vPos=root+vec3(point.x,h*t,point.y);
   bladeT=t;seed=r;bendLight=.88+.12*abs(dot(axis,vec2(.57,.82)));
   gl_Position=vp*vec4(vPos,1.);
   return;
 }
 if(kind==3){
   // Broad shoulders and a bevelled, low crown. The irregular rings are
   // shared at the seams; the stone never grows or bends like a plant.
   int segment=gl_VertexID/15,corner=gl_VertexID%15;
   float a=placementSeed*TAU+float((segment+ringSector[corner])%8)*.7853981634;
   vec3 stone=stonePoint(a,ringLevel[corner],placementSeed,stoneNormal);
   fade=(1.-smoothstep(24.,38.,distanceToEye))*growth;
   if(shape.x>=${SOLID_STONE_MIN}||shape.y>=1.){
     // The physics uses the same dimensions and yaw. Fade opacity/LOD,
     // not the solid shape, so the stone never shrinks under the ball.
     float theta=float((segment+ringSector[corner])%8)*.7853981634;
     int t=ringLevel[corner];
     float rise=t==0?-.12:t==1?.34:t==2?.82:1.;
     float section=t==0?.9928:t==1?.9404:t==2?.5724:0.;
     vec3 axis=shape.x*vec3(.95+.15*placementSeed,.47+.16*fract(placementSeed*17.),.68+.21*fract(placementSeed*21.));
     vec3 face=vec3(cos(theta)*section,rise,sin(theta)*section);
     float c=cos(placementSeed*TAU),s=sin(placementSeed*TAU);
     stone=face*axis;
     vec3 normal=normalize(face/axis);
     stoneNormal=vec3(c*normal.x-s*normal.z,normal.y,s*normal.x+c*normal.z);
     stone.xz=vec2(c*stone.x-s*stone.z,s*stone.x+c*stone.z);
     vPos=root+stone;
   }else vPos=root+stone*fade;
   bladeT=0.;seed=placementSeed;bendLight=1.;
   gl_Position=vp*vec4(vPos,1.);
   return;
 }
 int stem=gl_VertexID/bladeSteps,id=gl_VertexID%bladeSteps;
 float f=float(stem), r=fract(placementSeed*95.354+f*.364);
 float angle=placementSeed*TAU+f*2.399963;
 vec2 facing=vec2(cos(angle),sin(angle)),across=vec2(-facing.y,facing.x);
 float upper=stem<3?1.:.34+r*.37;
 float t=bladeSteps==21?smoothLevels[id]:levels[id];
 float side=bladeSteps==21?smoothSides[id]:sides[id];
 float h=shape.x*(.65+r*.69)*upper;
 if(kind==1)h*=.66+.23*r;
 if(kind==2)h*=1.08;
 float stemFade=stem<3?1.:detailFade;
 fade=(1.-smoothstep(31.,49.,distanceToEye))*(stem<2?1.:1.-smoothstep(16.,32.,distanceToEye))*stemFade*growth;
 if(shape.y>=1.)fade*=1.-smoothstep(20.,34.,distanceToEye);
 float spread=stem<3?(.008+.010*r):(.011+.012*r);
 if(kind==1)spread=shape.x*(.135+r*.15);
 if(kind==2)spread=stem<3?(.007+.009*r):(.016+.010*r);
 float width=spread*(1.-t*.79)*mix(.83,1.,fade);
 if(kind==1)width*=.20+1.50*sin(t*3.14159265);
 if(kind==2&&stem>=3)width*=.18+.82*smoothstep(.25,.65,t);
 // Fixed roots and a travelling wave along the stem, like the cloth.
 // The quadratic arc carries the tip, with smaller delayed ripples.
 float near=nearBall.z*(1.-smoothstep(.085,.29,length(root.xz-nearBall.xy)));
 h*=1.-.84*near;
 float wind=length(plantWind);
 vec2 breeze=plantWind/max(.65,wind),sideWind=vec2(-breeze.y,breeze.x);
 float space=dot(root.xz,vec2(.31,.43));
 float wave=.52+.31*sin(space-plantPhase.z+t*.95)+.13*sin(space*1.94-plantPhase.w-f*.85+t*2.6);
 float force=wind/(wind+4.0);
 float lean=kind==1?.92:kind==2?.43:1.;
 vec2 arc=(facing*shape.x*(.20+r*.42)*lean+breeze*h*(.13+wave*.83)*force)*t*t;
 arc+=sideWind*h*force*t*t*t*.20*sin(space*.71-plantPhase.w+t*2.8+f*.63);
 float curveDrop=(.075+r*.08+force*.15)*t*t*t;
 vec2 shift=facing*shape.x*(kind==1?.055+f*.067:.17+f*.088)+across*width*side+arc*fade;
 vPos=root+vec3(shift.x,h*t*(1.-curveDrop)*fade,shift.y);
 bladeT=t;seed=r;
 bendLight=.60+.40*abs(dot(normalize(facing+arc/max(.06,h)),vec2(.57,.82)));
 gl_Position=vp*vec4(vPos,1.);
}`;

export const coverDepth=`#version 300 es
precision highp float;
in float fade;
void main(){if(fade<.17)discard;}`;
