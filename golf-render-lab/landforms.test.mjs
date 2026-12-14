import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeLandformBed,landformLayout} from './landform-layout.mjs';

const polygon={kind:'water',outline:[[-5,-8],[9,-8],[9,8],[-5,8]],holes:[[[0,-2],[2,-2],[2,2],[0,2]]]};
test('mapped lake uses the shared conservative water elevation; islands and dry terrain remain unchanged',()=>{
 const ground=()=>5,hole={scenery:()=>({polygons:[polygon]}),surveyHeight:ground,sceneryHeight:ground};
 const bed=makeLandformBed(hole,ground);
 assert.equal(bed.ponds.length,1);
 assert.ok(bed.height(-3,0)<bed.ponds[0].level);
 assert.equal(bed.height(1,0),5);
 assert.equal(bed.height(-14,0),5);
});
test('dry terrain gets bounded, deterministic fescue but no water, cliff or shore stone',()=>{
 const ground=()=>0,hole={courseId:'test',number:1,theme:'sandbelt',surface:x=>x>6?'rough':'green'};
 const cfg={anchor:[10,0],radius:48};
 const data=landformLayout(hole,ground,cfg);
 assert.ok(data.fescue.length>0&&data.fescue.length<=1350);
 assert.ok(data.fescue.every(x=>x.x>6.34));
 assert.equal(data.rocks.length,0);
 assert.equal(data.coast,false);
 assert.deepEqual(data.fescue,landformLayout(hole,ground,cfg).fescue);
});
test('only mapped steep coastal shoulders may use a raised cliff stone',()=>{
 const ground=x=>x*.80+3,hole={courseId:'test',number:2,theme:'maritime-cliffs',seaLevel:0,coastDistance:x=>x,surface:x=>x<0?'water':'rough'};
 const cfg={anchor:[0,0],radius:72};
 const coastal=landformLayout(hole,ground,cfg);
 assert.ok(coastal.rocks.some(x=>x.cliff));
 assert.ok(coastal.rocks.every(x=>x.x>=0&&x.x<=6.5));
 const flat=landformLayout(hole,()=>3,cfg);
 assert.ok(flat.rocks.length>0);
 assert.ok(flat.rocks.every(x=>!x.cliff));
 const inland=landformLayout({...hole,seaLevel:null},ground,cfg);
 assert.ok(inland.rocks.every(x=>!x.cliff));
});
test('Blender prototype pack has each mesh precisely once and stays lightweight',()=>{
 const file=readFileSync(new URL('./assets/blender-landform-prototypes.glb',import.meta.url));
 assert.ok(file.length<190_000);
 const json=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString());
 assert.equal(json.nodes.length,11);
 assert.equal(json.nodes.filter(n=>/^Fescue_Prototype_\d+$/.test(n.name)).length,8);
 assert.equal(json.nodes.filter(n=>/^Shore_Stone_\d+$/.test(n.name)).length,3);
 assert.deepEqual(json.extensionsRequired,['KHR_draco_mesh_compression']);
 assert.ok(json.bufferViews.every(v=>v.byteOffset+v.byteLength<=json.buffers[0].byteLength));
});
