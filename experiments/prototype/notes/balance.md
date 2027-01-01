# The balance

What keeps the economy from being won by sitting still, and how to measure it. Written 1 January 2027, with the numbers it had then. Rules: no caps, nothing that is for our own works alone, and nothing that looks at how the player is doing.

## Measuring

```
node tools/unattended.mjs --table --seeds 1,2,3,4 --years 30 --jobs 4      games with heads of eight kinds, and how far they lie apart
node tools/unattended.mjs --table --levers --years 10 --jobs 4             one thing altered in a region that nobody runs
node sim/players.mjs 1,3                                                   scripted players, ten years
```

- A game of thirty years takes about a minute of one core. `--json > a.json` keeps the figures, `--table --from a.json` shows them again.
- **Four seeds at least**, and then four others. One works that shuts is a fifth of a region, and a seed differs from the next by more than most changes do.
- Measure a copy of the folder if you go on working meanwhile: every game is a process that loads the code when it begins.

## What costs what

| Cause | Where | What it does |
|---|---|---|
| **Prices come back** | `trend` | Six years at a time a good drifts, then half of it is undone. What goes into it follows, six years later. So a margin is good or bad for five to ten years |
| **Much of one thing presses its price** | `deals`, `DEPTH` | £10,000 a month more of one light good than we have always sent: a tenth off. The same upwards for what is bought in. Buyers get used to it in some fifteen years |
| **A trade is learnt** | `knack`, `learn` | A new one wastes 3% at first, and after twenty years and many hands it is 4% ahead. It belongs to the region, and goes when the last works has shut |
| **Large works cost less a tonne** | `scale` | £30,000 in one works buys a sixth more than in six small ones |
| **Good trades are talked of** | `talk`, `drawn`, `trade` | Clears a works much more than 14% for years, somebody sets up beside it, from here or from Outside |
| **Rates are compared** | `above`, `dearer`, `moving` | Few come, some go, machines are moved away, firms want more for coming, owners invest less |
| **Roads are felt** | `reached` | Carting, custom from beyond the region, people who stay, rents, and where a works goes |
| **Firms can choose** | `planning-firms.mjs` | Three in four have an offer from another town, and want money towards the building |

## What to look at if it is changed

- **The first three years with nobody at it** have to stay as they are. All of these causes are nothing on the first day: they count from what the region sends, charges and has for roads in March 1904.
- What a works of ours clears: about 10% of its plant in the mean, over a lifetime from -5 to 30. Money costs 4.5 to 5.5%. At 20% in the mean everybody gets rich whatever they build; at 5% nobody should build at all.
- Able and bold must be the best there is now and then, and not every time.

## Before and after

Eight seeds, everything left to the heads. People, from the least to the most; what our works clear in a year, in the hundred of their plant; what lies in hand beyond what is promised, in months of all that we pay.

| After 20 years | Before | After |
|---|---|---|
| Nobody decides | 4,070 (3,220 to 4,800) | 3,740 (3,000 to 5,160) |
| The heads of the first day | 5,830 (4,160 to 7,110) | 4,580 (3,370 to 5,950) |
| Able | 6,080 (4,630 to 7,330) | 5,220 (3,750 to 7,360) |
| Able and bold | 6,290 (4,610 to 7,380), debts £48,000 to £77,000 | 6,080 (3,850 to 7,330), £75,000 to £192,000 |
| Poor and bold | 5,490 (4,380 to 7,030) | 4,020 (2,100 to 5,660), and all eight left somebody unpaid |
| Able and careful | 5,670 (4,170 to 6,650) | 4,010 (3,160 to 5,570), and hardly any debt |
| Works of ours | 39% | 9% |
| After 30 years: in hand | 154 months | nothing to speak of |

## What a street costs

Nothing beside the gangs. The streets of the towns wear and are laid anew (`streets()` in `sim/renewal.mjs`), and the gangs see to them as they do to the roads. A newer surface that a mod brings is paid for besides, at the price of the place: about £1,100 in 25 years for tar and concrete together.

Worn streets make carting in and out of that town dearer, once they are worse than on the first day: about 3% on all carting after five years with one gang for the whole region, and a third on a town whose streets are mud.

## What the gangs changed

Works has gangs in place of clerks (`sim/gangs.mjs`), since 1 January. £94 a month for the roads was fifteen men, and is three gangs of five. Before and after, four seeds, in the mean:

| | Before | After |
|---|---|---|
| Nobody decides: people after 3, 10, 20 years | 4,386, 4,107, 3,732 | 4,385, 4,063, 3,723 |
| The heads of the first day: after 10, 20 years | 4,520, 4,537 | 4,407, 4,533 |
| Able: after 10, 20 years | 5,084, 5,354 | 4,970, 5,664 |
| Able and bold: after 10, 20 years | 5,246, 6,237 | 5,000, 6,266 |
| Poor and bold: after 10, 20 years | 4,482, 3,608 | 4,338, 3,272 |
| Wear of the roads over 15 years, nobody and heads of the first day | 0.27, 0.22 | 0.28, 0.27 |
| Hard roads after 15 years, heads of the first day | 3.3 | 4.5 |

- **With nobody at it nothing has moved**: three gangs hold roads and streets where the money held them.
- **With heads the roads are a little worse**, because a gang that lays a road mends none meanwhile. Carting costs 3% more.
- **Roads are made more often.** What the gang does itself is paid by the roads, so a hard road costs about a sixth less to order. What it really costs is the gang.
- **A poor head is worse off than before**: their gangs are where they aren't needed, and they give them notice when money is short.
- After 30 years the kinds lie further apart than before, and four seeds don't tell that from luck.
