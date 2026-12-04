import test from 'node:test';
import assert from 'node:assert/strict';
import {
 bagSlots, starterClubs, starterBag, clubBrands, shopClubs,
 clubById, normalizeBag, starterClubIndex, clubSummary,
} from '../equipment.mjs';

test('starter bag has 14 sensible slots and preserves all five original wire positions and physics',()=>{
 assert.equal(starterBag.length,14);
 assert.equal(new Set(bagSlots).size,14);
 assert.deepEqual(starterBag.map(id=>clubById(id).slot),[...bagSlots]);
 assert.deepEqual(starterClubs.slice(0,5).map(({name,carry,roll,loft})=>[name,carry,roll,loft]),[
  ['Driver',231,23,20],['5-iron',169,12,25],['Pitching wedge',105,6,28],
  ['Sand wedge',65,3.2,25],['Putter',24,0,0],
 ]);
 assert.deepEqual(starterBag.map(id=>clubById(id).kind),[
  'driver','wood','wood','hybrid','iron','iron','iron','iron','iron','wedge','wedge','wedge','wedge','putter',
 ]);
 const carries=starterBag.map(id=>clubById(id).carry);
 assert(carries.every((carry,i)=>i===0||carry<carries[i-1]));
});

test('each fictional brand fills every bag slot with distinct usable equipment',()=>{
 assert.equal(clubBrands.length,33);
 assert.equal(shopClubs.length,33*14);
 for(const name of ['Ball-away','CustomMade','Pong','Python','Billson']){
  assert(clubBrands.some(b=>b.name===name));
 }
 const all=[...starterClubs,...shopClubs];
 assert.equal(new Set(all.map(c=>c.id)).size,all.length);
 assert.equal(new Set(all.map(c=>c.label)).size,all.length);
 for(const brand of clubBrands){
  const lineup=shopClubs.filter(c=>c.brandId===brand.id);
  assert.deepEqual(new Set(lineup.map(c=>c.slot)),new Set(bagSlots));
  for(const club of lineup){
   const starter=starterClubs[starterClubIndex(club.id)];
   assert.equal(starter.slot,club.slot);
   assert.equal(starter.kind,club.kind);
   assert(club.price>=350&&club.price<=1900);
   assert(club.carry>0&&Number.isFinite(club.carry));
   assert(club.forgiveness>=.75&&club.forgiveness<=1.25);
   if(club.kind==='putter')assert.equal(club.loft+club.roll,0);
   else assert(club.loft>0&&club.roll>0);
  }
 }
 for(const slot of bagSlots){
  const sameSlot=all.filter(c=>c.slot===slot);
  const stats=sameSlot.map(c=>[c.carry,c.roll,c.loft,c.forgiveness,c.workability,c.spinResponse,c.bunkerRecovery].join('/'));
  assert.equal(new Set(stats).size,sameSlot.length,slot+' has identical versions');
 }
});

test('bag replaces existing club in the same slot and repairs unknown or partial saves',()=>{
 assert.deepEqual(normalizeBag(null),starterBag);
 const bag=normalizeBag(['python/driver','pong/driver','billson/putter','typo/wood-3',null]);
 assert.equal(bag.length,14);
 assert.equal(bag[0],'python/driver');
 assert.equal(bag[1],'starter/wood-3');
 assert.equal(bag[13],'billson/putter');
 assert.deepEqual(normalizeBag(bag),bag);
 assert.equal(starterClubIndex('typo/wood-3'),-1);
 assert.equal(starterClubIndex('billson/putter'),4);
 assert.equal(clubById('constructor'),null);
});

test('shop stats communicate the tradeoff and do not claim a putter spins the shot',()=>{
 const driver=clubSummary(clubById('python/driver'));
 assert(driver.includes('Carry +9%'));
 assert(driver.includes('Strike spread +15%'));
 const putter=clubSummary(clubById('pong/putter'));
 assert.equal(putter.length,2);
 assert(putter.includes('Strike spread −22%'));
 assert.deepEqual(clubSummary(null),[]);
});
