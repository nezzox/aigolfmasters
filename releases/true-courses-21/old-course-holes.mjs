import {mappedHoles} from './old-course-osm-data.mjs';
import {surveyedHeight} from './old-course-dtm.mjs';

// The 150th Open championship yardages, converted to metres for play.
// width is the median fairway half-width; small offsets approximate mowing
// and doglegs that are not tagged in OSM. See docs/old-course-18.md.
const configs={
 3:{name:'Cartgate (Out)',par:4,length:364,width:27,bend:3,features:[[180275539,'Cartgate Bunker',1.65]]},
 4:{name:'Ginger Beer',par:4,length:439,width:26,bend:7,features:[[180275532,'Deep greenside bunker',1.35]],marks:[['Approach mound',-12,-39]],mounds:[[-12,-39,18,14,1.25]]},
 5:{name:"Hole O’Cross (Out)",par:5,length:521,width:35,bend:-10,features:[[180275616,'Spectacles',1.35],[180275679,'Spectacles',1.35]],marks:[['Front swale',-1,-36]],mounds:[[-1,-36,25,11,-1.05]]},
 6:{name:'Heathery (Out)',par:4,length:379,width:26,bend:-5,features:[[180275711,'Coffin bunkers',1.35]],marks:[['Blind crest',0,-326]],mounds:[[1,-326,22,18,1.45]]},
 7:{name:'High (Out)',par:4,length:339,width:25,bend:-2,theme:'estuary',features:[[180275544,'Shell Bunker',2.10]]},
 8:{name:'Short',par:3,length:171,width:15,bend:0,theme:'estuary',features:[[180275598,'Short Hole Bunker',1.40]]},
 9:{name:'End',par:4,length:322,width:27,bend:9,theme:'estuary',features:[[180275645,'Right fairway bunkers',1.30]],marks:[['Gorse',-35,-103]]},
 10:{name:'Bobby Jones',par:4,length:353,width:24,bend:-7,theme:'estuary',marks:[['Narrow approach',0,-56]]},
 11:{name:'High (In)',par:3,length:159,width:14,bend:-3,theme:'estuary',features:[[180275538,'Hill Bunker',1.75],[180275643,'Strath Bunker',1.60]],marks:[['Back run-off',0,22]],mounds:[[0,22,26,13,-1.20]]},
 12:{name:'Heathery (In)',par:4,length:321,width:24,bend:-7,features:[[180275511,'Hidden fairway bunkers',1.35]],marks:[['Gorse',-40,-175]]},
 13:{name:"Hole O’Cross (In)",par:4,length:425,width:26,bend:-10,features:[[180275709,'Coffin bunkers',1.40]],marks:[['Blind approach',-5,-58]],mounds:[[-5,-58,30,14,1.50]]},
 14:{name:'Long',par:5,length:561,width:35,bend:4,features:[[180275584,'Beardies',1.15],[180275546,'Hell Bunker',3.20]],marks:[['Boundary wall',50,-260]]},
 15:{name:'Cartgate (In)',par:4,length:416,width:25,bend:-6,features:[[180275681,'Front pot bunker',1.45]],marks:[['Narrow landing area',0,-148]]},
 16:{name:'Corner of the Dyke',par:4,length:382,width:27,bend:-8,features:[[180275629,'Principal’s Nose',1.65]],marks:[['Boundary wall',34,-132]]},
 17:{name:'Road',par:4,length:453,width:24,bend:-14,theme:'road',features:[[180275701,'Road Hole Bunker',1.70]],
    road:[479,3.8,.22],marks:[['Old Course Hotel',34,-411],['Road',12,20]]},
 18:{name:'Tom Morris',par:4,length:326,width:49,bend:-9,theme:'town',
    road:[234,2.4,-.08],water:[42,3.6,.07],marks:[['Swilcan Bridge',41,-287],['Grannie Clark’s Wynd',-25,-100],['Valley of Sin',-13,-16],['R&A Clubhouse',-21,33]],
    mounds:[[-13,-16,11,7,-2.10]]},
};
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const ellipse=(x,z,cx,cz,rx,rz)=>((x-cx)/rx)**2+((z-cz)/rz)**2;
const low=(a,b,t)=>a+(b-a)*t;
function lineX(points,z){
 for(let i=1;i<points.length;i++){
  const [a,b]=points[i-1],[c,d]=points[i];
  if(z<=d)return low(a,c,smooth((z-b)/(d-b)));
 }
 return points.at(-1)[0];
}
function within(points,x,z){
 let yes=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [a,b]=points[i],[c,d]=points[j];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes;
 }
 return yes;
}
// Rendered sand contour for all extra courses; uses the same profile as Dyke.
function sandR(x,z,b){
 const u=(x-b[0])/b[2],v=(z-b[1])/b[3];
 return u*u+v*v+.18*u*v+.12*u*(v*v-u*u);
}
function makeHole([number,way,greenWay,bearing,[e0,n0],[ux,un,scale],line,polygon,sharedPin,mappedSand]){
 const {name,par,length,width,bend,features=[],marks=[],mounds=[],theme='links',road,water}=configs[number];
 const tee=[0,10],pin=[0,length+10];
 const zRanges=polygon.map(p=>p[1]),xs=polygon.map(p=>p[0]);
 const west=Math.min(...xs),east=Math.max(...xs),front=Math.min(...zRanges),back=Math.max(...zRanges);
 const green=[(west+east)/2,(front+back)/2,(east-west)/2,(back-front)/2];
 const bounds=[Math.min(-101,west-22,...line.map(p=>p[0]-width-45)),Math.max(108,east+24),-32,Math.ceil(Math.max(back,pin[1])+39)];
 const isGreen=(x,z)=>z>=front&&z<=back&&x>=west&&x<=east&&within(polygon,x,z);
 const teeShape=(x,z)=>ellipse(x,z,0,10,5.6,8.5)<1;
 const fairway=z=>lineX(line,z)+bend*Math.sin(Math.PI*clamp((z-10)/length,0,1));
 const fairwayWidth=z=>{
  const wave=Math.sin(z*.036+number*.72)*3.1+Math.sin(z*.017-number)*1.6;
  const narrow=number===15?6.8*Math.exp(-((z-270)**2)/1725):number===10?5.4*smooth((z-230)/100):0;
  return width+wave-narrow;
 };
 const eastEdge=z=>number===17?40-smooth((z-53)/90)*11+.11*Math.max(0,z-425):number===16?47-5*Math.sin(z*.009):number===18?66:92;
 const endLimit=number===17?Math.max(back+12,495):Math.max(back+13,pin[1]+35);
 const out=(x,z)=>z< -14||z>endLimit||x<bounds[0]+10||x>eastEdge(z);
 const [roadZ=Infinity,roadWidth=0,roadSlope=0]=road??[];
 const [burnZ=Infinity,burnWidth=0,burnSlope=0]=water??[];
 const roadAt=x=>roadZ+roadSlope*x;
 const burnAt=x=>burnZ+burnSlope*x+2.6*Math.sin(x*.065);
 const hazardNames=new Map(features.map(([id,label,depth])=>[id,{label,depth}]));
 const landmarks=marks.map(([text,x,dz])=>[text,x,pin[1]+dz]);
 const bunkers=[];
 const zBuckets=[];
 for(const [id,b] of mappedSand){
  if(out(b[0],b[1]))continue;
  const meta=hazardNames.get(id);
  const bunker=[...b,meta?.depth??clamp(.65+.062*Math.max(b[2],b[3]),.72,1.50)];
  bunkers.push(bunker);
  if(meta&&!landmarks.some(([label])=>label===meta.label))landmarks.push([meta.label,b[0],b[1]]);
  for(let i=Math.floor((b[1]-b[3]*1.3)/16);i<=Math.floor((b[1]+b[3]*1.3)/16);i++)(zBuckets[i]??=[]).push(bunker);
 }
 // Absolute BNG slope profile from the Phase 5 DTM. Longitudinal scaling
 // aligns mapped features to the championship playing length in local meters.
 function dtm(x,z){
  const along=(z-10)/scale;
  return surveyedHeight(e0+ux*along+un*x,n0+un*along-ux*x);
 }
 const teeH=dtm(...tee),cupH=dtm(...pin);
 const greenGradeX=clamp((dtm(6,pin[1])-dtm(-6,pin[1]))/12,-.029,.029);
 const greenGradeZ=clamp((dtm(0,pin[1]+6)-dtm(0,pin[1]-6))/12,-.029,.029);
 function height(x,z){
  const base=dtm(x,z);
  const mound=mounds.reduce((sum,[cx,dz,rx,rz,amplitude])=>sum+amplitude*Math.exp(-ellipse(x,z,cx,pin[1]+dz,rx,rz)),0);
  const fescue=.11*Math.sin(x*.122+z*.051+number)+.075*Math.cos(z*.135-x*.153+number*.43);
  const radiusCup=x*x+(z-pin[1])**2;
  const cupBlend=Math.exp(-radiusCup/70);
  const cupTilt=cupH+greenGradeX*x+greenGradeZ*(z-pin[1]);
  const teeBlend=Math.exp(-ellipse(x,z,0,10,6,9)*1.12);
  let y=low(low(base+mound+fescue,cupTilt,cupBlend),teeH,teeBlend);
  for(const b of zBuckets[Math.floor(z/16)]??[]){
   if(Math.abs(x-b[0])>b[2]*1.3)continue;
   y-=b[4]*smooth((1.24-sandR(x,z,b))/.61);
  }
  if(water)y-=.86*Math.exp(-((z-burnAt(x))**2)/8.5);
  return y-teeH+1.6;
 }
 function surface(x,z){
  if(out(x,z))return 'out';
  if(water&&Math.abs(z-burnAt(x))<burnWidth*.5)return 'water';
  if(isGreen(x,z))return 'green';
  if(teeShape(x,z))return 'tee';
  for(const b of zBuckets[Math.floor(z/16)]??[]){
   if(Math.abs(x-b[0])<b[2]*1.3&&Math.abs(z-b[1])<b[3]*1.3&&sandR(x,z,b)<1)return 'sand';
  }
  if(road&&Math.abs(z-roadAt(x))<roadWidth*.5)return 'gravel';
  const lateral=Math.abs(x-fairway(z)),w=fairwayWidth(z);
  return z>24&&z<pin[1]+5&&lateral<w?'fairway':lateral>w+12?'heavy':'rough';
 }
 return {number,name,par,length,bearing,tee,pin,bounds,hasBurn:false,bunkers,landmarks,surface,height,
  fairway,fairwayWidth,green,greenPolygon:polygon,sharedPin,road,water,roadAt,burnAt,theme,osmWays:[way,greenWay],terrain:'lidar'};
}
export const extraHoles=mappedHoles.map(makeHole);
