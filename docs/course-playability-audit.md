# Course expansion review 4: gameplay and playability

This pass ran the **actual shot simulator** against the 20-course local expansion candidate. It is an independent mechanical audit, not a full rendered play-through, an official terrain accuracy certification, a real-world probability estimate, or a claim that the release is live.

## Method and result

- Used the existing `tests/course-expansion.test.mjs` as the base check: each of the 342 new tee positions feeds the actual engine and returns finite shots; all 360 cups drop a short putt from at least one nearby, mapped-green start. The new pass does **not** substitute a separate ball implementation or duplicate that tap-in test.
- [Audit script](../scripts/audit-course-playability.mjs) probes 2 m (eight bearings) and 5 m (four bearings) from each hole position, filtering to actual putting surface. For each probe it uses a bounded aim/pace search with stock putter, neutral wind, wetness 0.2, balanced starting skills and seed zero. Every hole had at least one solution at 2 m and one at 5 m. Initial bounded search solved **2,877/2,880** 2 m starts and **1,420/1,431** 5 m starts. These figures are *search coverage*, not player's success chances; wider adaptive aim can solve additional starts.
- Checked **350/350 sampled sand** and **230/230 sampled deep lies** for an exit to a legal non-hazard lie. Sand attempts use the stock sand wedge; deep tries fall back to longer stock clubs if an open landing area is too distant. A sample is chosen from up to three candidate hazard points per hole, not every possible lie. Some sand samples are mapped beach.
- Verified at least one successful legal out-of-bounds relief result on **all 20** layouts, and deliberate water penalties with legal returned lies on **18**. No reachable water was found in the chosen sampling areas at Prestwick or Royal County Down, so those water tests are not claimed. A blank sample does not prove a course is hazard-free.
- Observed mapped tree deflections at chosen test starts on **12** layouts; dashes below mean no example found or not evaluated, not that rendered trees are absent. Existing `tests/tree-contact.test.mjs` separately exercises the swept collision, different phases and repeatability; St Andrews intentionally retains its original collision behavior. Canopy collision is out of this build's scope.
- Inspecting the actual height function (±0.45 m gradient probes inside greens) flags high local slopes and flat discs; these are diagnostics for green shaping, not exact ground survey measurements. The table flags greens with a >16% sample at or within the 4 m audit band; it is not an all-green contour survey.

## Per-course checks

In the table, `H#` identifies the observed example, not the only hazard on the course. Every row recorded a successful out-of-bounds relief case. The two putting columns are solved/probed *green starts*, with all 18 holes reachable at both distances as noted above.

| Course ID | 2 m | 5 m | Sand exits | Deep exits | Water | Tree | Steep greens within 4 m |
|---|---:|---:|---:|---:|---|---|---|
| st-andrews-old | 144/144 | 72/72 | 9/9 | 18/18 | H1 | — | — |
| augusta-national | 144/144 | 69/71 | 18/18 | 18/18 | H5 | H1 | — |
| pebble-beach | 144/144 | 70/70 | 18/18 | 5/5 | H6 | H1 | — |
| abu-dhabi-national | 144/144 | 72/72 | 18/18 | 3/3 | H1 | — | — |
| bethpage-black | 144/144 | 72/72 | 18/18 | 17/17 | H8 | H1 | — |
| cape-kidnappers | 144/144 | 71/72 | 18/18 | 2/2 | H2 | H1 | — |
| carnoustie-championship | 144/144 | 72/72 | 18/18 | 6/6 | H6 | — | — |
| emirates-majlis | 144/144 | 72/72 | 18/18 | 18/18 | H1 | H1 | — |
| oakmont | 144/144 | 72/72 | 18/18 | 6/6 | H12 | H1 | 13, 17 |
| pine-valley | 144/144 | 69/70 | 18/18 | 18/18 | H1 | — | — |
| pinehurst-no-2 | 144/144 | 71/72 | 18/18 | 18/18 | H15 | — | 4, 18 |
| prestwick | 144/144 | 71/72 | 18/18 | 0/0 | — | — | — |
| royal-county-down | 144/144 | 72/72 | 18/18 | 18/18 | — | H14 | — |
| royal-melbourne-west | 144/144 | 71/71 | 18/18 | 18/18 | H2 | — | — |
| shinnecock-hills | 144/144 | 71/72 | 18/18 | 8/8 | H4 | H1 | — |
| torrey-pines-south | 144/144 | 72/72 | 18/18 | 0/0 | H1 | H1 | — |
| tpc-sawgrass-stadium | 144/144 | 72/72 | 18/18 | 14/14 | H1 | H16 | 10 |
| turnberry-ailsa | 144/144 | 69/69 | 18/18 | 18/18 | H1 | — | — |
| valderrama | 141/144 | 68/72 | 18/18 | 8/8 | H4 | H1 | 2, 7, 9, 10, 11, 13, 14 |
| wentworth-west | 144/144 | 72/72 | 17/17 | 17/17 | H8 | H1 | — |

## Specific observations and limits

- **Sawgrass 17, playable island:** the same balanced, no-scatter profile from the mapped tee hit water when intentionally aimed 38 m short of the pin, with relief back to the tee. A stock 3-wood aimed at the pin cleared the gap, landed on the mapped green and came to rest on it. [Focused regression](../tests/course-playability.test.mjs) protects the in-game behavior rather than only testing the map label.
- **Oakmont 1, bunker recovery:** from local `[-16.175,436.892]`, a 12 m sand-wedge target reached actual fairway, with finite trajectory. The same layout produced a deliberate tree deflection on mapped trunk `10129361109`. The two behaviors are separately sampled; clearing one bunker is not a claim that every sand shot is safe.
- **Bethpage 1 and Pebble 1, tree collision:** existing focused tests trace the solid collision to IDs `7453284714` and `6435853692` respectively. The Bethpage fixture explicitly checks the clear gap alongside its obstructed path. The grass/tree visual meshes still need their own review; a source-backed *trunk* rebound is not a collision test for every foliage mesh.
- **Royal County Down 1, coastal presentation limit:** the right OB line precedes the mapped shoreline (modeled x=140; shoreline approximately x=174 at z=210). [Tournament reporting](https://www.irishtimes.com/sport/golf/2024/09/14/rory-mcilroy-leads-irish-open-heading-into-final-round/#:~:text=For%20Todd%20Clements) supports right-side OB on the opening hole; the exact stake line and everyday local rule remain unverified. The [club's tour](https://www.royalcountydown.org/championship_tour#h1-flyover) confirms the bay, not a lateral water penalty. Keep the modeled OB and mapped coastal scenery separate.
- **Valderrama 13, putting shape corrected:** the baseline near-cup height gradient was 17.9%, with about 0.25 m rise two metres left of the cup. A local, blended green adjustment retains the pin location and broader contours while making the near-cup approaches playable. The post-adjustment 2 m audit was 144/144 for the venue (141/144 baseline).
- **Carnoustie 17/18, Barry Burn corrected:** the visible course-level stream is also a playable water hazard where the mapped open channel crosses both holes. Focused regression covers crossing/penalty and excludes the mapped culvert. The post-adjustment 2 m audit was 144/144 for Carnoustie.
- **Other putting contour signals:** Oakmont 13 and 17, Pinehurst 4 and 18, Sawgrass 10 and Valderrama 2, 7, 9–11, 13 and 14 produced >16% samples within the 4 m checks. A high sample may be a green edge rather than a playable pin shelf; inspect the marked position before changing source-backed shapes. Fourteen Valderrama greens, ten Abu Dhabi greens, six Emirates greens and five Royal County Down greens had a near-flat sampled central patch (<0.2%). These checks cannot distinguish every real flat pin placement from 5 m cell quantization or a modeled centreline with insufficient nearby lateral break. Do not promise measured putting detail on the modeled layouts.
- **Recovery is not arbitrary assist:** Abu Dhabi 14, 16 and 17 had no open landing position within the initial short-wedge search of the sampled broad deep lies. A longer club found legal recovery on each. There was no stuck-ball blocker in the expanded sample, but the best play may be a longer punch or a different direction, not a single wedge option.

## Reproduce

From the repository root with Node 24:

```bash
node scripts/audit-course-playability.mjs > /tmp/golf-playability-audit.json
node --test tests/course-playability.test.mjs tests/course-expansion.test.mjs tests/tree-contact.test.mjs
```

The focused suite passed 10/10 on the candidate used for this report. Re-run after material terrain or physics changes; its detailed JSON contains local diagnostic coordinates. Visual flyovers, menu selection, several complete match scenarios and live verification are distinct checks; this pass did not play 20 complete rounds or publish the candidate.
