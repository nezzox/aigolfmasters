# Blender course architecture kit

The kit is a standalone render asset, not a game-rule change. Original mapped
building rings and courtyard holes provide the plan. Roof heights, facade
styles and fitting positions are illustrative, not architectural surveys.
Pebble 7 has no mapped buildings; it is deliberately not decorated with a
made-up house. The original St Andrews #1/#18 clubhouse bases use the
coordinates and dimensions already authored in `world-art.mjs`; nearby compact
town rows follow those same existing street lines and are labeled authored.
On Old Course holes lacking a scenery polygon and these authored landmarks, the
adapter safely installs nothing.

- The Blender file authors facade modules (sash windows, doors, pediments,
  roof gutters, masonry fittings, downspouts, chimney caps) and tileable
  PBR albedo/normal pairs for ashlar, timber, brick, painted walls, slate,
  terracotta and metal roofs. Blender preserves editable components; the
  browser gets a small Draco/WebP GLB.
- Render-only shell meshes use exact original outline segments, including
  source voids, plus region-specific roof treatments. Decorative projections
  and interior glass look are artistic. Fittings are batched as instanced
  groups; distance and a 900-fitting cap bound rendering.
- `const kit = await loadBuildings()` preloads during hole preparation.
  `installBuildings(scene, kit, {...hole, courseId:id}, height, {anchor, radius})`
  returns `{count, triangles, instances, group, plan, sites, dispose}`. The
  optional `includeExistingLandmarks:false` excludes legacy special
  surveyed heroes if they are drawn by another renderer. `sites` contains
  serializable `camera` and `target` coordinates for each nearby scene
  showcase. `dispose` removes the installation without deleting the shared kit.
- Standalone visual test: `/golf-render-lab/buildings-preview.html?course=pebble`
  (also `links`, `sand`, `old`). This is not a new game entry point.

```sh
blender -b -t 6 --python art/scenery/build_course_buildings.py -- .qa/buildings
cp .qa/buildings/course-buildings.glb golf-render-lab/assets/
node --test golf-render-lab/verify-buildings.test.mjs
```

## Clubhouse forecourts

```sh
blender -b -t 3 --python art/scenery/build_clubhouse_yard.py -- golf-render-lab/assets/clubhouse-yard.glb
node --test golf-render-lab/clubhouse-yard.test.mjs
node golf-render-lab/verify-yard-browser.mjs
```

Parked estate cars, two-seat golf carts with clubs, teak benches, planted
pots, bag stands and wayfinding are authored in Blender. Placement requires
safe flat land beside existing buildings, checks each item's whole footprint
and avoids the tee, green, fairway, bunkers and water. At most three small
courtyards are dressed per hole. The shared gravel apron follows only
approved visual ground; it does not change playing lies or physics.
`Vy` adds yard and golf-cart angles only on holes with a dressed yard.
