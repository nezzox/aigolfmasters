import test from 'node:test';
import assert from 'node:assert/strict';
import {packCover,CLOSE_STEM,SIMPLE_STEM,STONE_VERTEX_COUNT} from '../ground-cover.mjs';
test('ground cover packs sparse stone instances without breaking vegetation layer order',()=>{
 const first=[1,2,3,.4,.7,.5],rock=[4,5,6,.2,.4,3.8],extra=[7,8,9,.5,1.1,2.1],second=[4,6,9,.3,.2,1.2];
 const data=new Float32Array([...rock,...first,...second,...extra,...rock]);
 const packed=packCover(data);
 assert.equal(packed.stones,2);assert.equal(packed.base,2);assert.equal(packed.plants,3);
 assert.deepEqual(packed.data,new Float32Array([...first,...second,...extra,...rock,...rock]));
 const plants=new Float32Array([...first,...second,...extra]);assert.equal(packCover(plants).data,plants);
 assert.equal(CLOSE_STEM,21);assert.equal(SIMPLE_STEM,9);assert.equal(STONE_VERTEX_COUNT,120);
});
