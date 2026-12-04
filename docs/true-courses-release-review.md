# True Courses release review

## Five-pass evidence

1. **Course routing and relief:** all 20 official layouts and 360 tee/pin
   pairs cross-checked in the [source audit](course-source-audit.md); the
   [source manifest](course-source-manifest.md) documents drawing, terrain
   and license provenance. Measured elevation is used on 16 courses
   (including St Andrews); the remaining four deliberately use modeled,
   labeled relief based on club descriptions and visual references.
2. **Flyover and context:** manually reviewed the baseline tee/approach
   contact sheets for every hole; captured a second full set of 720 WebGL
   views. Compared before/after on the canopy, DEM edge walls, Carnoustie
   17–18, Valderrama 13–14 and Turnberry 9. Native second render successfully
   completed all 360 pairs. Turnberry now frames the lighthouse with its
   ninth green instead of omitting the landmark.
3. **At the ball:** representative tee/fairway, rough and green captures
   covered each venue. Greens use fine grain without long strands. Locally
   verified grass animation across changing wind snapshots on two lies and
   different camera heights, and a consistent regulation ball radius in
   seven camera/lie combinations. Terrain architecture, botany and detailed
   surrounds are illustrative, not survey-grade replicas.
4. **Gameplay:** tested tee shots and short putts across all 360 holes,
   representative [recoveries and hazards](course-playability-audit.md),
   Valderrama green contour corrections and the Barry Burn crossings at
   Carnoustie. Tree collisions use only mapped rendered trunks. The small
   course-map indicator is a view of the same wind vector used by physics.
5. **Round flow:** actual browser aim/zoom/forecast/swing/storage verified
   on all 20 venues, including checkpoint reload and authentic first-hole
   putts and score advancement from staged green lies. Two separate browser
   sessions validated Bethpage planning, replay and reconnect. The local
   authoritative-server audit ran all twenty 18-hole multiplayer matches
   without draft access and reproduced 4,643 deterministic shot outcomes.
   That last run used a synthetic clock to exercise all layout transitions;
   it was not 20 fully manually played browser matches.

Visual and browser captures are private QA, and tests are reproducible in
the repository. These passes do not certify every possible virtual lie,
weather combination, camera frame, device, or real-world architectural
detail. No new or old single-player save format is required to pick a
different course. Creative Courses remains a separate empty collection.
