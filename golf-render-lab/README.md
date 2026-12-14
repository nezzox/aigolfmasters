# AI Golf Masters · isolated rendering experiment

Start a repository-root static HTTP server:

```sh
python3 -m http.server 8743 --bind 127.0.0.1
```

Open <http://127.0.0.1:8743/golf-render-lab/>. Choose from all 20 courses and 18 holes per course. **Prova putt** stages the robot and a real putt on the selected green; **Vy** rotates through available cameras. Direct links use `?course=augusta-national&hole=12`. The original Pebble 7 reference is still the default. This is a render lab, not a fully playable build. No sign-in, networking, saved state, data migrations, or production navigation.

- Uses Pebble Beach hole 7 from existing **USGS 3DEP 5 m terrain** and game course functions (OSM feature data already credited in the course package). Gameplay mesh samples the existing height/lie data. Outer terrain uses the survey-derived Pacific render utility.
- The Blender GLB has 16 rigid pivot groups driven at runtime by the existing pose routine. The surrounding materials, sky, saltwater, wind, grass and lighting are independent of gameplay simulation.
- The built-in putt runs existing `simulate` unchanged, renders its existing frames and ends at the original 257-frame fixture position. No ball, terrain, collision, profile, or save settings are changed here.
- Near grass is geometric Blender fescue, not texture cards. The coast uses a Blender water shelf, an Ocean modifier spectrum, and modeled shore stones. Water and turf materials move only in the renderer. The dimpled ball and putter are Blender meshes; their gameplay positions and physics are unchanged. See [coastal build notes](../art/course/README.md).
- Vendored Three.js 0.180.0/GLTFLoader from the [official npm archive](https://registry.npmjs.org/three/-/three-0.180.0.tgz), MIT license bundled. The archive SHA-512 is `a3eab2700319ae1f93b04d351aa594c5420a47500bd12f29abbcc3918390c3c1aa7d7f1bf15a022985281db8625f98feee1afc5ecb870d553afa09102502a0f7`. No browser CDN requests.
- Regenerate original mesh and editable .blend using Blender 4.5: `blender -b -t 4 --python art/robot/build_links_robot.py -- golf-render-lab/assets`. The built .blend is not required by the browser.

## Evidence

With installed Playwright:

```sh
node golf-render-lab/verify.mjs
```

Set `PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs` to use an existing installation, `SOFTWARE_WEBGL=1` for fallback, or `LAB_URL` to test an authorized build elsewhere. The check captures three 1600×900 frames plus an emulated 390×844 mobile view; compares displayed stop location and timeline against direct original simulation; fails on browser errors. Frame intervals are local measurements, not guaranteed game or phone performance.

## Blender dry-land overlay

The near terrain is now a Blender GLB authored from sampled game data and
the original bunker-, green-, and fairway-outline constraints. Its five
PBR materials include independently baked repeat albedo + normals. The
root-cut edge is a small **render-only** treatment at the true mapped
bunker edge. Reusable geometric fescue variants receive and, near the
camera, cast matching time-dependent grass shadows. The far terrain
retains the existing survey renderer. No visual mesh writes to the
source survey, player files, or collision logic.

Rebuild the Blender artifact without writing to gameplay or survey data:

```sh
node art/terrain/sample_pebble_7.mjs .qa/dryland/pebble-7.json
blender -b -t 6 --python art/terrain/build_pebble_7.py -- \
  .qa/dryland/pebble-7.json .qa/dryland
cp .qa/dryland/pebble-7-dryland.glb golf-render-lab/assets/
```

The generated .blend and source sample stay under .qa. The glTF Draco
decoder is served locally, bundled with Three.js 0.180.0 from the same
verified archive noted above. It is developed by Google and the Apache
2.0 license is bundled alongside the decoder.

The browser test additionally casts rays against the **actual rendered
Blender mesh**, checking each material against a known in-game lie and
the render elevation at start, cup and result against the unchanged
game data. The helper is an inspection tool; it does not participate in
ball motion.

Short sward uses three separate repeated blade maps baked in Blender:
rough with coarse blade contrast and sculpted near undergrowth,
closely cut fairway, and fine even putting grass. The original
long fescue, contours, ball behavior and mowing patterns remain intact.
Regenerate: `blender -b -t 3 --python art/terrain/build_sward.py -- golf-render-lab/assets`.

## Blender robot refinement

The off-white golfer is built from curved ceramic shells with real gasket
seams, hinge collars, inset panel hardware, short harness runs and crossed
boot laces. Paint wear is baked into independent albedo, normal and
roughness maps. The smoked visor and dark joint material stay separate.

```sh
blender -b -t 6 --python art/robot/build_links_robot.py -- .qa/robot-detail
cp .qa/robot-detail/links-golfer.glb golf-render-lab/assets/
node golf-render-lab/verify-robot-asset.mjs
```

The `.blend` retains all editable pieces. Only the exported browser mesh
groups details with the same material **within each existing rigid
pivot**. The Draco export uses the local codec already loaded for the
terrain. To compare bind transforms with the prior GLB, pass its path to
the asset verifier. The animation, hand/shaft fitting and runtime waist
bridge still come from the existing preview, untouched by this art pass.


## Regional art across the whole catalog

A terrain grid samples the original playing heights and lies with dense
geometry near the selected green and a wider continuous backdrop. Surface
materials, rooted bunker edges, regional ground cover, mapped water and
buildings are render-only. The Blender library comprises regional tree and
bush families and modular doors, stonework, roofs, windows and other fittings.
The building shells use original mapped footprints where available; the
Old Course sample town follows its existing authored landmarks, not a new
architectural survey. Only mapped/verified wet or steep positions receive
the relevant inland or coastal dressing. Not all holes have houses, trees
or water by design. Generic coasts reuse the kit; Pebble 7 retains its
hand-finished contiguous cliff and shots.

```sh
node golf-render-lab/verify-catalog.mjs
node golf-render-lab/verify-catalog-browser.mjs
node --test golf-render-lab/landforms.test.mjs
```

The catalog geometry test checks putting positions and grid coverage on all
360 holes. The browser test opens a representative hole on every course,
checks the mobile layout and replays original putt trajectories on three
courses. The core game entry point, course files, gameplay physics and
save data are not modified by the preview.
