# 34 Modding

What a mod can be, and what you may want otherwise. Step 2 of the [rearchitecture](33-rearchitecture.md), 31 December 2026.

**In short:** a mod is a folder. You tell an agent what you want, it writes the folder, and one command tells it whether it's right. The running game reads its own goods, trades and buildings as a mod would bring them. Since step 4 mods are switched on in a list on the start page, which nobody sees who has none, and one with code says first that it can do whatever the game can. All of them have been played in the game, but for the other region. Eleven small mods exist, and those that make or sell something have been tried in the real economy. Six were written by agents that had never seen the game and had only the guide.

| Mod | What it does | What happened |
|---|---|---|
| **Cider** | Orchards give apples, a press makes cider, Hollis owns it and writes to us | He settles where the fruit is, lives through ten years in all three trial games, and wrote by himself after two years about the marsh road |
| **Walks** | Shows which homes are over half a mile from a school, work or a shop, with a sheet for each town | 17 homes at Marrable are too far from a school |
| **Skelder Vale, 1930** | Another valley, other prices, a motor works, council houses | The game laid out five towns, 50 farms and a thousand fields from 90 lines of numbers, and 3,600 people lived there for ten years |
| **Tar roads** | From 1908 a road or street may get tar when it is laid anew | Road by road: 58 of a hundred country roads have it by 1920, all by 1930, the streets by 1940 |
| **A pottery, the vicar, concrete streets** | A works that makes earthenware; a letter when a school has been shut for a year; concrete in the towns from 1919 | All three right without a look at the game's code. What they stumbled over has been mended |
| **Streets for carts, the saddler, no railway** | Which streets are hardest on horses; a saddler who shuts as motors come; the line closed for good in 1915 | Right as well. He shuts for want of custom, in the twenties or thirties, by his own books. Without the railway the region loses 200 of 3,400 people in fifteen years |
| **The great break** | Some year after 1931 trade stops, and the world goes on without us: patched houses, homes in old motor bodies, rubble roads | Terraces stop while there is no glass, and come back. In 1912 nobody has a motor body to live in, in 1940 they do |

## What can be changed

| Depth | What | Needs |
|---|---|---|
| **Data** | Goods, prices, trades, crops, buildings that look like ours, people and how they write, towns, a whole valley, another year | No code |
| **Time** | When something comes and goes, what the world falls back on, a whole other course for history | No code |
| **Script** | New buildings, layers, sheets, news, letters that tell us something, things that happen each month | Code, so a warning when it's switched on |
| **Replacement** | How people are hired, for one. Later each step of the month, and the picture as a whole | Code |

**Not possible, and why:** new kinds of agreement, reasons to bargain and habits of owners, because you haven't judged yet whether that part is fun. Buttons and windows, for the same reason. Anything that runs in every frame, because it would make the game slow. Mods can't be kept from doing harm: code is trusted, as you settled.

## Decisions you might want otherwise

1. **Two mods want different things: the later one in your list wins, and the list says who changed what.** Or: the game asks you each time.
2. **A mod with a mistake is left out whole.** Or: only the wrong part is, and you play half of it.
3. **A saved game opens without a mod it had.** The press goes on working and looks like a plain brewery. Or: it refuses to open.
4. **People a mod brings come by themselves**, when you add it, and settle where their trade does best. Or: they ask you for ground first.
5. **A valley is described and not drawn.** You say where the river runs and how many homes a town has, and the game does the rest. Or: every street by hand as well, which is much more work for both.
6. **A mod's sheet looks like our paper.** It says what stands on it and not how. Or: mods may design pages, and each looks different.
7. **The game brings its own sums**, so that it goes the same on Windows, Mac and in Safari. It costs no time. Once, when it is switched on, games already begun will go on a little differently from then. Or: replays and shared saves hold for one kind of computer only.
8. **The valley of 1930 looks like 1904**: its motor works is our foundry. Its council houses are our terrace with other numbers, and look like council houses. Or: I have all of it drawn before the mod is shown to anybody.
9. **Two mods that both turn history another way: the first to happen has it, and the other never comes**, unless it was written to follow. Or: you choose when you start a game.
10. **If history is taken up again after a break, it goes on from the year it stopped.** In 1937 people build as in 1912. Or: the world catches up faster than it went the first time.

## What I'd like from you

Look at `mods/cider/pack.json`: 23 lines, and they are the whole trade. If that reads easily, the rest will. The guide for agents is `mods/AGENTS.md`.
