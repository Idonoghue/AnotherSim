# The newspaper, the post beside it, and telegrams

Once a quarter, in January, April, July and October, The Marrable Advertiser comes with the post and tells of the three months since the last one. Beside it lies what wants an answer. What can't wait comes by telegram, in any month; nothing else stops the clock in between.

**How often is one number:** `every` in `packs/base-1904/gazettes.mjs`. 1 is every month. A mod says `"changes": { "gazettes/advertiser": { "every": 1 } }`. Everybody who has to reckon with it asks `core/press.mjs`, so nothing else has to be changed.

**To read it without a screen:** `node tools/paper.mjs --seed 2 --years 20` prints every issue. `--only heads` for the headlines, `--left ask|run|hand` for how much is left to the departments, `--ill` for a region that somebody ruins, `--from 100 --to 120`. **To look at it:** `PICTURES=1 node page/test-news.mjs`. **To check it:** `node tools/test.mjs news newspaper`.

## Where it is

| | |
|---|---|
| `packs/base-1904/gazettes.mjs`, `core/press.mjs` | How many months lie between two issues, and when the next one comes |
| `trade/gazette.mjs` | Every month, as its last step (`paper` in `sim/month.mjs`): the telegrams and the editor's temper. In a month in which the paper comes out, the issue. Only this file looks things up in the world |
| `trade/press/mood.mjs` | The editor's temper, and how people fare, from the books |
| `trade/press/rules.mjs` | What the paper makes of each line in `econ.news`: a matter with its facts and its weight |
| `trade/press/standing.mjs` | What is so all the time, for a dull month; what readers write about; what is advertised; rumours |
| `trade/press/wires.mjs` | The telegrams. `MAJOR` is the whole list |
| `trade/press/say.mjs` | Chooses a wording and remembers it |
| `packs/base-1904/paper/` | The words. `temper.mjs`: the same news when the editor is angry or glad |
| `page/news/` | What is seen: `sheet.mjs` the paper and its columns, `answer.mjs` what lies beside it, `index.mjs` when it opens, `way.mjs` where a story leads, `stocks.mjs` the newsprint |

It is made in the month and not by the page, because it is part of the record: the same seed prints the same paper whoever plays it, a replay has it too, and an issue of three years ago still says what it said. The rules don't know it: it hangs on the post (`post.paper`), as the letters do. A month that is run without the post has none, and the economy is the same to the last bit with or without it (`tools/paper-check.mjs` holds them together).

## How an issue is made

1. Every line in the news since the last issue becomes a matter, or a note for us alone, or nothing. To these come the public works that are new or late, and rumours. Each matter is read as things stood in its own month (`c.ago`), and has that month printed with it: *Holm Weir, February.*
2. What follows on one another is told once, as it stands now (`inTurn`): a mill that went on short time in January and came off it in March is at work again *after the lean spell that began in January*. Rates that went up and down are told from where they were to where they are.
3. The weightiest is the lead. From 60 it goes across two columns, from 26 it has its stacked headlines, under that it is modest. What was told of in the last eight months weighs less, and so does what is some months old. An angry editor puts bad news before good, and a glad one the other way about, by up to a quarter of its weight (`weighed`).
4. If nothing weighs 26, something that is so all the time may lead in its place: the worst road, houses empty or full, what we owe, what goes out by the train, a works a year shut. Each at most once in a year and a half for the same place. An issue of three months has three pieces at least.
5. The rest: pieces with a heading, then small news by place and month, then nothing. There is room for 1.7 times as much as in an issue of one month (`room`), and what weighs 10 or more is never left out.
6. The boxes: public works, what the offices did and why, prices against those of the last issue, letters, advertisements.

**The editor** has a temper (`econ.press.mood`, -1 to 1), and it follows how people fare. Every month `fortune()` in `trade/press/mood.mjs` adds that up from the books: how many are out of work, houses empty or families sharing, hands lost and found at the works in two years, people come or gone in one, the rates against elsewhere and against two years ago, the roads, wages against elsewhere, dates that were not kept, wages not paid. The temper goes 8 per cent of the way there each month, so it turns over a year or two and never in a day. A game begins with the temper that its country warrants: ours begins in none, and a region that is going down has an angry paper from the first issue. What was done lately (the `mood` of a matter) pushes it besides, and wears off.

| | | |
|---|---|---|
| **glad** | above 0.5 | Proud of the place and generous. Is pleased as well |
| **pleased** | above 0.2 | Gives credit, a little grudgingly |
| | between | The editor of most of the tables |
| **cross** | below -0.2 | Something is wrong, and is said |
| **angry** | below -0.5 | No longer reasons with the Offices but accuses them. Is cross as well |

It is heard in the whole paper: what leads, the headlines and the views, a leading article that counts up what is wrong or right (`grievances`, `blessings`, every third issue), the letters (three in an angry paper, and no thanks among them), how the Administration is called (`called`), rumours that are only told of an Administration nobody trusts. The advertisements go by how people fare and not by the temper, for a grocer has no opinion (`lean`, `fat`): passages to Canada and ready money for clocks, or pianos and hands wanted. To hear the difference: `node tools/paper.mjs --seed 2 --years 8` and the same with `--ill`.

**What was promised.** The month by which a public work should be done is written down when it is first printed (`econ.press.promised`). If it isn't done by then the paper says so, once, with the month it was told. When a road is finished it says whether that was in time.

## Adding to it

- **A wording:** under `say` in a mod's `words/en.json`: `"paper.road-mud.head": [{ "say": "...", "if": "again" }]`. It is added to ours. `years` and `timeline` work as for any other wording. What the parts are called is at the head of `packs/base-1904/paper/index.mjs`.
- **An event of a mod** is printed as the mod tells it. With `urgent: true` it comes by telegram as well, in the words of `wire.<its key>` if there are any. What an owner writes (`from`) is a note to us, and not in the paper.
- **A new sort of news in the rules:** a line in `RULES`, and its words. A line that nobody knows is printed as it stands, so nothing is lost.
- **New lines go at the end of a list.** A saved game remembers by their place which were used.

## On the page

- At Slow and Play it opens on the first Monday of its month, unless somebody is building, writing or has a sheet open; then it waits until they have done. At Fast it only lands. The box on the paper itself turns that off; it is kept in the browser, not in the game.
- **What is told of a place leads there, and the paper stays.** It moves to the left, in two columns on one long sheet that scrolls, and the map or the picture goes to the place in the part left free (`cover` of the camera; `way.mjs`). The next story leads on from there and nothing else moves; the one that is shown is marked in blue. *Full page* or J makes it whole again, at that story; *Close* or Esc puts it away. The sheet of details opens at the right by itself where there is room for it (from about 1400 pixels). Where there isn't, the place is only marked, and its details open when it is pressed.
- A sheet of its own that is opened from the paper, such as a letter, puts it aside, and it comes back as it was when that sheet is closed. Setting the clock going is the end of it. `page/pace.mjs` counts who holds the clock, so that it goes on only when the last of them is put away.
- **Nothing that waits for an answer is missed.** Proposals, letters and firms that ask for ground wait at least until the next issue (`beside()` in `core/press.mjs`), so each lies beside the paper once. Beside it lies all that waits on the day one looks, also what has come since it was printed; the folded paper counts it.
- **Everything happens when the month turns**, for the rules know no days. So a telegram comes on the 1st, and the paper, dated the first Monday, up to six days later.
- The print is inked by a worker like every other sheet (`page/paper/gather.mjs`). Two things follow: a word may not be broken over two lines, and nothing may turn while it is being measured, so the paper comes in straight.

## What to know

- There is no fire and no flood in the base game yet. They will come by wire as soon as an event has `urgent`.
- An issue is about 3.5 KB. Twenty years are 300 KB of a save of four megabytes.
- A piece about somebody at the Offices has their picture (`story.person`, `.newspaper .face`): `halftone(person, 'print')` of `page/portraits/`, black dots on our own paper. It is asked for in `story()` of `page/news/sheet.mjs`.
- Names of heads are printed without Mr or Miss: the record doesn't say.
