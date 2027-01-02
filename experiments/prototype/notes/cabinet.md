# The cabinet: the departments on the page

`page/cabinet/`. What it is for: [36 Departments](../../../docs/design/36-departments.md), "Where you see it". How its parts hang together is at the head of `index.mjs`.

**To look at it:** `PICTURES=1 node page/test-cabinet.mjs look` puts a picture of every sheet into `out/` (`1920 1080` before `look` for the large window; names after it for some of them, `all one works`; `real` for what the departments did by themselves in three years; `more=3` for seven departments; `plain` for the page without the desk). `node tools/test.mjs cabinet` checks it. `page/test-places.mjs` opens one of every kind (`PICTURES=1 node page/test-places.mjs 1280 720 road`: a picture of it). Going down to a place and back needs the 3D picture, and is in `page/test-ground.mjs`. What is proposed there is made up in `test-trial.mjs`.

## The drawer, the folders, the files

| What | Its words and order | Its look |
|---|---|---|
| The drawer and the Directive | `drawer.mjs` | `scene.mjs` (where things are), `furnish.mjs` (wood and card) |
| A department's page | `folder.mjs`; its own matters in `matters.mjs` | `furnish.mjs`, and `account`, `record` in `stocks.mjs` |
| A personnel file | `person.mjs`, from `sim/departments/traits.mjs` | `dossier` in `stocks.mjs` |
| Who could be had for a chair | `chair.mjs`, the same files side by side | |
| What the people there are called | `crew.mjs`. Never clerks in Works | |
| The colour of a department | `colours.mjs`, for everybody | |

- **The depth is painted, and the writing is flat.** `gather.mjs` reads where each word is on its sheet, and that goes wrong as soon as CSS turns or tilts it. So `scene.mjs` does the perspective as sums, `furnish.mjs` paints it, and the html lies on it unturned. Moving a sheet is no harm, and a folder rises a little under the pointer.
- **Nothing on a folder is behind the next one.** `room` in `scene.mjs` is what nothing covers. `fit()` in `index.mjs` takes away the second line, and then the end of the first, if they go beyond it. If there isn't room for three lines on each (five departments at 1280 x 720, or more), each has one line on a lower tab (`tight`), and beyond ten a folder rises as far as it must when it is pointed at or has the keyboard.
- **Each paper is something else at a glance:** the Directive white with a printed frame, a file cool grey and typed, the record a yellow leaf in a clerk's hand, a department's sheet cream under a bar of its colour, what waits a white slip in red.
- What has `data-room` is written smaller until it fits into that many pixels. At 1280 x 720 only the files of candidates need it.
- **What stands in place of the decisions** is `panel` in `index.mjs`: one group with its acts, the department's directive, or how many people.
- **Traits say only what the rules do.** `sim/departments/traits-check.mjs` holds some of them against the rules. A leaning that does nothing in somebody's chair says that too.

## Gangs

`crew.mjs` and `works()` in `matters.mjs` take a list of gangs at `gangs` of the department or in its notes, `[{ name, men, says or at, until, go }]`. Until there is one Works shows its men and the work in hand. Put both right once `contracts/departments.d.ts` has the shape.

## What it reads of a department

| Where | What | Without it |
|---|---|---|
| `dept.doing` | What it is doing, on its folder | *Last done: ...* |
| `head.life` | *History* in the file | Nothing there |
| `notes.plans` | What is drawn on the map in violet, as at the head of `planning.mjs`. Any department may keep such a list | Only what waits for a signature is drawn, in red |
| `proposal.expects` | *Hoped for* | Left out |
| The quote: `say`, `months`, `cost`, `a month at first`, `reckoned.more` | The line under the heading, and the bars | `why` |
| The quote of a project: `steps: [{ cost, why }]`, `raises`, `rate` | The steps, what stands under their names on the map, and the month of its loan | Each step is asked for its own price |
| The quote of `sign`: `brings`, `after`, `expects` | What its head hopes for, as they see it, and from when on | Nothing is hoped for |
| The quote of a changed project: `args`, `list`, `reason`, `against` | All of the sheet | |
| `args.say` of a project | Its heading | Made from its steps |
| *Finance is against it. ...* in the reason, as Economic Planning writes it, or `against: { dept, why }` in the quote or the arguments. Likewise *is for it*, and `for` | What the other department says, taken out of the reason, on a sheet of its own in its colour | Nothing is shown |
| `args.who` of `appoint` | Their personnel file beside the proposal | Left out |

**A new act** is called by its own name until `words.mjs` has better words: one line in `SAY`, with the group it stands in and whether it has an amount. Groups are what keeps the list of settings short. **It also needs its place:** an example in `test-kinds.mjs`, and `spot()` in `spots.mjs` has to find where it lies, or it stands in `NOWHERE`. Whatever has a `plot`, `building`, `buildings`, `firm`, `field`, `road`, `site`, `caller`, `letter`, `offer`, `bargain` or `place` in its arguments is found already. `node tools/test.mjs spots places` goes through every act there is, and through all that the departments propose in six years.

## A proposal, and its place beside it

| File | What it does |
|---|---|
| `proposal.mjs`, `proposal.css` | The sheet at the left: head in the department's colour (`colours.mjs`), steps, reason, bars, signature. At the foot on the right what others say, and the slips |
| `spots.mjs` | Where every act lies, what it is called there, and what has no place |
| `steps.mjs` | The rows of a paper: what, cost, where, and its number. The sheet and the map both take them from here, so a number can't mean two things. Ten cottages are one row |
| `purse.mjs` | The bar of our money. `reckon()` is only sums, `settle()` puts the names over their parts, `draw()` draws the line |
| `month.mjs` | What is left each month: now, while it only costs, and once it brings something in |
| `beside.mjs` | Where the camera goes and how it comes back, the visit, and what is pointed at |
| `plans.mjs`, `marks.mjs` | What is planned, and the coloured pencil it is drawn with |

- **A project can be had otherwise before it is signed** (`alter.mjs`): a tick before each step, and the amounts in the steps, each with the printed line of our forms under it while it is moved. What is changed is only the argument `change` of `sign`, `{ out: [2], set: { 0: { amount: 3500 } } }`. Sheet, map and bars are made from the quote for it, and nothing is worked out here. Steps are counted as they were proposed. Houses in new streets stand for those of their kind before, since other homes mean other plots.
- **The camera knows what papers cover** (`cover` in `page/camera.mjs`: pixels from the left and from the foot). `fly()` brings a spot to the middle of what is left free. Whoever lays a paper over the map only has to say how large it is.
- **How near it goes** (`go()` and `frame()` in `beside.mjs`): a road or a town fills the free part but for an edge; a works or a house that stands there is looked at from so near that one knows it again; round a new plot its town stays in sight. A step that is a letter isn't waited for if the project has a place of its own: Broome's share in a road is no reason to show the country as far as Broome.
- **What stands there and stays** has a line round it and isn't hatched, and its label is its name, with what is to be done with it under that. Hatched is ground for something new, and what is to go.
- **Putting the paper away begins the way back.** A journey elsewhere that begins after it (Change, a building that was pressed) simply takes its place, so nothing has to be called off.
- **In 3D** a paper about the town one stands in is shown there, if all of it fits beside the sheet. Anything else comes up on the map, and afterwards one is set down on the same spot. The reason is at the head of `beside.mjs`.
- **A press on the map while a paper lies beside it** goes nearer to a numbered place, and does nothing else. Otherwise a slip of the hand would put the paper away.
- **The same paper a line longer, or without its objection,** doesn't move the map, unless something would lie over a place that was to be seen.
- **Classes:** `.dept`, `.whose` and `.by` belong to the cabinet's own sheet. Here it is `.unit`, `.sender` and `.lead`.
- **Measuring while a sheet slides in:** it stands 14 px too low then. `fit()` and `show()` take that off.

## The bars

**Our money.** The whole line is what there is now. What this takes is hatched at its right end, the loan first, with a bracket and one line under it.

| Case | What is shown |
|---|---|
| Not enough | The line goes on in red past what there is. *This takes £5,004. We are £2,100 short* |
| Enough, but not with what is promised | *With what is promised we are £114 short*. It can still be signed: the quote decides that |
| Nobody is sure of the cost | A lighter hatching for what may be added, and both ends of what is left |
| A loan by itself | *This brings £2,000* |
| A part too small to see | Three pixels at the least, with its name over it |

**Left over each month** is a line for each time, one under the other on one scale: *Now*, *Until November 1906* while it only costs, *From November 1906* once it brings something in. Each has why it is so, a bar to the right of the middle if something is left or to the left in red if we are short, and the sum. Under them how much more or less that is than now, and whose estimate. What only costs has *Now* and *With this*. Nothing is shown where no month changes. Sums are rounded before they are added, so that whoever adds them up gets what stands there.

It took the place of a second bar for income with the hope dotted under it, which nobody understood: it showed what comes in, and asked the reader to take the rest away. The other version that was tried, the whole of income and costs as a bar for each time, needed a legend.

## Plans on the map

- **Red** waits for us, **violet** is only intended. Everything else about a mark is the same, and nothing that exists is broken, hatched and edged in white.
- Under 0.3 pixels a metre the plans of a town gather in one square for each colour, with one label. A road and a field far from its town keep their own.
- Labels keep clear of papers that lie on the map, of the key, of the names of the towns, of each other and of the marks, in this order of importance. What lies under a paper has none. Each stays where it was if it can, so that none jumps about while the map is moved.
- A red label leads to its paper when it is pressed, a violet one to its department. While something is being built the hand goes through them.
- **Streets are part of a plan.** A new one is drawn as a road with coloured edges, after the homes along it, and a dashed line leads from new ground to the nearest main road (`way()` in `spots.mjs`, along the streets there are). The record has the streets in `notes.plans` (`{ street, w }`); the way is worked out here, so older games have it as well.
- **On and off:** the key in the corner and the line under the layers are the same switch (`set()` in `beside.mjs`), kept by the browser at `anothersim.plans`. Off is off in 3D too, and for the words at the pointer. What an open paper is about is drawn all the same. Others can add a switch there: `game.switches`, `{ name, on(), set(on) }`.
- The map fades while a paper lies beside it.

## Rules of these sheets

- The three settings are always the same three words in the same order. Filled in: that one holds. Hatched, with *mixed* beside it: some of its acts one way and some another. *Reset* makes it go by its department again.
- All papers that wait lie beside the newspaper, the soonest to lapse first (`page/news/answer.mjs`). In the drawer of letters one of them is named, and the others are the thickness of the paper under it.
- Everything is in ems of the sheet. `fit()` writes a sheet smaller that would go under the edge of the desk.
- Classes here have to be scoped (`.cab`, `.proposal`, `.daybook`, `.who`): the trade chart has a `.left` as well, and lost its figures to ours once.

## Faces (`page/portraits/`)

`portrait(person, cls)` gives a photograph, `halftone(person, cls)` the same in dots on a clear ground, for a newspaper. `--near` on the box brings the face closer where there is little room.

- **The pool is a folder:** `packs/base-1904/portraits/`, pictures and `list.json` (shape: `Portrait` in `contracts/departments.d.ts`). Another pool takes its place without a line of code. A mod's `portraits/` comes beside it. **These are placeholders**, 33 photographs of 1880 to 1907, until there is a pool of invented people. Each has its source, photographer and licence on the list.
- **Nothing is in the record.** `faces.mjs` works out who has which face from the news and the seed, the same every time. Whoever is heard of first chooses first and keeps it, so a face never changes, whatever happens later. It may change if the pool does, or when a mod with faces or with a department comes or goes in the middle of a game.
- **After a catastrophe** people are drawn out of the houses. Those who only might have come make way for nobody, or a long game would run out of faces.
- **It reads the news by its wording** (`seat()` and `gone()` in `heads.mjs`): *X is now head of Works*, and a chair is empty after any line that begins with the name of whoever sat there. Change those sentences and `node tools/test.mjs faces` says so.
- **The sex of a head isn't in the record**, only in their first name. `person()` in `heads.mjs` would have to keep `sex`; `sexOf()` takes it from there as soon as it does.

## Which papers there are (`papers.mjs`)

- **A small matter** costs something, and at most a twentieth of what is in hand (£100 at the least). Two or more of one department lie in one clip and are signed or refused together; a tick taken away leaves one out, and it goes on waiting. Never small, whatever they cost: what binds us for years, letters, and whatever is about a person (`GREAT`).
- **What lapsed before** has `again` on it, from the frame (`w.departments.lapsed`, kept two years). It isn't *New*, and lies under everything that is.

## Chairs (`chair.mjs`)

Who could be had, what they ask and who would be glad of them comes from the quote of `appoint`. What they can do is what the Chief of Staff takes them for, the same opinion by which the Chief would choose: it is hatched, and the sheet says whose estimate it is. Nothing may show the true ability of somebody who doesn't sit here. If nobody knows how to `appoint` (no Chief of Staff), an empty chair is only said, and can't be pressed.

## What is done by hand, and where

| Act | Sheet | Code |
|---|---|---|
| `bond`, `renegotiate`, and what limits a loan (`limits`, `dear`) | The cash book | `page/money/loans.mjs`. Its charts: what the interest is made of, and what is paid in each year until the loan is clear |
| Finance's forecast | The chart of money, its second face | `ahead.mjs` gathers it, `outlook()` in `page/paper/playfair.mjs` draws it. A dot is red if Finance was wrong by more than its range, after taking off what we decided since (`since`) |
| `invite` | Build, Works, once a trade is chosen | `inviting()` in `page/desk.mjs` |
| `admit`, `turnAway` | The firm's letter and its agreement, with the stamps | `caller.mjs`. `least` is never read there |
| `giveUp` | Build, In hand, for a job that stands still | `page/build/hand.mjs` |
| `relay` | Build, Roads, and the road's own sheet | `better()` in `page/desk.mjs` |

`posts` and `project` have no sheet: each department's clerks can be fixed on its own, and every step of a project can be done by itself.

**Ruled cards** grow with the window: `fit()` puts `~1.24` behind the name of their paper, and `cards.mjs` rules them for it.

**Why nobody begins at once** is read out of the quote's sentence (`waits()` in `page/build/index.mjs`), for the quote has no field for it.

## Not there yet

- A clip of small matters doesn't say what they are hoped to bring in together.
- Of an act of a mod only the first amount in its `vary` can be changed.
