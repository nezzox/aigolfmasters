# Ashfall County
Original 18-hole, par-72 creative course. Six distinct areas are connected by late-century roadside architecture, broken highways and industrial debris. Use a placement shot rather than attempting to clear the high structures across each bend. The final holes approach the high shelters above the dry riverlands.

## Rebuild the art
Run Blender 4.5 in background mode. The script creates an editable kit sheet, a manifest and an indexed JS mesh pack in the output directory (use a different directory from the game checkout).
```sh
blender -b --python art/course/ashfall-county/kit.py -- OUT --render
```
Copy only the generated `ashfall-meshes.mjs` to the project root. The source models and materials are original. A surface-following renderer seats them to the actual in-game terrain. Authored yard pads are outside all tee, green, fairway, rough and bunker markings; obstacles use the existing course-local swept hit boxes.

## Test and release
Run the repository unit and server suites, then the Ashfall single-player and multiplayer browser verifiers on an isolated local frontend and server. The game browser suite opens every hole; the multiplayer verifier creates an 18-hole room with two independent players and checks both replays against the server.

The currently live multiplayer service predates this course. When publishing, stage the tested backend revision alongside the frontend so the new course is accepted when creating a room. Preserve the existing multiplayer route for older clients. No global ball physics, historic course layouts or career rules changed in this build.
