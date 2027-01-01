# The newspaper, the post beside it, and telegrams

Once a month The Marrable Advertiser comes with the post. Beside it lies what wants an answer. What can't wait comes by telegram. They took the place of the pile of notices at the left of the screen.

**To read it without a screen:** `node tools/paper.mjs --seed 2 --years 20` prints every issue. `--only heads` for the headlines, `--left ask|run|hand` for how much is left to the departments, `--from 100 --to 120`. **To look at it:** `PICTURES=1 node page/test-news.mjs`. **To check it:** `node tools/test.mjs news newspaper`.

## Where it is

| | |
|---|---|
| `trade/gazette.mjs` | Makes the issue, as the last step of the month (`paper` in `sim/month.mjs`). Only this file looks things up in the world |
| `trade/press/rules.mjs` | What the paper makes of each line in `econ.news`: a matter with its facts and its weight |
| `trade/press/standing.mjs` | What is so all the time, for a dull month; what readers write about; what is advertised; rumours |
| `trade/press/wires.mjs` | The telegrams. `MAJOR` is the whole list |
| `trade/press/say.mjs` | Chooses a wording and remembers it |
| `packs/base-1904/paper/` | The words |
| `page/news/` | What is seen: `sheet.mjs` the paper and its columns, `answer.mjs` what lies beside it, `index.mjs` when it opens, `stocks.mjs` the newsprint |

It is made in the month and not by the page, because it is part of the record: the same seed prints the same paper whoever plays it, a replay has it too, and an issue of three years ago still says what it said. The rules don't know it: it hangs on the post (`post.paper`), as the letters do. A month that is run without the post has none, and the economy is the same to the last bit with or without it (`tools/paper-check.mjs` holds them together).

## How an issue is made

1. Every line that the month has left in the news becomes a matter, or a note for us alone, or nothing. To these come the public works that are new or late, and rumours.
2. The weightiest is the lead. From 60 it goes across two columns, from 26 it has its stacked headlines, under that it is modest. What was told of in the last eight months weighs less.
3. If nothing weighs 26, something that is so all the time may lead in its place: the worst road, houses empty or full, what we owe, what goes out by the train, a works a year shut. Each at most once in a year and a half for the same place.
4. The rest: up to four pieces with a heading, then small news by place, then nothing.
5. The boxes: public works, what the offices did and why, prices, now and then a letter, an advertisement or two.

**The editor** has a temper (`econ.press.mood`, -1 to 1). A finished road, a lower rate and new houses raise it; a works of ours that shuts, higher rates, a broken date and unpaid wages lower it; it fades by 6 per cent a month. Wordings with `cross` or `pleased` go by it.

**What was promised.** The month by which a public work should be done is written down when it is first printed (`econ.press.promised`). If it isn't done by then the paper says so, once, with the month it was told. When a road is finished it says whether that was in time.

## Adding to it

- **A wording:** under `say` in a mod's `words/en.json`: `"paper.road-mud.head": [{ "say": "...", "if": "again" }]`. It is added to ours. `years` and `timeline` work as for any other wording. What the parts are called is at the head of `packs/base-1904/paper/index.mjs`.
- **An event of a mod** is printed as the mod tells it. With `urgent: true` it comes by telegram as well, in the words of `wire.<its key>` if there are any. What an owner writes (`from`) is a note to us, and not in the paper.
- **A new sort of news in the rules:** a line in `RULES`, and its words. A line that nobody knows is printed as it stands, so nothing is lost.
- **New lines go at the end of a list.** A saved game remembers by their place which were used.

## On the page

- At Slow and Play it opens on the first Monday, unless somebody is building, writing or has a sheet open; then it waits until they have done. At Fast it only lands. The box on the paper itself turns that off; it is kept in the browser, not in the game.
- A sheet that is opened from the paper puts it aside, and it comes back when that sheet is closed. Setting the clock going is the end of it. `page/pace.mjs` counts who holds the clock, so that it goes on only when the last of them is put away.
- **Everything happens when the month turns**, for the rules know no days. So a telegram comes on the 1st, and the paper, dated the first Monday, up to six days later.
- The print is inked by a worker like every other sheet (`page/paper/gather.mjs`). Two things follow: a word may not be broken over two lines, and nothing may turn while it is being measured, so the paper comes in straight.

## What to know

- There is no fire and no flood in the base game yet. They will come by wire as soon as an event has `urgent`.
- An issue is about 2 KB. Twenty years are half a megabyte of a save of four.
- A piece about somebody at the Offices has their picture (`story.person`, `.newspaper .face`): `portrait(person, 'print')`, until `page/portraits/` has a halftone to ask for. The place for it is in `story()` of `page/news/sheet.mjs`.
- Names of heads are printed without Mr or Miss: the record doesn't say.
