import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCourse,selectHole,surface,height} from '../course.mjs';

test('Carnoustie exposes Barry Burn crossings as water, not the mapped culvert',async()=>{
 const course=await loadCourse('carnoustie-championship',{allowDraft:true,fetchFile:async u=>({ok:true,json:async()=>JSON.parse(await readFile(u))})});
 for(const [hole,minimum] of [[17,4],[18,3]]){
  const h=selectHole(hole,course.id);
  let entries=0,wet=false;
  for(const [i,b] of h.route.slice(1).entries()){
   const a=h.route[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.35);
   for(let j=0;j<n;j++){
    const p=a.map((x,k)=>x+(b[k]-x)*j/n),next=surface(...p)==='water';
    if(next&&!wet)entries++;
    wet=next;
   }
  }
  assert(entries>=minimum,'Actual Barry Burn crossings on hole '+hole+': '+entries);
  assert(!h.stream.chains.find(p=>p.id===1279183455));
  const {a,b,y0,y1}=h.stream.chains[0].segments[0],mid=a.map((x,i)=>(x+b[i])/2);
  assert(height(...mid)<(y0+y1)/2);
 }
 selectHole(1);
});
