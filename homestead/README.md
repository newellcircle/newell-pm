# Far From the Road

An off-grid survival simulator in remote northern New England. Open `index.html` in a browser.

- **Controls:** WASD to walk or drive, hold Space to work, B build, C make, R books, L light, Q eat and drink, G almanac.
- Seasons with real monthly temperatures and daylight. Nights are black without a fire, flashlight, lantern or lamp.
- A deserted town up the road: hardware store, grocery, diner, pharmacy, library, a few other shops and about thirty houses, with sparse random loot and cars you can hot-wire.
- Library books unlock skills: seasoning wood, carpentry, solar, plumbing, venting, gardening, food preservation and more.
- Build piece by piece: floors, walls, doors, windows, roofs, stoves, beds, pumps, sinks, solar power.
- Progress saves in the browser.

`node tools/shot.js <dir>` plays in a headless browser, checks the main systems and saves screenshots.

## Graphics

The game is drawn in 3D with three.js. The source is in `gfx/`; after changing it run `npm i && npm run build`, which writes `render.bundle.js`. Press V in the game to switch quality. `sample3d/` is the earlier one-scene trial.
