# Rotten Diner: architecture

The game is one pure function: `step(state, input) -> { state, events }`.
The 3D view, sound, menus and saving sit around it. They read the state, react to the events, or supply the input. They cannot change the rules.

## Rings
A file may import only from its own folder or a lower ring. Folders in the same ring never import each other.

| Ring | Folder | Job | Pure |
|---|---|---|---|
| 0 | `data` | Tables: ingredients, kitchen, difficulty, fixed rules | yes |
| 1 | `game` | All rules. Reached only through `game/index.ts` | yes |
| 2 | `bot` | Plays whole shifts with no screen | yes |
| 3 | `session` | Which screen is up, pausing, notices, best score | yes |
| 4 | `view` | three.js | no |
| 4 | `audio`, `input`, `ui`, `save` | Web Audio, keyboard and touch, React, browser storage | no |
| 5 | `app` | Fixed 60 steps a second. Wires everything together | no |

Pure means no three.js, React, browser, clock or `Math.random`.
`tests/outer.test.ts` fails if any of these rules is broken.

## Public signatures
| Folder | Signature |
|---|---|
| `game` | `startShift(seed, settings): GameState` |
| | `step(state, input): { state, events }` |
| | `retune(state, settings): GameState` (a slider moved during a shift) |
| | `intentOf(state): Intent \| null` (what the button would do now) |
| | Read helpers: `qualityOf`, `isBad`, `accepts`, `foodPosition`, `stationOf`, `servingPoint`, `secondsLeft`, `distance`, `nextStop`, `standable` |
| `session` | `openMenu`, `startPlaying`, `togglePause`, `pause`, `toggleMute`, `tune`: each returns a new `Session` |
| | `advance(session, input): { session, events }`, `isRunning(session)` |
| `view` | `createView(canvas, onProgress): Promise<{ draw({ prev, next, alpha, events, frameMs }) }>` |
| `audio` | `createAudio(): { unlock, play(events), setMuted, follow(state) }` |
| `input` | `createInput(surface, pause): { sample(): Input }` |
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
| Current shift, pause, notices, what is saved | `Session`, a read-only value. `app/main.ts` holds the current one |

## Patterns
- **State machine.** A customer is `Human | Zombie`, each with its own phases. A loose human does not compile.
- **One place per dish.** Food is in a hand, at a station or on the floor. It cannot be in two places.
- **Worked out, not stored.** Quality, time left and animation come from the state, so they cannot disagree with it.
- **One answer to "what does the button do?"** The rules, the hint on screen and the bot all ask `intentOf`.
- **Events.** Score and sound follow from the list that `step` returns.
- **Tables.** A new recipe is one row. The sliders, the presets and the save check read one table.

## What makes it fun, and how that is checked
The first playable version was not fun. In 90 simulated shifts a steady cook never saw a zombie break loose, and on Normal stood still 61% of the time.

| Change | Where |
|---|---|
| Throw food at stoves, guests and zombies. The game helps the aim | `game/throw.ts` |
| Three hordes a shift, each bigger, with 6 seconds of warning | `game/horde.ts` |
| A streak multiplies coins, a mistake ends it | `game/score.ts` |
| Splashes, words, shake and short freezes, one table row per event | `view/impact.ts`, `view/words.ts`, `app/pace.ts` |
| Music that speeds up | `audio/music.ts` |

After it, the same steady cook stands still about 21% of the time on Normal and 11% on Nightmare. Only people can say whether it is fun.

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
- `src` has 4161 lines of TypeScript. The aim was 900, set before the realistic 3D view existed.
- Check A8 fails: 28% of the code is pure, the limit is 50%. The realistic 3D view added code that has to draw. The rules did not change.
- There are 5 runtime packages. The aim was 3. The two extra ones only hold the fonts.
- Sound, touch and menus have no automatic tests. A test player served humans and zombies in a real browser with key presses.
- Speed on a real graphics card or phone is not measured. A busy kitchen has about 500,000 triangles and 91 draw calls.
- The models in `public/models` are made by `node tools/bake/bake.mjs`. Change the code there, not the files.
- A dish made of several ingredients needs a new shape for `Food`.
- A new customer kind needs code in several files. The compiler lists them.
