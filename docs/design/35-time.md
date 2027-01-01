# 35 Time

The user's rule, 31 December 2026: **everything in the game changes with time by default**, and nothing pops. Roads, buildings, goods, works, businesses, the paper on the desk and the words on it all move on, each when it is renewed. Mods plug into that. The advance can be frozen at a year. Great catastrophes may slow it, stop it or turn it another way.

**Status:** direction from the user. The form is written down in `contracts/time.d.ts` and tried in `core/time.mjs`, on two small mods, tar roads and a great break. Since step 3 the running game does it too: it writes down what a building looks like and chooses by it, its years can be held back and let go, it can be cut off from trade, and it can go over to another timeline. What brings that about by itself, an event of a mod, comes with step 4. What the trial changed on this page stands [at the end](#what-the-trial-changed). It goes with [33](33-rearchitecture.md) and [34](34-modding.md), and keeps to what [06](06-eras-and-art.md#history-as-a-price) and [10](10-the-long-game.md) say about technology.

## Four things kept apart

One date can't do it. A frozen world still has birthdays, and after a collapse the year 1950 may build worse than 1930 did.

| | What it is | What asks it |
|---|---|---|
| **The calendar** | The date. It never stops and never bends | Ages, seasons, contracts, wear |
| **The state of the art** | How far the world has got, written as a year. Usually the same as the calendar | Whatever is made new |
| **What can be had** | Whether the parts, goods and skills are there today | Whatever needs them, to be made and to go on working |
| **A thing's own date** | The state of the art on the day it was made | How it looks and what it can do, for as long as it stands |

The state of the art is kept by strand, because they don't move together: building, streets, transport, works, goods, paper, speech, and events, for what happens in the world. A mod may add one. Only what a strand has lost against the calendar is written down. A game in which nothing is frozen or broken has no table for time at all.

## How a thing changes

**Only when it is renewed, and only that part.** A road keeps its setts until it is worn enough to be laid again. Then it is laid with what is usual that year, can be had and is paid for. So a street of 1930 has houses of 1870, a roof of 1910 and one new shop front.

| Thing | Renewed when |
|---|---|
| Road, street, lamp | As much has been mended as there is of it, or the Administration orders it. The road men come round in six to nine years |
| Roof, windows, paint, sign | Each after its own life, or when the building changes hands |
| Building | It is pulled down and built again |
| Machines and trades | The owner invests. An old works goes on beside a new one until it can't pay |
| Goods | People take to them slowly and leave them slowly |
| A printed form, the desk and what lies on it | The stock has run out, or the office buys new. Each sheet in its own year |
| Somebody's letters | Hardly ever. People write as they learnt to; their successor writes otherwise |

A row that has to match its neighbours goes on matching them.

**What it looks like is chosen once, on the day it is made, and written down.** Worked out again later, a new mod or a year gone by would change houses that have stood for years.

## What a pack writes

**A window with soft ends**, for anything that can be chosen: a building, surface, good, trade, form or wording.

```json
"years": { "from": 1908, "usual": 1920, "fading": 1955, "until": 1970 }
```

From 1908 it can be chosen, seldom at first. From 1920 it is as likely as it gets, from 1955 less so, and after 1970 nobody makes it new, unless nothing later can be had. What stands goes on standing. `from` alone is enough: then it is usual after twelve years. With `until` alone it fades for fifteen years before.

- **Usual isn't the rule.** It means as likely as any other that is there for the job, so beside gravel alone every second street. What should become the rule says `"often": 9`, nine of ten.
- **A number may be a curve** instead: a price, the work in a tonne, how much people buy: `{ "1904": 11, "1925": 6 }`.
- **`needs`** names goods that have to be to hand: `["glass", "planks"]`. What a thing uses it needs anyway. If one fails, the thing stops working, and nobody chooses it new.
- **An event** has a window too, a chance a month that may be a curve, and a trigger of its own if it wants one. It goes by the state of the art. The few that belong to a date in history say so: `"by": "calendar"`.

## Freezing

A setting or a scenario holds the state of the art at a year, for the whole world or for one strand. The calendar goes on: people age, things wear out and are renewed, and all that is new looks like 1912. After a lifetime everything does. Let go again, it moves on from 1912 and doesn't jump. Whoever froze it lets it go: a player's freeze and a catastrophe don't undo each other.

In the running game these are two commands, `freeze` and `letGo` (`sim/clock.mjs`). There is no button for them yet.

## When the world breaks

Three levers, and an event may use any of them:

1. **Pace.** The state of the art slows or stands still, for a time or for good.
2. **What can be had.** This is the usual one, and it needs no special rule. Trade stops, so there is no motor spirit, no cement, no parts. What needs them falls idle, and whoever builds takes the newest thing that can still be made. So the world falls back, unevenly, without anybody turning back a clock. When supply returns, so does the rest. As in [10](10-the-long-game.md): knowledge isn't lost, supply is.
3. **Another timeline.** The world goes on, but elsewhere: see the next section.

The base game uses the first two. A timeline may come with any mod.

**Today's economy can't stand the second one yet.** Played for real, with all trade cut off for nine years, the region goes from 4,300 people to under 500. They leave for an Outside that pays as well as ever, although it has broken down too. When trade returns, half of them come back. So a break has to say as well where people can go and what is paid there. That belongs to step 4, when the month is taken apart.

## Timelines

The user's idea, 31 December: a mod or a scenario can define **a timeline of its own**, and an event may divert the game to it from wherever real history had got to. A timeline is a world's whole course and not a list of parts:

| It has | For example, `salvage` |
|---|---|
| What it branches from, if anything | `history`. A scenario may also start on a timeline that branches from nothing |
| Its own years | They count from the fork: year 5 of salvage. Its pace is its own |
| Its own entries | Buildings, surfaces, goods, trades, forms, each with a window in its years |
| Its own chances | How likely each event is in which of its years. Those of history can be raised, lowered or ruled out by name or kind |
| Its own language | Wording and manners that drift over its years, from the speech of the moment it branched |
| What carries over | What was known at the fork stays open, all of it or by kind. What history would have brought later doesn't come |
| Which strands show it later | Building at once, speech only after a generation. Until then speech stays as it was at the fork: the game is on the new timeline all the same |

- **History is a timeline like any other.** It is the one the base pack brings, and gets nothing that others don't have.
- **A game is on one timeline at a time.** A hard rule, the user's. There is never a mixture.
- **An event that diverts names the timelines it may divert from**, `"parents": ["history"]`, and must. It can't happen on any other. So a second one comes about only if the timeline the game is on by then is among its parents. That settles what two mods do that don't know of each other, and lets one build on another's on purpose. A timeline may lead back to the one it left in the same way, by an event of its own, at the year it left or a later one. What was learnt on the way round goes out within fifteen years.
- **It matters when it happens.** Diverted in 1912 or in 1960, the same timeline begins with different things in hand. An entry may ask for that: `"known": { "history": 1925 }`, houses made of old motor bodies, only where there were motors.
- **Nothing pops here either.** On the day of the fork not one house looks different. The new course shows as things are renewed, and in what people write.
- **Mods that don't know of each other.** An entry belongs to history unless it says otherwise, so it carries over like the rest of history. One that fits any course says `"timeline": "any"`.
- **Freezing and pace** work on every timeline alike.

## What has to hold

- **There is always something to choose.** For every job (a home, a shop, a road surface, a lamp, a form) some entry fits in every year, on every timeline and with trade cut off. The check plays the years through and names the gaps. If one opens in a game, the last thing that fitted goes on, and the game says so.
- **Nothing pops.** A thing may change only if it was renewed. The check looks where that could go wrong: at drawings, which aren't told today's year, and at the real month, in which no step may turn a house into another.
- **Chance comes from the seed**, so the same game takes the same turn.
- **Styles are data.** The laptop's graphics card pays seconds for every new case in a shader. A new surface or roof is a set of numbers and patterns for the shader there is, not another branch in it.

## Where today's game stands

- Goods, prices, work and hands are those of 1904 in the base game, for good. Since step 3 any of them may be a curve, and a mod's are.
- What a building looks like is written down since 31 December (step 3): its style, its sign, and the front of a shop in which somebody has a works, each with the day it was made. Until then the style was worked out anew each time a house was drawn. A kit is told when its building was made and how long it has stood, and never today's year.
- **Renewal has begun** (`sim/renewal.mjs`): a sign is painted anew after 8 to 20 years, when the building changes hands and when a works shuts or opens, about seven a year in the region. A road between towns is laid anew when as much of it has been mended as there is of it, after six to nine years, in what is usual by then. In the base game that is what it was; with the mod tar roads all five roads have tar by 1929, one after another from 1909 on.
- **The month runs the clock** (since 1 January) of a world that has one. An ordinary game has none. With all trade cut off for twenty years nothing fails, but hardly anybody is left: they still go to an Outside that isn't there. That is step 4's.
- The styles end with 1904. After 1907 every new terrace has bays, and after 1918 every new cottage is of corrugated iron.
- **The streets of a town** go the same way, each in its own time: a main street lasts 8 to 14 years, others 10 to 25, a lane up to 30, and hard stone two and a half times that. The road men see to them out of what Works spends on the roads, and how well each is looked after goes by its head. With the mods tar roads and concrete the first street of setts gives way in 1913, and a quarter of them still lie there in 1940. In the base game they are laid with what they had.
- A building is mended whole. Its sign has a date of its own, roof, windows and paint have none.
- Surfaces, materials, signs, lamps and forms have a registry in the trial pack now. Crops have none. What a shader can't do from them stands in `contracts/README.md`.

## What all those assets weigh

Hardly anything, because they are rules and not files. Measured on 31 December:

| | Size, compressed |
|---|---|
| Every building, yard and thing on the land there is today: 17 kinds of building, no two alike | 0.27 MB |
| All other code | 1.5 MB |
| Typefaces, 13 files | 0.8 MB |
| Images | none: brick, slate, bark and paper are worked out as well |

A house takes some 10 ms to make and a works 100 to 250. A kind of building is about 10 kB of rules. Twenty timelines of a hundred kinds each would come to some 20 MB.

What does grow, and what to do about it:

- **What is made from the rules.** The six towns, finished for the graphics card, are 409 MB on the player's disk. That is a store of finished work and not an asset, is never sent to anybody, and doesn't grow with the number of decades, only with the size of the region. It can be made smaller, or anew each time.
- **Graphics memory** goes by what is in sight, not by what there is to choose from.
- **Shaders.** Here it does bite. A new kind of surface as a new case costs seconds at every start on the laptop. So surfaces are data for a few general shaders.
- **Files that can't be worked out:** typefaces, some 60 kB each, and sound, if it is recorded. A pack that brings pictures or models of its own is as heavy as they are. It may, and the check says how heavy.
- **Making them well.** This is the true cost. Each kind has to be drawn up, looked at beside its neighbours and mended. So kinds come in families that share walls, roofs, windows and yards, and a decade is first of all another set of numbers for a family, and only then a new shape. Tried: the council houses of Skelder Vale are our terrace with a dozen numbers changed: two storeys, front gardens, a steeper roof. The five test mods weigh between 0.4 and 2.6 kB each.

**It is mostly content.** The mechanism is a small part. Every decade wants its own houses, shops, vehicles, forms and words. So: the mechanism goes into step 3 and the base pack stays open-ended, which plays exactly like today. Then the content comes strand by strand. For the demo, which ends with 1913, the change from horse to first motor and from gas to first electric light is enough.

## What the trial changed

| Here it said | Now | Because |
|---|---|---|
| Each strand has a place, a pace and a timeline | One timeline for the game; for a strand only the months it has lost | One value can't disagree with itself, and an ordinary game needs nothing |
| After `until` nobody makes it new | Unless nothing later can be had. Then what was given up last comes back | Otherwise a break leaves roads that can't be laid. It is supply that is lost, not knowledge |
| `after: { history: 1935 }` | `known` | Events and steps have an `after` already, which means something else |
| A road is renewed when worn out | When as much has been mended as there is of it | No road ever wears out today: it is mended each month |
| `needs: ["electricity"]` | Goods only | There is no good called electricity. When there is, it works |
| The check compares each month with the last | It looks at drawings and at the real month | In a quick play nothing but a renewal writes a look, so the comparison could never fail |
| | A mod's entries each throw for themselves, those of the base game share one throw | So a new mod changes only what turns to its own, and a road that has gone over to tar doesn't go back |
| | A new style is always like one that the drawing has, and takes its shape | Only a kiln called `bottle` has bottles. Under a new name it silently became another kiln, or none |
| | Who goes by the money takes the best of what is on offer; everybody else goes by what is usual | Landlords do so today |
