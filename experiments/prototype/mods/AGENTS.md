# Writing a mod for AnotherSim

For an agent that has never seen the game. This page, `contracts/`, and one command are all you need. You don't need the game's source, and nothing in it may be imported or changed.

AnotherSim is a region simulator: Marrable and five smaller places in England, from March 1904. People work, trade, build, write letters. The player is the Administration. A mod is a folder in `mods/`. The game itself is one too, so whatever it does, a mod may do.

```
node tools/mod.mjs list                     what there is to look up. Look before you invent a name
node tools/mod.mjs show trades/brewery      one entry in full
node tools/mod.mjs show voices/tolley       how somebody of ours writes, line by line
node tools/mod.mjs check mods/yours         tells you everything a program can see. Run it early and often
node tools/mod.mjs check mods/yours mods/cider      the same with both of them in one game
node tools/mod.mjs check mods/yours --from 1912 --years 15      games that begin later or go on longer
node tools/mod.mjs years mods/yours         what is chosen in which years
node tools/mod.mjs picture mods/yours shed  a picture of a kit or a surface; of an event, its letter as it is read
```

Run them from `experiments/prototype`.

To see it in the game: start it as always, press **Mods** on the start page and switch yours on. What is wrong with it stands under its name. A game remembers which mods it was played with, and goes on without one that is missing. A beginning of your own in the Marrable Country stands in the list of regions on the start page. Not there yet: a region of your own.

## How to go about it

1. **Say the wish in one sentence and find its row below.** Take the smallest thing that grants it.
2. **Look up the names**: `list goods clay`, `list trades`, `list world buildings`, `list fields events`.
3. **Write it**, looking at the mod in the last column. `mods/cider` has most kinds in it.
4. **Check.** `WRONG` has to be mended: it names file, field, what was found and what would be right. `LOOK` is for you to judge: read each one and either mend it or say why it is right. The check plays ten years with your mod and without it and prints your letters, sheets and figures. **Read them.**
5. **Write a README** of a few lines: what it does, what it leans on, what you guessed.

| Wish | What to write | See |
|---|---|---|
| A new thing to make and sell | `goods` and `trades` in `pack.json`, and an `owners` entry with `works`, or nobody will make it | pottery, cider |
| Something grown | `land`, with a `field` that the record knows (`list world fields`: `kind`) | cider |
| A building | `kits`: `{ "like": "kiln" }` takes everything from another, drawing too. With `styles` it gets other numbers: walls, colours, storeys, gardens (`list family terrace`). Styles that you give replace the borrowed ones. Otherwise a card and `drawings/<name>.mjs`. With the card alone it is played with already, and stands in the picture as a plain one of ours | pottery, skelder-1930, cider |
| Something of another time: a surface, a form, a wording | an entry with `years`, `for` a job (`list jobs`), and `often` if it is to be the rule | concrete, tar-roads |
| The world takes another turn | `timelines`, and an event with `parents` that `does` it | great-break |
| Somebody writes to us when something is so | `events/<name>.mjs` with `from`; the writer in `owners`; the sentence and the voice in `words/en.json` | vicar, cider |
| A line in the newspaper | the same without `from`. With `"urgent": true` a telegram too | |
| How often the newspaper comes | `"changes": { "gazettes/advertiser": { "every": 1 } }` | Months between two issues. Ours comes every 3 |
| Another wording for the newspaper | `"paper.road-mud.head": [{ "say": "..." }]` under `say` | It is added to ours. The parts: `packs/base-1904/paper/index.mjs` |
| An owner with a voice for business | `voices` in `words/en.json` (`list reasons`, `list facts`, `list voices`) | pottery, cider |
| Other faces for the people in the offices | `portraits/`: the pictures, 480 x 600, and `list.json` that says who is in which. They come beside ours, and whoever is nearest in sex and age is taken (`show portraits/man-01`, `list type Portrait`) | `packs/base-1904/portraits` |
| "Show me where / which" | `layers/<name>.mjs`, which paints buildings, plots, fields, roads, streets or towns; with figures for each town also `sheets/<name>.mjs` | carts, walks |
| Another price, another year, something forbidden | `changes`: `{ "goods/coal": { "price": 2 } }` | skelder-1930 |
| Another beginning in the same country: other money, debts, owners and works, worn roads, what has just gone wrong | `scenarios` with `"region": "marrable"`. What you don't say is as usual, and `lately` has had its effect by the first day | `show scenarios/1904-hard`, `list type Scenario` |
| Another time or place | `scenarios` and `regions` | skelder-1930 |
| Something can't be had from Outside any more, nor sold there | an event that `does` it: `{ "short": ["coal"], "months": 12 }`, or `"all"` | no-railway, great-break |
| It can be had, but costs more to bring in | no such thing yet. Meanwhile a step that takes the cartage from whoever sends or uses it | no-railway |
| Something that does something each month | `steps/<name>.mjs`, with its place in the month: `after: 'make'`, `before: 'hire'` (`list steps`) | saddler, no-railway |
| Something of ours that goes otherwise, always or in some months | a step with `instead: 'hire'`. It is handed ours as `theirs`, and calls it when ours is right | `contracts/month.d.ts` |
| A department that looks after something | `departments/<name>.mjs`: its name, its clerks, whose `acts` it takes over, and what it decides each month with `me.put(...)`. If it proposes projects: `weigh` says what one will bring in, also after the player has changed it, and `objects` whether it is against one of somebody else's | relief-office |
| One of our departments thinks otherwise | a department with `instead: 'finance'`, handed ours as `theirs` | dear-money |
| Something new that can be done, and what it costs | `acts/<name>.mjs`. Departments and steps do it, and the player when a department proposes it. It has no button of its own. `vary` names an amount that the player may change before signing | relief-office |

**Can't be done yet**, so say so instead of working round it: a button or a sheet of your own design, new clauses in agreements, new reasons for business letters, new habits of owners, people walking about, sounds, anything in every frame.

**Promised by the contracts and not so before a later step**, with what to do meanwhile:

| Not yet | From | Meanwhile |
|---|---|---|
| What people buy that depends on something in the world. With the years it does go: `"bought": { "1904": 0.0014, "1920": 0.0004 }` | step 4 | A curve that says how it will have gone by then, as the saddler has |
| People who stay because it is no better Outside either | step 4 | Don't cut off everything: with `"all"` the region empties |

## The parts

```
mods/yours/
  pack.json              { "id": "yours", "name": "...", "version": "1.0.0", "needs": { "base": "1" }, ... }
  layers/dirty.mjs       one file, one entry, with a default export; the file's name is its name
  words/en.json          { "say": { }, "names": { }, "voices": { } }
  portraits/list.json    { "ada": { "sex": "woman", "age": 41, "file": "ada.webp", "halftone": "ada-dots.webp" } }
```

- `id` is the folder's name. Your entries are called `yours:thing` in the game. In your own files write `thing`; `coal` is yours if you have one, else the base game's.
- First line of a script, for the types: `/** @type {import('../../../contracts').Layer} */`. The check goes by it.
- Code is handed all it needs: `world` (the tables, to read) and `game` (questions, and for steps and acts deeds). `list game`, `list world`.
- A script may import your own files only.

## Time

Everything has its years, and nothing changes overnight. `"years": { "from": 1908, "usual": 1925 }` means: from 1908 somebody who makes one anew may choose it, seldom at first, and by 1925 it is as usual as it gets. A road gets tar when it is next laid, a house its new look when it is next built. What stands stays.

- `from` alone is enough. `fading` and `until` are for what goes out.
- Usual means as likely as any other that is there for the job. Beside gravel alone that is every second street. If yours should become the rule, say how much oftener: `"often": 9` is nine of ten. That is better than making the other fade, which may serve other jobs too: gravel is for country roads as well as streets.
- Prices, work, hands, crops and what people buy may go with the years, while a game runs: `{ "1908": 420, "1930": 190 }`. The price Outside follows its curve within a year or so. A works keeps what its machines took when they were bought, and new machines are an owner's choice. A good with `years` is taken up as slowly as they say, besides what `bought` says; a trade with `years` can't be begun before them.
- The years are those of the state of the art, which can be frozen or held up. Never compare `game.year` with a year of your own: ask `game.art('building')`.
- Name what a thing can't be made without: `"needs": ["glass"]`. If trade is cut off, people make do with something else.
- An entry belongs to history unless it says `"timeline": "yours"`. Then its years count from the day that timeline began. An event that turns the game to it has to say from which: `"parents": ["history"]`.
- A sentence may have later wordings: `"rain": [{ "say": "..." }, { "say": "...", "years": { "from": 1925 } }]`.
- The check plays 1890 to 1960, with trade cut off for ten years as well, and every timeline of yours. **Read the table**: is your entry chosen as often and as early as you meant, and does it leave a job with nothing to choose?

## What goes wrong although it passes

**The world**
- `world.buildings` also holds what was pulled down (`gone`). Ask `game.buildings(place)`: it is a list that is kept, so asking costs nothing. The same goes for fields, plots and streets: skip those with `gone != null`.
- All schools shut in the same month, when we can't pay the teachers, and open together: `world.econ.crew.schools`, 1 while all are paid.
- Ask `game.is(b, 'school')` and not `b.kit === 'school'`, or a school from another mod doesn't count.
- `state.shut` is a shop or school that is shut while the building stands; `state.empty` counts the years nobody has used it; `firm.open` is for works. `game.trading(b)` puts the three together.
- `world.roads` join two towns. `world.streets` lie inside them, and some belong to a road (`road`). `wear` goes from 0, sound, to 1, mud. Points are `[x, y, height]`.
- Tonnes, hectares, kilometres and decimal pounds everywhere. Only words turn them into tons, acres, miles and shillings: `{x:tons}`, `game.write('miles', km)`.
- In a quiet game some things never happen: schools shut only when we can't pay the teachers. The check also plays a game in which we can't pay and one with a long slump, and says in which your event was told.

**Departments**
- It changes the world by `me.put(act, args, { why })` alone. What lies somewhere says so in its arguments by the usual name (`place`, `plot`, `building`, `firm`, `field` or `road`): then the map goes there when the player opens the proposal, and draws it. Whether that is done, proposed or left depends on the player, so it may come to nothing for years. What it has to remember it keeps in `me.notes`.
- `why` is read by the player: one plain sentence, what it has seen and not what it thinks of it.
- It begins by asking. `run` in an entry is a fault: only the player leaves something to a department.
- A figure that somebody has to judge goes through `me.guess('idle:cray', figure)`, or an able head is worth no more than a poor one. `me.books` are true figures.
- Give `put` a `key` of your own if the act has no road, place, firm or the like in its arguments, or a refusal of one is a refusal of all.
- `list acts` has all that can be done and what it takes, `list departments` what ours are made of. The numbers of ours can be changed without code: `"changes": { "departments/works": { "terms": { "craft": 1 } } }`.
- The check leaves everything to it and prints what it did and why. **Read it.**

**Events**
- What can happen on any course of the world says `"timeline": "any"`. Left out, it belongs to history.
- `when` is asked every month and tells once; it tells again only after it has stopped being so. "For a year" is `after: 12`, not a sum of your own.
- To learn in code that an event has happened, ask `game.told('yours:closed')`: the month in which it was last told, or null. What it cut off stands in `world.time.short`, with its name as `by`.
- An event of 1915 is told in no game that ends in 1914: `--from 1912`. One that cuts something off is also tried in the third year, with all its letters, beside the same game without your mod.
- One thing out of several: give a list of facts, each with its `building` or `place`. One person writes one letter a month however many there are, so the sentence must be true of the first and not claim to be about all.
- The sentence can use only the facts that `when` gave. Put names in by format: `{place:name}`.

**Money**
- What it costs to bring a tonne in or send it out: `econ.haulNow[place]`, pounds from there to `econ.gate`, where the railway is, at this month's roads. The railway and the loading take 7 shillings more. A road costs a shilling a tonne for each kilometre, one of hard stone 9 pence, and up to three times that when it is mud.
- A works that has shut may be bought and opened again by somebody else.
- What the player could do a step can do as well: `game.quote('borrow', { amount: 500, months: 120 })` says what it would cost or why not, `game.act(...)` does it and it stands in the list of commands under your mod's name. Go by the world and `game.chance` alone, for the step decides again when the game is played again.
- A trade that stands in a shop (`"kit": "shop"`, or one like it) says whose front it has: `"front": "baker"`. One of grocer, butcher, baker, draper, ironmonger, chemist, boots, saddler, general.
- `game.pay()` writes to `parties`, `firms`, `econ.at`, `econ.pool` and `econ.flows`. A step that calls it names all five in `writes`.
- A tonne must leave something after goods and wages, but not half its price. The check says what trades of today are left with. That margin alone doesn't keep a works alive: duty, office and waste take most of it, coal costs half as much again where it stands as Outside, and somebody has to buy. When yours shuts, the check says in figures what a tonne took and fetched.
- Heavy and local goods sell near by or not at all. If 4,300 people want 5 tonnes a month, a works for 50 will shut. `bought` is tonnes a head a year: bread 0.16, beer 0.15, boots 0.002.
- `work` is months of one person's work for a tonne: 0.12 in a brewery, 11 for boots.
- Don't make it a gold mine. Look at "with it" against "without": a mod that lifts everybody's lot by a tenth is out of balance.

**What people read**
- 1904, ordinary people, nobody performing. A letter has one to three sentences: the business first, one figure or none, then it stops. *I want to borrow £120 to buy fruit with. The terms are on the other sheet.*
- No contractions, exclamation marks, dashes, jokes, threes, last lines that turn, nor how the writer feels. If a sentence could be quoted, strike it out.
- The writer takes for granted that we know the matter. Don't explain it. Claim nothing about the region that the facts don't say: no number, no cause, no other place. Who the writer is and who sends them, a vestry or a committee, is yours to invent.
- Voices differ. An owner is short, a solicitor roundabout, a farmer joins things with "and", a clergyman or secretary is "directed" or "requested" by somebody and gives reasons in order.
- News: the thing itself, passive, no full stop at the end: *The harvest was poor: 85 per cent of a usual one*.
- Labels: one to three words. A legend or a figure that needs explaining is the wrong one.

**Layers and sheets**
- Two or three tones. `find: true` on what one is looking for. Give all but one a hatching (`list washes`): nobody should have to tell colours apart.
- A layer that paints everything alike answers nothing. The check prints how many have each tone. Put the limits where the answer divides, and where people would (half a mile, not 0.73 km).
- A figure with `show` must say as many as it lights.

**Kits**
- `like` first. Draw only what has no likeness.
- Street along y = 0, inside 0..W by 0..D, which vary by a quarter either way: place things by W and D, not by fixed metres. `X()` and `R2()` turn the plan about for every second building.
- The user can't bear anything that looks low-poly. Every surface wider than 10 cm has a material with grain (`list materials`); `plain` doesn't. Heaps are heaps, roofs end in eaves, nothing is exactly regular, and an idle works looks idle.
- Dull the colours: a red apple is `0x6a2c1e`, not `0xff0000`.
- A drawing isn't told what year it is, only how long the building has stood (`st.years`) and in which style it was built.
- Then look at the picture beside the cottage. If yours looks like a toy next to it, it isn't done.

**Chance and sums**
- No `Math.random`, no clock, no `**` but `** 2`. `game.chance('flood', place)` gives the same answer to the same question in the same month, so that a game can be played again.
