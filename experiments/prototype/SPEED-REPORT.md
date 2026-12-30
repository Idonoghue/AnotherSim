# Speed on Windows: report

Kept up to date by the performance thread on the ASUS, on the branch `speed-asus`. The brief is `SPEED-WINDOWS.md`.

**Where it stands (30 December 2026):** the game runs on Windows as it is. Nothing in it had to be mended. First-playable's farms, hedges and worn walls and engraved map (bb4599d) are merged and run on Windows. Eleven improvements are in, all with the same picture: the ground's colour in winter costs a third of what it did, the traced ground less than half, Marrable is on show 7 to 9 s after the page opens where it took 20 to 29, and the browser holds half the graphics memory.

## Improvements

### 1. The ground's colour in winter

Milliseconds at 1920 x 1080, before and after:

| | December: ground's colour | December: a whole still frame |
|---|---|---|
| Marrable, middle | 6.3 to 3.2 | 42.4 to 38.8 |
| Marrable, far | 8.5 to 3.8 | 45.0 to 39.6 |
| Holm Weir, middle | 5.5, after not measured | 40.6 to 36.3 |
| Holm Weir, far | 8.9, after not measured | 55.8 to 46.6 |
| Stennet, middle | 10.1 to 3.3 | 67.4 to 56.3 |
| Stennet, far | 9.7 to 3.5 | 65.6 to 54.2 |

- **Cause, proved:** nearly all of it was one read of the noise picture, the finest one, for the small unevenness in frost, snow and wet. From one pixel to the next it lands 6 to 22 texels further on, so the card fetched fresh memory every time. Taking out that one read took away 6.7 of the 8 ms.
- **Mended:** the two noises have a picture of their own with one byte a texel instead of four, the noise has smaller copies stored with it, and winter reads each noise only where it can change the answer. The smaller copies are never shown. The driver reads the full one faster when they exist, about twice as fast. Why, I don't know.
- Light on leaves and walls reads the same noise, and got 1 to 3 ms quicker in Stennet too. June gains 1 to 3 ms in Stennet and at most 2 in the other two.
- **The same picture:** 18 views (three places, three zooms, June and December, 11:30) before and after: not one pixel differs. With frost and snow at 08:00 in January and February, Stennet's middle view has no pixel different either. The far view differs by at most 7 steps of 255, where two runs of the old code differ by up to 5.
- The two pictures take 2.3 MB where the old one took 4.
- **Tried and left:** an averaged copy of the finest noise saves another 0.8 ms but changes the picture a little.

### 2. The first start

| | before | after |
|---|---|---|
| Page open to Marrable on show, new browser | 20.3, 25.3, 29.2 s | 7.3, 8.7 s |
| The same, browser that has been here before | 18.3 s | 6.2 s |
| Longest freeze at the first picture | 3.1 to 3.3 s | 0.1 to 0.2 s |
| Longest freeze before it, a notice on show | 7.4 and 8 s | 0.3 to 0.45 s |

It was the shaders. Chrome's own trace names them:

- **One that is never used.** `gbufP` belongs to the baker. The game compiled it at every start and waited for it: 12 s of Direct3D's time, some 7 of them with nothing else left to wait for. Now it's compiled when a baker first asks for it.
- **The ground painter was compiled again and again.** Direct3D gets a shader ready to one side only for its *first* output. A shader with more is compiled again from nothing at its first drawing, in the one thread that also puts every picture on the screen. The painter has six outputs: 7 to 12 s. Then once more for its colour alone: the freeze at the first picture. Chrome doesn't store these versions, so a browser that had been here before froze just as long. Now there are three shaders with one output each: everything but the height packed into one whole-number picture, the height, and the colour alone. A fourth, tiny one unpacks.
- **The place waited for all shaders.** Now it's set out and lit while the two big ones compile.
- **Each shader's first drawing** takes the driver 10 to 300 ms, and they all fell into the first picture. Now each is drawn with once beforehand, one at a time, without working out a pixel (`view/warm.mjs`).
- **The same picture:** of 746,496 ground texels painted both ways, 62 differ in one of their values, by one step of 255. Height, slope and sort of ground are equal to the bit. In 18 views (three places, three zooms, June and December, without smoke) the average difference is at most .001 of a step. Single pixels differ by up to 27, on edges where one step tips a blade of grass over. One view, whichever comes first after the start, differs by .026 because the light round it was made for another spot. Taken second it's the same.
- Smoke was left out of the comparison: which works smoke depends on when their month was worked out, and that comes at another moment now.
- After both changes `test-play`, `test-act`, `test-days`, `test-panels`, `test-hard`, `test-works`, `test-travel`, `test-news`, `life/test-build` and `world/test` pass. A row of four houses baked with `gpu-run.mjs row` is the same byte for byte.
- Painting a tile of ground got a little quicker by the way: 0.84 to 0.62 ms close up, 0.35 to 0.30 further out.
- **What is left:** the ground painter still compiles for 5 s, but the place itself is ready at about the same moment. To gain more, both would have to get quicker.

### 3. The ground, traced, and grass strokes

Milliseconds for tracing at 1920 x 1080, before and after:

| | |
|---|---|
| Marrable, middle, December | 6.3 to 2.9 |
| Marrable, far, December | 9.1 to 3.6 |
| Stennet, near, December | 5.2 to 2.5 |
| Stennet, far, June | 6.0 to 3.1 |

- **Cause, proved:** each ray asks for the height of the grass up to 30 times, and each time it read the picture of small shapes twice, from two sizes, four bytes a texel.
- **Mended:** the second read was for brush. A region has none, since its bushes are plants, and its share is stored as 0 (counted: 0 of all texels in Marrable, Stennet and the country). It isn't read any more. The first needs only the tufts, so they have a picture of their own with one byte a texel. And the height where the ray ends is kept instead of worked out again.
- **The same picture:** 18 views, June and December: not one pixel differs.
- **Grass strokes** cost a sixth to a fifth less, for example 6.2 to 5.2 ms in Stennet's middle view in December and 4.8 to 3.9 in Marrable's. First all 25 strokes that stand near a pixel are checked in one go, then only the few that could touch it are looked at closely. In the 18 views one value differs, by one step of 255.
- **Light on walls stays as it is.** Four fifths of it is the look of slates, bricks and boards: roofs alone are 2 of 6.9 ms close up in Marrable. I found nothing there that is worked out for nothing, and the look is finished.
- **Tried, and no use:** asking only one of the two shadow maps and sky volumes (no difference at all), throwing strokes out one by one (a sixth *slower*: on this card a branch costs more than the sums it saves). Neither the ground's colour nor the averaging of frames has a single thing that stands out.
- The card's whole frame now, all passes added up: Stennet in December 27.3, 46.6 and 39.2 ms (near, middle, far; 59.3 and 54.8 at the start for the last two), Marrable 20.7, 26.6 and 23.5 (36.0 and 35.1 at the start).
- If brush ever comes back to the ground of a region, `parts()` in `relief.mjs` must read it again: look for `#ifdef REGION`.

### 4. Graphics memory

After visiting three places, Windows counted 1,712 to 1,754 MB for the whole browser. Now 909 to 926. Our own count stays 340 to 630.

| Windows' count, 1920 x 1080 | before | now |
|---|---|---|
| Marrable on show | 2,030 MB | 1,150 to 1,310 MB |
| Holm, after Marrable | 1,703 | 1,185 |
| Stennet, after Holm | 1,622 | 1,088 |

- **How it was found:** the game was stopped with Marrable on show, and its pictures and buffers deleted one by one while Windows counted. Three pictures of 57 MB together gave back 643: the maps that say what each piece of ground is used for.
- **Cause, proved in an empty page:** those maps are sent in slices, so that the page doesn't freeze. Every slice sent straight into a picture in use leaves a copy of the whole picture behind in the driver, and it isn't given back. A picture of 17 MB took 155 after eight slices, and also after forty changes of one row.
- **The change:** slices go by way of one small buffer (`send` in `buildings/gpu.mjs`). That leaves one copy, and some 70 MB once, however many pictures are sent. New buildings, ploughed plots and the fields of each month go the same way.
- **The same picture:** 18 views, June and December: not one pixel differs. Read back from the card, the ground maps are equal to the last number. The start takes as long as before (7.5 and 7.7 s in a new browser). All page tests that ran before pass, and so do the old pages with the turning city, which share this code.
- **What the rest is, with Marrable on show:** our pictures 460 MB; shapes 270 (they are 143, but the browser keeps a second copy of every buffer once it is drawn, and the only way round makes it send them again each frame); the drawing surfaces, the driver and the browser itself about 400. Nothing in there stands out any more.

### 5. Leaves

| shapes, 1920 x 1080, ms | before | now |
|---|---|---|
| Stennet, middle, December | 22.2 | 17.7 |
| Stennet, far, December | 19.7 | 16.2 |
| Stennet, middle, June | 17.5 | 15.0 |
| Stennet, near, December | 8.0 | 6.1 |

- **Trees are nearly the whole cost of the shapes** (21 of 22 ms), and more than half of that was pixels, not triangles. Direct3D works out the whole shader even for a pixel that was thrown away. A leaf now reads its picture first and stops at each test. Not one pixel differs.
- **Winter:** trees with a little ivy or with berries had the card go through all their fallen leaves too. Those now stand first and are passed over: 3.1 to 2.2 million triangles in Stennet's far view in December. June, December, October and November: not one pixel differs. In April 6 to 54 of 855,040 pixels do, where blossom and leaf stand at exactly the same depth and the other one now comes first.
- **Tried, and no use:** drawing a tree's outer leaves first (nothing: this card doesn't skip what is hidden when a shader can throw pixels away), a simpler shader for the corners (nothing: the card takes 280 million triangles a second whatever they do), leaving out single trees beyond the edge of the screen (half a millisecond on the card, a third lost again on the page).

### 6. The start, after the farms and worn walls came in

- With them Marrable was on show after 15.0 and 15.6 s: twice the time. Now 8.4 and 9.1.
- **Cause:** the shader for light on walls and roofs had grown from 50,000 to 85,000 characters and took Direct3D 13 s alone. It was the many cases in one shader, most of all the painted signs.
- **The change:** walls, and everything else that is solid, are two shaders now, got ready side by side (`litWalls` and `litSolid`; which pixel goes where is in `SORT`). The marks on walls stand in the code once instead of twice, and the letters of the signs come from a table. 24 views, near and far, day and night: not one pixel differs, but for Marrable's far view, where two runs of the same code differ as much.
- **Everything made anew** (the first start after an update): the region 14.5 s, Marrable ready after 22 s, all six places after 41 s.

### 7. The engraved map, and the start from nothing (bb4599d)

| the engraved map (`?paper=1`), 1920 x 1080 | gaps over 34 ms, before | now | worst gap, before | now |
|---|---|---|---|---|
| zooming out from a place's edge | 14 of 27 frames | 0 of 77 | 127 ms | 18 |
| dragging over new ground | 5 of 305 | 0 of 305 | 77 | 19 |
| zooming in | 4 of 66 | 0 of 65 | 58 | 18 |
| zooming out again | 11 of 72 | 0 of 87 | 152 | 18 |

- **Cause:** the worker drew the map's tiles on the graphics card, and the picture had to wait for each. Now it draws them itself, as the other sheets do (`soft` in `stock.mjs`). Lines are smoothed a trace differently, 1.7 steps of 255 on average; enlarged side by side it is the same sheet. The way out of 3D to the map still has some gaps, up to 120 ms, and the plain map has them too.
- **From nothing, page opened at once:** the region 0.5 s (14.5 before), Marrable drawn up after 13.9 s and on show after 17.6, all six places after 34.
- **Second start:** Marrable on show after 9.2 s.
- **Farms:** they stand 1 s after Marrable is on show on a first start, and come in over 4 s on a later one. Meanwhile 7 or 8 gaps over 50 ms. Those in the first second (up to 250 ms) are Marrable's own first pictures; later the longest is 71.

### 8. Woods and hedges: what is solid goes first

| shapes, 1920 x 1080, ms | before | now |
|---|---|---|
| Stennet, middle, June | 15.4 | 12.9 |
| Stennet, far, June | 18.2 | 17.3 |
| Stennet, middle, December | 17.7 | 16.5 |
| Stennet, far, December | 16.9 | 16.5 |

- **Cause, proved:** this card does skip a leaf that is hidden, but only behind something drawn by a shader that never throws pixels away. The trees' wood and dark insides were drawn with the leaves' own shader, so nothing was ever hidden behind them. Now they go first, with the shader the ground uses.
- It depends on no tree's shape: any crown with a solid inside gains, and one without loses nothing.
- **The same picture:** depths are equal to the last number in five views. In 12 views of Stennet and Holm, June and December, single pixels differ by up to 10 of 255, where a leaf and the wood lie in one plane.

### 9. The first seconds of play

| gaps with Marrable just on show, 1920 x 1080 | before | now |
|---|---|---|
| the first picture itself | 302 ms | behind the notice |
| longest after it | 133 ms | 80 to 86 |

- **Cause:** three things waited for the first frames after the notice had gone. The canvas got its real size (280 ms, for the driver has to finish everything first), people and carts were set out (80 to 100 ms), and their shader drew for the first time. All three now happen while the notice is up. It stays about half a second longer: 8.7 to 9.5 s after the page opens, where the picture came at 9.1.
- **The stop at "Raising buildings" is not the shadow shader.** It was only the first to ask the card something while the driver was still busy with the first drawing of the big light shaders, .4 to .6 s. Whoever asks next waits instead. It is still there, .6 to .8 s once, with the notice on show, and I found no way to shorten it from the page. Most other waits before it no longer hold up the page.
- **For anybody who waits for the card with a fence:** Chrome here looks for a passed fence only when a new one is sent. Asking about the same one again and again answers 200 ms late. `await g.passed()` in `view/gl.mjs` does it right.

### 10. The way out of 3D to the map

| frame at the outer edge of the zoom, Marrable, June, 1920 x 1080 | before | now |
|---|---|---|
| while the wide shadow map is being made | 128 to 168 ms | 55 to 73 |

- **Cause:** until that map is ready a rough one stands in, and it was drawn again for every frame, with every tree for a kilometre and more around. Now it is drawn once, a little wider, and serves until the view outgrows it.
- For these few frames, shadows outside the place are up to a sixth coarser than before. The finished map is the same, and so are all still pictures.
- In play the gaps on the way out are now mostly 40 to 90 ms; the worst seen were 108 on the plain page and 136 on the desk. What is left is the frame itself: at the outer edge it costs 55 ms, 25 of them shapes.

### 11. Trees: less handed on from each corner

| June, 1920 x 1080, ms | shapes, before | now | whole still frame, before | now |
|---|---|---|---|---|
| Marrable, outermost zoom (0.87) | 24.7 | 20.6 | 51.6 | 48.2 |
| Stennet, outermost zoom | 25.8 | 21.3 | 48.9 | 44.8 |
| Stennet, far (1.4) | 17.2 | 14.8 | 41.2 | 39.3 |
| Stennet, middle (5) | 12.7 | 11.8 | 37.1 | 36.3 |

December gains less, 0 to 1 ms.

- **Cause, proved on a bench of its own:** at the outermost zoom the card gets 7 million triangles, nearly all of them trees. How many it can do a second depends on how many numbers each corner hands on to the pixels, and on nothing else in the shader: 900 million with none, 600 with four, 340 with sixteen, 190 with thirty-two. The trees' shader handed on nineteen.
- **The change:** a corner hands on ten. What a leaf's pixel needs besides, it works out from the leaf's own seed (`tilt` in `orbit-shaders.mjs`).
- **The same picture:** 18 views, June and December: not one pixel differs.
- **Tried, and no use:** going down to seven numbers with a shader of its own for leaf cards (nothing more); passing over triangles that face down (4 to 9 % at most).
- **For new shaders with many small triangles:** hand on as few values as possible. Sums cost next to nothing.

### 12. Two changes to the picture, chosen by the user on 30 December

**Sharp or smooth while months fly.** A picture that stands still is drawn once more at full size, up to 70 ms a frame, and only a movement of the camera ends that. Whoever starts time without touching the camera keeps that size. `EASE` in view/index.mjs (now on) goes back to the working size after 60 slow frames, at the fastest speed only, and stays there while months fly.

| Marrable, months flying for 30 s, 1920 x 1080 | frames | median | 95 in 100 | gaps over 50 ms | render scale |
|---|---|---|---|---|---|
| sharp, as it was (4 runs) | 903 to 930 | 33.3 | 50.1 | 48 to 67 | 1 |
| eased (2 runs) | 1534 and 1632 | 16.7 | 33.3 and 33.4 | 11 and 6 | 0.6 and 0.5 at the end |

At 1280 x 720 it makes no difference: the picture is at full size and smooth anyway. Pictures: out/ease (there the scale was 0.72, so it can get softer than shown).

Six gaps over 50 ms of 1604 in the version just before the last small step. The finished one was only measured while other programs had the processor at 100 % (a month took 17 ms to work out instead of 9): 13 and 14 of about 1550. Better measured once more on a quiet laptop.

When time stops, or is set to a slower speed, the picture is full size again after 0.01 to 0.08 s (1920 x 1080, plain page and desk). It stays so through a minute at the slowest speed, with a change of month in it, and through four months at the middle speed. The middle speed is as it was before: sharp, 33 ms a frame while a new month settles. No letter stops the clock in the code I have; what does stop it goes through the same setting. The main loop now tells the view the speed itself instead of yes or no (one word in page/main.mjs).

**Simpler trees in the widest view.** Every two cards of leaves become one bigger card, and the dark cores likewise: view/pairs.mjs, made by the worker from the lightest trees, 38 ms for all 60 models. Three in one was tried too. It asks nothing about a tree's shape; hedges, bracken and shadows stay as they are.

| 1920 x 1080, ms | shapes now | two in one | three in one | frame now | two in one | three in one |
|---|---|---|---|---|---|---|
| Marrable, 0.87 px a metre, June | 19.9 | 12.6 | 10.5 | 41.8 | 33.9 | 31.7 |
| Stennet, 0.87, June | 20.5 | 12.7 | 10.3 | 39.2 | 31.1 | 28.5 |
| Stennet, 1.4, June | 14.1 | 9.3 | 8.0 | 35.1 | 30.0 | 29.0 |
| Stennet, 0.87, December | 13.9 | 12.2 | 11.5 | 36.1 | 34.1 | 33.7 |

Pictures: out/trees. At 0.87 the woods are a little coarser and spruces stand a little closer; the brightness stays (0.3 of 90). At 1.4 the bigger leaves show, and Stennet's woods get lighter (1.5 of 75). So two in one, and only below 1.3 px a metre, where the game changes to its lightest trees anyway. (Pixels drawn, not pixels of the screen: with a softer picture the change comes a little nearer in, as it always has.)

In the code, the same shapes to the last byte as in the pictures. The step at the change itself, two pictures at 1.29 with either tree: 3.2 instead of 2.7 levels of 255 a pixel at Marrable in June, 9.3 instead of 7.6 at Stennet, 5.2 instead of 4.6 in December. By eye it is the same step as before (out/jump/change.png).

| 1920 x 1080, 0.87 px a metre, ms | shapes, before | now | whole still frame, before | now |
|---|---|---|---|---|
| Marrable, June | 19.7 | 13.3 | 39.7 | 33.3 |
| Stennet, June | 20.5 | 13.3 | 37.9 | 30.4 |
| Marrable, December | 12.2 | 11.5 | 36.3 | 35.5 |
| Stennet, December | 13.9 | 12.2 | 36.8 | 33.3 |

### 13. Tried and left out: not fetching the far side of a crown

37 in 100 triangles of the wide view's trees face away and are thrown out by the shader. With the trees sorted by how they are turned to the eye, and a list of triangles for each of eight turns, 28 in 100 need not be fetched, for the same picture. It doesn't pay: every further draw costs this card about 0.01 ms. With all models sorted, Marrable went from 19.8 to 28 ms; with only the commonest ones, 19.9 to 18.1 there, 20.5 to 19.6 at Stennet and nothing at 1.4 px a metre.

## The machine

| | |
|---|---|
| Laptop | ASUS Zenbook A14 (UX3407QA), Windows 11 Home |
| Processor | Snapdragon X Plus X1P42100, 8 cores (ARM) |
| Graphics | Adreno X1-45, built into the processor. There is no second card |
| What the browser uses | That card, through Direct3D 11. The same with and without a window, and without the test-only flag `--ignore-gpu-blocklist` |
| Memory | 16.8 GB, 4.5 to 5.5 GB free, shared with the graphics |
| Screen | 1920 x 1200, 60 Hz |
| Browser, Node | Chrome 159 and Node 22.17, both for ARM |
| Power | On mains all the time, plan "Balanced". **On battery: not measured**, it can't be unplugged from here |

## Making it run

- `serve.mjs`, the baker and the tests' way of finding Chrome all work unchanged.
- The region takes 10 s and the six places 47 s together (Marrable 12 s), once.
- Tests that pass: `test-play`, `test-act`, `test-days`, `test-panels`, `test-hard`, `test-works`, `test-travel`, `test-news`, `world/test`, `world/test-extend`, `sim/check`, `life/test-build`, `life/test-works`.
- Two don't. The coordinator knows both, neither is Windows, and they are being mended on the Mac:
  - `test-paper` stops after four long letters, because the page has no letter where the test looks for one.
  - `life/test-life` changes from run to run: all good, or one or two of its limits just missed (people stepping round each other, 2 ms to draw). Old and new code do the same.
- Not run: `test-film`, `test-slow`, `test-years`.

## How it was measured

`page/measure.mjs` is new and does all of it: `node gpu.mjs node page/measure.mjs frames | passes | months | start | card | shots`. Its first lines say what each does.

- **Still**: a frame that waits until the card has finished, at full render scale. **Moving**: the same while the picture slides 9 pixels a frame.
- Seen from the middle of each place at 11:30: near 12, middle 5 and far 1.4 pixels a metre.
- The picture is a strip lower than the window, because of the bar: 1280 x 668 and 1920 x 1028.
- Three rounds, in turn, median given. Rounds differ by 2 to 5 per cent here, now and then by 10.
- These frames wait for the card. In play the processor and the card work side by side, so real frames come a little sooner than the table says. 16.7 ms is 60 frames a second, 33 ms is 30.
- The time for each pass comes from the card's own timer, and is without the processor's share.

## A frame, in milliseconds, before any change

| place | zoom | June 720p still / moving | December 720p still / moving | June 1080p still / moving | December 1080p still / moving |
|---|---|---|---|---|---|
| Marrable | near | 14.5 / 14.1 | 14.2 / 14.8 | 30.4 / 30.6 | 31.8 / 31.3 |
| | middle | 17.9 / 18.2 | 21.0 / 21.1 | 36.1 / 35.9 | 42.4 / 42.5 |
| | far | 17.8 / 17.7 | 21.1 / 21.3 | 36.6 / 37.1 | 45.0 / 49.1 |
| Holm Weir | near | 15.1 / 14.9 | 16.0 / 16.3 | 31.4 / 32.7 | 35.2 / 34.9 |
| | middle | 17.0 / 17.5 | 19.8 / 20.2 | 35.9 / 35.2 | 40.6 / 40.4 |
| | far | 19.1 / 18.8 | 23.8 / 23.3 | 42.3 / 42.1 | 55.8 / 54.7 |
| Stennet | near | 15.1 / 14.8 | 16.5 / 16.2 | 34.6 / 34.2 | 39.4 / 39.6 |
| | middle | 20.7 / 20.9 | 28.7 / 28.9 | 44.5 / 44.5 | **67.4 / 66.9** |
| | far | 23.3 / 23.4 | 33.0 / 33.6 | 46.2 / 46.0 | **65.6 / 66.4** |

The processor's share is 1 to 4 ms at 720p, and up to 7 ms in the far view at 1080p. The card is what holds it up. The game lowers its render scale by itself when frames are slow, so in play the worst of these show as a softer picture rather than as 15 frames a second.

## Where the card's time goes, 1920 x 1080

| view | sum | shapes | ground colour | grass and ground, traced | grass strokes | light on walls and roofs | light on leaves | averaging | the rest |
|---|---|---|---|---|---|---|---|---|---|
| Marrable near, June | 23.3 | 2.6 | 1.6 | 3.1 | 1.9 | 8.2 | 0.2 | 2.3 | 3.4 |
| Marrable middle, December | 36.0 | 5.2 | 6.3 | 6.3 | 4.8 | 6.1 | 0.8 | 2.3 | 4.2 |
| Marrable far, December | 35.1 | 6.2 | 8.5 | 9.1 | 0 | 2.1 | 1.7 | 2.3 | 5.2 |
| Holm middle, December | 34.2 | 5.1 | 5.5 | 5.8 | 4.4 | 5.6 | 0.7 | 2.4 | 4.7 |
| Holm far, December | 44.2 | 12.8 | 8.9 | 8.8 | 0 | 2.1 | 3.8 | 2.4 | 5.4 |
| Stennet middle, June | 37.9 | 17.6 | 2.0 | 3.7 | 4.4 | 2.4 | 2.4 | 2.4 | 3.0 |
| Stennet middle, December | 59.3 | 21.8 | 10.1 | 5.4 | 6.2 | 5.7 | 3.7 | 2.4 | 4.0 |
| Stennet far, December | 54.8 | 20.1 | 9.7 | 8.4 | 0 | 3.0 | 6.5 | 2.4 | 4.7 |

- **Woods are dear in every season** because of their shapes: 18 to 22 ms of the frame at 1080p.
- **Winter's extra is mostly not the twigs.** Of the 21 ms that December adds in Stennet at middle zoom, the ground's colour takes 8, the shapes 4, light on walls and roofs 3, strokes 2, traced ground 2, leaves 1.
- **The twigs' shadows cost nothing in a still picture.** The shadow maps are stored and aren't drawn again each frame. So that suspect is cleared, at least here.

## Measured again, with farms, hedges and worn walls (550529c)

Whole still frames in ms, 1920 x 1080, before improvements 8 to 10. "Farm" is the biggest farm in the open country, by Cray.

| | near, June / December | middle | far |
|---|---|---|---|
| Stennet | 29.4 / 32.9 | 39.5 / 49.4 | 42.7 / 45.0 |
| Marrable | 28.2 / 29.2 | 32.4 / 33.9 | 33.3 / 35.2 |
| Farm | 24.9 / 24.3 | 27.0 / 25.7 | 29.0 / 31.0 |

On the card alone, and the shapes' part of it:

| | near | middle | far |
|---|---|---|---|
| Stennet, all | 25.3 / 28.0 | 32.8 / 42.7 | 33.5 / 36.5 |
| Stennet, shapes | 7.8 / 7.1 | 15.4 / 17.7 | 18.8 / 16.8 |
| Marrable, all | 21.1 / 21.8 | 25.6 / 26.6 | 22.4 / 24.0 |
| Marrable, shapes | 2.1 / 2.1 | 4.4 / 4.4 | 7.2 / 5.8 |
| Farm, all | 20.7 / 20.6 | 21.1 / 20.1 | 22.0 / 25.3 |
| Farm, shapes | 3.2 / 3.2 | 2.7 / 2.9 | 8.4 / 8.2 |

Farms and hedges are cheap. The woods are what is left.

## While months fly past

Fastest speed, 20 to 25 s, as a player sees it.

| | typical gap | slowest 1 in 20 | worst | over 50 ms | render scale |
|---|---|---|---|---|---|
| Marrable, 720p | 16.7 | 33.3 | 67 | 3 of 1341 | 0.85 |
| Holm, 720p | 16.7 | 33.3 | 34 | 0 of 1097 | 1 |
| Stennet, 720p | 16.7 | 33.4 | 83 | 4 of 958 | 1 |
| Marrable, 1080p | 33.4 | 50.1 | 100 | 52 of 526 | 1 |

Working out a month takes 9 to 11 ms, 23 at worst.

Again on 7a4c576, with the Mac thread's `share()` (plain page):

| | median | 95 in 100 | worst | over 50 ms | render scale |
|---|---|---|---|---|---|
| Marrable, 720p (2 runs) | 16.7 | 16.8 | 67 to 83 | 2 and 6 of about 1755 | 1 |
| Marrable, 1080p (4 runs) | 33.3 | 50.1 | 83 | 48 to 67 of about 915 | 1 |

`share()` does what it should on this card. At 720p it settles at 7, its most. At 1080p, with the picture at full size, it stands at its floor of 3 all the time; with a softer picture between 3.5 and 7. A floor of 1.5, tried twice each at full size over 24 s: gaps over 34 ms 123 and 125 instead of 160 and 164, over 50 ms 13 and 23 instead of 21 and 33, but up to 46 pieces of light waiting instead of 28. A small gain for light that comes later, so I left it. About three in four of those gaps come in frames without any slice of light: what holds 1080p up is the size of the picture, see 12.

## New windows, roof tints and pasture (817fb87), on Windows

Before is 5647ba9. Old and new took turns, with another project's tests on the processor, so the starts scatter by up to 4 s.

| | before | now |
|---|---|---|
| `litSolid` compiled by Direct3D, alone, s (4 each) | 3.8 (3.7 to 3.9) | 4.2 (3.8 to 4.3) |
| `litWalls`, s (2 each) | 2.8 | 2.9 |
| Marrable on show, new browser, everything drawn, s (5 each) | 12.1 (10.0 to 13.4) | 12.9 (10.1 to 13.8) |
| Marrable near (12 px a metre), June, 1080p: `litSolid`, ms | 4.0 | 4.8 |
| the same, all passes, ms | 19.3 and 19.5 | 20.2 and 20.6 |
| middle (5 px a metre): `litSolid`, ms | 3.3 | 4.2 |
| the same, all passes, ms | 23.3 | 23.9 and 24.3 |

The other lit passes cost what they did. The ground's own pass costs 0.15 ms more near. The start hasn't grown by more than a second, so nothing was changed. test-play and test-ways pass.

## Two places drawn at once, the farms kept in a file, helper workers (88cc24b), on Windows

Seconds from `node page/serve.mjs --trial` with nothing there: no region, no drawings, a new browser, 1280 x 720. Two runs.

| | |
|---|---|
| Holm Weir drawn / Marrable drawn | 12.2 / 15.0 |
| Marrable on show, notice gone | 18.4 and 20.4 |
| farms and other places standing (656 models) | 18.4 and 23.8 |
| all six places drawn | 24.8 and 24.9 |
| picture while the rest was drawn | median 17 ms, 1 or 2 gaps over 50 ms, 75 at worst |
| out/far-1.bin there | 36.5 (31 MB) |
| first jump to Stennet / Holm Weir / back to Marrable | 2.9 to 3.1 / 2.0 / 2.8 to 3.0 s |
| second jump to Stennet / Holm Weir | 1.5 to 1.9 / 1.6 to 1.7 s |
| graphics memory, our count | 295 MB, 535 at most |
| graphics memory, Windows' count | 899 and 907 MB |

With everything drawn already, and a new browser: Marrable with its farms on show after 9.5 and 10.0 s.

**Mended:** the drawing ran at a lower priority, and Windows gives that next to nothing while other programs keep every processor busy. In a start with another project's tests running, Gant's End took 203 s and Cray wasn't done after 200. Tried by itself with eight busy threads: Lowmere 4.9 s at normal priority, not done after 32 s at the lower one; on a quiet laptop 3.3 s at the lower. It now keeps the normal one on Windows, and the picture is no less smooth for it.

**Seen, and left:** Windows refuses to replace a file while it is being read (EPERM). One server never does both. Two at once in the same folder could, if one draws a place again just as the other sends it; the page would then say the drawing failed, and the next start would mend it.

test-play, test-ways and test-travel pass.

## The desk as the normal page (7a4c576), on Windows

- Start until the notice is gone: 9 to 11 s with the desk, 8.6 to 9.5 s mostly with `?paper=0`; a returning browser 5.6 to 6.8 s. For ten minutes some starts took 13 to 15 s, with stops of 2.2 and 1.5 s inside the browser; not seen again in 16 later ones, cause not found.
- test-play, test-ways, test-travel and test-paper (74 checks, 5 and a half minutes) pass. 18 fixed views are the same to the last pixel before and after the merge.
- page/measure.mjs opens `?paper=0`, so that its numbers can be set beside the earlier ones.
- After the merge of 312ebbf (the signs) and with both changes of section 12: test-play, test-ways, test-travel and test-paper pass. test-play stopped once at 420 s, stuck between the map and Cray, while the laptop was in use; three other runs with the same code went through in 88 to 101 s. Cause not found.
- Not run after the merge: test-film, test-slow, test-years, test-hard, test-news, test-works.

## Starting and travelling, before any change

| | |
|---|---|
| Page open to Marrable on show, new browser | 20 to 29 s (25.3, 29.2, 20.3) |
| The same, browser that has been here before | 18.3 s (one run) |
| Longest freeze on the way | 3.1 to 3.3 s at the first picture, every time. A new browser had another of 8 s in one run |
| Jump to another place | Holm 2.7 to 6.2 s, Stennet 2.1 to 2.5 s, Marrable 3.7 s |
| Walk from Holm to Marrable | 17 ms typical, 27 slowest 1 in 20, 172 worst, 5 gaps over 50 ms |
| Graphics memory, by our own count | 316 to 646 MB, 598 at most during the start |
| Graphics memory, by Windows' count | 1,770 MB for the whole browser after visiting three places |

## What comes next, worst first

1. Shapes in the woods, still a third to near half of the card's time in Stennet, and at the outermost zoom everywhere.
2. Gaps at the middle speed at 1080p, where the picture stays sharp.

## For the coordinator

- **Long shaders cost start time on Windows, and faster than they grow.** Before adding a big case to `facing.mjs` or `glsl.mjs`: call a function in one place only, and use a table instead of many ways out. Code for walls goes inside `#ifdef WALLS`, for roofs, windows and goods inside `#ifdef OTHERS`.
- Outside my own files I changed `buildings/glsl.mjs`, `facing.mjs` and `cluster.mjs`, and `page/paper/survey-work.mjs`, because Windows needed it.
- Files touched so far: `page/drive.mjs` (three new options, nothing else changed: `headed`, `plain`, `profile`), the new `page/measure.mjs`, and for the ground `buildings/orbit-shaders.mjs`, `relief.mjs`, `gpu.mjs` and `view/gl.mjs`.
- **Sixteen pictures is the most one shader can read here, and two are full: the ground (`ground`) and the water (`litWater`).** One more picture in either and it won't compile on this card. The view now stops with a message that names the pictures when a program reads more than sixteen, on any machine, so every test that opens the 3D view finds it.
- **A shader with several outputs costs a second compile on Windows, at its first drawing.** Small ones take 40 to 200 ms and are now drawn with beforehand. A big one should have a single output. A new program in `stage.mjs` belongs in the list in `warm()`, or its first drawing holds up the picture.
- For the start: `buildings/gpu.mjs`, `relief.mjs`, `orbit-shaders.mjs`, and in `view/` the new `warm.mjs`, `stage.mjs`, `light.mjs`, `index.mjs`, `gl.mjs` and one line of `town.mjs`. While it waits for the big shaders the notice says "Preparing to draw Marrable". Change the words as you like: `load()` in `view/index.mjs`.
- **Never call `texSubImage2D` on a picture that is in use: bind it and call `g.send(x, y, w, h, format, type, data)`.** Every direct call can leave a copy of the whole picture behind on Windows.
- Windows still counts about twice the graphics memory we count ourselves. The cap of 1,536 MB in `view/gl.mjs` doesn't see that.
