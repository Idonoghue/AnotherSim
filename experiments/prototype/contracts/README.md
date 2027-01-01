# The contracts

Types, and nothing that runs. Start with `index.d.ts`; each file says at its head what it is about. Whoever writes a mod wants `../mods/AGENTS.md` instead.

`node tools/types.mjs` holds `core/`, `packs/` and `mods/` against them. `node tools/packs-check.mjs` does everything twice, as the game of today does it and out of the pack, and compares. A contract changes in a commit of its own, with both passing.

| File | What | Whose work can go on alone behind it |
|---|---|---|
| `world` | The tables, and who writes to which | `core`, with everybody reading |
| `acts` | Commands, plans, quotes | rules on one side, page on the other |
| `month` | Steps, events | each step by itself |
| `goods`, `kit` (card) | What an economy is made of | the pack's contents, without a line of code |
| `kit` (drawing) | What draws a building, and with what | each kit by itself |
| `place` | Regions, scenarios, ground | `land` |
| `picture` | All that the renderer is told | `picture`, replaceable whole |
| `sheets` | Layers and sheets | each by itself; the page that lays them out |
| `words` | Sentences, names, formats | languages and voices |
| `game` | What code is handed: the public door | |
| `pack`, `save` | Order, changes, faults, missing mods | `core`, hosts |
| `time` | Years, timelines, freezing, what is chosen when; surfaces, materials, signs, lamps, forms | the content of other decades |
| `play` | **Provisional**: letters, offers, building | nobody yet |

## The 170 exceptions in `tools/parts-exceptions.mjs`

Read one by one, by what each really imports. **88 go with a contract, 82 don't.**

| Goes with | How many | Which |
|---|---|---|
| Words, formats, names | 39 | All 19 for words and units; 8 where the page or a sheet wants a name or a date; the letters' and the paper's own (12) |
| Regions, scenarios | 20 | All 18 on `world/region.mjs`; the lists of firms and sites |
| The card | 12 | `fits`, `homesIn`, `LAST`, `TERRACES` |
| Goods, land, trades | 9 | Both lists of goods; 7 that ask what a trade needs |
| Acts, and the month run by the core | 3 | `desk`, `main` and `start` calling the rules |
| World and `Ask` | 3 | Two layers and the town's sheet |
| Drawings registered, the feed | 2 | `raise > kits/index`, the carts |

| Stays | How many | What it wants |
|---|---|---|
| Offers, clauses, Garside, answers, notices, building with its sketch | 38 | Play has to decide first. The offer sheet alone is 9 |
| Materials, crops, signs, how a surface looks | 27 | Surfaces, materials and signs have a registry now, for the sake of time. Most of these files ask for the shader's own numbers though, and that is a matter for `picture`. Crops have none |
| Plans that rules and drawings share | 5 | A third part of a kit between card and drawing: the market's pitches, how a farmyard lies, the station's rail |
| What the trade sheets reckon | 4 | The rules writing the web of goods into the world, or a quote for it |
| Hosts | 4 | A contract for files, saves and the server. Step 6 |
| Lists and geometry in the wrong file | 4 | Moving them to `shared` |

So step 4 can't end with an empty list on these contracts alone.

## What the shaders can't do from data

The registries of surfaces, materials, signs and lamps feed tables that the shaders have. No branch was added. So a mod can bring another colour, size or mixture of what is there, and not more:

- **Surfaces.** The length of the table is written as the number 11 in `../buildings/ground-gl.mjs`, for three tables. It has to come from the registry before a twelfth can be drawn: step 3 does that, so mods may write theirs now. The number of a surface has four bits, so sixteen is the end, and fourteen for a footway. Tracks and verges are known by their numbers, 9 and 10. There are three kerbs.
- **Patterns.** Nothing but the fourteen there are (`node tools/mod.mjs list fields surfaces`). Asphalt with white lines, tramlines and joints in concrete would be new ones.
- **Materials.** 39 kinds with colours and settings. Pantiles, pebbledash and curtain walls would be new ones. A house's walls and roof are numbers of its style and not entries, so a roof can't be renewed by itself yet.
- **Signs.** 49 at most, three lines of twelve letters, one alphabet, painted. Enamel, neon and hoardings would be new.
- **Lamps.** One kind for the whole region, compiled into the shader of `view/night.mjs`. Gas and electric light side by side need a table there.

## Step 3 has to bring

In order of weight. After each stands who needed it: a mod in `mods/`, or this work.

1. **The look of every building, written down** when it is made, and for old saves when they are opened, with the function that draws it now. Then one way of choosing (`core/time.mjs`) for style, sign, surface, the landlords' house and what joins a row. Until this is so no pack with other years may be loaded. *This work, for time.*
2. **Numbers as curves that move while a game runs**: prices, work, what people buy. Today the lists of goods and trades are read once, and `recipe()` remembers what it has worked out. A works keeps the numbers of the year its machines were made. This cost its author more than anything else. *saddler; skelder-1930.*
3. **Saves that lend everything a world names.** `core/save.mjs` lends goods, land, trades and kits of a mod that is gone, and not yet surfaces, styles, forms, signs and timelines. A street of concrete has to open without its mod. *concrete, great-break.*
4. **What the trial hands to a step and an event, from the running game**: `month.places` and `month.ways`, `world.mods`, `game.told()`, and the lists of `game.buildings()` that are kept. The trial does all of it now. *saddler, no-railway, vicar.*
5. **The table of surfaces in the ground shader as long as the registry**, sixteen at most. *concrete, tar-roads.*
6. **A layer's `street` handed on as `road`.** One line: today's page finds a street under that name and paints it, as the layer Roads does. *carts.*
7. **Whose name an id is.** `nameOf()` takes every colon for an account, so a mod's owner or good gets a wrong name or none in the news. *cider.*
8. **The sums that are the same everywhere** (`core/sums.mjs`), switched on once, with the golden record. Games already begun go on a little differently from then.

## Step 4 has to bring

1. **The month in steps, and a mod's step in its place among them.** Today every one of them runs after the letters, so the saddler's price holds a month late. *saddler, no-railway, cider.*
2. **People who don't leave for an Outside that has broken down as well.** What a month's pay is worth elsewhere is one number in the rules (`E.elsewhere`), and nothing can change it. With all trade cut off 25 to 480 people are left of 4,300. Loans from Outside and wages there belong to it. *great-break, no-railway.*
3. **A cost of bringing goods in and out that can be changed, and that owners reckon with.** Freight, handling and loading are three constants in `sim/index.mjs`. As a deed it would stand beside `short`: `{ "dearer": 2, "goods": "all" }`. Taken by a step afterwards, as now, it only makes people poorer, and nobody decides otherwise for it. *no-railway.*
4. **Demand that depends on something in the world**: harness by the horses there are, petrol by the motors. What people buy is one number a head. *saddler.*
5. **Town streets that wear and are laid again**, with what is right by then. Today a street's wear is 0.3 or 0.5 for ever, so nothing would ever turn to concrete. For a road it is known when: once as much has been mended as there is of it. *carts, concrete, tar-roads.*
6. **Who pays for a surface**: the Administration for roads and streets, whoever owns it for a yard, at the price of the place. The price doesn't weigh in the choice, but it has to be paid, or nothing is laid. *concrete.*
7. **Trains that stop when the line is closed.** The picture has to be told whether the line runs: trains, the station, its smoke and its carts (`life/railway.mjs`). *no-railway.*
8. **Another year's money.** 5.4 for a month's pay, what people spend, what a home costs to finish: pounds of 1904 in the rules. Until then a game of 1930 has two sorts of prices. *skelder-1930.*
9. **What a trade leaves.** The rules take away nearly all of its margin (11 below). It should be decided whether that is meant, for a mod's numbers mean little until then. *pottery.*
10. **The things that aren't works or homes.** `civic` is one job for church, school, station and market, so a chapel could take the place of a school. Roofs, windows and paint are numbers of a style and not yet parts with a life of their own. *This work, for time.*
11. **A fact that letters ask for and nobody gives.** Some of our owners' lines name another who has written (`F.other`), and nothing sets it, so they are never said. *This work.*

## Left out, since none of the pieces and mods needed it

Clauses, new reasons to write, new habits of owners, answers to our offers. Registries for crops and things on the land. Events that do anything but to time (a step does). `chart` over anything but time. Sheets about anything but a town. Changes by arithmetic ("a tenth more"). Mods that load only if another is there. A script that mends a mod's own table after an update. Hooks in every frame, sound, buttons, windows. A page for a mod's act.

## Where the code of today fits badly, worst first

1. **There is one region.** Its rivers, hills and roads are code that 18 files ask, and town names stand in some 40 places more. It could be made to lay out another valley only by changing the text as it loads: `tools/packs/elsewhere.mjs` does it in some thirty changes.
2. **Hiring isn't a step.** Every offer of work carries a function that writes down who came, so nobody can hire otherwise without calling them all. The month is one function of nearly 490 lines, with the rest inside it.
3. **Pounds of 1904 stand in the rules**: freight, what a home costs to finish, what people spend, 5.4 for a month's pay. Another year needs them as data.
4. **Sentences are made while the sums are done.** Borrowing had to be written anew to get at its facts. `build` is only wrapped.
5. **An id with a colon is taken for an account** (`home:cray`) by `nameOf()`, and names are guessed from ids, so the news would write "cider:cider sells".
6. **Only what a trade makes has a price of its own.** Milk, beasts and fruit from the land cost what they cost Outside.
7. **Orchards are drawn, and grow corn in the books.** The 66 orchards of the region count as ploughland. Fruit exists only as money that a farmer is paid.
8. **Lists that nobody can get at**: what people buy, how prices follow the times, the owners' ages, the old works' hands. They are written down twice now, and the test holds the copies together.
9. **The pumps in the towns are only in the picture.** The world doesn't know them, so no mod can ask how far one is.
10. **The Outside can't break down.** Goods can be cut off from it (`short`), but freight, loans, wages and people go on as if nothing had happened: see [35](../../../docs/design/35-time.md#when-the-world-breaks).
11. **The margin of a trade counts for little.** Whatever its price leaves beyond goods, wages and about a seventh, the rules take away as duty, office and waste (`suited()` in `sim/index.mjs`). So a works lives by what its goods cost where it stands and by its sales, and not by the numbers its maker chose. The check says so in figures.
12. **Shapes go by names.** Some drawings ask what their style is called (`name === 'bottle'`), so a style can't be made of numbers alone.
13. A chart has years along its foot and nothing else, and place ids can't have a dash, because roads are taken apart at it.
