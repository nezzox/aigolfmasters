# World materials and scenery

The browser builds the terrain and scenery from the local course coordinates. The coastline, town and course are visual reconstructions, not surveyed or officially endorsed. No course logos or official imagery are bundled. Actual grade and survey sources are discussed in [hole 01](hole-01.md).

The bundled photographic maps are all licensed CC0 by the artists and Poly Haven. The panorama depicts generic open skies, not a purported photograph of St Andrews. These are WebP derivatives reduced from their originals, with the ground maps used as grayscale detail over the course's own material colours.

- [Leafy Grass](https://polyhaven.com/a/leafy_grass) — Charlotte Baglioni, turf detail.
- [Grass Ground](https://polyhaven.com/a/grass_ground) — Charlotte Baglioni, rough/ground detail.
- [Medieval Wall 02](https://polyhaven.com/a/medieval_wall_02) — Rob Tuytel, masonry detail.
- [Kloofendal 38d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) — Greg Zaal, Jarod Guest, sky and reflections.

Ground textures use anisotropic filtering when available to preserve detail at
playing-camera angles. Taller rough grass uses an original, deterministic,
runtime-generated texture and wind-bent meshes. Grass, cloud breaks, rain,
reflections and foam are visual only; the shot simulation still uses the shared
course and weather definitions.

The outside of the playing corridor has a mown collar, dry fescue, darker sedge
and heather patches. Small-scale habitat fields shape those layers without
changing the lie used for play. Hawthorn, sycamore and Scots-pine inspired
silhouettes use tapered 3D trunks/roots and an original procedural leaf atlas;
the first fairway remains open as befits the links location.
