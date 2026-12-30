# Speed: finished (29 December 2026). Everything is installed, unstaged, uncommitted. Nothing half done.
I own buildings/gpu.mjs, orbit-*, relief, seen, speed*, and all of view/.

Done: the new renderer in view/; the whole region; one ring of ground tiles (Land in light.mjs) in place of ground maps per light set; places sent in slices; shaders compiled side by side; distant woods; the country follows the record (buildings, fields, roads, wear in steps); streets beyond a place's square; chimney smoke and steam.
Peak graphics memory at 1280 x 720: 402 to 483 MB showing any place, 486 walking Holm to Marrable, 616 zooming in and out fast. At 1500 x 930: 528 and 670.
Tests: out/speed/{views,worst,stall,elsewhere,all,smoke,check,lowscale}.mjs, each `node gpu.mjs node out/speed/X.mjs live` (or `tree` for the scratch copy). All in one go: bash out/speed/checks.sh. The view/ files from before the ring are in out/speed/was.

Known faults
- About 45 ms once or twice when a big zoom makes a new ring; one frame of 100 to 120 ms early in a walk from a cold start.
- Streets inside a place keep the wear they had when its bake was drawn.
- New streets inside a place's square are still flat paint without kerbs.
- Woods outside a place use half as many trees as inside it, so trees shift a little when the next place takes over.
- Never run on Windows.
