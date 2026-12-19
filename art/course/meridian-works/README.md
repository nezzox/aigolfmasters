# The Meridian Works: original observatory kit

`observatory_kit.py` builds ten editable prop collections in Blender. It uses no imported meshes, texture images, or non-redistributable sources. The Blender gallery ground and lighting are preview-only.

Rebuild from the game checkout with Blender 4.5:

```sh
out=/tmp/meridian-works
blender -b --python art/course/meridian-works/observatory_kit.py -- "$out" --render
cp "$out/meridian-works-meshes.mjs" meridian-works-meshes.mjs
node --test tests/meridian-works.test.mjs
```

The Blender project and optional render are in the output directory alongside the native mesh module and a JSON manifest. The runtime geometry uses centred X/Z, a zero-height ground footprint, integer millimetre positions in game Y-up coordinates, and indexed triangles grouped by palette index. Every playable contour, pool and pad is authored in `courses/meridian-works.mjs`; the game fits the grounded props to their full rectangular footprints.
