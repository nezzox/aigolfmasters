import {stableTerrainGLSL} from './stable-terrain.mjs';
import {paradeCourse} from './parade-profiles.mjs';
import {buildParadeArt} from './parade-venue-art.mjs';
import {paradeSkyGLSL,paradeMotionGLSL,paradeSurfaceGLSL,paradeLightingGLSL} from './parade-shaders.mjs';
import {buildRagnarokArt,LAVA,FLAME,VENT_ASH,BUBBLE} from './ragnarok-venue-art.mjs';
import {buildAshfallArt} from './ashfall-venue-art.mjs';
import {buildCityArt,cityLightsFor,CITY_MATERIAL_GLOW} from './city-venue-art.mjs';
import {paradeStructureSweep} from './parade-structure-collision.mjs';
import {cityBlockSweep} from './city-collision.mjs';
import {NATIVE_BARK} from './plant-bark.mjs';
import {ARENA_POSTER_MATERIAL,buildCreativeArt,liveVenueBoard,confineIndoorCamera} from './creative-venue-art.mjs';
import {courseFinish,shoreWaterline} from './course-finish.mjs';
import {augustaCreekLevel} from './augusta-12-art.mjs';
import {SOLID_STONE_MIN} from './rough-stones.mjs';
import {referenceLight} from './reference-light.mjs';
import {linksTurf} from './links-turf.mjs';
import {linksSky} from './links-sky.mjs';
import {shorelineSegments,localShorePatches,interpolatedGround} from './shore-detail.mjs';
import {makeFlagClothMesh,stepFlagWind} from './flag-cloth.mjs';
import {height,surface,bounds,pin,tee,currentHole,burnZ} from './course.mjs';
import {makeOldCourseFlyover,makeSurveyFlyover,flightStructureVolumes} from './course-flight.mjs';
import {gameplayCameraGuard,makeShotOccluders,shotProtectionTargets} from './shot-camera-clearance.mjs';
import {lookAxes} from './course-camera.mjs';
import {MOTION_BALL_RADIUS,PHYSICAL_BALL_RADIUS,CUP_RADIUS} from './golf.mjs';
import {drawRobot,fitSwingClub} from './robot3d.mjs?v=blender1';
import {hasLinksRobotTrim,makeBlenderArmor} from './native-blender-robot.mjs';
import {ballSphere,STILL_BALL,peerBallTint,displayedBallHeight} from './ball3d.mjs';
import {createAntialias} from './antialias.mjs';
import {createRainOverlay,visualReveal} from './weather-visuals.mjs';
import {makeResolutionController} from './render-resolution.mjs';
import {MAT,buildWorld,roughTile,roughTileSize} from './world-art.mjs';
import {worldMaterials} from './world-materials.mjs';
import {pacificTerrain} from './pebble-world.mjs';
import {landscapeProfile,makeWaterTable} from './course-landscape.mjs';
import {createGrassMotion,coverDetail,coverAltitude,coverBirth} from './grass-motion.mjs';

import {paintFirstCut} from './rough-fringe.mjs';
import {turfAtlasLayout,turfPaintColor,sampleTurfClasses,markGreenCollar,heavyRoughPaintColor,sampleHeavyRoughMask} from './course-turf.mjs';
import {SURFACE_ORDER} from './courses/source-terrain.mjs';
import {packCover,coverVertex,coverDepth,CLOSE_STEM,SIMPLE_STEM,STONE_VERTEX_COUNT,COVER_SHADOW_SIZE,COVER_SHADOW_RANGE} from './ground-cover.mjs';
import {shortTurfTile,SHORT_TILE,SHORT_REACH,SHORT_SINK,SHORT_BLADES} from './short-turf.mjs';
import {makeRoughTileQueue} from './rough-tile-queue.mjs';
import {courseBotany,decorationLie} from './course-botany.mjs';
import {makeTreeAtlas,tagTreeFlex,treeFlexGLSL,TREE_FLEX_TAG,denseUnderstoryBeds} from './vegetation.mjs';
import {CEL_TUFT,celTufts} from './cel-tufts.mjs';
import {makeSandTraces,sandTraceMesh,SAND_TRACE_MATERIAL} from './sand-traces.mjs';
const vertex=`#version 300 es
layout(location=0) in vec3 p;
layout(location=1) in vec3 col;
layout(location=2) in float kind;
layout(location=3) in vec4 terrainNormal;
layout(location=5) in vec2 armorTexcoord;
uniform bool armorPass;
uniform mat4 armorModel;
uniform mat3 armorNormal;
uniform vec3 armorPigment;
out vec2 armorUV;
layout(location=4) in vec2 blenderUv;
uniform mat4 vp;
uniform vec4 golfBall;
uniform vec3 eye;
uniform vec2 plantWind;
uniform vec4 plantPhase;
uniform float elapsed;
out vec3 c;
out vec3 pos;
flat out int material;
out vec4 groundData;
out vec3 timberNormal;
out vec2 nativeUV;
${treeFlexGLSL}
void main(){
 material=int(kind+.5);pos=material==11?golfBall.xyz+p*golfBall.w:p;c=col;groundData=terrainNormal;timberNormal=vec3(0.);nativeUV=blenderUv;
 if(armorPass){
   pos=(armorModel*vec4(p,1.)).xyz;
   groundData=vec4(armorNormal*terrainNormal.xyz,0.);
   c=armorPigment;armorUV=armorTexcoord;
   gl_Position=vp*vec4(pos,1.);
   return;
 }
 armorUV=vec2(0.);
 if(material==26&&col.r>=2.){
  vec3 packedBark=(col-2.)*256.;
  c=floor(packedBark)/255.;
  timberNormal=(fract(packedBark)-.5)/.375;
 }
 if(material==${CEL_TUFT}){
   float flex=terrainNormal.w*terrainNormal.w;
   pos.xz+=plantWind/(1.+length(plantWind))*flex*.48*sin(plantPhase.x+.9*p.x+.38*p.z);
   pos.y-=smoothstep(42.,58.,distance(eye,p))*.58;
 }
 if((material==37||material==${NATIVE_BARK})&&terrainNormal.w<.5){
  float h=blenderUv.x,phase=p.x*.07+p.z*.145;
  vec2 heading=plantWind/(1.+length(plantWind));
  pos.xz+=heading*h*h*blenderUv.y*(.48+.38*sin(phase+plantPhase.x)+.14*sin(phase*1.78+plantPhase.y));
 }
 if(terrainNormal.w>${(TREE_FLEX_TAG-.5).toFixed(1)}&&(material==4||material==16||material==25||material==26||material==${MAT.sakuraBlossom})){
  float tip=material==16||material==25 ? 1.-col.y : 0.;
  pos=bendTree(p,terrainNormal,plantWind,plantPhase,eye,tip);
 }else if(material==13 || material==14 || material==16 || material==17 || material==25 || material==27 || material==28 || material==29){
  float tip=1.-col.y;
  float flex=material==14 ? terrainNormal.w : tip*tip*(material==17||material==27?.165:material==28?.064:.093);
  float sway=.49+.47*sin(dot(p.xz,vec2(.39,.21))-plantPhase.x)+.19*sin(dot(p.xz,vec2(.79,-.49))-plantPhase.y);
  float speed=length(plantWind);
  vec2 heading=plantWind/max(speed,.55);
  pos.xz+=flex*(heading*sway*(.21+min(speed/9.,1.)*.87));
  if(material==14&&terrainNormal.x>.5)
    groundData.x=smoothstep(50.,66.,distance(eye,p));
 }
 ${paradeMotionGLSL}
 if(material==${FLAME}||material==${VENT_ASH}){
  float flex=c.y*c.y;
  float drift=material==${FLAME}?.17:.51;
  pos.xz+=flex*vec2(sin(elapsed*3.1+c.z*17.),cos(elapsed*2.7+c.z*19.))*drift;
 }
 gl_Position=vp*vec4(pos,1.);
}
`;
// Share a non-jittered sampling footprint between turf and instanced
// grass. Calculate derivatives before entering shadow/terrain branches.
const shadowFilterGLSL=`
vec3 shadowPixelX,shadowPixelY;
float shadowKernel(mat4 light,float base){
 vec2 x=(light*vec4(shadowPixelX,0.)).xy;
 vec2 y=(light*vec4(shadowPixelY,0.)).xy;
 return clamp(max(base,.42*max(length(x),length(y))),base,base*2.5);
}
float shadowCoverage(vec3 point){
 vec3 edge=abs(point-.5);
 return 1.-smoothstep(.475,.498,max(edge.x,max(edge.y,edge.z)));
}
`;
const fragment=`#version 300 es
precision highp float;
in vec3 c;
in vec3 pos;
flat in int material;
in vec4 groundData;
in vec3 timberNormal;
in vec2 armorUV;
uniform bool armorPass,armorHasMap;
in vec2 nativeUV;
uniform highp sampler2DArray nativeArtwork;
uniform float arenaPosterLayer;
uniform vec3 nativeSward;
uniform vec3 eye, rightDir, upDir, forwardDir, sun;
uniform float monterey,refLighting,linksArt,celArt,vegetationPreview,augustaArt,augustaReference,animeArt,farTurfPreview;
uniform vec3 refSky,refBounce,refDirect,finishWater,finishEdge;
uniform vec3 courseArt;
uniform vec4 golfBall;
uniform vec4 golfBallShadow;
uniform vec4 soleShadows[2];
uniform vec2 cupCentre;
uniform vec4 poleShade;
uniform vec4 golfBallRotation;
uniform vec3 golfBallTint;
uniform float wet, rain, elapsed, skyPass, skyPhotoMix, robotShadowOn, legacyPath, plantAA;
uniform int sandCount;
uniform vec4 sandBeds[20];
uniform vec3 roadProfile,waterProfile;
uniform vec4 coastalProfile;
uniform vec2 windWorld;
uniform vec2 size, rayScale;
uniform mat4 staticLight, robotLight, teeLight, greenLight, coverLight;
uniform float coverShadowOn;
uniform bool stableGround;
uniform sampler2D turfMap, roughMap, stoneMap, skyMap, leafMap, reedMap, treeMap;
uniform highp sampler2DShadow staticShadow, robotShadow, teeShadow, greenShadow, coverShadow;
uniform vec3 teeShade;
// The links turf and rough mask are both bound to unit 14. They must
// share one sampler uniform so WebGL's 16-sampler implementations can link.
uniform sampler2D sourcePaint, detailTurfMap, linksSkyMap;
uniform vec4 paintBounds;
uniform int landscapeCode,cityLightCount;
uniform vec4 cityLamps[16];
uniform vec3 surveyedSand,shortTurf,roughEarth,arcadePalette;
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
float softUnion(float a,float b,float w){
 float q=max(w-abs(a-b),0.)/w;
 return min(a,b)-q*q*w*.25;
}
vec3 skyColor(vec3 ray,float sunHalo){
 float u=.5+atan(ray.z,ray.x)/(2.*PI)+.81;
 float elevation=max(0.,ray.y);
 float v=clamp(.504+(acos(clamp(ray.y,-1.,1.))/PI-.50)*1.32,0.,.501);
 // Longitude wraps; its direction vector does not. Differentiating atan
 // or fract across a wrap picked an averaged mip for isolated pixel quads,
 // leaving a dotted seam across the clouds. Keep repeat addressing and
 // supply the continuous azimuth gradient instead.
 vec2 azimuth=vec2(-ray.z,ray.x)/(2.*PI*max(dot(ray.xz,ray.xz),1.e-6));
 vec2 skyDx=vec2(dot(azimuth,dFdx(ray.xz)),dFdx(v));
 vec2 skyDy=vec2(dot(azimuth,dFdy(ray.xz)),dFdy(v));
 vec3 photo=mix(vec3(128.,155.,182.)/255.,textureGrad(skyMap,vec2(u,v),skyDx,skyDy).rgb,skyPhotoMix);
 float luma=dot(photo,vec3(.21,.72,.07));
 vec3 cleanBlue=mix(vec3(.63,.77,.86),vec3(.18,.37,.61),pow(smoothstep(0.,.86,elevation),.44));
 float cloud=smoothstep(.35,.76,luma);
 vec3 fair=mix(cleanBlue,clamp(photo*1.14+.035,0.,1.),cloud*.87);
 fair=mix(vec3(.77,.85,.89),fair,smoothstep(-.014,.102,ray.y));
 float align=max(0.,dot(ray,sun));
 if(celArt>.5||augustaArt>.5||courseArt.x>.5){
   // A seamless cylindrical field of rounded cloud banks, far above the
   // course. Rounded lobes share one flat underside and a cool shade band.
   float path=(u+courseArt.z)*13.;
   float island=floor(path), lane=fract(path);
   float seed=fract(sin(mod(island,13.)*41.42+1.3)*4378.62);
   float airy=courseArt.x>2.5?1.:0.;
   float coastalCloud=courseArt.x>1.5&&courseArt.x<2.5?1.:0.;
   float px=(lane-.5)*(2.65+.65*seed+airy*.41-coastalCloud*.16);
   float py=(ray.y-(.11+.095*seed+airy*.034-coastalCloud*.018))*(16.+4.*seed+coastalCloud*2.4);
   float a=length(vec2((px+.36)*2.48,(py+.04)*1.82));
   float b=length(vec2((px+.055)*2.84,(py-.28)*1.59));
   float c=length(vec2((px-.23)*3.30,(py-.11)*1.98));
   float e=length(vec2((px-.48)*3.23,(py+.10)*2.20));
   float base=length(vec2(px*1.26,(py-.18)*1.68))-1.;
   float lobes=softUnion(softUnion(a,b,.30),softUnion(c,e,.35),.29)-1.;
   float d=softUnion(lobes,base+.135,.14);
   float soft=clamp(fwidth(d)*1.15,.003,.038);
   float shape=1.-smoothstep(-soft,soft,d);
   vec3 blue=mix(vec3(.64,.88,.96),vec3(.11,.61,.90),smoothstep(0.,.66,ray.y));
   vec3 white=mix(vec3(.71,.85,.96),vec3(1.,.992,.951),smoothstep(-.17,-.085,py+px*.17+.18*sin(px*2.7)));
   if(augustaArt<.5&&courseArt.x>1.5&&courseArt.x<2.5){
     blue=mix(blue,vec3(.61,.76,.84),.43);
     white=mix(white,vec3(.88,.91,.92),.30);
     shape*=.93;
   }else if(augustaArt<.5&&courseArt.x>2.5){
     float horizon=1.-smoothstep(.0,.44,ray.y);
     blue=mix(blue,vec3(.82,.86,.81),horizon*.22);
     white=mix(white,vec3(1.,.968,.875),.23);
     shape*=.88;
   }
   vec3 clear=mix(blue,white,shape*smoothstep(.04,.11,ray.y));
   return mix(clear,mix(vec3(.58,.68,.78),vec3(.32,.43,.58),elevation),max(wet*.74,rain*.80));
 }
 if(linksArt>.5){
   float vt=clamp(.532-asin(clamp(ray.y,0.,1.))*.32,0.,.532);
   vec2 ddx=vec2(dot(azimuth,dFdx(ray.xz)),dFdx(vt));
   vec2 ddy=vec2(dot(azimuth,dFdy(ray.xz)),dFdy(vt));
   vec3 coast=textureGrad(linksSkyMap,vec2(u,vt),ddx,ddy).rgb;
   luma=dot(coast,vec3(.21,.72,.07));
   coast=mix(vec3(luma),coast,.80)*vec3(1.035,1.,.98);
   fair=mix(vec3(.64,.72,.78),coast,smoothstep(-.025,.075,ray.y));
 }
 if(monterey>.5){
   // A clear maritime sky preserves cool distance and a directional
   // horizon glow without turning every scene into an orange sunset.
   float horizon=exp(-elevation*8.6);
   vec3 zenith=mix(vec3(.33,.56,.71),vec3(.105,.29,.49),smoothstep(.0,.91,elevation));
   vec3 marine=mix(zenith,vec3(.78,.82,.80),horizon*.83);
   marine=mix(marine,fair,cloud*.40);
   fair=mix(fair,marine,.71);
   fair+=vec3(.099,.058,.022)*pow(align,11.)*horizon;
 }
 fair+=sunHalo*(vec3(.24,.17,.086)*pow(align,36.)+vec3(.42,.34,.23)*pow(align,420.));
 vec3 overcast=mix(vec3(.64,.69,.70),vec3(.25,.33,.41),smoothstep(0.,.83,elevation));
 overcast*=mix(.67,1.10,luma);
 // Rain clouds arrive before the ground is wet and can lift while it
 // dries. Use the existing panorama to shape the low cloud ceiling.
 vec3 stormDeck=mix(vec3(.54,.60,.66),vec3(.28,.35,.43),smoothstep(.02,.48,elevation));
 stormDeck*=mix(.70,1.19,smoothstep(.20,.80,luma));
 overcast=mix(overcast,stormDeck,rain*.67);
 return mix(fair,overcast,max(wet*.92,smoothstep(.025,.69,rain)*.91));
}
vec3 skyColor(vec3 ray){return skyColor(ray,1.);}
${shadowFilterGLSL}
float visibilityUV(highp sampler2DShadow map,vec3 uvz,float stepSize,float bias){
 float edge=shadowCoverage(uvz);
 if(edge<=0.)return 1.;
 float d=uvz.z-bias;
 vec2 k=uvz.xy;
 vec2 a=vec2(-.76,-.28)*stepSize,b=vec2(.36,-1.03)*stepSize,c=vec2(1.11,.48)*stepSize,e=vec2(-.41,1.04)*stepSize;
 // Bilinear comparison filters four depth tests per tap in hardware.
 // Interpolating raw depths first would produce false contact shadows.
 return mix(1.,.20*(texture(map,vec3(k,d))+texture(map,vec3(k+a,d))+texture(map,vec3(k+b,d))
       +texture(map,vec3(k+c,d))+texture(map,vec3(k+e,d))),edge);
}
float visibility(highp sampler2DShadow map,mat4 camera,float stepSize,float bias){
 return visibilityUV(map,(camera*vec4(pos,1.)).xyz*.5+.5,shadowKernel(camera,stepSize),bias);
}
float groundedShade(float incidence,float softness){
 float broadBias=.00032+.0010*(1.-incidence);
 if(refLighting<.5)return visibility(staticShadow,staticLight,1.32/1536.,broadBias);
 vec3 fine=(greenLight*vec4(pos,1.)).xyz*.5+.5;
 vec3 reach=abs(fine-.5);
 float blend=1.-smoothstep(.355,.485,max(reach.z,max(reach.x,reach.y)));
 // Stable world-space shadows. At the green map boundary, fade to the
 // whole-hole map instead of introducing a step as the camera moves.
 if(blend>.998)return visibilityUV(greenShadow,fine,shadowKernel(greenLight,softness/1536.),.00031+.00066*(1.-incidence));
 float coarse=visibility(staticShadow,staticLight,1.32/1536.,broadBias);
 if(blend<.002)return coarse;
 return mix(coarse,visibilityUV(greenShadow,fine,shadowKernel(greenLight,softness/1536.),.00031+.00066*(1.-incidence)),blend);
}
float ballDimples(vec2 uv){
 vec2 p=uv*7.5;
 p.x+=.5*mod(floor(p.y),2.);
 float radius=length((fract(p)-.5)*vec2(1.,.92));
 return (1.-smoothstep(.19,.39,radius))*(1.-smoothstep(.21,.6,length(fwidth(p))));
}
float bunker(vec2 p,vec4 profile){
 vec2 uv=(p-profile.xy)/profile.zw;
 if(any(greaterThan(abs(uv),vec2(1.3))))return 2.;
 return dot(uv,uv)+.18*uv.x*uv.y+.12*uv.x*(uv.y*uv.y-uv.x*uv.x);
}
// Crisp at close range. At distance leave the area-weighted mip coverage
// intact (including narrow strips) so the outline does not crawl in motion.
// A filtered, world-locked carpet of small leaf impressions. The short
// instanced tips sit on top of it at close range, not on a bare smooth layer.
float turfFibre(vec2 axis,vec2 scale,float footprint){
 vec2 cell=axis*scale,id=floor(cell),uv=fract(cell)-.5;
 float jitter=fract(dot(id,vec2(.754877666,.569840296))+.5);
 float lean=(jitter-.5)*.57;
 float side=abs(uv.x+(jitter-.5)*.44+lean*uv.y);
 float soft=.035+min(.19,footprint*scale.x*.22);
 float spine=(1.-smoothstep(.085-soft,.16+soft,side))*(1.-smoothstep(.21,.49,abs(uv.y)));
 return (spine-.20)*(jitter*.63+.51);
}

float turfEdge(float coverage,float footprint){
 return mix(smoothstep(.22,.78,coverage),coverage,smoothstep(.30,1.35,footprint));
}
// Cut borders tighter than the collar's gradual transition. Let the mip
// coverage take over as the projected texels become smaller than a pixel.
float mownEdge(float coverage,float footprint){
 return mix(smoothstep(.36,.64,coverage),coverage,smoothstep(.16,.78,footprint));
}
void main(){
 if(skyPass>.5){
   vec2 film=(gl_FragCoord.xy/size*2.-1.)*rayScale;
   vec3 ray=normalize(forwardDir+film.x*rightDir+film.y*upDir);
   vec3 bg=skyColor(ray);
   if(landscapeCode==14){
     float high=smoothstep(.03,.63,ray.y);
     bg=mix(vec3(.79,.88,.94),vec3(.31,.53,.73),high);
     float ribbon=.18+.047*sin(ray.x*12.+ray.z*9.)+.045*noise(ray.xz*7.4);
     float glow=(1.-smoothstep(.021,.15,abs(ray.y-ribbon)))*smoothstep(.18,.69,noise(ray.xz*12.7))*.37;
     bg+=glow*vec3(.02,.31,.24);
     float wisps=smoothstep(.64,.80,noise(ray.xz*17.+ray.y*36.))*smoothstep(.12,.22,ray.y);
     bg=mix(bg,vec3(.93,.94,.98),wisps*.41);
   }else if(landscapeCode==17){
     float high=smoothstep(-.05,.64,ray.y);
     bg=mix(vec3(.48,.318,.355),vec3(.093,.137,.263),high);
     float west=pow(max(0.,dot(normalize(vec3(.68,.02,-.58)),ray)),4.);
     float cloud=noise(ray.xz*12.+ray.y*25.)*.63+noise(ray.xz*25.-ray.y*19.)*.37;
     float ribbons=smoothstep(.45,.71,cloud)*(1.-smoothstep(.17,.61,ray.y));
     bg+=west*vec3(.30,.135,.064)*(1.-high)*.82;
     bg=mix(bg,bg*.63+vec3(.06,.029,.045),ribbons*.61);
     float ember=smoothstep(.92,.995,noise(floor(ray.xz*270.)))*smoothstep(.39,.82,ray.y);
     bg+=ember*.11;
${paradeSkyGLSL}
   }else if(landscapeCode==19){
     float high=smoothstep(-.04,.60,ray.y);
     bg=mix(vec3(.64,.282,.152),vec3(.103,.116,.169),high);
     float n=noise(ray.xz*9.3+ray.y*21.)*.62+noise(ray.xz*24.-ray.y*15.)*.38;
     float cloud=smoothstep(.35,.68,n)*(1.-smoothstep(.42,.82,ray.y));
     float halo=pow(max(0.,dot(ray,normalize(vec3(-.72,.035,.68)))),14.);
     bg=mix(bg,bg*.45+vec3(.047,.031,.061),cloud*.83);
     bg+=halo*vec3(.32,.140,.038);
     vec2 ember=ray.xz/max(ray.y+.35,.24)*187.;
     ember=vec2(ember.x+.23*elapsed,ember.y-1.6*elapsed);
     float e=noise(floor(ember)*1.3);
     float sparkle=(1.-smoothstep(.046,.16,length(fract(ember)-.5)))*smoothstep(.88,.97,e);
     bg+=sparkle*vec3(.82,.32,.07)*(1.-high)*.78;
   }else if(landscapeCode==18){
     float high=smoothstep(-.04,.64,ray.y);
     bg=mix(vec3(.69,.53,.355),vec3(.243,.314,.332),high);
     float n=noise(ray.xz*9.7+ray.y*24.)*.63+noise(ray.xz*23.-ray.y*15.)*.37;
     float cloud=smoothstep(.43,.71,n)*(1.-smoothstep(.42,.89,ray.y));
     float glow=pow(max(0.,dot(ray,normalize(sun))),12.);
     bg=mix(bg,bg*.63+vec3(.09,.031,.009),cloud*.66);
     bg+=glow*vec3(.34,.21,.091);
   }else if(landscapeCode==15)bg=vec3(.114,.162,.232);
   else if(landscapeCode==16){
     float lower=1.-smoothstep(.04,.44,ray.y);
     bg=mix(bg,vec3(.95,.83,.68),lower*.22);
   }
   vec2 p=gl_FragCoord.xy/size;
   float vignette=1.-.085*dot(p-.5,p-.5);
   outColor=vec4(bg*vignette,1.);
   return;
 }
 ${paradeSurfaceGLSL}
 if(material==${LAVA}){
   vec2 p=pos.xz*.52;
   float t=elapsed*.21, warp=noise(p*.51+vec2(.31*t,-.22*t));
   vec2 q=p+vec2(warp*.92+cos(p.y*.54-t)*.62,sin(p.x*.62+t)*.59);
   float A=sin(q.x*1.52+q.y*.77+t), B=sin(q.x*.62-q.y*1.71-t*.88);
   float seams=min(abs(A),abs(B));
   float seamWidth=max(.17,.61*fwidth(seams));
   float veins=1.-smoothstep(.04,seamWidth,seams);
   float rolls=noise(p*1.95+vec2(t*.48,-.91*t))*.57+noise(p*.67-vec2(.26*t,.17*t))*.43;
   float heat=clamp(.19+.57*smoothstep(.23,.82,rolls)+veins*.51,0.,1.);
   vec3 crust=mix(vec3(.113,.041,.045),vec3(.44,.082,.021),heat);
   vec3 molten=mix(vec3(.96,.174,.022),vec3(1.,.809,.226),smoothstep(.49,1.,heat));
   vec3 fire=mix(crust,molten,(.48+.38*c.g)*smoothstep(.26,.66,heat));
   vec3 burnt=vec3(.177,.065,.044)+veins*vec3(.27,.064,.010);
   fire=mix(burnt,fire,smoothstep(.12,1.,c.r));
   float far=1.-exp2(-distance(eye,pos)*.00177);
   outColor=vec4(mix(fire,vec3(.42,.215,.145),far*.72),1.);return;
 }
 if(material==${BUBBLE}){
   vec2 uv=2.*c.xy-1.;
   float r=length(uv),t=fract(elapsed*(.37+.19*c.z)+c.z*7.9);
   float texel=max(.017,fwidth(r)),size=.05+t*.75;
   float ring=1.-smoothstep(.040,.042+texel,abs(r-size));
   float wake=1.-smoothstep(.022,.023+texel,abs(r-size*.75));
   float shine=ring*(1.-t)+wake*t*.40;
   if(shine<.11)discard;
   outColor=vec4(mix(vec3(.71,.113,.028),vec3(1.,.75,.259),shine),1.);return;
 }
 if(material==${FLAME}||material==${VENT_ASH}){
   float y=c.y,u=c.x-.5,phase=c.z*22.2;
   float n=noise(vec2(u*5.7,y*4.4-elapsed*1.9)+phase);
   float sinuous=sin(y*7.1-elapsed*(2.5+c.z)+phase)*(.035+y*.092);
   float span=abs(u-sinuous);
   if(material==${FLAME}){
     float pulse=.51+.49*sin(elapsed*(3.3+c.z)+phase);
     float rim=(.34-.315*y)*(.60+.54*n);
     if(span+(1.-n)*y*.16>rim||y>.63+.18*pulse+.19*n)discard;
     float core=(1.-smoothstep(.09,.37,span*1.46+y*.16))*(1.-smoothstep(.15,.80,y));
     vec3 tone=mix(vec3(.85,.095,.028),vec3(1.,.659,.12),n*.8+core*.2);
     outColor=vec4(mix(tone,vec3(1.,.966,.52),core),1.);return;
   }
   float dust=(1.-smoothstep(.02,.38,span))*smoothstep(.20,.74,n)*sin(3.14159*y)*.47;
   vec2 id=mod(floor(gl_FragCoord.xy),vec2(4.));
   if(dust<=fract((id.x+id.y*4.)*.61803398875))discard;
   outColor=vec4(mix(vec3(.36,.195,.16),vec3(.27,.22,.24),y),1.);return;
 }
 ${stableTerrainGLSL(CUP_RADIUS)}
 shadowPixelX=dFdx(pos);shadowPixelY=dFdy(pos);
 vec3 n=normalize(cross(shadowPixelX,shadowPixelY));
 if(!gl_FrontFacing)n=-n;
 vec3 toEye=eye-pos;float dist=length(toEye);
 vec2 groundDx=fwidth(pos.xz);float footprint=max(groundDx.x,groundDx.y);
 vec3 view=toEye/max(dist,.001);
 if(dot(n,view)<0.)n=-n;
 vec3 base=linearColor(clamp(c,0.,1.));
 float rough=.82, metal=0., foliage=0., coverage=1.;
 bool lawn=material==1||material==2;
 bool trueGround=material==1;
 if(trueGround&&distance(pos.xz,cupCentre)<${CUP_RADIUS})discard;
 bool mappedCoast=coastalProfile.w<-.5;
 vec3 celGround=vec3(0.);
 bool mappedScene=mappedCoast||landscapeCode>0;
 if(lawn){
   vec2 p=pos.xz;
   vec2 a=p*1.35,b=vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)*.64;
   float sandCandidate=trueGround?smoothstep(1.01,2.51,groundData.w):0.;
   float irregular=trueGround?clamp(groundData.w,0.,.98):.92;
   float green=trueGround?smoothstep(.25,.87,-groundData.w):0.;
   float exactSand=-1.,sandLip=0.,cut=0.,firstCut=0.,heavyBed=0.,collar=0.,dampShore=0.,bankShore=0.;
   if(trueGround){
     vec2 uv=(p-paintBounds.xy)/paintBounds.zw;
     if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.)))){
       vec4 masks=texture(sourcePaint,uv);
       float waterMark=min(masks.r,min(masks.g,masks.b));
       green=turfEdge(max(0.,masks.r-waterMark),footprint);
       cut=mownEdge(max(0.,masks.b-waterMark),footprint);
       collar=max(0.,turfEdge(masks.a,footprint)-green);
       if(mappedScene){
         float unfilteredSand=max(0.,masks.g-waterMark);
         exactSand=mownEdge(unfilteredSand,footprint);
         sandCandidate=exactSand;
         // A narrow inner lip reads as a cut in the sod without changing
         // the sampled grade or drawing a dark contour around the grass.
         sandLip=exactSand*(1.-smoothstep(.60,.97,unfilteredSand))*(1.-smoothstep(.12,.48,footprint));
       }
       vec2 roughMasks=texture(detailTurfMap,uv).rg;
       float clearRough=1.-max(max(green,cut),max(waterMark,mappedScene?max(0.,exactSand):masks.g));
       firstCut=mownEdge(roughMasks.g,footprint)*clearRough;
       heavyBed=mownEdge(roughMasks.r,footprint)*clearRough;
       // Rounded vertex colour and normals still provide the shape of the
       // ground. Short turf wins decisively on the correct side of its edge.
       base=mix(base,linearColor(shortTurf),cut*.93);
       float turf=1.-max(waterMark,masks.g-waterMark);
       irregular=mix(irregular,mix(max(.50,irregular),.055,cut),turf);
       if(!mappedCoast&&landscapeCode>0){
         vec3 around=textureLod(sourcePaint,uv,3.3).rgb;
         dampShore=min(around.r,min(around.g,around.b))*(1.-waterMark);
         if(augustaArt>.5||courseArt.x>.5)bankShore=max(dampShore,waterMark);
       }
     }
   }
   if(celArt>.5||animeArt>.5){
     float stripe=smoothstep(-.28,.28,sin((p.x*.22+p.y*.105)*PI));
     float scallop=smoothstep(.26,.72,noise(p*1.14))*(1.-smoothstep(.26,.72,footprint));
     vec3 grass=mix(vec3(.21,.56,.27),vec3(.40,.69,.32),.34+.66*scallop);
     if(footprint<.13){
       vec2 grid=p*3.2;
       vec2 tuft=fract(grid)-vec2(.5,.46+noise(floor(grid)*3.4)*.20);
       float stroke=length(vec2(7.5*(tuft.x-.43*tuft.y*tuft.y),2.95*tuft.y));
       float brush=(1.-smoothstep(.42,.56,stroke))*(1.-smoothstep(.039,.12,footprint));
       grass=mix(grass,vec3(.54,.72,.30),brush*.38);
     }
     vec3 fair=mix(vec3(.57,.76,.29),vec3(.63,.82,.34),stripe);
     vec3 putting=mix(vec3(.43,.75,.30),vec3(.48,.79,.34),stripe*.42);
     celGround=mix(grass,fair,cut);
     celGround=mix(celGround,vec3(.49,.70,.29),collar*.66);
     celGround=mix(celGround,putting,green);
     vec3 sand=mix(vec3(.89,.73,.47),vec3(.98,.86,.61),.38+scallop*.62);
     if(animeArt>.5){
       // A painted carpet reads at game distance, with overlapping 3D
       // blades nearer the camera. The mask still decides grass length.
       float patches=smoothstep(.31,.67,noise(p*vec2(.34,.57)));
       vec3 under=mix(vec3(.115,.373,.203),vec3(.302,.572,.273),patches);
       vec3 cutPaint=mix(vec3(.375,.620,.226),vec3(.487,.704,.262),stripe);
       vec3 greenPaint=mix(vec3(.323,.637,.275),vec3(.416,.71,.320),stripe*.42);
       // Irregular little painted fans at each cut, not striped noise.
       vec2 grid=p*mix(6.6,13.2,green);
       vec2 local=fract(grid)-vec2(.5,.46+noise(floor(grid)*2.1)*.19);
       float fan=min(length(vec2(7.5*(local.x+.18*local.y),2.6*local.y)),
                     length(vec2(8.7*(local.x-.33*local.y-.085),2.4*local.y)));
       float stroke=(1.-smoothstep(.32,.68,fan))*(1.-smoothstep(.026,.11,footprint));
       float fine=stroke*(.25+.75*noise(floor(grid)*1.71));
       if(farTurfPreview>.5&&trueGround){
         // Match the near ruff's green roots and lit tips without extending
         // the instance radius. World-space pigment is filtered by pixel
         // footprint so the middle distance doesn't resolve as a dot grid.
         vec2 axis=vec2(dot(p,vec2(.855,.519)),dot(p,vec2(-.519,.855)));
         float warp=noise(axis*vec2(.19,.28))-.5;
         float masses=noise(axis*vec2(.155,.41)+vec2(warp*.48,0.));
         float islands=smoothstep(.22,.78,masses);
         float blades=noise(axis*vec2(1.05,3.8)+vec2(warp*1.3,warp*.49))-.5;
         float grain=blades*(1.-smoothstep(.085,.45,footprint));
         float groundOnly=max(smoothstep(8.,31.,dist),smoothstep(.055,.20,footprint));
         float farWash=smoothstep(72.,178.,dist);
         vec3 ruffPaint=mix(vec3(.128,.376,.201),vec3(.277,.554,.262),islands);
         vec3 heavyPaint=mix(vec3(.090,.292,.169),vec3(.254,.495,.212),islands);
         ruffPaint=mix(ruffPaint,heavyPaint,heavyBed);
         ruffPaint+=vec3(.133,.161,.060)*grain;
         ruffPaint=mix(ruffPaint,vec3(.209,.459,.225),.24*farWash);
         under=mix(under,ruffPaint,groundOnly*.93);
         float mowingTone=mix(stripe,.5,.44*farWash);
         vec3 cutDistance=mix(vec3(.384,.609,.230),vec3(.480,.695,.263),mowingTone);
         cutDistance+=vec3(.067,.080,.029)*grain;
         cutPaint=mix(cutPaint,cutDistance,smoothstep(8.,29.,dist)*.82);
         fine*=1.-groundOnly*.92;
       }
       under+=vec3(.092,.10,.043)*fine;
       cutPaint+=vec3(.082,.091,.040)*fine;
       greenPaint+=vec3(.041,.062,.032)*fine;
       celGround=mix(under,cutPaint,cut);
       celGround=mix(celGround,mix(under,cutPaint,.65)*vec3(1.12,1.035,.98),firstCut*.98);
       celGround=mix(celGround,vec3(.36,.66,.23),collar*.72);
       celGround=mix(celGround,greenPaint,green);
       sand=mix(vec3(.88,.688,.425),vec3(1.,.876,.63),scallop*.48+.45);
       if(augustaReference<.5){
         float prepared=max(max(cut,green),collar);
         // A shared ink ramp, not one shared biome. Preserve the dry
         // regions and coastal bluff tints outside maintained turf.
         vec3 regional=clamp(shortTurf-vec3(.333,.414,.207),vec3(-.085),vec3(.085));
         vec3 localHue=regional*vec3(.44,.55,.44);
         celGround+=localHue;
         if(landscapeCode==16){
           float dune=smoothstep(.22,.80,noise(p*vec2(.10,.145)));
           vec3 grit=mix(vec3(.475,.311,.172),vec3(.711,.528,.288),dune);
           vec3 dryTurf=mix(celGround*vec3(1.,.88,.84),grit,.40+.20*heavyBed);
           celGround=mix(dryTurf,celGround*vec3(.93,.93,.87),smoothstep(.02,.84,prepared));
           sand=mix(sand,vec3(.893,.716,.461),.46);
         }else if(landscapeCode==19){
           float stone=smoothstep(.12,.77,noise(p*vec2(.12,.19)));
           vec3 grit=mix(vec3(.173,.157,.157),vec3(.398,.315,.277),stone);
           vec3 dry=mix(celGround*vec3(.81,.784,.65),grit,.40+.27*heavyBed);
           celGround=mix(dry,celGround*vec3(.95,.94,.85),smoothstep(.02,.84,prepared));
           sand=mix(sand,vec3(.594,.493,.422),.82);
         }else if(landscapeCode==18){
           float dryPatch=smoothstep(.22,.78,noise(p*vec2(.13,.21)));
           vec3 grit=mix(vec3(.39,.326,.219),vec3(.62,.487,.305),dryPatch);
           vec3 dryTurf=mix(celGround*vec3(1.,.86,.70),grit,.40+.23*heavyBed);
           celGround=mix(dryTurf,celGround*vec3(.95,.94,.84),smoothstep(.02,.84,prepared));
           sand=mix(sand,vec3(.738,.625,.460),.52);
         }else if(landscapeCode==1){
           float dune=smoothstep(.22,.74,noise(p*vec2(.085,.132)));
           vec3 dry=mix(vec3(.685,.526,.305),vec3(.923,.765,.486),dune);
           celGround=mix(dry,celGround,smoothstep(.04,.82,prepared));
           sand=mix(sand,vec3(.962,.855,.666),.39);
         }else if(courseArt.x>1.5&&courseArt.x<2.5&&monterey<.5){
           vec3 dune=mix(celGround,vec3(.56,.565,.298),.35+.24*patches);
           celGround=mix(dune,celGround,prepared);
         }
       }
     }
     celGround=mix(celGround,sand,max(0.,sandCandidate));
     celGround*=1.-sandLip*.17;
     float bluff=smoothstep(.34,.72,1.-groundData.y)*(1.-max(max(cut,green),sandCandidate));
     celGround=mix(celGround,mix(vec3(.55,.41,.29),vec3(.72,.58,.40),smoothstep(-.22,.27,sin(pos.y*1.61+p.x*.03))),bluff*.92);
   }
   // Filter procedural detail by the projected size of its smallest feature.
   // Native texture mips handle the sampled material, not shader noise.
   float fineLod=1.-smoothstep(.055,.29,footprint);
   float mediumLod=1.-smoothstep(.20,.62,footprint);
   if(trueGround)n=normalize(groundData.xyz);
   float detailed=texture(turfMap,a).r,t2=texture(roughMap,b).r;
   float details=texture(turfMap,vec2(p.x*.91+p.y*.41,p.y*.91-p.x*.41)*3.35).r;
   float detail=mix(detailed-.46,t2-.445,.04+irregular*.65)*mix(.71,1.10,irregular)+(details-.465)*mix(.20,.42,irregular)*fineLod;
   float bowl=noise(p*.041)*.46+noise(p*.11)*.38+noise(p*.28)*.16;
   float dry=smoothstep(.28,.78,bowl);
   float fleck=mix(.5,noise(p*2.82),mediumLod)*.24+noise(p*.71)*.30+noise(p*.19)*.46;
   float stripeAxis=(p.x*.22+p.y*.063+sin(p.y*.026)*.58);
   float stripe=sin(stripeAxis*PI)*(1.-smoothstep(.23,.82,fwidth(stripeAxis)));
   float mow=trueGround?(1.-smoothstep(.10,.70,irregular))*(.078+.065*smoothstep(5.,75.,dist)):0.;
   float bentMow=mix(stripe,-stripe,smoothstep(-.48,.63,view.z)*.55)*mow;
   if(!trueGround){mow=0.; dry*=.35;}
   float bareSpots=noise(p*.39+vec2(4.3,1.4))*.70+noise(p*.86)*.30;
   float worn=smoothstep(.44,.81,bareSpots)*(.28+irregular*.56);
   base*=max(.46,1.+detail*(2.15+irregular*1.05)+bentMow+(fleck-.5)*(.30+irregular*.61));
   base*=mix(vec3(.90,1.014,.99),vec3(1.21,.97,.74),dry*(.65+irregular*.32));
   base=mix(base,linearColor(vec3(.36,.343,.215))*(.39+t2*1.59),worn*mix(.24,.53,irregular));
   if(trueGround&&irregular>.045){
     float wrack=.55*sin(p.x*.31+p.y*.074)+.31*sin(p.y*.191-p.x*.066)+.14*sin(p.x*.91+p.y*.43);
     float drain=.55*cos(p.x*.17-p.y*.123)+.27*sin(p.y*.246+p.x*.21)+.18*cos(p.x*.87-p.y*.24);
     float variation=(noise(p*.49+vec2(4.8,2.1))-.5)*.49+(fleck-.5)*.27;
     float fescue=smoothstep(-.28,.58,wrack-.22*drain+variation)*smoothstep(.20,.81,irregular);
     float darkReeds=smoothstep(.04,.65,drain+variation)*smoothstep(.13,.74,irregular);
     float heath=(1.-smoothstep(-.64,-.25,drain+.22*wrack+variation))*smoothstep(.25,.84,irregular);
     vec3 straw=linearColor(vec3(.453,.387,.212))*clamp(1.02+detail*2.7,.50,1.42);
     vec3 sedge=linearColor(vec3(.274,.341,.174))*clamp(1.+detail*2.3,.52,1.40);
     vec3 brush=linearColor(vec3(.356,.301,.214))*clamp(1.+detail*2.1,.60,1.3);
     // Mottled lower thatch is darker at the base of the solid foliage,
     // with swept fibrous texture instead of a flat tan soil colour.
     float swale=noise(vec2(p.x*2.8+p.y*.63,p.x*.46+p.y*5.2));
     float thatch=texture(roughMap,b*2.34+vec2(.13,.41)).r;
     float habitat=smoothstep(.15,.83,irregular);
     base=mix(base,straw,.53*fescue);
     base=mix(base,sedge,.90*darkReeds);
     base=mix(base,brush,.63*heath);
     // Layers of regional soil, loose litter and broad patches under the
     // blades keep the rough legible even when the close vegetation fades.
     float exposure=smoothstep(.43,.79,bareSpots+.30*(1.-detailed)+.15*drain);
     vec3 under=mix(linearColor(shortTurf*.83),linearColor(roughEarth),.22+exposure*.62);
     under*=mix(.53,1.43,swale);
     float islands=smoothstep(.38,.67,texture(roughMap,b*.79+.16).r);
     base=mix(base,under,habitat*(.27+.26*darkReeds+.18*exposure));
     base*=1.+habitat*((thatch-.445)*(.53+.33*islands)+mediumLod*(swale-.51)*.31);
   }
   float darkCrevice=pow(clamp((.55-detailed)*2.7,0.,1.),1.8);
   base*=1.-darkCrevice*mix(.13,.38,irregular)*fineLod*exp2(-dist*.026);
   // Greens use evenly cut bentgrass, subtle mowing sheen and no raised
   // vegetation or coarse crevice normals. Fairway keeps a visible fibre.
   float nap=sin((p.x*.31+p.y*.112)*PI)*(1.-smoothstep(.21,.72,footprint));
   // Regional growing conditions remain visible even on maintained grass:
   // derive a limited hue shift from each venue's own fairway palette.
   vec3 regional=clamp(shortTurf-vec3(.333,.414,.207),vec3(-.06),vec3(.06));
   vec3 greenPaint=vec3(.346,.445,.215)+regional*.61;
   float striping=(.5+.5*nap)*smoothstep(.0,.68,1.-footprint);
   vec3 groomed=linearColor(greenPaint)*(.89+.17*bowl+.072*nap+.51*(details-.465)*fineLod);
   groomed*=vec3(1.+.037*striping,1.0,1.-.040*striping);
   if(trueGround&&green>.005){
     // A putting surface stays geometrically smooth. Fine leaf grain and
     // two scale bands of mower sheen are paint, with screen-space falloff
     // to avoid a driveway-like flat colour or real grass straws.
     vec2 leafAx=vec2(dot(p,vec2(.919,.394)),dot(p,vec2(-.394,.919)));
     float closest=1.-smoothstep(.021,.152,footprint);
     float grassLeaf=(texture(turfMap,leafAx*vec2(21.3,12.7)).r-.50)*.29*closest;
     float packed=(noise(leafAx*vec2(11.9,22.7))-.48)*.135*closest;
     float lay=(noise(leafAx*vec2(3.90,9.1))-.5)*.11*(1.-smoothstep(.14,.41,footprint));
     float knitted=(texture(turfMap,leafAx*vec2(8.7,21.5)).r-.49)*.22*(1.-smoothstep(.040,.255,footprint));
     float fibres=turfFibre(leafAx,vec2(57.,39.),footprint)*(1.-smoothstep(.012,.061,footprint))*.17;
     float grain=grassLeaf+packed+lay+knitted+fibres;
     if(augustaReference>.5)grain*=.70;
     else if(courseArt.x>.5)grain*=.82;
     float coma=(.5+.5*abs(dot(normalize(view.xz+vec2(.0001)),vec2(.522,.853))))*(1.-max(0.,dot(n,view)))*.023;
     groomed*=vec3(1.+grain*.89,1.+grain,1.+grain*.54+coma);
   }
   if(linksArt>.5&&trueGround){
     // The existing spatial lie masks still determine every boundary.
     float russet=smoothstep(.31,.77,bowl+.11*(fleck-.5))*smoothstep(.15,.83,irregular);
     vec3 straw=linearColor(vec3(.47,.394,.245))*(.69+.66*t2);
     base=mix(base,straw,.31*russet);
     float mowWave=sin((p.x*.31+p.y*.112)*PI)*(1.-smoothstep(.22,.75,footprint));
     groomed*=vec3(1.16,1.08,.88)*(1.+mowWave*.136);
   }
   base=mix(base,groomed,green);
   if(trueGround){
     base*=1.-dampShore*.39*(1.-green);
     vec3 groom=base*vec3(.983,1.08,.96)*(1.02+.027*nap);
     if(cut>.005&&green<.98){
       vec2 grassAx=vec2(dot(p,vec2(.878,.479)),dot(p,vec2(-.479,.878)));
       float closeLeaves=1.-smoothstep(.034,.161,footprint);
       float fibres=(texture(turfMap,grassAx*vec2(15.8,25.9)).r-.46)*.43*closeLeaves;
       float lawnWeave=(noise(grassAx*vec2(18.5,8.0))-.5)*.106*(1.-smoothstep(.038,.25,footprint));
       float tuftTone=(texture(turfMap,grassAx*vec2(4.6,9.3)+vec2(.17,.61)).r-.49)*.53*(1.-smoothstep(.090,.43,footprint));
       float underFibre=turfFibre(grassAx,vec2(26.,18.),footprint)*(1.-smoothstep(.035,.145,footprint))*.23;
       float wave=(noise(grassAx*.95)-.53)*.069+tuftTone+underFibre;
       // The packed leaves have a directional sheen: two adjacent cuts
       // remain readable in overcast light as well as in direct sunlight.
       float interval=grassAx.x*.27+grassAx.y*.048;
       float swath=sin(interval*PI)*(1.-smoothstep(.17,.55,fwidth(interval)));
       float leafLay=dot(normalize(view.xz+vec2(.0001)),vec2(.878,.479));
       float reflectance=swath*(.044+.065*abs(leafLay))*leafLay;
       groom*=vec3(1.+fibres*.83+wave+reflectance,1.+fibres+lawnWeave+wave+reflectance,1.+fibres*.44+wave*.70+reflectance*.88);
       if(augustaArt>.5)groom*=1.+.165*swath;
       else if(courseArt.x>.5)groom*=1.+courseArt.y*swath;
       if(augustaReference>.5){
         float courseGrain=(texture(turfMap,grassAx*vec2(4.5,12.)).r-.5)*(1.-smoothstep(.025,.19,footprint));
         groom*=1.+.10*courseGrain;
       }
     }
     base=mix(base,groom,cut*.87*(1.-green));
     // The 70 cm collar is a separate intermediate mowing length, not an
     // expanded putting surface. Keep it subdued when seen from afar.
     vec3 hem=mix(base,linearColor(shortTurf),.40)*vec3(.94,.99,.96);
     hem*=.96+.05*nap+(details-.465)*.29*mediumLod;
     base=mix(base,hem,collar*.78);
   }
   if(trueGround&&nativeSward.x>.5&&sandCandidate<.72&&footprint<.64){
     // Blender's fine procedural density/slope fields, softly blended to
     // the original green/fairway/rough masks across the full course. Use
     // explicit gradients: legacy sand, water and steep banks remain the
     // existing native materials.
     vec2 e=vec2(dot(p,vec2(.81,-.58)),dot(p,vec2(.58,.81)));
     vec2 du=dFdx(e),dv=dFdy(e);
     float cutMix=clamp(cut+(1.-irregular)*.24,0.,1.);
     vec4 longField=textureGrad(nativeArtwork,vec3(e/.91,nativeSward.x),du/.91,dv/.91);
     vec4 fairField=textureGrad(nativeArtwork,vec3(e/.73,nativeSward.y),du/.73,dv/.73);
     vec4 greenField=textureGrad(nativeArtwork,vec3(e/.36,nativeSward.z),du/.36,dv/.36);
     vec4 field=mix(mix(longField,fairField,cutMix),greenField,green);
     float weight=(1.-smoothstep(.062,.48,footprint))*(1.-smoothstep(.13,.62,sandCandidate))*smoothstep(.40,.81,n.y);
     float dryField=clamp((field.a-.39)*.29,0.,.18)*(1.-green*.78);
     vec3 grassTint=mix(vec3(.94,1.055,.94),vec3(1.16,.96,.74),dryField);
     base*=mix(vec3(1.),grassTint*(.89+field.b*.27),weight*.76);
     vec2 roughDirection=field.rg-.5;
     vec2 bladeSlope=vec2(.81,-.58)*roughDirection.x+vec2(.58,.81)*roughDirection.y;
     vec3 leafNormal=vec3(bladeSlope.x,0.,bladeSlope.y);
     n=normalize(n+(leafNormal-n*dot(n,leafNormal))*weight*mix(.17,.088,green));
   }
   // Refuse to sample microstructure outside its screen-space band.
   // The top coat is smoother on a green and broken/fibrous in rough.
   if(fineLod>.001&&green<.998){
     vec2 grains=vec2(texture(turfMap,a+vec2(.026,0.)).r-detailed,texture(turfMap,a+vec2(0.,.026)).r-detailed);
     n=normalize(n+vec3(grains.x,0.,grains.y)*mix(.41,.84,irregular)*fineLod*(1.-green)*exp2(-dist*.027));
   }
   if(linksArt>.5&&trueGround&&fineLod>.001){
     // A single mipmapped photographic leaf tile gives the existing
     // grass colors real fine detail. No extra blades or draw pass.
     vec3 tile=texture(detailTurfMap,p*mix(2.35,5.25,green)).rgb;
     float grain=dot(tile,vec3(.29,.64,.07))-.33;
     base*=mix(vec3(1.),vec3(1.+grain*1.72,1.+grain*1.83,1.+grain*1.40),fineLod*.82);
   }
   base*=1.-wet*.24;
   rough=mix(mix(.96,.85,green),.57,wet*(.75+.25*bowl));
   if(trueGround&&!mappedScene&&legacyPath<1.5){
     // Gravel service paths are a ground material, not another thin polygon
     // fighting the depth buffer. Path profiles follow both courses' edges.
     float dyke=step(.5,legacyPath);
     float centre=mix(94.+3.5*sin(p.y*.023),87.-5.*sin(.014*p.y+.65),dyke);
     float wear=abs(p.x-centre),start=mix(20.,31.,dyke),end=mix(267.,335.,dyke);
     float path=smoothstep(start-1.,start+2.,p.y)*(1.-smoothstep(end-2.,end+1.,p.y))*(1.-smoothstep(1.15,1.98,wear));
     if(path>0.){
       float edgeNoise=noise(p*1.51)*.36-.18;
       path*=1.-smoothstep(1.18,1.86,wear+edgeNoise);
       float chips=texture(stoneMap,p*1.27).r;
       float grit=(noise(p*13.4)-.5)*fineLod;
       float pebbles=0.;
       if(footprint<.13){
         vec2 cell=p*17.9,id=floor(cell);
         float pale=noise(id+vec2(.7,1.9));
         vec2 grain=fract(cell)-.5+(vec2(pale,noise(id+vec2(5.2,.9)))-.5)*.38;
         float radius=.17+pale*.21;
         float stone=1.-smoothstep(radius-.064,radius+.095,length(grain*vec2(1.,1.22)));
         pebbles=stone*(pale-.34-grain.y*.63)*(1.-smoothstep(.026,.13,footprint));
       }
       vec3 gravel=linearColor(vec3(.54,.493,.390))*(.63+chips*.66+grit*.24+pebbles*.39)*(1.-wet*.28);
       base=mix(base,gravel,path);
       rough=mix(rough,.94,path);
     }
   }
   if(trueGround&&roadProfile.y>0.){
     float d=p.y-roadProfile.x-roadProfile.z*p.x;
     float shoulder=(1.-smoothstep(roadProfile.y*.52,roadProfile.y*.64,abs(d)));
     float asphalt=(1.-smoothstep(roadProfile.y*.47,roadProfile.y*.52,abs(d)));
     float gravel=texture(stoneMap,p*1.49).r;
     vec3 lane=linearColor(vec3(.302,.299,.284))*(.79+.41*gravel)*(1.-wet*.32);
     vec3 verge=linearColor(vec3(.517,.459,.352))*(.73+.54*gravel)*(1.-wet*.25);
     base=mix(base,mix(verge,lane,asphalt),shoulder);
     rough=mix(rough,mix(.92,.56,wet),asphalt);
   }
   if(sandCandidate>0. && (sandCount>0||mappedScene)){
     float d=2.;
     for(int i=0;i<20;i++){
       if(i>=sandCount)break;
       d=min(d,bunker(pos.xz,sandBeds[i]));
     }
     float sand=mappedScene?(exactSand<0.?smoothstep(1.8,5.25,groundData.w):exactSand):1.-smoothstep(.94,1.04,d);
     if(sand>0.){
       float grains=fineLod>.001?(noise(p*19.)-.5)*.24*fineLod:0.;
       float grain=.31+grains+(noise(p*6.2)-.5)*.30*mediumLod+texture(stoneMap,p*.96).r*.40;
       vec2 swept=vec2(dot(p,vec2(.946,.324)),dot(p,vec2(-.324,.946)));
       float rakePath=swept.y+.39*sin(swept.x*.30)+.11*sin(swept.x*.95);
       float rake=.065*sin(29.*rakePath)*(1.-smoothstep(.018,.19,fwidth(rakePath)));
       float wash=noise(p*.14)*.61+noise(p*.47)*.39;
       rake*=smoothstep(.22,.58,wash); // Maintain irregular untended margins.
       vec3 dune=linearColor(mappedScene?mix(surveyedSand*.935,surveyedSand*1.03,wash):mix(vec3(.766,.643,.445),vec3(.817,.728,.566),wash))*(.71+.57*grain+rake)*(1.-wet*.30);
       float lip=mappedScene?(exactSand<0.?smoothstep(1.5,4.,groundData.w)*(1.-smoothstep(4.,6.,groundData.w)):4.*sand*(1.-sand)):smoothstep(.70,.96,d)*(1.-smoothstep(.98,1.04,d));
       float seam=sin((1.0-d)*64.+.38*sin(p.x*3.1))*(1.-smoothstep(.050,.22,footprint));
       // Exposed sand on a steep face is denser and less groomed than
       // the bed, which gives bowl-shaped hazards a readable lower floor.
       float face=smoothstep(.04,.48,1.-max(0.,n.y));
       float liesInShadow=face*(.45+.55*smoothstep(-.34,.4,-dot(n,sun)));
       float sediment=texture(stoneMap,vec2(p.x*.62+p.y*.23,pos.y*3.65)).r;
       dune*=1.-lip*(.36+.055*seam)-liesInShadow*(.16+.11*sediment);
       dune=mix(dune,dune*vec3(.99,.88,.72),face*.38);
       if(linksArt>.5){
         float bands=.50+.50*sin(pos.y*38.+(sediment-.5)*5.);
         dune=mix(dune,dune*vec3(.52,.38,.26),face*lip*.66);
         dune*=1.-face*lip*bands*.21*fineLod;
       }
       // Grazing light picks up shallow rake furrows without changing
       // the actual bunker geometry or its ball contact surface.
       if(fineLod>.001){
         vec2 across=vec2(-.324,.946);
         float bump=cos(29.*rakePath)*fineLod*smoothstep(.22,.58,wash)*(1.-lip)*sand;
         n=normalize(n+vec3(across.x,0.,across.y)*bump*.048);
       }
       base=mix(base,dune,sand);rough=mix(rough,.91,sand);
     }
   }
   if(mappedScene&&trueGround&&green<.025&&exactSand<.025){
     float dryland=clamp((c.r-c.g)*5.,0.,1.4)*smoothstep(.46,.79,irregular);
     if(landscapeCode==1||landscapeCode==6){
       float splash=.74+noise(pos.xz*.19)*.36+noise(pos.xz*.92)*.18;
       vec3 earth=linearColor(landscapeCode==1?vec3(.712,.604,.426):vec3(.592,.506,.343));
       float grains=(texture(stoneMap,pos.xz*4.32).r-.49)*.28*fineLod;
       vec2 windrow=vec2(dot(p,vec2(.936,.351)),dot(p,vec2(-.351,.936)));
       float ripple=sin(windrow.y*10.4+.68*sin(windrow.x*1.41))*(1.-smoothstep(.05,.28,footprint));
       earth*=splash*(.76+.45*texture(stoneMap,pos.xz*.91).r+grains+.07*ripple);
       base=mix(base,earth,clamp(dryland,0.,.86));rough=mix(rough,.96,dryland*.55);
     }
   }
   if(mappedCoast&&trueGround&&green<.02&&sandCandidate<.5){
     // Weathered Monterey bluffs follow the measured gradient, with
     // sediment layers and lighter dry ledges only above the surf line.
     float elev=pos.y-coastalProfile.z;
     float cliff=smoothstep(.33,.79,1.-max(0.,n.y))*(1.-smoothstep(24.,39.,elev));
     float strata=noise(vec2(p.x*.43+p.y*.19,pos.y*2.7))*.40+.60*noise(vec2(p.x*.13+p.y*.06,pos.y*1.14));
     vec3 stone=linearColor(mix(vec3(.355,.300,.226),vec3(.617,.544,.444),strata));
     stone*=(.73+.42*texture(stoneMap,vec2(p.x*.53+p.y*.34,pos.y*.71)).r)*(1.-wet*.21);
     base=mix(base,stone,cliff*(.87+.13*bowl));
   }
   if(monterey>.5&&trueGround&&sandCandidate<.62){
     // Blend the photographed turf at unrelated scales and orientations.
     // Short cuts retain an even silhouette while rough and cliff tops
     // show mixed coarse thatch and dry islands from approach distance.
     vec2 lay=vec2(dot(p,vec2(.81,.586)),dot(p,vec2(-.586,.81)));
     float mottling=(texture(roughMap,lay*.48+vec2(.17,.61)).r-.45);
     float leaf=(texture(turfMap,lay*vec2(4.2,2.1)).r-.50);
     float fidelity=1.-smoothstep(.19,.89,footprint);
     float longCut=smoothstep(.15,.83,irregular)*(1.-green);
     vec3 tone=mix(vec3(1.,.992,.957),vec3(.98,1.022,.952),smoothstep(.21,.76,bowl));
     base*=tone*(1.+mottling*(.28+longCut*.60)+leaf*(.23+longCut*.32)*fidelity);
     float thatch=smoothstep(.026,.38,mottling)*longCut;
     base=mix(base,linearColor(vec3(.48,.422,.268))*(.67+.55*leaf),thatch*.25);
     if(footprint<.56){
       float bump=texture(turfMap,lay*vec2(4.2,2.1)+vec2(.023,.011)).r-.50-leaf;
       n=normalize(n+vec3(.81,0.,.586)*bump*.23*fidelity*(1.-green*.91));
     }
     float rockFace=smoothstep(.34,.74,1.-max(0.,n.y))*(1.-smoothstep(15.,25.,pos.y-coastalProfile.z))*(1.-cut)*(1.-green);
     float strata=texture(stoneMap,vec2(p.x*.62-p.y*.24,pos.y*2.35)).r;
     vec3 stone=linearColor(vec3(.43,.384,.319))*(.64+.74*strata+.23*mottling);
     float splash=1.-smoothstep(.1,2.8,pos.y-coastalProfile.z);
     base=mix(base,stone*(1.-splash*.38),rockFace*.68);
   }
   if((augustaArt>.5||courseArt.x>.5)&&trueGround&&bankShore>.035){
     float steep=smoothstep(.22,.74,1.-groundData.y);
     float bankFace=steep*smoothstep(.06,.32,bankShore)*(1.-max(max(cut,green),sandCandidate));
     float grit=texture(stoneMap,vec2(p.x*.62-p.y*.54,pos.y*2.15)).r;
     float layer=sin(pos.y*5.7+noise(p*.27)*2.65);
     vec3 stone=linearColor(mix(vec3(.29,.275,.205),vec3(.49,.449,.334),smoothstep(.20,.80,grit*.72+layer*.15)));
     if(courseArt.x>.5){
       stone=mix(stone,linearColor(finishEdge),.58);
       float soil=smoothstep(.27,.78,grit*.65+noise(p*.92+pos.y*.43)*.35);
       stone=mix(stone,linearColor(finishEdge*vec3(1.09,1.14,.91)),soil*.44);
     }
     base=mix(base,stone,bankFace*.92);
   }
 }else if(material==3||material==15||material==31||material==32){
   bool pacific=material==31,pond=material==32;
   if(pacific&&c.r>.001)discard;
   vec2 q=pos.xz*(material==3?1.:pacific?.19:pond?.42:.29);float t=elapsed;
   if(pond){
     vec2 breeze=normalize(windWorld+vec2(.16,.29)),across=vec2(-breeze.y,breeze.x);
     vec2 Q=vec2(dot(pos.xz,breeze),dot(pos.xz,across))*.26;float wave=noise(Q*.44-t*.08)*3.6;
     float A=sin(dot(Q,vec2(2.4,.74))+wave-t*1.85),B=sin(dot(Q,vec2(.51,-2.1))-t*1.39+wave*1.25);
     float close=1.-smoothstep(.19,1.3,footprint);
     float shimmer=sin(dot(Q,vec2(14.1,4.27))+wave*1.71-t*4.3)*(1.-smoothstep(.055,.32,footprint));
     vec2 slope=(breeze*(.044*A+.016*shimmer)+across*.042*B)*close;
     n=normalize(vec3(slope.x,1.,slope.y));
   }else if(pacific||material==15){
     // Warp open-sea swell instead of adding long, regular ribbons of
     // shine; fade the small wave slopes before they alias at the horizon.
     vec2 W=pos.xz*(pacific?.052:.075);
     float lump=noise(W+vec2(t*.026,-t*.032)), fine=noise(W*2.7-t*.064);
     float phase=3.8*lump+1.6*fine;
     float A=sin(dot(W,vec2(3.3,1.9))-t*1.06+phase);
     float B=sin(dot(W,vec2(-2.2,4.6))-t*.66+1.26*phase);
     float waveFade=1.-smoothstep(.38,2.1,footprint);
     float capFade=1.-smoothstep(.09,.63,footprint);
     float cap=sin(dot(W,vec2(15.1,-13.6))-t*2.05+lump*4.4+fine*4.1);
     float dap=sin(dot(W,vec2(15.5,9.3))-t*1.93+phase*1.7);
     float swellStrength=pacific?1.:.79;
     n=normalize(vec3(((A*.036+B*.026)*waveFade+(cap*.028+dap*.017)*capFade)*swellStrength,
       1.,((A*.013-B*.040)*waveFade+(cap*.007+dap*.027)*capFade)*swellStrength));
   }else{
     float broadWave=1.-smoothstep(.20,.75,footprint),smallWave=1.-smoothstep(.055,.27,footprint);
     n=normalize(vec3(.071*sin(q.x*4.4-t*5.)*broadWave+.038*sin(dot(q,vec2(7.5,4.0))+t*1.9)*smallWave,
       1.,.092*cos(q.y*5.0+q.x*3.1+t*3.7)*broadWave+.035*sin(q.x*14.+q.y*8.-t*4.)*smallWave));
   }
   // Small wind ripples split sun streaks without turning distant water
   // into a sparkling screen-door. Keep most panoramas as a soft sky tint,
   // with broken patches of clearer reflection between the ripple crests.
   vec2 ripple=pos.xz*(pacific?.73:pond?1.26:1.75);
   float rippleMask=noise(ripple*.63+vec2(-t*.097,t*.116));
   float nearRipple=1.-smoothstep(.085,.44,footprint);
   float phase=rippleMask*4.6-t*2.7;
   vec2 chop=vec2(sin(dot(ripple,vec2(2.2,-1.2))+phase),sin(dot(ripple,vec2(.81,3.05))-.83*phase));
   vec3 rippleN=normalize(n+vec3(chop.x,0.,chop.y)*(pacific?.041:.031)*nearRipple);
   vec3 reflectedRay=reflect(-view,rippleN);
   vec3 panorama=linearColor(skyColor(reflectedRay,0.));
   vec3 softSky=linearColor(mix(vec3(.48,.60,.67),vec3(.31,.43,.54),smoothstep(.04,.70,reflectedRay.y)));
   float clearPatch=smoothstep(.35,.76,rippleMask);
   vec3 reflection=mix(softSky,panorama,.23+.32*clearPatch*nearRipple);
   float f=mix(.09,pacific?.67:pond?.58:.57,pow(1.-max(0.,dot(n,view)),3.));
   vec3 under=vec3(.039,.072,.062)*(.79+.38*noise(q*5.4));
   if(pacific){
     float swell=noise(q*.65+elapsed*.031)*.62+noise(q*2.1)*.38;
     vec3 offshore=mix(vec3(.016,.052,.082),vec3(.046,.108,.141),swell);
     vec3 shallows=mix(vec3(.046,.136,.134),vec3(.084,.219,.190),swell);
     under=mix(shallows,offshore,smoothstep(2.5,63.,-c.r));
     f=mix(f,max(f,.51),smoothstep(320.,1120.,dist));
     if(linksArt>.5){
       under*=vec3(.77,.83,.94);
       reflection=mix(reflection,vec3(.24,.28,.32),.34);
     }
   }
   if(pond){
     vec3 tone=landscapeCode==1?vec3(.046,.124,.116):vec3(.028,.073,.060);
     vec2 uv=(pos.xz-paintBounds.xy)/paintBounds.zw;
     vec3 bank=textureLod(sourcePaint,clamp(uv,vec2(0.),vec2(1.)),3.3).rgb;
     float clay=(1.-smoothstep(.41,.89,min(bank.r,min(bank.g,bank.b))))*.75;
     vec3 shallow=landscapeCode==1?vec3(.161,.133,.071):vec3(.102,.123,.066);
     float bed=texture(stoneMap,pos.xz*.77+vec2(n.x,n.z)*.26).r;
     float algae=smoothstep(.43,.75,noise(q*.73+vec2(.6,1.4)));
     shallow=mix(shallow,vec3(.066,.113,.054),algae*.48);
     under=mix(tone,shallow*(.77+.52*bed),clay)*(.78+.18*noise(q*.92)+.11*noise(q*5.1));
     f=mix(f,max(f,.34),.27)*(1.-clay*.27);
   }
   if(material==3){
     float bed=texture(stoneMap,pos.xz*.87+vec2(n.x,n.z)*.07).r;
     under*=.63+bed*.92;
     float bank=333.+3.2*sin(pos.x*.068)-.075*pos.x;
     float broad=1.77;
     if(waterProfile.y>0.){
       bank=waterProfile.x+waterProfile.z*pos.x+2.6*sin(pos.x*.065);
       broad=waterProfile.y*.48;
     }
     float fringe=smoothstep(.41*broad,broad,abs(pos.z-bank));
     under=mix(under,vec3(.087,.083,.051)*(.68+bed*.61),fringe*.78);
   }
   vec3 outLinear=mix(under,reflection,f);
   float glint=pow(max(0.,dot(sun,reflectedRay)),196.)*(1.-wet*.72);
   glint*=(.15+.45*clearPatch)*nearRipple;
   float flow=(pacific||pond)?0.:pow(max(0.,sin(q.x*1.27+q.y*12.7-t*1.18)),10.)*.024;
   flow*=1.-smoothstep(.063,.26,footprint);
   vec3 w=toDisplay(outLinear+vec3(.85,.76,.53)*glint+flow);
   if(material==15){
     vec2 coastDir=coastalProfile.xy,tangent=vec2(-coastDir.y,coastDir.x);
     float Z=dot(pos.xz,tangent);
     float coast=coastalProfile.z-coastalProfile.w*.057*max(0.,Z)+12.*cos(Z*.009)+5.*sin(Z*.023);
     float margin=dot(pos.xz,coastDir)-coast;
     float breakLine=pow(max(0.,sin(margin*.68+elapsed*.73+sin(Z*.32)*1.3)),12.);
     float foam=breakLine*exp2(-abs(margin-18.)*.072)*noise(vec2(Z*.31,margin*.42))*(1.-smoothstep(.75,2.4,footprint));
     w=mix(w,vec3(.76,.80,.77),foam*(.58+wet*.42));
     w=mix(w,vec3(.44,.60,.68),(.48+wet*.2)*smoothstep(80.,660.,dist));
   }
   if(pacific){
     // Interpolated coast distance follows the mapped headlands, not a
     // straight wave ribbon. Lacy swash hugs wet rock and fades offshore.
     float shore=-c.r, textureA=noise(pos.xz*1.12+elapsed*.21), textureB=noise(pos.xz*.19-elapsed*.14);
     float phase=shore*.69+textureB*1.24+elapsed*.76;
     float crest=pow(.5+.5*cos(phase),10.);
     float lace=smoothstep(.37,.69,textureA+.31*textureB);
     float foam=(.86*crest*exp2(-shore*.133)*lace+exp2(-shore*1.2)*.48*textureA)
          *(1.-smoothstep(.47,2.1,footprint));
     if(linksArt>.5){
       vec2 wake=pos.xz*.19;
       float packet=noise(wake*.49+vec2(.34,-elapsed*.10));
       float foamHead=pow(max(0.,cos(dot(wake,vec2(.91,2.52))+packet*4.9+elapsed*.73)),12.);
       float breaks=smoothstep(.57,.84,noise(wake*2.7+packet*.71));
       foam=max(foam,foamHead*breaks*.48*(1.-smoothstep(.38,2.24,footprint)));
     }
     if(monterey>.5){
       // Irregular broken breakers and entrained foam, with finer
       // detail near the camera and wider, lower contrast offshore.
       float swellDist=shore*.48+textureB*2.7;
       float sheet=noise(pos.xz*.052+vec2(-elapsed*.09,elapsed*.037));
       float advancing=pow(max(0.,cos(swellDist+elapsed*1.27)),9.);
       float trailing=pow(max(0.,cos(swellDist+elapsed*1.27-.47)),3.);
       float fine=1.-smoothstep(.26,1.76,footprint);
       float cellular=smoothstep(.30,.73,textureA+.19*sheet);
       float shelf=exp2(-shore*.071)*(1.-exp2(-shore*.46));
       foam=max(foam,(advancing*.62+trailing*.13)*shelf*(.37+.63*cellular)*(.40+.60*sheet)*fine);
       w*=mix(vec3(.76,.97,1.02),vec3(1.,1.04,1.05),smoothstep(.04,.87,sheet));
       float shimmer=pow(max(0.,dot(sun,reflectedRay)),139.)*(1.-wet)*(.20+.80*clearPatch)*.049;
       w+=vec3(1.,.86,.65)*shimmer;
     }
     w=mix(w,vec3(.834,.886,.865),foam);
     w=mix(w,vec3(.505,.639,.699),(.60+wet*.18)*smoothstep(270.,1160.,dist));
   }
   if(rain>.085&&footprint<.27){
     // Dashes in the air are backed up by small expanding rings on the
     // water itself, fading before their width becomes subpixel.
     vec2 grid=pos.xz*1.14,cell=floor(grid);
     float drop=noise(cell+vec2(.61,11.4)),order=noise(cell+vec2(38.1,-.72));
     vec2 centre=vec2(.29)+vec2(drop,order)*.42;
     float life=fract(elapsed*(.96+.39*order)+drop*7.);
     float d=distance(fract(grid),centre),radius=mix(.028,.231,life);
     float spread=clamp(footprint*1.25,.017,.089);
     float ripple=(1.-smoothstep(.017,spread+.026,abs(d-radius)))*(1.-life)*(1.-smoothstep(.11,.27,footprint));
     float dropsVisible=smoothstep(.33,.86,rain*.80+order*.49);
     float rippleStrength=pacific?.15:pond?.31:.24;
     w=mix(w,vec3(.67,.76,.80),ripple*dropsVisible*rippleStrength*(1.-smoothstep(13.,42.,dist)));
   }
   if(celArt>.5||augustaArt>.5){
     float original=dot(w,vec3(.22,.62,.16));
     vec3 teal=mix(vec3(.08,.47,.70),vec3(.26,.72,.81),smoothstep(.38,.60,original));
     if(augustaArt>.5&&pond){
       // The creek uses the sea's illustrated palette, but smaller
       // broken ripples rather than open-ocean swell or gray reflection.
       float swell=noise(pos.xz*.26+vec2(-elapsed*.12,elapsed*.05));
       float light=smoothstep(.13,.88,swell*.73+.27*original);
       teal=mix(vec3(.095,.40,.56),vec3(.21,.64,.73),light);
       float ripple=sin(dot(pos.xz,vec2(.84,-2.14))+3.5*swell-elapsed*1.16);
       float rippleTop=smoothstep(.77,.98,ripple)*smoothstep(.29,.78,swell);
       w=teal+vec3(.14,.20,.21)*rippleTop*(1.-smoothstep(.10,.52,footprint));
       if(augustaReference>.5){
         float ripples=sin(dot(pos.xz,vec2(2.2,-4.8))+swell*4.6-elapsed*1.35);
         float crisp=smoothstep(.72,.996,ripples)*smoothstep(.41,.84,swell);
         w=teal+vec3(.11,.18,.19)*crisp*(1.-smoothstep(.11,.44,footprint));
         vec2 uv=(pos.xz-paintBounds.xy)/paintBounds.zw;
         vec3 edgeTex=textureLod(sourcePaint,clamp(uv,vec2(0.),vec2(1.)),2.6).rgb;
         float edge=1.-min(edgeTex.r,min(edgeTex.g,edgeTex.b));
         float curls=pow(max(0.,cos(edge*31.+swell*3.-elapsed*1.77)),5.);
         w=mix(w,vec3(.35,.68,.67),edge*.56);
         w+=vec3(.17,.21,.17)*curls*edge*(1.-smoothstep(.22,.62,footprint))*.61;
       }
     }else{
       float bands=sin(dot(pos.xz,vec2(.21,-.57))+1.9*noise(pos.xz*.08)-elapsed*.75);
       teal+=vec3(.15,.16,.12)*smoothstep(.91,.995,bands)*(1.-smoothstep(.34,2.4,footprint));
       w=mix(teal,vec3(.86,.95,.97),smoothstep(.59,.83,original));
     }
     w=mix(w,vec3(.42,.54,.67),max(wet*.6,rain*.7));
   }
   if(courseArt.x>.5&&augustaArt<.5){
     float energy=dot(w,vec3(.21,.72,.07));
     float streak=noise(pos.xz*(pond?.24:.11)+vec2(-elapsed*.09,elapsed*.054));
     float phase=dot(pos.xz,pond?vec2(1.58,-3.93):vec2(.34,-.67))+streak*4.3-elapsed*(pond?1.38:.82);
     float crossRipple=sin(dot(pos.xz,vec2(2.42,1.37))+streak*6.+elapsed*1.07);
     float ripplePatch=noise(pos.xz*(pond?.38:.085)-vec2(.17,.13)*elapsed);
     float crest=smoothstep(.71,.994,sin(phase+crossRipple*.66))*smoothstep(.36,.79,ripplePatch)*(1.-smoothstep(.14,1.73,footprint));
     vec3 tone=finishWater*mix(.84,1.43,smoothstep(.21,.73,energy*.56+streak*.44));
     w=mix(w,tone,pond?.64:.52)+vec3(.069,.115,.139)*crest*(1.-wet*.61);
     if(pond){
       vec2 uv=(pos.xz-paintBounds.xy)/paintBounds.zw;
       vec3 masks=textureLod(sourcePaint,clamp(uv,vec2(0.),vec2(1.)),2.55).rgb;
       float bank=1.-min(masks.r,min(masks.g,masks.b));
       float wash=pow(max(0.,cos(bank*34.+streak*2.7-elapsed*1.52)),4.);
       w=mix(w,vec3(.40,.64,.59),bank*.26);
       w+=vec3(.13,.185,.16)*wash*bank*(1.-smoothstep(.15,.55,footprint));
     }
     w=mix(w,vec3(.45,.55,.63),max(wet*.37,rain*.43));
   }
   if(animeArt>.5){
     float energy=dot(w,vec3(.21,.72,.07));
     float ripple=smoothstep(.44,.49,energy);
     float crest=smoothstep(.57,.60,energy);
     vec3 ink=mix(vec3(.080,.364,.468),vec3(.153,.629,.681),ripple);
     ink=mix(ink,vec3(.555,.870,.847),crest*.73);
     if(augustaReference>.5)w=mix(ink,w,.18);
     else if(pacific||monterey>.5){
       // Leave the Monterey wave bands and blue ocean in their own palette.
       vec3 offshore=mix(vec3(.065,.292,.540),vec3(.145,.573,.753),ripple);
       w=mix(w,mix(offshore,vec3(.644,.891,.950),crest*.62),.33);
     }else{
       vec3 local=mix(finishWater*.78,finishWater*1.35+.035,ripple);
       w=mix(w,mix(local,vec3(.59,.83,.80),crest*.64),.59);
     }
     w=mix(w,w*vec3(.80,.89,1.),max(wet*.39,rain*.48));
   }
   outColor=vec4(w,1.);
   return;
 }else if(material==${SAND_TRACE_MATERIAL}){
   // Modulate the sand already shaded below: local texture, shadows and
   // wet coloration continue across the compressed ball track.
   float attenuation=1.-smoothstep(.032,.16,footprint);
   float grain=.73+.27*noise(pos.xz*81.);
   float pressure=c.r*attenuation*grain*mix(.31,.43,c.g)*(1.-wet*.23);
   outColor=vec4(vec3(1.)-pressure*vec3(.90,1.,1.16),1.);
   return;
 }else if(material==4||material==${MAT.sakuraBlossom}){
   float spot=noise(pos.xz*15.+pos.y*7.2)*.44+noise(pos.xz*3.+pos.y*2.7)*.56;
   base*=.69+.66*spot;
   foliage=1.;rough=.91;
 }else if(material==14){
   float shortFade=1.-groundData.x;
   if(shortFade<.035||plantAA<.5&&shortFade<.15)discard;
   coverage=shortFade;
   n=normalize(vec3(0.,1.,0.)*.82+n*.25);
   base*=.88+groundData.w*1.25;foliage=.72;rough=.93;
 }else if(material==17||material==27||material==28){
   vec4 reed=texture(reedMap,c.xy);
   if(plantAA>.5){
     float spread=clamp(fwidth(reed.a)*.55,.09,.38);
     coverage=smoothstep(.37-spread,.37+spread,reed.a);
     if(coverage<.01)discard;
   }else if(reed.a<.37)discard;
   float value=dot(reed.rgb,vec3(.25,.63,.12));
   if(material==27)reed.rgb=mix(vec3(.135,.119,.052),vec3(.63,.52,.263),clamp(value*1.41,0.,1.));
   if(material==28){
     vec3 lower=mix(vec3(.152,.163,.078),vec3(.35,.29,.145),value*1.3);
     vec3 tip=mix(vec3(.272,.178,.182),vec3(.52,.338,.368),value*1.36);
     reed.rgb=mix(lower,tip,smoothstep(.48,.78,1.-c.y));
   }
   base=linearColor(reed.rgb)*(.65+c.z*.46);
   n=normalize(n*.14+vec3((c.x-.5)*.49,.79,(c.y-.49)*.45));
   foliage=.86;rough=.91;
 }else if(material==13||material==16||material==25||material==29){
   vec4 leaf=(material==13||material==29)?texture(leafMap,c.xy):texture(treeMap,vec2(c.x*.486+(material==25?.507:.007),c.y));
   if(plantAA>.5){
     float spread=clamp(fwidth(leaf.a)*.46,.06,.33);
     coverage=smoothstep(.29-spread,.29+spread,leaf.a);
     if(coverage<.01)discard;
   }else if(leaf.a<.29)discard;
   if(material==13||material==29)leaf.rgb*=vec3(1.03,1.02,.92);
   if(material==29){
     // Small groups of golden gorse blossoms sit in the leafy silhouette,
     // not as opaque dots outside the edges of the cutout cards.
     float fade=1.-smoothstep(.030,.13,length(fwidth(pos)));
     float petal=noise(pos.xz*26.+pos.y*vec2(19.2,15.1));
     float cluster=noise(pos.xz*3.13+pos.y*vec2(4.23,1.42));
     leaf.rgb=mix(leaf.rgb,vec3(.75,.565,.104),fade*smoothstep(.70,.86,petal)*smoothstep(.41,.70,cluster)*.84);
   }
   float clump=noise(pos.xz*1.72+vec2(pos.y*2.7,pos.y*1.3));
   if(material==16||material==25){
     // Light the canopy coherently across overlapping foliage surfaces.
     // A geometric normal per panel makes its triangulation show through
     // as large rectangular patches as the camera moves around the tree.
     vec2 radial=pos.xz-groundData.xy;
     vec2 outward=radial/max(1.7,length(radial));
     float canopy=noise(pos.xz*.87+vec2(pos.y*1.21,-pos.y*.91));
     float fine=noise(pos.xz*4.9+vec2(pos.y*6.7,-pos.y*3.4));
     float depth=smoothstep(.15,.83,groundData.z)*.74+smoothstep(.18,.84,1.-c.y)*.26;
     base=linearColor(leaf.rgb)*(.30+.65*c.z+.26*canopy+.17*depth+.11*fine);
     n=normalize(vec3(outward.x*.67,.69+.16*depth,outward.y*.67)+n*.12);
     foliage=mix(.76,1.04,depth);rough=.93;
   }else{
     base=linearColor(leaf.rgb)*(.32+c.z*.99+clump*.21);
     n=normalize(n*.32+vec3((c.x-.5)*.60,.63,(c.y-.49)*.53));
     foliage=1.;rough=.89;
   }
 }else if(material==26){
   if(dot(timberNormal,timberNormal)>.12)n=normalize(timberNormal);
   vec2 strands=pos.xz*16.+pos.y*vec2(.40,-.52);
   float bark=noise(strands)*.58+noise(pos.xz*2.7+pos.y*.56)*.42;
   float crevice=1.-smoothstep(.035,.18,abs(bark-.51));
   float close=1.-smoothstep(.015,.11,footprint);
   float grain=noise(pos.xz*48.+pos.y*vec2(1.37,-.84));
   float weathered=noise(pos.xz*1.23+pos.y*.85);
   base*=.74+bark*.54-.20*crevice+(grain-.48)*.24*close;
   base*=mix(vec3(.92,.89,.83),vec3(1.13,1.10,1.04),smoothstep(.28,.75,weathered));
   rough=.94;
 }else if(material==30){
   float bedding=noise(vec2(pos.x*.86+pos.z*.43,pos.y*7.2));
   float flecks=texture(stoneMap,pos.xz*.72+pos.y*.91).r;
   base*=.69+.38*flecks+.41*bedding;
   rough=mix(.92,.56,wet);
 }else if(material==${ARENA_POSTER_MATERIAL}){
   outColor=vec4(texture(nativeArtwork,vec3(clamp(c.xy,.002,.998),arenaPosterLayer)).rgb,1.);
   return;
 }else if(material==41){
   float panelNoise=noise(vec2(pos.x*.9,pos.y*.58));
   outColor=vec4(clamp(c*(1.15+.46*panelNoise)+vec3(.014,.035,.074),0.,1.),1.);
   return;
 }else if(material==42||material==43){
   float grain=noise(pos.xz*5.2+pos.y*vec2(4.3,3.8));
   float seams=noise(pos.xz*.83+pos.y*vec2(.31,1.40));
   base*=.91+.18*grain;
   if(material==42){
     base=mix(base,linearColor(vec3(.69,.92,1.)),smoothstep(.53,.88,seams)*.58);
     metal=.06;rough=.22;
   }else rough=.67;
 }else if(material==5||material==6){
   vec3 w=pow(abs(n),vec3(4.));
   w/=max(.001,w.x+w.y+w.z);
   vec3 photo=texture(stoneMap,pos.zy*.55).rgb*w.x+texture(stoneMap,pos.xz*.55).rgb*w.y+texture(stoneMap,pos.xy*.55).rgb*w.z;
   if(material==5){
    base*=mix(vec3(.66),photo*1.56,.72);
    float weathered=noise(pos.xz*.28+pos.y*vec2(.71,.34));
    float pores=1.-smoothstep(.11,.38,photo.r);
    vec3 patina=vec3(.77,.85,.66)*(1.-wet*.13);
    base=mix(base,base*patina,weathered*.48+pores*.23*(1.-smoothstep(.035,.18,footprint)));
    if(linksArt>.5){
      // Project staggered masonry onto vertical render faces only.
      // Screen-space filtering suppresses the pattern from a distance.
      float horizontal=w.x*pos.z+w.z*pos.x;
      vec2 uv=vec2(horizontal*2.7,pos.y*4.4);
      uv.x+=.50*mod(floor(uv.y),2.);
      vec2 cell=fract(uv),edge=min(cell,1.-cell);
      float masonry=1.-smoothstep(.03,.095,min(edge.x,edge.y));
      float relief=1.-smoothstep(.13,.74,max(fwidth(uv.x),fwidth(uv.y)));
      float dye=noise(floor(uv)*1.13)-.5;
      base*=1.+w.y*(-.04)+(1.-w.y)*relief*(dye*.27-masonry*.19);
    }
   }else{
    vec2 p=pos.xz;
    float seam=(1.-smoothstep(.04,.09,distance(fract(p.y*3.2+p.x*.03),.06)));
    base*=.74+photo.r*.52-.13*seam;
   }
   rough=mix(.88,.52,wet);
 }else if(material==7){
   vec3 reflection=reflect(-view,n);
   vec3 rr=linearColor(skyColor(reflection));
   if(refLighting>.5){
     // A head-on pane reads as dark glazing; the coastal sky returns in
     // at shallow angles. Reflect turf below the horizon, not more sky.
     rr=mix(linearColor(vec3(.32,.35,.23)),rr,smoothstep(-.4,.15,reflection.y));
     float fresnel=.065+.86*pow(1.-abs(dot(n,view)),4.0);
     base=mix(base*.77,rr,fresnel);
     rough=.21;metal=.11;
   }else{
     base=mix(base,rr,.39+.55*pow(1.-abs(dot(n,view)),4.));
     rough=.15;metal=.28;
   }
 }else if(material==18){
   vec2 p=pos.xz;
   float chips=texture(stoneMap,p*.85).r;
   base*=.58+chips*.82+noise(p*.23)*.23;
   rough=mix(.94,.39,wet);
 }else if((material>=20&&material<=24)||material==${MAT.robotMatte}||material==35){
   if(dot(groundData.xyz,groundData.xyz)>.05)n=normalize(groundData.xyz);
   if(dot(n,view)<0.)n=-n;
   if(material==20){metal=.55;rough=.24;}
   if(material==21){
     float dark=1.-smoothstep(.055,.38,max(c.r,max(c.g,c.b)));
     metal=0.;rough=.62+.29*dark;
     base=min(vec3(.94),base*1.1);
     base+=vec3(.006,.007,.008)*dark; // low diffuse floor, no mirrored sky
   }
   if(material==22){metal=.025;rough=.88;}
   if(material==23){metal=.72;rough=.32;}
   if(material==24){metal=.17;rough=.28;}
   if(armorPass&&armorHasMap){
     // The Blender ceramic image is bound on the stone unit just for this draw.
     vec3 powder=texture(stoneMap,armorUV).rgb;
     base*=mix(vec3(.64),vec3(1.05),powder);
     rough=.76;
   }
   if(!armorPass&&linksArt>.5&&material==21){
     float closeFine=1.-smoothstep(.004,.023,length(fwidth(pos)));
     float coat=texture(stoneMap,(pos.xz+pos.xy*.381)*23.).r-.48;
     float neutral=1.-smoothstep(.035,.22,max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)));
     base*=mix(vec3(1.),vec3(1.054,1.023,.965),neutral)*(.94+coat*.10*closeFine);
     rough=.71+coat*.11*closeFine;
   }
   if(!armorPass&&linksArt>.5&&material==22){
     float grain=texture(roughMap,(pos.zy+pos.xy*.21)*9.).r-.5;
     base*=.69+grain*.14;
     rough=.96;
   }
   if(material==35){metal=0.;rough=.30;}
   if(material==${MAT.robotMatte}){
     metal=0.;rough=1.;
     // Diffuse-only player finish. Even black keeps enough ambient value
     // to see the form, but no reflection of the sky or light source.
     float dark=1.-smoothstep(.035,.33,max(c.r,max(c.g,c.b)));
     base+=vec3(.006,.007,.008)*dark;
   }
 }else if((material>=36&&material<=39)||material==${NATIVE_BARK}){
   // Baked glTF paint and geometry are drawn in the same native color,
   // depth and shadow graph as the original course. Material map layer 0
   // is white for vertex-color models; nonzero layers are Blender albedo.
   if(dot(groundData.xyz,groundData.xyz)>.05)n=normalize(groundData.xyz);
   if(dot(n,view)<0.)n=-n;
   float sheet=floor(groundData.w+.0001);
   if(sheet>.5)base*=linearColor(texture(nativeArtwork,vec3(nativeUV,sheet)).rgb);
   float nm=floor(fract(groundData.w)*256.+.5);
   if(nm>.5){
     vec2 a=dFdx(nativeUV),b=dFdy(nativeUV);
     vec3 dx=cross(shadowPixelY,n),dy=cross(n,shadowPixelX);
     vec3 tangent=dx*a.x+dy*b.x,bitangent=dx*a.y+dy*b.y;
     float scale=max(dot(tangent,tangent),dot(bitangent,bitangent));
     if(scale>.00000000001){
       vec3 mapped=texture(nativeArtwork,vec3(nativeUV,nm)).xyz*2.-1.;
       n=normalize(mat3(tangent*inversesqrt(scale),bitangent*inversesqrt(scale),n)*vec3(mapped.xy*.69,mapped.z));
     }
   }
   if(courseArt.x>.5&&material==36){
     float nearDetail=1.-smoothstep(.021,.16,footprint);
     float grain=texture(stoneMap,pos.xz*1.51+pos.y*vec2(.41,.78)).r-.49;
     base*=1.+grain*.095*nearDetail;
   }
   if(material==${NATIVE_BARK}){
     float close=1.-smoothstep(.035,.22,footprint);
     float fibre=noise(pos.xz*9.5+pos.y*vec2(.31,-.23))*.7+noise(pos.xz*21.+pos.y*.43)*.3;
     base*=mix(1.,.77+.39*fibre,close);
     rough=.94;
   }else if(material==37){rough=.90;foliage=.66;}
   else if(material==38){rough=.31;metal=.18;base=mix(base,linearColor(skyColor(reflect(-view,n),.15)),.11+.30*pow(1.-abs(dot(n,view)),4.));}
   else if(material==39){rough=.42;metal=.46;}
   else rough=.84;
 }else if(material==${CEL_TUFT}){
   n=normalize(groundData.xyz);
   rough=.94;
 }else if(material==9){
   metal=.52;rough=.37;
 }else if(material==10){
   if(dot(groundData.xyz,groundData.xyz)>.05)n=normalize(groundData.xyz);
   if(dot(n,view)<0.)n=-n;
   rough=.87;
 }else if(material==11){
   base*=linearColor(golfBallTint);
   n=normalize(pos-golfBall.xyz);
   vec3 v=-golfBallRotation.xyz;
   vec3 paint=n+2.*cross(v,cross(v,n)+golfBallRotation.w*n);
   vec3 grid=paint*paint;
   float dimples=dot(grid,vec3(ballDimples(paint.zy),ballDimples(paint.xz),ballDimples(paint.xy)));
   base*=1.-.15*dimples;
   base*=.88+.12*smoothstep(-.26,.39,n.y);
   rough=.37+.13*dimples;
 }
 float cloud=max(wet,smoothstep(.02,.74,rain)*.93);
 vec3 ambientSky=mix(mix(vec3(.31,.43,.55),vec3(.25,.39,.55),monterey),vec3(.48,.53,.58),wet);
 if(refLighting>.5)ambientSky=mix(refSky,vec3(.51,.56,.63),cloud);

 // Two-sided ambient illumination: soil and turf bounce warm, low light
 // onto downward-facing tree limbs, banks and robot panels.
 vec3 bounced=mix(vec3(.22,.193,.144),vec3(.198,.225,.205),wet);
 if(refLighting>.5)bounced=mix(refBounce,refBounce*.97+vec3(.025,.038,.045),cloud);
 float skySlope=clamp(.51+.49*n.y,.05,1.);
 vec3 hemispheric=mix(bounced,ambientSky,skySlope);
 float up=.53+.47*max(n.y,0.);
 float NoL=max(0.,dot(n,sun)),NoV=max(.05,dot(n,view));
 if(material==10)NoL=.27+.73*abs(dot(n,sun));
 vec3 h=normalize(sun+view);
 float NoH=max(0.,dot(n,h)), VoH=max(0.,dot(view,h));
 float shadow=groundedShade(NoL,mix(1.05,2.20,cloud));
 // The whole-hole map cannot resolve 15 cm tee blocks. Only sample their
 // tighter map for ground immediately around the tee.
 float teeFade=1.-smoothstep(2.70,3.15,length(pos.xz-teeShade.xy));
 if(lawn&&teeShade.z>.5&&teeFade>0.)
   shadow=min(shadow,mix(1.,visibility(teeShadow,teeLight,.82/512.,.00024),teeFade));
 bool selfShade=refLighting>.5&&((material>=20&&material<=24)||material==${MAT.robotMatte}||material==35);
 if(robotShadowOn>.5 && (lawn||material==5||material==4||material==11||material==13||selfShade)){
   float robotBias=refLighting>.5?.00030+.00072*(1.-NoL):.00065+.0014*(1.-NoL);
   if(selfShade)robotBias+=.00050;
   shadow=min(shadow,visibility(robotShadow,robotLight,(selfShade?1.52:1.)/1024.,robotBias));
 }
 float coverOcclusion=0.;
 if(coverShadowOn>.001&&trueGround){
   vec3 local=(coverLight*vec4(pos,1.)).xyz*.5+.5;
   vec2 edge=abs(local.xy-.5);
   float band=1.-smoothstep(.32,.475,max(edge.x,edge.y));
   if(band>.001&&local.z>0.&&local.z<1.){
     float bias=.00016+.00021*(1.-NoL);
     coverOcclusion=(1.-visibilityUV(coverShadow,local,shadowKernel(coverLight,1.05/${COVER_SHADOW_SIZE.toFixed(1)}),bias))*band*coverShadowOn;
     shadow*=1.-.65*coverOcclusion;
   }
 }
 // Distance to the sun ray of the real pole, clipped to its height. An
 // analytic penumbra retains the thin silhouette below shadow-map texel
 // size. The pole lift follows the same coordinates as the drawn model.
 if(refLighting>.5&&trueGround&&poleShade.w>0.&&distance(pos.xz,poleShade.xy)<6.5){
   vec3 d=vec3(poleShade.x-pos.x,poleShade.z-pos.y,poleShade.y-pos.z);
   float horizontal=max(.001,dot(sun.xz,sun.xz));
   float t=dot(d.xz,sun.xz)/horizontal;
   float poleY=t*sun.y-d.y;
   float width=.009+min(.060,max(0.,t)*.009)+min(.055,footprint*.42);
   float line=1.-smoothstep(.004,width,length(d.xz-sun.xz*t));
   float onHeight=smoothstep(-.05,.08,poleY)*(1.-smoothstep(2.06,2.18,poleY));
   shadow*=1.-line*onHeight*step(0.,t)*poleShade.w*.67;
 }
 float cloudShade=noise(pos.xz*.011+vec2(.73,.19)+elapsed*vec2(.004,.003));
 float clearPatch=lawn?mix(.76,1.19,smoothstep(.15,.79,cloudShade)):1.;
 float sunAmt=(1.-wet*.83)*clearPatch*mix(.15,1.,shadow);
 if(refLighting>.5){
   // As clouds thicken, keep the diffuse sky and soil bounce, not sharp
   // sunny shadows washed over with grey. No changes to gameplay weather.
   sunAmt=pow(1.-cloud,1.55)*mix(.96,1.04,cloudShade)*mix(.048,1.,shadow);
 }

 vec3 F0=mix(vec3(material==21?.022:.042),base,metal);
 vec3 F=F0+(1.-F0)*pow(1.-VoH,5.)*(material==21?.30:1.);
 float a=rough*rough,a2=a*a;
 float spec=a2/(PI*pow(max(.002,NoH*NoH*(a2-1.)+1.),2.));
 float fres=max(.15,NoV+NoL);
 vec3 directColor=mix(mix(vec3(2.07,1.70,1.095),vec3(2.45,1.92,1.34),monterey),vec3(.76,.86,1.00),wet);
 if(refLighting>.5)directColor=mix(refDirect,vec3(.92,.98,1.06),cloud);
 vec3 diffuse=base*(hemispheric*(.69+.31*up)+NoL*sunAmt*directColor*(1.-metal*.65));
 diffuse+=base*max(0.,dot(-n,sun))*.21*foliage*sunAmt;
 vec3 reflected=vec3(0.);
 if(metal>.05||material==7||((lawn||material==18)&&wet>.07)){
   reflected=linearColor(skyColor(reflect(-view,n)))*(.07+metal*.61+wet*.055)*(1.-rough*.53);
   reflected*=mix(.32,.90,up);
   if(metal>.4)reflected*=vec3(.11)+sqrt(base)*.82;
   if(refLighting>.5&&material==7)reflected*=.32;
 }
 if(material==35){
   // Static sky environment: no second rendering of the course.
   float glassFresnel=.035+.17*pow(1.-NoV,3.);
   reflected=linearColor(skyColor(reflect(-view,n),.15))*glassFresnel;
 }
 float grazing=pow(1.-NoV,3.);
 if(lawn&&trueGround)diffuse+=base*vec3(.50,.62,.44)*grazing*sunAmt*(.34+.42*clamp(groundData.w,0.,1.));
 if(foliage>.1){
   float bleed=pow(max(0.,dot(-sun,view)),2.)*(.46+.54*max(0.,n.y));
   diffuse+=base*vec3(.43,.58,.25)*foliage*(max(.18,NoL)+.35*bleed)*sunAmt;
 }
 vec3 emit=material==24 ? base*(landscapeCode==15?1.12:.69) : vec3(0.);
 vec3 surfaceGloss=material==${MAT.robotMatte}?vec3(0.):sunAmt*directColor*F*min(3.,spec*NoL/fres)*.72+reflected;
 vec3 lit=diffuse+surfaceGloss+max(c-1.,0.)*.83+emit;
 lit*=1.-.17*coverOcclusion;
 if(linksArt>.5&&trueGround&&robotShadowOn>.5){
   float occlusion=0.;
   for(int i=0;i<2;i++){
     vec2 D=pos.xz-soleShadows[i].xy;
     occlusion=max(occlusion,soleShadows[i].w*(1.-smoothstep(.046,.22,length(D))));
   }
   lit*=1.-occlusion*.48;
 }

 if(trueGround && golfBallShadow.w>0.){
   vec2 delta=(pos.xz-golfBallShadow.xy)/golfBallShadow.z;
   lit*=1.-golfBallShadow.w*(1.-smoothstep(.20,1.,dot(delta,delta)));
 }

 lit=lit/(1.+.16*lit);
 if(refLighting>.5){
   // Compress only the shoulder. Sand and painted trim keep detail
   // instead of clipping to the same white when they face the sun.
   float peak=max(lit.r,max(lit.g,lit.b));
   float knee=max(0.,peak-.76);
   float mapped=.76+knee/(1.+4.4*knee);
   lit*=peak>.76?mapped/peak:1.;
 }
 vec3 srgb=toDisplay(lit);
 if(vegetationPreview>.5){
   if(trueGround){
     vec2 hp=(pos.xz-paintBounds.xy)/paintBounds.zw;
     if(all(greaterThanEqual(hp,vec2(0.)))&&all(lessThanEqual(hp,vec2(1.)))){
       // Paint the coherent dark turf through the same lie outline as the
       // tall blades. Blend inward at the edge; leave ordinary lies alone.
       float mask=smoothstep(.48,.91,texture(detailTurfMap,hp).r);
       if(mask>.001){
         vec2 edge=.86/paintBounds.zw;
         float inset=min(min(texture(detailTurfMap,hp+vec2(edge.x,0.)).r,texture(detailTurfMap,hp-vec2(edge.x,0.)).r),
           min(texture(detailTurfMap,hp+vec2(0.,edge.y)).r,texture(detailTurfMap,hp-vec2(0.,edge.y)).r));
         mask*=.61+.39*inset;
         float drape=smoothstep(-.63,.69,sin(.53*pos.x-.28*pos.z+.94*sin(pos.z*.19)));
         float detail=smoothstep(.19,.86,noise(pos.xz*1.65));
         vec3 bed=mix(vec3(.087,.245,.137),vec3(.195,.391,.185),drape*.63+detail*.29);
         bed*=mix(.53,1.02,smoothstep(.15,.83,NoL)*mix(.50,1.,shadow));
         bed=mix(bed,bed*vec3(.75,.79,.93),max(wet*.4,rain*.5));
         if(golfBallShadow.w>0.){
           vec2 delta=(pos.xz-golfBallShadow.xy)/golfBallShadow.z;
           bed*=1.-golfBallShadow.w*(1.-smoothstep(.20,1.,dot(delta,delta)));
         }
         srgb=mix(srgb,bed,mask);
       }
       if(celArt<.5&&landscapeCode!=1){
         // The shorter blades need a painted green bed between them, not
         // brown phototexture. Keep mapped short cuts and hazards untouched.
         float lie=groundData.w;
         float ordinary=smoothstep(.48,.57,lie)*(1.-smoothstep(.68,.77,lie));
         if(ordinary>.001){
           vec4 protectedTurf=texture(sourcePaint,hp);
           float clear=1.-smoothstep(.02,.23,max(max(protectedTurf.r,protectedTurf.g),max(protectedTurf.b,protectedTurf.a)));
           float revealed=ordinary*clear*(1.-mask);
           float field=smoothstep(.25,.68,noise(pos.xz*.38));
           vec3 bed=mix(vec3(.12,.29,.135),vec3(.31,.48,.20),field);
           bed*=mix(.67,1.,smoothstep(.55,.65,shadow))*(1.-wet*.16);
           srgb=mix(srgb,bed,revealed*.85);
         }
       }
     }
   }
   if(material==37)srgb=mix(srgb,vec3(.31,.52,.52),smoothstep(32.,245.,dist)*.47);
 }
 if(celArt>.5){
   // Broad ramp leaves plane breaks visible while keeping anti-aliased
   // transitions and the original dynamic occlusion on the course.
   float light=(.27+.73*NoL)*mix(.61,1.,shadow);
   float band=mix(.74,.946,smoothstep(.52,.56,light))+.08*smoothstep(.77,.80,light);
   float damp=max(wet*.35,rain*.37);
   if(lawn){
     srgb=celGround*band*(1.-coverOcclusion*.12);
     if(trueGround&&golfBallShadow.w>0.){
       vec2 delta=(pos.xz-golfBallShadow.xy)/golfBallShadow.z;
       srgb*=1.-golfBallShadow.w*(1.-smoothstep(.20,1.,dot(delta,delta)));
     }
   }else if(material==${CEL_TUFT}){
     float leaf=clamp(groundData.w*6.,0.,1.);
     srgb=mix(c*vec3(.68,.76,.98),c*vec3(1.11,1.14,.91),smoothstep(.07,.87,leaf))*band;
   }else if(armorPass||selfShade||material==${MAT.robotMatte}||material==35){
     vec3 tone=toDisplay(base);
     srgb=mix(tone*vec3(.68,.79,.97),tone*vec3(1.075,1.085,1.12),smoothstep(.54,.603,light));
     srgb+=vec3(.057,.071,.085)*smoothstep(.08,.66,1.-NoV);
     if(material==35)srgb+=vec3(.06,.13,.19)*smoothstep(.66,.93,NoH);
   }else{
     float luma=dot(srgb,vec3(.21,.72,.07));
     srgb=vec3(luma)+(srgb-vec3(luma))*1.28;
     srgb*=mix(.91,1.13,smoothstep(.51,.58,light));
   }
   srgb=mix(srgb,srgb*vec3(.77,.83,.94),damp);
 }
 if(animeArt>.5&&material!=${MAT.ball}){
   float incidence=lawn&&trueGround?max(0.,dot(normalize(groundData.xyz),sun)):NoL;
   float light=(.17+.83*incidence)*mix(.48,1.,shadow);
   float mid=smoothstep(.43,.48,light),bright=smoothstep(.69,.735,light);
   vec3 ink=mix(vec3(.61,.74,.96),vec3(.91,.97,.99),mid);
   ink=mix(ink,vec3(1.09,1.08,.99),bright);
   if(lawn){
     srgb=celGround*ink*(1.-.24*coverOcclusion);
     if(trueGround&&golfBallShadow.w>0.){
       vec2 delta=(pos.xz-golfBallShadow.xy)/golfBallShadow.z;
       srgb*=1.-golfBallShadow.w*(1.-smoothstep(.20,1.,dot(delta,delta)));
     }
   }else if(armorPass||selfShade||material==${MAT.robotMatte}||material==35){
     vec3 pigment=toDisplay(base);
     float gray=dot(pigment,vec3(.21,.72,.07));
     float white=smoothstep(.33,.73,gray);
     vec3 ceramic=mix(vec3(.44,.53,.74),vec3(.88,.91,1.),mid);
     ceramic=mix(ceramic,vec3(1.,.969,.857),bright);
     vec3 armored=mix(pigment*ink,ceramic,white*.83);
     float contour=1.-smoothstep(.065,.195,NoV);
     srgb=mix(armored,vec3(.075,.118,.218),contour*.72);
     if(material==35)srgb+=vec3(.085,.29,.45)*smoothstep(.60,.68,NoH)*(1.-contour);
   }else if(material==${MAT.sakuraBlossom}){
     // Cherry blossoms keep their pink pigment in the anime pass rather
     // than taking the standard tree-green shade ramp.
     vec3 pigment=toDisplay(base);
     vec3 blossomInk=mix(vec3(.71,.55,.72),vec3(.99,.88,.95),mid);
     blossomInk=mix(blossomInk,vec3(1.11,1.05,1.04),bright);
     srgb=clamp(pigment*blossomInk+vec3(.045,.018,.024),0.,1.);
   }else if(material==${NATIVE_BARK}){
     // Leaf ink is intentionally green. Keep solid wood in a neutral warm
     // ramp, including shadow, while preserving the Blender vertex detail.
     vec3 pigment=toDisplay(base);
     vec3 woodInk=mix(vec3(.53,.49,.47),vec3(.88,.81,.72),mid);
     woodInk=mix(woodInk,vec3(1.09,1.00,.88),bright);
     srgb=mix(vec3(.35,.25,.16),pigment,.72)*woodInk;
   }else if(foliage>.1||material==37){
     vec3 pigment=toDisplay(base);
     float variegation=clamp(dot(pigment,vec3(.21,.72,.07))*.8,0.,.65);
     vec3 leaf=mix(vec3(.063,.265,.196),vec3(.225,.510,.207),mid);
     leaf=mix(leaf,vec3(.535,.737,.245),bright*.81);
     srgb=mix(leaf,pigment*ink,.26)+vec3(.046,.066,.028)*variegation;
   }else{
     float edge=1.-smoothstep(.055,.175,NoV);
     vec3 p=toDisplay(base),paint=p*ink;
     srgb=mix(srgb,paint,.76)*(1.-.13*edge);
   }
   srgb=mix(srgb,srgb*vec3(.76,.85,.98),max(wet*.40,rain*.43));
 }
 if((augustaReference>.5||courseArt.x>.5)&&material==37){
   float background=smoothstep(55.,145.,dist);
   vec3 distant=courseArt.x>2.5?vec3(.23,.268,.224):vec3(.19,.27,.25);
   srgb=mix(srgb,srgb*.59+distant,background*.53);
 }
 if(landscapeCode==17){
   // Amber pools from the actual Blender luminaires, rather than a yellow
   // tint over the whole scene. Cool skylight still separates silhouettes.
   bool glow=material==${CITY_MATERIAL_GLOW};
   float pool=0.,hot=0.;
   for(int i=0;i<16;i++){
     if(i>=cityLightCount)break;
     vec3 toLamp=cityLamps[i].xyz-pos;
     float radial=dot(toLamp.xz,toLamp.xz);
     if(radial>675.||abs(toLamp.y)>18.)continue;
     float r2=max(.2,dot(toLamp,toLamp));
     float incidence=.18+.82*max(0.,dot(n,toLamp*inversesqrt(r2)));
     float beam=(1.-smoothstep(86.,675.,radial))*(toLamp.y>0.?1.:.4);
     pool+=cityLamps[i].w*incidence*beam*5.2/(2.9+.058*r2);
     hot+=cityLamps[i].w*(1.-smoothstep(1.0,128.,radial))*beam*.11;
   }
   vec3 after=srgb*vec3(.64,.73,.96);
   if(trueGround&&groundData.w>9.0)after=mix(after,vec3(.112,.127,.163),.52);
   after+=min(1.50,pool)*vec3(.76,.44,.142)*(srgb*.62+.14);
   after+=hot*vec3(.36,.14,.026);
   if(glow)after=mix(c*vec3(1.18,1.08,.96),vec3(1.,.88,.62),.13);
   if(material==${MAT.ball})after=max(after,srgb*.83);
   srgb=after;
 }
 if(trueGround&&landscapeCode==14){
   float snow=smoothstep(1.7,7.8,groundData.w);
   float cold=noise(pos.xz*.18),paper=noise(pos.xz*.88);
   vec2 fleck=pos.xz*vec2(7.5,9.3),id=floor(fleck),cell=fract(fleck)-.5;
   float shard=abs(cell.x+.30*cell.y)+.61*abs(cell.y);
   float glitter=(1.-smoothstep(.070,.170,shard))*step(.75,noise(id*1.7))*(1.-smoothstep(.027,.22,footprint));
   float frosted=.31+.23*smoothstep(.23,.71,cold);
   vec3 coldGrass=srgb*vec3(.59,.82,.96)+vec3(.18,.24,.31);
   srgb=mix(srgb,coldGrass,frosted*1.6)+glitter*vec3(.47,.67,.72);
   vec3 drift=mix(vec3(.65,.78,.88),vec3(.94,.97,.99),smoothstep(.04,.96,.53*cold+.31*paper+.16*clamp(n.y,0.,1.)));
   srgb=mix(srgb,drift+glitter*.33,snow);
 }else if(trueGround&&landscapeCode==16){
   // The canyon's out-of-play ground is tagged 12, never the bunker 8.4.
   // Terraced sandstone goes across the mesh as altitude strata, not an
   // orange overlay on the short-cut playing surface.
   float stone=smoothstep(8.7,11.4,groundData.w);
   float grain=noise(pos.xz*.19);
   float beds=pos.y*.23+.48*noise(pos.xz*.071)+.007*pos.z;
   float ferric=.5+.5*sin(beds*1.72+.93*noise(pos.xz*.052));
   float seam=smoothstep(.85,.98,sin(beds*3.1))*(1.-smoothstep(.12,.45,footprint));
   vec3 crust=mix(vec3(.585,.320,.190),vec3(.845,.581,.361),grain);
   vec3 layer=mix(vec3(.463,.251,.153),vec3(.700,.404,.239),ferric);
   float slope=1.-smoothstep(.39,.81,n.y);
   vec3 mineral=mix(crust,layer,slope*.67+.11);
   mineral*=mix(.72,1.10,(.46+.54*NoL)*mix(.66,1.,shadow))*(1.-seam*.09);
   srgb=mix(srgb,mineral,stone);
 }else if(trueGround&&landscapeCode==19){
   float ash=smoothstep(8.7,11.3,groundData.w);
   float rock=noise(pos.xz*.068)*.60+.40*noise(pos.xz*.39);
   float crust=noise(pos.xz*1.4);
   float veins=1.-smoothstep(.065,.21,abs(sin(4.8*rock+.18*pos.x-.092*pos.z)));
   vec3 basalt=mix(vec3(.106,.092,.113),vec3(.355,.273,.234),smoothstep(.10,.82,rock));
   basalt*=mix(.85,1.11,crust)*mix(.66,1.14,NoL)*mix(.64,1.,shadow)*(1.-veins*.11);
   srgb=mix(srgb*vec3(.94,.91,.85),basalt,ash);
 }else if(trueGround&&landscapeCode==18){
   // Weathered hardpan and ash sit beyond the tufts, not across the course.
   float ash=smoothstep(8.7,11.6,groundData.w);
   float erosion=noise(pos.xz*.052),grain=noise(pos.xz*.34),fines=noise(pos.xz*1.65);
   vec3 crust=mix(vec3(.34,.283,.222),vec3(.62,.484,.315),smoothstep(.14,.83,erosion*.64+grain*.36));
   crust*=mix(.83,1.09,fines)*mix(.77,1.06,NoL)*mix(.65,1.,shadow);
   srgb=mix(srgb*vec3(.95,.90,.80)+vec3(.021,.012,.001),crust,ash);
 }else if(trueGround&&landscapeCode==15){
   // The service apron is tagged 12, while bunker sand is tagged 8.4.
   // Keep the concrete expansion joints above the entire sand range.
   float apron=smoothstep(8.65,11.50,groundData.w);
   float seams=1.-smoothstep(.015,.04,min(abs(fract(pos.x*.17+.5)-.5),abs(fract(pos.z*.17+.5)-.5)));
   seams*=1.-smoothstep(.12,.38,footprint);
   vec3 floor=mix(vec3(.17,.22,.29),vec3(.34,.39,.45),noise(pos.xz*.19));
   floor*=1.-seams*.46;
   srgb=mix(srgb*vec3(.88,.96,1.10),floor,apron);
 }
 if(landscapeCode==19){
   float pool=0.;
   for(int i=0;i<12;i++){
     if(i>=cityLightCount)break;
     vec3 light=cityLamps[i].xyz-pos;
     float d=dot(light,light);
     if(d>1110.)continue;
     float incidence=.38+.62*max(0.,dot(n,normalize(vec3(light.x,light.y+.01,light.z))));
     pool+=cityLamps[i].w*(1.-smoothstep(80.,1110.,d))*incidence*8./(4.+d*.075);
   }
   srgb+=min(1.0,pool)*vec3(.43,.11,.022)*(srgb*.68+.21);
 }
 ${paradeLightingGLSL}
 float haze=landscapeCode==20?.00129:landscapeCode==21?.00240:landscapeCode==22?.00152:landscapeCode==23?.00204:landscapeCode==24?.00224:landscapeCode==25?.0029:landscapeCode==19?.00219:landscapeCode==18?.00174:landscapeCode==17?.00192:landscapeCode==15?.00039:mix(.00077,.00128,monterey)+.00285*wet+.00115*rain;
 float lowAir=1.+.21*smoothstep(.10,.82,1.-abs(view.y));
 float fog=(1.-exp2(-max(0.,dist-6.)*haze*lowAir))*.87;
 float towardSun=pow(max(0.,dot(-view,sun)),5.)*(1.-wet)*(.20+.46*lowAir);
 vec3 air=mix(mix(vec3(.66,.75,.81),vec3(.62,.73,.81),monterey),vec3(.84,.80,.69),towardSun*.38);
 vec3 fogCol=landscapeCode==20?vec3(.65,.71,.83):landscapeCode==21?vec3(.116,.16,.217):landscapeCode==22?vec3(.695,.546,.435):landscapeCode==23?vec3(.56,.657,.522):landscapeCode==24?vec3(.46,.51,.56):landscapeCode==25?vec3(.10,.075,.22):landscapeCode==19?vec3(.365,.218,.204):landscapeCode==18?vec3(.57,.456,.323):landscapeCode==17?vec3(.261,.22,.316):landscapeCode==15?vec3(.19,.26,.34):landscapeCode==14?vec3(.70,.81,.92):mix(air,vec3(.54,.61,.66),max(wet,rain*.72));
 outColor=vec4(mix(srgb,fogCol,fog),coverage);
}`;
const depthVertex=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 col;layout(location=2) in float kind;
uniform mat4 vp,armorModel;
uniform bool armorPass;
out vec2 uv;
flat out int material;
void main(){uv=col.xy;material=int(kind+.5);vec4 q=vec4(p,1.);gl_Position=vp*(armorPass?armorModel*q:q);}`;
const depthFragment=`#version 300 es
precision highp float;
in vec2 uv;flat in int material;uniform sampler2D leafMap,reedMap,treeMap;
void main(){
 if((material==13||material==29)&&texture(leafMap,uv).a<.33)discard;
 if((material==16||material==25)&&texture(treeMap,vec2(uv.x*.486+(material==25?.507:.007),uv.y)).a<.30)discard;
 if((material==17||material==27||material==28)&&texture(reedMap,uv).a<.39)discard;
}`;

const coverFragment=`#version 300 es
precision highp float;
in vec3 vPos,stoneNormal;
in float bladeT,species,fade,seed,bendLight,bladeSide;
flat in int botanyKind;
uniform vec3 eye,nativeHerb,nativeSeed,nativeStone,nativeTurf,coverSun;
uniform vec2 cupCentre;
uniform float venueFrost;
uniform float wet,rain;
uniform mat4 staticLight, robotLight, teeLight, greenLight;
uniform highp sampler2DShadow staticShadow,robotShadow,teeShadow,greenShadow;
uniform float refLighting,animeCover;
uniform vec3 teeShade;
uniform float robotShadowOn,aa;
out vec4 color;
${shadowFilterGLSL}
float shadowAtUV(highp sampler2DShadow map,vec3 uvz,float bias,float radius){
 float edge=shadowCoverage(uvz);
 if(edge<=0.)return 1.;
 float d=uvz.z-bias;vec2 p=uvz.xy,offset=vec2(.81,.58)*radius;
 float light=.40*texture(map,vec3(p,d))+.30*texture(map,vec3(p+offset,d))+.30*texture(map,vec3(p-offset,d));
 return mix(1.,light,edge);
}
float shadowAt(highp sampler2DShadow map,mat4 camera,float bias){
 return shadowAtUV(map,(camera*vec4(vPos,1.)).xyz*.5+.5,bias,shadowKernel(camera,.00048));
}
float coverShade(){
 if(refLighting<.5)return shadowAt(staticShadow,staticLight,.0012);
 vec3 fine=(greenLight*vec4(vPos,1.)).xyz*.5+.5;
 vec3 reach=abs(fine-.5);
 float blend=1.-smoothstep(.355,.485,max(reach.z,max(reach.x,reach.y)));
 float light=blend>.998?shadowAtUV(greenShadow,fine,.00062,shadowKernel(greenLight,.00048)):shadowAt(staticShadow,staticLight,.0012);
 if(blend>.002&&blend<=.998)light=mix(light,shadowAtUV(greenShadow,fine,.00062,shadowKernel(greenLight,.00048)),blend);
 return mix(light,1.,max(wet,smoothstep(.02,.74,rain)*.93)*.73);
}
float fleckAt(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float stoneFlecks(vec2 p){
 vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(fleckAt(cell),fleckAt(cell+vec2(1.,0.)),f.x),
   mix(fleckAt(cell+vec2(0.,1.)),fleckAt(cell+1.),f.x),f.y);
}
void main(){
 shadowPixelX=dFdx(vPos);shadowPixelY=dFdy(vPos);
 if(fade<.035||(botanyKind==5&&distance(vPos.xz,cupCentre)<${CUP_RADIUS}+.012))discard;
 float light=coverShade();

 float teeFade=1.-smoothstep(2.70,3.15,length(vPos.xz-teeShade.xy));
 if(teeShade.z>.5&&teeFade>0.)
   light=min(light,mix(1.,shadowAt(teeShadow,teeLight,.00024),teeFade));
 if(robotShadowOn>.5)light=min(light,shadowAt(robotShadow,robotLight,.00135));
 vec3 dampRoot=vec3(.240,.298,.119),dampTip=vec3(.462,.550,.259);
 vec3 strawRoot=vec3(.312,.336,.137),strawTip=vec3(.720,.623,.325);
 float straw=smoothstep(.15,.80,species);
 vec3 root=mix(dampRoot,strawRoot,straw),tip=mix(dampTip,strawTip,straw);
 float grow=pow(bladeT,mix(.71,1.41,seed));
 vec3 shade=mix(root,tip,grow)*(.85+.21*seed);
 if(botanyKind==1){
   float margin=smoothstep(.25,.72,bladeT);
   shade=nativeHerb*mix(.59,1.24,margin)*(.83+seed*.29);
   shade+=vec3(.11,.132,.065)*pow(max(0.,1.-abs(bladeT-.62)),14.)*.48;
 }
 if(botanyKind==2){
   float husk=smoothstep(.57,.86,bladeT);
   shade=mix(shade*.88,nativeSeed*(.86+.25*seed),husk*.81);
 }
 if(botanyKind==3){
   vec3 facet=normalize(cross(dFdx(vPos),dFdy(vPos)));
   facet*=dot(facet,stoneNormal)<0.?-1.:1.;
   vec3 softened=normalize(mix(normalize(stoneNormal),facet,.24));
   float Sun=max(.04,dot(softened,coverSun));
   vec2 fleckUV=vPos.xz+vPos.y*vec2(.73,.41);
   float mineral=(stoneFlecks(fleckUV*36.)-.5)*.11;
   mineral+=(stoneFlecks(fleckUV*127.)-.5)*.075*(1.-smoothstep(.2,.8,max(length(dFdx(fleckUV)),length(dFdy(fleckUV)))*127.));
   shade=nativeStone*(.57+.48*Sun+.13*softened.y+mineral)*(.85+.27*seed);
   shade*=.87+.13*smoothstep(-.08,.40,softened.y);
 }
 if(botanyKind==9){
   shade=mix(vec3(.10,.30,.15),vec3(.42,.63,.24),smoothstep(.10,.84,bladeT))*mix(.89,1.14,seed);
 }
 if(botanyKind>=4&&botanyKind<=6){
   vec3 tint=botanyKind==5?nativeTurf+vec3(.039,.065,.028):nativeTurf+vec3(.014,.029,.010);
   if(botanyKind==6)tint=mix(nativeTurf*.84,nativeHerb,species*.40)+vec3(.023,.026,-.008);
   shade=tint*mix(botanyKind==5?.84:.77,botanyKind==5?1.27:1.35,smoothstep(.03,.93,bladeT))*mix(.91,1.12,species);
 }
 shade*=mix(.68,1.17,light*mix(.76,1.,bendLight))*(1.-wet*.16);
 shade+=vec3(.135,.118,.053)*smoothstep(.47,.80,bladeT)*smoothstep(.66,1.,seed)*light*(botanyKind>=4?.25:.45);
 float dew=smoothstep(.65,1.,bladeT)*smoothstep(.86,1.,seed)*wet;
 shade+=vec3(.11,.12,.11)*dew*(botanyKind==3?.12:1.);
 if(botanyKind==7||botanyKind==8){
   // Deep green between roots, lime backlighting along the curved outer
   // faces, and occasional thin highlights near the tapered tips.
   vec3 rootTone=mix(vec3(.035,.18,.112),vec3(.11,.35,.152),species*.77);
   float litBlade=smoothstep(.22,.80,bladeT*.58+bendLight*.43)*light;
   vec3 midTone=mix(vec3(.105,.40,.22),vec3(.32,.65,.25),species*.73);
   vec3 tipTone=mix(vec3(.34,.67,.243),vec3(.71,.89,.41),smoothstep(.20,.93,seed));
   shade=mix(rootTone,midTone,smoothstep(.08,.51,bladeT));
   shade=mix(shade,tipTone,smoothstep(.42,.91,bladeT)*litBlade);
   float folded=smoothstep(-.07,.19,bladeSide);
   shade*=mix(.67,1.,folded)*mix(.69,1.,light)*(1.-wet*.24);
   float glint=(1.-smoothstep(.018,.19,abs(bladeSide-.05)))*smoothstep(.39,.73,bladeT)*litBlade;
   shade+=vec3(.15,.19,.059)*glint;
   // Duller, shorter blades live *inside* the margin so the deep lie
   // doesn't end in a wall of lime ribbons next to ordinary rough.
   vec3 verge=mix(vec3(.12,.22,.115),vec3(.45,.55,.219),grow)*mix(.68,1.05,light);
   shade=mix(verge,shade,.33+.67*smoothstep(.29,.72,species));
   if(botanyKind==8){
     // Two broad painted faces rather than glossy bright stripes.
     // Keep the approved Heavy Rough light, colour and silhouette untouched.
     float face=smoothstep(-.12,.15,bladeSide+.14*(bendLight-.7));
     float middle=smoothstep(.22,.34,bladeT);
     float sunEdge=smoothstep(.51,.64,bladeT+.13*seed)*
       smoothstep(.49,.70,light*.55+.45*bendLight);
     vec3 cool=mix(vec3(.042,.195,.125),vec3(.11,.38,.195),species);
     vec3 spring=mix(vec3(.146,.449,.201),vec3(.353,.636,.249),species);
     vec3 tip=mix(vec3(.37,.60,.213),vec3(.625,.773,.32),seed);
     vec3 painted=mix(mix(cool,spring,middle*(.32+.68*face)),tip,sunEdge*.73);
     painted*=mix(vec3(.71,.81,.94),vec3(1.),smoothstep(.46,.79,light))*(1.-wet*.21);
     shade=mix(shade,painted,.83);
   }
 }
 if(animeCover>.5&&(botanyKind==0||(botanyKind>=4&&botanyKind<=8))){
   float plane=smoothstep(-.10,.14,bladeSide+.20*(bendLight-.70));
   float sunBand=smoothstep(.46,.59,bladeT+.23*bendLight);
   float exposure=smoothstep(.44,.66,light);
   vec3 dusk=vec3(.065,.293,.177),leaf=vec3(.272,.555,.183),tip=vec3(.620,.789,.260);
   if(botanyKind==4){dusk=vec3(.21,.47,.184);leaf=vec3(.43,.66,.211);tip=vec3(.62,.78,.316);}
   if(botanyKind==5){dusk=vec3(.22,.49,.236);leaf=vec3(.39,.66,.264);tip=vec3(.57,.76,.35);}
   vec3 ink=mix(dusk,leaf,smoothstep(.22,.40,bladeT)*(.56+.44*plane));
   ink=mix(ink,tip,sunBand*exposure*mix(.31,.68,seed));
   ink*=mix(vec3(.66,.79,.96),vec3(1.),exposure)*(1.-wet*.17);
   shade=mix(shade,ink,.88);
 }
 if(venueFrost>.5&&botanyKind!=3){
   float rim=smoothstep(.65,.98,bladeT)*smoothstep(.43,.88,seed);
   shade=mix(shade*vec3(.73,.96,1.21),vec3(.81,.94,.98)*light,rim*.86);
 }
 float fog=(1.-exp2(-distance(vPos,eye)*(.00090+.0030*wet+.00115*rain)))*.85;
 vec3 sky=mix(vec3(.68,.77,.82),vec3(.55,.62,.68),max(wet,rain*.72));
 color=vec4(mix(shade,sky,fog),aa>.5?smoothstep(.035,.67,fade):1.);
}`;
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const sun=norm([-.66,.63,.40]);
const ident=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const mul=(a,b)=>{const m=[];for(let i=0;i<4;i++)for(let j=0;j<4;j++)m[i*4+j]=[0,1,2,3].reduce((s,k)=>s+a[k*4+j]*b[i*4+k],0);return new Float32Array(m);};
function sunMatrix(target,range,near,far,source=sun){
 const p=[1/range,0,0,0,0,1/range,0,0,0,0,-2/(far-near),0,0,0,-(far+near)/(far-near),1],
        eye=target.map((v,i)=>v+source[i]*(near+far)/2);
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
 for(const key of [gl.TEXTURE_MAG_FILTER,gl.TEXTURE_MIN_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
 for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
 gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Kunde inte skapa 3D-vyns skuggor.');
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 return {fb,tex,size};
}
function makeReedTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const c=canvas.getContext('2d');
 let seed=68491;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
 c.translate(5,6);
 for(let i=0;i<120;i++){
  const start=115+(rnd()-.5)*79, end=clamp(start+(rnd()-.46)*220,5,243);
  const high=23+rnd()*195, width=1+rnd()*4.4, grass=rnd(), mid=(start*.76+end*.24);
  const grad=c.createLinearGradient(0,246,0,high);
  grad.addColorStop(0,'rgb(43,44,21)');
  grad.addColorStop(.38,grass>.48?'rgb(101,107,48)':'rgb(73,85,40)');
  grad.addColorStop(1,grass>.48?'rgb(162,147,74)':'rgb(118,127,61)');
  c.fillStyle=grad;c.beginPath();c.moveTo(start-width,246);
  c.quadraticCurveTo(mid-width*.60,(246+high)*.55,end,high);
  c.quadraticCurveTo(mid+width*.62,(246+high)*.55,start+width,246);
  c.closePath();c.fill();
  if(i<28&&high<100){
   c.fillStyle=i%2?'rgb(174,151,82)':'rgb(139,122,66)';
   for(let j=0;j<7;j++){
    const k=j/7, x=end+(mid-end)*k*.15+(rnd()-.5)*6;
    c.beginPath();c.ellipse(x,high+j*2.4,1+rnd()*1.7,2.4+rnd(),(rnd()-.5)*1.6,0,Math.PI*2);c.fill();
   }
  }
 }
 return canvas;
}
function addImage(gl,src,unit,fallback,clampVertical=false,onReady=null,preload=null){
 const tex=gl.createTexture();
 gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(fallback.length===4?fallback:[...fallback,255]));
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,clampVertical?gl.CLAMP_TO_EDGE:gl.REPEAT);
 if(clampVertical&&unit!==3&&unit!==15)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
 if(aniso&&unit!==3){
   gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 }
 if(src instanceof HTMLCanvasElement){
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
   gl.generateMipmap(gl.TEXTURE_2D);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 }else if(src){
   const image=new Image();
   const settle=preload?.();
   image.addEventListener('error',()=>settle?.(),{once:true});
   image.addEventListener('load',()=>{
     gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
     gl.generateMipmap(gl.TEXTURE_2D);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
     if(onReady)onReady();
     settle?.();
   },{once:true});
   image.src=src;
 }
 return tex;
}
export function view3d(canvas,{linksPreview=true,celPreview=false,stableGraphics=false}={}){
 const roughPreview=celPreview,farTurfPreview=celPreview;
 let shotProjection=null;
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:!stableGraphics,powerPreference:'high-performance'});
 if(!gl)throw Error('The 3D view requires WebGL 2.');
 const scene=makeProgram(gl,vertex,fragment),depth=makeProgram(gl,depthVertex,depthFragment);
 const cover=makeProgram(gl,coverVertex,coverFragment),coverDepthProgram=makeProgram(gl,coverVertex,coverDepth);
 let nativeBridge=null,nativeKit=null;
 const emptyTexture=gl.createTexture();
 gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D_ARRAY,emptyTexture);
 gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,1,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
 gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.activeTexture(gl.TEXTURE0);
 let nativeMap={texture:emptyTexture,layers:new Map(),swardLayers:[0,0,0]};
 const coverUniforms=['vp','eye','nearBall','plantWind','plantPhase','growth','detailFade','bladeSteps','roughPreview'];
 const depthCoverLoc=Object.fromEntries(coverUniforms.map(k=>[k,gl.getUniformLocation(coverDepthProgram,k)]));
 const coverLoc=Object.fromEntries([...coverUniforms,'wet','rain','teeLight','teeShade','teeShadow','staticLight','robotLight','staticShadow','robotShadow','robotShadowOn','aa','nativeHerb','nativeSeed','nativeStone','nativeTurf','cupCentre','coverSun','greenLight','greenShadow','refLighting','animeCover','venueFrost'].map(k=>[k,gl.getUniformLocation(cover,k)]));
 gl.useProgram(cover);gl.uniform1i(coverLoc.staticShadow,4);gl.uniform1i(coverLoc.robotShadow,5);gl.uniform1i(coverLoc.teeShadow,11);gl.uniform1i(coverLoc.greenShadow,12);
 const nativeSamples=gl.getParameter(gl.SAMPLES),plantAA=nativeSamples>1;
 const resolveEdges=createAntialias(gl,makeProgram,nativeSamples),drawRain=createRainOverlay(gl,makeProgram);
 const sceneResolution=makeResolutionController(Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)));
 const loc=Object.fromEntries(['vp','celArt','farTurfPreview','augustaArt','augustaReference','animeArt','courseArt','finishWater','finishEdge','vegetationPreview','detailTurfMap','golfBall','golfBallShadow','soleShadows[0]','golfBallRotation','golfBallTint','cupCentre','poleShade','eye','rightDir','upDir','forwardDir','sun','monterey','wet','rain','windWorld','plantWind','plantPhase','plantAA','elapsed','skyPass','skyPhotoMix','robotShadowOn','legacyPath','sandCount','sandBeds[0]','roadProfile','waterProfile','coastalProfile','size','rayScale','teeLight','teeShade','teeShadow','staticLight','robotLight','turfMap','roughMap','stoneMap','skyMap','staticShadow','robotShadow','leafMap','reedMap','treeMap','sourcePaint','linksSkyMap','paintBounds','landscapeCode','cityLightCount','cityLamps[0]','surveyedSand','shortTurf','roughEarth','greenLight','greenShadow','refLighting','linksArt','refSky','refBounce','refDirect','coverLight','coverShadow','coverShadowOn','stableGround','arcadePalette', 'nativeArtwork','nativeSward','arenaPosterLayer'].map(k=>[k,gl.getUniformLocation(scene,k)]));
 const depthVP=gl.getUniformLocation(depth,'vp');
 gl.useProgram(depth);gl.uniform1i(gl.getUniformLocation(depth,'leafMap'),6);gl.uniform1i(gl.getUniformLocation(depth,'reedMap'),8);gl.uniform1i(gl.getUniformLocation(depth,'treeMap'),9);
 const stat=makeDepthTarget(gl,1536),dyn=makeDepthTarget(gl,1024),small=makeDepthTarget(gl,512),fine=makeDepthTarget(gl,1536),plantDepth=makeDepthTarget(gl,COVER_SHADOW_SIZE);

 const tri=(arr,c,M,a,b,d)=>{
   const r=c[0],g=c[1],v=c[2];
   arr.push(a[0],a[1],a[2],r,g,v,M,b[0],b[1],b[2],r,g,v,M,d[0],d[1],d[2],r,g,v,M);
 };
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
 const agent=makeRigStream(),parkedBag=makeRigStream(),misc=[];
 const finishes={lacquer:20,ceramic:21,rubber:22,metal:23,emissive:24,visor:35,matte:MAT.robotMatte};
 const triSmooth=(arr,color,finish,a,b,d,n,m,p)=>arr.triangle(color,finishes[finish]??MAT.metal,a,b,d,n,m,p);
 const characterArt={
   triSmooth,
   triSurface:(a,c,finish,p,n)=>triSmooth(a,c,finish,p[0],p[1],p[2],n[0],n[1],n[2]),
   tri:(a,c,...p)=>tri(a,c,MAT.metal,...p),
   quad:(a,c,...p)=>quad(a,c,MAT.metal,...p),
   box:(a,x,y,z,w,h,d,c)=>box(a,x,y,z,w,h,d,c,MAT.metal),
   bar:(arr,a,b,w,c)=>bar(arr,a,b,w,c,MAT.metal),
 };
 function mesh(data,usage=gl.STATIC_DRAW, ground=null, artworkUV=null){
   const buffer=gl.createBuffer(),vao=gl.createVertexArray();
   let normalBuffer=null,artworkBuffer=null;
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),usage);
   [3,3,1].forEach((size,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,gl.FLOAT,false,28,i===2?24:i*12);});
   if(ground){
     normalBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,normalBuffer);
     gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(ground),usage);
     gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.FLOAT,false,0,0);
   }
   if(artworkUV){
     artworkBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,artworkBuffer);
     gl.bufferData(gl.ARRAY_BUFFER,artworkUV,usage);
     gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,2,gl.FLOAT,false,0,0);
   }
   gl.bindVertexArray(null);
   return {buffer,normalBuffer,artworkBuffer,vao,count:data.length/7};
 }
 // The animation produces several large arrays per second. Reuse CPU
 // upload memory but continue orphaning the GPU store before each draw, so
 // a buffer still in flight cannot stall the animation.
 function uploadArray(obj,slot,buffer,data,count=data.length,fill=false){
   let staging=obj[slot];
   if(!staging||staging.length<count)staging=obj[slot]=new Float32Array(2**Math.ceil(Math.log2(Math.max(32,count))));
   if(fill){
     for(let i=0;i<count;i++)staging[i]=data[i]??0;
   }else staging.set(data);
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
   gl.bufferData(gl.ARRAY_BUFFER,staging.subarray(0,count),gl.DYNAMIC_DRAW);
 }
 function upload(obj,data){
   uploadArray(obj,'positionStage',obj.buffer,data);
   obj.count=data.length/7;
 }
 function uploadRig(obj,stream){
   const {count,positions,normals}=stream;
   gl.bindBuffer(gl.ARRAY_BUFFER,obj.buffer);
   gl.bufferData(gl.ARRAY_BUFFER,positions.subarray(0,count*7),gl.DYNAMIC_DRAW);
   gl.bindBuffer(gl.ARRAY_BUFFER,obj.normalBuffer);
   gl.bufferData(gl.ARRAY_BUFFER,normals.subarray(0,count*4),gl.DYNAMIC_DRAW);
   obj.count=count;
 }
 function draw(obj){gl.bindVertexArray(obj.vao);gl.drawArrays(gl.TRIANGLES,0,obj.count);}
 function paintTurf(layout){
   const atlas=turfAtlasLayout(bounds),{width,height,bounds:[x0,z0,dx,dz]}=atlas;
   let data,heavyMask=null,firstCutMask=null;
   if(typeof layout.scenery==='function'){
     const canvas=document.createElement('canvas');
     canvas.width=width;canvas.height=height;
     const p=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
     p.fillStyle='#000';p.fillRect(0,0,width,height);
     p.setTransform(width/dx,0,0,height/dz,-x0*width/dx,-z0*height/dz);
     const scenery=layout.scenery().polygons;
     // Draw bottom-to-top using the same overlap precedence as gameplay,
     // including dark rough polygons over generic uncut/short terrain tags.
     const drawAtlas=color=>{
       p.fillStyle='#000';p.fillRect(x0,z0,dx,dz);
       for(const kind of [...SURFACE_ORDER].reverse()){
         p.fillStyle=color(kind);
         for(const poly of scenery){
           if(poly.kind!==kind)continue;
           p.beginPath();
           for(const ring of [poly.outline,...poly.holes]){
             ring.forEach(([x,z],i)=>i?p.lineTo(x,z):p.moveTo(x,z));p.closePath();
           }
           p.fill('evenodd');
         }
       }
       return p.getImageData(0,0,width,height).data;
     };
     data=drawAtlas(turfPaintColor);
     if(roughPreview)firstCutMask=paintFirstCut(drawAtlas(k=>k==='fairway'?'#fff':'#000'),atlas,surface);
     if(celPreview&&scenery.some(poly=>heavyRoughPaintColor(poly.kind)==='#fff')){
       const rgba=drawAtlas(heavyRoughPaintColor);
       heavyMask=new Uint8Array(width*height);
       for(let i=0;i<heavyMask.length;i++)heavyMask[i]=rgba[4*i];
     }else if(celPreview&&(['hangar','polar','desert-canyon'].includes(layout.theme))){
       // These authored venues calculate the two rough lies without
       // exporting their bands as scenery polygons. Paint their existing
       // gameplay boundary into the same mask texture, not the height mesh.
       heavyMask=sampleHeavyRoughMask(atlas,surface);
     }
     if(layout.modeledTee){
       // Replace only the tee's tiny raster window against the true lie so
       // the merged color cannot cover a hazard that overlaps the footprint.
       const [tx,tz]=tee,px=x=>Math.floor((x-x0)/dx*width),pz=z=>Math.floor((z-z0)/dz*height);
       for(let j=Math.max(0,pz(tz-6));j<=Math.min(height-1,pz(tz+6));j++)
         for(let i=Math.max(0,px(tx-3.4));i<=Math.min(width-1,px(tx+3.4));i++)
           if(surface(x0+(i+.5)*dx/width,z0+(j+.5)*dz/height)==='tee'){
             const k=(j*width+i)*4;data[k]=data[k+1]=0;data[k+2]=255;
             if(heavyMask)heavyMask[j*width+i]=0;
           }
     }
   }else{
     data=sampleTurfClasses(atlas,surface);
     if(roughPreview){
       const fair=new Uint8Array(data.length);
       for(let i=0;i<width*height;i++){
         const x=x0+(i%width+.5)*dx/width,z=z0+(Math.floor(i/width)+.5)*dz/height;
         if(data[4*i+2]===255&&surface(x,z)==='fairway')fair[4*i]=255;
       }
       firstCutMask=paintFirstCut(fair,atlas,surface);
     }
     if(celPreview)heavyMask=sampleHeavyRoughMask(atlas,surface);
   }
   let coverMask=null;
   if(heavyMask||firstCutMask){
     coverMask=new Uint8Array(width*height*2);
     for(let i=0;i<width*height;i++){coverMask[2*i]=heavyMask?.[i]??0;coverMask[2*i+1]=firstCutMask?.[i]??0;}
   }
   return {...atlas,data:markGreenCollar(data,atlas),coverMask};
 }
 const sourcePaint=gl.createTexture(),heavyRoughPaint=gl.createTexture();
 function uploadSurvey(paint){
   gl.activeTexture(gl.TEXTURE10);gl.bindTexture(gl.TEXTURE_2D,sourcePaint);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,paint?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
   if(paint){
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,paint.width,paint.height,0,gl.RGBA,gl.UNSIGNED_BYTE,paint.data);
     gl.generateMipmap(gl.TEXTURE_2D);
   }else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));
   gl.activeTexture(gl.TEXTURE14);gl.bindTexture(gl.TEXTURE_2D,heavyRoughPaint);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,paint?.coverMask?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
   gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,paint?.coverMask?paint.width:1,paint?.coverMask?paint.height:1,0,gl.RG,gl.UNSIGNED_BYTE,paint?.coverMask??new Uint8Array([0,0]));
   gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
   if(paint?.coverMask)gl.generateMipmap(gl.TEXTURE_2D);
   gl.activeTexture(gl.TEXTURE0);
 }
 function filteredByRanges(values,omissions,stride=7){
   if(!omissions.length)return values;
   const out=new Float32Array(values.length-omissions.reduce((n,[a,b])=>n+(b-a)*stride/7,0));
   let after=0,next=0;
   for(const [a,b] of omissions){
     const x=a/7*stride,y=b/7*stride;
     out.set(Array.isArray(values)?values.slice(after,x):values.subarray(after,x),next);
     next+=x-after;after=y;
   }
   out.set(Array.isArray(values)?values.slice(after):values.subarray(after),next);
   return out;
 }
 function makeHoleGeometry(){
 const layout=currentHole,mapped=typeof layout.scenery==='function';
 const pebble=layout.theme==='pacific-coast';
 const parade=paradeCourse(layout.theme),skyVoid=typeof layout.voidAt==='function';
 const city=layout.theme==='lantern-city',ragnarok=layout.theme==='ragnarok',ashfall=layout.theme==='ashfall',polar=layout.theme==='polar',indoor=layout.theme==='hangar',canyon=layout.theme==='desert-canyon',creativeTerrain=polar||indoor||canyon||ashfall||ragnarok||parade;
 // The same coastal material treatment follows the Monterey course.
 const monterey=pebble;
 const celArt=celPreview&&layout.courseId==='pebble-beach'&&layout.number===7;
 const augustaArt=celPreview&&layout.courseId==='augusta-national';
 const augustaReference=augustaArt&&layout.number===12;
 const animeArt=celPreview;
 const finish=celPreview?courseFinish(layout.courseId,layout.number):null;
 const regionalFinish=finish&&!finish.reference?finish:null;
 const rawLight=referenceLight(layout);
 const linksArt=linksPreview&&hasLinksRobotTrim(layout.courseId);
 // Keep each surveyed hole and its world-space orientation; lower only
 // the light angle, not the physical terrain or the game weather.
 const lighting=rawLight&&linksArt?{...rawLight,sun:norm([rawLight.sun[0],rawLight.sun[1]*.70,rawLight.sun[2]]),
   sky:[.36,.44,.53],bounce:[.223,.191,.144],direct:[2.44,2.06,1.58]}:rawLight;
 const solar=lighting?norm(lighting.sun):sun;
 const coast=mapped&&Number.isFinite(layout.seaLevel)&&Number.isFinite(layout.coastDistance?.(...tee));
 const env=mapped&&!pebble?landscapeProfile(layout.courseId):null;
 const botany=courseBotany(layout.courseId);
 const lakes=env?makeWaterTable(layout,height):null;
 const creek=augustaReference?lakes?.lakeAt(2,135):null;
 const shoreFinish=regionalFinish&&mapped&&!coast?regionalFinish:null;
 const waterlines=new Map();
 if(shoreFinish)for(const pond of lakes?.ponds??[]){
   const level=shoreWaterline(pond,pin,(x,z)=>layout.sceneryHeight?.(x,z)??height(x,z));
   if(level)waterlines.set(pond,level);
 }
 const bankBed=(pond,x,z,y)=>pond.bedY(x,z,y,Boolean(augustaArt||shoreFinish),
   pond===creek?augustaCreekLevel(pond.level,x,z):(waterlines.get(pond)?.(x,z)??pond.level));
 const turf=env?.grass??(pebble?[.321,.430,.218]:[.335,.396,.193]),rough=env?.rough??(pebble?[.346,.413,.234]:[.394,.398,.224]),heavy=env?.heavy??(pebble?[.382,.409,.241]:[.426,.402,.228]);
 const off=parade?parade.heavy.map(v=>v*.91):city?[.20,.22,.26]:ragnarok?[.265,.218,.21]:ashfall?[.55,.44,.30]:polar?[.90,.94,.97]:indoor?[.27,.33,.41]:canyon?[.68,.425,.246]:env?.code===1?[.691,.591,.419]:env?.code===6?[.577,.511,.357]:env?env.rough.map(v=>v*.93):[.397,.390,.225];
 const grass={tee:env?.grass??[.313,.386,.180],fairway:turf,green:[.352,.426,.207],rough,heavy,out:off,water:ragnarok?[.25,.103,.071]:[.273,.30,.23],sand:env?.sand??[.67,.55,.37],beach:[.655,.584,.459],gravel:[.55,.50,.40]};
 const aliases={bare_rock:'gravel',rock:'gravel',wood:'heavy',scrub:'heavy','short-grass':'fairway',building:'out'};
 const classify=(x,z)=>{
   if(!mapped)return surface(x,z);
   const v=layout.mappedAt(x,z);
   if(layout.modeledTee&&!['water','building','sand','green'].includes(v)&&((x-tee[0])/3.4)**2+((z-tee[1])/6)**2<1)return 'tee';
   return aliases[v]??v??
     ((coast&&(layout.coastDistance(x,z)??100)<0)?'water':env?.code===1?'out':'rough');
 };
 const [west,east,south,north]=[bounds[0],bounds[1],bounds[2]-14,bounds[3]+14];
 const at=(x,z)=>[x,height(x,z),z];
 const legacy=!mapped&&currentHole.number<3;
 const coastAngle=(currentHole.bearing??0)*Math.PI/180;
 const dir=legacy?[1,0]:[-Math.sin(coastAngle),Math.cos(coastAngle)], tangent=[-dir[1],dir[0]];
 const outer=Math.max(...[west,east].flatMap(x=>[south,north].map(z=>dir[0]*x+dir[1]*z)));
 const shore=legacy?229:outer+(currentHole.theme==='estuary'?62:132);
 const coastalProfile=coast?[...dir,layout.seaLevel,-1]:[...dir,shore,Number(legacy)];
 const shoreAt=z=>shore-(legacy?.057*Math.max(0,z):0)+12*Math.cos(z*.009)+5*Math.sin(z*.023);
 const shoreDistance=(x,z)=>x*dir[0]+z*dir[1]-shoreAt(x*tangent[0]+z*tangent[1]);
 const terrainY=(x,z)=>{
   if(mapped){
     const pond=lakes?.lakeAt(x,z),actual=layout.surveyHeight?.(x,z);
     if(coast){
       const y=pacificTerrain(layout,x,z);
       return pond&&(layout.coastDistance(x,z)??100)>=0?bankBed(pond,x,z,y):y;
     }
     if(pond)return bankBed(pond,x,z,actual??layout.sceneryHeight?.(x,z)??height(x,z));
     if(Number.isFinite(actual))return actual;
     return layout.sceneryHeight?.(x,z)??height(x,z);
   }
   const d=Math.max(0,west-x,x-east,south-z,z-north), v=Math.min(d/33,1),
     base=height(clamp(x,west,east),clamp(z,south,north));
   const land=base*(1-v)+v*(-.68-d*.006+.84*Math.sin(x*.024+z*.004)+.62*Math.sin(z*.019));
   const b=shoreDistance(x,z);
   const transition=clamp((b+52)/68,0,1);
   const coastal=-5.85-4.9*clamp(b*.025,0,1)+.75*Math.sin(z*.019)*Math.exp(-b*b*.0019);
   return land*(1-transition*transition)+coastal*transition*transition;
 };
 const fringe=(x,z)=>[x,terrainY(x,z),z];
 const axis=(a,b,c,d)=>{
   const result=[];
   for(const [l,h,k] of [[a,b,13],[b,c,mapped?1.52:1.30],[c,d,13]]){
     const n=Math.ceil((h-l)/k);
     for(let i=0;i<n;i++)result.push(l+(h-l)*i/n);
   }
   result.push(d);return result;
 };
 // All crossed LOD rows use the same positions and vertex normals. This avoids
 // gaps between mesh strips and the low-poly lighting of triangle derivatives.
 const xs=axis(-650,west,east,645),zs=axis(-465,south,north,Math.max(1020,north+170));
 const lies={green:-1,tee:0,fairway:0,water:.19,rough:.62,heavy:.94,out:.87,sand:8.4,beach:3.19,gravel:.45};
 const surfaceInk=kind=>creativeTerrain&&(kind==='out'||(ragnarok||parade)&&kind==='water')?12:lies[kind]??lies.out;
 const points=zs.map(z=>xs.map(x=>{
   if(mapped){
     const dist=coast?(layout.coastDistance(x,z)??180):skyVoid?(layout.voidDistance?.(x,z)??(layout.voidAt(x,z)?-1:1)):180;
     const raw=coast?pacificTerrain(layout,x,z,dist):
       layout.surveyHeight?.(x,z)??layout.sceneryHeight?.(x,z)??height(x,z);
     const lake=(!coast||dist>=0)?lakes?.lakeAt(x,z):null;
     const geo=lake?bankBed(lake,x,z,raw):raw;
     const kind=classify(x,z);
     const beach=!coast||['tee','green','fairway','sand'].includes(kind)?0:clamp(1-dist/8,0,1)*clamp(1-(geo-layout.seaLevel)/8,0,1)*.84;
     const base=grass[kind]??grass.out, ochre=[.531,.480,.397];
     return {x,z,geo,raw,clr:base.map((v,k)=>v*(1-beach)+ochre[k]*beach),kind,dist};
   }
   const geo=terrainY(x,z);
   const get=(dx,dz)=>grass[classify(x+dx,z+dz)]??grass.out;
   const a=get(0,0),b=get(.75,0),c=get(-.75,0),d=get(0,.75),e=get(0,-.75);
   const normal=norm([terrainY(x-.29,z)-terrainY(x+.29,z),.58,terrainY(x,z-.29)-terrainY(x,z+.29)]);
   const kind=classify(x,z);
   const beach=clamp((shoreDistance(x,z)+24)/27,0,1),ochre=[.58,.53,.398];
   const clr=a.map((v,k)=>((v*4+b[k]+c[k]+d[k]+e[k])/8)*(1-beach)+ochre[k]*beach);
   const s=kind;
   const lie=(u,v)=>lies[classify(u,v)]??lies.out;
   const irregular=((lies[s]??lies.out)*2+lie(x-1.10,z)+lie(x+1.10,z)+lie(x,z-1.10)+lie(x,z+1.10))/6;
   return {x,z,geo,clr,normal,irregular};
 }));
 if(mapped){
   for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length;i++){
     const p=points[j][i],w=points[j][Math.max(0,i-1)],e=points[j][Math.min(xs.length-1,i+1)];
     const s=points[Math.max(0,j-1)][i],n=points[Math.min(zs.length-1,j+1)][i];
     p.normal=norm([(w.geo-e.geo)/(e.x-w.x),1,(s.geo-n.geo)/(n.z-s.z)]);
     if(layout.theme==='elderwild'&&['heavy','out','gravel'].includes(p.kind)){
       // Expose slate in uneven bands across steep slopes. Colour only:
       // the authored height, lie and texture-unit budget are unchanged.
       const [x,y,z]=[p.x,p.geo,p.z];
       const breaks=.50+.24*Math.sin(x*.117+z*.089)+.18*Math.cos(z*.132-x*.047);
       const seam=.55+.23*Math.sin(y*.81+.84*Math.sin(z*.084)+x*.19);
       const steep=clamp((.88-p.normal[1])/.27);
       const mineral=Math.min(.91,steep*(breaks*.72+seam*.51)+(p.kind==='gravel'?.30:0));
       const slate=[.421,.441,.437].map(t=>t*(.86+.25*seam));
       p.clr=p.clr.map((v,k)=>v*(1-mineral)+slate[k]*mineral);
     }
     const raw=surfaceInk(p.kind);
     // Keep the measured outline of tiny coastal bunkers and thin collars,
     // with coverage only at the mesh border rather than force-drawing ellipses.
     const samples=[w,e,s,n];
     p.irregular=(raw*5+samples.reduce((sum,o)=>sum+surfaceInk(o.kind),0))/9;
   }
 }
 const shoreLines=mapped&&!coast?shorelineSegments(lakes?.ponds??[],layout.stream):[];
 // Use a finer local mesh where the volcanic bed meets the rendered pool,
 // so tiny pools do not disappear into a coarse triangular bank.
 if(ragnarok||parade)for(const {outline} of (layout.lavaPools??layout.worldPools??[]))
   for(let i=0;i<outline.length;i++)shoreLines.push([outline[i],outline[(i+1)%outline.length],.85]);
 // Sample footing transitions on the finer mesh as well as shoreline.
 // This keeps small rotated stone bases seated on the visible terrain,
 // not just on the analytic terrain used by collision.
 if(layout.theme==='stormglass-abbey'||layout.theme==='tilt-arcade')for(const p of layout.worldProps){
   const foot=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
     const x=u*(p.w*.5+.65),z=v*(p.d*.5+.65);
     return [p.x+x*p.cs-z*p.sn,p.z+x*p.sn+z*p.cs];
   });
   for(let j=0;j<4;j++)shoreLines.push([foot[j],foot[(j+1)%4],.80]);
 }
 if(!mapped&&(layout.hasBurn||layout.burnAt)){
   const center=layout.hasBurn?burnZ:layout.burnAt;
   const start=layout.hasBurn?-76:west+3,end=layout.hasBurn?75.5:east-3;
   for(let x=start;x<end;x+=2)shoreLines.push([[x,center(x)],[Math.min(x+2,end),center(Math.min(x+2,end))]]);
 }
 // Between surveyed samples, the dry bank is the same terrain the
 // coarse mesh used. Only the wet profile needs subgrid evaluation.
 const refineShore=(x,z,raw)=>{
   if(!mapped||ragnarok||parade)return terrainY(x,z);
   const sample=layout.stream?.at(x,z);
   const dry=sample?layout.surveyHeight(x,z)??raw:raw;
   const lake=lakes?.lakeAt(x,z);
   return lake?bankBed(lake,x,z,dry):dry;
 };
 const shorePatches=localShorePatches(xs,zs,points,augustaArt||shoreFinish?shoreLines.map(([a,b])=>[a,b,augustaArt?3.2:2.55]):shoreLines,refineShore,(ragnarok||parade)?3:5);
 const patchesAcross=xs.length-1;
 function lowerCell(axis,value){
   let lo=0,hi=axis.length-1;
   while(hi-lo>1){const mid=(lo+hi)>>1;if(value<axis[mid])hi=mid;else lo=mid;}
   return lo;
 }
 // Match the exact triangles visible under the ball, rather than a slightly
 // different interpolation of the terrain when the camera is close to grass.
 function renderedGround(x,z){
   const i=lowerCell(xs,x),j=lowerCell(zs,z);
   const u=clamp((x-xs[i])/(xs[i+1]-xs[i]),0,1),v=clamp((z-zs[j])/(zs[j+1]-zs[j]),0,1);
   const patch=shorePatches.get(j*patchesAcross+i);
   if(patch)return interpolatedGround(patch,u,v);
   const a=points[j][i].geo,b=points[j+1][i].geo,c=points[j+1][i+1].geo,d=points[j][i+1].geo;
   return a*(1-Math.max(u,v))+c*Math.min(u,v)+(v>u?b*(v-u):d*(u-v));
 }
 const terrainChunk=24;
 const cellTriangles=(j,i,fn)=>{
   const a=points[j][i],b=points[j+1][i],c=points[j+1][i+1],d=points[j][i+1];
   const patch=shorePatches.get(j*patchesAcross+i);
   if(patch){
     for(let v=0;v+1<patch.length;v++)for(let u=0;u+1<patch[0].length;u++){
       const A=patch[v][u],B=patch[v+1][u],C=patch[v+1][u+1],D=patch[v][u+1];
       fn(A,B,C);fn(A,C,D);
     }
   }else{fn(a,b,c);fn(a,c,d);}
 };
 const triangles=fn=>{
   for(let j=0;j+1<zs.length;j++)for(let i=0;i+1<xs.length;i++)cellTriangles(j,i,fn);
 };
 // Use the identical signed-distance intersection for land and the surf.
 // Extending terrain triangles under rasterized ocean creates artificial
 // saw teeth around low cliff bases when the grid crosses a shoreline.
 const landCount=(a,b,c)=>Number(a.dist>=0)+Number(b.dist>=0)+Number(c.dist>=0);
 let count=0;
 if(coast||skyVoid)triangles((a,b,c)=>{const n=landCount(a,b,c);count+=n===2?6:n>0?3:0;});
 else if(mapped){
   const parts=shorePatches.values().next().value?.length-1||1;
   count=((zs.length-1)*(xs.length-1)+shorePatches.size*(parts*parts-1))*6;
 }
 const land=mapped?new Float32Array(count*7):[],landNormal=mapped?new Float32Array(count*4):[];
 let written=0;
 const landPoint=p=>{
   if(mapped){
     const i=written*7,j=written++*4;
     land[i]=p.x;land[i+1]=p.geo;land[i+2]=p.z;
     land[i+3]=p.clr[0];land[i+4]=p.clr[1];land[i+5]=p.clr[2];land[i+6]=MAT.ground;
     landNormal[j]=p.normal[0];landNormal[j+1]=p.normal[1];landNormal[j+2]=p.normal[2];landNormal[j+3]=p.irregular;
   }else{
     land.push(p.x,p.geo,p.z,...p.clr,MAT.ground);
     landNormal.push(...p.normal,p.irregular);
   }
 };
 const shoreNode=(a,b)=>{
   const q=a.dist/(a.dist-b.dist),land=a.dist>=0?a:b;
   const x=a.x+(b.x-a.x)*q,z=a.z+(b.z-a.z)*q;
   if(skyVoid)return {...land,x,z,geo:a.geo+q*(b.geo-a.geo),dist:0};
   return {x,z,geo:layout.seaLevel+.016,
     clr:land.clr.map((v,i)=>.42*v+.58*[.484,.414,.342][i]),normal:land.normal,irregular:.921};
 };
 const terrainRanges=[];
 for(let z=0;z+1<zs.length;z+=terrainChunk)for(let x=0;x+1<xs.length;x+=terrainChunk){
   const z1=Math.min(z+terrainChunk,zs.length-1),x1=Math.min(x+terrainChunk,xs.length-1);
   const start=mapped?written:land.length/7;
   let low=Infinity,high=-Infinity;
   const say=p=>{low=Math.min(low,p.geo);high=Math.max(high,p.geo);landPoint(p);};
   const emit=(a,b,c)=>{
     const n=(coast||skyVoid)?landCount(a,b,c):3;
     if(n===0)return;
     if(n===3){say(a);say(b);say(c);return;}
     const verts=[a,b,c],cut=[];
     for(let k=0;k<3;k++){
       const q=verts[k],next=verts[(k+1)%3];
       if(q.dist>=0)cut.push(q);
       if((q.dist>=0)!==(next.dist>=0))cut.push(shoreNode(q,next));
     }
     for(let j=1;j+1<cut.length;j++){say(cut[0]);say(cut[j]);say(cut[j+1]);}
   };
   for(let j=z;j<z1;j++)for(let i=x;i<x1;i++)cellTriangles(j,i,emit);
   const count=(mapped?written:land.length/7)-start;
   if(count)terrainRanges.push({start,count,
     center:[(xs[x]+xs[x1])*.5,(low+high)*.5,(zs[z]+zs[z1])*.5],
     half:[(xs[x1]-xs[x])*.5,(high-low)*.5,(zs[z1]-zs[z])*.5]});
 }
 const arcade=layout.theme==='tilt-arcade';
 const native=(arcade?null:nativeBridge?.nativeSceneryFor(nativeKit,nativeMap.layers,{...layout,bounds,tee,pin,augustaReference,animeArt},renderedGround,surface))??{
   geometry:{positions:new Float32Array(0),normals:new Float32Array(0),uv:new Float32Array(0),ranges:[]},
   buildingIds:new Set(),treeIds:new Set(),stats:{trees:[],buildings:[],yards:[],triangles:0,cliff:false}
 };
 const aesthetics=arcade?{built:[],foliage:[],flex:[],teeMarks:[],water:[]}:
   buildWorld({tri,quad,box,bar,at,fringe,groundHeight:renderedGround,lakes,replaced:native,augustaReference,waterlines,shoreFinish});
 // Layer curated-height clumps behind the cut edges, without adding mesh
 // to greens, fairways, paths or water. Heights and types vary by habitat.
 const venue=parade?buildParadeArt({hole:layout,ground:renderedGround,tri}):ragnarok?buildRagnarokArt({hole:layout,ground:renderedGround,tri}):ashfall?buildAshfallArt({hole:layout,ground:renderedGround,tri}):city?buildCityArt({hole:layout,ground:renderedGround,tri}):creativeTerrain?buildCreativeArt({tri,quad,box,hole:{...layout,bounds,tee,pin},ground:renderedGround,arenaPoster:Boolean(nativeMap.arenaPosterLayer)}):{shell:[],grounded:[],boards:[]};
 const brushRoute=layout.route??[tee,pin];
 const brushRegion=env?.code??(pebble?11:8);
 const brushLand=new Set(['rough','heavy','scrub','heath','wood','grassland']);
 const brushKind={leaf:MAT.leafCard,grass:MAT.grassCard,fescue:MAT.fescue,heather:MAT.heather,gorse:MAT.gorse};
 const brushAllowed=(x,z,r)=>[[x,z],[x-r,z-r],[x+r,z-r],[x-r,z+r],[x+r,z+r]].every(([u,v])=>
   (!skyVoid||(layout.voidDistance?.(u,v)??0)>1.9)&&brushLand.has(mapped?layout.mappedAt(u,v):surface(u,v)));
 for(const {x,z,a,w,h,tone,kind} of (arcade?[]:denseUnderstoryBeds(brushRoute,layout.number*941+brushRegion*3389,brushRegion,brushAllowed))){
   const y=renderedGround(x,z)-.028,mat=brushKind[kind];
   for(let j=0;j<2;j++){
     const angle=a+j*1.52,dx=Math.cos(angle)*w,dz=Math.sin(angle)*w,tilt=h*.13,H=h*(1-j*.14);
     const A=[x-dx,y,z-dz],B=[x+dx,y,z+dz],C=[x+dx+tilt,y+H,z+dz],D=[x-dx+tilt,y+H,z-dz];
     const t=tone*(1-j*.11);
     aesthetics.foliage.push(...A,0,1,t,mat,...B,1,1,t,mat,...C,1,0,t,mat,...A,0,1,t,mat,...C,1,0,t,mat,...D,0,0,t,mat);
   }
 }
 const courseSight=makeShotOccluders(aesthetics.foliage,aesthetics.built);
 const citySight=arcade?paradeStructureSweep(layout,renderedGround,.06):layout.cityBlocks?.length?cityBlockSweep(layout.cityBlocks,.06):null;
 const sightObstacles=citySight?{ray:(a,b)=>Boolean(citySight(a,b,.985)||courseSight.ray(a,b))}:courseSight;
 if(!arcade&&linksArt&&!celArt){
   // Scenic-only rough banks. Ground lies and the shot/camera collision
   // inputs above stay unchanged. Capped, batched cards, no extra pass.
   const roughOnly=(x,z)=>['rough','heavy'].includes(surface(x,z));
   const route=brushRoute.length>1?brushRoute:[tee,pin];
   let rng=layout.number*941+83117,placed=0;
   const rand=()=>((rng=(Math.imul(rng,1664525)+1013904223)|0)>>>0)/4294967296;
   for(let i=1;i<route.length&&placed<760;i++){
     const [a,b]=[route[i-1],route[i]],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
     if(length<.1)continue;
     const steps=Math.ceil(length/1.6);
     for(let k=0;k<steps&&placed<760;k++){
       const t=(k+rand())/steps,sway=.60+.40*Math.sin(t*56.+i);
       const cx=a[0]+t*dx,cz=a[1]+t*dz;
       for(const side of [-1,1]) for(let m=0;m<5;m++){
         const offset=side*(4+9*m+rand()*8.2);
         const x=cx+offset*dz/length,z=cz-offset*dx/length;
         const w=.30+rand()*.32,h=(.32+.58*rand())*sway;
         if(x<bounds[0]+1||x>bounds[1]-1||z<bounds[2]+1||z>bounds[3]-1||
            !roughOnly(x,z)||!roughOnly(x+w,z-w)||!roughOnly(x-w,z+w)||rand()>.42+sway*.37)continue;
         const y=renderedGround(x,z)-.024;
         if(!Number.isFinite(y)||pebble&&y<layout.seaLevel+.28)continue;
         const base=rand()*Math.PI,shade=.72+.31*rand(),mat=MAT.fescue;
         for(let j=0;j<2;j++){
           const angle=base+j*1.41,ex=Math.cos(angle)*w,ez=Math.sin(angle)*w,top=h*(1-j*.12);
           const A=[x-ex,y,z-ez],B=[x+ex,y,z+ez],C=[x+ex+h*.15,y+top,z+ez],D=[x-ex+h*.15,y+top,z-ez];
           aesthetics.foliage.push(...A,0,1,shade,mat,...B,1,1,shade,mat,...C,1,0,shade,mat,
             ...A,0,1,shade,mat,...C,1,0,shade,mat,...D,0,0,shade,mat);
         }
         placed++;
       }
     }
   }
 }
 // The new cards use procedural wind rather than per-tree ownership.
 const oldGroundCover=new Set([MAT.grassBlade,MAT.leafCard,MAT.grassCard,MAT.fescue,MAT.heather,MAT.gorse]);
 const covers=new Float32Array(aesthetics.foliage.length/7*4);
 covers.set(aesthetics.flex);
 // Pack plants into one VAO, with contiguous ranges for conservative culling.
 // Short tee/fairway strands are invisible at distance; retain the larger
 // silhouettes. The static shadow bake still receives the complete plant mesh.
 function partitionPlants(data,flex){
   const bins=new Map(),cell=34;
   for(let i=0;i<data.length;i+=21){
     const x=(data[i]+data[i+7]+data[i+14])/3,z=(data[i+2]+data[i+9]+data[i+16])/3,f=i/7*4;
     const detail=data[i+6]===MAT.grassBlade&&Math.max(flex[f+3],flex[f+7],flex[f+11])<.041;
     // The old isolated spikes are replaced by the locally tiled fine nap.
     if(detail&&['tee','fairway','green'].includes(surface(x,z)))continue;
     if(celPreview&&oldGroundCover.has(data[i+6])&&surface(x,z)==='heavy')continue;
     const key=Math.floor(x/cell)+':'+Math.floor(z/cell)+':'+Number(detail);
     let bin=bins.get(key);
     if(!bin){bin={offsets:[],lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],detail};bins.set(key,bin);}
     bin.offsets.push(i);
     for(let j=0;j<21;j+=7)for(let k=0;k<3;k++){
       const v=data[i+j+k];bin.lo[k]=Math.min(bin.lo[k],v);bin.hi[k]=Math.max(bin.hi[k],v);
     }
   }
   const packed=new Float32Array(data.length),normals=new Float32Array(flex.length),ranges=[];
   let cursor=0;
   for(const {offsets,lo,hi,detail} of bins.values()){
     ranges.push({start:cursor/7,count:offsets.length*3,center:lo.map((v,k)=>(v+hi[k])*.5),radius:Math.hypot(...sub(hi,lo))*.50+.32,detail});
     for(const i of offsets){
       const f=i/7*4,d=cursor/7*4;
       for(let j=0;j<21;j++)packed[cursor+j]=data[i+j];
       for(let j=0;j<12;j++)normals[d+j]=flex[f+j];
       if(detail){
         for(let j=0;j<12;j+=4)normals[d+j]=1;
         // Survey-painted foreground blades have fixed roots and no stored
         // bend weights. Give only the apex a small deflection by its rise.
         if(!(normals[d+3]||normals[d+7]||normals[d+11])){
           const bottom=Math.min(data[i+1],data[i+8]);
           normals[d+11]=Math.max(0,Math.min(.035,(data[i+15]-bottom)*.22));
         }
       }
       cursor+=21;
     }
   }
   return {packed:packed.subarray(0,cursor),normals:normals.subarray(0,cursor/7*4),ranges};
 }
 // Keep the shadow bake neutral and mip-stable. At the maximum sway
 // this is still within the camera/culling and filtered shadow margins.
 const treeFlex=tagTreeFlex(aesthetics.foliage,covers,aesthetics.flightTrees??[],renderedGround);
 const omitTree=aesthetics.omit?.tree??[];
 const plantTiles=layout.theme==='tilt-arcade'?{packed:[],normals:[],ranges:[]}:partitionPlants(filteredByRanges(aesthetics.foliage,omitTree),
   filteredByRanges(treeFlex,omitTree,4));
 const sea=[];
 if(coast){
   // Share the dense coastal vertices and extend offshore to the fog
   // horizon. The fragment program clips each triangle by its signed
   // distance, so the land blocks water even at low mapped tees.
   const wx=[-1430,-930,...xs,930,1430],wz=[-1190,-830,...zs,zs.at(-1)+360,zs.at(-1)+820];
   const y=layout.seaLevel;
   const waterPoint=(x,z,d)=>[x,y,z,d??layout.coastDistance(x,z)??180];
   const grid=wz.map((z,j)=>wx.map((x,i)=>waterPoint(x,z,points[j-2]?.[i-2]?.dist)));
   const wave=(a,b,c)=>{
     if(a[3]>0&&b[3]>0&&c[3]>0)return;
     for(const p of [a,b,c])sea.push(p[0],p[1],p[2],p[3],0,0,MAT.pacificOcean);
   };
   for(let j=1;j<wz.length;j++)for(let i=1;i<wx.length;i++){
     const a=grid[j-1][i-1],b=grid[j][i-1],c=grid[j][i],d=grid[j-1][i];
     wave(a,b,c);wave(a,c,d);
   }
 }else if(!mapped)for(let z=-1100;z<1375;z+=13){
   const b=shoreAt(z)-7,c=shoreAt(z+13)-7;
   const waterPoint=(u,v)=>[dir[0]*u+tangent[0]*v,-5.38,dir[1]*u+tangent[1]*v];
   quad(sea,[.29,.44,.49],15,waterPoint(b,z),waterPoint(b+980,z),waterPoint(c+980,z+13),waterPoint(c,z+13));
 }
 const hy=renderedGround(...pin),floorY=hy-.147;
 concentric(aesthetics.built,tri,pin[0],floorY,pin[1],CUP_RADIUS,[.065,.070,.062],MAT.paint);
 for(let i=0;i<32;i++){
   const rim=t=>{
     const x=pin[0]+Math.cos(t)*CUP_RADIUS,z=pin[1]+Math.sin(t)*CUP_RADIUS;
     return [x,renderedGround(x,z)+.0003,z];
   };
   const a=rim(i*Math.PI/16),b=rim((i+1)*Math.PI/16);
   const innerA=[a[0],a[1]-.014,a[2]],innerB=[b[0],b[1]-.014,b[2]];
   quad(aesthetics.built,[.57,.58,.52],MAT.paint,a,b,innerB,innerA);
   quad(aesthetics.built,[.23,.25,.21],MAT.paint,innerA,innerB,[b[0],floorY,b[2]],[a[0],floorY,a[2]]);
 }
 const centre=[(tee[0]+pin[0])*.5,3,(tee[1]+pin[1])*.5];
 const sm=sunMatrix(centre,Math.max(164,(pin[1]-tee[1])*.54+42),24,1120,solar);
 const tm=sunMatrix([tee[0],renderedGround(...tee),tee[1]],3.5,2,16,solar);
 const gm=lighting?sunMatrix([pin[0],renderedGround(...pin)+2,pin[1]],lighting.radius,10,234,solar):ident;
 const sand=(currentHole.bunkers??[]).slice(0,20).flatMap(a=>a.slice(0,4));
 const start=tee,end=pin;
 const flightObstacles=[...(aesthetics.flightTrees??[]),
   ...(parade?(layout.worldProps??[]).filter(p=>p.anchor!=='fixed').map(p=>({x:p.x,z:p.z,top:p.y+p.height,radius:Math.hypot(p.w,p.d)*.5})):[]),
   ...(ragnarok?layout.volcanicProps.map(p=>({x:p.x,z:p.z,top:p.y+p.height,radius:Math.hypot(p.w,p.d)*.5})):[]),
   ...((city||ashfall)?layout.cityBlocks.map(b=>({x:b.x,z:b.z,top:b.y+b.height,radius:Math.hypot(b.w,b.d)*.5})):[]),
   ...flightStructureVolumes(aesthetics.built,renderedGround,new Set([MAT.stone,MAT.roof,MAT.glass,MAT.metal]))];
 let flight;
 const flyover=progress=>{
   flight??=layout.route?
     makeSurveyFlyover(layout.route,renderedGround,layout.seaLevel,layout.flightLandmark,flightObstacles):
     makeOldCourseFlyover(start,end,renderedGround,layout.fairway,flightObstacles);
   return flight(progress);
 };
 const tuftMesh=celArt&&!animeArt?celTufts({tee,pin,height:renderedGround,lie:surface}):null;
 let structures=filteredByRanges(aesthetics.built,aesthetics.omit?.building??[]);
 if(aesthetics.bankShale?.length){
   const extended=new Float32Array(structures.length+aesthetics.bankShale.length);
   extended.set(structures);extended.set(aesthetics.bankShale,structures.length);
   structures=extended;
 }
 native.stats.shoreDetails=aesthetics.bankDetails??0;
 native.stats.courseFinish=finish?.family??null;
 native.stats.adjustedWaterSurfaces=waterlines.size+Number(Boolean(creek));
 return {staticMeshes:{
   celTufts:[tuftMesh?.positions??[],tuftMesh?.normals??[]],
   terrain:[land,landNormal],structures:[structures],venueShell:[venue.shell],venueVapor:[venue.waterVapor??[]],venueProps:[venue.grounded],venueBackdrop:[venue.backdrop??[]],
   native:[native.geometry.positions,native.geometry.normals,native.geometry.uv],teeMarks:[aesthetics.teeMarks],plants:[plantTiles.packed,plantTiles.normals],water:[aesthetics.water],sea:[sea]
 },cityLights:venue.lights??[],city,venueBoards:venue.boards,nativeRanges:native.geometry.ranges,nativeStats:native.stats,linksArt,celArt,augustaArt,augustaReference,animeArt,regionalFinish,tuftRanges:tuftMesh?.ranges??[],renderedGround,guardShot:gameplayCameraGuard(sightObstacles,renderedGround),flyover,ranges:plantTiles.ranges,terrainRanges,hy,sm,tm,gm,solar,lighting,monterey,sand,coastalProfile,env,botany,surveyedSand:env?.sand??[.867,.808,.715],shortTurf:turf,paint:paintTurf(layout)};
 }
 let hole=makeHoleGeometry();
 const flagMesh=makeFlagClothMesh(MAT.flag),flagWind={},pole=[];
 let previousFlagLift=-1;
 const geometry={
   flag:mesh(flagMesh.pos,gl.DYNAMIC_DRAW,flagMesh.normal),pole:mesh([],gl.DYNAMIC_DRAW),
   ...Object.fromEntries(Object.entries(hole.staticMeshes).map(([name,[positions,normals,artworkUV]])=>[name,mesh(positions,gl.STATIC_DRAW,normals,artworkUV)])),
   robot:mesh([],gl.DYNAMIC_DRAW,[]),bag:mesh([],gl.DYNAMIC_DRAW,[]),actors:mesh([],gl.DYNAMIC_DRAW),sandTrace:mesh([],gl.DYNAMIC_DRAW),
   backdrop:mesh([-1,-1,0,0,0,0,0,3,-1,0,0,0,0,0,-1,3,0,0,0,0,0]),
 };
 function shadowPass(t,v,g,extra){
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.fb);gl.viewport(0,0,t.size,t.size);
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
   gl.useProgram(depth);gl.uniformMatrix4fv(depthVP,false,v);
   gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1.1);
   for(const obj of g)draw(obj);
   extra?.draw(true);
   gl.disable(gl.POLYGON_OFFSET_FILL);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 }
 let bakeStaticShadow=true;

 const initialImages=[];
 const trackImage=()=>{let finish;initialImages.push(new Promise(resolve=>{finish=resolve;}));return finish;};
 addImage(gl,worldMaterials.turf,0,[110,110,110],false,null,trackImage);
 addImage(gl,linksTurf,14,[84,84,84],false,null,trackImage);
 addImage(gl,linksSky,15,[135,159,182],true,null,trackImage);
 addImage(gl,worldMaterials.rough,1,[119,119,119],false,null,trackImage);
 const stoneTexture=addImage(gl,worldMaterials.stone,2,[155,151,143],false,null,trackImage);
 let blenderArmor=null;
 if(document.querySelector('script[type="importmap"][data-native-3d]')){
   const armorReady=makeBlenderArmor(gl,{scene,depth,stoneTexture}).then(result=>{
     blenderArmor=result;canvas.dataset.robotRenderer='blender';
   }).catch(error=>{
     canvas.dataset.robotRenderer='procedural';console.warn('Blender robot asset could not load; kept original robot.',error);
   });
   initialImages.push(armorReady);
 }
 // The panorama decodes asynchronously. Avoid swapping its luma,
 // cloud shape and reflections into a running scene in one frame.
 let skyDecodedAt=Infinity;
 addImage(gl,worldMaterials.sky,3,[128,155,182],true,()=>{skyDecodedAt=performance.now();},trackImage);
 addImage(gl,worldMaterials.leaf,6,[51,63,29,0],true,()=>{bakeStaticShadow=true;},trackImage);
 addImage(gl,makeReedTexture(),8,[54,61,23,0],true);
 addImage(gl,makeTreeAtlas(),9,[54,61,23,0],true);
 for(const [unit,t] of [[4,stat],[5,dyn],[11,small],[12,fine],[13,plantDepth]]){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t.tex);}
 gl.useProgram(scene);
 ['turfMap','roughMap','stoneMap','skyMap','staticShadow','robotShadow','leafMap'].forEach((k,i)=>gl.uniform1i(loc[k],i));
 gl.uniform1i(loc.stableGround,Number(stableGraphics));
 gl.uniform1i(loc.coverShadow,13);gl.uniform1i(loc.teeShadow,11);gl.uniform1i(loc.greenShadow,12);gl.uniform1i(loc.treeMap,9);gl.uniform1i(loc.sourcePaint,10);gl.uniform1i(loc.detailTurfMap,14);uploadSurvey(hole.paint);
 gl.uniform1i(loc.linksSkyMap,15);
 gl.uniform1i(loc.reedMap,8);
 gl.uniform1i(loc.nativeArtwork,7);gl.uniform3fv(loc.nativeSward,nativeMap.swardLayers); // The edge resolver uses only TEXTURE_2D on this unit.
 gl.uniform3fv(loc.sun,sun);
 delete hole.staticMeshes;

 const ballMesh=mesh(ballSphere().flatMap(p=>[...p,.98,.98,.95,MAT.ball]));
 const sandTraces=makeSandTraces(surface);
 function drawTurfStrike({from,aim,age}){
   const [x,z]=from,h=hole.renderedGround(x,z),dx=aim[0]-x,dz=aim[1]-z,mag=Math.hypot(dx,dz)||1;
   const ux=dx/mag,uz=dz/mag;
   // Deterministic short-lived clippings: follow the club head, then fall under gravity.
   for(let i=0;i<24;i++){
     const a=((i*43+11)%97)/97,b=((i*61+23)%101)/101,c=((i*71+37)%103)/103;
     const t=age-i*.0021;if(t<0)continue;
     const forward=(.65+3.4*a)*t+.06,side=(b-.5)*t*2.35;
     const lift=.006+(1.05+2.25*c)*t-4.9*t*t;if(lift<0)continue;
     const p=[x+ux*forward+uz*side,h+lift,z+uz*forward-ux*side];
     const k=(.012+.027*b)*(1-t*.58),angle=i*1.1+t*(12+a*23);
     const ca=Math.cos(angle)*k,sa=Math.sin(angle)*k;
     const clr=i%3===0?[.31,.24,.14]:[.30+.13*b,.37+.12*a,.17];
     tri(misc,clr,MAT.paint,[p[0]-ca,p[1],p[2]-sa],[p[0]+ca,p[1]+sa*.49,p[2]+sa],[p[0]-sa*.55,p[1]+k*.61,p[2]+ca*.55]);
   }
 }

 const coverTiles=new Map(),shortTiles=new Map(),sampleGrassMotion=createGrassMotion();
 const visualCoverLie=(x,z)=>currentHole.voidDistance&&currentHole.voidDistance(x,z)<1.9?'out':surface(x,z);
 const roughQueue=makeRoughTileQueue(
   ()=>new Worker(new URL('./rough-tile-worker.mjs',import.meta.url),{type:'module'}),
   (x,z)=>{
    const survey=typeof currentHole.scenery==='function',arid=hole.env?.code===1;
    const classify=arid?(x,z)=>decorationLie(surface(x,z),currentHole.mappedAt(x,z),true):visualCoverLie;
    // Keep abandoned worker environments responsive on the drawing thread.
    return roughTile(x,z,classify,hole.renderedGround,survey?(arid?22:25):30,hole.botany,4,celPreview,roughPreview);
   },(globalThis.navigator?.hardwareConcurrency??2)>=8?2:1
 );
 const shortQueue=makeRoughTileQueue(
   ()=>new Worker(new URL('./rough-tile-worker.mjs',import.meta.url),{type:'module'}),
   (x,z)=>{
    const classify=hole.env?.code===1?(px,pz)=>decorationLie(surface(px,pz),currentHole.mappedAt(px,pz),true):visualCoverLie;
    return shortTurfTile(x,z,classify,hole.renderedGround,hole.animeArt,roughPreview);
   },1
 );
 function resetRoughQueue(){
  const survey=typeof currentHole.scenery==='function',arid=hole.env?.code===1;
  roughQueue.setHole({course:currentHole.courseId,hole:currentHole.number,density:survey?(arid?22:25):30,arid,heavyArt:celPreview,roughPreview},hole.renderedGround);
  shortQueue.setHole({course:currentHole.courseId,hole:currentHole.number,short:true,anime:hole.animeArt,roughPreview,rootSink:SHORT_SINK},hole.renderedGround);
 }
 resetRoughQueue();
 function releaseCover(tile){
   if(!tile.count)return;
   for(const vao of [tile.vao,tile.extraVao,tile.heavyVao,tile.stoneVao])if(vao)gl.deleteVertexArray(vao);
   gl.deleteBuffer(tile.buffer);
 }
 function clearCover(){
   for(const tile of coverTiles.values())releaseCover(tile);
   coverTiles.clear();
   for(const tile of shortTiles.values())releaseCover(tile);
   shortTiles.clear();
 }
 function prepareCover({eye,motion,horizontal,half,r,u,k,renderedGround}){
   const cell=roughTileSize,above=eye[1]-renderedGround(eye[0],eye[2]);
   const survey=typeof currentHole.scenery==='function',airborne=coverAltitude(above,survey);
   if(airborne<=0)return [];
   // Keep the entire animation/opacity fade band through tile boundaries.
   const xi=Math.floor(eye[0]/cell),zi=Math.floor(eye[2]/cell),r0=Math.ceil(49/cell)+1,tileReach=cell*.72;
   const visible=[];
   for(let z=zi-r0;z<=zi+r0;z++)for(let x=xi-r0;x<=xi+r0;x++){
     const px=(x+.5)*cell,pz=(z+.5)*cell;
     if(px<bounds[0]-tileReach||px>bounds[1]+tileReach||pz<bounds[2]-tileReach||pz>bounds[3]+tileReach)continue;
     if((px-eye[0])**2+(pz-eye[2])**2>(49+tileReach)**2)continue;
     const d=[px-eye[0],renderedGround(px,pz)+.25-eye[1],pz-eye[2]],f=-dot(d,k),distance=Math.hypot(...d);
     if(distance>49+tileReach||f+tileReach<=0||Math.abs(dot(d,r))>f*horizontal+tileReach*Math.hypot(1,horizontal)||
        Math.abs(dot(d,u))>f*half+tileReach*Math.hypot(1,half))continue;
     visible.push({x,z,px,pz,distance});
   }
   visible.sort((a,b)=>a.distance-b.distance);
   roughQueue.retain(visible);
   let budget=2,requested=0;
   const drawables=[];
   for(const p of visible){
     const key=p.x+':'+p.z;
     let item=coverTiles.get(key);
     if(!item&&!roughQueue.peek(p.x,p.z)&&requested<8&&roughQueue.request(p.x,p.z))requested++;
     if(!item&&budget>0&&roughQueue.peek(p.x,p.z)){
       const {data,plants,base,heavy,stones}=packCover(roughQueue.take(p.x,p.z)),count=plants+heavy+stones;
       budget--;
       // Solid rocks use the physics surface in both online and offline
       // play; decorative plants still follow the rendered terrain mesh.
       for(let i=(plants+heavy)*6;i<data.length;i+=6)if(data[i+3]>=SOLID_STONE_MIN||data[i+4]>=1)
         data[i+1]=height(data[i],data[i+2])-.009;
       let vao,extraVao,heavyVao,stoneVao,buffer;
       if(count){
         buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
         gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
         const makeVao=offset=>{
           const v=gl.createVertexArray();gl.bindVertexArray(v);
           for(let i=0;i<2;i++){
             gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,offset+i*12);
             gl.vertexAttribDivisor(i,1);
           }
           return v;
         };
         if(base)vao=makeVao(0);
         if(plants>base)extraVao=makeVao(base*24);
         if(heavy)heavyVao=makeVao(plants*24);
         if(stones)stoneVao=makeVao((plants+heavy)*24);
       }
       item={vao,extraVao,heavyVao,stoneVao,buffer,count,plants,base,heavy,stones,born:motion.time};
       coverTiles.set(key,item);
     }
     if(item){coverTiles.delete(key);coverTiles.set(key,item);}
     if(!item?.count)continue;
     const growth=airborne*coverBirth(motion.time-item.born),detail=coverDetail(p.distance);
     if(growth>0)drawables.push({...p,item,growth,detail,steps:p.distance<21?CLOSE_STEM:SIMPLE_STEM,
       extra:p.distance<34+tileReach,showStones:p.distance<38+tileReach});
   }
   while(coverTiles.size>112){
     const key=coverTiles.keys().next().value;
     releaseCover(coverTiles.get(key));coverTiles.delete(key);
   }
   return drawables;
 }
 function prepareShort({eye,motion,horizontal,half,r,u,k,renderedGround}){
   const cell=SHORT_TILE,margin=cell*.72,radius=SHORT_REACH+margin;
   if(eye[1]-renderedGround(eye[0],eye[2])>=SHORT_REACH){shortQueue.retain([]);return [];}
   const xi=Math.floor(eye[0]/cell),zi=Math.floor(eye[2]/cell),band=Math.ceil(radius/cell)+1,visible=[];
   for(let z=zi-band;z<=zi+band;z++)for(let x=xi-band;x<=xi+band;x++){
     const px=(x+.5)*cell,pz=(z+.5)*cell;
     if(px<bounds[0]-margin||px>bounds[1]+margin||pz<bounds[2]-margin||pz>bounds[3]+margin)continue;
     if((px-eye[0])**2+(pz-eye[2])**2>radius*radius)continue;
     const d=[px-eye[0],renderedGround(px,pz)-eye[1],pz-eye[2]],f=-dot(d,k),distance=Math.hypot(...d);
     if(distance>radius||f+margin<=0||Math.abs(dot(d,r))>f*horizontal+margin*Math.hypot(1,horizontal)||
        Math.abs(dot(d,u))>f*half+margin*Math.hypot(1,half))continue;
     visible.push({x,z,distance});
   }
   visible.sort((a,b)=>a.distance-b.distance);shortQueue.retain(visible);
   let budget=2,asked=0;
   const drawables=[];
   for(const p of visible){
     const key=p.x+':'+p.z;let item=shortTiles.get(key);
     if(!item&&!shortQueue.peek(p.x,p.z)&&asked<6&&shortQueue.request(p.x,p.z))asked++;
     if(!item&&budget>0&&shortQueue.peek(p.x,p.z)){
       const data=shortQueue.take(p.x,p.z),count=data.length/6;budget--;
       let buffer,vao;
       if(count){
         buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
         vao=gl.createVertexArray();gl.bindVertexArray(vao);
         for(let i=0;i<2;i++){
           gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
           gl.vertexAttribDivisor(i,1);
         }
       }
       item={buffer,vao,count,born:motion.time,short:true};
     }
     if(item){
       shortTiles.delete(key);shortTiles.set(key,item);
       if(item.count){
         const growth=coverBirth(motion.time-item.born);
         if(growth>0)drawables.push({item,growth});
       }
     }
   }
   while(shortTiles.size>100){
     const key=shortTiles.keys().next().value;
     releaseCover(shortTiles.get(key));shortTiles.delete(key);
   }
   return drawables;
 }
 function coverGeometry(drawables,uniforms,{vp,eye,near,motion},depthOnly=false){
   gl.uniformMatrix4fv(uniforms.vp,false,vp);
   gl.uniform1f(uniforms.roughPreview,Number(roughPreview));
   gl.uniform3fv(uniforms.eye,eye);gl.uniform3fv(uniforms.nearBall,near);
   gl.uniform2f(uniforms.plantWind,motion.windX,motion.windZ);
   gl.uniform4fv(uniforms.plantPhase,motion.phase);
   for(const {item,growth,detail,steps,extra,showStones,distance} of drawables){
     gl.uniform1f(uniforms.growth,growth);
     if(item.short){
       gl.bindVertexArray(item.vao);
       gl.drawArraysInstanced(gl.TRIANGLES,0,SIMPLE_STEM*SHORT_BLADES,item.count);
       continue;
     }
     gl.uniform1i(uniforms.bladeSteps,steps);
     if(item.base&&!hole.celArt){
       gl.uniform1f(uniforms.detailFade,detail);
       gl.bindVertexArray(item.vao);
       gl.drawArraysInstanced(gl.TRIANGLES,0,steps*(!depthOnly&&detail>0?7:3),item.base);
     }
     if(item.extraVao&&extra&&!hole.celArt){
       gl.bindVertexArray(item.extraVao);
       gl.drawArraysInstanced(gl.TRIANGLES,0,steps*3,item.plants-item.base);
     }
     if(item.heavyVao){
       const segments=distance<18&&!depthOnly?45:15;
       gl.uniform1i(uniforms.bladeSteps,segments);
       gl.bindVertexArray(item.heavyVao);
       gl.drawArraysInstanced(gl.TRIANGLES,0,segments*3,item.heavy);
     }
     if(item.stoneVao&&showStones){
       gl.bindVertexArray(item.stoneVao);
       gl.drawArraysInstanced(gl.TRIANGLES,0,STONE_VERTEX_COUNT,item.stones);
     }
   }
 }
 function shadowCover(drawables,args,renderedGround,look){
   const {eye}=args,alt=eye[1]-renderedGround(eye[0],eye[2]);
   const strength=1-clamp((alt-4)/6,0,1);
   if(strength<=0||!drawables.length)return [ident,0];
   const dx=look[0]-eye[0],dz=look[2]-eye[2],d=Math.hypot(dx,dz)||1;
   const snap=n=>Math.round(n*10)*.10;
   const x=snap(eye[0]+dx/d*3.1),z=snap(eye[2]+dz/d*3.1);
   const edge=COVER_SHADOW_RANGE+3+roughTileSize*.5;
   const cast=drawables.filter(p=>Math.abs(p.px-x)<edge&&Math.abs(p.pz-z)<edge);
   if(!cast.length)return [ident,0];
   const light=sunMatrix([x,renderedGround(x,z)+.35,z],COVER_SHADOW_RANGE,1,39,hole.solar);
   gl.bindFramebuffer(gl.FRAMEBUFFER,plantDepth.fb);
   gl.viewport(0,0,COVER_SHADOW_SIZE,COVER_SHADOW_SIZE);
   gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
   gl.useProgram(coverDepthProgram);
   gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(.55,1);
   coverGeometry(cast,depthCoverLoc,{...args,vp:light},true);
   gl.disable(gl.POLYGON_OFFSET_FILL);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   return [light,strength];
 }
 function drawCover(drawables,args,{wet,rain,sm,rm,hasRobot}){
   if(!drawables.length)return;
   gl.useProgram(cover);
   gl.uniform1f(coverLoc.venueFrost,Number(currentHole.theme==='polar'));
   gl.uniform1f(coverLoc.wet,wet);gl.uniform1f(coverLoc.rain,rain);
   gl.uniform3fv(coverLoc.nativeHerb,hole.botany.leaf);
   gl.uniform3fv(coverLoc.nativeSeed,hole.botany.bloom);
   gl.uniform3fv(coverLoc.nativeStone,hole.botany.gravel);
   gl.uniform3fv(coverLoc.nativeTurf,hole.shortTurf);gl.uniform2fv(coverLoc.cupCentre,pin);
   gl.uniform3fv(coverLoc.coverSun,hole.solar);
   gl.uniformMatrix4fv(coverLoc.greenLight,false,hole.gm);
   gl.uniform1f(coverLoc.refLighting,Number(Boolean(hole.lighting)));
   gl.uniform1f(coverLoc.animeCover,Number(hole.animeArt));
   gl.uniformMatrix4fv(coverLoc.teeLight,false,hole.tm);
   gl.uniform3f(coverLoc.teeShade,...tee,geometry.teeMarks.count?1:0);
   gl.uniformMatrix4fv(coverLoc.staticLight,false,sm);gl.uniformMatrix4fv(coverLoc.robotLight,false,rm);
   gl.uniform1f(coverLoc.robotShadowOn,hasRobot?1:0);gl.uniform1f(coverLoc.aa,plantAA?1:0);
   coverGeometry(drawables,coverLoc,args);
   gl.useProgram(scene);
 }

 let lastShadowRobot=null,lastShadowProgress=NaN,lastShadowKind='',lastShadowPose=null,lastBagKey=null,rm=ident;
 let swingFitKey=null,swingFit=null;
 const soleShadows=new Float32Array(8);
 const soleContact=(point,i)=>{
   const [x,y,z]=point;
   soleShadows.set([x,z,.22,1-clamp((y-hole.renderedGround(x,z)-.057)/.16,0,1)],i*4);
 };
 function setCourse(){
   swingFitKey=null;swingFit=null;
   const next=makeHoleGeometry();
   for(const [name,[positions,normals,artworkUV]] of Object.entries(next.staticMeshes)){
     const obj=geometry[name];
     gl.bindBuffer(gl.ARRAY_BUFFER,obj.buffer);
     gl.bufferData(gl.ARRAY_BUFFER,positions instanceof Float32Array?positions:new Float32Array(positions),gl.STATIC_DRAW);
     if(normals){
       gl.bindBuffer(gl.ARRAY_BUFFER,obj.normalBuffer);
       gl.bufferData(gl.ARRAY_BUFFER,normals instanceof Float32Array?normals:new Float32Array(normals),gl.STATIC_DRAW);
     }
     if(artworkUV){
       gl.bindBuffer(gl.ARRAY_BUFFER,obj.artworkBuffer);
       gl.bufferData(gl.ARRAY_BUFFER,artworkUV,gl.STATIC_DRAW);
     }
     obj.count=positions.length/7;
   }
   delete next.staticMeshes;
   shotProjection=null;
   clearCover();uploadSurvey(next.paint);
   sandTraces.reset();geometry.sandTrace.count=0;
   hole=next;
   publishSceneryStats();
   resetRoughQueue();bakeStaticShadow=true;lastShadowRobot=null;previousFlagLift=-1;lastBagKey=null;
 }
 function publishSceneryStats(){
   const stats=hole.nativeStats;
   canvas.dataset.roughPreview=String(roughPreview);
   canvas.dataset.farTurf=String(farTurfPreview);
   canvas.dataset.style=hole.animeArt?'anime':hole.celArt?'cel':'native';
   canvas.dataset.celTufts=String(geometry.celTufts.count/3);
   canvas.dataset.sceneryMode=(stats.triangles||geometry.venueProps.count||geometry.venueShell.count)?'blender':'native-fallback';
   canvas.dataset.creativeVenue=paradeCourse(currentHole.theme)?currentHole.theme:currentHole.theme==='ragnarok'?'ragnarok':currentHole.theme==='ashfall'?'ashfall':hole.city?'lantern-city':currentHole.shell?'hangar':currentHole.theme==='polar'?'polar':currentHole.theme==='desert-canyon'?'desert-canyon':'';
   if(paradeCourse(currentHole.theme))canvas.dataset.paradeMeshTriangles=String((geometry.venueShell.count+geometry.venueVapor.count+geometry.venueProps.count+geometry.venueBackdrop.count)/3);
   else delete canvas.dataset.paradeMeshTriangles;
   if(currentHole.theme==='ragnarok')canvas.dataset.ragnarokMeshTriangles=String((geometry.venueShell.count+geometry.venueProps.count)/3);
   else delete canvas.dataset.ragnarokMeshTriangles;
   if(currentHole.theme==='ashfall')canvas.dataset.ashfallMeshTriangles=String((geometry.venueShell.count+geometry.venueProps.count)/3);
   else delete canvas.dataset.ashfallMeshTriangles;
   if(hole.city){
     canvas.dataset.cityLamps=String(hole.cityLights.length);
     canvas.dataset.cityMeshTriangles=String((geometry.venueShell.count+geometry.venueProps.count)/3);
   }else{delete canvas.dataset.cityLamps;delete canvas.dataset.cityMeshTriangles;}
   canvas.dataset.blenderTrees=stats.trees.map(t=>t.id).join(',');
   canvas.dataset.blenderBuildings=stats.buildings.map(b=>b.id).join(',');
   canvas.dataset.blenderYard=stats.yards.map(p=>p.kind).join(',');
   canvas.dataset.blenderCliff=String(stats.cliff);
   canvas.dataset.blenderSward=String(nativeMap.swardLayers[0]>0);
 }
 function prepareStaticShadows(){
   if(!bakeStaticShadow)return;
   const casters=[geometry.structures,geometry.plants,geometry.native];
   if(currentHole.theme==='desert-canyon')casters.push(geometry.venueProps);
   if(hole.city||currentHole.theme==='ashfall')casters.push(geometry.venueShell);
   if(currentHole.theme==='ashfall'||currentHole.theme==='ragnarok'||paradeCourse(currentHole.theme))casters.push(geometry.venueProps);
   shadowPass(stat,hole.sm,casters);
   if(hole.lighting)shadowPass(fine,hole.gm,casters);
   if(geometry.teeMarks.count)shadowPass(small,hole.tm,[geometry.teeMarks]);
   bakeStaticShadow=false;
 }
 function render({eye,look,ball,rotation=STILL_BALL,robot,aim,turfStrike,wet=0,rain=Math.max(0,(wet-.58)/.42),wind=0,windX=wind,windZ=0,clock=0,parts,fly=false,swingProgress=0,swingClub='full',swingAnimation,selectedClub,bagClubs,pickupProgress=null,hideBag=false,sandTrail=null,peerBalls=[],phase='plan',planningIdle=false,idleTime=0,flagLift=0}){
   const [w,h]=sceneResolution(canvas.clientWidth,canvas.clientHeight,devicePixelRatio,clock,phase);
   if(w<1||h<1)return;
   const ballY=!fly&&ball?displayedBallHeight(ball,height,hole.renderedGround,ball.groundWeight):0;
   if(!fly&&ball&&robot){
     const subjects=shotProtectionTargets([ball.x,ballY,ball.z],robot,aim,hole.renderedGround,phase,pickupProgress);
     eye=hole.guardShot(eye,subjects,clock);
   }
   if(currentHole.shell)eye=confineIndoorCamera(eye,currentHole);
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
   const {renderedGround,hy,sm,ranges,sand,coastalProfile,surveyedSand,env}=hole;
   prepareStaticShadows();
   const {v,k,r,u}=lookAxes(eye,look,true), half=Math.tan(.82*.5),q=1/half,n=.16,g=1340;
   const p=[q*h/w,0,0,0,0,q,0,0,0,0,(g+n)/(n-g),-1,0,0,2*g*n/(n-g),0];
   const horizontal=half*w/h,vp=mul(p,v);
   shotProjection=vp;
   const planes=terrainClipPlanes(k,r,u,horizontal,half);
   // Keep the entire local shadow volume, not just the visible character.
   // During ball follow, both can safely be skipped once behind the camera.
   const renderRig=!fly&&(phase!=='flight'||terrainTileVisible(
     {center:[robot[0],height(...robot)+.9,robot[1]],half:RIG_SHADOW_HALF},eye,planes));
   misc.length=0;
   let flagVisible=false;
   // Cloth and pole share the lift, so the cup is clear before the ball
   // gets there. The cup and its physics remain completely independent.
   if(flagLift<1){
     const x=pin[0]+.28*flagLift*flagLift,y=hy+1.4*flagLift,z=pin[1];
     stepFlagWind(flagWind,windX,windZ,clock);
     flagVisible=terrainTileVisible({center:[x,y+1.23,z],half:[1.6,1.5,1.6]},eye,planes);
     if(flagVisible&&previousFlagLift!==flagLift){
       pole.length=0;
       box(pole,x,y+1.07,z,.020,2.14,.020,[.79,.766,.628],MAT.paint);
       upload(geometry.pole,pole);previousFlagLift=flagLift;
     }
     if(flagVisible){
       flagMesh.update({...flagWind,x,y:y+2.10,z},hole.linksArt?[.73,.124,.091]:currentHole.hasBurn?[.64,.225,.155]:[.91,.88,.79]);
       gl.bindBuffer(gl.ARRAY_BUFFER,geometry.flag.buffer);
       gl.bufferSubData(gl.ARRAY_BUFFER,0,flagMesh.pos);
       gl.bindBuffer(gl.ARRAY_BUFFER,geometry.flag.normalBuffer);
       gl.bufferSubData(gl.ARRAY_BUFFER,0,flagMesh.normal);
     }
   }

   if(renderRig){
     // The robot and club cast a real moving silhouette during the swing.
     const active=phase==='swing'||phase==='flight';
     const fitKey=active&&selectedClub?JSON.stringify([robot,aim,swingClub,swingAnimation,selectedClub.id??selectedClub.name]):null;
     if(fitKey!==swingFitKey){
       swingFitKey=fitKey;
       swingFit=fitKey?fitSwingClub({robot,aim,swingClub,swingAnimation,selectedClub,groundHeight:renderedGround,
         ballCentreY:renderedGround(...robot)+PHYSICAL_BALL_RADIUS}):null;
     }
     const gear=bagClubs?.map(c=>c.id??c.name);
     const stamp=JSON.stringify([robot,aim,parts,swingClub,swingAnimation,selectedClub?.id??selectedClub?.name,gear,pickupProgress,hideBag,phase,windX,windZ,planningIdle?idleTime:null]);
     if(!lastShadowRobot||stamp!==lastShadowPose||lastShadowProgress!==swingProgress||lastShadowKind!==swingClub){
       agent.count=0;soleShadows.fill(0);
       const bagDraw=(slot,make)=>{
         const key=JSON.stringify([robot,gear,slot]);
         if(key===lastBagKey)return;
         parkedBag.count=0;
         make(parkedBag);
         uploadRig(geometry.bag,parkedBag);
         lastBagKey=key;
       };
       if(!selectedClub||hideBag){geometry.bag.count=0;lastBagKey=null;}
       drawRobot(agent,{robot,aim,parts,armorPreview:hole.linksArt,anime:hole.animeArt,swingProgress,swingClub,swingAnimation,selectedClub,bagClubs,pickupProgress,hideBag,phase,planningIdle,idleTime,ball,clock,windX,windZ,groundHeight:renderedGround,swingFit},
         {...characterArt,bagDraw,soleContact:hole.linksArt?soleContact:null,blenderArmor:blenderArmor?.update});
       uploadRig(geometry.robot,agent);
       rm=sunMatrix([robot[0],height(...robot)+.9,robot[1]],7,3,38,hole.solar);
       shadowPass(dyn,rm,geometry.bag.count?[geometry.robot,geometry.bag]:[geometry.robot],blenderArmor);
       lastShadowRobot=robot;lastShadowPose=stamp;lastShadowProgress=swingProgress;lastShadowKind=swingClub;
     }

   }else lastShadowRobot=null;

   if(turfStrike)drawTurfStrike(turfStrike);
   if(sandTraces.advance(sandTrail))upload(geometry.sandTrace,sandTraceMesh(sandTraces.marks,renderedGround));
   const motion=sampleGrassMotion(clock,windX,windZ);
   const near=!fly&&ball?[ball.x,ball.z,1-clamp((ball.y-height(ball.x,ball.z))/.55,0,1)]:[0,0,0];
   const coverArgs={eye,near,vp,motion};
   const coverView={eye,motion,horizontal,half,r,u,k,renderedGround};
   const coverToDraw=currentHole.theme==='tilt-arcade'?[]:prepareCover(coverView);
   const shortToDraw=currentHole.theme==='tilt-arcade'||hole.celArt&&!hole.animeArt?[]:prepareShort(coverView);
   const [coverLight,coverStrength]=stableGraphics?[ident,0]:shadowCover(coverToDraw,coverArgs,renderedGround,look);

   gl.viewport(0,0,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);
   gl.useProgram(scene);
   gl.uniform3fv(loc.sun,hole.solar);
   gl.uniformMatrix4fv(loc.coverLight,false,coverLight);gl.uniform1f(loc.coverShadowOn,coverStrength);
   gl.uniform1f(loc.monterey,Number(hole.monterey));
   gl.uniform1f(loc.refLighting,Number(Boolean(hole.lighting)));
   gl.uniform1f(loc.linksArt,Number(hole.linksArt));
   gl.uniform1f(loc.celArt,Number(hole.celArt));
   gl.uniform1f(loc.vegetationPreview,Number(celPreview));
   gl.uniform1f(loc.farTurfPreview,Number(farTurfPreview));
   gl.uniform1f(loc.augustaArt,Number(hole.augustaArt));
   gl.uniform1f(loc.augustaReference,Number(hole.augustaReference));
   gl.uniform1f(loc.animeArt,Number(hole.animeArt));
   const finish=hole.regionalFinish;
   gl.uniform3f(loc.courseArt,finish?.sky??0,finish?.mow??0,finish?.skyOffset??0);
   if(finish){gl.uniform3fv(loc.finishWater,finish.water);gl.uniform3fv(loc.finishEdge,finish.edge);}
   gl.uniform4fv(loc['soleShadows[0]'],soleShadows);
   if(hole.lighting){
     gl.uniformMatrix4fv(loc.greenLight,false,hole.gm);
     gl.uniform3fv(loc.refSky,hole.lighting.sky);
     gl.uniform3fv(loc.refBounce,hole.lighting.bounce);
     gl.uniform3fv(loc.refDirect,hole.lighting.direct);
   }
   gl.uniformMatrix4fv(loc.teeLight,false,hole.tm);
   gl.uniform3f(loc.teeShade,...tee,geometry.teeMarks.count?1:0);
   gl.uniformMatrix4fv(loc.staticLight,false,sm);
   gl.uniform1f(loc.legacyPath,typeof currentHole.scenery==='function'?99:currentHole.number-1);
   gl.uniform1i(loc.sandCount,sand.length/4);
   if(sand.length)gl.uniform4fv(loc['sandBeds[0]'],sand);
   gl.uniform3fv(loc.roadProfile,currentHole.road??[0,0,0]);
   gl.uniform3fv(loc.waterProfile,currentHole.water??[0,0,0]);
   gl.uniform4fv(loc.coastalProfile,coastalProfile);
   gl.uniform4fv(loc.paintBounds,hole.paint?.bounds??[0,0,1,1]);
   gl.uniform1i(loc.landscapeCode,hole.city?17:env?.code??0);
   if(currentHole.theme==='tilt-arcade')gl.uniform3fv(loc.arcadePalette,[
     [.15,.88,.92],[.79,.31,1.],[1.,.51,.19],[.48,.32,.99],[.20,1.,.64],[1.,.24,.62]
   ][Math.floor((currentHole.number-1)/3)]);
   if(hole.city||currentHole.theme==='ragnarok'||currentHole.theme==='mycelium-deep'){
     const lamps=cityLightsFor(hole.cityLights,eye,ball?[ball.x,0,ball.z]:look,hole.city?16:12);
     gl.uniform1i(loc.cityLightCount,lamps.length/4);
     if(lamps.length)gl.uniform4fv(loc['cityLamps[0]'],lamps);
   }else gl.uniform1i(loc.cityLightCount,0);gl.uniform3fv(loc.surveyedSand,surveyedSand);gl.uniform3fv(loc.shortTurf,hole.shortTurf);
   gl.uniform3fv(loc.roughEarth,hole.botany.gravel);
   gl.uniform1f(loc.wet,wet);gl.uniform1f(loc.rain,rain);gl.uniform2f(loc.windWorld,windX,windZ);
   gl.uniform1f(loc.skyPhotoMix,visualReveal(clock,skyDecodedAt,1200));
   gl.uniform2f(loc.plantWind,motion.windX,motion.windZ);gl.uniform4fv(loc.plantPhase,motion.phase);
   gl.uniform1f(loc.plantAA,Number(plantAA));gl.uniform1f(loc.elapsed,clock/1000);gl.uniform2f(loc.size,w,h);
   gl.uniform3fv(loc.eye,eye);
   gl.uniform2fv(loc.cupCentre,pin);
   if(hole.lighting)gl.uniform4f(loc.poleShade,pin[0]+.28*flagLift*flagLift,pin[1],hy+1.4*flagLift,flagLift<1?1:0);
   gl.uniform1f(loc.robotShadowOn,renderRig&&lastShadowRobot?1:0);gl.uniformMatrix4fv(loc.robotLight,false,rm);
   gl.uniform3fv(loc.rightDir,r);gl.uniform3fv(loc.upDir,u);gl.uniform3fv(loc.forwardDir,k.map(x=>-x));
   gl.uniform2f(loc.rayScale,half*w/h,half);
   gl.disable(gl.DEPTH_TEST);gl.uniform1f(loc.skyPass,1);gl.uniformMatrix4fv(loc.vp,false,ident);draw(geometry.backdrop);
   gl.frontFace(gl.CW); // The course view reflects X; keep front-facing shading unchanged.
   gl.enable(gl.DEPTH_TEST);gl.uniform1f(loc.skyPass,0);gl.uniformMatrix4fv(loc.vp,false,vp);
   if(!fly&&ball){
     // Actual size everywhere, including at the cup and in the chase view.
     const radius=PHYSICAL_BALL_RADIUS;
     const lift=ball.y-height(ball.x,ball.z)-MOTION_BALL_RADIUS;
     const air=Math.max(0,lift);
     gl.uniform4f(loc.golfBall,ball.x,ballY,ball.z,radius);
     gl.uniform4fv(loc.golfBallRotation,rotation);
     gl.uniform4f(loc.golfBallShadow,ball.x-hole.solar[0]*(.025+air),ball.z-hole.solar[2]*(.025+air),
       radius*1.52+.28*air,Math.max(0,.52-.69*air));
   }else gl.uniform4f(loc.golfBallShadow,0,0,1,0);
   // Static geometry is contiguous per terrain tile. Cull with the
   // exact AABB support against camera planes; do not lower resolution or
   // remove the source ground behind greens, water or moving cameras.
   gl.bindVertexArray(geometry.terrain.vao);
   let submitted=0;
   for(const tile of hole.terrainRanges){
     if(!terrainTileVisible(tile,eye,planes))continue;
     gl.drawArrays(gl.TRIANGLES,tile.start,tile.count);submitted+=tile.count;
   }
   render.terrainStats={submitted,total:geometry.terrain.count,tiles:hole.terrainRanges.length};
   if(geometry.sandTrace.count){
     gl.enable(gl.BLEND);gl.blendFunc(gl.ZERO,gl.SRC_COLOR);gl.depthMask(false);
     draw(geometry.sandTrace);
     gl.depthMask(true);gl.disable(gl.BLEND);
   }
   if(hole.tuftRanges.length){
     gl.bindVertexArray(geometry.celTufts.vao);
     let triangles=0;
     for(const tile of hole.tuftRanges){
       if(!terrainTileVisible(tile,eye,planes)||Math.hypot(...sub(tile.center,eye))-Math.hypot(...tile.half)>58)continue;
       gl.drawArrays(gl.TRIANGLES,tile.start,tile.count);
       triangles+=tile.count/3;
     }
     render.tuftStats=triangles;
   }
   draw(geometry.structures);
   if(geometry.venueBackdrop.count)draw(geometry.venueBackdrop);
   if(geometry.venueShell.count)draw(geometry.venueShell);
   if(geometry.venueProps.count)draw(geometry.venueProps);
   if(geometry.native.count){
     gl.bindVertexArray(geometry.native.vao);
     for(const tile of hole.nativeRanges)if(terrainTileVisible(tile,eye,planes))gl.drawArrays(gl.TRIANGLES,tile.start,tile.count);
   }
   if(geometry.teeMarks.count)draw(geometry.teeMarks);
   if(plantAA)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
   gl.bindVertexArray(geometry.plants.vao);
   const planeX=Math.hypot(1,horizontal),planeY=Math.hypot(1,half);
   for(const tile of ranges){
     const d=sub(tile.center,eye),forward=-dot(d,k),reach=tile.radius;
     if(forward+reach<=0||Math.abs(dot(d,r))>forward*horizontal+reach*planeX||
        Math.abs(dot(d,u))>forward*half+reach*planeY||(tile.detail&&Math.hypot(...d)-reach>66))continue;
     gl.drawArrays(gl.TRIANGLES,tile.start,tile.count);
   }
   drawCover(shortToDraw.concat(coverToDraw),coverArgs,{wet,rain,sm,rm,hasRobot:renderRig&&lastShadowRobot});
   if(plantAA)gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
   draw(geometry.water);draw(geometry.sea);
   if(!fly){
     if(renderRig){
       if(geometry.bag.count)draw(geometry.bag);
       draw(geometry.robot);blenderArmor?.draw(false);
     }
     if(ball){gl.uniform3f(loc.golfBallTint,1,1,1);draw(ballMesh);}
     const painted=[];
     if(ball)painted.push([ball.x,ball.z]);
     for(const {ball:[x,z],number} of peerBalls){
       if(painted.some(([px,pz])=>Math.hypot(x-px,z-pz)<PHYSICAL_BALL_RADIUS*1.25))continue;
       painted.push([x,z]);
       const y=renderedGround(x,z),tone=peerBallTint(number);
       gl.uniform4f(loc.golfBall,x,y+PHYSICAL_BALL_RADIUS,z,PHYSICAL_BALL_RADIUS);
       gl.uniform4fv(loc.golfBallRotation,STILL_BALL);
       gl.uniform3fv(loc.golfBallTint,tone);draw(ballMesh);
       // Flight/green camera distances can make a regulation ball tiny.
       // Give a peer a small grounded ring, without enlarging the ball.
       if(Math.hypot(eye[0]-x,eye[2]-z)<45){
         const ring=(r,k)=>{
           const a=k*Math.PI/10,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r;
           return [px,renderedGround(px,pz)+.010,pz];
         };
         for(let k=0;k<20;k++)quad(misc,tone,MAT.paint,ring(.085,k),ring(.106,k),ring(.106,k+1),ring(.085,k+1));
       }
     }
   }

   if(hole.venueBoards.length)liveVenueBoard({tri,quad,out:misc,boards:hole.venueBoards,hole:{...currentHole,bounds},eye,ball,robot,peers:peerBalls,clock});
   if(misc.length){upload(geometry.actors,misc);draw(geometry.actors);}
   if(flagVisible){draw(geometry.pole);draw(geometry.flag);}
   if(geometry.venueVapor.count){
     gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
     gl.depthMask(false);draw(geometry.venueVapor);gl.depthMask(true);gl.disable(gl.BLEND);
   }
   gl.frontFace(gl.CCW);
   resolveEdges(w,h);
   drawRain({width:w,height:h,rain,clock,crosswind:windX*r[0]+windZ*r[2]});
 }
 render.setCourse=setCourse;
 render.projectShotPoint=(x,y,z)=>{
   const m=shotProjection;
   if(!m)return null;
   const w=m[3]*x+m[7]*y+m[11]*z+m[15];
   if(w<=0)return null;
   const depth=(m[2]*x+m[6]*y+m[10]*z+m[14])/w;
   if(depth< -1||depth>1)return null;
   return [(m[0]*x+m[4]*y+m[8]*z+m[12])/w,(m[1]*x+m[5]*y+m[9]*z+m[13])/w];
 };
 publishSceneryStats();
 const nativeSource=document.querySelector('script[type=importmap][data-native-3d]')?import('./native-scenery.mjs'):Promise.resolve(null);
 const nativeReady=nativeSource.then(async bridge=>{
   if(!bridge)return;
   const kit=await bridge.loadNativeScenery({celVegetation:celPreview});if(!kit)return;
   const map=bridge.sceneryTextureArray(gl,kit),previous=nativeMap;
   nativeBridge=bridge;
   nativeKit=kit;nativeMap=map;
   gl.useProgram(scene);gl.uniform3fv(loc.nativeSward,map.swardLayers);
   gl.uniform1f(loc.arenaPosterLayer,map.arenaPosterLayer??0);
   gl.deleteTexture(previous.texture);
   // Initial play waits behind the existing loading screen. All later
   // holes reuse decoded assets and bake through the ordinary transition.
   setCourse();
 }).catch(error=>console.warn('Optional Blender scenery could not be loaded.',error));
 render.assetsReady=Promise.all([...initialImages,nativeReady]);
 render.sceneryArt=()=>structuredClone(hole.nativeStats);
 render.warmCourse=({robot=tee,parts}={})=>{
   const dx=pin[0]-robot[0],dz=pin[1]-robot[1],length=Math.hypot(dx,dz)||1;
   const y=hole.renderedGround(...robot),away=[dx/length,dz/length];
   // Draw a real standing frame, including material/shadow passes and the
   // near-camera grass queue, before a player can address the first ball.
   render({eye:[robot[0]-away[0]*2.9,y+1.85,robot[1]-away[1]*2.9],
     look:[robot[0]+away[0]*2,y+.68,robot[1]+away[1]*2],
     ball:{x:robot[0],z:robot[1],y:y+MOTION_BALL_RADIUS},robot,aim:pin,clock:performance.now(),parts,phase:'plan'});
   if(!bakeStaticShadow) return;
   prepareStaticShadows(); // No visible canvas size: still bake the scene.
 };
 render.flyover=progress=>hole.flyover(progress);
 return render;
}

// The local shadow projection covers ±7 in the light plane and ±17.5
// along the light axis. This sphere encloses it at any sun angle.
const rigShadowRadius=Math.hypot(7,7,(38-3)/2)+.25;
export const RIG_SHADOW_HALF=Object.freeze(Array(3).fill(rigShadowRadius));

// Write float32 attributes directly instead of expanding two temporary JS
// number arrays and coercing nearly 3 MB again on every animated frame.
export function makeRigStream(){
 const stream={count:0,positions:new Float32Array(7*2048),normals:new Float32Array(4*2048),triangle(color,material,a,b,c,n,m,k){
   const first=stream.count;
   if((first+3)*7>stream.positions.length){
     const positions=new Float32Array(stream.positions.length*2),normals=new Float32Array(stream.normals.length*2);
     positions.set(stream.positions);normals.set(stream.normals);
     stream.positions=positions;stream.normals=normals;
   }
   const x=first*7,y=first*4,{positions:v,normals:t}=stream;
   const r=color[0],g=color[1],b0=color[2];
   v[x]=a[0];v[x+1]=a[1];v[x+2]=a[2];v[x+3]=r;v[x+4]=g;v[x+5]=b0;v[x+6]=material;
   v[x+7]=b[0];v[x+8]=b[1];v[x+9]=b[2];v[x+10]=r;v[x+11]=g;v[x+12]=b0;v[x+13]=material;
   v[x+14]=c[0];v[x+15]=c[1];v[x+16]=c[2];v[x+17]=r;v[x+18]=g;v[x+19]=b0;v[x+20]=material;
   t[y]=n[0];t[y+1]=n[1];t[y+2]=n[2];
   t[y+4]=m[0];t[y+5]=m[1];t[y+6]=m[2];
   t[y+8]=k[0];t[y+9]=k[1];t[y+10]=k[2];
   stream.count=first+3;
 }};
 return stream;
}
// Frustum normals are inward, with horizontal/vertical tangents at
// the camera. Include a small margin for floating point and raster rules.
export function terrainClipPlanes(back,right,up,h,v){
 const F=back.map(x=>-x),plane=(a,b,t)=>F.map((x,i)=>x*t+a[i]*b);
 return [[F,.12],[plane(right,1,h),-.06],[plane(right,-1,h),-.06],
   [plane(up,1,v),-.06],[plane(up,-1,v),-.06]].map(([n,edge])=>({n,edge,a:n.map(Math.abs)}));
}
export function terrainTileVisible(tile,eye,planes){
 const [x,y,z]=tile.center.map((v,i)=>v-eye[i]),[a,b,c]=tile.half;
 for(const {n,edge,a:q} of planes)
   if(x*n[0]+y*n[1]+z*n[2]+a*q[0]+b*q[1]+c*q[2]<edge)return false;
 return true;
}
export {makeProgram,lookAxes};
