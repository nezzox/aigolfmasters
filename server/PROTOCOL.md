# AI Golf Masters multiplayer protocol v2

The static client polls an independent JSON service. The server alone resolves
actions and scores, using the same course and shot simulation modules as the
client. It never trusts a client-provided ball position, seed, weather,
outcome, score, or ready state. No socket library, database, or Node modules are
needed. The API does not serve game files.

## Run and test

```sh
node --test server/*.test.mjs
AGM_PORT=8793 AGM_HOST=127.0.0.1 AGM_ALLOWED_ORIGINS=http://127.0.0.1:8000 node server/index.mjs
```

Use Node 22+ (tested with Node 24). Run from the desired checked-out release,
including the root modules. Using the same commit for GitHub Pages and the API
keeps deterministic playback compatible. The v18 route uses the new course catalog and less frequent rain.
The v17 service and archived v77 browser keep their original catalog and weather,
so active rooms continue without a restart. Earlier services remain unchanged.
The v19 route accepts an optional `player.training` with integer Power, Control,
Curve and Spin bonuses from 0 to 200. It validates the 50 base points separately,
caps each effective skill at 200, and freezes those values when the player joins.
Career saves are local: this validates the shape and bounds, not how the player
earned the points. v18 rooms retain their original profiles and browser build.
The v20 route adds Ulriksdal as a nine-hole course with 6- and 9-hole rounds.
The v19 service and archived browser remain unchanged for retained rooms.
The v21 route adds the 18-hole Ullna Golf & Country Club. Existing v20 rooms
retain their renderer and course catalog on the archived v78.5 client.
The v26 route uses the 79.12 recovery-shot tuning. Deploy it as a new
service and endpoint before publishing the web build. Keep the v25 service
running for active lobbies: their browser redirects to the archived 79.11
client so it still uses the original physics.
The v27 route adds Lantern District and solid city building contacts. Keep v26
active for existing lobbies; their client remains pinned to 79.12.
The v33 route adds in-round chat. Keep v32 running for existing rooms; their archived 79.28 client remains available.
Default bind is `127.0.0.1:8793`.
The only default browser origin is `https://nezzox.github.io`; extra comma
separated *exact origins*, not URLs with paths or wildcards, can be supplied via
`AGM_ALLOWED_ORIGINS`. No cookies or cross-origin credentials are used.
Unspecified Origin is supported for CLI/health clients.

For the existing RareCloud Nginx, use a dedicated path and upstream, for example:

```nginx
location ^~ /ai-golf/ {
    client_max_body_size 4k;
    proxy_pass http://127.0.0.1:8793/;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_read_timeout 15s;
}
```

An explicit `AGM_TRUST_PROXY=1` trusts the overwritten X-Real-IP from an exact
loopback peer only; do not enable it unless the reverse proxy sets this header
and untrusted clients cannot reach the backend's loopback. Keep the public
endpoint on HTTPS with an origin already used by the static client. This
service has no relationship to Dangerous Waters' process, database, rooms,
or ports.

`GET /api/health` responds `{"ok":true,"protocol":"2"}`. Every response carries
`X-AGM-Protocol: 2` and `Cache-Control: no-store`. There is no room-list endpoint.

## Endpoints

- `POST /api/create` (201): `{"player":{"name":"Alice","parts":[...],"skills":{...}},"length":6,"section":"back"}`.
- `POST /api/join` (200): `{"code":"ABCDEF","player":{...}}`. Only open lobbies
  accept new players. Codes are case-insensitive, six uppercase letters or
  digits without I/O/0/1.
- Create/join return `{code,token,playerId,state}`. Store the session in the
  browser, not in a URL. Never share the token with the other players.
- `GET /api/state?code=ABCDEF` (200): send `Authorization: Bearer <token>`.
  Returns `{state}`. Poll about once per second while connected. Reloading with
  the unexpired saved token reclaims the same seat without creating a player.
  When the server advertises `state.chatAvailable: true`, the current client
  may add `&chatAfter=<last seen message ID>` (start at zero). The same
  authenticated response for an active seat then includes a `chat` array
  of newer messages `{id,playerId,name,text}`. Older builds omit this optional
  cursor and never receive chat bytes.
- `POST /api/command` (200): send `Authorization: Bearer <token>`, and JSON
  containing `code`, `action` and action fields below. A legacy JSON `token`
  is also accepted, but prefer the bearer header. A conflicting pair is
  rejected. Returns `{state}` for golf commands or `{ok:true}` for chat.
- Errors use standard HTTP statuses and `{error,errorCode}`. Callers should
  not retry a rejected payload automatically. Ambiguous network failures can
  be retried with the identical shot/ready payload. The general API rate limit
  includes a `Retry-After` header.

A player has four cosmetic `parts`, each `{model,color}` (index 0–49 and
`#rrggbb`), and four integer `skills` (`power,control,curve,spin`), allocating
exactly 50 points. Player name is trimmed, NFC-normalized, and must be 2–24
Unicode characters without invisible control characters; names are unique in
each open lobby case-insensitively. The accepted round lengths are 6, 9, 12 and
18. The optional section is front (default), middle, or back; an 18-hole
round always uses the full course. Each section uses consecutive holes.

## Commands and phase machine

- `chat`: an active seat may send `{text}` of up to 160 UTF-16 code units.
  The room server supplies the sender identity and sequence number, limits
  messages to one per 1.2 seconds per seat, and keeps only the last 32 in memory
  for that room. Chat does not alter shot/replay state or its revision and is
  delivered through the authenticated poll. The browser renders messages as
  plain text, not markup.

- `start`: only the current host, when the lobby includes 2–6 active players.
  Begin at the selected first hole, `turn:1`. Thereafter `turn` strictly increases across holes.
- `shot`: `{turn,club,target:[x,z],curve,spin,pace}`. Only still-playing
  players lock a shot, at most once in the current planning turn. `club` is a
  zero-based index of that player’s snapshotted 14-club bag; coordinates are in local meters;
  curve ranges −55–55, spin −100–100, and putter pace 0.65–1.35. Putter curve and
  spin become 0; non-putter pace becomes 1. Server clamps target to legal
  carry, rejects shots too close to the ball, and uses the frozen turn weather.
- When every active player still playing that hole has locked, the server
  simulates and publishes them in golf order, *not* lock order: highest aggregate
  strokes tees off first, with stable seat order for ties and the opening tee;
  after tee shots, the golfer farthest from the cup plays first. Each client
  displays each golfer's replay. Pending plans are never visible to anyone.
- `ready`: `{turn}`. Every active viewer acknowledges after their replay,
  including any who had already completed the hole. Then the next planning
  turn starts, or if all remaining players have holed/been capped, append
  scores and start the next tee. Finish when the selected length is reached.
- `leave`: withdraw, revoke that token and remove pending/ready blockers.
  The earliest remaining active player becomes host when needed. A single
  remaining golfer can finish a round that already started.

There is a per-hole stroke cap of par + 8 to avoid indefinite play; water
and out-of-bounds apply one penalty stroke as part of the simulated shot.
The server samples the evolving conditions at the beginning of each hole,
then keeps that exact weather throughout every planning and replay turn
on that hole. Clients should not update multiplayer weather on their own
clock. Each replay receives the authoritative end lie, score and
result; clients reproduce animation using the inputs, shared geometry and
seed rather than receiving hundreds of positions over the network.

Brief reload/disconnect recovery holds the same seat for up to 120 seconds
since the last authenticated request. Beyond that it withdraws the player so
no live round stalls. A withdrawn in-round player can still read via the old
token until the room expires, but not submit. There is no planning, replay,
or overall timer for a started round with connected players. Unstarted
lobbies expire after 45 minutes without changes; finished or abandoned
rooms expire after 20 minutes. Sessions are held in memory and disappear
on service restart.

## Snapshot

`state` contains:

- `code,courseId,phase,hostId,length,section,firstHole,lastHole,hole,turn,revision,par,meters,weather,deadline,
  canStart,finishedReason`. Phases are `lobby | planning | replay | finished`;
  `hole` is the actual course hole number, `turn` is 0 in the lobby and 1+ during play. `deadline`
  is always null on the current server and remains for older clients.
- `players[]` contains `{id,name,parts,skills,bag,ball,strokes,done,score,active,
  holeReason,connected,submitted,ready}`. IDs are opaque and scores are
  strokes on completed holes, with null for a hole not completed after
  withdrawal. `ball,strokes,done` already hold the authoritative result *during*
  replay, so use each shot's `from` for its starting position.
- `shots[]` is empty outside replay. Descriptors are
  `{playerId,from,target,club,clubId,curve,spin,pace,seed,weather,end,result,landing,
  strokes,done,penalty,frameCount}`. Simulate with that player's snapshotted
  skills and the snapshot's course/hole; the same module and seed reproduce the
  exact path. Use the authoritative `end` and result state rather than
  advancing off a speculative local simulation.

### Personal bags in v2
A lobby profile may provide a `bag` array with exactly one catalog club ID
per slot; omission uses the 14 standard clubs. The server validates and
normalizes the bag to a stable order and snapshots it at create/join; numeric
club indices resolve only against the authenticated player's bag. Every
replay carries the exact selected `clubId` and uses server-defined club
parameters. Custom prices, effects, and stats are never accepted.
Purchases from the local offline game synchronize as selected catalog IDs,
not as proven server-side receipts. The invite-only lobbies do not treat
offline balances or ownership as a competitive entitlement. To change the bag
for an existing lobby, leave, equip the club, and join before play begins.

Production v2 is isolated at `/ai-golf-v2/` so existing v1 matches are not
interrupted. A v1 lobby code cannot be joined through the v2 entry point.

### Course-aware release and compatibility

The course-aware service keeps protocol 2 but runs separately at
`/ai-golf-v3/`; earlier services and their in-memory lobbies are not
restarted. A refreshed client routes an existing v2 seat to its original
service, and retries looking up a code on v2 only after an explicit v3
`room_not_found` response. New lobbies are created on the new service.
As with earlier cutovers, v1 codes are only available from the v1 client.

Omitting `courseId` when creating a room still selects St Andrews. Every
snapshot carries the immutable room `courseId`. A client loads that course
before planning or replay. It sends `"supportsCourses":true` when joining
any other layout. Neither a join nor a command can change the course.

The default HTTP service only serves layouts marked published in the
bundled registry. No request parameter, header, or CLI environment variable
unlocks drafts. For private development, instantiate
`createServer({allowDraft:true})`. Even that mode can only load bundled
catalogued data. Unavailable layouts return `409 course_unavailable`;
invalid/unknown IDs are bad requests. A client without course support
receives `409 course_client_required` rather than joining a layout it
cannot reproduce.

Use matching release bytes on Pages and the backend. Run the new service
on its own loopback port and add its own Nginx route only after health
and an authenticated smoke test pass. Keep earlier upstream processes
running; verify their health and process IDs across the cutover. Monitor
memory under a full catalog workload before selecting a resource limit.

The server uses each room's immutable hole descriptors for tee resets,
stroke limits and wind direction. Physics selects the correct room/course
in a synchronous scope and restores the previous terrain selection before
returning. That scope never crosses an asynchronous asset-load boundary.

### Free multiplayer prize pools

Current rooms expose `state.prize = {pool,roundId,awards}`. The pot is game
currency (Crypt), with no entry fee and no transfer between accounts. It
previews 1,000 Crypt per player per six holes (1,500 for nine, 2,000 for
twelve, and 3,000 for eighteen). The start estimate stays fixed during play;
settlement excludes withdrawals, so their slots do not inflate the actual
pool. An abandoned room settles zero. A sole survivor must finish every
hole to earn the one-player pool.

At completion, eligible golfers rank by lowest total strokes and receive
descending shares weighted by rank. Tied players split the occupied
places; integer rounding can differ by at most one Crypt. The immutable
`awards` array contains `{playerId,place,amount}` and is empty until
settlement. As with all lobby data, only authenticated lobby seats can read
the result. The browser credits its own seat once using the random
`roundId` and that seat's ID as a receipt key in the local career. This
does not create a shared or server-side bank; settlements can only be read
while the in-memory room remains available.
