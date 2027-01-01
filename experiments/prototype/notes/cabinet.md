# The cabinet: the departments on the page

`page/cabinet/`. What it is for: [36 Departments](../../../docs/design/36-departments.md), "Where you see it". How its parts hang together is at the head of `index.mjs`.

**To look at it:** `PICTURES=1 node page/test-cabinet.mjs look` puts a picture of every sheet into `out/` (`1920 1080` before `look` for the large window; names after it for some of them, `all one works`; `real` for what the departments did by themselves in three years; `more=3` for seven departments; `plain` for the page without the desk; `ground` for the pencil over the town, which needs the graphics card). `node tools/test.mjs cabinet` checks it. What is proposed there is made up in `test-trial.mjs`.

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
| `notes.plans` | What is pencilled on the map, as at the head of `planning.mjs`. Any department may keep such a list | Only what waits for a signature is pencilled |
| `proposal.expects` | *Hoped for* | Left out |
| The quote: `say`, `months`, `cost`, `a month at first` | The line under the heading, and the bars | `why` |
| The quote of a project: `steps: [{ cost }]`, `raises`, `rate` | The steps and the month of its loan | Each step is asked for its own price |
| `args.say` of a project | Its heading | Made from its steps |
| *Finance is against it: ...* in the reason, as Economic Planning writes it, or `against: { dept, why }` in the quote or the arguments | The objection, taken out of the reason and pinned on | No objection is shown |
| `life`, `name`, `age` in a quote (`appoint`) | A card beside the proposal | Left out |

**A new act** is called by its own name until `words.mjs` has better words: one line in `SAY`, with the group it stands in and whether it has an amount. Groups are what keeps the list of settings short.

## Rules of these sheets

- The three settings are always the same three words in the same order. Filled in: that one holds. Hatched, with *mixed* beside it: some of its acts one way and some another. *Reset* makes it go by its department again.
- At most one proposal is named in the pile, the soonest to lapse. The others are the thickness of the paper under it.
- Everything is in ems of the sheet. `fit()` writes a sheet smaller that would go under the edge of the desk.
- Classes here have to be scoped (`.cab`, `.daybook`, `.who`): the trade chart has a `.left` as well, and lost its figures to ours once.

## Faces (`page/portraits/`)

`portrait(person, cls)` gives a photograph, `halftone(person, cls)` the same in dots on a clear ground, for a newspaper. `--near` on the box brings the face closer where there is little room.

- **The pool is a folder:** `packs/base-1904/portraits/`, pictures and `list.json` (shape: `Portrait` in `contracts/departments.d.ts`). Another pool takes its place without a line of code. A mod's `portraits/` comes beside it. **These are placeholders**, 33 photographs of 1880 to 1908, until there is a pool of invented people. Each has its source, photographer and licence on the list.
- **Nothing is in the record.** `faces.mjs` works out who has which face from the news and the seed, the same every time. Whoever is heard of first chooses first and keeps it, so a face never changes, whatever happens later. It does change if the pool does, or if a mod brings faces into a running game.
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

- A project can be signed or refused, not changed.
