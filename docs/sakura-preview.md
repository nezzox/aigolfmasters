# Sakura Valley preview
- Base: published true-courses-77 (e53b947). This branch is an isolated local preview, not production.
- Courses → Sakura Valley, Japan · Creative. Original par-72 routing: four par 3s, ten par 4s and four par 5s. No external geographic data or downloads. Hole 16 has the island green. Same course definitions and surface/collision rules are used on client and server.
- Shower windows remain deterministic but are less likely anywhere in the game. Existing storm intensity/physics are preserved for a retained shower. Live deployment needs a separate version-matched multiplayer endpoint and legacy room retention, not a swap beneath v77 games.
- Run the versioned preview on LinuxPC at http://127.0.0.1:8811/?mpPort=8812. The static server and API listen only on loopback. If stopped, restart the preview and API with the existing local `agm-sakura-*-dec17.service` user units during this boot, or use Python http.server (port 8811) and `AGM_PORT=8812 AGM_ALLOWED_ORIGINS=http://127.0.0.1:8811 node server/index.mjs` in the same checkout.
- `node scripts/build-browser-release.mjs sakura-preview-78` regenerates the versioned client bundle. `node --test tests/*.test.mjs server/server.test.mjs` exercises physics and the entire 378-hole catalog. `scripts/verify-sakura-browser.mjs` exercises the real versioned entry point and local API, including mobile, 4 distinct holes, lofted shot and local 18-hole multiplayer start.

## Public v78: Creative Courses
- Granvik Golf Club is an original 18-hole, par-72 wooded Swedish course. It has pine and birch, red timber cottages, boathouses, piers, and rocky shoreline. Signature: hole 7, Long Water.
- The club bag and shop show full-shot carry or maximum putt distance and estimated aim-ring radius against the equipped club for that slot. Select a club to preview, then Equip to save. Dry, windless baseline with the player's skills; the live aim ring still accounts for terrain and conditions.
- v18 is version-matched multiplayer. v17 and earlier continue to use their existing version and rooms.
