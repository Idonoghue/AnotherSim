# 23 Money and land

The economy, and how it ties into governing. **Proposed** throughout, 28 December 2026. The formulas for companies and prices stay in [03](03-simulation.md).

## In short

- **Money comes in, goes round and leaks out.** That is the whole economy in one picture.
- **Wherever it turns a corner, somebody with a name decides.** That is how it joins the governing.
- **Goods decide which businesses live.** Coal, food and brick have to be hauled, so every town has its own prices and its own reasons to do well.
- **Land is where you get paid.** You can't make the world buy steel. You can make a field worth ten times as much by running a tram past it. Who keeps that gain is the best question in the game.
- **The bustle is the money, seen from above.**

## Once round the town

A mill sells cloth to the Outside. That pays wages. Wages pay rent and fill shops. Rent makes land dear. Dear land can be borrowed against, and the loan pays builders, who also earn wages. Some of it goes out again as profit, interest and bought-in goods.

| Corner | Who decides | What you can do | What it looks like |
|---|---|---|---|
| **Money comes in** | A company leader, and buyers you never meet | Court them, or let them go | Smoke, full wagons leaving |
| **Wages** | The company, and whoever speaks for its workers | Take a side, or be seen not to | The shift crowd at six o'clock. No crowd, no shift |
| **Shops** | Hundreds of small owners | Send the tram down their street, or not | Awnings, lit windows, Saturdays |
| **Rent and land** | Whoever owns the ground | Build, buy early, tax it, cap it | Scaffolds. Washing lines when three families share a floor |
| **Loans** | A bank, local or from Outside | Borrow, guarantee, refuse | Pegged-out lots with no houses |
| **Rates and works** | You or the council, [by charter](11-voice-and-council.md#the-charter) | Set, spend, choose who gets the contract | Your crews, your trenches |
| **Money leaks out** | Owners and lenders who live elsewhere | Decide who may own what | Nothing. That is the trouble with it |

A town grows when more stays than leaks. One new factory job is worth roughly one or two more in shops and services. Economists argue over which.

## Why a business does well

**No company ever rolls dice on its own results.** What it earns is a sum, and every part of the sum comes from somewhere:

> what it sells for here − materials delivered − wages − keeping up the works − rates and interest

| Part | Comes from | Who can move it |
|---|---|---|
| **What it sells for here** | Local customers, rivals, the price Outside less the cost of getting there | You, by letting a rival in or opening a line |
| **Materials delivered** | The price at the pit or farm, plus the haul | Works, with a road, a spur or a toll |
| **Wages** | How many hands live near enough, and what bread and rent cost them | Planning, by letting houses be built |
| **How good the works is** | When it was last refitted | Its owner, who may prefer the money |
| **What it digs** | A seam that gets deeper each year | Nobody |
| **Rates and interest** | The council, you, the bank | All three |

So a closure always has a story you can trace: *the seam got deep, coal went up, and the brickworks that burned it couldn't pay.* Leaders [bluff](04-governance-and-cast.md#business-leaders) about these numbers, which only works if the numbers are real.

**Chance is allowed in three places:** the weather, the world Outside, and what a person decides. Never on the result itself.

### Tonnes, not wagons

Each town has its own price for each heavy good. **Goods go to the next town when the gap in price beats the cost of the haul**, up to what the line can carry. We count tonnes a month on each link. The wagons you see are drawn from that count, and nobody tracks where one is going. Railroad Tycoon 3 built its whole economy on this idea.

### What a model says

[Another small model](models/goods-toy.mjs): ten towns, eight goods, about forty companies, sixty years.

| | Companies that closed |
|---|---|
| Harvests and world prices jump about | 36 |
| **Nothing random outside: steady weather, steady world** | **34** |
| One price for the whole region, nothing hauled | 7 |

- **Business fortunes don't need noise.** Take the shocks away and nearly as many close, for mixed reasons: a bad idea from the start (34%), old works (18%), a new rival (15%), lost customers (10%), dearer materials (9%).
- **Distance does the work.** With one price everywhere, most of that churn goes, and so does the reason for a town to be where it is.
- **Only heavy goods need local prices.** Coal cost about seven times more in the dearest town than the cheapest, and brick nearly five. Cloth differed by 1%. So track food, fuel and building materials town by town, and give light goods one price. That is the simplification worth having.
- **A railway makes enemies.** One new line left 15% of companies clearly better off and 4% clearly worse. Among brickworks, as many lost as gained, probably because some had lived off being hard to reach.
- **Good managers hardly mattered.** Making every one equally able changed almost nothing. So a leader shouldn't be a percentage bonus. They should matter by what they choose: refit or pay out, expand or sit tight, borrow or not.

*Don't lean on the numbers.* Profits in the model are too fat, the region shrinks when it should grow, and I guessed every constant. The first three findings held when I halved and doubled the cost of carting and doubled fixed costs.

## Your lever: land

*An earlier draft called land the engine. It isn't. Trade is the engine; land is where its value ends up, and the part an Administration can reach.* Land that rises with no trade under it is a bubble.

Every road, main, school and tram makes some land more valuable. **You pay for the works. Who gets the gain?**

| Choice | You get | The catch |
|---|---|---|
| **Sell the land first** | Cash today | Somebody else has the next fifty years |
| **Lease it** | Rent, and a say when the lease ends | Slower. In 1962 you must decide about everyone living there |
| **Buy before you build** | Most of the gain | Needs money early, and secrecy |
| **A special rate along the route** | A fair share | Those who pay it have a name for it, and for you |
| **Let the owners have it** | Fast building, grateful friends | Your bond is still due |

This is real. Henry Huntington's Los Angeles trams rarely made money on passengers. The land beside them made his fortune. Hong Kong's railway works the other way round: it buys sites at the price before the line and keeps much of the rise.

It suits an Administration better than taxing or trading, it puts Planning and Finance in the same argument, and you can watch it happen.

### Secrets have a price

A tram route is worth a fortune to whoever hears about it early, and [the file crosses four desks](17-planning-and-building.md#every-plan-goes-round-the-cabinet). **So a leak shows on the map before anybody confesses.** Land on Mill Street went up in March. You announced it in June. Who had the file in February?

Corruption then needs no event deck. It lives at three corners: who knew the route, who got the contract, and who was given the monopoly.

## Who owns it

Production decides how much there is. **Ownership decides who has a say.** The same mill behaves differently in different hands:

| Owner | On a bad day | In politics |
|---|---|---|
| **A local family** | Hangs on too long, then begs | Sits on the council, or picks who does. Goes to funerals |
| **A company from Outside** | Closes by telegram | Never seen. Sends a manager with no power to promise anything |
| **You** | Can't close it. Loses money quietly | Every wage dispute is with you |
| **The town** | Keeps it open until the council changes | Jobs for cousins, or the best-run waterworks in the region |
| **Many small owners** | A few fail each year | Loud, divided, and against every rate |

Large firms with several plants are less likely to close one overall, because their plants are stronger. Compare like with like, and they close it more readily. That is the choice you face: the bigger, better mill is also the one that leaves.

## What a town lives on makes its council

This is the tightest link, and it needs no new system. Council members come from their wards, and wards are made of how people earn and what they own.

| The town lives on | So its council tends to | What breaks it |
|---|---|---|
| **One mill** | Say what the mill says, until a strike | One telegram |
| **A port** | Be split: many trades, casual work, new arrivals | Trade stops |
| **Farms and a market** | Watch prices and hate debt | Two bad harvests |
| **A mine** | Want everything now | The seam runs out, and everyone knows roughly when |
| **Offices, yours among them** | Defend its budget | You move the head office |
| **People who work elsewhere** | Want quiet, low rates and nothing built | The tram fare |

So you choose a region's politics when you choose what to let in. Nobody tells you that in 1904.

## A boom is not a good year

**In a good year wages rise. In a boom, land rises faster than wages.** You can see it: pegged lots, half-built rows, lodgers in the attic, a new bank. Everybody is pleased with you.

[A small model](models/money-toy.mjs) of one town asks whether that happens by itself when the outside world is steady:

| | Land crashes in 120 years | Dearest land against cheapest |
|---|---|---|
| Nobody lends against land | 0.9 | 1.4 times |
| Easy loans | 2.9 | 4.2 times |

- **Yes, booms come from inside.** Nothing outside has to go wrong.
- **Forbidding loans isn't the answer.** Fewer homes get built, the town turns dear, and a mill owned from Outside then closed about three times in 120 years. With easy loans it closed about once.
- **The mill itself was a cheat.** Here it closed on a roll of the dice when the town got dear. The goods model above is how it should work.
- **Who owns the mill mattered most.** With a local owner who hangs on, the town's worst fall was 10%. With an absent one it was 22%. I assumed the hanging on, so take that as a consequence, not a discovery.
- **A flaw:** crashes came about 14 years apart. A returning player would learn that. Real triggers have to break the rhythm: a route announced, a bank that fails, a harvest.

## What you actually decide

Six decisions, each with a person on the other side:

1. **On what terms do they come?** Sell or lease the land, and who pays for the spur.
2. **Who keeps the gain** from the next tram?
3. **Who runs it?** You, the town, or a company with a thirty-year monopoly.
4. **Whose money do we borrow?** Local savers forgive you slowly. Lenders from Outside send [a receiver](stories/3-the-receiver.md).
5. **Keep them or let them go**, when you [can't tell a bluff](04-governance-and-cast.md#business-leaders).
6. **What else could this town live on?** The dull question nobody asks in a boom.

| Desk | Its corner |
|---|---|
| **Economic Development** | Terms, bluffs, the second employer |
| **Planning** | Which land gets dear, and who knows first |
| **Finance** | Who lends, who pays, what is due |
| **Works** | Contracts |
| **Order** | Strikes, rackets, evictions |

## Watching it

You said a good city sim pulls you through by its bustle: building, knocking down, numbers answering what you just did, thinking about what comes next. I had missed that, and it changes how I see the gap. **We don't need a new five-minute loop. We need the money to be visible.**

1. **Everything that moves is a flow.** Smoke is output, crowds are wages, scaffolds are loans, lit shops are spending. If it moves, it is true.
2. **There is plenty to watch.** At six minutes a year, a region that reaches 60,000 people by year 20 finishes about 110 homes every real minute. One growing neighborhood finishes about 25.
3. **"Since".** Click anything you did and see what has moved since: *Tram, 1908. Rent up 14%. Shops from 2 to 9. Two rows pulled down for flats.* It answers "did that work?" and suggests what to try next.
4. **Quiet is the alarm.** In a slump the scaffolds go first, then the crowd, then the lamps. No warning sign is as strong as a street that has stopped moving.

## Small enough to run

Per town: people, homes, jobs by owner, wages, rent, land price, loans, rates. Per link: how much it can carry. Per town and heavy good: a price, a stock, and tonnes in and out. The goods model takes about a twentieth of a second for sixty years, so the computer isn't the limit. **Keeping it readable is.** Victoria 3 gave every state its own prices, and its developers later rebuilt trade because the result was fiddly.

## What could go wrong

- **It turns into a spreadsheet.** If a decision has no person and no street in it, leave it out.
- **Buying early always wins.** Secrecy has to fail sometimes, and land bought for a line that never comes has to hurt.
- **Land is all you think about.** Trade has to matter just as much, and it isn't yours.
- **Nobody can follow it.** You should never read a table of tonnes. You click a shut works and get three causes, each a link.
- **Neither model has any politics in it.** The [playthrough](25-ten-years-by-hand.md#what-it-found) did. Coal's price per town drove more of its decisions than land did, and its land prices boomed three times with nothing behind them, so that part needs rebuilding. The player found rents and land "completely opaque and random" and ignored them. **Until a price can say why it moved, land isn't a lever.** What did hold them was keeping the big employers open.
