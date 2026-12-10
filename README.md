# Kaboom Atoll

A building demolition puzzle game for the iPad browser. Plant dynamite, set the blast order, press BOOM and bring the building below the yellow line without crushing the houses next door.

- 400 levels in 16 worlds, unlocked one after another
- Physics collapse (Matter.js), dust, sparks and sound
- Up to 3 stars per level: below the line, houses safe, no extra dynamite
- Progress is saved in the browser

## Play

Open `index.html`, or the GitHub Pages site for this repo.

## Edit

`index.html` is built from `src/`:

- `src/src.html` – page, UI and drawing
- `src/core.js` – level generator and physics
- `src/cal.json` – a tested solution's dynamite count and height for every level
- `src/cal.js` – regenerates `cal.json` (needs `npm i matter-js@0.19.0`)

After editing, run `python3 build.py`.
