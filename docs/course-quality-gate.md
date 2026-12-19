# True Courses: pre-release review
No course content or course-category menu is released before all twenty True
Courses meet the gate. Creative Courses is an intentionally empty future
collection, separate from the twenty real courses. Draft access is loopback-only.

## Five distinct passes for each course
1. **Source and terrain.** Verify correct venue/layout and 18 numbered holes,
   tee positions, pars, assigned pins within their playable green, measured
   grid coverage or traceable modeled relief. Objectively check neighboring
   hazards, route widths, steep changes and credit/source licensing. Separate
   mapped and authored features; do not imply photographic or survey accuracy.
2. **Flyover and context.** Use tee and approach/green frames for every hole.
   Review the route in order for clipping, disconnected shoreline, floating
   objects, anonymous repeated scenery and whether it looks like the actual
   place. Check locally significant features against primary course references.
3. **At the ball.** Make ground-level passes on green, fairway and appropriate
   rough, including dense grass, contrasting waste or shore where present.
   Greens are even and readable, fairway is distinctly short, and tall rough
   should not climb into the green or block the camera, teeing/swinging path or
   flag. Check texture scale, bunker edges, vegetation, cart paths/terrain
   transitions, and adjacent trees and buildings. Reject poor-looking scenes
   even if the renderer produced no errors. Note real venues without deep
   rough rather than dressing them with invented heavy grass.
4. **Gameplay and hazards.** Test representative full shots and recoveries in
   each venue, mapped water/bunker/out behavior, green putts, playable lie
   changes, and trees only where matching solid rendered trunks. Confirm
   smooth greens, no invisible obstacle, and stable forecasts/seeded replays.
   Simulated shots at every tee and short-putt access at every cup are
   baseline coverage, not a substitute for reviewing playability.
5. **Round flow and release regression.** Test course discovery and selection,
   flyover, shot planning/zoom/prediction, swing, landing, score and next-hole
   transition, solo save/resume without replacing another venue's checkpoint,
   and synchronized multiplayer/reconnect with the correct course and each
   player's own equipment. Verify cold loading/fluid play and absence of
   mobile/desktop layout failures. Keep old saves and stable networking.

## Review evidence and rules
Record one status and evidence link/path per course and pass. Use review,
fix, and verified; absent entries are pending. A frame capture alone is
not verified. Audits of measured source positions do not verify architectural
façades. Rerun a failed pass after corrections and recheck adjacent stages
affected by changes; do not count repeated identical commands as five passes.
Keep the last audited build hash separate from later changes. Confirm original
public multiplayer and saved rounds in a staged package before any cutover.

## Mandatory terrain contact gate for every new or revised course

Applies to True Courses and Creative Courses. Check all holes in the packaged
game, not only the Blender turntable. A buried house, floating tree, floating
ice or rock, or a gap under a prop is a release blocker.

- **Buildings:** Check the actual foundation footprint along edges and at all
  corners, not just its origin. Keep floors, doors and steps clear of the
  terrain. Add a graded pad, skirt or supports on slopes instead of sinking
  the building or leaving a floating edge.
- **Vegetation and props:** Check the base of each placed model against the
  final rendered terrain. Trees, cacti and tall props must stay grounded at
  their visible roots. For broad pieces like rocks, bridges and ice, check
  multiple points across the footprint; intended spans still need seated
  supports. Use one ground placement across levels of detail.
- **Verify in the browser:** Inspect tee and green flyovers, a ground-level
  view, the steepest slopes, shorelines and any near/far model swaps. Check
  each distinct asset family, not just one example of a hole. Run automated
  footprint/contact assertions where the placement data is available and
  retain screenshots for the most exposed placements. A passing collision
  or playability test alone does not clear visual grounding.
