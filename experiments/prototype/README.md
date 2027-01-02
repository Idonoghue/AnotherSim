# The first playable region

**Where things stand and what is still wrong: `HANDOVER.md`.** One question: **is the everyday economy fun when nobody is there making things up?** 1904, one market town, five smaller places, a mill, a pit, farms. It runs live, you can look at it, and you can act on it. No language model in the game, no designed opening, and it must never seem to balance itself.

**To play it:** `node experiments/prototype/page/serve.mjs`, then open the address it prints. Nothing to install. With `--stay` the server outlives the terminal or the agent that started it, on Windows and Mac; `--stop` ends it. The first run makes the region and draws up each place, about a minute and a half in all; Marrable comes first and can be played while the rest are made. `--keep` uses the drawings there are even if the code has changed since, which is what you want while kits are being edited. Tests: `node experiments/prototype/tools/test.mjs changed`, see "For agents" below; with `PICTURES=1` they leave pictures in `out/`. The screens are things on a desk (`page/paper/`). `?go=marrable` after the address leaves out the start page and begins in that place, for tests (`?at=` does the same). `?paper=0` gives the old plain page, for tests; it also comes by itself, and says so, if a browser can't lay the desk out.

## Who holds the truth

`record.mjs` holds it: places, plots, buildings, owners, firms. Nothing else keeps its own count or draws its own houses. `raise.mjs` turns one building in the record into a model, for the baker and the live view alike.

| Folder | Job | Reads | Writes |
|---|---|---|---|
| `world/` | Region ground, rivers, roads; plans each place on that ground; surveys plots; the starting buildings; bakes a place for the renderer | the planner, `kits/` | places, plots, roads, fields, first buildings |
| `sim/` | The month: jobs, wages, prices, people, building, money | record | buildings, people, firms, `world.econ` |
| `trade/` | Goods web and offers: the reckoning and their panels | record, `world.econ` | offers and bargains |
| `page/` | Local server, the page, camera, time, map, inspector, panels | everything | nothing: it gives commands at the door, `core/door.mjs` |
| `view/` | Live 3D: draws a place, follows the change log, picks plots | record, bakes | nothing |
| `kits/` | Period buildings, works, streets and land | `../buildings` | nothing |

## Joins

- **Coordinates**: region metres, x east, **y north**, z up. Places are moved, never turned. The old map drew y south; `world/region.mjs` flips it once and nobody else does.
- `raise.mjs`: `raise(world, buildingId, lod) -> { s, kit, height, at, a, W, D, Q }`, in the place's frame with z = 0 at the plot's floor. Same record, same triangles.
- `core/room.mjs`: `fits(kit, poly, street)` is the biggest rectangle for a kit on a plot, by its card; `holds()` only says whether there is one, much quicker: ask it before giving a plot a use. `homesIn(kit, W)`. Whoever asks anything of a kit needs the pack loaded: `packs/base-1904/index.mjs`, which `page/index.html`, `kits/index.mjs` and `fake.mjs` (so `world/make.mjs`) do.
- `world/region.mjs`: `height(x, y)`, `river`, `brook`, `ROADS`, `wet(x, y)`, `marsh(x, y)`, `woods(x, y)`, `fieldAt(x, y)`, `BOUNDS`. Pure and browser-safe. The river's level drops at the weir, along the river, not at one x: `level(x, below)`, or `water(x, y)`. Draw fields from `world.fields`, never from `fieldAt` or `fields()`: the record leaves out what is built on and quarters fields that a village cuts into.
- `world/make.mjs`: `make(seed) -> world`, all six places. Slow parts run in Node and are cached in `out/`.
  - `extend(world, { place, homes, near: [x, y] in region metres, owner, use })` -> `{ ok: true, homes, plots: [ids], streets: [ids], fields: [ids], left: [ids], rebake }` or `{ ok: false, why }`. More land in a running world, browser-safe, 0.1 to 1 s. It looks first for room along the streets there are, then draws streets off them. Nothing old moves or is renumbered, and a refusal changes nothing. `rebake` is true when a street was drawn: streets are part of the baked ground. Plots alone never need it. Fields it lies on are divided (`world/divide.mjs`): `fields` are the parts cut off, gone from the record at once, and `left` what goes on as fields. `kit: 'inn'` instead of `homes` asks for one plot of the size such a building wants, beside a street there is and at the spot pointed at; without a street there it is refused. `use: 'works'` cuts one plot instead, big enough for a kiln, a foundry or at least a creamery, and adds `size: [width, depth]`.
  - **A plan grows.** For one spot there is one list of plots, whatever the number asked for, and the first of them are taken until there is room for that many homes: along the streets there are first, then on new streets, outwards. Only a plot where a new street leaves an old one may give way.
  - **A divided field** keeps its id, crop, farm, owner and, if it is still in its hedge, its gate. Its other parts are `f12-2`, `f12-3`, with `of: 'f12'`; those taken have `gone` from the start. The log says `field` for each part and `field-gone` for what is taken, all with `why`. `mid` is the middle of the field as it first was: `sim/farms.mjs` judges the ground there and `green.mjs` keeps its trees. The lines stand 2.5 m off the plots; a strip, tongue or scrap no team could turn in, and a small part nothing leads to, go with what is taken. `divideField` in `record.mjs` writes it down and shares out the hectares in hundredths, so they add up, in `world.farms` too.
  - *To see a plan before paying:* ask on a copy of the world. The answer also has `each: [{ kit, homes, Q }]`, what each plot was cut for (one plot may hold a row of four to seven homes, so plots and homes differ), and `drawing`, a mark of this very plan. More to ask with: `since`, the month it was first drawn, so that it stays the same plan as months go by; `few: true`, take what room there is; `shown`, a `drawing`: another plan than that is refused, and nothing changes.
  - **What a building looks like is written down, once**: `building.made = { whole: { at, look }, front?, sign?: { at, look } }`, `at` being the state of the art on that day and `look` a style or a sign by name. `lookOf(building)` and `mark(building)` in `record.mjs` read it. Whoever puts up a building calls `remember(world, building)` from `core/looks.mjs` after `build()`; `site()` in the rules does so when work begins, `make()` and the opening of an older save for all at once (`remember(world)`). `front` is a shop's in which somebody follows a trade: a bakery's is a baker's (`front` in the trade's entry), and its sign goes by it. `style` given to `build` is only what is asked for. A kit is told when it was made and how long it has stood (`st.stands`), never today's year.
  - **What is made anew, and when**: `sim/renewal.mjs`, the last thing in a month. Signs after their life, when a building changes hands and when a works shuts or opens; a road between towns when `road.mended` comes to the whole of it. Nothing else changes a look or a surface. `repaint(world, building)` in `core/looks.mjs` does a wall.
  - **Everything that can be chosen is chosen by `core/time.mjs`** (`choose`, `pick`) from the registries in `core/game.mjs`: the card of each kit, with the years of its styles (`packs/base-1904/kits.mjs`), signs (`packs/base-1904/signs.mjs`), what streets are laid with (`packs/base-1904/surfaces.mjs`). `neighbour(world, plot, kit)` in `record.mjs` is the look that a row has to match.
  - Things on nobody's plot are in `world.things`: `weir` and `railway` (`pts`, through the station to the edge of the map).
  - Tests: `node world/test.mjs [seed]`, `node world/test-extend.mjs [seed]`; `node world/people.mjs 1 2 3` for people, homes, jobs and hectares on the first day.
- `world/bake.mjs`: `bake(world, place, opts) -> file` for the renderer. Every building mesh carries its building id. `node world/bake.mjs all [seed] [fresh]` does all six and leaves alone whatever has not changed, in the record or in any code it imports. `bake` does the same, and works on a game under way. Files are `out/bake-<seed>-<place>.bin` (`fileFor`), with `keyOf(world, place)` beside them. Pictures: `node gpu.mjs node world/look-live.mjs <place> [seed] [x,y,ppm,turn,name] ...`.
  - Fields look as they do in June, whatever the month (`month` in `opts`).
  - **Entries of `buildings` without an `id` are not in `world.buildings`**: river water, bridges, railway track and the weir, with `kind`, and `thing` for the weir's id in `world.things`. The weir has no `id` because `view/` leaves out any id it can't find among the buildings.
  - The country runs on 304 m round each place. A place may be any size, and up to 61,000 plants, which `scape.mjs` keeps to.
  - *What `view/` reads (world: write it otherwise if you must, and say so here):* one file per place, the same pack as `node odd.mjs pack` writes (`readPack` in `buildings/town-data.mjs`), in the place's own frame, holding the **whole place at once**, not just a view. From the head: `mid`, `ground` (`packGround`), `buildings: [{ id, F, n, lo, hi, buf, mats }]` and `plants: [{ n, lo, hi, buf, mats, at, low }]`. `id` is the record's, and `F` is the floor in metres, the same as `plot.floor`. `prism`, `test`, `ref`, `others` and `genMs` are not read, so leave them out. A building that goes up later is raised in the browser from the record and set down with `settle` from `buildings/land.mjs` at `plot.floor`.
- `world/far.mjs`: the light models of everything seen only from afar, in `out/far-<seed>.bin`, made after the six places. The country's worker takes from it whatever `view/distant.mjs` would make the same (year, building, plot and ground are written beside each model) and raises the rest. Without the file it raises them all, ten seconds of work at every start. `node world/far.mjs [seed] [fresh]`.
- **Whoever changes `raise.mjs` or another file listed in `world/stamp.mjs`** runs `node world/make.mjs 1 ready` afterwards, or every new machine surveys the region again, a quarter to half a minute, though the result is the same.
- `sim/index.mjs`: `start(world)`, `month(world)`. Browser-safe and seeded: the same seed and the same acts give the same region.
  - **The month is nineteen steps** (`sim/month.mjs`), each a file in `sim/steps/` with the tables it writes to: outside, prices, offer, hire, buy, live, shops, make, bills, books, decide, build, move, settle, letters, events, renew, accounts, departments. What one leaves for the next is in `M`, described at the head of `month.mjs`, and gone when the month is over. Steps of mods stand among them, or for one of them. `index.mjs` has what several steps and the acts ask: what a thing costs, where a works would do well, who lives where.
  - `month(world, { due })` calls `due(world)` before the clock moves on. `start()` first runs the years before March 1904, so people there was never work for have already gone; `econ.opened` says how many. Runnable: `sim/check.mjs`, `sim/players.mjs`, `sim/look.mjs [seed] [months] [fake] [news]`.
- **`core/door.mjs`: the one way to change the world from outside the month.** `act(world, name, args, by) -> { ok, why, ... }` does it and writes it down, refused ones as well; `quote(world, name, args)` changes nothing; `can()` lists all there is, with the department whose matter it is, and the acts of the mods that are played with among them. `by` is left out for the player. **Whatever a page, a test or a tool wants to change goes through here**, or a replay comes out as another game.
  - *What can be done:* the acts of `sim/acts.mjs`; the post in `trade/offers.mjs`: `send { offer }`, `decline { letter }`, `leave { bargain }`, and how the papers lie on the desk, `read { letter | issue | wire | news | cutting }`, `desk { letter | bargain, change }`, `draft { to, paper }`; `freeze { year?, strands? }` and `letGo {}` in `sim/clock.mjs`; `packs { packs, new }` when mods come or go (`sim/newcomers.mjs`). Something new registers itself with `acts({ name: { does, quote, dept } })`.
  - *Given while the month turns* it needs a `by`, and the door notes that it was `inside`. Then it was decided from the world and the seed, and a replay doesn't give it again but holds it against the list. The rule stands in `contracts/acts.d.ts`.
  - **Played again:** `node tools/replay.mjs <save> [<earlier save>]` plays a save from its seed and its list and says whether it is the same game, what differs and since which month; `list` only tells what was done. In a page test `await t.replays()` asks the same of the game just played.
- **Saves, `core/save.mjs`:** `write(world) -> text`, `open(text) -> save`. One line of JSON: `{ seed, t, format, scenario, packs, lent, since, commands, world }`. `lent` is every entry of a mod that the world names, so a game opens without its mod; `reopen(save, game)` gives the game to go on with. The page opens and begins games in `page/start/keep.mjs`.
  - **Whoever changes the world's shape** puts `FORMAT` up, writes a step in `sim/older.mjs`, and adds the last commit before to `tools/older-saves.mjs`, which makes a save with the code of each time. `sim/older-check.mjs` opens them all.
- **The date, `core/time.mjs`:** `date(world, t?) -> { year, month }`, month 0 for January. A game may begin in any year (`world.starts`), so nobody counts from 1904. On the page `when(t)` and `dateAt(t)` in `page/words.mjs` speak of the game that is shown.
- **Workers** are hired with `hire(url)` from `core/game.mjs`, and then told which mods' entries are played with besides the base game's. Hand them `starts` along with `t`.
- `sim/acts.mjs`: `layOut`, `build`, `borrow`, `repay`, `demolish`, `buyLand`... by themselves, without the door: each `(world, args) -> { ok, why }` and `quote(world, act, args)`.
  - All of them: `build { plot, kit }` or `{ plot, way, size?, name? }` for a works of our own, `layOut { place, homes, near? }` or `{ place, use: 'works', near? }` for one big plot, `borrow { amount, from: 'outside' | 'pool', months }`, `repay { loan?, amount? }`, `demolish { building }`, `mend { building }`, `stopWork { site }`, `goOn { site }`, `putFirst { site, before }`, `buyLand { plot } | { field }`, `offerLand { plot, price?, held? }`, `lend { firm, amount, rate, months }`, `give { firm | place, amount }`, `buyWorks { firm }`, `reopen { firm, money? }`, `closeWorks { firm }`, `relief { place, hands, months }`, `rates { rate }`, `dues { due }`, `spend { roads }` (so many gangs as that pays for), `station { gang, road | place | site }`, `road { road, mode }`. `ACTS` lists them.
  - **Departments (`sim/departments/`).** Each of our four is an entry (`finance.mjs` and its like), entered by `all.mjs`; `packs/base-1904/departments.mjs` has the same for the packs. `index.mjs` puts them together with those of mods, hands each what it needs (`handed`) and settles whether what it decides is done, proposed or left. A game for which `all.mjs` isn't loaded has none.
  - **Gangs (`sim/gangs.mjs`).** Works is made of them: a foreman and four men, who are all the men paid out of `econ.budget.roads`. `econ.gangs` is the list, in the shape of `Gang` in `contracts/departments.d.ts`. How many there are to be, the pounds a month and the size of the department are one number: whoever changes it calls `setGangs(world, n)`. Each is at one thing in one place for the month: a road, the streets of a town, a job that is dug, or relief work, which goes half as fast without one. `stations(world)` says where each will be and changes nothing; the month sends them (`sendOut`). The head of Works decides, or the foremen if that isn't left to Works; `station` sends one for a year, or until the job is done.
    - A road or streets being laid and a house being pulled down wait for a gang, and need no builder. One gang leads up to 25 men: its own five, paid by the roads, and hands the job takes on. So a job costs its stone and the hired hands, and the roads are a gang short meanwhile. At least one gang in three stays with the roads.
    - Worn streets make carting in and out of a town dearer (`econ.at[place].ruts`, asked by `ways()`), and not before they are worse than on the first day.
  - **Builders (`sim/builders.mjs`).** Every place has so many people who can build, worked out from what was put up there in the last ten years and from its size. Steady work makes them more, a month at a time, and want of it fewer. All building jobs in `econ.sites` share them: who came first is served first, at home before elsewhere, and whoever can't pay for the month is passed over until they can. `econ.sites` is the queue, in its order. What we have dug takes none (see Gangs).
    - `econ.builders[place] = { men, busy }`. A game without it gets it in its next month; until then it is worked out from the record on asking. `site.held`: its owner lets it stand.
    - `tally(world) -> { all, ours, others, free }`; `inHand(world) -> [{ site, ours, part, men, hands, begins, done, each, why }]`, months counted from now. Both say what this month will be, also for work agreed on a minute ago; `site.at` is what was done at it last month.
    - `months` in a quote for building, streets, roads and mending is until it is finished, with the builders' other work; `begins` is how many of those go by before anybody comes. `roadBy(world, part)` in `trade/clauses.mjs` is the date a road can be promised by.
    - Check: `node sim/builders-check.mjs [1,2,3]`; with `years` after the seeds, ten years with nobody playing in one table.
  - `layOut { place, kit, near }` buys one plot for one building: paid at once, ours at once, and `held`, so that no private builder takes it. Of farmland only what is cut off is paid for, and `econ.forSale` asks less for a field that has become smaller.
  - `layOut` takes `since`, `few` and `shown` as `extend` does, and `build` takes `seed`, so that what was shown is what is built. Quotes for work paid as it goes also have `say`, the sentence without the money, and `now`, what is paid at once; `layOut` adds `note` (why there is room for more or fewer homes than asked) and `taken` (how much farmland, from whom, and what stays). `askOf(args)` and `remember(world, args, answer)` let a worker do the surveying: `page/build/`.
  - A quote is `{ ok, why, cost, ... }`: other numbers are named as they should be read (`months`, `'a month'`), and `needs` is `[{ what, n }]`. An act returns the same `why` and `cost`, and ids for what it made (`site`, `loan`, `firm`, `plots`, `rebake`).
- `world.econ`: `{ wage, bank, world: { good: price }, prices: { place: { good: price } }, stock, made, used, links, history, news }`. Firms: `world.firms[id] = { id, name, owner, way, place, building, cash, size, hands, out, books: [...], open }`, where `way` is a trade, a digging or a use of land in the registries: `packs/base-1904/trades.mjs` and `land.mjs`. What there is, what it costs and takes is asked through `sim/goods.mjs`: `listed(w, good)`, `bought(w, good)`, `recipe(w, way)`, `acre(w, use)`, `travels(good)`, never read from a list.
  - *What `trade/` reads, so the two sides agree (sim: write it otherwise if you must, and say so here):* `made`, `used`, `stock` are `{ place: { good: tonnes last month } }`, `used` counting people as well as works. `prices[place][good]` is what a buyer pays there. A row of `books` is `{ t, price, goods, wages, keep, profit, out, hands }`: `price`, `goods` (materials) and `wages` a tonne, `keep` (upkeep, rates, interest) and `profit` for the month. `history` is a list of `{ t, world: { good: price } }`, oldest first.
  - *Also in `world.econ` (sim):* `rent[place]` a home a month; `rates` in the pound; `income`, ours in an ordinary month; `loans`; `sites`, building work under way; `flows`, last month's payments (`flows(world, who?)` reads them); `moved`, tonnes last month as `{ 'from>to>good': tonnes }`, with `outside` as a place; `brought` and `sent`, the same over the edge for the whole region. A plot's price is a fifth of a home's rent there over twenty years, times its size.
  - *Also in a row of `books` (sim):* `sold` tonnes, and `sales`, `cost`, `rates`, `interest`, `cash` for the month. `goods` includes `firm.other`: duty, insurance and office costs a tonne, which the goods list leaves out.
  - *News:* `{ t, text, place?, plot?, building?, firm?, road?, who?, plots?, buildings? }`. Several of the same thing in a month are one line, with every id in `plots` or `buildings`.
  - *`building.state.shut`:* a shop shut while the family still lives over it, or a school whose teachers were not paid. `lit(building)` in `sim/index.mjs` says whether anybody is trading in a shop. No kit draws it yet.
  - *`world.econ.crew`:* `{ staff, water, schools, roads }`, the part of each at work, 0 to 1. It falls when they aren't paid. `marks`: the months in the last five years when we left somebody unpaid, which lenders count. *Roads (sim):* `road.wear` moves every month, 0 sound to 1 mud, and streets with `road` set follow it, `.2` worse. That isn't logged, so a bake shows it only when made again.
  - *What `trade/` leaves for `sim/`:* `firm.keep = hands` while an owner has promised to keep that many on, and `plot.lease = { to, until }` while a plot is let.
  - *Owners (`sim/owners.mjs`):* `temper(world, party) -> { careful, building, grasping, generous, restless, rooted, age, bent, also, says }`, settled by the seed; `says` is a sentence. `world.econ.owners[party] = { did: [{ t, k, text, why }], shares, ... }`: what each has done with money and why, oldest first, written to follow the name ("built a barn in Cray"). `econ.forSale`: `[{ building | field, from, price, t }]`, what somebody short of money is selling.
  - *Also on a firm (sim):* `carts` (how many of its own, or none), `hours` (.8 while on a four-day week), `shift`, `fair`, `halfday`, `partners: { party: share }`, `seeking` (looking for a partner since), `larder` (materials bought ahead), `barns` on farms, `rust` on a works standing shut (its machines get cheaper, 1 to .35). A building with `own: true` is its owner's own villa and pays no rent; one named `Reading room` is that. A church given a window has `state.window`, the year.
  - *Farms, one by one (`sim/farms.mjs`):* `farms(world, place) -> [{ id, name, place, building, ha, wet, high, field, km, fields }]`, from `world.farms` when it is there and otherwise from the farmyards; a `name` in `world.farms` is used. `farmName(world, farmOrBuildingId)`. `econ.farms[id] = { drained, parts: { wet | high | fair: { use: 'cows' | 'stock' | 'let' | 'fruit', ha, since } } }`. Land that changes is given again to `addField` under its own id, as `pasture`, or with `kind: 'orchard'`, so the log says `field`. The money is still the place's.
  - *`ready(world, format)` (`sim/index.mjs`):* brings an older save up to today and measures the free plots, a few tenths of a second. `start()` does it. **Call it after opening a saved game**, or the first month does.
  - *Works can change hands:* the part `works` (`{ k: 'works', works: firmId }`, on our side only) makes over a works of ours. A letter is one of `short fall road idle rates plots works ahead`.
- `trade/web.mjs`: `flows(world, where?)`: every good's price, made, used, brought in, sent out, who makes it, and what would be worth making and why not.
- `trade/offers.mjs`: `parts`, `reckon(world, offer) -> { answer, worth, why: [...] }`, `make(world, offer)`, `due(world)` monthly. The answer comes from the other side's own books.
  - `due(world)` goes once a month, after `month(world)` or as its `due` hook; either works, and a second call in the same month does nothing. It returns `[{ t, kind, text, to, bargain?, letter? }]`, ready to show as news.
- **The two panels** (`page/` mounts them; plain DOM, no build step, styles scoped to `.tr`, colours from `--tr-*` variables you can set):

```js
import { mount as mountWeb } from '../trade/web-panel.mjs';
import { mount as mountOffers } from '../trade/offer-panel.mjs';
const web = mountWeb(el, { world, onJump, onOffer: party => offers.open(party) });
const offers = mountOffers(el2, { world, onJump, onChange, onGood: good => web.open(good) });
// both return { update(world), open(id), close(), get isOpen }
```

  - `el` is an empty box you size and place, anything from about 420 px wide to the whole screen. The panel fills it, scrolls inside it and sets `el.hidden`. Mounted panels start closed. The title bar and its close button are the panel's own; `onClose()` is called if you pass it.
  - `web.open(good?)`: a goods id, or nothing for where the player left off. `offers.open(id?)`: a party id, a firm id, `shops:<place>`, a letter id (`l3`), a bargain id (`g2`), or nothing for the list of letters and bargains.
  - `update(world)`: call it after every month and every act, open or not. It costs nothing while closed, and never moves the player's place, focus or a slider being dragged.
  - `onJump({ place?, building?, firm? })`: move the camera there. `onChange({ kind, text, bargain? })`: money, land or a promise changed hands, so redraw what you show. `kind` is `signed`, `broken`, `refused` or `declined`.
  - `onSheet(out)`: a letter or a contract has been opened, or put away. `page/pace.mjs` stops time while one is out and gives back the pace there was; a pace the player sets meanwhile stays. `onLead('building:b63')`: somebody pressed a notice in the file. A press on the country beside the papers closes them (`putBy`).
  - A badge for unanswered letters: `letters(world).length` from `trade/offers.mjs`.
  - **New, waiting, done with.** `letter.read` is the month a letter was first opened, `letter.ended` the month it was declined or lapsed, `letter.brief` its one line, `letter.desk.draft` what we have written on the contract and not sent; for a contract of our own that is in `trade.drafts['party|firm']`, for three months. A newspaper (`econ.issues`) and a telegram (`econ.wires`) have `read` in the same way. `trade/gazette.mjs`: `issues(w)`, `unread(w)`, `filed(w)`, `seen(w, issue)`, `leads(story, w)`. `page/news/` shows the paper once a month with what waits beside it (`notes/news.md`); old issues are in the file in the drawer of letters.
  - A notice carries the id of what it is about (`building`, `field`, `plot`, `firm`, `road`), and `buildings` or `plots` when there are several, which are then all marked.
  - `mountOffers` also takes `paper` (optional), an object from `page/paper/index.mjs`: `talks(w, p)`, `bargain(w, p)`, `inbox(w, p)` and `choices(...)` (what another clause could be) lay the sheets out; `dress(box, w)` draws them; `state(box, o)` says which stamps can be used, and brings the rack and Garside's ticket to the desk or takes them away; `closing(l, on)` is the stamp of a letter that has lapsed or been declined; `drafting(box, on, w)` brings the contract out or puts it away; `imprint(box, l, w, on)` leaves a stamp's mark; `away(box)` sends the papers back to their drawer; `forget()`, `put()`, `told(text)` and `price(x)`. The panel hears `altered`, `inked` and `stamped` from them. The reckoning stays the panel's own. What was written on a contract is saved in `letter.desk`, and in `bargain.desk` where we began it. `?paper=0` leaves it out.
  - The words of a contract come from `trade/clauses.mjs`, made from the offer itself. `page/paper/contract.mjs` only shows them.
    - A clause says what is done, how much and by when. `note(w, o, side, part)` is what it comes to, pencilled under it while it can be altered: the cost and length of a road from `quote(w, 'road')`, red if it can't be done by the date. A part for a road carries `was`, what the road was when it was offered.
    - `term()` is there only if something goes on (`runs(o)`), and names the clauses that end. An agreement about a road alone shows no term; the panel keeps `months` at or beyond the road's date.
    - Clauses keep their numbers in the order they were written: `order` in `letter.desk`, `bargain.desk` or `trade.drafts`.
    - Sizes and places on the contract, the forecast and a letter turned over are in `page/paper/contract.css`. `fit()` in `page/paper/index.mjs` goes no lower than 15.5 px; what doesn't fit then goes over the page (`overleaf()` in `page/paper/letters.mjs`).
- `view/index.mjs`: `await open(canvas, world) -> { show(place), look({ x, y, ppm, turn }), frame(), follow(world), pick(px, py), stats }`.
  - *Added by `page/`:* `look` and `about` also take `tilt` (degrees added to the baker's angle). `close()` lets go of everything. `open` takes `{ url, tell, baked, keep, can }`: `baked` is a Map of building id to `mark(building)` as it was when the drawings were made, so a long game raises only what has changed; `can(place)` says whether a drawing exists yet; `tell` hears `{ place, part, say }`, `{ problem }` and `{ moved: place }`.
  - Streets and plots laid out after a place was drawn are painted flat, without kerbs, from the log. They need the bake's `read` in the head (the length of the log it was made from).
  - **A field divided after a place was drawn** (`view/cut.mjs`, one `Cuts` for each `Town`, as `town.cut`): the plough stops at the new line, what was taken is open grass, a young hedge grows along the line with its gap and gate, and the old hedge goes from new plots and streets. It needs `read` too. It compares record and picture, so it serves play, a saved game and another game alike: `look(world)` sets `news`, and `follow(world, quiet)` puts everything right, one field at a time, and gives the boxes whose shadows are to be drawn again.
    - The outlines in the ground's maps are written again (`lay()`), so everything that reads `maps.fields` and `maps.corners` goes on as before. The rows keep their direction.
    - The hedge follows `hedgerows()` in `world/green.mjs` and is made of the models the place has already: small for three years (`stageOf`), then fuller, and after seven of the sorts that stand round the field. New plants are extra copies behind a model's own (`q.more` has their numbers) in squares of their own in `town.squares`. A sheepfold gets no wall: it is too small to be divided.
    - Hedges come, and all plants cleared for a plot or street go, dot by dot, over the time a building takes.
- **Layers** (`page/layers/`): a question laid over the map or the town: who owns this, where are the empty homes. One file is one layer, `{ id, name, legend, paint(world) }`, and there is no list to add it to. **The contract is at the head of `page/layers/index.mjs`.** A layer reads the record and knows nothing about drawing; `page/layers/draw/` does that, on the engraved sheet and over the 3D picture alike.
  - `game.layers.show(id, filter)` lights up part of a layer for a moment, such as `show('homes', { tone: 'empty', place: 'holm' })`, and returns how many it lit; `.clear()` brings back what the player had on. `.set(id)` is the player's own button.
  - The page brings the names of the files, from `/layers`: a sorted JSON list of what lies in the folder, without `index.mjs`. Anything but a 200 with a list means the four built in.
  - Asked of `view/`: `stage.after = ({ stage, W, H }) => {}`, called when the picture is on the canvas. Until then `draw/on-land.mjs` wraps `stage.present()`.
  - `cam.spin`: the sheet lies as the town was last seen when near, and north up when far (`lie()` in `page/camera.mjs`). Use `cam.toScreen`, `toFlat`, `sheet(d)` and `sight()`, never `cam.flat` alone.
  - `node tools/test.mjs layers`, and what one costs: `layers-cost`.
- **A town's sheet** (`page/figures/`): `read.mjs` works out what each tab says from the record (figures, chart, bars, what can be done) and runs in Node; `index.mjs` writes it for `inspect.mjs` and lights a figure on the ground through `game.layers`; the small chart is `lines()` in `page/paper/playfair.mjs`. A figure with `show: [layer, filter]` must say as many as that lights: `page/test-figures.mjs` checks it. What `econ.history[].places[id]` holds for it alone, written by `forSheet()` in `sim/steps/accounts.mjs`: `want`, `bare` (homes with nobody in them), `full` (homes with more than six people each), `worn`, `wear` (roads out of the place). Older games have these from the next month on.
- `page/serve.mjs`: `/state`, `/world`, `/bake/<place>`, `/far` (the light models of `world/far.mjs`), `/want/<place>` (draw this one next), `/saves` and `/saves/<name>` (GET, PUT, DELETE). Anything but GET needs the header `x-anothersim: 1`.
  - Also `/self/<game>-<half year>` (GET, PUT), the games the page saves by itself; `/saves` lists them too, with `self`. `/layers`: the names of the files in `page/layers/`. `/away` and `/away.js`: the page a browser shows when the server is gone. `/stop` (POST). `/state` also gives `pid`, `kept` (which folder of saved games) and `command`, what starts this server again.
  - `out/serve.log` (`serve-trial.log` with `--trial`) says when each server started and why it ended. One that was killed can't say so itself; the next one notes when it was last alive.
- **Mods in the running game.** They lie in `mods/`, or in the folder after `--mods`. The server only lists them (`page/start/shelf.mjs`: `/packs`, and their files under `/mods/`), and keeps which are switched on, and in which order, in `saves/mods/on.json`. The page reads and loads them as the tools do (`page/start/packs.mjs`, `core/read.mjs`, `core/packs.mjs`), the base game first. A fault in the base game stops the page and says where; a mod with one is left out, and it stands under its name in the list on the start page. Nobody who has no mods sees that list.
  - What they do while a game runs is in `sim/mods.mjs`: the events, the crops, and who hears of a fault; their steps stand in the month (`sim/month.mjs`). `first(world)` in `sim/newcomers.mjs` settles their owners on the first day. Each step and event is handed what `sim/handed.mjs` has for it.
  - Their drawings are fetched by the page and by every worker that raises buildings (`play()` and `join()` in `kits/index.mjs`, what they draw with in `kits/tools.mjs`); surfaces and signs go into the shaders' tables (`paveWith()`, `hang()`); voices into the letters (`trade/voices.mjs`); layers and sheets beside the page's own (`shown()` in `page/start/keep.mjs`).
  - Test: `node tools/test.mjs mods`. `node tools/replay.mjs <save>` plays with the mods that the save names.
- **A road laid anew** is seen in the finished drawing of a place through `view/paving.mjs`: each piece of street has its surface, wear, footway and kerb in one number of the ground's table, and that number is changed. `world/paving.mjs` says how a street of the record is laid, for the baker as well.
- `page/start/`: getting into a game and staying in it. `index.mjs` begins the game, with the start page or without; `regions.mjs` is the list of regions, `facts.mjs` reads what one is like from its world. `link.mjs` looks after the server and says when it is gone: ask it with `link.state(wanted, name)`, which waits until the server is back. It gives the page's `fetch` a plain word for a server that doesn't answer. `keep.mjs` saves the game by itself, to `saves/self/` and to IndexedDB: every three months of play, at least once a minute if something changed, when the page is hidden, and when the server goes or comes back. `rounds.mjs`: the game being played keeps three saves, a half year apart, and the five before it keep their last. `stay.mjs` is the server's log, `--stay` and `--stop`. Test: `test-start`.
  - **One continuous region.** One place is drawn from its bake. All round it the country is drawn from the record: ground, roads, hedges, woods, and light versions of the buildings of the other places. `Country` in `view/town.mjs` makes that in a worker, once, and joins it to the place a second or two after the place shows. Within 800 m of the next place its bake is loaded in slices, takes over, and the old one is dropped.
  - **The country follows the record.** A building raised, changed or cleared in any other place is redrawn from the log. Fields or roads that change are drawn again in the background after 2.5 quiet seconds. Road wear isn't logged, so it is looked at when the month turns and drawn in quarter steps.
  - **Nothing of the record may be missing from the picture.** A place takes over only when all that was built while it was being fetched is in. After that each building has one job in `site.queue`, and newer news doesn't replace it: the view looks again when it is in. A change waits a second at the most for its light (`LATEST` in `view/index.mjs`); then it is put in with the sun right, and the sky light owed to all such changes is worked out together (`site.unlit`). What is missing altogether goes before what has only changed, with the workers and with the far models too. `guard()` compares record and picture twice a second, puts right what it finds and says so in `stats.problems`; in good order it finds nothing. Tests: `node view/test-absent.mjs` (no browser, no graphics card, and by a clock of its own: a seed gives the same journey on a quiet and on a busy machine) and `standing` (the same in Chrome). `view/dry.mjs` runs the real view in Node over a WebGL that does nothing.
  - **Ground** (`Land` in `view/light.mjs`): one ring of tiles follows the camera, in region metres, shared by all places. `Light` holds sun and sky only. After `town.plough()` call `whole.reground(box)`; the tiles are painted again within a few frames.
  - **Smoke** (`Stage.smoke`): from `item.smoke`, over the finished picture. A fifth value `1` in an entry means steam (white, short). Without it, the lesser outlets of a works that has a stack are drawn as steam. When nothing else moves, only the smoke is drawn again, about 30 times a second. `view.stage.pots` is how many chimneys show.
  - **The picture is kept while the camera pans** (`view/keep.mjs`; switch `KEEP` in `view/index.mjs`, `?keep=0` and `?keep=1` go before it). The camera has no perspective, so a pan only slides the picture. New strips are drawn, a band that walks over the picture, and patches where something changed. After a zoom, a turn, another size or another place, and as soon as the camera rests, whole pictures are drawn as ever.
    - **Whatever changes how a piece of land looks has to say so**, or it shows only when the band comes by, about a quarter of a second later and little by little. `town.tell(lo, hi)` takes a box in the place's frame. Buildings, plants, far models and tiles of ground do it by themselves. A change of everything: `stage.keep?.hurry()` if it is slight (the band goes faster), `stage.keep?.renew()` if it is plain (whole pictures). `wake()` hurries unless told that the change is local.
    - Nothing in the kept light may depend on where a spot stands on the screen. The evening haze does, so it is laid over afterwards.
    - From outside, between two pictures, `stage.w`, `h`, `out`, `depthT` and `seen` are those of the window, as before. Inside, while one is drawn, they are those of the larger targets.
    - A quick pan outruns the light round the camera. A coarse shadow map lies behind it (`shelter()` in `view/index.mjs`, `sunT3` in the shaders), so shadows never end in a line. While the camera pans that map is as fine as the near one, for a coarse one has no shadows of trunks. `view/test-keep.mjs only=light` measures it. What was lit by that map is drawn again, in patches, as soon as the next light round the camera comes on show (`beyond()`); `view/test-strips.mjs` looks for strips that don't fit together.
    - All numbers to tune for a card stand in `KEPT` at the top of `keep.mjs`. `node gpu.mjs node page/measure.mjs pan` times whole against kept, `... same` compares the pictures, `node view/test-keep.mjs` checks the reckoning without a card.
  - `view.gpu.bytes` and `view.gpu.peakBytes`: all graphics memory we ask for, without the canvas and the driver's own. A hard cap at 1,536 MB throws.
  - Shaders compile side by side, so `open()` returns at once and `show()` waits for them without holding up the page.
- **Before anything is paid** (`page/build/`): `Proposals` in `index.mjs` holds what is proposed and draws it over the picture and the map, from one call in `drawOver()`; `work.mjs` is the worker that plans streets, fits kits and sketches buildings on a copy of the world; `sketch.mjs` draws the model from `raise()` in pencil and wash, without the graphics card; `pencil.mjs` has the lines and pegs. One plan is drawn at a time, always the latest asked for. With a kind of building chosen, open ground beside a street gets a proposal too, with the building on it; what stays of a field is outlined with its acres. The price stands on the button that pays, and a sum that has changed since is never paid. `hand.mjs` is the list Work in hand, and the words for any building job that the layer `building` and the pointer use. Test: `page/test-build.mjs`.
- **A kit is a card and a drawing.** The card is plain data in `packs/base-1904/kits.mjs` and the only place for its size, stretch, homes, cost, kinds of shop and the years of its styles. The drawing in `kits/` is `make(s, r, W, D, st) -> height`, street along y = 0, inside 0..W by 0..D, and the numbers its styles look by; each file exports `ADD`, and `kits/index.mjs` joins it to its card. `node tools/cards-check.mjs [look]` builds every kit and holds it against its card. Two kits have a plan besides, which rules and land ask for and which draws nothing: `kits/market-plan.mjs`, `kits/farm-plan.mjs`.
- **A game without a picture loads no drawing.** Tools that only play import `packs/base-1904/index.mjs`, or `tools/packs/pour.mjs` for mods; those that raise buildings import `kits/index.mjs`, or `tools/packs/dress.mjs`. The same check fails if one of them slips.

If a join has to change, change it here and tell the coordinator in your final report.

## Asking for streets, yards and fields (`kits/land.mjs`)

`import { SURFACES, dress } from '../kits/land.mjs'`. After `town(...)` returns and before `packGround(T.ground)` or `W.render(T, ...)`, call `dress` once. A town that is never dressed looks as it always did.

```js
dress(T.ground, {
  street: e => ({ surface: 'setts', wear: .3, pave: 'flags', kerb: 'stone' }), // leave out for the 1904 default by class
  month: 2,                                                       // 0 = January, as in record.mjs date()
  fields: [{ poly: [[x, y], ...], crop: 'grain', dir: .4, seed: 7 }], // the place's own frame, any winding, may run past the place's edge
});
```

- `e` is one street: `{ n, cls, w, walk, len, pts, turn }`, `cls` being `road main street lane steps path`. `n` counts as `groundData` does: `P.net.edges` without bridges, then `P.net.foot`, then turning circles (`turn: true`; they copy the nearest street, so you are not asked).
- `surface`: `dirt gravel setts cobbles brick flags planks cinder earth track`. `pave`, the footway if the street has one: `flags brick planks gravel earth cinder setts cobbles verge`. `kerb`: `stone timber none`. `wear` 0 to 1. `SURFACES[name]` says what each one is. A road record's `surface` and `wear` can be passed straight in.
- **Dressing a place removes every painted line and zebra crossing.** Parked cars are models placed by `town()`, so leaving them out is `land.mjs`'s job. `standing(...)` below says what to put there instead.
- `crop`: `plough stubble grain hay pasture roots fallow`. `dir` is the direction of the rows in radians. The month decides how it looks: `grain` is bare drills, green, gold, then stubble.
- **Yards** are palette entries, like the slabs that come with buildings: push `{ type, c }` from `SURFACES[name]` onto `pal` and write `20 + its number` into the uses map. Names: `cinder mud setts brick cobbles flags planks gravel earth soil bleach`. In a kit it is an ordinary material: `s.material({ ...yard('cinder') })`.
- **For the slow tracer**, `planner()` in `buildings/land.mjs` patches the planner's painter and needs two more lines, just before `save('cover-copy.mjs', ...)`. The live renderer needs nothing.

```js
swap("    if (C < 0) { const surf", "    if (period(g, C, W, P, ci, wi, pi, cl_, ct, wl, wt, pl, pt, x, y, rag, n, O, A)) return;\n    if (C < 0) { const surf");
swap("    wilds(x, y, pz, n, bd,", "    if (field(g, x, y, bd, A)) return;\n    wilds(x, y, pz, n, bd,"); c = `import { period, field } from '${here}shade.mjs';\n` + c;
```

## Workplaces (`kits/works*.mjs`)

- **`state.work`, 0 to 1: how much of a works is at work.** `sim/` writes it for every works but the farms, and holds it until the hands are well past a quarter. A building without it counts as fully at work. `sim/`: `alter(w, firm.building, { work })` with hands over full hands, rounded to quarters so the picture isn't rebuilt every month, and 0 for a works that is open but idle. It thins out wagons, stock, carts, beasts, people, open doors and smoke. `empty`, `vac` and `ruin` always mean nobody is at work.
- **Smoke isn't in the model.** After `raise()`, `s.info.smoke` is `[[x, y, z, amount], ...]` in the kit's own frame: x along the street, y into the plot, z above its floor. Move each with `at` and `a` as `turn()` does. `amount` is about 1 for a works chimney at full work and .25 for a kitchen. `view/` has to draw it: for the foundry and the brewery it is the main sign of life from far off. `s.info.work` and `s.info.busy` are there too.
  - *How it gets to the screen (coordinator):* every building the view holds carries `smoke: [[x, y, z, amount], ...]`, already in the place's own frame, z above the building's floor `F`; empty or missing means none. `world/bake.mjs` writes it on each entry of `buildings` in the head of the bake. `view/work.mjs` returns the same for a building it raises. `view/town.mjs` keeps it on the item, and Speed's drawing reads it from there.
- **The weir** (`kits/works-weir.mjs`) is a model on nobody's plot:
  - `raiseWeir(world, thingId, lod) -> { s, height, at, a, z }`, like `raise()`: in the place's own frame, with z = 0 at `z`, the water **below** the weir in region metres. `world/`: bake it as a building with `id` = the thing's id and `F` = `z`, and don't `settle` it.
  - `weir(s, seed, { W: 44, drop: 1.9, deep: 2.2, skew: 0, mill: 1, work: 1, flow: .85, style }) -> height` draws the bare model: x downstream, y to the left bank, z = 0 at the lower water.
  - The water level in `region.mjs` steps along x = `WEIR_X`, which is 21 degrees off straight across the river, so `raiseWeir` slants the crest by `thing.a` to lie on that step. If the step ever follows the river instead, set `thing.skew = 0`. `thing.drop`, `thing.seed` and `thing.work` are read if present.
  - It draws its own water from 1.7 m above the crest to about 13 m below, a few centimetres over the river's. Its walls reach 6 m into each bank.
- **Damage** for these kits is `kits/works-ruin.mjs`, a lighter copy of `buildings/ruin.mjs`. The shared one made 841,000 triangles of an old pit; this makes about 80,000.
- Triangles at full size, near and at `thin: .25`: mill 13,000 to 18,000 and 10,000, pit 25,000 to 26,500 and 18,000, kiln 8,000 to 9,000 and 5,000, foundry 9,700 and 6,300, brewery 15,000 and 8,000, market in Marrable 40,000 and 15,000 full, 12,000 and 5,000 at a tenth, farmyard 8,000 and 5,000, barn 2,100 and 1,100, weir 2,500 to 3,000.
- `node kits/look-works.mjs check`, `region`, `look`, `states`, `sizes`, `far`, `weir`: pictures and tests without a browser.

- Where streets of different kinds meet, the better paving runs through (setts, brick, cobbles, flags, planks, gravel, cinder, dirt, earth, in that order) and the other stops at its edge. Ruts run on where two pieces of the same class and surface meet end to end.
- `month` also turns the open grass and its flowers: pale and bare in winter, flowers from April, burnt in August. **Country roads want `pave: 'verge', kerb: 'none'`**; the default for class `road` is a gravel footway, which suits the edge of a town.
- `pave(ground, yard, pts, width?)`: lays a yard surface on ground that is already there, a polygon or a line of that width. Call it before `packGround`. **Railway track needs `pave(ground, 'cinder', pts, 6)` under it**, or the live renderer's grass grows over the ballast. `pave(ground, 'mud', ...)` suits gateways.

## What stands on the land (`kits/land.mjs`)

Browser-safe and repeatable. Heights come from the `h(x, y)` you pass. `lod: 0` is close to, `lod: 1` the light version for anything seen from zoom 4 or further out.

- **Lines**: `line(s | null, kind, pts, { h, seed, lod, month, H, gaps: [[from, to]], trees, ... }) -> { s, length, tris, trees }`. Draws into `s`, in the frame `pts` are in, following the ground. `gaps` are metres along the line. `trees: 40` returns spots `[x, y, z]` for hedgerow trees about 40 m apart; plant your own there.

| kind | what | triangles a metre, near / light |
|---|---|---|
| `hedge` | hawthorn; `wild` 0 laid to 1 let go; leaf, blossom and bare twigs by `month` | 36 / 0.9 |
| `stone` | dry stone field wall | 15 / 0.9 |
| `brick` | boundary wall with coping and piers | 8 / 0.9 |
| `rails` | post and rail | 9 / 1.0 |
| `pales` | sawn pales; `hex` paints them | 19 / 0.3 |
| `iron` | railings on a stone kerb | 20 / 1.7 |
| `wire` | posts and strained wire | 5 / 0.3 |
| `track` | railway on ballast; `lines: 2`, `bed: 0` for a yard or bridge | 10 / 1.1 |

  All 205 km of field edge in the region is 194,000 triangles in the light version, 11.7 MB packed, made in 0.6 s (`node kits/land-check.mjs`).
- **Things**: `thing(name, variant, { lod, month }) -> Scene`, on z = 0 and **facing +x**, made to be placed many times at any angle. `THINGS[name]` is `[variants, , half-length, where]`. Names: `cart dray horsecart trap van waggon handcart horse cow sheep truck lamp pump trough milestone fingerpost gate gateopen stile buffers signal`. From 18 to 1,500 triangles, 4 to 920 light. **`gate`, `gateopen` and `stile` close a way running along x, so in a hedge running at angle `t` place them at `t + Math.PI / 2`**, in a gap of 3.4 m.
- **What stands where**: `standing(streets, { seed, busy(x, y) 0..1, lamps(e), free(x, y, r) }) -> [{ thing, variant, x, y, a, on }]`; `streets` is what `dress()` returned. `grazing(poly, 'cow' | 'sheep' | 'horse', n, seed)` gives the same rows.
- **Bridges**: `bridge({ kind, span, width, depth, water, bed, surface, walk, rail, seed, lod }) -> Scene`, along x, middle at 0, 0, road at z = 0; place it at the middle of the crossing at the deck's level. `kind`: `stone timber iron`, or left out for `bridgeKind`'s choice (iron for `rail`, timber for dirt tracks, else stone). `width` is over the parapets; `water` is how far below the road the river lies; `bed` is the ground's height relative to the road, `x => z`, or a depth. A street's `bridge` record can be passed as it is, plus `water` and `bed`. Stone wing walls run 7 m past the span each way. 114 to 2,300 triangles.
- `stamp(s, model, x, y, z, angle)` puts one scene into another at any angle. `along(pts, s) -> [x, y, angle]`.

## The market (`kits/market.mjs`, `world/shape.mjs`)

- **Its plot is what is left of its block** when the plots round the edge are taken out: many-sided, with bends inwards. `plot.poly` and `plot.street` as for any plot, so test with `inPoly`, never with the middle of its corners, which may lie outside.
- **`marketPlan(outline, streets, seed) -> plan`**: outline counter-clockwise in the place's frame, streets a flag per edge (`plot.street`), seed `building.seed`. Pure, repeatable, browser-safe, remembers the last few. Easier: **`planOf(world, buildingId)`**. Everything in it is in the place's own frame, metres:
  - `lanes: [{ pts: [[x, y], ...], w, kind, main }]`: middle lines. `kind` is `row`, `cross`, `ring` (round the hall) or `worn`. Rows are straight and lie on the large open ground only. `worn` ways are older: smooth curves (many points) from every way in to the cross and the hall, and `ws`, one width per point, says how wide each is there; its `w` is the narrowest. `main: true` on the way for carts. Where two lanes meet they share a point.
  - `isles: [{ x, y, r, kind: 'tree' | 'pump' }]`: what a worn way parts round.
  - `entrances: [{ x, y, a, w, main }]`: on the street edge; `a` points in.
  - `pitches: [{ x, y, a, w, d, trade, rank, corner }]`: `x, y` is the middle of the pitch, `w` its front, `d` its depth. `a` is the direction of its front, with the pitch on the left, as a building stands on its street. A customer stands at `[x + Math.sin(a) * (d / 2 + .5), y - Math.cos(a) * (d / 2 + .5)]` and the trader at `[x - Math.sin(a) * d * .3, y + Math.cos(a) * d * .3]`.
  - `rank` 0 is the best pitch. **Taken are those with `rank < takenOf(plan, building.state)`.** A change of `filled` adds or takes away single stalls and moves nothing.
  - `trade`: `veg fruit butter meat fish bread cloth clothes boots pots crockery baskets plants beasts carts shed`. `beasts` are pens (empty: Life may put sheep, pigs or calves in the taken ones), `carts` sell from the tail, `shed` is a lock-up.
  - `hall: { x, y, a, w, d, corners } | null`, `cross: [x, y]`, `spare: [{ x, y, r }]`: open corners where nothing is let.
- **`state.filled`, 0 to 1**: the share of pitches taken. Without it `work` counts, and without that the market is full. The ground never changes with it, only what stands on it.
- **Kits on irregular plots.** `poly: true` in `ADD` gives a kit `st.site = { poly, street, at, a }` (the plot's true outline in the place's frame) and `st.outline`, the same in the kit's own frame, next to its usual rectangle. `whole: true` as well: the rectangle is then the box round the whole plot, squared to its longest street front, so nothing of the plot lies outside 0..W by 0..D. `whole` may also be `(poly, street) => angle`; the market's is its hall's.
- **The number behind it** (`sim/market.mjs`, one line in `sim/steps/bills.mjs`): farms, makers without a shop and hawkers weigh what a pitch brings against its due, the road there and their time. `world.econ.market = { due, at: { <place>: { building, pitches, taken, want, each, dues, from: [{ what: 'farms' | 'makers' | 'hawkers', place, who, n }] } } }`: `due` is pounds a month for a pitch, `each` what a stall takes in a month, `dues` what they paid us last month. `state.filled` follows `taken` in steps of two stalls or more.
- **`dues { due }`** in `sim/acts.mjs`, quoted like the others: `'pitches taken now'`, `'would be taken'`, `'comes in now'`, `'would come in'`. Paper: it wants a slider beside Rates, 0 to 2 pounds in steps of .05 (a shilling), and the inspector can show `taken` of `pitches` and `from`.
- Pictures and tests: `node kits/look-market.mjs check | flat | world [seed] [filled] | shape <name>`.

## Third round (30 December): who owns what

The user played the second round. The table here replaces the one below; the joins below still hold.

| Job | Owns |
|---|---|
| **Look** | `../buildings/`, `view/` except `view/life*.mjs`, `world/scape.mjs`, `world/green.mjs`, `world/bake.mjs`, `kits/land.mjs`, `kits/land-ground.mjs`, `kits/land-lines.mjs`. The only job that draws the six places again for everybody |
| **Country** | `world/region.mjs`, `roads.mjs`, `route.mjs`, `make.mjs`, `lay.mjs`, `extend.mjs`, `shape.mjs`, `kits/works-farm.mjs`, `raise.mjs`: fields, farms, and where everything stands |
| **Market** | `kits/market.mjs`, `kits/market-plan.mjs`, `kits/look-market.mjs`, `sim/market.mjs` |
| **Settling** | the other `kits/homes*.mjs` and `kits/works*.mjs`, `kits/years.mjs`, `sim/settling.mjs` |
| **Life** | `life/`, `view/life*.mjs`, `kits/land-things.mjs`, `world/things.mjs` |
| **Paper** | `page/`, `trade/*panel.mjs`: how it looks and works |
| **Words** | every sentence the player reads, wherever it is written: `trade/mind.mjs`, `terms.mjs`, `offers.mjs`, the news and the `why` in `sim/`, `page/words.mjs`. Words only: no sums and no rules |

| **Owners** | what people do with money, plenty or want: the sums and rules in `sim/` (but not `market.mjs`, `settling.mjs`) and in `trade/mind.mjs`, `terms.mjs`, `offers.mjs`. The words there are Words' |
| **Surfaces** | how buildings look close to: the wall, roof, window, door and trim cases of `shade()` in `../buildings/glsl.mjs` and `shade.mjs`, what `overgrown()` does with them, corner and contact shade in `../buildings/orbit-shaders.mjs`, and `skin`, `light`, `door`, `ledge`, `gable`, `hip`, `chimney`, `attic`, `dormer` and `paints` in `kits/homes-parts.mjs` and their fellows in `kits/works-parts.mjs`. Look keeps the rest of those shader files, Settling the rest of those kits: both read the file again before saving |

`record.mjs` belongs to nobody: ask the coordinator. Everybody else tests on the processor or with a private bake (`bake(world, place, { name })`), and never writes `out/bake-1-*.bin` or `out/world-1.json`.

**Rules, not arrangements** (the user asked): nothing in the region should be typed in by hand if a rule could find it. A place's name, its size and what it lives by may be given; where a mill, a farm, a church or a field lies should be worked out from water, ground, roads and neighbours.

## Nothing may look low-poly

The user's words: the stalls are "veering toward the low-poly", "which is about the exact opposite style I'm going for". People, trees and above all winter trunks too. The brick and slate of the houses are the measure: a rich, textured, weathered, slightly painterly world.

**Read the skill `not-low-poly` (`.claude/skills/not-low-poly/SKILL.md`) before making anything that is drawn, and run `node kits/flat-check.mjs [kit]` before calling it done.** The report shows the worst part enlarged, beside a brick house, and the lines of that check.

- **No surface of one flat colour**, near or far. `plain` is for things under about 10 cm. Everything else has a material with grain, weave, wear, dirt and variation of its own. If the right one doesn't exist, ask Look for it.
- **No visible facets.** Round things are lit round (smooth normals), however few triangles they have. Outlines are broken: sag, fray, lean, bulge, overhang.
- **Nothing exactly straight, upright, level or repeated.** Cloth hangs, timber warps, posts lean, trunks bend and fork.
- **Heaps are heaps**: vegetables, coal, straw, crockery read as many small things, not as a box or a cone with a colour.
- **Texture before triangles.** Detail belongs in the shader or in cut-out cards; triangle limits stay.
- Judge at 5, 9 and 15 pixels a metre in the live renderer, beside a brick house. If the thing looks like a toy next to it, it isn't done.

**Finished, by the user's word: change nothing without asking the coordinator.** Roofs of slate, tile, shingle and corrugated iron as in `out/surfaces/roofs-*.png` ("exactly as is"); the look of brick; the market's stalls.

**Materials** (Look's; installed 29 December, first version). `s.material({ type, c, c2, age, ...settings })`: `c` and `c2` linear colours (`srgb(0x...)`), `age` 0 new to 1 worn. What is left out has a sensible value. The shader is in `../buildings/stuff.mjs`, whose head says the same as this table; the slow tracer draws the colours without the bumps.

| type | for | settings (and what they are if left out) |
|---|---|---|
| `canvas` | awnings, tilts, sacks | `stripe: 0` metres a stripe, in `c2`; 0 is plain. Seams, sagging light, rain stains |
| `cloth` | clothes, hanging goods, blankets | `fold: .12` metres from fold to fold, `check: 0` metres of a check in `c2` |
| `bark` | trunks, limbs, logs | `ridge: .8` from 0 smooth (beech) to 1 deep (oak), `moss: .35` in `c2`, on the north side and low down. Give the limb's `axis` |
| `wicker` | baskets, hampers, hurdles | `row: .035` metres a row |
| `hide` | horses, cattle, sheep | `patches: 0` share in `c2`, `wool: 0`; 1 for a fleece |
| `heap` | vegetables, coal, fish, straw, crockery, brick | `size: .09` metres of one thing, `long: 0` round to 1 like a carrot or a fish, `leafy: 0` share that is green tops. Colours lie between `c` and `c2` |
| `rough` | crates, barrels, posts, trestles, old boards | `board: .18` metres a board, 0 for one piece |
| `pots` | glazed crocks and jars | `drip: .05` metres the glaze `c2` has run down from the rim, `rim: 0` how high the rim is in the frame the kit draws in when it makes the material |

- **Which way it runs**: `dir`, an angle in the frame the kit is drawing in, along the front of the thing (stripes and seams cross it, boards follow it); or `axis: [x, y, z]` for anything standing at an angle, a pole, a barrel, a limb. Both turn with the kit, the plot and the bake.
- **Round things**: `const n = s.n; ...draw...; s.smooth(n)` lights everything drawn since `n` smoothly over every edge blunter than 55 degrees; `s.smooth(n, 80)` for a dome of few faces. Or put `round: 1` (or the angle) in the material. Eight sides are enough for a barrel, seven for a trunk. Call it after drawing and before anything that copies the scene. The normals are worked out when the model is packed, so bending, turning, settling, far copies and bakes keep them. It costs no memory and no triangles.
- **Leaves**: a triangle with a `leafSeed()` is now **a card, cut out in the shader to a disc of many small leaves**. Its corners are invisible, so it has to be bigger than the leaves you want: draw it with `card(s, r, p, n, e, mat, seed)` from `../buildings/greenery.mjs` (`p` the middle, `n` the way it faces, `e` the size). For a plain solid piece that only takes the season's colours, use `leafSeed(...) - SOLID` (`../buildings/leaf.mjs`). Whole plants: `garden()`, `shrub()`, `fir()`. Kinds for the autumn now include `creeper` (crimson from mid September, bare by November) and `wisteria` (pale yellow, bare in winter).
- **Things that move** have a cheaper function of their own in `view/life-gl.mjs`, with two calls of noise at most.
- To try something in the live picture beside a brick house, see `out/look/stuff-look.mjs`.
- **Walls and trim** (Surfaces; same file): `clap`, `stone`, `wood` and `plain` walls have boards, blocks and render of true size. Give a `plain` material a `skin` from `SKIN` in `kits/panes.mjs` (`render`, `paint`, `stone`, `iron`); `M()` in both `*-parts.mjs` files does it by itself. `mark()` there lays a sign, pipe or patch on a wall, and `kits/blank.mjs` does so for every wall in `st.walls` or `st.marked`. Whatever turns a kit's materials must turn `spot` too.
- **Windows** (`kits/panes.mjs`, `window()` in `../buildings/facing.mjs`): a kit draws glass as a flat piece of type `glass`; `raise()` calls `glazeAll()`, which gives every upright or sloping pane its corner and size, and what stands behind it (`WHERE`: looms, soot, school, station, green, vats, levers). `setPane()` does it at once and draws sash and bars in the shader as well, so leave those out of the model. What a window shows by night must agree with the lit windows in `../buildings/orbit-shaders.mjs`.
- **`spot` goes along**: whatever moves a building's triangles must move `m.spot` too: `turn()`, `stamp()`, `settle()` and `setAt()` do.
- **Castings** (`kits/castings.mjs`): columns, pipes, wheels, gratings, railings, moulding boxes, pigs of iron, for any yard.
- **Roof tints**: `loadOf()` in `kits/panes.mjs`: one load of slates or tiles for what was built in the same decade in the same corner of a place.
- **Painted signs** (`kits/signs.mjs`; the words are Words', out/signs.md): `signFor(world, building)` in `core/looks.mjs` picks one by trade and seed, never the same twice in a street, an owner's only while they have an open works, and on the wall of a works only its own owner's; `raise()` hands it to the kit as `st.sign`. A new sign is a line in `SIGNS`, at most twelve letters a line and 49 signs in all. The shader reads words and letters from the end of the place table (`letterRows()`).
- **Iron on a curve**: `s.material({ type: 'corr', c, age, axis, bend: radius, laps: [first, every] })`, every sheet a piece of its own with one `seed`, then `s.smooth(from, 60)`.
- **Roofs** (Surfaces; `../buildings/facing.mjs`): `shingle` is slate, tile, stone slate or wooden shingle by its colour, `corr` corrugated iron, both in true sizes and with relief. The kit's colour is only a hint: slate is drawn a quiet grey. In the live view a building's patterns are counted from a spot near its middle, kept in its row of the place table (`make()` in `view/town.mjs`). A material marked `real` tells the slow tracer to draw the same roofs; `M()` in both `*-parts.mjs` files does it.

## Second round: Look, Life and Paper

The first round is committed on the branch `first-playable`. Five jobs follow. The user likes the picture as it is, most of all once the camera rests and it settles: refine it, don't restyle it.

| Job | Owns |
|---|---|
| **Look** | `../buildings/` (all of it), `view/` except `view/life*.mjs`, `world/scape.mjs`, `world/bake.mjs`, `kits/land.mjs`, `kits/land-ground.mjs`, `kits/land-lines.mjs`, and how roofs age in the other kits |
| **Life** | `life/` (new), `view/life*.mjs` (new), `kits/land-things.mjs`, `world/things.mjs`, the people in `kits/works-parts.mjs` |
| **Paper** | `page/`, and `trade/*panel.mjs`, `trade/page.html`, `trade/look.mjs` |

| **Market** | `kits/market.mjs` (new), the market in `kits/works-town.mjs` and its line in `kits/works.mjs`, `raise.mjs`, `world/make.mjs`, `world/lay.mjs`, `world/extend.mjs`, the market's part of `sim/` |

| **Settling** | `kits/homes*.mjs` and `kits/works*.mjs` (but not the market, the people in `works-parts.mjs`, or how roofs are coloured and aged), `kits/look-homes*.mjs`, `kits/look-works.mjs`, and the part of `sim/` that writes `state.settled` |

Market and Settling each keep to a file of their own, called from one line in a step of the month. `record.mjs` and the rest of `sim/`, `trade/` and `kits/` belong to nobody just now: ask the coordinator.

- **What gathers on a plot** (Settling; `kits/years.mjs`, `sim/settling.mjs`):
  - `state.settled`: years somebody has lived or worked there, not the building's age. Without it, `raise()` goes by the year it was built. **Whoever calls `build()` for something new must pass `settled: 0` in its state** (`sites()` in `sim/index.mjs` does). `state.again`: the settled years at which people came back after two years or more of its standing empty: beds, washing and flowers begin again from there, trees, walls and sheds don't.
  - `settling(world, census)` is the only thing that writes them, once a month, at most three changes in a place. `building.lived` is its own running count, kept only while a plot has something to gain. For a works a year means a year at full output, so a pit's tip goes by the coal raised.
  - A kit always draws its whole plot with the same dice, then `years.mjs` takes out, cuts short or shrinks what isn't due. So nothing else moves. In the home kits every `Y.` piece does this by itself (`when: [from, to]` in years, `[0, 0]` if the builder left it); in a works kit call `c.grow()` after `start()`, then `const n = c.mark(); ...draw...; c.due('name', from, to, n)`. A works kit that doesn't call `c.grow()` stands complete from the first day, as the market does.
  - Money: what a builder would quote for stands from the first day. The rest is people's own work, or comes out of the repairs and upkeep already paid each month.
  - `c.due(name, from, to, n, 0, eaves)`: with the height of its eaves, a building goes up in three stages. In the home kits `staged()` in `kits/years.mjs` does the same.
  - **Walls that age** (`kits/weather.mjs`): `raise()` passes `setting(poly, a)` -> `{ turn, damp, town }` to the kits. A home kit lists its walls in `st.walls`, and `clothe()` then adds ivy, creeper, wisteria, vines and roses by material, side, damp and years, green on the north side, soot on the stacks and mended patches. Every leaf on a wall goes through `sprig()`. In a works kit: `onHouse(c, wall)` just before `neglect()`. None of it means neglect.
  - To take washing or hens out of the models: `LEAVE.washing = 1`, `LEAVE.hens = 1` in `kits/homes-yard.mjs`.
  - Look at it: `node kits/look-homes.mjs years|story|grow <kit>`, `fresh cottage 0,2,5,15`, `node kits/look-works.mjs years|grow <kit>`, `node sim/settling-check.mjs [seed] [years]`.
- **One clock.** `view.run(on)` says whether the game's time runs, and `stage.now` counts seconds only while it does. Everything that moves by itself (carts, people, beasts, smoke, water, leaves, washing) reads `stage.now` and no other clock. **In a pause everything stands still** and the picture settles; play goes on from the same spot. The camera and the sliders still work in a pause. `page/test-days.mjs` checks it.
- **Things that move** go over the settled picture: `stage.movers = { active, draw({ stage, town, curr, cam, sun, light, maps }) }`, called every drawn frame before the smoke, with `F.rgb` bound to draw into and `stage.depthT` to test against. They never enter the averaged frames, or they smear. Life sets `stage.movers`; Look keeps the call. `light` is `{ Lsun, Lsky, Lx }` of the picture underneath, `Lx` being mirror, street lamps, lit windows and the share of them lit; `maps` holds the uniforms of both light sets, the ground and the lamps (`lampT`, `lampAt`: see `lamplight()` in `buildings/orbit-shaders.mjs`). At night `sun` is the moon.
  - *Who is where* (`life/`): everything is read from the record and nothing written to it. The one liberty is numbers: **carts are shown some thirty times as thick as the tonnes in `econ.moved` would need** (`TRIPS` in `life/carts.mjs`), because at the true rate a road would show one cart an hour. The proportions between goods and between roads are true.
  - *Building work*: `econ.sites` of kind `building` rise in the settled picture from the very model that will stand there (`life/building.mjs`). A site has its house's `seed` from the start.
  - *Gangs* (`life/gangs.mjs`): as many road menders as `econ.budget.roads` pays for, on the worst roads; `econ.relief` hands round their own place; a roller where a road is being made up; men on new streets. *Fields* (`life/fields.mjs`): what is done to a crop in a month follows `lookOf()` in `kits/land-ground.mjs` and `view.sky().month`, by as many gangs as the farms have hands. *The train* at Gant's End runs as often as `econ.brought` and `econ.sent` ask.
  - *Asked of the kits, changing nothing they draw*: `s.notes` in `kits/homes-yard.mjs` says where washing and hens are, `s.info.through` in the brewery where its arched way runs.
  - *Far farms* (`life/farms.mjs`): people and a cart between cottage, yard and field, from `world.farms`, `plot.far`, `plot.farm`, `field.farm`, `field.gate`. *Beasts standing in a kit*: `still(s, 'cow', { x, y, z, a, seed, coat, level })` in `life/still.mjs` puts any of Life's models into a scene. *Bricks, slates and planks in stacks*: `kits/stacks.mjs`.
  - *Works*: a kit draws a works whole. `moving()` in `kits/works-parts.mjs` marks what Life can take over; only a scene raised with `leave` has it taken out.
- **Hour and season** (Look writes it, Paper puts the sliders on it, Life reads it): `view.sky({ hour, season }) -> { hour, season, month }`. `hour` 0 to 24. `season` is the time of year as a month, 0 to 12, with 0 the first of January, or `null` to follow the calendar. Called with nothing it only answers. They change what is seen, never the economy. Days pass too fast at any speed for the sun to go round with them, so the day in the picture has a clock of its own (`DAY` in `view/index.mjs`), about eight minutes of play, which stands still in a pause. The switch is `ROUND`; `?day=1` or `?day=0` in the address goes before it. Without it the hour stays where the slider is. The catch in the middle of the sundial holds the hour.
- **What grows** (`world/green.mjs`): one planting for the whole region, worked out from region coordinates and the record alone, so the baker and the country round about put the same tree in the same spot. Models are in `buildings/greenery.mjs`, each in three weights. An instance's turn holds its size as whole circles (`SIZES` in `buildings/leaf.mjs`), and a leaf's seed can hold the tilt of its crown (`leafSeed`). `neglect(x, y)` says how overgrown open land is; the ground's colour follows it. Nothing is planted on a plot: that is the kits' job.
- **Water** (`buildings/water.mjs`): a material of type `water`. Its colour says how much of it is foam (`[.03, .04, .036]` is none), its seed which way it runs (`runs(angle)`; 0 is a pond). The averaged picture holds the still part, `Stage.waves()` the movement, on `stage.now`.
- **`REGION`** in the shaders marks what only this game has. The old pages are compiled without it and draw as before.
- **The month so far**: `game.part`, 0 to 1, and `dayOf(t, part)` in `page/words.mjs`.
- **References** from the user: `out/refs/` (scratch copies of watermarked stock photos: look, never commit or ship). `BEFORE-scrub-from-user.png` is the user's own screenshot of what is wrong with the scrub.

## Working together

- Edit only your own files. Need something elsewhere? Ask in your report, and work around it meanwhile.
- The faster renderer (`origin/t3/live-renderer-speed`, `044f96d`) is in this checkout, changed since: see `view/gl.mjs` for the lines that are swapped as the shaders compile. Don't copy the branch's files in again. Its lists of visible triangles are left out: they save about 1 ms and take 3 s to make for each tilt.
- This has to run on that laptop too (Windows, Chrome, a slow Qualcomm graphics chip), so use `import.meta.dirname` and `path.join`, and no Mac-only commands. This machine is a Mac mini: Apple M1, 16 GB, Chrome on Metal. Free memory matters with several of us running.
- **`Gpu.sync()` does not wait on this Mac**: it reads back a target nothing drew to, so timings come out about ten times too good. Clear that 1 x 1 target first (`gl.clearBufferfv(gl.COLOR, 0, ...)` just before the `readPixels`), in a subclass of your own. Measured that way, one planned town of 144 buildings takes 11 to 20 ms a frame at 720p and 27 to 39 ms at 1080p.
- **`packSnorm2x16` answers nonsense through Chrome's Metal path.** Pack signed normals by hand, as `visibility()` in `buildings/orbit-shaders.mjs` does. `unpackSnorm2x16` is fine. Checked on this Mac only; walls want a look on Windows.
- Anything that opens Chrome or the graphics card: `node experiments/prototype/gpu.mjs node <script>`. One at a time, short. Never print a timing taken without it.
- Don't commit, revert, tidy or delete other people's work.
- **`saves/` holds the user's own games. Never write to it, clear it or delete from it.** Tests start the server with `--trial`, which keeps its saves in `out/saves-trial`.
- **Any of us can be cut off without warning.** Work in this folder, never in `/tmp`. Keep the files importable as you go, and register a kit or export as soon as it works. Keep `out/state-<job>.md` current in a few plain lines: done, half done, next, known faults. Look there first when picking a job up.
- `world/make.mjs` exists now and every one of its buildings raises, so test against it rather than `fake.mjs`.

## Until the real parts arrive

`fake.mjs` makes a stand-in region in the right shape: `fake(seed) -> world`. Test against it, and switch to `world/make.mjs` when that exists. Starting people are about half the old books, because the old region had far more people than paid work.

## Kit names and rough plots (metres, street side first)

| File | Kits |
|---|---|
| `kits/homes.mjs` | `cottage` 12 x 26, `villa` 18 x 30, `terrace` 24 x 25, `shop` 10 x 24, `inn` 18 x 28, `church` 32 x 46, `school` 36 x 40, `station` 60 x 24 |
| `kits/works.mjs` | `mill` 80 x 55, `pit` 110 x 80, `kiln` 60 x 50, `foundry` 50 x 40, `brewery` 38 x 34, `farmyard` 50 x 50, `barn` 24 x 20, `market` (any shape, see The market); and `weir`, a model rather than a plot |
| `kits/land.mjs` | Street and yard surfaces, kerbs, carts, horses, hedges, field walls, gates, bridges, railway track |

`raise.mjs` gives every kit a plain rectangle, so none has to bend. Kits should stretch or shrink by about a quarter; set `stretch: [.6, 1.3]` in `ADD` if yours can do more. Terraces read `st.mid` and `st.first` for shared walls.

## Old files somebody may edit

Additions only; what the old pages draw must not change by default. `buildings/land.mjs`, `parcels.mjs`: `world/`'s owner. `buildings/glsl.mjs`, `ground-gl.mjs`, `shade.mjs`: `kits/land.mjs`'s owner. Every other old file: nobody.

## For agents

Everything here is run from the top folder of the repository. Playing needs nothing but Node; only the formatter and the types check fetch something (Prettier and TypeScript, pinned, into `tools/node_modules`).

| Command | What it does | Graphics card |
|---|---|---|
| `node experiments/prototype/tools/test.mjs changed` | **Before every commit.** Works out from the imports which tests your changes since `rearch` can touch and runs those: first what needs no card, quickest first, then the rest. `--no-card` leaves the rest out and says so, `--stop` ends at the first fault | only at the end |
| `node experiments/prototype/tools/test.mjs all` | **Before a branch is handed over**, and nowhere else: everything there is | yes, one test at a time |
| `node experiments/prototype/tools/test.mjs letters paper` | These, while you work on them. `list` says what there is and what each is about | by the test |
| `node experiments/prototype/tools/format.mjs` | Puts all code into the common layout. `--check` only says what isn't | no |
| `node experiments/prototype/tools/parts.mjs` | Refuses imports across the parts that aren't allowed. Under a second. `knots` lists what still is | no |
| `node experiments/prototype/tools/sums.mjs` | Finds `Math.sin`, `x ** 1.2` and their like in whatever decides what the world is, where the last digit would differ from machine to machine. Take them from `core/sums.mjs`. Under a second | no |
| `node experiments/prototype/tools/types.mjs` | Holds the packs and mods against the contracts. Half a second; the first run fetches TypeScript | no |
| `node experiments/prototype/tools/packs-check.mjs` | Pieces of today's game out of the trial pack: the same numbers, triangles and words? Half a minute | no |
| `node experiments/prototype/tools/replay.mjs <save>` | A saved game played again from its seed and the list of what was done: the same to the last penny? For a save that somebody sends. A few seconds | no |
| `node experiments/prototype/tools/golden.mjs check` | Is it the same game to the last bit? Sums, economy, a player who uses every act, all words, shapes, drawings, shaders. Two to four minutes; `check economy player` does only those | no |
| `node experiments/prototype/tools/golden.mjs check pictures` | 23 fixed views, four sheets of paper and every style rule, compared with the pictures kept on this machine | yes |
| `node experiments/prototype/tools/cold-test.mjs <unpacked copy>/experiments/prototype <log folder>` | The full run on a clean copy, with a table of what each test spent on what. `quick` or `browser` after it does half | yes |

**How to wait for the tests.** `test.mjs` runs to its end by itself, prints a line for each test and the reason under each fault, and says with its exit code whether there was one (0 none, 1 a fault, 2 not understood). So start it once, in the background if it is a long one, and go on with something else until you are told it has ended. No loop, no `sleep`, no looking every few minutes, and no second one beside it. It takes the lock of the graphics card itself, only while a test needs it, and shares it with all other checkouts: don't put `gpu.mjs` in front of it. The logs lie in `out/tests/`, and a check that took more than a second says how long.

**"not judged, load 87 %"** is neither passed nor failed. Some checks are about time: whether a plan follows the slider, what a layer costs, whether the picture jumps. They look at what other programs take of the processors meanwhile, and say so when that is too much to tell a slow game from a busy machine. All other checks wait for the thing itself and don't mind a busy machine. If it was your change that could make something slow, run that one again when it is quiet.

**Writing a test.** `tools/test/kit.mjs` says how, and `page/test-panels.mjs` is a short one to copy. Each test begins in a page and a storage of its own and with an empty shelf of saved games, though they share a browser and a server. Never wait for a time: `calm()` waits until the sheets lie and nothing glides, `still()` until the picture shows what the record says, `rest()` until nothing at all is to come, `d.until()` for anything else, `months(3)` turns the page's own clock. What needs no 3D picture says `flat: true`, and then needs no card. What judges a time does it through `t.judge()`. Then give it a line in `tools/test/list.mjs`. `PICTURES=1` makes the pictures nobody compares.

If the game is meant to change, say so in the commit and write the new state down with `golden.mjs record`, only the parts that changed. The record lies in `golden/` and is the same for every machine, because whatever decides what the world is does its sums with `core/sums.mjs`. Only the pictures are kept for each kind of machine, for its card draws them.

**The parts**, told apart by `tools/parts.mjs` while the files still lie where they did:

| Part | Today | May import, besides itself |
|---|---|---|
| `shared` | Geometry, chance, the sums that are the same on every machine: `core/sums`, `planning/geo`, `buildings/core`, `buildings/parcels`, `world/shape` | nothing |
| `contracts` | `contracts/`: types and nothing that runs. Its `README.md` says what each is for | nothing |
| `core` | `record.mjs`; `core/game` (the registries, filled by `packs/base-1904/index.mjs`, and by `use()` with other packs), `core/time` (the one way of choosing what is made in which year), `core/looks` (what a building looks like), `core/room` (what fits on a plot), `core/door` (commands) and `core/save`. The rest of `core/` is a trial that the game doesn't use yet: the loader of packs, words, events | shared |
| `rules` | `sim/`, most of `trade/` | core, shared |
| `land` | Most of `world/`, `planning/` | core, shared |
| `models` | `raise.mjs`, most of `buildings/` | core, shared |
| `picture` | `view/`, `life/`, the drawings (`world/bake`, `scape`, `things`, `far`), shaders in `buildings/` | models, land, core, shared |
| `ui` | `page/`, the panels in `trade/` | picture, core, shared |
| `pack` | `kits/`, `packs/base-1904/` as far as the game plays with it (`index.mjs`: goods, land, trades, the cards of kits, signs, surfaces, jobs), the region, everything people write | models, core, shared |
| `mod` | `mods/`: eleven mods. How to write one: `mods/AGENTS.md` | its own files, and no other mod's |
| `trial` | The rest of `packs/base-1904/`: pieces of the game in the contracts' form, wrapped round the code of today. Nobody imports it but the tools | everything but hosts and tools |
| `hosts` | `page/serve`, `page/prepare`, the saves and the server's life in `page/start/` | everything but tools |
| `tools` | `tools/`, tests, checks, sheets to look at | everything, and nobody imports them |

Imports that break this today stand in `tools/parts-exceptions.mjs`, each with its reason. The list only gets shorter: a new one fails, and so does one that isn't needed any more. A new file gets its part from its folder, or a line in `parts.mjs`.

**Code that reads code.** `page/serve.mjs` cuts `import … from 'node:…'` out of what it sends to the browser. `world/bake.mjs` and `world/stamp.mjs` make their marks from the text of the source, so after a change of layout all drawings are made anew, and the shipped region needs `node world/make.mjs 1 ready`. `view/gl.mjs` changes lines inside the shaders of `buildings/`. `buildings/land.mjs` patches three files of the old planner by their exact text: `planning/world.mjs`, `cover.mjs` and `cast.mjs`. So those three keep their old layout, as do all old experiments the game doesn't import.

**Bringing a branch over from before the formatting.** Don't merge straight across it. PLAIN is the last commit in the old layout (`7aeef95`), FORMATTED the one that only changed the layout (`091986c`):

```
git merge 7aeef95                                 # conflicts as ever, in the old layout
node experiments/prototype/tools/format.mjs
git commit -am "Into the common layout"
git merge -s ours 091986c                         # the same change on the other side: nothing in it is new
git merge origin/rearch                           # what has happened since
```

`git config blame.ignoreRevsFile .git-blame-ignore-revs` keeps the formatting out of `git blame`.
