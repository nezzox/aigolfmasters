# AI Golf Masters · isolated rendering experiment

Start a repository-root static HTTP server:

```sh
python3 -m http.server 8743 --bind 127.0.0.1
```

Open <http://127.0.0.1:8743/golf-render-lab/>. **Prova putt** stages the robot and a single real putt; **Vy** switches between the green, coast and robot angles. This is a render lab, not a fully playable build. No sign-in, networking, saved state, data migrations, or production navigation.

- Uses Pebble Beach hole 7 from existing **USGS 3DEP 5 m terrain** and game course functions (OSM feature data already credited in the course package). Gameplay mesh samples the existing height/lie data. Outer terrain uses the survey-derived Pacific render utility.
- The Blender GLB has 16 rigid pivot groups driven at runtime by the existing pose routine. The surrounding materials, sky, saltwater, wind, grass and lighting are independent of gameplay simulation.
- The built-in putt runs existing `simulate` unchanged, renders its existing frames and ends at the original 257-frame fixture position. No ball, terrain, collision, profile, or save settings are changed here.
- Local WebP cards are generated raster art for rough grass and sand. Cards use alpha-to-coverage and render-only wind; ground below grass remains the measured gameplay elevation.
- Vendored Three.js 0.180.0/GLTFLoader from the [official npm archive](https://registry.npmjs.org/three/-/three-0.180.0.tgz), MIT license bundled. The archive SHA-512 is `a3eab2700319ae1f93b04d351aa594c5420a47500bd12f29abbcc3918390c3c1aa7d7f1bf15a022985281db8625f98feee1afc5ecb870d553afa09102502a0f7`. No browser CDN requests.
- Regenerate original mesh and editable .blend using Blender 4.5: `blender -b -t 4 --python art/robot/build_links_robot.py -- golf-render-lab/assets`. The built .blend is not required by the browser.

## Evidence

With installed Playwright:

```sh
node golf-render-lab/verify.mjs
```

Set `PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs` to use an existing installation, `SOFTWARE_WEBGL=1` for fallback, or `LAB_URL` to test an authorized build elsewhere. The check captures three 1600×900 frames plus an emulated 390×844 mobile view; compares displayed stop location and timeline against direct original simulation; fails on browser errors. Frame intervals are local measurements, not guaranteed game or phone performance.
