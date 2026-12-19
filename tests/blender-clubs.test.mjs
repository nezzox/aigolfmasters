import test from 'node:test';
import assert from 'node:assert/strict';
import {blenderClub,blenderClubCount,clubThumbnail} from '../blender-club-kit.mjs';
import {starterClubs,shopClubs,clubBrands,clubById} from '../equipment.mjs';

test('Blender pack covers every original and branded club, within the contact envelope',()=>{
 const all=[...starterClubs,...shopClubs];
 assert.equal(blenderClubCount,all.length);
 assert.equal(all.length,476);
 const silhouettes=new Set();
 for(const club of all){
  const m=blenderClub(club);
  assert.equal(m.id,club.id);
  assert.ok(m.triangles.length<=300);
  assert.ok(m.verts.length<256);
  assert.deepEqual(m.verts[0].p,[0,0,.005]);
  for(const {p,n} of m.verts){
   assert.ok(p.every(Number.isFinite)&&n.every(Number.isFinite));
   assert.ok(Math.abs(p[0])<.09 && Math.abs(p[1])<.046 && p[2]>-.13 && p[2]<.034);
   assert.ok(Math.hypot(...n)>.95 && Math.hypot(...n)<1.02);
  }
  for(const [a,b,c,mat] of m.triangles)
   assert.ok(new Set([a,b,c]).size===3&&a<m.verts.length&&b<m.verts.length&&c<m.verts.length&&mat<m.palette.length);
  const fingerprint=JSON.stringify(m.verts.map(v=>v.p));
  assert.ok(!silhouettes.has(fingerprint),club.id+' duplicates another geometry');
  silhouettes.add(fingerprint);
 }
});

test('club thumbnails use unique Blender silhouettes and the deterministic stock fallback',()=>{
 const pictures=new Set(clubBrands.map(b=>clubThumbnail(clubById(b.id+'/driver'))));
 assert.equal(pictures.size,clubBrands.length);
 for(const uri of pictures){
  const svg=decodeURIComponent(uri.split(',')[1]);
  assert.match(svg,/^<svg/);
  assert.ok((svg.match(/<path/g)||[]).length>20);
  assert.doesNotMatch(svg,/NaN|Infinity|<script/);
 }
 assert.equal(blenderClub(undefined,'putter').id,'starter/putter');
});
