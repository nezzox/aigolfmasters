# Ragnarök volcanic kit

These original assets are created in Blender as six editable prefabs. They are
separate from the playable terrain, animated lava pools and course hazard rules.

- **Snag**: tapered wind-bent trunk with carbonized forks, root flare, splintered
  tips and visible weathered heartwood.
- **Stump**: low radial roots, burned heartwood rings and uneven shards.
- **Basalt**: nine jointed polygonal columns, staggered crowns and eroded chips.
- **Obsidian**: a taller angular glass-like silhouette with layered fracture
  surfaces; no translucent surfaces to sort at runtime.
- **Cinder**: oxidized loose clinker and fractured cooling crust.
- **Fissure**: a narrow glowing seam framed by scorched rock. The solid model
  is cosmetic scenery and does not replace a playable lava hazard.

## Rebuild and verify

Export to a separate directory to retain the editable Blender file, kit render,
JSON bounds and material metadata:

```sh
blender -b --python art/course/ragnarok/forge_kit.py -- OUT --render
```

Copy `OUT/ragnarok-meshes.mjs` to the project root and run:

```sh
node art/course/ragnarok/verify_kit.mjs
```

The game export uses X/Z horizontal, Y-up indexed integer millimetres. Each
footprint is centered and all objects have a lowest vertex at grade; physical
dimensions are scaled to the footprint authored by the course. Materials 21
and 23 are ordinary solid/metal candidates, and 45 marks only the glowing
fissure faces. The stage and lights in the Blender source and render are not
included in the game data.
