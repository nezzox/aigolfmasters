import {measuredHeight} from './course-elevation.mjs';
import {dykeTee,dykePin,dykeBounds,dykeSurface,dykeHeight,dykeBunkers,dykeFairway} from './hole-two.mjs';
import {extraHoles} from './old-course-holes.mjs';
import {OLD_COURSE_ID,courseEntry,fetchSurveyCourse} from './course-registry.mjs';
export {OLD_COURSE_ID,COURSE_CATALOG,courseEntry} from './course-registry.mjs';
export {dykeFairway} from './hole-two.mjs';
export const holes=Object.freeze([
 {number:1,name:'Burn',par:4,length:343,hasBurn:true,bearing:274.2,tee:[0,10],pin:[7,353],bounds:[-96,113,-32,404]},
 {number:2,name:'Dyke',par:4,length:413,hasBurn:false,bearing:312,bunkers:dykeBunkers,fairway:dykeFairway,tee:dykeTee,pin:dykePin,bounds:dykeBounds},
 ...extraHoles,
]);
const oldCourse=Object.freeze({...courseEntry(OLD_COURSE_ID),holes,
 credits:Object.freeze(['Scottish LiDAR terrain','© OpenStreetMap contributors'])});
const loadedCourses=new Map([[OLD_COURSE_ID,oldCourse]]), loadingCourses=new Map();
export let tee,pin,bounds,currentHole,currentCourse;
let active;
export const getCourse=(id=OLD_COURSE_ID)=>loadedCourses.get(id)??null;
export async function loadCourse(id,options){
 const cached=getCourse(id);
 if(cached)return cached;
 if(!loadingCourses.has(id)){
  const request=fetchSurveyCourse(id,options).then(course=>{
   loadedCourses.set(id,course);return course;
  }).finally(()=>loadingCourses.delete(id));
  loadingCourses.set(id,request);
 }
 return loadingCourses.get(id);
}
export function selectHole(number,courseId=OLD_COURSE_ID){
 const course=getCourse(courseId);
 if(!course)throw new RangeError('Course is not loaded: '+courseId);
 const hole=Number.isInteger(number)&&number>0?course.holes[number-1]:null;
 if(!hole)throw new RangeError('Unknown hole: '+number);
 const {tee:t,pin:p,bounds:b,surface:_,height:__,...details}=hole;
 active=hole;currentCourse=course;
 tee=t;pin=p;bounds=b;currentHole={...details,courseId};
 return currentHole;
}
selectHole(1);
export const burnZ=x=>currentHole.hasBurn?333+3.2*Math.sin(x*.068)-.075*x:Infinity;
const ellipse=(x,z,a,b,rx,rz)=>((x-a)/rx)**2+((z-b)/rz)**2;
export function surface(x,z){
 if(active.surface)return active.surface(x,z);
 if(currentHole.number===2)return dykeSurface(x,z);
 if(x<-67-7*Math.sin(z*.023)||x>83+10*Math.sin(z*.021)||z<-13||z>382)return 'out';
 if(Math.abs(z-burnZ(x))<1.85)return 'water';
 if(ellipse(x,z,5,353,20,16)<1)return 'green';
 if(ellipse(x,z,0,10,5,10)<1)return 'tee';
 const c=16+9*Math.sin(z*.013);
 if(z>19&&z<331&&Math.abs(x-c)<(42+7*Math.sin(z*.04)))return 'fairway';
 return Math.abs(x-c)>47?'heavy':'rough';
}
const burnGreenBase=measuredHeight(5,353);
export function height(x,z){
 if(active.height)return active.height(x,z);
 if(currentHole.number===2)return dykeHeight(x,z);
 const a=measuredHeight(x,z);
 const k=Math.exp(-ellipse(x,z,5,353,22,17));
 return a*(1-.70*k)+k*(.70*burnGreenBase+.18+(z-351)*.016)-.72*Math.exp(-((z-burnZ(x))**2)/7);
}
export const palette={tee:[.32,.42,.18],fairway:[.36,.45,.22],green:[.45,.54,.27],rough:[.38,.40,.22],heavy:[.37,.35,.20],out:[.30,.33,.23],water:[.16,.33,.36],sand:[.71,.63,.45],gravel:[.55,.50,.40]};
