# 01 Vision

## Statement

A region builder about the whole life of a place, including its collapse and what grows afterwards.

## The player

You are **the Administration**: an abstract public body with no face, no name and no explanation. It owns trunk infrastructure, issues bonds, collects tolls and rates, and appoints its own directors. It never appoints council members; it can only influence who gets elected, or stage a sham. The model is the mid-century American public authority, best known from Robert Moses. Its warrant comes up for renewal and creditors can take it over, so you are powerful but answerable.

**It lives in real buildings.** Each department has an office that holds its staff, its records and its reach. Lose the offices and those capabilities degrade or reset. The game goes on, with a smaller Administration that may have to rebuild itself from the edge of the region. This has its own doc: [12](12-the-administration.md).

There is no mayor, because you already do that job. Towns can have elected councils if you let them.

**What else was considered**

| Option | Why not |
|---|---|
| **Undying Commissioner** (draft 3) | Asks the player to accept an oddity, and one lost building ended the game |
| **Line of successors** | Resets everything every 25 years |
| **Colony ship AI** | A stranded colony announces a survival game, has no imports to lose, and gives up the 1900 look |

The colony ship's best idea survives: something that outlasts everybody, sits on the map and can be damaged.

## Setting

As close to a vacuum as SimCity 4: no country, no flag, no lore.

There is only **the Outside**, reached where rails, roads, wires and water leave the map. It is never named. Five things come through:

| Through the connection | In good years | When it breaks |
|---|---|---|
| **Goods and prices** | Buys and sells anything | Stops, or trickles |
| **People** | Arrive and leave | Arrive in crowds, or not at all |
| **Credit** | Lends against the Administration's warrant | Closes |
| **Technology** | New things appear for sale | No parts |
| **Letters** | Occasional terms, grants and requests | Stop |

The letters are signed by an office, not a country. Is that a government, a creditor or a head company? Nobody in the region agrees, and nothing depends on it for decades. Then the letters stop, and the region becomes independent without anyone deciding it.

### Keeping national matters out

You don't want armies, currency and foreign policy. Other games show that independence doesn't force them on you. **Diplomacy appears when there are several outside powers to play against each other.** With one, there is only a relationship.

| Game | Status | Foreign policy | Army | Currency |
|---|---|---|---|---|
| **Tropico 6**, colonial era | Governor under a mandate from the Crown that runs out | One spokesman with tasks. Pleasing them extends the mandate | Military buildings | None in the manual |
| **Tropico 6**, later | Independent | One standing per power. It sets trade offers; favouring one annoys its rivals | Military buildings set to defend or attack | Cash and a private account, nothing more |
| **Workers & Resources** | A republic between two blocs | None found. Each bloc is a border that buys and sells | None found | Two, used only for foreign trade |
| **SimCity 4** | Undefined | Deals with neighbouring cities for power, water and rubbish | None | None |

So Tropico is a sovereign state whose foreign policy is really *patrons with moods*. We need one patron.

**The rule: the region has police, not an army; money, not a currency; an Outside, not neighbours.**

| National matter | Here |
|---|---|
| Foreign policy | One **standing** with the Outside, moved by debts paid and requests answered. It sets your credit limit, price margin and grants |
| Army | None. In the break, the police director can raise a guard from residents, and that is a loyalty question |
| Currency | One invented symbol that always works. Scrip in the break is a form of rationing |
| War | Happens elsewhere. It arrives as prices, orders, refugees or silence |
| Borders | Links that are open, dear or shut |

This leaves "independent or not" undefined, and nothing in the simulation has to know.

**What must still be fixed**

- **Dates:** a plain year number. No real events, wars or people.
- **Names:** drawn from a wide mixed pool. Neighborhoods are named for their site, founder or employer.
- **Exclusion:** follows class and arrival wave, such as people from upriver or people who came after the flood. It avoids copying a real group, but the mechanisms are real ones and the design shouldn't pretend otherwise.

## Pillars

Use these to settle arguments. If a feature serves none of them, cut it.

| Pillar | Meaning | Test |
|---|---|---|
| **Margin hides everything** | Early ease comes from spare capacity, not from a simpler simulation | Could a year-5 mistake and a year-70 mistake follow the same rules with different consequences? |
| **People run it for you** | Every system has a named person in charge | If the player ignores this system, who decides, and how might they get it wrong? |
| **Places remember** | Neighborhoods keep a permanent record | Will this action still be visible on the map 40 years later? |
| **Always explainable** | Every number can name its three biggest causes | Can a player who lost point to three moments they saw it coming? |

## Audience

- **First:** SimCity 4 and Cities: Skylines players who have finished building and want consequences.
- **Second:** Shadow Empire, Victoria 3 and Frostpunk players who like systems and people.
- **Not served by the main campaign:** players who only want to build in peace. They get Long Peace, a sandbox with outside pressure switched off. It is cheap, because it is the same simulation with one curve set flat.

## Tone

Calm, civic and slightly dry. The interface speaks like good official correspondence. It never jokes about casualties and never announces doom. SimCity 4's cheerfulness is right for Act I, and the contrast with later acts comes from the same voice reporting worse things.

## What the game is not

- **Not a traffic game.** You place corridors and capacity, not junctions.
- **Not a drawing exercise.** You can draw every street, and you never have to. See [17](17-planning-and-building.md).
- **Not a production-chain game.** Eight traded goods, no recipes.
- **Not a 4X.** Everything beyond the map is one unnamed Outside, not rivals to conquer.
- **Not a life simulator.** There are no tracked individuals outside the named cast.
- **Not a history lesson.** Dates and technology are roughly right; events are not scripted.

## Borrowed, and what is left behind

| Game | Take | Leave |
|---|---|---|
| SimCity 4 | Region view, dense detail, wealth and desirability, zoning feel | Separate city tiles, invisible demand caps |
| Shadow Empire | Relations that affect work quality, subordinates who decide for you, a scarce political currency | Interface sprawl, unlimited card piles, factions by quota |
| Frostpunk | Laws that solve today and stain tomorrow, stocks counted in days | Scripted scenario timing |
| Urban Empire | The tension of a close vote | Voting on everything, and a complete forecast |
| Tropico | Patrons with moods in place of foreign policy; elections you may refuse | Factions that are always the same ones |
| Victoria 3 | Population as groups with interests | Open-ended population fragments, which its developers blame for late-game slowdown |
| Oxygen Not Included | A slow problem that starts early and matters late | Physics as the subject |
