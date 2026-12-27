# Innistrad Horrors in three.js

The whole game in three.js: heroes, gear, monsters and scenery modelled in Blender, sound cut from
recordings. The rules, numbers, areas and saves are the Godot game's, so a hero saved in one version
loads in the other. The controls and rules are in the main [README](../README.md).

## Build and test
- `npm install && npm run build` writes `dist/` (about 24 MB). Any web server can host it.
- `node tools/playtest.mjs [dir]` plays the built game in headless Chromium with mouse and keyboard
  (title, fighting, bag, skills, trading, travel, map, saving and continuing, dying) and must end
  with `PLAYTEST ok` (about 70 s).
- `node tools/simtest.mjs [hero] [seconds per area] [seed]` lets a bot play the act without drawing;
  `node tools/skilltest.mjs` casts every active skill and lists those that did nothing.
- `node tools/shots.mjs '<query>' '<script>'` takes pictures: the script runs in the page with
  `hero(class, level)`, `go(area)`, `play(seconds)`, `draw()` and `await shot(name)`. `SIZE`, `DPR`
  and `OUT` are environment variables. `node tools/lab.mjs` photographs single models.
- `?q=0|1|2` forces a quality. Do not rebuild `dist/` while a browser test runs.

## How it is made
| Path | What |
| --- | --- |
| `src/data.json` | Items, skills, monsters and areas, dumped from the Godot game by `tools/dump_data.gd` |
| `src/game.js`, `hero.js`, `figure.js`, `skills.js`, `items.js`, `area.js`, `map.js` | The rules. They run without a screen |
| `src/save.js`, `variant.js` | Saved heroes in the Godot game's format, kept through `window.parent.tomanoGames` on the shop, or in this browser when opened alone |
| `src/view.js`, `world.js`, `models.js`, `anim.js`, `fx.js`, `sprites.js`, `post.js` | What is seen: figures and gear, areas and light, materials, movement, spells, the last step to the screen |
| `src/ui.js`, `skillart.js`, `itemart.js` | Panels, painted skill icons, inventory pictures photographed from the models (each item's seed varies its shape and colour) |
| `src/audio.js`, `sounds.json` | Which sound plays when |
| `src/main.js` | Loading, input, title screen, quality |
| `tools/blender/` | The models as Python scripts (`pip install bpy`, then `python3 tools/blender/<file>.py`): `heroes.py`, `gear.py`, `monsters.py`, `props.py` |
| `tools/gen_textures.py` | Ground, wall and detail textures |
| `tools/gen_audio.py <recordings folder>` | Cuts and mixes every sound into `public/assets/audio` and writes `src/sounds.json`. The recordings are on Petr's computer and must never be committed |

- Gear is separate models worn by all three heroes and tinted by the item; keep that when adding gear.
- A hero is only saved while playing (`Saver.now`), so the title screen can never replace a save.
- Quality (L): Low, Medium, High. The game steps down by itself when it runs slowly.
