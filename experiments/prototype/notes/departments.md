# Building the departments, five at once

For the agents who build them. Read first: [36 Departments](../../../docs/design/36-departments.md), `contracts/departments.d.ts`, `sim/departments/index.mjs` and `judge.mjs`, and the head of `core/door.mjs`. They are short. Then the files of your own part.

## Who has what

| Part | Its own files | May change besides |
|---|---|---|
| **finance** | `sim/departments/finance*.mjs`, `sim/money.mjs` | In `sim/acts.mjs`: borrow, repay, rates, dues. In `sim/steps/`: `paidUp` and `collect` in `bills.mjs`, `court` in `prices.mjs` |
| **planning** | `sim/departments/planning*.mjs`, `trade/offers.mjs`, `trade/garside.mjs` | In `sim/acts.mjs`: build, layOut, buyLand, offerLand, lend, give, buyWorks, reopen, closeWorks, relief |
| **works** | `sim/departments/works*.mjs`, `sim/gangs.mjs`, `sim/builders.mjs`, `sim/renewal.mjs` | In `sim/acts.mjs`: spend, road, mend, demolish, stopWork, goOn, putFirst |
| **staff** | `sim/departments/staff*.mjs`, `heads.mjs` | In `sim/steps/`: the clerks (`staff` in `offer.mjs`, `crewed` in `bills.mjs`), and `bills` in `start()` |
| **page** | `page/cabinet/`, and what it needs in `page/` | Nothing in `sim/`, `trade/` or `core/` |

New acts go into files of your own part, entered with `acts()` and with their `dept`. The frame (`index.mjs`, `judge.mjs`, `all.mjs`, `tools/unattended.mjs`, the contract) belongs to the coordinator. If you need something of it, make the change small, in a commit of its own, and name it in your report. Don't build a way round it.

Somebody else is working in the same minutes on the core (freezing, timelines, cutting off trade), in `core/time.mjs`, `core/save.mjs` and `sim/older.mjs`. Leave those.

## What holds for all

- **The user's rules**, and nobody softens them: the head decides how well, staff only how much or how fast. Nobody gets a share of the money: each head judges for themselves. Every action can be left to its department. There is no limit on plans. Nothing waits for the player when all is on *run*.
- **No middling road.** Different heads have to leave plainly different regions. A bold one borrows and builds something large, and may fail at it. A careful one does little and sleeps well. Don't smooth that away. A fault is only what no head of sense would do, such as a payment missed that anybody could see coming.
- **Able .5 and as many clerks as usual: the terms of today**, whatever their leanings. So a game in which everything is left at *by hand* doesn't depend on who sits there. The heads of the first day are about .5, and lean this way or that.
- **What money, works, rates and roads are worth** was measured on 1 January 2027: [balance](balance.md). Measure again after changing any of it.
- **A department decides from the world and its seed** (`unit`, `bell` in `sim/money.mjs`) and through `me.put`. A figure that it guesses goes through `me.guess`, so that an able head is nearer the truth. Whether a thing is worth it: `me.sound`, or your own judgement if that doesn't fit, by the same rules.
- **Look at a handful of possibilities a month.** A quote for each plot is too much. All departments together may cost 2 ms a month on a quiet Mac.
- **Every deed has a reason that the player can read**, in the department's words: what it is for, what it is hoped will come of it. Plain and short. Period people, and no jokes. `.claude/skills/period-letters` has the tone. Ability is shown in five steps, and a leaning as a trait with what it does (`sim/departments/traits.mjs`). Whoever changes what a leaning does changes its line there.
- **Old saves open**, and a game played again comes out the same.

## Where the parts meet

- **A project with a loan.** Planning (or Works) asks `wouldRaise()` in `sim/departments/finance.mjs`. Finance's head judges the whole thing again. The project is one act, `project { steps: [{ act, args }, ...] }`, with the loan as its first step: one quote, one proposal, one signature, one line of what was done. **planning** writes that act, **finance** writes the judgement, **page** shows it like any other proposal with its steps listed. It is left to a department only if all its steps are. If Finance says no, nothing is done on *run*; on *ask* it may be laid before the player all the same, with Finance's objection in it, and the player can overrule them.
- **The player may change a project before signing it:** `sign { id, change: { out: [2], set: { 0: { amount: 3500 } } } }`. `change.mjs` says what is left of the steps, and what goes with one that is left out. Whoever proposed it says again what it is called, what it costs and brings (`weigh` in their entry), and every other department whether it is against it now (`objects`). They look at it as on the day on which it was proposed (`me.at`), so with nothing changed they say what they said then. `change-check.mjs` holds them to that. Without a change nothing of this is asked in a month, so the economy is the same.
- **What a project is hoped to bring** is asked of the same `weigh` when the sheet wants it, or given with the proposal (`brings`, `after`, `worth`). `planning-weigh.mjs` uses the sums by which the project was judged.
- **Whose terms.** `handed(w, 'finance').able` and `.strength` are the terms on which anything of Finance's is done, by whomever. The same for the others.
- **Money that is promised** is in `books(w).left`. Whoever promises money in another way adds it there.
- **Who sits there.** `D.of[id].head` may be anybody, or nobody, in any month, and may change. Keep nothing about a head in your notes but by their `id`.
- **What the page reads:** `w.departments`, `can()`, `quote`, `settingOf`, `departments(w)`. Which there are, and what they are called, goes with the game and its year: a mod may bring one, another may stand for one of ours. Whose an act is says `deptOf(w, act)`, and `deeds(w)` lists them all; `can()` alone doesn't know that a department has taken one over. In the cabinet `read.mjs` has both, for the game that is on the page. If it needs a figure that only you know, such as the ceiling for loans and what would raise it, give it in the quote.

## How to work

- Work in your own checkout and branch. Commit as you go, push your branch at each state that works. Commit messages end with `Co-Authored-By: Claude Code <noreply@anthropic.com>`.
- The Mac is loaded, and several of you work at once. **Run what your own change can break and no more:** your own check (`sim/departments/<part>-check.mjs`, or a page test), `sim/departments/check.mjs`, and `tools/unattended.mjs` with one or two seeds. `tools/test.mjs changed` once before you hand over. Never `all`: the coordinator runs that when the parts are together.
- `tools/golden.mjs check economy` shows whether a game without departments is still the same. Don't record a new one.
- Times measured now are worth little. Count work instead: how many quotes a month.
- Whatever draws on the graphics card goes through `gpu.mjs`, as `tools/test.mjs` does by itself.
- Nothing goes near `saves/` or port 1904. They are the user's. Don't touch processes of other projects.
- No subagents.

## The report

Under 50 lines: what it does now, what `unattended` shows for different heads (the table), what you changed outside your own files, what you left out, and what you would look at first if it turned out not to be fun.
