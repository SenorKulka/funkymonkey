<img src="assets/icon-180.png" width="64" height="64" alt="">

# Funky Monkey

A one-thumb landscape game. A macaque swings on jungle vines: **hold** to grab a vine and swing, **lift** to let go and fly. The monkey keeps its speed from swing to swing, so good timing makes it faster and faster. Grabs in a row multiply the score.

## Run it

Needs Node 20 or newer. No install step.

```sh
npm start        # serves the game and prints the address for a phone on the same Wi-Fi
npm test         # the rule tests
npm run bot      # scripted players' numbers, for tuning; must end with "nobody stuck"
```

On a computer, hold and release the space bar or the mouse button.

The game is always landscape. On a phone held upright, or locked to portrait, the picture is turned a quarter: turn the phone on its side (top to the left) and play.

The gear button opens the tuning panel: every number in the game on a slider, kept on the device. Between runs, the ✦ button at the top left opens the jar: the fireflies caught so far, the mission in hand, and the limb colours they buy.

## Where things are

- `docs/BRIEF.md`: the brief for the next round of work.
- `docs/BRIEF-2-vertical.md`: the round after that (a tall jungle, the two-vine stretch, tricks).
- `docs/DECISIONS.md`: the game as built, with the reason for each decision and the open questions.
- `favicon.svg`: the logo, drawn by hand in the game's colours. It is the browser-tab icon, and sits in the root so T3 Code shows it for the project; `assets/favicon-32.png` is the same picture for browsers that take no SVG icon.
- `src/sim.js`: all the rules, no browser code.
- `src/meta.js`: what lasts between runs (the firefly jar, missions, limb colours), no browser code.
- `src/render.js`, `src/sfx.js`, `src/tune.js`, `src/main.js`: drawing, sound, sliders, and the page.
