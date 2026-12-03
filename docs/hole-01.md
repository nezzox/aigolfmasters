# First playable slice: Burn
Solo, tee to cup, on a hand-authored reconstruction of Old Course hole 1, circa the 2022 championship routing. Reference: https://www.theopen.com/st-andrews-150th-open/course-guide (375 yards, broad shared fairway, Swilcan Burn before green). Not surveyed; no third-party art or course branding assets are bundled. Do not invent a bunker on this hole. Coordinates are local meters, not georeferenced.

Acceptance: robot creation with 50 allocated skill steps, flyover, overhead pencil planner with reachable first-landing target and draggable curve, signed spin, then automatic 3D swing and tracked ball. Ball interacts with terrain, wetness, wind, rough, water, boundary and cup. Show score and reward, and support replaying the hole. No online rooms or complete course for this slice.

## Surveyed terrain follow-up

A [Scottish National LiDAR DTM tile](https://srsp-open-data.s3.eu-west-2.amazonaws.com/lidar/national-lidar-programme/dtm/27700/gridded/NO5017_50cm_DTM_ScotlandNationalLiDAR.tif) covering the approximate first tee and green has been sampled: NO5017, 0.5 m grid, EPSG:27700, bounds (350000, 717000, 351000, 718000). The current build does not use this raster. Before importing it, confirm acquisition date and attribution, georeference precise tee/green and surface geometry, and validate playable green microcontours separately.
