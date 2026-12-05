// Local, fictional spectator copy. Three independent banks per reaction make
// the generated catalogue large without shipping a million strings.
const words=s=>s.trim().split(/\s+/);
const lines=s=>s.trim().split('\n').map(s=>s.trim());
const nickA=words(`
 Alder Amber Aspen Atlas Autumn Birch Blue Bramble Brass Bronze Canyon Cedar Cloud Cobalt Copper Coral
 Cosmo Cove Crimson Dune Echo Elm Ember Fern Flint Fog Frost Gale Gold Harbor Hazel Heather
 Indigo Iris Ivy Juniper Lake Laurel Lime Lumen Maple Marlin Mist Moss Neon Nova Oak Onyx
 Orbit Osprey Pebble Pine Quartz Raven Reed River Rowan Sable Sage Silver Spruce Stone Teal Willow
`);
const nickB=words(`
 Albatross Archer Astral Beacon Birdie Bogey Breaker Breeze Caddie Camper Castle Chip Compass Crane Cricket Dimple
 Driver Eagle Falcon Finch Fox Gecko Glider Gull Hawk Heron Hook Hornet Ibis Iron Jackal Kestrel
 Kite Kiwi Lark Legend Lynx Marker Marten Minnow Mulligan Nomad Otter Owl Par Plover Puffin Putter
 Quail Ranger Reader Robin Rookie Scout Shank Slice Slope Sparrow Stoat Striker Swift Wedge Wren Lynxlet
`);
const nickC=[
 ...words('Live Links Lab Club Crew Tour Desk Lens Line Loop Field Bay Hill Trail Watch Walk Point Wire Golf Log Cast Bench Lane Post Deck Yard Ridge Guide Wave Spot Cam Side'),
 ...Array.from({length:31},(_,i)=>String(i+1).padStart(2,'0')),'',
];
export const galleryNameCount=nickA.length*nickB.length*nickC.length;
const wrap=(n,len)=>((n%len)+len)%len;
export function galleryName(index){
 const id=wrap(Math.trunc(Number.isFinite(index)?index:0),galleryNameCount);
 const first=nickA[id%nickA.length],second=nickB[Math.floor(id/nickA.length)%nickB.length];
 const tag=nickC[Math.floor(id/(nickA.length*nickB.length))];
 return first+second+(tag?(tag[0]>='0'&&tag[0]<='9'?tag:'_'+tag):'');
}

const openings={
 general:lines(`
   Eyes up.
   Watching closely.
   Here we go.
   I'm watching this one.
   Worth a look.
   That caught my eye.
   Good camera angle.
   There's a lot going on here.
   Quick read:
   Check the replay.
   That's golf.
   Look at the line.
   That's worth a second look.
   Okay, okay.
   A little drama here.
   I've got the scorecard open.
   I'm glued to this.
   From up here:
   That's one for the replay.
   I'm following along.
   Keeping tabs on this.
   Hold on, look at that.
   Nice view of it.
   Well, look at that.
   Eyes on the course.
   Camera got that one.
   Saving that angle in my head.
   Been watching this closely.
   That tells us something.
   Back to the action.
   There's the moment.
   Front row for this.
 `),
 good:lines(`
   Lovely.
   That'll do.
   Get in.
   Yes!
   Go on!
   Great to see.
   That's more like it.
   What a moment.
   Count it.
   I'll take that.
   Beautiful stuff.
   Nicely played.
   Strong stuff.
   I like that.
   That's solid.
   Love to see it.
   Nicely done.
   What a read.
   Very tidy.
   No complaints here.
   Well played.
   That makes me smile.
   Nothing wrong with that.
   Look at that!
   Big fan of that.
   That was worth watching.
   Not bad at all.
   That's a nice boost.
   Give them that one.
   Can't argue with that.
   Now we're talking.
   Proper golf.
 `),
 tough:lines(`
   Oof.
   Ah, that's rough.
   Oh no.
   Tough one.
   That's unlucky.
   Brutal.
   Felt that.
   Not ideal.
   That's a hard watch.
   Oh, that's difficult.
   That's a shame.
   Hang in there.
   That stings.
   Ah, man.
   Deep breath.
   That's a moment.
   Take a breath.
   Bad break.
   That hurts to watch.
   I winced.
   I've been there.
   Fist bump from the gallery.
   Shake that one off.
   Still with you.
   Not what you wanted.
   It'll happen.
   Keep the head up.
   Gotta reset.
   That'll take some getting over.
   I know that feeling.
   One at a time.
   We move.
 `),
};
const topics=lines(`
 The scorecard
 The rest of the round
 The next decision
 The next hole
 The next read
 The next swing
 The playing order
 The leaderboard
`);
const followups=lines(`
 is worth keeping an eye on.
 has my attention now.
 could still get interesting.
 is where I'm looking now.
 is one to watch.
 could tell us plenty.
 is staying on my radar.
 could be the fun part.
 is part of the story now.
 is what I'm following.
 is next on my watchlist.
 could change the mood.
 might have another surprise in it.
 has me curious.
 is on my mind.
 could make this even better.
`);
// These stay distinct from each other before substitution. Each group is
// used only when its input event actually warrants the reaction.
const banks={
 opening:lines(`
   Here for a little opening-hole drama.
   This gallery is ready for {hole}.
   The round starts with a clean card.
   Glad to catch the start of this round.
   Nobody has a score to defend on the opening tee.
   A fresh card leaves plenty of room for surprises.
   I've made it in time for {hole}.
   Looking forward to the first real read today.
   I've settled in to watch the start.
   The opening shot always feels bigger than it is.
   Starting from zero makes this one wide open.
   The gallery's ready when you are.
   That's a clean slate on the card.
   Let's see how this round gets under way.
   Plenty of golf ahead from {hole}.
   Opening tee first, score predictions later.
 `),
 water:lines(`
   Splash means a penalty and a fresh lie.
   The water has claimed one.
   That's a ball down and a drop coming.
   The replay won't make that splash any easier.
   That shot went in the water.
   The hazard has got the better of this swing.
   Put a water penalty on that hole.
   The bag's a ball lighter after that splash.
   Wet end to that shot.
   The water gets the last word there.
   That's the trouble with a water carry.
   The ball didn't stay on dry ground.
   Time to take the water relief and regroup.
   Nothing to fish out of that pond now.
   A splash in the replay is all you need to see.
   That water penalty changes the hole.
 `),
 out:lines(`
   That's beyond the boundary.
   The line has beaten the ball here.
   Out of bounds, not just a difficult lie.
   Count the penalty on that one.
   It won't matter how good the next lie looked.
   The ball is on the wrong side of the limit.
   That's not on the course anymore.
   Beyond the line means another go.
   That one crossed the edge of play.
   It's a penalty rather than a recovery shot.
   No path back from outside the boundary.
   The replay makes the boundary call clear.
   The course edge came into play.
   Mark that one out on the card.
   Looks like it's time to reset at the last spot.
   The white-stake side of the line isn't playable.
 `),
 big:lines(`
   What a result: {score}.
   That's {score} on the card.
   The gallery just saw {score}.
   Make {score} and the round changes in a hurry.
   A huge gain on the hole: {score}.
   They'll like seeing {score} on the card.
   They're putting {score} in the highlights.
   Put a star next to {score}.
   A lot to like about a finish like {score}.
   That card just got a lift from {score}.
   Call it what it is: {score}.
   File that {scoreBare} under highlights.
   Following up {score} is no small thing.
   Book a replay for {score}.
   Big news for the round: {score}.
   A card with {score} is one you remember.
 `),
 birdie:lines(`
   Birdie on the card.
   They found a stroke under par there.
   Give them a birdie for that hole.
   That's one shot gained.
   Birdie is a nice way to put that hole away.
   That's a birdie worth a replay.
   The hole ends one under par.
   One under on the hole is a good return.
   Birdie earned, not gifted.
   The birdie gives the card some momentum.
   That finish makes it a birdie.
   Good things happen when you take that birdie chance.
   Put a birdie in the highlights.
   Nothing wrong with banking a birdie.
   A stroke saved is a stroke saved. Birdie.
   Circle that birdie on the card.
 `),
 par:lines(`
   That's par in the book.
   They matched the hole's par in the end.
   A useful par to take away.
   The card stays level on that hole.
   That one is par, plain and simple.
   Call that a tidy par.
   A par keeps things moving along.
   No stroke dropped on that hole.
   Won't say no to a par.
   That's the hole done in even par.
   The finish was enough to get par.
   Par gets it safely on the card.
   Nothing fancy about a par that counts.
   That par keeps the score stable.
   That's what a par looks like on the replay.
   Under no obligation to apologise for a par.
 `),
 over:lines(`
   That's {score} on the hole.
   The card takes a hit from {score}.
   Mark it down as {score} and move on.
   One hole like {score} needn't decide the round.
   It's {score}, not the end of the round.
   That's the {scoreBare} recorded now.
   That hole goes down as {score}.
   Don't give that {scoreBare} a second life.
   No hiding {score} on the card.
   That {scoreBare} needs a quick reset.
   The hole's done, even if it's {score}.
   It's tough to have to write down {score}.
   They've got to leave that {scoreBare} behind them.
   Could've done without that {scoreBare}.
   The damage on the hole is {score}.
   It's {score} on the card, but the golf goes on.
 `),
 holed:lines(`
   The ball is in the cup.
   That's the hole finished.
   It dropped in the end.
   That'll go down as holed.
   The hole has its ball.
   That's down in the cup for sure.
   No more work needed on that hole.
   You can close the book on that hole.
   That cup did its job.
   Another ball down and another hole done.
   Once it drops, it's the card that counts.
   The ball's below the flag now.
   We got to see it fall.
   That finish belonged in the cup.
   There's the little drop we've been waiting for.
   Holed out and ready to move on.
 `),
 lead:lines(`
   First place is theirs right now.
   They're out in front on the board.
   That's the lead as things stand.
   Everyone else is chasing this score.
   They're setting the number to beat.
   They're the one to catch at the moment.
   The leaderboard has them on top.
   That's top of the standings.
   They're making the pace up front.
   The top line on the board is theirs.
   The lead hasn't been decided for good, but it's theirs now.
   A good place to be with golf still to play.
   The card is good enough for first at the moment.
   They have their nose in front on the scoreboard.
   There's a target out there now and it's their score.
   That's the number at the head of the field.
 `),
 tied:lines(`
   They're sharing {place} right now.
   The scoreboard shows a tie for {place}.
   No daylight between the scores tied at {place}.
   They're level with the others in {place}.
   There's company at {place} on the board.
   Put them down joint {place} for now.
   The tie at {place} is still in play.
   This is level scoring at {place}.
   They're part of the pack tied in {place}.
   The scores match for {place}.
   Equal scores, shared {place}.
   That's a tie with {place} beside it on the card.
   More than one name at {place}.
   The players in {place} are level on the card.
   It's shared {place}, not a position on their own.
   They sit tied for {place} on the current scores.
 `),
 trailing:lines(`
   They're in {place} with strokes to find.
   There's a score to chase from {place}.
   The card has them at {place} for now.
   They've got players ahead of them in {place}.
   A spot in {place} means the chase is on.
   They're sitting {place} on the leaderboard.
   That's {place} with work still to do.
   They've landed in {place} in the standings.
   The front is still ahead of them in {place}.
   There's no need to force things just because it's {place}.
   Keep a steady plan from {place}.
   {place} isn't the finish line.
   That's a place to build from: {place}.
   They're looking up the board from {place}.
   The current card reads {place} in the field.
   They're at {place} as the scores stand.
 `),
 tee:lines(`
   There's {total} from the tee.
   That opening swing carries {carry}.
   {total} all in on that tee shot.
   The tee shot finished with {roll} after landing.
   Mark {total} for that ball off the tee.
   That's the tee shot away and on the card.
   The flight from the tee was {carry}.
   That's {total} to the finish, not just the first bounce.
   They got the ball moving off the tee.
   Not every metre happens in the air; that tee shot ran {roll}.
   There's the opening strike on the replay.
   {total} after the tee shot settled.
   Keep an eye on the first bounce after that tee shot.
   The tee shot's done; the next lie is what counts.
   You can follow the whole launch from up here.
   {teeRead}
 `),
 fairway:lines(`
   {carry} of carry out of that fairway lie.
   Off short grass and {total} by the end.
   The fairway shot ran {roll} after the first bounce.
   That's {total} for the swing from the fairway.
   They struck it off the deck that time.
   The fairway gave them a look at the next landing area.
   The carry from the fairway was {carry}.
   {approachRead}
   {total} after that ball left the fairway.
   Clean view of that contact off short grass.
   Off the fairway and there it goes, {total} all in.
   That swing started right on the short stuff.
   Watch the launch on that one from the fairway.
   Beyond touchdown, that fairway shot moved {roll}.
   You can see the first bounce on the approach replay.
   That's another shot off the fairway in the book.
 `),
 green:lines(`
   That putt rolled {total}.
   {total} of roll for that one.
   The ball's stopped moving now.
   Worth seeing how it slowed near the end.
   The putt is finished at {total}.
   That was a read you could see in the replay.
   The rolling ball showed the pace from up here.
   Pace is part of the story on any putt.
   The ball covered {total} from the putter.
   Break is easy to underestimate on a putt.
   File that putt next to its starting line.
   The surface speed is half the puzzle.
   The cup wasn't the finish of that putt.
   There's plenty to learn from the roll on that one.
   A clear look at how the putt travelled.
   Watch the pace right at the end of that putt.
 `),
 rough:lines(`
   The strike came from the long stuff.
   That's {total} out of the rough.
   {carry} of carry from that rough lie.
   The rough shot found {roll} after touchdown.
   Harder to judge contact out of that grass.
   That's what the longer grass made them deal with.
   Played from the rough and gone {total}.
   You could see how it came out of that rough.
   That's a shot from longer grass on the card.
   The drone got a good look at that awkward lie.
   Nothing automatic about getting {carry} from the rough.
   It's not the same swing from thicker grass.
   The rough was part of the decision on that ball.
   Once it was out of the grass, it rolled {roll}.
   Keep the lie in mind when judging that shot from the rough.
   They played it from the long grass and finished {total} away.
 `),
 sand:lines(`
   That's a swing played from sand.
   {carry} of carry out of the bunker lie.
   The bunker shot went {total}.
   The sand was the starting point for that one.
   Sand shots look different from up here.
   {total} is the distance from that bunker shot.
   Watch where the sand and the ball separate.
   You can see the bunker strike quite clearly.
   There was {roll} after the sand shot touched down.
   That's the sand shot played at least.
   The ball started down in the bunker.
   The shot out of the sand had {carry} in the air.
   Think about the lie before judging a bunker swing.
   The bunker gave them something to think about on that one.
   That flight started right there in the sand.
   {total} from the original bunker position to the finish.
 `),
 close:lines(`
   Just {toCup} to the flag after that one.
   It pulled up {toCup} from the hole.
   That green finish leaves {toCup} to the cup.
   The ball is resting {toCup} from the target.
   Only {toCup} between that ball and the cup.
   Look at the leave: {toCup} to the flag.
   The putter comes out with {toCup} left.
   That's a green-side view with {toCup} still to play.
   It checked on the putting surface with {toCup} to go.
   No guessing where that finished. It's {toCup} away.
   The cup is close now, {toCup} away.
   It stayed on the green with {toCup} for the next shot.
   That one finished on the green, only {toCup} away.
   They left themselves {toCup} on the putting surface.
   The ball got within {toCup} and stayed there.
   From the drone you can see that last {toCup} to the hole.
 `),
 trouble:lines(`
   It found {finishLie} at the end.
   That's a recovery from {finishLie} next.
   The finish was in {finishLie}, not the short stuff.
   The ball has stopped in {finishLie}.
   Keep an eye on how they play out of {finishLie}.
   {finishLie} is the next problem to solve after that swing.
   There it is, sitting in {finishLie}.
   The shot finished in {finishLie}. Tougher lie now.
   A glimpse of {finishLie} right where it stopped.
   That one ran into {finishLie}.
   The ending lie is {finishLie} this time.
   The camera caught the ball stopping in {finishLie}.
   They have {finishLie} to contend with from here.
   Look at the finish of that ball in {finishLie}.
   The ball couldn't stay out of {finishLie} on that one.
   The next swing starts in {finishLie} after that finish.
 `),
 standing:lines(`
   Current card reads {roundScore}.
   That's {roundScore} for the round so far.
   The latest score on the board is {roundScore}.
   After the completed holes they're {roundScore}.
   The running score is {roundScore} now.
   Put {roundScore} on the score strip.
   You can see {roundScore} on that card now.
   The rounds board shows {roundScore}.
   Score update: {roundScore}.
   At this point on the card it's {roundScore}.
   The completed holes add up to {roundScore}.
   That puts the running card at {roundScore}.
   The score through the last hole is {roundScore}.
   That's a card sitting at {roundScore}.
   For the holes in the book, it's {roundScore}.
   They head to the tee at {roundScore}.
 `),
 shot:lines(`
   That shot travelled {total}.
   There's {carry} in the air for that strike.
   The ball travelled {roll} after contact with the ground.
   That's a shot on the card now.
   Worth watching the first bounce back.
   The ball came to rest after {total}.
   That angle showed the whole strike.
   The flight covered {carry} before it came down.
   {total} is the number from start to finish.
   We could see the swing and the landing from here.
   That's the latest shot finished.
   Take a look at where that ball settled.
   Save the landing in your mind for the next shot.
   It wasn't done moving at the first bounce.
   The run after landing was {roll}.
   The last metre is often more interesting than the first.
 `),
};
const contexts=Object.keys(banks);
const mood={
 opening:'general',water:'tough',out:'tough',big:'good',birdie:'good',par:'good',over:'tough',
 holed:'good',lead:'good',tied:'general',trailing:'general',tee:'general',fairway:'general',
 green:'general',rough:'general',sand:'general',shot:'general',standing:'general',close:'good',trouble:'tough',
};
const variantCount=32*16*topics.length*followups.length;
export const galleryCommentCount=variantCount*contexts.length;
function scoreLabel(score,ace){
 if(ace)return 'a hole-in-one';
 if(score===-3)return 'an albatross';
 if(score===-2)return 'an eagle';
 if(score<=-4)return Math.abs(score)+' under par';
 if(score===1)return 'a bogey';
 if(score===2)return 'a double bogey';
 if(score===3)return 'a triple bogey';
 return score+' over par';
}
const ordinal=n=>n+([11,12,13].includes(n%100)?'th':({1:'st',2:'nd',3:'rd'})[n%10]??'th');
const positive=(n)=>Number.isInteger(n)&&n>0;
const metres=(n,fallback)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=2500
 ?(n<10?Math.round(n*10)/10:Math.round(n))+' m':fallback;
function context(event){
 const {type, lie, result, score, position, tied, ace, loft}=event;
 if(type==='opening')return 'opening';
 if(result==='water'||result==='out')return result;
 if(type==='standing')return positive(position)?(tied?'tied':position===1?'lead':'trailing'):'standing';
 if(type==='holed'||result==='holed'){
  if(ace||score<=-2)return 'big';
  if(score===-1)return 'birdie';
  if(score===0)return 'par';
  if(score>0)return 'over';
  return 'holed';
 }
 if(result==='stopped'&&event.surface==='green'&&Number.isFinite(event.pinDistance)&&event.pinDistance<=3)return 'close';
 if(result==='stopped'&&loft&&event.surface!==lie&&['heavy','rough','sand'].includes(event.surface))return 'trouble';
 if(loft===false)return 'green';
 if(lie==='heavy')return 'rough';
 return ['tee','fairway','rough','sand'].includes(lie)?lie:lie==='green'&&loft!==true?'green':'shot';
}
function hash(seed,event){
 let h=2166136261;
 for(const c of [String(seed),event.type,event.hole,event.result,event.lie,event.loft,event.score,event.position,
   event.tied,event.ace,event.total,event.carry,event.rollout,event.surface,event.pinDistance,event.miss].join('|'))h=Math.imul(h^c.charCodeAt(0),16777619);
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);
 return (h^(h>>>16))>>>0;
}
const substitute=(s,fields)=>s.replace(/\{(\w+)\}/g,(_,key)=>fields[key]);
// Unseeded access for testing and cataloguing. Every index within a context
// selects a different triple of independently authored English phrases.
export function galleryTextAt(event,index=0){
 const kind=context(event),rows=banks[kind],starts=openings[mood[kind]];
 const i=wrap(Math.trunc(Number.isFinite(index)?index:0),variantCount);
 const a=i%rows.length,b=Math.floor(i/rows.length)%starts.length;
 const suffix=Math.floor(i/(rows.length*starts.length));
 const miss=Number.isFinite(event.miss)&&event.miss>=0?event.miss:null,offset=metres(miss,'a little way');
 const fields={
  hole:positive(event.hole)?'hole '+event.hole:'the first hole',
  place:positive(event.position)?ordinal(event.position):'a place',
  roundScore:event.score===0?'even par':Number.isInteger(event.score)?Math.abs(event.score)+(event.score<0?' under par':' over par'):'the posted total',
  score:scoreLabel(event.score,event.ace),
  scoreBare:scoreLabel(event.score,event.ace).replace(/^(?:an? )/,''),
  teeRead:miss===null?'The drone gave us the full tee swing.':
    miss<3?'Pretty close to plan on that drive, '+offset+' away at landing.':
    'That drive landed '+offset+' from the planned spot.',
  approachRead:miss===null?'The first bounce told you plenty about that approach.':
    miss<3?'Good approach line, '+offset+' from the planned landing.':
    'The approach came down '+offset+' away from plan.',
  toCup:metres(event.pinDistance,'a short putt'),
  finishLie:({heavy:'thick rough',rough:'the rough',sand:'a bunker'})[event.surface]??'a tougher lie',
  total:metres(event.total,'a fair distance'),
  carry:metres(event.carry,'a fair way'),
  roll:metres(event.rollout,'a little further'),
 };
 const body=substitute(rows[a],fields);
 const end=topics[suffix%topics.length]+' '+followups[Math.floor(suffix/topics.length)];
 // Do not suggest there are strokes left after the last result. Change the
 // final subject rather than reusing a misleading next-swing prediction.
 const closer=event.final?end.replace(/^(The next (?:hole|read|decision|swing)|The rest of the round)\b/,p=>({
  'The next hole':'The last hole','The next read':'The final approach',
  'The next decision':'That last decision','The next swing':'The last swing','The rest of the round':'The full round',
 })[p]):end;
 // Reacting in three short beats reads like chat, not a match report.
 return starts[b]+' '+body+' '+closer;
}
export function galleryComment(seed,event={},index=0){
 const salt=hash(seed,event),shift=Math.trunc(Number.isFinite(index)?index:0);
 const nameId=(salt>>>11)^(salt>>>1)^0x1B39A;
 return {
  name:galleryName(nameId+Math.imul(shift,27343)),
  text:galleryTextAt(event,salt+Math.imul(shift,32233)),
 };
}
