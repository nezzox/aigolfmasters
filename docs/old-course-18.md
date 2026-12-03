# The Old Course at St Andrews · Full 18-hole edition

## Routing and yardages

Hole names, pars, specific obstacles and yardages are referenced to [The R&A’s 150th Open hole-by-hole guide](https://www.theopen.com/st-andrews-150th-open/course-guide). This is the 2022 championship yardage reference (not a current visitor-tee scorecard). Game numbers are converted to metres; the first two holes retain their previous 343 m and 413 m layouts. The venue has not endorsed this recreation.

For holes 3–18, the route centerlines and bearings, shared-green polygons, tee and active-pin anchors, and nearby bunker locations derive from © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), made available under the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The separately published derivative database is [old-course-osm-data.mjs](../old-course-osm-data.mjs), also under ODbL 1.0. It records the OSM way IDs, local projection and source coordinates of route starts, mapped green outlines and simplified hazard proportions. A longitudinal scale factor aligns the map geometry to the championship playing lengths; mapped pin positions are fixed anchors, not live commissions. Bunker profiles, lipped sand depths, tee boxes, fairway width/mowing lines, boundaries, paths, vegetation and structures remain modeled approximations. Only Hell Bunker is explicitly named in the selected OSM features; other named hazard associations use The R&A’s descriptions and nearest suitable mapped candidate. The Road Hole and home stretch use handcrafted road, wall, Burn, bridge and Valley of Sin details.

To regenerate the layout database, run the Overpass query in [build-old-course-layouts.py](../scripts/build-old-course-layouts.py) (data obtained 3 December 2026; Overpass snapshot 31 May 2026 UTC) and pass its JSON result to the script. It requires Python and pyproj. No venue photos, video, official imagery, maps or logos are bundled.

## Elevation

Holes 3–18 use the [Scottish Public Sector LiDAR Phase 5 DTM](https://www.data.gov.uk/dataset/78daa005-99d9-4f9f-ac0a-29dd52c59d66/lidar-for-scotland-phase-5-dtm), via the [Scottish Remote Sensing Portal](https://remotesensingdata.gov.scot/about) and [Registry of Open Data on AWS](https://registry.opendata.aws/scottish-lidar/). Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

Input tiles (0.50 m GeoTIFF, British National Grid, EPSG:27700; accessed 3 December 2026):

- [NO41NE Phase 5 DTM](https://srsp-open-data.s3.eu-west-2.amazonaws.com/lidar/phase-5/dtm/27700/gridded/NO41NE_50CM_DTM_PHASE5.tif)
- [NO51NW Phase 5 DTM](https://srsp-open-data.s3.eu-west-2.amazonaws.com/lidar/phase-5/dtm/27700/gridded/NO51NW_50CM_DTM_PHASE5.tif)

[build-old-course-terrain.py](../scripts/build-old-course-terrain.py) uses a local median across source pixels at a 10 m sampling interval. All 36,960 grid cells had valid source values. The exported runtime grid uses 0.125 m elevation quantization; it is not raw LiDAR. Terrain is shared between shot physics, planner slope sampling and the visual mesh. Synthesized surface additions provide bunker faces, readable green slopes, closely leveled tee surrounds and distinctive features such as the Valley of Sin and Swilcan Burn; there is no centimetre-level claim. Notes for the original opening holes: [Burn](hole-01.md) and [Dyke](hole-02.md).
