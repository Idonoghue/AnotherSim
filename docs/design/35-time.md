# 35 Time

The user's rule, 31 December 2026: **everything in the game changes with time by default**, and nothing pops. Roads, buildings, goods, works, businesses, the paper on the desk and the words on it all move on, each when it is renewed. Mods plug into that. The advance can be frozen at a year. Great catastrophes may slow it, stop it or turn it another way.

**Status:** direction from the user, form proposed. It goes with [33](33-rearchitecture.md) and [34](34-modding.md), and keeps to what [06](06-eras-and-art.md#history-as-a-price) and [10](10-the-long-game.md) say about technology.

## Four things kept apart

One date can't do it. A frozen world still has birthdays, and after a collapse the year 1950 may build worse than 1930 did.

| | What it is | What asks it |
|---|---|---|
| **The calendar** | The date. It never stops and never bends | Ages, seasons, contracts, wear |
| **The state of the art** | How far the world has got, written as a year. Usually the same as the calendar | Whatever is made new |
| **What can be had** | Whether the parts, goods and skills are there today | Whatever needs them, to be made and to go on working |
| **A thing's own date** | The state of the art on the day it was made | How it looks and what it can do, for as long as it stands |

The state of the art is kept by strand, because they don't move together: building, streets, transport, works, goods, paper, speech. A mod may add one. Each has a place (`at: 1912.4`), a pace (1 is the calendar's) and a line, explained below.

## How a thing changes

**Only when it is renewed, and only that part.** A road keeps its setts until it is worn enough to be laid again. Then it is laid with what is usual that year, can be had and is paid for. So a street of 1930 has houses of 1870, a roof of 1910 and one new shop front.

| Thing | Renewed when |
|---|---|
| Road, street, lamp | It is worn out, or the Administration orders it |
| Roof, windows, paint, sign | Each after its own life, or when the building changes hands |
| Building | It is pulled down and built again |
| Machines and trades | The owner invests. An old works goes on beside a new one until it can't pay |
| Goods | People take to them slowly and leave them slowly |
| A printed form, the desk and what lies on it | The stock has run out, or the office buys new. Each sheet in its own year |
| Somebody's letters | Hardly ever. People write as they learnt to; their successor writes otherwise |

A row that has to match its neighbours goes on matching them.

## What a pack writes

**A window with soft ends**, for anything that can be chosen: a building, surface, good, trade, form or wording.

```json
"years": { "from": 1908, "usual": 1920, "fading": 1955, "until": 1970 }
```

From 1908 it can be chosen, seldom at first. From 1920 it is as likely as it gets, from 1955 less so, and after 1970 nobody makes it new. What stands goes on standing. `from` alone is enough.

- **A number may be a curve** instead: a price, the work in a tonne, how much people buy: `{ "1904": 11, "1925": 6 }`.
- **`needs`** names what has to be to hand: `["electricity"]`. If it fails, the thing stops working, and nobody chooses it new.
- **An event** has a window too, a chance a month that may be a curve, and a trigger of its own if it wants one. It goes by the state of the art. The few that belong to a date in history say so: `"by": "calendar"`.

## Freezing

A setting or a scenario holds the state of the art at a year, for the whole world or for one strand. The calendar goes on: people age, things wear out and are renewed, and all that is new looks like 1912. After a lifetime everything does. Let go again, it moves on from 1912 and doesn't jump.

## When the world breaks

Three levers, and an event may use any of them:

1. **Pace.** The state of the art slows or stands still, for a time or for good.
2. **What can be had.** This is the usual one, and it needs no special rule. Trade stops, so there is no motor spirit, no cement, no parts. What needs them falls idle, and whoever builds takes the newest thing that can still be made. So the world falls back, unevenly, without anybody turning back a clock. When supply returns, so does the rest. As in [10](10-the-long-game.md): knowledge isn't lost, supply is.
3. **Another line.** The world goes on, but elsewhere. A line forks from another at a moment: `salvage`, from 1931. What was known before the fork stays open to it. What the old line would have brought later doesn't come. New things belong to the line and count from the fork: `"line": "salvage", "from": 5`. A line may join again.

The base game uses the first two. Lines are there for scenarios and mods, and one test mod proves them.

## What has to hold

- **There is always something to choose.** For every job (a home, a shop, a road surface, a lamp, a form) some entry fits in every year, on every line and with trade cut off. The check plays the years through and names the gaps. If one opens in a game, the last thing that fitted goes on, and the game says so.
- **Nothing pops.** The check compares each month with the last. A thing may change only if it was renewed.
- **Chance comes from the seed**, so the same game takes the same turn.
- **Styles are data.** The laptop's graphics card pays seconds for every new case in a shader. A new surface or roof is a set of numbers and patterns for the shader there is, not another branch in it.

## Where today's game stands

- Everything is 1904, for good. Goods, prices and hands are one table for one year.
- `raise()` hands each kit today's year beside the year it was built. A kit that draws by today's year would pop.
- `sim/acts.mjs` writes the surface of a new road down as setts or gravel, whatever the year.
- A building is mended whole and has one date. Roof, windows and sign have none of their own.
- Materials, surfaces, crops and signs have no registry yet. This rule needs one.

**It is mostly content.** The mechanism is a small part. Every decade wants its own houses, shops, vehicles, forms and words. So: the mechanism goes into step 3 and the base pack stays open-ended, which plays exactly like today. Then the content comes strand by strand. For the demo, which ends with 1913, the change from horse to first motor and from gas to first electric light is enough.
