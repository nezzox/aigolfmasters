import test from 'node:test';
import assert from 'node:assert/strict';
import {turfImpact,rollingResistance,stimpDrag,STIMP_RELEASE_SPEED,GREEN_STIMP_FEET,shotBackspinRimSpeed} from '../turf-contact.mjs';
import {simulate,clubs} from '../golf.mjs';
import {simulate as previous} from '../releases/true-courses-41/golf.mjs';
import {tee,pin} from '../course.mjs';

const reference=(lie,speed,angle,rpm,wet=0)=>{
 const a=angle*Math.PI/180;
 return {lie,normalSpeed:speed*Math.sin(a),tangentSpeed:speed*Math.cos(a),backspin:rpm*Math.PI*2*.02135/60,wet};
};

// Independent flat-ground fixture: exact hop duration, then fine integration
// of rolling loss. The actual game additionally samples the local terrain.
function flatRun(start){
 let input=start, distance=0, forward=1;
 for(let hop=0;hop<=4;hop++){
  const out=turfImpact({...input,hop});
  forward*=Math.sign(out.tangent)||1;
  input={...input,normalSpeed:out.normal,tangentSpeed:Math.abs(out.tangent),backspin:out.tangent<0?-out.spinAfter:out.spinAfter};
  if(!out.normal)break;
  const t=2*out.normal/9.81;
  distance+=forward*input.tangentSpeed*t;
  input.tangentSpeed*=Math.exp(-.095*t);
 }
 for(let s=input.tangentSpeed;s>.08;){
  const next=Math.max(0,s-rollingResistance(start.lie,s,start.wet,true)/480);
  distance+=forward*(s+next)/960;s=next;
 }
 return distance;
}

test('USGA Lehigh fairway: about 25 yd before and 15 yd after irrigation at 39 degrees',()=>{
 const shot=reference('fairway',90*.3048,39,1800);
 const dry=flatRun(shot),wet=flatRun({...shot,wet:1});
 // Interpolated benchmarks, not exact: turf and incoming spin vary.
 assert(Math.abs(dry-25*.9144)<2, 'dry run '+dry);
 assert(Math.abs(wet-15*.9144)<2.5, 'wet run '+wet);
 assert(dry-wet>4.6&&dry-wet<9.2);
 const shallower=flatRun(reference('fairway',90*.3048,32,1800));
 const steeper=flatRun(reference('fairway',90*.3048,50,1800));
 assert(shallower>dry+3&&steeper<dry-9);
});

test('R&A wedge benchmark and Pinehurst checks: a steep approach can nearly stop or draw back',()=>{
 const mild=turfImpact(reference('green',52.5*.44704,51,9000));
 assert(mild.normal>3.1&&mild.normal<4.2&&mild.tangent>1.1&&mild.tangent<2.9);
 for(const [speed,entry,spin,loSpeed,hiSpeed,loAngle,hiAngle] of [
  [80*.3048,50,2600,4.6,5.5,46,56],[82*.3048,60,4100,2.1,3,63,79],
 ]){
  const check=turfImpact(reference('green',speed,entry,spin));
  const rebound=Math.hypot(check.tangent,check.normal),angle=Math.atan2(check.normal,check.tangent)*180/Math.PI;
  assert(rebound>=loSpeed&&rebound<=hiSpeed);
  assert(angle>=loAngle&&angle<=hiAngle);
 }
 const steep=reference('green',84*.3048,65,6000);
 const out=turfImpact(steep);
 const angle=Math.atan2(out.normal,out.tangent)*180/Math.PI;
 assert(Math.hypot(out.tangent,out.normal)>.9&&Math.hypot(out.tangent,out.normal)<1.9);
 assert(angle>=83&&angle<=100);
 const moreSpin=turfImpact(reference('green',84*.3048,65,6500));
 assert(moreSpin.tangent<0&&moreSpin.tangent>-.3,'slight reversal, not a backwards launch');
});

test('firm grass rebounds more than rough or sand and subsequent hops settle',()=>{
 const spec=reference('fairway',27,39,2200);
 const [fairway,rough,heavy,sand]=['fairway','rough','heavy','sand'].map(lie=>turfImpact({...spec,lie}));
 assert(fairway.normal>rough.normal&&rough.normal>heavy.normal&&heavy.normal>=sand.normal);
 assert(flatRun(spec)>flatRun({...spec,lie:'rough'}));
 assert(flatRun({...spec,lie:'rough'})>flatRun({...spec,lie:'sand'}));
 assert(turfImpact({...spec,hop:4}).normal===0);
 assert(turfImpact({...spec,clippedTee:true}).normal===0);
 assert(shotBackspinRimSpeed('short',1,.4)>shotBackspinRimSpeed('long',1,.4));
});

test('rolling resistance expresses a flat Stimpmeter run without changing putting balance',()=>{
 const ref=STIMP_RELEASE_SPEED**2/(2*rollingResistance('green',0,0));
 assert(Math.abs(ref-GREEN_STIMP_FEET*.3048)<1e-12);
 assert(stimpDrag(10)<stimpDrag(8));
 const putt={from:[pin[0],pin[1]-3],target:[pin[0]+.1,pin[1]+.9],club:clubs[4],weather:{wet:.5},skills:{power:13,control:13,curve:12,spin:12},spin:0,curve:0,seed:123};
 assert.deepEqual(simulate(putt),previous(putt));
});

test('real holes retain air frames, carry, and timing for different swings and wind',()=>{
 const spec={from:tee,target:[0,155],club:clubs[0],weather:{side:3,tail:-2,wet:.5},skills:{power:20,control:15,curve:10,spin:5},spin:70,curve:10,seed:777};
 const pre=s=>s.frames.slice(0,s.frames.findIndex(f=>f.phase==='contact')+1);
 for(const shot of [spec,{...spec,from:[pin[0],pin[1]-45],target:pin,club:clubs[2]}]){
  const fresh=simulate(shot),v41=previous(shot);
  assert(pre(fresh).length>20);
  assert.deepEqual(pre(fresh),pre(v41));
  assert.deepEqual(fresh.landing,v41.landing);
  assert.notDeepEqual(fresh.end,v41.end);
  assert.deepEqual(fresh,simulate(shot));
 }
});
