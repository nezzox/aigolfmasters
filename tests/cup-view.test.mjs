import test from 'node:test';
import assert from 'node:assert/strict';
import {cupMarkerPosition} from '../planner.mjs';
import {visibleBallRadius} from '../ball3d.mjs';
import {CUP_RADIUS,PHYSICAL_BALL_RADIUS} from '../golf.mjs';

test('cup marker stays centred on the pin when the pin is in view',()=>{
 assert.deepEqual(cupMarkerPosition(123,143,340,340),{x:123,y:143,off:false});
});

test('panned or zoomed view keeps a visible directional pointer to the cup',()=>{
 for(const [x,y] of [[-60,170],[540,170],[170,-80],[170,640],[540,-330]]){
  const m=cupMarkerPosition(x,y,340,340);
  assert(m.off);
  assert(m.x>=26&&m.x<=314&&m.y>=26&&m.y<=314);
  const bearing=Math.atan2(y-170,x-170);
  assert(Math.abs(m.angle-bearing)<1e-10);
  assert(Math.min(m.x,m.y,340-m.x,340-m.y)<26.000001);
 }
});

test('visible ball uses its actual physical radius at the 108 mm cup',()=>{
 for(const phase of ['plan','swing','flight']){
  assert.equal(visibleBallRadius(6,phase,.055),PHYSICAL_BALL_RADIUS);
  assert(visibleBallRadius(6,phase,1.3)>PHYSICAL_BALL_RADIUS);
  assert(PHYSICAL_BALL_RADIUS<CUP_RADIUS);
 }
});
