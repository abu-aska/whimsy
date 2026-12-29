# whimsy

*A pocket garden that grows in your browser.*

Pick a seed, tap the ground, and watch something that never existed before
unfurl. Every plant is grown from a randomised
[L-system](https://en.wikipedia.org/wiki/L-system), so no two are alike. The
wind pushes them about, the sun goes down, lanterns light up, fireflies come out,
and puffgrass lets its seeds go when a gust comes through.

![A garden by day](docs/day.png)
![The same garden at night](docs/night.png)

There are no dependencies and no build step: just HTML, CSS and a few ES modules.

## Running it

```sh
npm start        # serves the folder at http://localhost:5173
```

Any static file server works too (`python3 -m http.server`). Opening
`index.html` straight from disk won't work, because browsers don't load ES
modules over `file://`.

## Playing

| | |
|---|---|
| **tap the ground** | plant the selected seed |
| **1–5** | choose a species |
| **Z** / undo | unplant the newest |
| **R** / surprise | grow a random garden |
| **C** / clear | start over |
| **T** / time | 1× → 8× → 40× → paused |
| **S** / share | copy a link to your garden |

A garden lives entirely in the URL fragment
(`#g=<species>.<x>.<seed>~…&t=<time of day>`), so a shared link regrows the same
plants in the same spots.

## The flora

| | |
|---|---|
| **Fernwhisk** | Feathery and fond of breezes. |
| **Bubblebush** | Round, generous, always in bloom. |
| **Lanternstalk** | Lights its own way after dusk. |
| **Curlicue** | Cannot resist a good spiral. |
| **Puffgrass** | Lets go of its seeds when the wind asks. |

## How it works

```
species grammar ──expand──▶ string ──compile──▶ ops ──render (every frame)──▶ canvas
     (seed) ────────────────────┴──────────────────┘          ▲
                                                     growth, wind, time of day
```

- **`src/lsystem.js`**: stochastic rewriting, then a single turtle pass that bakes
  the string into a flat list of ops. All randomness happens here (rule choice,
  angle and length jitter, mirroring, ornament colours), driven by a seeded PRNG,
  so the same seed always gives the same plant.
- **`src/render.js`**: replays the ops each frame. Growth reveals a plant outward
  from the root by path distance. Wind bends each segment in proportion to how far
  it is from the root, so tips sway and trunks don't. Strokes are batched by width
  to keep a full garden at 60fps.
- **`src/scene.js`**: sky gradients through the day, sun and moon, stars, hills
  with atmospheric haze, wind gusts, fireflies and the odd shooting star.
- **`src/species.js`**: the grammars. Adding a plant means adding an entry here.
  The alphabet is documented at the top of the file.
- **`src/share.js`**: the URL format.

## Adding a species

Copy an entry in `src/species.js`, change the rules, and reload. Handy knobs:
`angle` and `angle2` for turns, `wobble` for randomness, `shrink` for tapering
spirals, `taper` and `width` for stem thickness, `flex` for how much it sways,
`heightFrac` for size, and `terminals` to choose what grows on the tips
(`L` leaf, `O` bloom, `*` lantern, `P` puff).

`window.whimsy` in the console exposes the state, which is handy for poking at
things (try `whimsy.setPhase(0.75)` for sunset).

## Tests

```sh
npm test
```

Uses Node's built-in test runner. It covers the PRNG, the L-system expansion, a
check that every species compiles deterministically and within bounds across
many seeds, and the share-link round trip, including hostile input.
