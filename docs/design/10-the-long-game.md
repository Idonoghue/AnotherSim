# 10 The long game

The region never has to end. After the break comes an aftermath, then another long climb, and the next break isn't the same as the last.

## The problem with a steady state

"Steady state" and "engaging" pull against each other. A region in balance has been solved. Frostpunk's endless mode shows it: players there say it goes stale "once you hit full self-sufficiency and have researched all the tech".

So the aim isn't a good resting point. It is a world with **no resting point**, where quiet stretches are long, pleasant and always being used up.

## Phases

The four phases come from C. S. Holling's adaptive cycle, a model of how ecosystems grow, stiffen, collapse and reorganise. These names are for us. The game never shows them.

| Phase | What is scarce | What the player does | Years per real hour |
|---|---|---|---|
| **Growth** | Time and attention | Plan, connect, appoint | 10 to 20 |
| **Strain** | Money and goodwill | Renew, bargain, consolidate | about 8 |
| **Break** | Goods | Ration, contract, hold | about 1 |
| **Aftermath** | People and skill | Salvage, resettle, decide what to undo | about 5 |

No cycle is authored, including the first. One that runs all the way to a break takes roughly 12 hours the first time and 5 to 8 after that, because quiet years pass faster once you know the region.

## Why it cycles

I tested this with a second toy model, [models/cycles-toy.mjs](models/cycles-toy.mjs): 600 years, four kinds of player, four kinds of outside world. Constants are guesses, averaged over 27 variations.

| Outside world | Careful player | Typical | Expansive | Caution fades with memory |
|---|---|---|---|---|
| Calm | never breaks | never breaks | never breaks, always tight | never breaks, always tight |
| One regular wave | never | never | every 52 to 56 years | every 64 to 109 |
| Irregular waves | never | rarely | every 15 to 96 | every 56 to 128 |
| Irregular, plus world collapses | every 91 to 278 | every 58 to 157 | every 14 to 90 | every 34 to 107 |

Ranges are the 10th to 90th percentile of the gap between breaks.

1. **Left alone, the region settles.** Cycles have to be fed from outside.
2. **A regular world cycle becomes clockwork.** Players would set a watch by it, so waves need drifting lengths.
3. **Caution solves the game**, unless some collapses belong to the world and caution itself costs something. In the model it costs nothing, which is a hole the design has to fill.

Finding 3 leads to the two engines below.

### Engine 1: the world has its own history

Outside demand follows several overlapping waves with drifting lengths. Now and then the outside world itself breaks, and every region breaks with it, however well run. Good preparation decides how far you fall.

Hoyt's study of a century of Chicago land values is the model: five clear booms, and "no definite period of years between one boom and the next".

### Engine 2: living memory

**Living memory** is the share of residents who were adults in the last break. The population table already holds ages, so it costs almost nothing to track.

- **While it is high**, residents and councils accept reserves, spare capacity and tight rules. Prudence is cheap.
- **As it fades**, the same reserves are called waste. Someone reasonable proposes selling the grain store. Keeping it costs more mandate each decade.
- **When it is gone**, nobody at the table has seen a break except you.

This gives caution a price and makes each boom partly the fault of the last recovery. It also suits the player's role: you are the only one who remembers.

## What makes the aftermath worth playing

It needs new problems, not new technology.

| Source | What it does |
|---|---|
| **People are the shortage** | Labour is scarce, so workers, companies and councils bargain from strength. After the Black Death, English real wages rose for most of a century |
| **You own a ruin** | Pipes, bridges and streets for three times the people. Maintain, mothball or strip |
| **Salvage** | A real but finite source of materials, and every load comes from somewhere with a record |
| **Technology needs supply** | See below |
| **Emergency laws stay** | Nothing you passed in the break expires by itself. It is now how the region works, and somebody benefits |
| **New arrivals, old claims** | People return to land that others now live on |
| **A small Administration in a large ruin** | Your offices, staff and records may be gone, and towns have been running themselves. See [12](12-the-administration.md) |
| **A new cast** | They know the break only as a story. They judge you by the state of their street and what it is still angry about |

### Technology as supply

One rule covers decline and recovery: **a technology works only while you can get its parts and staff its upkeep.** Knowledge isn't lost. Turbines stop because nobody makes the bearings.

So technology can fall and climb again without a second tree. The climb goes in whatever order you can supply, which needn't be the order of history.

It levels off in a near-future state: cheap solar, some automation, food grown indoors. These change prices and add no mechanics.

**For v1:** new technology arrives from the Outside, so the first break stops it. The region then moves up and down within what it already had, and v1 needs no new era of buildings.

## Reading, not remembering

**Your direction:** the game shouldn't be easier because you have played it before and know what is coming.

The plan so far fails that. [02](02-structure-and-pacing.md) has good years, then a bill, then a break, and the first [difficulty model](models/squeeze-toy.mjs) starts the pressure in year 60 every time. I tested how much that gives away with [a small model](models/calendar-toy.mjs). A *veteran* knows only the calendar of past games. A *reader* knows only the signs in this one. Both are compared with a player who does the same thing every year.

| World | Veteran gains | Reader gains, clear signs | Reader gains, murky signs |
|---|---|---|---|
| **Today's plan**: pressure from about year 60 | **25%** | 30% | 27% |
| Same story, date moves | 7% | 30% | 27% |
| **No story, only causes** | **3%** | 18% | 14% |

Under today's plan, remembering is worth nearly as much as reading. Moving the date fixes most of that. Dropping the fixed story fixes nearly all of it.

**Proposed rule: you can learn the rules, but never the script.**

- **Rules stay the same.** Soft ground moves, old pipes burst, ignored people go quiet. Without that there is no skill, only luck. So I wouldn't make consequences unpredictable. I would make them depend on things you have to go and look at.
- **The story doesn't.** What comes, when, how large and whether it comes at all differs every time. A build-up may start in year 8 or year 80, and about four in ten come to nothing.
- **Good fortune is as uncertain as bad.** Bracing for a break that doesn't come should cost you the boom that did.
- **People and names are new each game.**

**The test:** give somebody who has finished three games a new region with every sign hidden. They should do no better than a beginner. Show them the signs, and they should do much better.

**What it costs.** Some regions will never reach a full break, and you have accepted that. What must still happen in every region is the climb from simple to complex. [02](02-structure-and-pacing.md#the-ramp) now gets that from the region's own growth and age, with no date attached. Survival still shows up at smaller sizes, such as one town without water.

## Keeping it from becoming a formula

Civilization VII also divides its game with crises, and it shows the traps. Players there called crises "random interruptions", said the few available "play the same every time", and called the change of age a soft reset.

1. **Nothing resets.** No transition screen, no wiped progress, no era pop-up. Everything carries over, including debts and grudges.
2. **Breaks vary in size.** Many are partial: one town, one lifeline, one bad decade. Total ones are rare.
3. **Some never arrive.** A few build up and pass, so the signs never become proof.
4. **No kind repeats back to back**, and each leaves a different inheritance. See [05](05-fates.md).
5. **The region is different each time.** The second boom happens around a dead industrial district, perhaps with the head office in a different town.

## Purpose without an ending

- **Warrant aims.** Each aftermath the warrant is redrawn, and you choose one aim from three put forward by the cast: feed ourselves, reconnect, bring back the east bank. Keeping it earns mandate.
- **The record.** Each break closes a chapter of *What Remains*, the region's own history. The book keeps growing.
- **Failure isn't the end either.** It makes the Administration smaller. Only if no office is left and no town will take you in do decades pass at speed, until some place founds a new one.

## What this demands of the simulation

- It must stay stable for 600 years without graphics, with nothing drifting to zero or infinity. Test this automatically from the first version.
- Records must compress. A neighborhood keeps its ten most important entries in full and folds the rest into a sentence.
- Every growth needs a brake and every decline needs a floor. My first version of the toy model lacked one, and people kept moving in while their incomes collapsed.

## Pushback

**This is the riskiest addition so far.** Everyone knows how to end a survival game. Few games have made the years after one interesting. Test it early: when the first prototype ends, let it keep running for twenty years and see whether you want to stop. See [07](07-prototypes-and-scope.md).
