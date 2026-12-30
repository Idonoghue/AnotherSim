# kits/land: where the job is (second worker, 29 December 2026)

Done and documented in README: land-ground.mjs (surfaces, yards, fields, seasons, joins, pave), land-lines.mjs, land-things.mjs, land-bridge.mjs, land-check.mjs (numbers and repeatability).
Look: `node gpu.mjs node kits/look-land.mjs <scene> gpu <zoom> <month> <w> <h> <x> <y> <scale>`; scenes: streets joins yards farm things lines bridges upright country. LOD=1 draws the light versions, ASIS=1 leaves out the wall repair, TAG=-x names the picture.
Known faults: the slow tracer does not turn open grass and flowers with the month; no ferry for lowmere-gant; walls and horses in the live renderer need the one-line repair in orbit-shaders.mjs (README, Working together).
For world/: gates in scape.mjs stand a quarter turn out (add Math.PI / 2); the railway needs pave(ground, 'cinder', rail, 6) before packGround.
