# Mycelium Deep Blender source

All course-specific scenery geometry and palette are original and built in Blender. The script constructs
three species of hand-shaped mushroom forms, two quartz colonies, shelves and corals, substrate and
bedrock clusters, and a continuous cavern roof with glowing mineral veins and hung limestone.
An editable Blender scene, exhibit render and asset manifest are written to the output directory.
No packaged or third-party assets are used.

From the game root, on Blender 4.5+:

```sh
blender -b -t 4 --python art/course/mycelium-deep/sculpt_mycelium.py -- ../AI-Golf-Masters-Mycelium-Deep --render
cp ../AI-Golf-Masters-Mycelium-Deep/mycelium-deep-meshes.mjs ./
```

Runtime vertices are signed millimetres, indexed, Y up. Palette entry four maps to the game's material
slot. The exported set uses material 45 only for glow features, not entire shapes. Normalized meshes span
Y from zero and center around their horizontal bounds; the course provides each element's metric scale.
Only the roof uses an explicit fixed altitude. Ground models take their base from dry placement shelves,
and all scenery is outside playable terrain. The route itself, surface contours and pools are separately
authored as coherent collision geometry in `courses/mycelium-deep.mjs`.
