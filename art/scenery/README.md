# Blender vegetation for the golf renderer

The tree shelf is original procedural art authored in Blender. It has two
silhouettes each for windswept cypress/hawthorn, Scots pine, broadleaf, and
palms; each tree has a simpler distant mesh. Dense folded leaf sprays, tapered
forked stems, and colour baked at each vertex replace transparent green
cross-planes. Two silhouettes each of heather and leafy shrub round out the
near course cover. No stock images or imported models are used.

Regenerate the compressed glTF with Blender 4.5 (optional `--blend` also
writes an editable Blender scene alongside it; don't commit the .blend):

```sh
blender -b -t 4 --python art/scenery/build_vegetation.py -- golf-render-lab/assets
```

The browser loads the one Draco GLB with the existing bundled loader.
`installVegetation(scene,loaded,hole,ground,{anchor,radius})` attaches a
disposable Three.js group. For example, `anchor: hole.pin, radius: 130`
makes the green area the most detailed. Omit radius to keep all established
tree placements. Small understory uses the existing safe rough-bed
placement, with a near mesh count cap. For a full-round camera, choose a
representative anchor; no collision or turf changes are involved.

The meshes use original survey/Pacific/old-course tree identities and
positions, original tree base and the direction of their upper trunk. Read
the original collision shapes only: the new foliage and trunks do not
register collision geometry. LOD and shadow distance are decided when the
hole is installed; there is no mid-shot network fetch, reconstruction, or
texture upload. Existing authored vegetation must be excluded
from that installer's draw layer where it would duplicate these meshes.

Verify the GLB and placement of the first hole for all twenty published
courses (Pebble uses hole 7), with the original browser data and Draco loader:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
node golf-render-lab/verify-vegetation.mjs
```

Use `PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs` to point to
an existing Playwright installation, and optionally
`VEGETATION_SCREENSHOT=/tmp/plant-lineup.png` for the art check.
