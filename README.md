# AI Golf Masters

The single-player prototype includes **Burn**, the first hole of the Old Course at St Andrews. The elevation model uses open Scottish LiDAR data; the playable surfaces and scenery are modelled for the game. [Terrain sources](docs/hole-01.md) · [Audio credits](docs/sound-credits.md) · [Materials](docs/world-materials.md).

## Play locally

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000 in a browser with WebGL 2 support. No build step, external assets or server account required.

1. Choose robot parts and colours. Allocate your 50 starting points across Power, Control, Curve and Spin, or select **Distribute evenly**. Cosmetics do not affect play.
2. After the flyover, use **Plan your shot** to aim. For a full shot, drag the line handle to shape the shot or use the Curve slider. The filled dot shows the intended landing point; the hollow dot shows the estimated resting point. Actual outcomes depend on the robot's skills.
3. On the green, the arrows point downhill. Use **+**, **−** or the mouse wheel to zoom, **Fit** to see the ball and cup together, and arrow keys to fine-tune your aim. Putt Pace 100% corresponds to the selected distance on level ground; adjust it for the uphill or downhill roll. There is no exact putt preview.
4. Select **Lock in shot**. The robot swings automatically and the camera follows the ball. Play out the hole to see your score and prize.

The workshop shows the same robot model as the course; drag it or use the left and right arrow keys to rotate it. Your robot, prize balance and sound setting are saved in the browser. The 3D view adjusts resolution to display size and workload. Bounce and roll depend on terrain, surface and rain.

The prototype does not yet include purchases, online lobbies or full rounds. Weather is selected in-game, not live.

## Test

```sh
node --test tests/*.test.mjs
```

## Hosting

[Play on GitHub Pages](https://nezzox.github.io/aigolfmasters/). The client and course data are static. Multiplayer is planned as a separate service on the RareCloud VPS used for Dangerous Waters; none is deployed for golf yet.
