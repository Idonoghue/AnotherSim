# 07 Prototypes and scope

This is a hobby project built by agents, so there are no dates or staffing here, only order and stopping points. **Nothing is being built yet.** The design is still in broad strokes.

## Before any code

Three cheap tests, in this order:

1. **Stories.** Done: five of them, listed in [18](18-what-the-stories-show.md). The largest gap from the first, city building, now has [its own doc](17-planning-and-building.md). The largest from the rest is what a very small Administration does all day.
2. **Three hands.** Three imagined Planning directors draw the same hill in several patterns. Can you tell who drew which? Built, with results in [19](19-planning-experiment.md). Your own score is still missing.
3. **Ten years by hand.** Proposed, in place of a list of ten decisions. You play the Administration in the thread, and I run everyone else. It aims at the [biggest gaps](22-biggest-gaps.md): what you do on the map, and what pulls you on. The rules are in [25](25-ten-years-by-hand.md).

## What is scarce

Code is cheap. **Your judgement of whether it is fun is not**, and nothing else can supply it.

| Agents can settle alone | Only you can settle |
|---|---|
| Money is conserved, nothing drifts to infinity, the same seed gives the same region | Whether giving up a neighborhood hurts |
| 80 years run in under 60 seconds | Whether a director feels like a person |
| Every number can list its causes | Whether you guessed where it was going |
| A building kit renders without holes | Whether the street looks right |

So every step ends in something you can play in a browser in under an hour, and nothing gets built on top of a step you haven't played.

The danger of cheap code is breadth: fifteen finished systems and no fun. Keep one slice in progress at a time.

## Build outward from the break

The usual order is roads, zones, buildings, then "late game later". Do the opposite. Start at the riskiest hour and grow in both directions.

| # | Slice | Question | Continue if | Rethink if |
|---|---|---|---|---|
| 1 | **The break.** Grey boxes, a ready-made region of 12 neighborhoods, 8 characters, one Long Winter, about 45 minutes | Is choosing what to give up engaging? | You want another go the next day, and can name two neighborhoods from memory | It feels like filling in a spreadsheet |
| 2 | **The aftermath.** Slice 1 keeps running for 20 years, once with the head office intact and once with it gone | Is there a game after the ending? Is rebuilding from the edge a direction? | You keep playing past the point you meant to stop | You are waiting for the next disaster |
| 3 | **One town.** The same town under four different councils, then one election you try to influence. Then the same town with a sham council | Can you read a council and guess what it will do? Do you want to interfere, and hesitate? | You predict better than chance after an hour, and the four towns feel different | Councils feel alike, or one kind of election is plainly best |
| 4 | **The bill.** The 20 years before the break, with cases, directors and petitions | Do you notice who decides for you? | You blame or defend a director by name | You click through the log |
| 5 | **The good years.** Growth from an empty map, once with briefs only and once by marking areas | Is it a good city builder before anything goes wrong? Do you want to nudge the plans you are shown? And can you tell where it is heading? | You play on, and guess the arc wrongly | You are bored, you only click approve, or you guess right |
| 6 | **The look.** One street, one kit, every state from new to ruined | Does it hold up beside SimCity 4? | You'd believe it was hand-made | It looks like noise |

Slice 1 decides the project. If it isn't engaging in grey boxes, no art will fix it. The honest fallback is a governance-focused region builder without the break.

Slice 6 can run beside the others because it shares no code with them.

**A problem with testing on yourself:** you know the secret. For slice 5, find two or three people who haven't read these docs and ask them after an hour what they think the game is about.

## How to build it

- **Simulation core first, separate from any display.** It runs from the command line, takes a seed and prints results. Every slice is a thin view on the same core.
- **TypeScript in the browser for slices 1 to 5.** Agents can run it, test it and look at it without an editor, and you can open it with a link. This is my recommendation, and it is cheap to revisit.
- **Pick the final engine after slice 5.** The core moves or gets ported. Until the game is fun, the engine doesn't matter.
- **Causes from the first line.** Every change to a number records what caused it. Adding this later means rewriting everything.
- **Automatic checks on every change:** conservation of money and people, 600-year stability, same seed same result, and time per simulated year.

## Version 1

Cut hard, because you said you would rather reach fun early.

| In | Later |
|---|---|
| 1900 start, first break, aftermath and onward | 1850, 1950 and 2000 starts |
| 16 km map, one generator | 24 km map, more terrain types, editor |
| 6 departments, 4 company leaders, and every council member as a full character: about 25 people | 10 departments and as many towns as the player builds |
| Two fates: Long Winter, then Pandemic | Fracture, Exchange, Long Summer, Quiet End |
| Up to 3 councils of 3 to 5 seats, by choice | Larger councils, mergers and annexation |
| Free, managed and sham elections, with four levers | Every lever in [14](14-grievances-and-elections.md) |
| Grievances | |
| Offices with staff, records and reach; a head office that can move | A start where the centre has already gone |
| 12 building kits, 15 landmarks | 36 kits, 40 landmarks |
| Road and rail corridors | Trams, junction design |
| Self-settling land and roads; grid, curvilinear and organic patterns; briefs, areas and hand-drawn streets | Superblock, dendritic and other patterns |
| Decisions as paper files with clipped notes | Files that split and merge |
| A short hand of cards, if slice 4 wants them | Full card set |

Two consequences to accept. With one era of kits, new buildings stop looking newer after about 1930. And with six departments, Health is one of the six because the Pandemic needs it; the others are Chief of Staff, Finance, Planning, Works with Utilities, and Order.

**Don't cut** delegation, the neighborhood record, explanations, contraction or the aftermath. Without those it is a different game.

## Risks

| Risk | Likelihood | Damage | Response |
|---|---|---|---|
| Contraction isn't fun | Medium | Fatal | Slice 1 before anything else |
| The aftermath is dull | Medium to high | High | Slice 2 straight after it |
| Agents build breadth instead of fun | High | High | One slice at a time, each played before the next |
| Without a visible ladder, players think there is nothing more | Medium | High | Act I has its own goals, directors keep proposing, first scare within 90 minutes |
| The council becomes a toll again | Low, now that councils do other things | High | Slice 3 starts with no voting at all |
| Councils do so much that the player watches | Medium | High | Sharing power costs control; tune it in slice 3 |
| Councils all feel alike | Medium | High | Jobs held by one person, never averages |
| Free elections are plainly best | Medium | High | Ruling alone keeps every power; compare in slice 3 and not before |
| Refusing a council is only a delay, or plainly best | Medium | High | Replay slice 3 with no council |
| Losing records feels like a broken game | Medium | Medium | Slice 2 with the head office gone |
| The simulation is right but unreadable | High | High | Causes attached to every number |
| Long runs drift or explode | High | Medium | 600-year automatic runs |
| The arc needs endless tuning | Medium | High | Fast headless runs across many seeds |
| Automatic planning leaves the player nothing to do, as in Urban Empire | Medium | High | You place the bones; plans have authors; slice 5 watches for people who only approve |
| Generated streets look wrong, or read as bugs | Medium to high | High | The [picture test](19-planning-experiment.md) ran on 12 random sites with no crashes and one thin plan; every flaw has a name on it |
| Generated buildings lack taste | Medium | Medium | Contact sheets for you to judge, few kits |
| Depicting exclusion badly | Medium | High | Mechanisms and consequences, and outside readers before any release |

## If it is ever released

- One honest hint is enough: *"The good years are real, and they do not last."*
- Early Access suits it badly, because the arc is the point.
