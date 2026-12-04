# Emirates Golf Club · Majlis — modeled relief notes

**Status: modeled, not surveyed.** The Majlis is the championship course selected here, not the neighbouring Faldo layout. The horizontal play lines, greens, bunkers and water are the already attributed OpenStreetMap snapshot in `courses/emirates.geo.json`; this document does not supply a replacement plan or license for any imagery. The longitudinal controls in `courses/emirates-majlis.relief.json` are original modeling decisions in metres relative to each tee. `t` follows distance along each **polyline**, including the dogleg, rather than a straight tee-to-pin bearing. Confidence is confidence in the *qualitative character*, never measurement confidence. Heights should be interpolated smoothly, without creating steps at knots.

## Evidence and limits

- [Dubai Golf's official Majlis hole guide and picture gallery](https://www.dubaigolf.com/egc/golf/courses-and-academy/the-majlis-course/) identifies the course and gives per-hole playing descriptions for all 18. Tournament/guide yardages use different tees and length conventions from the mapped routes; neither was silently substituted for the other. The [older Dubai Golf flyover](https://www.youtube.com/watch?v=Xy1gaeRt-es) is a supplementary art reference, not the authority for current geometry.
- The [DP World Tour's eighth-hole account](https://www.europeantour.com/dpworld-tour/rolex/news/articles/detail/hero-dubai-desert-classic-an-insight-into-the-iconic-eighth-hole-at-the-majlis-c/) independently confirms the carry across desert, fairway rising to the right, steeply rising second shot, back-to-front putting surface and rear bunkers. [Its Majlis event guide](https://www.europeantour.com/dpworld-tour/news/articles/detail/inside-emirates-golf-club/) confirms the combination of city skyline, indigenous plantings, lakes, doglegs and Bermuda rough, and discusses finishing-hole strategy.
- Broad shape check only: downloaded and sampled the public [Copernicus GLO-30 N25/E055 tile](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N25_00_E055_00_DEM/Copernicus_DSM_COG_10_N25_00_E055_00_DEM.tif) on 2026-12-04 from the [AWS public data registry](https://registry.opendata.aws/copernicus-dem/). Local tee-to-green results were checked in EPSG:32640 mapped route space against the tile's EPSG:4326 data. Each decile was sampled at the route point and at four nearby points (`±9 m` E/N) to check broad trends. [ESA documents](https://doi.org/10.5270/esa-c5d3d65) that the 1-arc-second product is a **surface** model (~28 × 31 m at Dubai), including vegetation, structures and edited water surfaces. Values vary by several metres in individual mixed cells, and its observations do not verify current green breaks, bunker depth, the exact pond surface, modern tees or lateral banks. Neither source tiles nor sampled heights are distributed; selected smooth modeling controls are not to be presented as DEM samples. No reusable modern bare-earth scan was verified for Majlis.
- Copernicus provenance notice for the contextual reference: © DLR e.V. 2010–14 and © Airbus Defence and Space GmbH 2014–18, provided under COPERNICUS by the European Union and ESA; all rights reserved. No dataset included. [Public GLO-30 licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf).
- Photos were inspected as visual reference only; no image, drone footage, text passage, third-party model or texture is included in the repository. Hole geometry not verified by a source remains approximate.

## Modeling priorities by hole

| Hole | Priority | Confidence |
| --- | --- | --- |
| 1 | Finish up the approach to a raised green. The fairway dip is weakly constrained. | High |
| 2 | Gradual dip and recovery. Keep drive water right; no invented crossing. | Medium |
| 3 | Broad crest from beyond the drive; softer descent into lay-up distance before the greenside bunker. | High |
| 4 | Subtle lateral shoulder from the left toward the centre, with lake on right. Longitudinal controls do not encode that side slope. | Medium |
| 5 | Sloping green; favor a restrained rising green face with the low approach basin separated from the playable putting surface. | Medium |
| 6 | Narrow green, no confirmed feature along the grade. A low lake crossed early on the map should be treated as water rather than a sudden floor tilt. | Low |
| 7 | Broad lake carry, then a short rise to a playable and relatively flat putting surface. | Medium |
| 8 | Long desert carry, rising right-hand fairway, then notable uphill approach and a front-falling green. Bank/bunkers behind, Dubai towers beyond playable land. | High |
| 9 | Right side of green is safer; incidental edge of left shore funnels away. Keep the bank left of centre. | Medium |
| 10 | Generous, gently low fairway; shallow putting surface variation only. | Low |
| 11 | Deep green; no verified grade direction. Do not equate its length with a steep grade. | Low |
| 12 | Uphill approach from a low fairway to a raised green; do not make the entire hole rise from the tee. | High |
| 13 | Left dogleg and two-tier green. Exact tier outline/orientation needs better evidence before applying. | Medium |
| 14 | Descend out of bend into a broad nearly level landing; keep green flatter. | High |
| 15 | Low sandy waste in front/left of the green, not a deep ravine. | Medium |
| 16 | Gentle fairway valley and localized, directionally unknown breaks through the green; no invented central ridge in the grade table. | Medium |
| 17 | Keep the short attack line playable; use rough and sandy waste, not a giant artificial slope, to punish misses. | Low |
| 18 | Near-right-angle left turn, then approach crossing water and short bank up to the green. Do not fill the pond with the green's rise. | High |

## Art direction and integration QA

The [club's dusk overview](https://www.dubaigolf.com/media/pimpsacl/dsc_0244.jpg), [greens and skyline photo](https://www.dubaigolf.com/media/p2pjkri4/dsc_7046.jpg) and [clubhouse view](https://www.dubaigolf.com/media/0ybfejxl/hddc-clubhouse-web.jpg) show the strongest visual contrasts: short closely mown turf against dusty tan sand and scrub, scattered palms and small trees, clear pond edges, the white tent-shaped roofline and tall towers well outside the playable grounds. Distinct leaf/species silhouettes and broken native ground cover read better here than uniform tropical forest. Recreate original geometry, not photographs; tournament tents, crowds and sponsor boards should not become permanent course fixtures.

Check H3's visibility from the second-shot landing, H8's grade against its actual route and tee camera, and the H7/H18 water-to-green transitions in both planner and 3D. In the geometry snapshot the H7 centreline crosses the water at about `t=.06–.82`; H18 crosses it at `t=.90–.96`, with land between the shoreline and the mapped green. These are geometry checks, not source heights. Water planes should be continuous per pond; a route-relative profile per hole is not a continuous whole-course geographic elevation survey.
