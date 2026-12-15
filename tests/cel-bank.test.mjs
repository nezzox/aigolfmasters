import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeWaterTable} from '../course-landscape.mjs';

test('the preview bank stays rounded farther inside a mapped pond, not on the dry edge',()=>{
 const shape={polygons:[{kind:'water',outline:[[0,0],[24,0],[24,24],[0,24]],holes:[]}]};
 const ground=()=>5;
 const [pond]=makeWaterTable({scenery:()=>shape,surveyHeight:ground},ground).ponds;
 assert.equal(pond.bedY(0,12,7,true),7);
 assert.ok(pond.bedY(.95,12,7,true)>pond.bedY(.95,12,7));
 assert.ok(pond.bedY(1.75,12,7,true)<pond.bedY(.95,12,7,true));
 assert.equal(pond.bedY(4,12,7,true),pond.bedY(4,12,7));
});
