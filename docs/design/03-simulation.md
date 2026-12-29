# 03 Simulation

## Approach

People are statistics, places and buildings are real objects, and a small number of companies are individuals. The structure follows the family of planning models that move in yearly steps with time lags and never solve for equilibrium. That suits a game: the region is always on its way somewhere, so history matters.

| Thing | How it is stored | Count at maturity |
|---|---|---|
| Land | 16 m cells: height, soil, water, contamination, owner | 2.25 million at 24 km |
| Buildings | Individual objects: use, floor area, year, condition, owner | tens of thousands |
| Neighborhoods | Population groups, rents, services, trust, record | 40 mid-game, about 120 at most |
| Named companies | Individual: sites, workforce, debt, contracts, leader | up to 60 |
| Small business | A stock per neighborhood and sector | part of the neighborhood |
| Networks | Links with capacity, age and condition | thousands |
| Individuals | Named cast only | up to a few hundred |

## Map

**24 × 24 km, continuous.** One guide gives SimCity 4's default region as 16 × 16 km. I recommend the larger size because it leaves room for farms, resources and several separate towns, and because the nuclear scenario needs distance. Prototype and ship v1 at 16 km.

At peak the region holds roughly 0.5 to 1.5 million people.

## Neighborhoods

The most important unit in the game: it carries population, politics and feeling.

- **Size:** 0.5 to 3 km² and typically 3,000 to 20,000 residents. Boundaries follow rivers, rails and main roads.
- **Birth:** forms when a settlement passes about 500 people. It takes a name from its site, founder or main employer.
- **Change:** large ones split and emptied ones merge, but the name and record survive.

**Population** is a fixed table: 4 age bands × 4 classes × up to 6 origin groups. At 120 neighborhoods that is 11,520 numbers, which is tiny. The table must stay fixed-size. Victoria 3's developers blame growing numbers of small population fragments for late-game slowdown.

**The record** is a permanent list of what happened there: founded for the mill, school opened, flood, rail yard approved over objections, 212 dead. It drives trust, the look of the place and the end report.

**Trust** (0 to 100) is how far residents believe the Administration. It moves slowly and does little in Act I. In the break it decides whether people obey a quarantine, share fuel or leave.

**Grievances** are what a neighborhood is angry about: a cause, a date, a heat and who is blamed. At most five are live at once. The same cause in neighboring places joins into a ward, town or regional issue. They decide elections and create the demand for a council. See [14](14-grievances-and-elections.md).

**Normal** is what a neighborhood has got used to, one value per lifeline. It rises in a few years and falls over a generation. Grievances heat up with the gap between today and normal. See [14](14-grievances-and-elections.md#what-people-are-used-to).

**Towns** are connected built-up areas, worked out from the map. Each is divided into wards and may have a council. See [11](11-voice-and-council.md).

**Living memory** is the share of residents who were adults in the last break. It comes from the same table: each age band also stores what share of it lived through it. It decides how willingly people pay for reserves. See [10](10-the-long-game.md).

### Moving house

Each year about 8% of households look for a new home. They choose between neighborhoods by weighted odds:

```
appeal = job access − rent burden − pollution − crime + services + ties to people like them
share  = exp(appeal / s) / sum over neighborhoods
```

Migration into the region works the same way against an "outside" option that changes with world conditions.

### Growth is fast, decline is slow

Glaeser and Gyourko found that cities grow quickly and shrink slowly, because houses go up fast and disappear slowly. A falling town therefore doesn't vanish. Prices drop, poorer households arrive, buildings decay and the pipes still cost the same. This rule makes Act II work, and few city builders have it.

**The centre can move.** Nothing marks the first town as the main one. If its employers close and its pipes are the oldest, people and jobs collect elsewhere while the buildings stay. Whether this happens often enough by itself is untested. See [12](12-the-administration.md).

## Land and ownership

What you do with all this, and who decides each part of it, is in [23](23-money-and-land.md).

Every plot has an owner: the Administration, an incorporated town, a named company, a landlord, owner-occupiers, or an institution such as a church or railway.

- **Building** happens when expected rent beats cost plus land, and permission exists. How free people are to build without a plan is a setting. See [17](17-planning-and-building.md).
- **Roads** follow the easiest way over the ground and widen with use. Land beside them is divided into lots by itself.
- **Land price** follows accessibility and expectations, so announcing a railway raises prices along the route before you buy.
- **Speculators** hold land idle when they expect more. Tax, purchase and compulsory purchase are the answers, and each has a political cost.
- **Compulsory purchase** is always possible. It costs mandate and trust, and it is written into the record.

## Companies

Named companies are few and individual, and each has a leader from the [cast system](04-governance-and-cast.md). They produce, hire, borrow, own land and sign contracts with one another.

**Outside demand.** For each export sector:

```
export share = 1 / (1 + exp( b × (our unit cost − world unit cost) ))
```

- *Our unit cost* covers wages, power, transport, tax, land and any racket premium.
- *World unit cost* falls over the campaign as rivals industrialise.
- *b* rises as shipping gets cheaper, so small cost gaps matter more each decade.

This is your "demand declines proportional to labour costs", with levers attached. The player can cut power prices, improve ports, train workers, break a racket or let the sector go.

**Leaving.** A company compares profit here with profit elsewhere, minus the cost of moving. If elsewhere wins it is truly leaving. Otherwise a threat to leave is a bluff. Both use the same dialogue.

## Markets

Eight goods: **food, fuel, materials, manufactured goods, services, labour, housing, credit.** Local resource sites (coal, ore, timber, clay, oil, farmland, fresh water) feed them.

**Proposed:** heavy goods (food, fuel, building materials) have a price in every town and are counted in tonnes on each link. Light goods have one price for the region, because hauling hardly changes it. See [23](23-money-and-land.md#why-a-business-does-well).

Prices move toward balance but stay inside a band set by trade:

```
price moves with (demand / supply), limited each month
ceiling = world price + transport cost   (any dearer here, and buyers import instead)
floor   = world price − transport cost   (any cheaper here, and sellers export instead)
```

**The band is the difference between the two genres.** While trade flows, the ceiling caps every shortage and money solves it. When links fail, the ceiling is gone and scarcity becomes local. Of the three changes at the turn, this one matters most.

Money is conserved: every payment has a payer and a receiver. Test this automatically from the first week.

## Infrastructure

- Every pipe, wire, road and bridge has an age and a condition. Median life is about 45 years.
- Renewal is funded or deferred. Deferral is free this year, and the backlog makes services dearer and failures likelier.
- New building and repairs share the same work crews, so every boom is also a delay in mending.
- Growth lays pipe. Decline doesn't remove it.
- **Every pipe, wire, road and railway has a most it can carry.** It is written on the plan, and running near it shows: weak taps uphill, dim lamps at six, wagons waiting. See [05](05-fates.md#when-one-town-runs-short).
- Closing a network is a real action with real savings, and it is politically brutal.

Per-person infrastructure cost falls as cities grow (scaling exponent about 0.85), while wages and crime rise faster than population (about 1.15). Use both as sanity checks on tuning, since the exact exponents are disputed.

## Transport

Trips are estimated between neighborhoods by jobs, distance and mode, then loaded onto roads and rails and smoothed over several months. The result is congestion and accessibility. Visible vehicles are drawn from those flows and have no destinations of their own.

## Clock

| Step | Runs |
|---|---|
| Weekly (Act III and local emergencies) | Food, fuel, water, power, sickness, order |
| Monthly | Production, prices, wages, budgets, cases, corruption |
| Yearly, spread across months | Births, ageing, moving, construction, renewal, council package |

Target: 80 years simulated without graphics in under 60 seconds, and 600 years without anything drifting to zero or infinity. Tuning is impossible if this is slow, so treat both as requirements.

## The visual promise

Players of Cities: Skylines II accused its economy of being fake, and its developers later said subsidies had "removed agency and consequences" and that the simulation wasn't "transparent enough". Three rules guard against both:

1. **What you see is derived from state.** If a street looks poor, the numbers are poor.
2. **Everything explains itself.** Any number opens to its three largest causes, each a link.
3. **We say what is abstract.** Clicking a house shows a *typical* household for that street, labelled as such.
