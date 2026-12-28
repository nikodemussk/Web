# Rotten Diner: architecture

The game is one pure function: `step(state, input) -> { state, events }`.
The 3D view, sound, menus and saving sit around it. They read the state, react to the events, or supply the input. They cannot change the rules.

## Rings
A file may import only from its own folder or a lower ring. Folders in the same ring never import each other.

| Ring | Folder | Job | Pure |
|---|---|---|---|
| 0 | `data` | Tables: ingredients, floor plan, equipment, nights, skills, difficulty, fixed rules | yes |
| 1 | `game` | All rules. Reached only through `game/index.ts` | yes |
| 2 | `bot` | Plays whole shifts with no screen | yes |
| 3 | `session` | Which screen is up, moving furniture, notices, progress | yes |
| 4 | `view` | three.js | no |
| 4 | `audio`, `input`, `ui`, `save` | Web Audio, keyboard and touch, React, browser storage | no |
| 5 | `app` | Fixed 60 steps a second. Wires everything together | no |

Pure means no three.js, React, browser, clock or `Math.random`.
`tests/outer.test.ts` fails if any of these rules is broken.

## Public signatures
| Folder | Signature |
|---|---|
| `game` | `setUp({ settings, night, won, spots }): Setup`, then `startShift(seed, setup): GameState` |
| | `moveItem(layout, id, tile): { layout } \| { problem }`, `arrange(won, spots): Layout` |
| | `step(state, input): { state, events }` |
| | `retune(state, settings): GameState` (a slider moved during a shift) |
| | `intentOf(state): Intent \| null` (what the button would do now) |
| | Read helpers: `qualityOf`, `isBad`, `accepts`, `foodPosition`, `stationOf`, `planOf`, `servingPoint`, `secondsLeft`, `waitFor`, `goalsOf`, `distance` |
| `session` | `openMenu`, `chooseNight`, `startPlaying`, `openKitchen`, `rearrange`, `togglePause`, `pause`, `toggleMute`, `tune`: each returns a new `Session` |
| | `advance(session, input): { session, events }`, `isRunning(session)` |
| `view` | `createView(canvas, onProgress): Promise<{ draw({ prev, next, alpha, events, frameMs, hand }), aim(pixel) }>` |
| `audio` | `createAudio(): { unlock, play(events), setMuted, follow(state) }` |
| `input` | `createInput(surface, pause): { sample(): Input, use(skill) }`, `createHandInput(surface, { aim, move })` (pointing at furniture) |
| `ui` | `createUi(host, actions): (model) => void` |
| `save` | `load(open): Save`, `store(open, save)`, `parseSave(unknown): Save` |
| `bot` | `BOTS: { idle, cook }`, each `(state) => Input` |

## Who owns what
| State | Only owner |
|---|---|
| Chef | `game/chef.ts`. A bite in `customers.ts` starts the safe time |
| Food condition | `game/food.ts`. `chef.ts` moves food between places |
| Customers and arrivals | `game/customers.ts` |
| Coins, reputation, lives, counters | `game/score.ts`, from events. `retune` adjusts lives when that slider moves |
| Random numbers, time, result | Inside `GameState`, so a copied state replays the same |
| Where the equipment stands | `Layout` in `GameState`. Only `game/layout.ts` makes one, so every layout can be walked |
| What is unlocked | Nobody. It follows from the number of nights won |
| Current shift, pause, notices, what is saved | `Session`, a read-only value. `app/main.ts` holds the current one |

## Patterns
- **State machine.** A customer is `Human | Zombie`, each with its own phases. A loose human does not compile.
- **One place per dish.** Food is in a hand, at a station or on the floor. It cannot be in two places.
- **Worked out, not stored.** Quality, time left and animation come from the state, so they cannot disagree with it.
- **One answer to "what does the button do?"** The rules, the hint on screen and the bot all ask `intentOf`.
- **Events.** Score and sound follow from the list that `step` returns.
- **Tables.** A new recipe, night or piece of equipment is one row. The sliders, the presets and the save check read one table.

## What makes it fun, and how that is checked
The first playable version was not fun. In 90 simulated shifts a steady cook never saw a zombie break loose, and on Normal stood still 61% of the time.

| Change | Where |
|---|---|
| Throw food at stoves, guests and zombies. The game helps the aim | `game/throw.ts` |
| Hordes, set per night, with 6 seconds of warning | `game/horde.ts` |
| A streak multiplies coins, a mistake ends it | `game/score.ts` |
| Splashes, words, shake and short freezes, one table row per event | `view/impact.ts`, `view/words.ts`, `app/pace.ts` |
| Music that speeds up | `audio/music.ts` |

| Ten nights that unlock stoves, tables and skills | `data/nights.ts`, `data/items.ts`, `data/skills.ts` |
| A kitchen the player lays out | `game/layout.ts`, `session/build.ts` |

On Normal the steady cook now stands still 4% to 14% of the time, depending on the night. Only people can say whether it is fun.

## The kitchen and the nights
- The floor has 13 by 7 tiles. Everything stands on one tile. The row along the counter stays free.
- The chef moves the furniture himself. What he carries leaves the layout until he puts it down, so it cannot be in two places.
- Keys steer him as in a shift. A click or tap becomes an errand: he walks there and uses his hands. Both end in the same two functions, `lift` and `putDown` in `session/build.ts`.
- If the night opens while he carries something, it goes back to where it came from.
- A move is refused when the chef could no longer reach every free tile and every station. A test makes 300 random moves and walks to every station.
- `planOf(state)` turns a layout into walls, stations and walking routes, once per layout.
- `kitchen.glb` holds the empty room and one unit per kind of equipment. The view copies the units to their tiles.

Simulated shifts on Normal, 12 per night. The slow player pauses 0.3 s after each press, and sometimes 1 s.

| Night | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Steady cook survives | 12 | 12 | 12 | 12 | 12 | 12 | 12 | 12 | 12 | 11 |
| Slow player survives | 12 | 11 | 11 | 11 | 8 | 5 | 2 | 3 | 2 | 0 |

Neither moves any furniture, and both use the skills in a simple way.
One loose zombie used to bite four guests in five seconds. It now chews for 3.5 seconds after each guest.

## How it was made
Three designers were started with the same brief. One failed to start, because its model needs paid credits. Two finished.
The scorecard was written and locked before either ran. No judge from another AI company was available, so there was none.

| | Design 2 | Design 3 | Merged |
|---|---|---|---|
| Architecture | 8 of 9, view swap not run | 9 of 9, view swap not run | 10 of 10 |
| Code, first 9 checks | 3 of 9 | 3 of 9 | 9 of 9 |
| 40 injected bugs caught | 34 | 32 | 37, and 236 of all 254 |

**Base: design 3.** `step` returns a new state and never edits the old one. It also had no imports that skip a folder's front door. Design 2 had 18.

**Taken from design 2:**
- A zombie that bites a human stays loose. Design 3 had this rule wrong.
- `intentOf` carries where the food goes, which shortened the action code.
- One fixed `STEP`, no longer passed through every function.
- `feed` answers yes or no and its caller removes the food.
- Storage is opened inside the safety net, because a browser can refuse it.
- The canvas is resized only when its size changes. Design 3 rebuilt it every frame.
- The menus redraw 10 times a second, not 60.

**Rejected from design 2:** the separate `math` folder (one more layer, used by one caller), and a world that is edited in place.

**Added in the merge:** every rule that depends on the kind of customer is now checked by the compiler. A test with a third kind, an inspector, showed the first merge missed most of them.

**Also rejected:** an entity component system (built for thousands of things, this game has under 20), a Redux store (rules would sit behind the UI library), and interfaces for each outer part (the rules never call outwards, so they would be empty).

## Known limits
- `src` has about 5100 lines of TypeScript. The aim was 900, set before the realistic 3D view existed.
- Check A8 fails: 33% of the code is pure, the limit is 50%. The realistic 3D view added code that has to draw. The rules did not change.
- There are 5 runtime packages. The aim was 3. The two extra ones only hold the fonts.
- Sound, touch and menus have no automatic tests. In a real browser, a script made the chef carry a stove by keys, mouse and touch, and played a night with key presses.
- Speed on a real graphics card or phone is not measured. A busy kitchen with everything unlocked has about 550,000 triangles and 199 draw calls.
- The models in `public/models` are made by `node tools/bake/bake.mjs`. Change the code there, not the files.
- A dish made of several ingredients needs a new shape for `Food`.
- A new customer kind needs code in several files. The compiler lists them.
