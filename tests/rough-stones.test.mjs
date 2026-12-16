import test from 'node:test';
import assert from 'node:assert/strict';
import {roughStones,smallRoughStones,makeStoneSweep,reboundFromStone,SOLID_STONE_MIN} from '../rough-stones.mjs';
import {roughTile} from '../world-art.mjs';
import {courseBotany} from '../course-botany.mjs';
import {height,selectHole,surface} from '../course.mjs';
import {clubs,simulate,PHYSICAL_BALL_RADIUS} from '../golf.mjs';

test('rendered solid stones use the same positions and scales as sweep volumes, while playing surfaces remain clear',()=>{
 const botany=courseBotany('st-andrews-old');
 const open=()=> 'rough';
 const props=roughStones(-6,-1,open,botany.stone);
 assert(props.length>0);
 const data=roughTile(-6,-1,open,()=>0,30,botany,4);
 const visual=[];
 for(let i=0;i<data.length;i+=6)if(Math.floor(data[i+5])===3&&data[i+3]>=SOLID_STONE_MIN)
   visual.push([data[i],data[i+2],data[i+3],data[i+4]]);
 assert.deepEqual(visual,props.map(({x,z,size,spin})=>[x,z,size,spin]));
 for(const lie of ['fairway','green','tee','sand','water','gravel'])assert.deepEqual(roughStones(-6,-1,()=>lie,botany.stone),[]);
});
test('stone sweep catches a fast ball and a falling ball but not clear overflight',()=>{
 const open=()=> 'rough',prevalence=.8,ground=()=>0;
 const {x,z,id}=roughStones(-6,-1,open,prevalence)[0];
 const sweep=makeStoneSweep(open,ground,prevalence,PHYSICAL_BALL_RADIUS);
 const hit=sweep([x-.95,.07,z],[x+.95,.07,z]);
 assert.equal(hit?.id,id);
 assert(hit.t>0&&hit.t<.5&&hit.normal[0]<0);
 const after=reboundFromStone([50,0,0],hit.normal);
 assert(after.reduce((sum,n,i)=>sum+n*hit.normal[i],0)>0&&Math.hypot(...after)<50);
 assert(sweep([x,.76,z],[x,.03,z])?.normal[1]>.95);
 assert.equal(sweep([x-.95,.85,z],[x+.95,.85,z]),null);
 assert.equal(sweep([x-.95,.07,z],[x+.95,.07,z],hit.t*.5),null);
});
test('a rolling ball at St Andrews hits the visible rough stone and really bounces',()=>{
 selectHole(1);
 const stone=roughStones(-6,-1,surface,courseBotany('st-andrews-old').stone).find(s=>s.id==='-6:-1:3');
 assert(stone);
 const {x,z,id}=stone,from=[x-1.6,z],target=[x+3,z];
 const shot={from,target,club:clubs[4],curve:0,spin:0,weather:{},skills:{power:13,control:13,curve:12,spin:12}};
 const result=simulate(shot);
 assert.deepEqual(simulate(shot),result);
 const event=result.events.find(e=>e.stoneId===id);
 assert(event);
 assert.equal(result.frames[event.frame].phase,'bounce');
 assert(result.frames.slice(event.frame,endOfBounce(result,event.frame)).some(frame=>frame.y>height(frame.x,frame.z)+.058));
 assert(result.end[0]<x);
});
function endOfBounce(result,start){
 const rest=result.frames.findIndex((f,i)=>i>start&&f.phase==='rest');
 return rest===-1?undefined:rest;
}

test('a normal shot hits a new small rock and bounces on the actual St Andrews terrain',()=>{
 selectHole(1);
 const rock=smallRoughStones(-6,0,surface,courseBotany('st-andrews-old').stone).find(s=>s.id==='-6:0:small-3');
 assert(rock);
 const {x,z,id}=rock;
 const shot={from:[x-1.6,z],target:[x+3,z],club:clubs[4],curve:0,spin:0,weather:{},
   skills:{power:13,control:13,curve:12,spin:12}};
 const result=simulate(shot);
 const event=result.events.find(e=>e.stoneId===id);
 assert(event);
 assert.equal(result.frames[event.frame].phase,'bounce');
 assert.deepEqual(result,simulate(shot));
});
