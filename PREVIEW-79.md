# AI Golf Masters 79 – Creative Courses preview

Local preview on LinuxPC. Production, production rooms and existing career saves
are not changed by this preview. It uses a separate browser origin and a
loopback-only test multiplayer server.

Run from the worktree:

```sh
node scripts/build-browser-release.mjs true-courses-79-preview
./scripts/start-dec19-preview.sh
```

Open http://127.0.0.1:8849/?mpPort=8850. When Node isn't on PATH, set
`AGM_NODE_BIN` to an installed Node executable before running the launcher.

- **Skyfoundry Championship:** 18 holes inside an original Blender hangar kit.
  The arena uses calm conditions. The promotional displays are in-game art;
  the adjacent shot tracker visualizes the active ball and players, not webcams.
- **North Pole Open:** 18 holes with frosted turf, snowy out-of-bounds terrain,
  ice formations, igloos and snowmen.
- The shot popup uses horizontal start-to-stop distance and spatial error from
  the planned stop in proportion to planned shot length. Penalty relief is
  excluded. The round scorecard and multiplayer leaderboard retain their data.
- The robot helm scales uniformly by 1.5 about its chin in the shared renderer.
  There are 27 faces. New choices use an optional allowlisted head detail with
  a numeric legacy fallback; preview multiplayer uses the updated server.
- Blender kit: 476 club variants in all 33 brands plus the starter range. The
  committed source and browser pack are reproducible; the animation socket,
  club identities and ball physics are preserved.

New courses and visor faces in production multiplayer require the matching
server code before any future public promotion. Do not select or archive a new
production backend just to run this local preview.
