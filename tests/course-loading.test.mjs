import test from 'node:test';
import assert from 'node:assert/strict';
import {courseLoading} from '../course-loading.mjs';

test('loading overlay reports real stages and ignores a replaced task',()=>{
 const title={},detail={},bar={},events={};
 const dialog={open:false,querySelector(selector){return {h2:title,p:detail,progress:bar}[selector];},
  addEventListener(name,fn){events[name]=fn;},showModal(){this.open=true;},close(){this.open=false;}};
 const begin=courseLoading(dialog);
 const first=begin('Old Course','Reading course data…');
 assert.deepEqual([title.textContent,detail.textContent,bar.value,dialog.open],['Old Course','Reading course data…',0,true]);
 first.stage(40,'Preparing terrain…');
 assert.deepEqual([detail.textContent,bar.value],['Preparing terrain…',40]);
 const second=begin('Prestwick','Starting…');
 first.stage(80,'Superseded');first.finish();
 assert.deepEqual([title.textContent,detail.textContent,bar.value,dialog.open],['Prestwick','Starting…',0,true]);
 let cancelled=false;
 events.cancel({preventDefault(){cancelled=true;}});assert(cancelled);
 second.stage(100,'Course ready.');second.finish();
 assert.deepEqual([detail.textContent,bar.value,dialog.open],['Course ready.',100,false]);
});
