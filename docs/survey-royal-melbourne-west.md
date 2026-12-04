# Royal Melbourne West: relief notes

**Status: modeled.** These 18 route profiles are original modeling controls,
not a digital terrain model, a survey, or a calibrated game green. Height
values are artist-selected metres above or below the corresponding tee
(`y=0`). `t` runs from the tee to the center of the mapped green by arc
length along each OpenStreetMap hole route. Confidence refers to macro
shape (e.g. whether an approach climbs), never to a certified height.
The route and each model's landmarks remain coordinate-anchored; neither
exact bunker lips nor the member-course pin position on any given day
can be recovered from this profile.

## References and reproduction

- [Official club West Course guide and photographs](https://www.royalmelbourne.com.au/courses/the-west-course/)
  identify **West** (not the mixed Composite routing). The club's whole
  Blue-tee card reads 6,077 m and men's par 72; short description headers
  sometimes have inconsistent units (e.g. West 14 and 18), so prefer the table
  for runs using that tee set. Do not equate exact scorecard length with an
  OpenStreetMap polyline; tee positions and the hole's measuring line may differ.
- The [2019 Presidents Cup guide, p. 79](https://pgatourmedia.pgatourhq.com/static-assets/page/files/tours/2020/pgatour/presidentscup/eventMediaGuide/comm-231599-presidents-cup-media-guidelowresfinal.pdf#page=79)
  and [p. 80](https://pgatourmedia.pgatourhq.com/static-assets/page/files/tours/2020/pgatour/presidentscup/eventMediaGuide/comm-231599-presidents-cup-media-guidelowresfinal.pdf#page=80)
  map relevant Composite holes back to West numbers. For example, tournament
  10 was West 18; tournament 7 was West 11. Use those reports for ground
  shape, not Composite numbering, championship tees, or revised par.
- The [DataVic Metro 1–5 m contours and spot heights](https://discover.data.vic.gov.au/dataset/vicmap-elevation-rest-api)
  are © State Government of Victoria, used under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The
  [public Vicmap REST source](https://services-ap1.arcgis.com/P744lA0wf4LlBZ84/ArcGIS/rest/services/Vicmap_Elevation_METRO_1_to_5_metre/FeatureServer)
  has spot heights in layer 0 and contours in layer 1 (the `altitude`
  attribute). Checked 2026-12-04: queried the envelope
  `145.018,-37.982,145.040,-37.956` (`inSR=4326`, `outSR=32755`,
  `where=1=1`, `geometryType=esriGeometryEnvelope`,
  `outFields=OBJECTID,altitude`, `f=json`). Returned 95 point features
  and 628 contour features; no transfer limit. Route/contour intersections
  were calculated in the matching UTM CRS using the `origin` from
  `courses/royal-melbourne.geo.json`. OpenStreetMap route geometry is from
  [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
  (ODbL). Relative controls are changed and smoothed from this evidence,
  not raw elevation data. A 1-metre contour interval does **not** imply a
  1-metre raster, current tee construction, or a surveyed green.
- [Vicmap 1 m DEM product](https://www.land.vic.gov.au/maps-and-spatial/spatial-data/vicmap-catalogue/vicmap-elevation/1m-dem)
  lists the full web service as licensed. The Victorian government also
  publishes a [coarser 10 m DEM](https://www.land.vic.gov.au/maps-and-spatial/spatial-data/vicmap-catalogue/vicmap-elevation)
  and [a Sandbelt 1 m sample](https://tiles-ap1.arcgis.com/P744lA0wf4LlBZ84/arcgis/rest/services/Vicmap_1m_DEM_Sample_Sand_Belt_Terrain/ImageServer).
  That sample extent is east of the West Course, so it is not a substitute.
  No raster was imported or redistributed for this profile. Spot heights
  well off a route were not treated as tee or pin readings. Use a
  right-cleared, current bare-earth DTM if obtained later.
- Reviewed the club's illustrated examples for
  [5](https://www.royalmelbourne.com.au/wp-content/uploads/2022/12/RoyalMelbourneGolfClub_West1-9_WilliamWatt-20.jpg),
  [10](https://www.royalmelbourne.com.au/wp-content/uploads/2022/12/RoyalMelbourneGolfClub_West10-18_WilliamWatt-2.jpg),
  [13](https://www.royalmelbourne.com.au/wp-content/uploads/2022/12/Royal-Melbourne-West-13th-Aerial-William-Watt-1.jpg)
  and [18](https://www.royalmelbourne.com.au/wp-content/uploads/2024/04/Contours_RMWest_March24-15.jpg)
  as visual references only: tall irregular tree crowns above the compact
  scrub, exposed pale sand along sharply cut edges, elevated mown green
  pads, and amber rough with irregular rather than manicured transitions.
  No photo pixels, maps, clip frames, or text copied into game assets.

## Terrain cues by hole

| West hole | Confirmed cue / implementation choice |
|---|---|
| 1 | Wide drive narrows; gently falling corridor. Front-left swale, limited sand; do not make a deep valley at the green. |
| 2 | Cross bunkers and descending cross-slope on the green. Contours indicate a modest overall ascent, not a steep uphill full hole. |
| 3 | Small crest followed by a down-grade to green; front swale and a green that falls to the back. |
| 4 | Blind dune carry, then a lower depression and short rise. Route crosses 38 m contours near 38–40% and 31 m around 74–89%. |
| 5 | Low valley with opposing green bank. Route crosses the 28 m contour twice (about 57% and 74%); the green is near 32 m. |
| 6 | Broad descent over heath then back up from the dogleg low ground. The green's front-to-back fall is a separate, local feature. |
| 7 | Consistent uphill tee-to-green and a deep right bunker. 37–40 m contour crossings confirm the climb. |
| 8 | Fairway falls toward compact green; the shape of the final putting slope is not given. Preserve the tea-tree islands and right/back sand. |
| 9 | Dune, valley floor, uphill to green. Contours rise to 36 m, drop through 33 m, then rise through 38 m. |
| 10 | Crest viewpoint descends sharply into a trough, then climbs to the second hillside. Approximate along-route elevations are 40 m at tee, around 31 m at trough and just under 39 m near green. |
| 11 | Definite downhill drive, uphill approach. Green falls from the right. |
| 12 | Higher drive-side land, a broad easing toward broken ground, cross bunker and front-left knob. |
| 13 | Only two 31 m contour crossings; keep the approach restrained. Preserve the crowned green and rear drop as local features. |
| 14 | Sparse centerline crossings, so use a conservative incline. Local green slope is away from front-right; sand placement matters more than a guessed broad hill. |
| 15 | Cross-mound area about 100 m short, low approach, then a shorter, steeper rise to a false front. |
| 16 | Initial downhill supported by 33, 32 and 31 m crossings; sparse relief approaching the small green. Avoid inventing a steep whole approach. |
| 17 | Higher drive section then valley before gaining height into the green, with room for a running approach. |
| 18 | Blind main crest after an immediate hollow, descending fairway to the final approach. The steep leftward fairway fall and rightward green fall are transverse, not covered by this centerline. |

## Application limits

Smooth the controls longitudinally without overshooting; blend laterally so
paired holes do not produce arbitrary ridges. Short, cross-route structure
(swash mounds, bunker bowls/lips and green tilt) should remain in the local
surface model; do not interpret textual tips as exact offsets or map new
hazards purely from this profile. Source photos and old contours do not
establish present-day fairway moisture, firmness, exact break, tee pads,
or every tree. Dense heath, eucalypt-like crowns and steep-cut bunker
edges can be created as original assets without exporting photography.
