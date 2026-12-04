# Pass 5: Course-by-course multiplayer round flow

**Result: all 20 local draft venues passed.** The audit completed one two-seat
18-hole match per venue (360 hole rounds and 720 individual player score
entries). All 720 first tee shots used the equipped player-specific drivers;
the host used Ball-away and the guest Pong. The run checked **4,631 shot
descriptors** against local seeded replay simulation and **2,507 replay barriers**.
Every course reached the normal round-complete state after hole 18.

## What's checked

- Actual protocol-v2 HTTP endpoints on a loopback listener with the explicit
  local draft factory setting; no game/VPS deployment or public match.
- Selected course ID, 18-hole progression, hole par and distance, correct
  tee reset for both seats, accumulated scorecards, and final score totals.
- Both players have their exact saved club bags. Guest locks first when both
  can play, and the host's read sees no pending enemy shot data. Replays arrive
  in seat order, bind to the selected club ID and frozen weather, and remain
  in replay until both viewers acknowledge, including when a player has
  already finished the hole.
- Independently replayed each returned seed, inputs, and course/hole against
  game physics: exact first landing, final ball position and result, frame
  count, penalty flag, cumulative strokes, and hole completion. Exact animation
  frames are not emitted by the service; this does not compare rendered clips.
- On each venue a guest leaves the lobby, cannot use the old token and rejoins
  by code with a fresh seat. The new token reads the same seat through the
  state endpoint, and the guest cannot start the host's round. Late join is
  refused; departure after finishing revokes the guest token.

## Run evidence

The numbers are one actual run on the draft checkout, not fixed expected scores.
The server uses real random shot seeds, so totals and capped holes can vary.
The scripted golfers take practical shots towards the pin, with no attempt
to optimize aim or putt line. **Capped** is the normal per-player par + 8
resolution, not an audit failure: both players always reached the next tee or
the final scorecard. The tests did not force completion or inject lies.

| Venue | Hole rounds | Exact shot checks | Replay barriers | Holed | Capped | Host / guest strokes |
|---|---:|---:|---:|---:|---:|---:|
| St Andrews Old Course | 18 | 193 | 101 | 36 | 0 | 97 / 96 |
| Augusta National | 18 | 255 | 136 | 33 | 3 | 126 / 142 |
| Pebble Beach | 18 | 252 | 135 | 31 | 5 | 127 / 140 |
| Abu Dhabi National | 18 | 204 | 108 | 30 | 6 | 114 / 126 |
| Bethpage Black | 18 | 226 | 121 | 36 | 0 | 108 / 119 |
| Cape Kidnappers | 18 | 234 | 125 | 36 | 0 | 114 / 120 |
| Carnoustie Championship | 18 | 221 | 116 | 34 | 2 | 108 / 114 |
| Emirates Majlis | 18 | 216 | 116 | 34 | 2 | 109 / 119 |
| Oakmont | 18 | 231 | 124 | 36 | 0 | 111 / 120 |
| Pine Valley | 18 | 263 | 137 | 31 | 5 | 135 / 140 |
| Pinehurst No. 2 | 18 | 251 | 137 | 35 | 1 | 124 / 127 |
| Prestwick | 18 | 221 | 121 | 36 | 0 | 110 / 111 |
| Royal County Down | 18 | 213 | 127 | 33 | 3 | 96 / 117 |
| Royal Melbourne West | 18 | 195 | 104 | 34 | 2 | 104 / 104 |
| Shinnecock Hills | 18 | 226 | 119 | 36 | 0 | 113 / 115 |
| Torrey Pines South | 18 | 252 | 136 | 35 | 1 | 124 / 129 |
| TPC Sawgrass Stadium | 18 | 252 | 142 | 29 | 7 | 146 / 149 |
| Turnberry Ailsa | 18 | 231 | 121 | 36 | 0 | 113 / 118 |
| Valderrama | 18 | 244 | 144 | 31 | 5 | 123 / 125 |
| Wentworth West | 18 | 251 | 137 | 33 | 3 | 127 / 132 |
| **Total** | **360** | **4,631** | **2,507** | **675** | **45** | — |

## Reproduce

From the same draft checkout (Node 22 or later):

```sh
node scripts/audit-course-roundflow.mjs
node scripts/audit-course-roundflow.mjs bethpage-black --report=/tmp/agm-roundflow.json
node --test server/server.test.mjs
```

The optional report is a JSON array, one row per selected course. The script
exits nonzero on any failure. It steps a test clock by one minute per hole
to stay within the real per-IP write limit without disabling those controls
or waiting 20 minutes per venue; server seed randomness and shot physics are
otherwise genuine. It runs venues one at a time; the audit does not load any
browser rendering assets. Multi-room isolation, return after disconnection,
rate limits and stock v2 compatibility are covered separately by the HTTP
test suite. The dedicated Bethpage browser walkthrough in the wider QA is
not evidence of browser coverage on the other 19 courses. This audit does
not assess creative terrain fidelity, graphics, frame timing, real-world
network interruptions or mobile browser UX.
