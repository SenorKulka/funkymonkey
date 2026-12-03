<img src="assets/icon-180.png" width="64" height="64" alt="">

# Funky Monkey

A one-thumb landscape game. A macaque swings on jungle vines: **hold** to grab a vine and swing, **lift** to let go and fly. The monkey keeps its speed from swing to swing, so good timing makes it faster and faster. Grabs in a row multiply the score. Most vines are tied back towards the monkey, so a grab starts a long swing. A golden pair of vines is a catapult: fly in holding, wait for it to ring, and let go: it throws the monkey up through the canopy, where high roads of vines and long trails of fireflies hang. A pale coiled vine holds the monkey too: it bounces, higher each time, and throws it forward when it lets go.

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

## Branches

`main` is the stable build: the live site serves whatever is on it. Work in progress lives on an `agent/` branch until the owner has tried it.

## Play it

The live game is at <https://funkymonkey.bushi.wtf>. Whatever is on `main` is what it serves: crustypad checks `main` every five minutes and switches to the new version in one step (set up in the homelab Ansible repository). Only `index.html`, `manifest.webmanifest`, `favicon.svg`, `sw.js`, `src/` and `assets/` are served, the same list as in `serve.mjs`; a new top-level file needs adding in both places.

It installs as an app: on an iPhone, Share → Add to Home Screen; on Android, the browser's Install prompt. `sw.js` keeps a copy of the game so the installed app starts with no connection; when online it always fetches the newest version first. It runs only on the live site, never on `localhost` or a Wi-Fi address.

Scores and the firefly jar live in the browser's storage for that one address, so they don't carry over from the Wi-Fi test address, and on an iPhone the home-screen app keeps its own, separate from Safari.

## Where things are

- `docs/BRIEF.md`: the brief for the next round of work.
- `docs/BRIEF-2-vertical.md`: the round after that (a tall jungle, the two-vine stretch, tricks). Its steps A to C are built, C in another shape than it asks for (see `docs/DECISIONS.md`, eighth pass); D is not.
- `docs/DECISIONS.md`: the game as built, with the reason for each decision and the open questions.
- `favicon.svg`: the logo, drawn by hand in the game's colours. It is the browser-tab icon, and sits in the root so T3 Code shows it for the project; `assets/favicon-32.png` is the same picture for browsers that take no SVG icon.
- `src/sim.js`: all the rules, no browser code.
- `src/meta.js`: what lasts between runs (the firefly jar, missions, limb colours), no browser code.
- `src/render.js`, `src/monkey.js`, `src/sfx.js`, `src/tune.js`, `src/main.js`: drawing, the monkey's pose and picture, sound, sliders, and the page.
