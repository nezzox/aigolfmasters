# Club Atelier

Original Blender assets for the 14 Starter clubs and all 33 fantasy brands in
AI Golf Masters. The editable source covers 476 different heads, with lofted
silhouettes, milled faces, and lineup-specific inlays and finishes. A brand
shares its visual language while its fairway woods, irons, wedges, and putters
remain individually modeled.

Build the browser mesh pack using Blender 4.5 from the repository root:

```sh
blender -b -t 2 -P art/club/build_clubs.py
# Optional: create the editable pro-shop collection with shaft and grip assemblies.
blender -b -t 2 -P art/club/build_clubs.py -- --blend /tmp/golf-club-atelier.blend
```

The embedded pack is 1.72 MB before HTTP compression. Only held, parked, or
browsed clubs are decoded into meshes and thumbnails. Asset coordinates attach
to the existing animated golf rig. The editable Blender shafts are reference
assemblies; gameplay shafts remain driven by the original wrist and contact
frames. There are no changes to club IDs, shop prices, save format, or physics.
Artwork is original to AI Golf Masters; no third-party graphics or marks.
