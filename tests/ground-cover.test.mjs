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

test('stylised rough and heavy rough share an upload range without shifting other vegetation or rocks',()=>{
 const near=[1,2,3,.4,.7,.5],rock=[4,5,6,.2,.4,3.8],heavy=[9,2,3,1.1,.7,7.53],rough=[7,8,2,.35,.4,8.31],extra=[7,8,9,.5,1.1,2.1];
 const packed=packCover(new Float32Array([...rock,...rough,...heavy,...near,...extra]));
 assert.equal(packed.stones,1);assert.equal(packed.heavy,2);assert.equal(packed.base,1);assert.equal(packed.plants,2);
 assert.deepEqual(packed.data,new Float32Array([...near,...extra,...rough,...heavy,...rock]));
});
