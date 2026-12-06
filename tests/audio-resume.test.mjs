import test from 'node:test';
import assert from 'node:assert/strict';
import {bindAudioResume} from '../audio.mjs';

test('ordinary trusted interaction resumes enabled audio without changing the saved setting',()=>{
 const handlers=new Map(),target={
  addEventListener:(type,fn)=>handlers.set(type,fn),
  removeEventListener:(type,fn)=>{if(handlers.get(type)===fn)handlers.delete(type);},
 };
 let muted=false,running=false,openingFilm=false,resumes=0;
 const remove=bindAudioResume(target,{shouldResume:()=>!muted&&!openingFilm&&!running,resume:()=>resumes++});
 const fire=(type,props={})=>handlers.get(type)({type,isTrusted:true,...props});
 fire('click',{isTrusted:false});
 fire('keydown',{key:'Shift'});
 fire('keydown',{key:'x',repeat:true});
 fire('pointerup',{pointerType:'mouse',isPrimary:true});
 assert.equal(resumes,0);
 fire('click');assert.equal(resumes,1);
 running=true;fire('click');assert.equal(resumes,1);
 running=false;muted=true;fire('click');assert.equal(resumes,1);
 muted=false;openingFilm=true;fire('click');assert.equal(resumes,1);
 openingFilm=false;fire('pointerup',{pointerType:'touch',isPrimary:true});assert.equal(resumes,2);
 fire('keydown',{key:'Enter'});assert.equal(resumes,3);
 remove();assert.equal(handlers.size,0);
});
