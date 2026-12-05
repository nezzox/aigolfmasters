import test from 'node:test';
import assert from 'node:assert/strict';
import {bagSlots,golfBagOptions,shopClubs} from '../equipment.mjs';
test('each of the 14 slots offers its original and only bought models',()=>{
 const owned=shopClubs.find(club=>club.slot==='iron-7');
 const excluded=shopClubs.find(club=>club.slot==='iron-7'&&club.id!==owned.id);
 const options=golfBagOptions([owned.id,owned.id,'invalid']);
 assert.deepEqual(options.map(row=>row[0].slot),bagSlots);
 assert.deepEqual(options.find(row=>row[0].slot==='iron-7').map(c=>c.id),['starter/iron-7',owned.id]);
 assert(!options.flat().some(c=>c.id===excluded.id));
});
