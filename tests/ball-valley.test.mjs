import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ballGroundWeight,displayedBallHeight} from '../ball3d.mjs';
import {MOTION_BALL_RADIUS,PHYSICAL_BALL_RADIUS} from '../golf.mjs';

test('mid-flight display and camera target ignore a sudden deep valley in either terrain representation',()=>{
 const frames=Array.from({length:42},(_,i)=>({x:i,z:0,y:20+i*.1,time:i,phase:i<39?'air':'contact'}));
 const physics=x=>x<19?7:-65,mesh=x=>x<19?8.5:-72;
 const heights=[18,19,20,21].map(i=>displayedBallHeight(frames[i],physics,mesh,ballGroundWeight(frames,i)));
 for(let i=1;i<heights.length;i++)assert(Math.abs(heights[i]-heights[i-1]-.1)<1e-10);
 assert.equal(heights[0],frames[18].y-MOTION_BALL_RADIUS+PHYSICAL_BALL_RADIUS);
});

test('the visual height fades onto the real turf at takeoff, bounce, rolling and cup entry',()=>{
 const frames=['air','air','air','air','air','air','air','air','contact','bounce','bounce','bounce','roll','cup'].map((phase,time)=>({phase,time:time+(time>=8?.4:0)}));
 assert.equal(ballGroundWeight(frames,0),1);
 assert.equal(ballGroundWeight(frames,8),1);
 assert.equal(ballGroundWeight(frames,12.5),1);
 assert(ballGroundWeight(frames,9)>0&&ballGroundWeight(frames,9)<1);
 assert(Math.abs(ballGroundWeight(frames,7.999999)-1)<1e-8);
 const point={x:1,y:3+MOTION_BALL_RADIUS,z:2};
 assert.equal(displayedBallHeight(point,()=>3,()=>3.2),3.2+PHYSICAL_BALL_RADIUS);
 assert.equal(displayedBallHeight({...point,y:2.9+MOTION_BALL_RADIUS},()=>3,()=>3.2),3.1+PHYSICAL_BALL_RADIUS);
});
