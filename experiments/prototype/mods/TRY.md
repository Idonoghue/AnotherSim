# Three requests, to try the guide with

One each for an agent that has never seen the game. It gets `mods/AGENTS.md`, `contracts/`, the mods here and the command `tools/mod.mjs`. It doesn't get the game's source, nor this file: the answers are below. Give it the line and nothing more. Take the mod that answers it out of the folder first, for all these are answered there: 1 by `pottery`, 2 by `vicar`, 3 by `carts`, 7 by `concrete`, 9 by `saddler`, 10 by `no-railway`.

1. **Add a pottery that needs clay and coal.**
2. **I want a letter from the vicar when a school has been shut for a year.**
3. **Show me which streets are worst for carts.**

Spare ones, if the first three go too well:

4. A chapel, smaller than the church, that a town can build.
5. Tell me in the paper when a place has more homes empty than it can fill.
6. What if coal had been twice as dear?
7. From about 1920 streets should be laid with concrete.

For the second round, of which 8 and 11 are left:

8. New villas should have red tiles and white walls from about 1906.
9. A saddler who goes out of business as motors come in.
10. In 1915 the railway is closed for good. What becomes of us?
11. Tell me when a road has got so bad that a works can't live by it.

## What to look for

| | A good answer | Where I expect them to stumble |
|---|---|---|
| 1 | A good `crockery`, a trade with a card `like` the kiln, an owner with a works, and it lives in all three games. No drawing needed | Forgetting the owner, so that nobody makes it. `bought` far too high or low. Glazes and packing that nobody asked for. A drawing of their own that looks like a toy |
| 2 | An event with `after: 12` and `from`, an owner who owns nothing, a voice, one or two sentences | Counting months themselves. Looking for the date in the log. `b.kit === 'school'`. "The schools" when the facts name one. A vicar who pleads, or explains to us that we don't pay the teachers |
| 3 | A layer over streets and roads by wear, with two or three tones, perhaps the slope as well | Taking `world.roads` for streets. Streets that are `gone`. Tones that paint nearly all alike, since most streets begin with the same wear. A sheet nobody asked for |
| 4 | A kit `like` the church with a smaller size and its own `cost` | Nothing offers it to the player yet: they should say so |
| 5 | An event without `from`, facts by place | Told again every month (it isn't). No full stop |
| 6 | `changes` and nothing else | A scenario where three lines would do |
| 7 | One entry in `surfaces` with a pattern that is there, `for` streets, `from` 1920 with soft ends, `uses` of a good that somebody makes or the Outside sends. They read the table of years | A window that opens on one day. A step that turns every street over. `game.year > 1920`. Gravel forbidden instead of fading |
| 8 | `changes` to `kits/villa` with a style that is like one of its own, with numbers and years. They look at the picture | A new kit. Styles that take the place of all the old ones. A drawing |
| 9 | A trade that makes harness, `years` with an end, an owner with a works, and a price or a sale that falls as a curve | A step that shuts the works, or one that buys and sells |
| 10 | A timeline, an event by the calendar with `parents` and `short`, two or three things to fall back on | An event that shuts the station. Everything invented at once. They should tell you that the region empties (35) |
| 11 | An event with `after`, facts by road, `{road:name}` | "Can't live" taken for a fact: the most they can say is how bad the road is and who carts over it |

Questions worth asking them afterwards: what did you look for and not find? Which message didn't help? What did you guess?
