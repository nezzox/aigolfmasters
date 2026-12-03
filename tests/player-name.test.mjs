import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanPlayerName} from '../player-name.mjs';

test('player name trims and normalizes Unicode without changing case or internal spaces',()=>{
 assert.equal(cleanPlayerName('   Jose\u0301  北   '),'José  北');
 assert.equal(cleanPlayerName('千夏'),'千夏');
 assert.equal(cleanPlayerName('🏌️ Jo'),'🏌️ Jo');
 assert.equal(cleanPlayerName('😀'.repeat(24)),'😀'.repeat(24));
});
test('player name rejects missing input, out-of-range length, control and bidi formatting',()=>{
 for(const bad of ['',null,12,'   ','A','😀','x'.repeat(25),'A\u0000B','A\u202EB','A\u200FB','A\nB']){
  assert.equal(cleanPlayerName(bad),null);
 }
});
