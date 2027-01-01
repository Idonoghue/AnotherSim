# The cabinet: the departments on the page

`page/cabinet/`. What it is for: [36 Departments](../../../docs/design/36-departments.md), "Where you see it". How its parts hang together is at the head of `index.mjs`.

**To look at it:** `PICTURES=1 node page/test-cabinet.mjs look` puts a picture of every sheet into `out/` (`1920 1080` before `look` for the large window; `ground` for the pencil over the town, which needs the graphics card). `node tools/test.mjs cabinet` checks it. What is proposed there is made up in `test-trial.mjs`.

## What it reads of a department

| Where | What | Without it |
|---|---|---|
| `dept.doing` | The line under *In hand* | The last thing it did |
| `head.life` | The card of the head, four lines at most | The name and since when |
| `notes.plans` | What is pencilled on the map, as at the head of `planning.mjs`. Any department may keep such a list | Only what waits for a signature is pencilled |
| `proposal.expects` | *Hoped for* | Left out |
| The quote: `say`, `months`, `cost`, `a month at first` | The line under the heading, and the bars | `why` |
| The quote of a project: `steps: [{ cost }]`, `raises`, `rate` | The steps and the month of its loan | Each step is asked for its own price |
| `args.say` of a project | Its heading | Made from its steps |
| *Finance is against it: ...* in the reason, as Economic Planning writes it, or `against: { dept, why }` in the quote or the arguments | The objection, taken out of the reason and pinned on | No objection is shown |
| `life`, `name`, `age` in a quote (`appoint`) | A card beside the proposal | Left out |

**A new act** is called by its own name until `words.mjs` has better words: one line in `SAY`, with the group it stands in and whether it has an amount. Groups are what keeps the list of settings short.

## Rules of these sheets

- The three settings are always the same three words in the same order, or three boxes under them. In ink: set by itself. In pencil: as its department.
- At most one proposal is named in the pile, the soonest to lapse. The others are the thickness of the paper under it.
- Everything is in ems of the sheet. `fit()` writes a sheet smaller that would go under the edge of the desk.
- Classes here have to be scoped (`.cab`, `.daybook`, `.who`): the trade chart has a `.left` as well, and lost its figures to ours once.

## Which papers there are (`papers.mjs`)

- **A small matter** costs something, and at most a twentieth of what is in hand (£100 at the least). Two or more of one department lie in one clip and are signed or refused together; a tick taken away leaves one out, and it goes on waiting. Never small, whatever they cost: what binds us for years, letters, and whatever is about a person (`GREAT`).
- **What lapsed before** has `again` on it, from the frame (`w.departments.lapsed`, kept two years). It isn't *New*, and lies under everything that is.

## Chairs (`chair.mjs`)

All that is shown of a person comes from the quote of `appoint`: `name`, `age`, `a year`, `life`, `glad`, `sorry`. The head's ability and leanings are in the record, and no sheet may read them. If nobody knows how to `appoint` (no Chief of Staff), an empty chair is only said, and can't be pressed.

## Not there yet

- The cards of people keep their size in a large window, for their ruling is part of the paper.
- A project can be signed or refused, not changed.
