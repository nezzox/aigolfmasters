import test from 'node:test';
import assert from 'node:assert/strict';
import {cityBlockSweep,cityWallRebound} from '../city-collision.mjs';

const block={id:'market',x:10,z:20,w:8,d:6,height:25,y:2};
test('city architecture uses swept walls, spaced at the visible footprint',()=>{
 const sweep=cityBlockSweep([block],.025);
 const hit=sweep([0,5,20],[30,5,20],1);
 assert.equal(hit.kind,'building');assert.equal(hit.id,'market');
 assert.deepEqual(hit.normal,[-1,0,0]);
 assert(Math.abs(hit.t-(6-.025)/30)<1e-12);
 const rebound=cityWallRebound([20,-5,2],hit.normal);
 for(const [i,want] of [-5.6,-2.9,1.16].entries())assert(Math.abs(rebound[i]-want)<1e-12);
 assert.equal(sweep([0,5,20],[30,5,20],.15),null,'earlier contact has priority');
 assert.equal(sweep([0,28,20],[30,28,20],1),null,'a shot can clear the roof');
 assert.equal(sweep([0,5,13],[30,5,13],1),null,'the adjacent street stays playable');
 assert.equal(sweep([6-.026,5,20],[2,5,20],1),null,'an outward rebound does not get stuck');
 const roof=sweep([10,34,20],[10,14,20],1);
 assert.deepEqual(roof.normal,[0,1,0]);
 assert(cityWallRebound([0,-11,0],roof.normal)[1]>0);
});
