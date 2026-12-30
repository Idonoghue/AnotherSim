# page and view: where it stands

**To play:** `node experiments/prototype/page/serve.mjs`, then open http://127.0.0.1:1904/

Add `--keep` while kits or world code are being edited, or every edit makes the server draw all six places again.

I own view/index.mjs, view/work.mjs, view/try*.mjs and page/. Speed owns view/gl.mjs, stage.mjs, light.mjs, town.mjs.

## Done
- Server, map, 3D, camera (mouse and keys, tilt), time, inspector (building, plot, works, field, road, place), all the acts through one question form with its quote, new streets painted from the log, news, money, saves with a yearly autosave, trade's two panels, lost graphics context, falling render scale.
- view/index.mjs: Speed's region joins, `stage.smoking` line, light work limited by real time, light left alone when a change keeps a building's shape, grass relief a frame after the switch.
- view/work.mjs returns `smoke` in the place's own frame, z above the floor.
- The inspector says how busy a works is, from `state.work`, or from output against size until sim writes it.

## Tests (all through gpu.mjs, pictures in out/)
page/test-play, test-act, test-panels, test-hard, test-slow, test-works, test-years.

## For Speed
- checkFramebufferStatus makes the main thread wait for the card, 30 to 60 ms in the middle of a building change. view/index.mjs now answers it itself on this one context (`gl.checkFramebufferStatus = () => whole`). Better in gl.mjs; take mine out when it is there.
- light.mjs `ease` must keep `vec3 at, n`: Gpu.use has no ivec3.

## Known faults
- First visit in a fresh browser: the page stands still for 2 to 5 s while the graphics programs are compiled (behind the map and an "Opening" notice).
- Taking over the next place while travelling: one or two stalls of 0.15 to 0.3 s. That is new Town() sending the whole place to the card in one go. For Speed: send it in slices.
- Loading a long game shows the 1904 place first and changes it house by house, 5 to 30 s depending on how much has changed.
- New streets are flat paint without kerbs, and new ground outside a place's drawn square is not painted at all.
- Laying out streets stops the page for about 0.2 s while it is surveyed.
- Never run on Windows or on the Qualcomm chip.
