# 33 Rearchitecture

Five goals, in the user's order: as moddable as possible, parallel work by many agents, performance, a simpler web version, a full desktop version. Written on 30 December 2026 from the code at `336f49e` and the first recorded playtest. Order and gates only, no dates.

**Status: proposed.** What the user has settled is at the end.

## The answer in short

- **Rebuild the structure and keep the contents.** The rules of the economy, the building kits, the shaders and the paper are good and mostly approved. What fails is how they are joined.
- **One rule carries the moddability: the 1904 game is itself a mod.** It gets no door that other mods don't have.
- **One code base, two hosts.** The web demo is the same game with one pack, light settings and an end date. It isn't a second version to maintain.
- **Move in small steps with the game playable throughout.** A fixed playthrough proves after each step that nothing changed. No big switch at the end.
- **Fix the contracts for play last.** You didn't want to go on playing yet, so letters, offers and building will still change. World, commands, packs and drawing can be settled now.

## What the code says

| Measured | Result | What follows |
|---|---|---|
| Same seed, 120 months, twice | The same world to the last character | We can prove that a rebuild changes nothing |
| One month of the economy (Mac) | 3 ms, worst 15 | The economy isn't the speed problem. No other language, no threads for its sake |
| The world after ten years with nobody playing | 1.9 MB of plain JSON | Saves, replays and copies for planning are cheap |
| Drawings of the six places | 398 MB, Marrable alone 117 (27 compressed) | Impossible as a web download. The format must change |
| Characters in lines longer than 200 | 73% | Two agents on one file collide almost always |
| Files outside `kits/` that name kits such as `'villa'` | About 20 | A new building needs edits all over the game |
| `sim/` and `trade/` importing from `page/` | 24 imports, nearly all for words and units | Rules can't run or be tested without the page's code |
| `sim/` importing `raise`, `kits`, `world/make` | 7 imports | The rules load drawing code to learn how big a house is |

Already right, and kept: the world is plain data with a change log, the picture never writes to it, an act and its quote are one piece of code, kits register themselves, and everything is seeded.

**Where I disagree with "nearly a full rewrite":** some 4 MB of working code would be thrown away to mend its joints, along with looks you approved one by one. What does get rewritten: the page's shell, the store and saves, how a month is put together, how content is declared, and the format of the drawings.

## The parts

A check refuses any import that isn't in the last column (`experiments/prototype/tools/parts.mjs`).

| Part | Holds | Knows nothing of | May import |
|---|---|---|---|
| `contracts/` | Types, and nothing that runs | Everything | Nothing |
| `shared/` | Geometry and chance | Everything | Nothing |
| `core/` | The world's tables, change log, commands, saves, registries, loading packs | 1904, money, drawing, browser | shared |
| `rules/` | The machinery of a month: hiring, markets, transport, building, moving | Names of goods, places or buildings | core, shared |
| `land/` | Terrain, roads, planning, plots | Which period it is | core, shared |
| `models/` | Scenes, materials, tools for kits | The economy | core, shared |
| `picture/` | The renderer, light, seasons, things that move, the drawings of places | How anything is decided. It gets a feed | models, land, core, shared |
| `ui/` | Desk, sheets, map, layers, input | How anything is worked out. It reads and sends commands | picture, core, shared |
| `packs/base-1904/` | Goods, trades, kits, letters, words, region, start | Reaches the rest only through the public door | models, core, shared |
| `hosts/web`, `hosts/desktop` | Files, saves, windows, loading packs | The game | All of them: here it is put together |

Changed in step 1, when the check was written:

- **`shared/` is new.** Points, polygons and seeded chance are used by the rules, the land, the kits and the picture alike. In `core` they would have opened `core` to everybody who measures a distance.
- **"Only from parts above it" is now a list for each part.** By the order alone the picture could have imported the rules, and the page as well, which the third column forbids.
- **Tests and tools** may import everything, and nothing may import them.

Changed in step 2, when the contracts and the three mods were written (`experiments/prototype/contracts/README.md` has the evidence):

- **A pack imports nothing from the game.** It is handed what it needs, the tools for a kit too. An import would tie every mod to where our files happen to lie, and a mod in a player's own folder couldn't find them.
- **The steps of a month have other names and another order**: outside, prices, offer, hire, buy, live, shops, make, bills, books, decide, build, move, letters. That is what the code does. What is made in a month is sold in the next, so `make` comes after trade.
- **A month takes 3.4 ms, and 6.1 with the post and the paper**, which the 3 ms below left out. The loader adds nothing that can be measured.
- **Registries for crops and clauses weren't written**, since no mod and no piece of the game needed one yet. Surfaces, materials, signs, lamps and forms have one, because [time](35-time.md) needs them. 82 of the 170 exceptions don't go with these contracts, 38 of them because play has to decide first. Step 4 can't end with an empty list on this alone.
- **Most mods will be written by agents** (you, 31 December). So a mod is checked by one command, `tools/mod.mjs`, and `mods/AGENTS.md` is a contract as well: it changes with them.

## The contracts

1. **World.** Plain tables, each with one owner. A mod gets a table of its own, `world.mods.<its id>`. Saves carry a version, and the list of packs with theirs.
2. **Commands.** Everything a player, a mod or a test does is `{ act, args }`, with a quote before it. The list of commands plus the seed is a replay. That gives us bug reports, tests and saves that can be checked. Since 1 January all of it goes through `core/door.mjs`, letters and the papers on the desk too, and ten years played again from the list come out the same to the last penny. The Administration's departments will use the same door.
3. **The month as named steps**, each stating what it writes (names above, under step 2). A mod can add a step before or after another, or replace one. In tests, a step that writes something it didn't declare fails.
4. **Registries.** Goods, trades, kits, materials, layers, sheets, letters, clauses, events, habits of owners, acts, regions, scenarios, words. Each entry has an id such as `base:brewery`, and may have `from` and `until` years.
5. **A kit is a card and a drawing.** The card is data: size, stretch, homes, uses, years, cost. Rules read the card only. The drawing is today's `make(...)`, loaded only by the picture.
6. **The picture's feed.** What stands where, what changed, what moves, hour and season. The renderer imports no rules, and nothing outside it knows which graphics interface it uses. So it can be replaced whole, by one in another language if need be.
7. **Sheets and layers.** A sheet is what it reads plus how it is laid out. A layer is `paint(world) -> tones`. The layers job now under way is the first real use of this.
8. **Words.** All text in tables by key, with the voice of each correspondent apart from the facts. The rules hand over facts, never sentences. That also fixes the wordiness in one place, and allows other languages.
9. **Time.** Everything changes with the years by default, and only when it is renewed. The state of the art is a clock of its own beside the calendar, by strand, and can be frozen, slowed, or diverted to a timeline of a mod's own. See [35](35-time.md).

## Modding

| Depth | What it is | Example |
|---|---|---|
| Data | JSON, no code | A new good, trade, price, sign, scenario |
| Script | JavaScript with the public door | A kit, an event, a sheet, a layer, a habit of owners |
| Replacement | A whole step, part of the picture's style, or the UI | Another way of setting wages; no paper desk at all |

- **Load order is explicit.** Changing somebody else's entry is a named patch, and the game lists who changed what.
- **A missing or broken pack never destroys a save.** Its entries become plain stand-ins and the game says so.
- **Chance comes only from `core`**, so a modded game can still be replayed.
- **Script mods are trusted code.** A real sandbox around kits and sheets would cost much and still leak. The game says so before switching one on. The web demo loads none.

**Most mods will be written by agents** (the user, 31 December). So a mod is easy if an agent who has never seen the game gets it right with only the guide, the contracts, a list of what there is and one command that checks it. Faults are found early and say what would be right. The last proof is just that: fresh agents with a request of one line each.

**The proof is three small mods, written before the contracts are called done:** a cider trade (good, orchard use, works, kit, a letter), a new layer with a sheet, and a scenario with another region starting in 1930. If one of them has to touch the game's own files, the contract is wrong.

## Work by many agents

- **One part, one owner, one folder.** The import check makes that real.
- **Normal formatting, lines of at most 120 characters.** Done once by machine, while nobody else is working.
- **Types without a build step.** Contracts in `.d.ts`, checked by `tsc` over plain `.mjs`. The game still starts with nothing installed, and mods need no tools.
- **Every part tests itself in under a minute without a graphics card.** The last round spent about 86% of one thread's time waiting for pictures and tests.
- **One thing viewable by itself**: one house, one sheet, one tree, without loading a town.
- **A contract changes in a commit of its own**, with the three test mods passing. Everybody else builds on the merged version.

## Performance

The cost lies in the picture and in laying things out, so that's where the limits go. Proposed limits:

| | Web demo | Desktop on the ASUS | Desktop on the Mac |
|---|---|---|---|
| Moving picture, 1080p | 30 a second | 30 a second | 60 a second |
| Longest stop while months pass | 50 ms | 50 ms | 33 ms |
| Page open to town on show | 10 s after the download | 8 s | 5 s |
| Graphics memory | 500 MB | 1 GB | 1.5 GB |

- **Three levels of picture, not switches everywhere**: light, normal, full. The light level leaves out whole passes.
- **Nothing in the world may go missing in the picture without a word.** The playtest had buildings vanish. The feed makes that checkable: what the world says stands there, against what is drawn.
- **Work by change, not by month.** Light, shadows and sheets are redone only where something changed. The jumps you saw in the lighting are the opposite of that.
- **WebGL2 stays.** See below.

### Which stack draws the picture

Agreed with the user on 30 December: test first, then choose. The first test is done.

On the ASUS at 1080p, before the speed work, the graphics card took 23 to 59 ms a frame and JavaScript 7 at most (`SPEED-REPORT.md`). Another language shortens only the second number. The card runs the same shaders whoever calls them.

| Option | Helps | Costs |
|---|---|---|
| Draw less, in today's renderer | The card's time everywhere | Least. The approved look can stay |
| WebGPU from JavaScript | The card can do its own sorting and culling. Perhaps a shorter start on Windows | Porting renderer and shaders, and a fallback |
| Rust with `wgpu`, native and as wasm | The same, and less processor time and browser memory on the desktop | All of that in a new language, and a bridge to the HTML paper and the JavaScript kits |
| wasm for heavy sums only | Loading and preparing towns, not frames | Small, and can come later |

**WebGPU is out for now: tested on the ASUS on 30 December.** Chrome and Edge 159 refuse it on this card (blocklisted by driver). Forced on, it drew the same list of shapes for a wood in Stennet, June, 1080p, more slowly:

| Card's time, ms | 5 px a metre | 0.87 px a metre |
|---|---|---|
| WebGL2, as the game draws it | 15.8 | 15.0 |
| WebGPU, the same list | 27.0 | 39.3 |
| WebGPU, culled on the card | 28.8 | 40.7 |

- `wgpu` in a browser goes through the same WebGPU, so Rust gains nothing there. A native renderer on this card wasn't measured. It would use the same Direct3D 12 driver, so nothing promises that it would do better.
- Not known: why it is slower, how other cards do, and how the large light shaders would compile. Worth asking again when the browsers offer WebGPU on this card by themselves. The trial is on the branch `trial-webgpu`.
- **What is drawn before the trees matters**: with ground and houses first, the card draws the woods about 25 ms quicker at the outermost zoom. Whoever changes the order times it.

**So the way to speed is to draw less, and a trial says it works.** The camera has no perspective, so a pan only slides most of the picture, yet a moving frame costs as much as a still one. Keeping what is drawn and adding the new edge took 50 to 63 % off a panning frame on the Mac at 1080p, in ten views (Marrable and Stennet, June and December):

| Panning frame, ms | now | kept, 1/16 drawn again each frame | kept, 1/4 |
|---|---|---|---|
| Marrable, middle, June | 29 | 12 | 16 |
| Stennet, middle, December | 43 | 17 | 23 |

- Nothing rules it out. Water has to be drawn in every frame, and patches whose light, ground or buildings change have to be drawn again. Zooming and turning gain nothing.
- With a sun that goes round, more must be drawn again. A quarter each frame still saves 37 to 49 %.
- **On the ASUS it holds, but less at the size the user plays at.** With 1/16 drawn again it saves 37 to 70 % at 1920 x 1080, and 13 to 50 % in a window of 1280 x 631, where a panning frame falls from 18 to 24 ms to 12 to 16.5. Drawing 1/4 again saves only 1 to 33 % there. No seams or wrong colours were seen.
- **To be built, after the work on the light.** Every separate small area costs that card a nearly fixed amount, so as few as possible in a frame. A running sun wants more drawn again than 1/16, so the two have to be tuned together on the ASUS. The trial is the branch `trial-reuse`.
- Grass and ground at half the resolution: left out. It saves 1 to 3 ms and blurs the grass at rest.

## The web demo

- Static files, no server. Saves live in the browser.
- One pack, the region cut down if need be, the light level, no mods, and an end date.
- **Its hardest problem is size**, if finished drawings are sent. The rules for every building are 0.27 MB and all code 1.5 (measured 31 December, [35](35-time.md)), so making the first town in the browser is the likelier way; it takes one processor of a Mac some 8 seconds. To be tried first, in a small experiment: send the record (0.3 MB compressed) and raise the buildings in the browser, as the game already does for new ones, against a leaner drawing format. Target: 30 MB before the first town is on show. If neither gets there, the demo is Marrable and its nearest neighbours only. The same experiment tries the game in Safari.

## The desktop version

**For now: Electron, to be settled after a test in Safari.** It brings the same Chromium to every machine, and Node for making drawings and reading mod folders. Whatever is special to it stays inside `hosts/desktop`.

- *Tauri* is smaller and stricter about security, but uses Safari's engine on the Mac, where the game has never been tried. The web demo has to work in Safari anyway. If it runs well there, and drawings can be made without Node, Tauri becomes the better choice.
- *A renderer in Rust* would also speak against Electron, but the test above gives no reason for one.
- *A native engine* (Godot, Unity) would mean writing every kit and shader again, and losing JavaScript for mods.

It also ends what stopped your first session: today the game depends on a separate little server that can be closed under it.

## Order

Every step leaves a game that plays, and a gate decides whether the next one begins.

| # | Step | Can run side by side | Gate |
|---|---|---|---|
| 0 | Finish the playtest fixes. Then the two drawing tests | Yes, running now | You play again, and friction is no longer what stops you |
| 1 | Record the fixed playthrough. Format everything. Switch on the import check, with today's wrong imports listed as exceptions | No, one agent alone | The same world and the same pictures as before |
| 2 | Contracts as types, the three test mods written against them, a command that checks a mod | One or two agents | Fresh agents write three more mods from the guide alone. You take a quick look |
| 3 | `core`: tables, commands, registries, saves, and [time](35-time.md): what is made new is chosen in one place and written down | No | Fixed playthrough unchanged, old saves open |
| 4 | Take apart: words out of the rules; kit cards; month steps; picture's feed; page's shell; hosts | Yes, six owners | The list of exceptions is empty |
| 5 | Move 1904 into its pack | By kind of content | The three mods run without touching the game |
| 6 | Web demo and desktop shell | Yes, two owners | Limits met on the ASUS |
| 7 | A second time and place as a pack | Yes | It needed no change to the parts |

**Step 3 begins with what a house looks like.** Today that is worked out anew each time it is drawn. First it is written on every building, those of the first day and of old saves included, by the function that draws it now. The pictures stay the same to the triangle, the recorded world gets one more field. Only then may a pack with other years be loaded, or houses that have stood for years would change. Second, the one way of choosing takes the place of the five there are: style, sign, surface, the landlords' choice, and what joins a row. Freezing and timelines come along at no cost, since an ordinary game has no table for them. Cutting off trade waits for step 4.

What eleven test mods found missing stands in `experiments/prototype/contracts/README.md`, in order of weight: "Step 3 has to bring" and "Step 4 has to bring".

Steps 1 and 2 don't depend on play and can follow straight after 0. The contracts for letters, offers and building wait until you've played again.

## What could go wrong

| Risk | Answer |
|---|---|
| A fine structure around a game that isn't fun | Gate 0. Play decides before the contracts for play are fixed |
| Contracts guessed wrong | Test mods first, and our own game is the largest mod |
| Months without anything to see | Small steps on the real game, never a second copy beside it |
| Mods make it slow | Each step, layer and sheet is timed, and the game names the slow one |
| The look drifts in the move | Approved pictures compared after each step |

## Settled with the user, 30 December

- **The demo ends** with 1913 for now. It isn't important yet and will change, so the year is a setting and not a rule.
- **Script mods are trusted code**, with a warning and no sandbox.
- **The picture stays with WebGL2.** Electron or Tauri waits for the test in Safari.
- **Builders are limited:** how much can be built at once depends on how many builders the region has.
