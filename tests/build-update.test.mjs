import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {newerBuild,updateUrl} from '../build-update.mjs';

test('manifest only signals a valid different release',()=>{
 assert.equal(newerBuild('a1',{build:'a1'}),null);
 assert.equal(newerBuild('a1',{build:'a2'}),'a2');
 assert.equal(newerBuild('a1',{build:'https://test.example/'}),null);
 assert.equal(newerBuild('a1',null),null);
 assert.equal(newerBuild(undefined,{build:'a2'}),null);
});
test('update stays on the same origin and preserves other game URL state',()=>{
 const url=updateUrl('https://nezzox.github.io/aigolfmasters/?mode=solo&build=a1#round','a2');
 assert.equal(url.href,'https://nezzox.github.io/aigolfmasters/?mode=solo&build=a2#round');
 assert.throws(()=>updateUrl(url.href,'../'),/Invalid/);
});
test('release stamp in HTML matches the small version manifest',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../version.json',import.meta.url),'utf8'));
 const index=await readFile(new URL('../index.html',import.meta.url),'utf8');
 assert.equal(index.match(/<meta name="agm-build" content="([^"]+)">/)?.[1],manifest.build);
});
test('archived multiplayer pages use the compatibility-aware update control',async()=>{
 for(const protocol of [3,4,5,6,7,8,9,10,11,12,13,14,15]){
  const html=await readFile(new URL('../compat-v'+protocol+'.html',import.meta.url),'utf8');
  const build=html.match(/<meta name="agm-build" content="([^"]+)">/)[1];
  const importMap=html.match(/<script type="importmap">([^<]+)<\/script>/);
  assert(importMap&&importMap.index<html.indexOf('<script type="module"'), 'Import map must precede modules');
  assert.match(html,/<meta name="agm-compatibility"/);
  assert.match(JSON.parse(importMap[1]).imports[`./releases/${build}/build-update.mjs`],/^\.\/build-update\.mjs\?v=/);
 }
});
