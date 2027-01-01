# AnotherSim design docs

Draft 15, 28 December 2026. Everything here is a proposal. Numbers are starting values to tune unless a source is cited.

**All of it is tentative, including what is marked "settled".** A real prototype can change anything, and wins over these docs when they disagree. Don't plan further ahead than the next thing to play.

## The game in one paragraph

You are the Administration of a region: four desks in a rented house, to begin with. For the first few hours it plays like a relaxed, SimCity 4-flavoured region builder: companies ask for land and rail, your department heads run what you ignore, and money fixes every shortage. Every year your decisions touch more of what you decided before. Sooner or later, and never for quite the same reason, something gives: outside demand weakens, the pipes you laid in a boom come due, or the people you appointed for convenience start to matter. If it goes far enough, money stops fixing shortages at all, and you decide which neighborhoods the region can still afford to keep. Then you live with what is left, perhaps from a small office at the edge of a ruin, and it starts to grow again.

## The design in four rules

1. **One simulation, thicker files.** The same systems run throughout, and a catastrophe may add only one mechanic. What changes is how much each decision touches, and how much spare capacity is left to hide your mistakes.
2. **Delegation is how depth stays hidden.** Anything you don't decide, a named person decides for you. Early on that is a convenience. Later it is the problem.
3. **No silhouettes.** The interface shows only what exists or what someone is asking for. It never hides a cause you could have looked up.
4. **No resting point.** The world has its own history, and the people who remember the last collapse don't live forever.

## Documents

| Doc | What it settles |
|---|---|
| [00 Critique](00-critique.md) | What is wrong with the original pitch and what I changed |
| [01 Vision](01-vision.md) | Pillars, the undefined Outside, what the game is not |
| [02 Structure and pacing](02-structure-and-pacing.md) | How complexity climbs without a script, hiding the shape, difficulty, petitions, failure |
| [03 Simulation](03-simulation.md) | Neighborhoods, companies, land, markets, infrastructure |
| [04 Governance and cast](04-governance-and-cast.md) | Cabinet, characters, loyalty, cards, corruption |
| [05 Fates](05-fates.md) | The catastrophes, and what each leaves behind |
| [06 Eras and art](06-eras-and-art.md) | History without unlocks; the procedural SC4 look |
| [07 Prototypes and scope](07-prototypes-and-scope.md) | What to build first, when to stop, what v1 leaves out |
| [08 Research](08-research.md) | Sources, and how far to trust each one |
| [09 Urban Empire](09-urban-empire.md) | Case study: what players liked and disliked about its council |
| [10 The long game](10-the-long-game.md) | The aftermath, and why the region keeps cycling |
| [11 Towns and councils](11-voice-and-council.md) | How towns form, how a council's make-up drives it, credit and blame, ruling without councils |
| [12 The Administration](12-the-administration.md) | The player's offices, what is lost with them, and rebuilding from the edge |
| [13 Votes and promises](13-votes-and-promises.md) | Forecasts, levers, promises, and the occasional vote |
| [14 Grievances and elections](14-grievances-and-elections.md) | What people are angry about, who wins elections, and how far you can interfere |
| [15 One region's story](15-one-regions-story.md) | A playthrough from 1900 to 1978, and the gaps it found. **Start here for the feel of it** |
| [16 Building generation](16-building-generation.md) | Research and a working experiment: rules, baked light, decay and night |
| [17 Planning and building](17-planning-and-building.md) | Land that settles itself, areas and patterns, what each department head does to a plan, decisions on paper |
| [18 What the stories show](18-what-the-stories-show.md) | What makes a cabinet story, and what the four new stories broke |
| [19 Planning experiment](19-planning-experiment.md) | Three planners draw the same hill: a blind test, and what it changed. **Take the test before reading** |
| [20 Planning engine](20-planning-engine.md) | **Proposed.** Shared lot lines, access, what survives an edit and what the building kits receive |
| [21 Directors in person](21-directors-in-person.md) | Why a director stays silent, how people change, and how you stay in charge of them |
| [22 The biggest gaps](22-biggest-gaps.md) | Where the planning is weakest, worst first |
| [23 Money and land](23-money-and-land.md) | **Proposed.** Money going round the region, who decides at each corner, why businesses succeed, and why land is your lever |
| [24 Trust and anger](24-trust-and-anger.md) | **Proposed.** Eleven social scores cut to two |
| [25 Ten years by hand](25-ten-years-by-hand.md) | Ten years played in the thread before any game code, and [what it found](25-ten-years-by-hand.md#what-it-found) |
| [26 Ground and walls](26-ground-and-walls.md) | **Proposed.** When a hill gets a bank, a wall or nothing, who owns the wall, and what the wall kits receive |
| [27 Rendering a district](27-rendering-a-district.md) | City size, bake costs and timings for up to twelve simultaneous fires and collapses |
| [28 Twelve collapses under a moving sun](28-orbit-disaster.md) | Continuous camera rotation, changing shadows, facade detail and frame budgets in a 14,087-building city |
| [29 Retiring debris](29-retiring-debris.md) | Removing zero-size pieces from camera and shadow draws, paired image checks and the remaining cost of 60 fps |
| [30 Baked against live](30-baked-against-live.md) | One planned town through both renderers: what live rendering loses, why, and what each costs |
| [31 What can be made in 1900](31-goods-1900.md) | **Proposed.** 56 goods, 37 kinds of works, checked against the 1900 census and against the playthrough. Drawn as a web that changes with the years and with Outside |
| [32 Shops, inns and savings](32-shops-and-savings.md) | **Proposed.** Shops that live on what people have to spend, and the local money pool. Three in four playthrough jobs had nobody paying them |
| [33 Rearchitecture](33-rearchitecture.md) | **Proposed.** Parts, contracts, modding, a web demo and a desktop version from one code base, and the order to get there |
| [34 Modding](34-modding.md) | What a mod can be, shown on three that exist, and eight decisions to look at |
| [35 Time](35-time.md) | **Direction from the user, form proposed.** Everything changes with the years, when it is renewed. Freezing the advance, and what a catastrophe does to it |
| [36 Departments](36-departments.md) | **Direction from the user, details proposed.** Four departments that can do everything the player can, by hand, on asking or by themselves |
| Stories | [2 Noted](stories/2-noted.md), [3 The receiver](stories/3-the-receiver.md), [4 Day nine](stories/4-day-nine.md), [5 One street's file](stories/5-one-streets-file.md) |

Thirteen small scripts test the main arguments: [shops-1900.mjs](models/shops-1900.mjs) for shops and savings, [offers-1904.mjs](models/offers-1904.mjs) for the offers, [goods-1900.mjs](models/goods-1900.mjs) for what can be made, [squeeze-toy.mjs](models/squeeze-toy.mjs) for budgets, [ramp-toy.mjs](models/ramp-toy.mjs) for complexity, [cycles-toy.mjs](models/cycles-toy.mjs) for the long cycle, [whipcount-toy.mjs](models/whipcount-toy.mjs) for council forecasts, [town-toy.mjs](models/town-toy.mjs) for elections and council make-up, [credit-toy.mjs](models/credit-toy.mjs) for sharing power, [money-toy.mjs](models/money-toy.mjs) for booms, [goods-toy.mjs](models/goods-toy.mjs) for why businesses succeed, [people-toy.mjs](models/people-toy.mjs) for how directors change, and [calendar-toy.mjs](models/calendar-toy.mjs) for whether memory beats attention. Run any of them with `node`.

## Decisions

| # | Question | Status |
|---|---|---|
| 1 | Secrecy | **Settled.** Hide the arc in the interface; light hints in marketing are fine |
| 2 | First start year | **Settled.** 1900 only, and trim v1 hard to reach fun early |
| 3 | Team | **Settled.** Agent-built hobby project; no schedules |
| 4 | Setting | **Settled:** fictional and undefined; no army, currency or foreign policy. **Proposed:** one unnamed Outside with a single standing; see [01](01-vision.md) |
| 5 | Ending | **Settled:** open-ended. Recurring cycles driven by the world and by living memory; see [10](10-the-long-game.md) |
| 6 | Who is the player? | **Your direction:** an abstract Administration living in real offices, which degrade or reset when lost. No mayor. **Proposed:** the details in [12](12-the-administration.md) |
| 7 | Councils | **Your direction:** optional, one per incorporated town, depending on how people settle; read as a whole, with full characters inside; elected, with levers from subtle to sham; less centralised means more able to carry blame. **Proposed:** the details in [11](11-voice-and-council.md), [13](13-votes-and-promises.md) and [14](14-grievances-and-elections.md) |
| 8 | What remembers after people die? | **Your direction:** nobody inherits grudges. No parties or associations; grievances live in neighborhoods and add up. **Proposed:** the details in [14](14-grievances-and-elections.md) |
| 9 | How is segregation and clearance handled? | **Open.** Assumed: real mechanisms, applied by class and arrival wave, with no real group named |
| 10 | Councils or cabinet? | **Settled:** councils are the heart. **Proposed:** the cabinet is the hands, and people cross between them; see [04](04-governance-and-cast.md) and [18](18-what-the-stories-show.md) |
| 11 | How does building work? | **Your direction:** automatic by default, planned or hand-drawn if you like, depending on department heads. **Proposed:** the details in [17](17-planning-and-building.md) |
| 12 | Decisions as paper files | **Your idea.** **Proposed:** the rules in [17](17-planning-and-building.md) |
| 13 | A fast climax | **Settled:** sudden changes of speed are welcome. Opening a file stops the clock |
| 14 | Streets at any angle, or SimCity 4's tiles? | **Settled:** any angle |
| 15 | What does a plan show? | **Your direction:** lots and detailed streets. No buildings, except the Administration's own. See [17](17-planning-and-building.md) |
| 16 | Who decides how a town looks? | **Your direction:** you own the look, and your own staff only fill in the blanks. A council draws its own streets only if [its charter](11-voice-and-council.md#the-charter) hands that over. **Proposed:** the levers, and [five other ways](17-planning-and-building.md#more-than-a-drawing) for a director to show character |
| 17 | Who makes the buildings? | **Settled:** building generation ([16](16-building-generation.md)) makes every structure, and odd-shaped lots come later. Planning declares lots, street widths, walls, bridges and codes |
| 18 | Are a director's strengths fixed? | **Settled:** no. They come from experience, learning speed and ceiling, trust, loyalty and ethos. **Proposed:** the details in [21](21-directors-in-person.md) |
| 19 | Should knowing earlier games help? | **Settled:** no. Skill is reading this region, not remembering the last one. See [10](10-the-long-game.md#reading-not-remembering) |
| 20 | Must every region collapse? | **Settled:** no. But complexity must always climb from an easy start. **Proposed:** it comes from the region's own growth and age; see [02](02-structure-and-pacing.md#the-ramp) |
| 21 | What troubles a well-run region? | **Settled:** success itself. People put up with less as life improves. **Proposed:** the details in [14](14-grievances-and-elections.md#what-people-are-used-to) |
| 22 | Can a rich district leave its town? | **Settled:** yes, but rare and slow. **Proposed:** the conditions in [11](11-voice-and-council.md#breaking-away) |
| 23 | What pulls you through the next five minutes? | **Your direction:** the bustle. Watching things get built and replaced, and numbers answering what you did. **Proposed:** [everything that moves is a real flow of money](23-money-and-land.md#watching-it) |
| 24 | What does the player do with the economy? | **Settled:** tie it tightly to governing, and count goods in tonnes on each road and railway, with no single shipment tracked. **Proposed:** the rest of [23](23-money-and-land.md) |
| 25 | How many social scores? | **Your direction:** far fewer. **Proposed:** two; see [24](24-trust-and-anger.md) |
| 26 | How open can the game be without a person running it? | **Settled:** no language model, no designed opening, and [nothing evens things out](02-structure-and-pacing.md#the-game-never-evens-things-out). **Proposed:** [offers you compose](25-ten-years-by-hand.md#can-a-real-game-be-this-open), and a [goods list](31-goods-1900.md) you can work things out from |
| 27 | Who acts, the player or a department? | **Your direction:** either, for every action, up to a region that runs itself, with the Chief of Staff deciding sizes and the heads choosing a new one. The head sets how well, staff how much or how fast. **Proposed:** the rest of [36](36-departments.md) |

## Terms

- **Administration**: the player. An institution with offices on the map and no face.
- **Office**: a department's building. Holds its staff, records and reach.
- **Reach**: how far from an office its orders work.
- **Centre**: wherever the head office is. It can move.
- **Town**: a connected built-up area. It may be **incorporated**, with a council.
- **Ward**: the part of a town that elects one council member.
- **Job**: money, works, or order and relief. Each is held by one member of a council.
- **Powers**: rates, ordinances, markets, land, order, works. Yours until a town incorporates.
- **Legitimacy**: how far residents believe the council is theirs. Limits the blame it can carry.
- **Trust**: what people think of you. **Standing**: what a ward thinks of its member.
- **Grievance**: what a neighborhood is angry about, since when, and who it blames.
- **Normal**: what a neighborhood has got used to. People are angry about falling below it, not about how good things are.
- **Project**: the one thing a council, director or company leader is trying to get done.
- **File**: the papers for one plan, petition or rule, with notes clipped to it. It never closes.
- **Brief**: a standing instruction to a director, such as "grow north, modest houses". It can also set the look.
- **Charter**: the file that creates a town and lists which powers it gets. **Warrant**: the Administration's own paper from the Outside.
- **See, care, say**: the three things that must all hold before a director [tells you about a problem](21-directors-in-person.md).
- **Officer**: a named person in a department, under its director. You can hand any file to any of them.
- **Hand**: a director's habits, visible wherever you left the choice to them.
- **Right of way**: the public parcel a street sits in, from lot line to lot line. **Section**: what is laid inside it.
- **Outside**: everything beyond the map edge. Never named or explained.
- **Lifeline**: one of seven things the region cannot go without: money, food, water, energy, health, shelter, order.
- **Slack**: spare capacity in a lifeline, as a share of what it can supply.
- **Mandate**: political capital. Spent on appointments, overrides and founding institutions early.
- **Petition**: a request from a company, council or neighborhood, drawn on the map as a concrete plan.
- **Package**: a council's yearly agreement on tax, borrowing and building limits.
- **Soundings**: the forecast of who will support or resist a decision.
- **Understanding**: something people assume from what you did, which costs you if you break it.
- **Your word**: how far your promises are believed.
- **The turn**: the point where the game stops being a city builder and becomes a survival game.
- **Break**: the crisis that follows the turn. **Aftermath**: the years after it.
- **Fate**: the kind of catastrophe behind a break.
- **Living memory**: the share of residents who were adults in the last break.
