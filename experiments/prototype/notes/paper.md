# Paper (page/, trade/*panel.mjs)
Stage (30 Dec, 07:15): the desk is the normal page, installed. ?paper=0 is the plain page; it also comes by itself when the desk can't be laid (test-ways.mjs forces that, and a map that can't be engraved). Whole run: 106 checks, none wrong (out/paper/run-j5.log, run-j6.log).
NOW: nothing running, nothing open that was asked for.
Words does sentences and units (page/units.mjs, trade/clauses.mjs, out/state-words.md), also in my files: read a file again before saving it.
Work in the private copy out/paper/tree/experiments/prototype (its other folders are those of 9d33f59: bring them up to date first, without page/ and the panels). Test: out/paper/whole.sh <that folder> <log> (short turns at the card). Install: REF=<last pushed commit> ALSO="files outside page/" out/paper/put.sh <that folder>; it stops if somebody has changed a file meanwhile. Never edit the copy while a run is queued on it.

The contract (page/paper/contract.mjs)
- His sheet lies behind the letter; "Draft Counterproposal" brings it out. talks() in index.mjs lays out letter, contract (.middle) and our own papers (.right: the owner's card, the estimates). Our slip "Add" is offers.slip().
- history(): base (the letter's offer), rounds [{ ours, theirs }] and the draft become, for every figure and clause, who wrote what in what order. The latest round is on top, older ones smaller beneath. Initials where the other side has let a change stand.
- Altering: listenContract(). A press within 15 px of a figure is the figure; otherwise the clause is struck out. It tells the panel with 'altered' { id: 'give-0-share' | 'months', v, done }.
- Words: trade/clauses.mjs, shapes in out/contract-parts.md. Stock follows its manner(): printed, engrossed, farmer, ours (contractStock in cards.mjs).
- Saved: letter.desk.rounds, letter.desk.reply, marks with on: 'contract'; for a bargain we began, bargain.desk = { base, rounds, marks }. While such a contract is only being written it is kept nowhere.

How the rest works (page/paper/)
- data-paper="kind:id" gets its paper from dress(); gather.mjs measures every word; two workers draw paper and ink as bitmaps. The page's own text stays, transparent. ?paper=page draws in the page (the fallback). Never two elements with the same data-paper name, never !important on a text colour. --how: type spaces every letter alike: only with a typewriter face.
- --how (pen, print, type, pencil, cut, painted, none), --dye, --rule-dye, --wear, --soft, --tilt, --lines, --manner in paper.css. trade/panel.mjs has classes of its own (.row wraps): don't use its names.
- furniture.mjs: the desk; plan(w, vh) says where everything is. rail.mjs its page side, stamps.mjs deciding by stamp (on the contract when it is out, else on the letter).
- stock.mjs: `dog` turns a corner down, `leaves` are sheets under it in the same file. index.mjs fit() and squeeze(): a long letter or contract is drawn smaller in a low window.
- scale.mjs: quantity() for forms of our own (loans, rates, roads, dues, building); axis() is the line alone, also pencilled under a figure of the contract.
- News: main.mjs paperNews(), cuttingStock and memoStock in cards.mjs. A clip holds the pile and spreads it.

Goods, map, saved games
- trade.mjs draws the chart of one trade (layout() is shared with the page), trade-panel.mjs says what is on it: streams(), sticks(). For one place the record doesn't tell where goods came from, so it says 'From elsewhere'.
- survey.mjs is the map: names, scale and what is chosen, live; the ground comes as tiles from survey-work.mjs (worker), which gets the land from tell() whenever something was built, laid out or mended. If the worker fails, the plain map (page/map.mjs) serves.
- records.mjs: bundles. serve.mjs reads each saved game's month from the head of its file.
- index.mjs take(): sheets nobody looks at any more are dropped from the queue.

Tests: test-paper.mjs [w h dpr] only=map,games,goods,others,letter,farm,money,check,contract,sweep,long,news,desk,cards,all,look,pace,ahead,cup,outline,rates. check: stamping. contract: two rounds. sweep: every letter of three years worked at random. A part that needs Pallister's letter gets a fresh one. test-film.mjs w h name records.

Known faults
- A letter opened within about a second of arriving lies on plain-coloured sheets until its paper is drawn.
- The longest letters at 1280x720 are in a hand of about 13 px.
- test-years: a few pauses of 50 to 83 ms in six years at 1920x1080, 3 to 7 ms of them drawing. Cause not looked for.
- page/measure.mjs opens the desk now; not run by me.
- Late frames after a month: view/light.mjs resky() works all sky light out again when leaves come or go (200 to 320 ms in pieces), and life-gl.mjs prepare. Mine is laying letters out ahead, 4 to 16 ms, once or twice a month. Test: only=late.
- trade/mind.mjs counter() may ask for more than the owner's own letter did (Pallister: half in the letter, 95 per cent in his answer). Reported, not mine.
- Not tried on Windows, Firefox or Safari.
