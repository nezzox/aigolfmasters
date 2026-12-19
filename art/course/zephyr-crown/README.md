# Zephyr Crown Blender kit

Original, editable collection roots for the floating stone shelves, pearl ruins, terraced flower planters, lanterns and airships. The course itself is authored in `courses/zephyr-crown.mjs`: 18 hand-routed holes across six districts, with true out-of-bounds gaps and separately seated scenery outside playable lies.

From the game root:

```sh
blender -b --python art/course/zephyr-crown/sky_kit.py -- /path/to/asset-workspace --render
```

This saves the source `.blend`, a studio preview and a mesh manifest to that workspace. Copy its `zephyr-crown-meshes.mjs` to the game root if the kit changes. The export only contains prefab artwork, not the exhibit stage/camera, and uses indexed millimetres, game Y-up, and bottom-centred bounds for deterministic placement. All meshes and materials are original Blender geometry.

`node --test tests/zephyr-crown.test.mjs` samples the terrain/rock boundaries and placed footprints and uses the production simulator to verify stock-club, zero-skill routes to each green.
