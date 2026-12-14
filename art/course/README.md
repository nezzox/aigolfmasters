# Blender ocean and ball
Generate the browser assets and the 64×64 Blender Ocean spectrum, without downloading anything:

```sh
blender -b -t 3 --python art/course/build_coastal_props.py -- golf-render-lab/assets
```

The measured coast controls water level, shore foam and decorative rock placement. The Blender water shelf, Blender spectrum, rock variants, and 42.7 mm dimpled ball are visual assets only. The lab reads the original round trajectory and terrain dimensions unchanged. Rolling spin in the demo is visual interpolation from the existing shot frames.

## Survey-anchored Pebble 7 strata

```sh
node art/course/sample_pebble_7_coast.mjs .qa/strata/input.json
blender -b -t 3 --python art/course/build_pebble_7_cliffs.py -- .qa/strata/input.json golf-render-lab/assets/pebble-7-cliffs.glb
node golf-render-lab/verify-coast-asset.mjs
```

A single compressed visual shell follows the surveyed coastline, with bedding, recesses, a wet base and rooted cliff grass. The original course provides all heights, lies and collisions. The shell's composition fades out near mapped playing surfaces. `?coast=original` on the preview switches back to the previous coast for browser comparison.
