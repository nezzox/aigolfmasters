import test from 'node:test';
import assert from 'node:assert/strict';
import {stableTerrainGLSL} from '../stable-terrain.mjs';

test('stable ground material uses the existing lie atlas and explicit mip sampling without derivatives',()=>{
 const shader=stableTerrainGLSL(.054);
 assert.match(shader,/if\(stableGround&&material==1\)/);
 assert.match(shader,/distance\(pos.xz,cupCentre\)<0.054/);
 assert.match(shader,/textureLod\(sourcePaint,uv,mip\)/);
 assert.match(shader,/textureLod\(detailTurfMap,uv,0\.\)/);
 assert.doesNotMatch(shader,/\b(?:fwidth|dFdx|dFdy|texture|textureGrad|visibility)\s*\(/);
});
