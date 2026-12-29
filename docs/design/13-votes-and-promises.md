# 13 Votes and promises

How to tell who will support a decision, how to change it, and what you owe afterwards. Only the last third needs a council. What council members do the rest of the time is in [11](11-voice-and-council.md).

## Soundings: who will say what

Move a tax slider, draw a road or pick a policy, and the expected split appears beside it at once.

```
Rates 6.0% -> 7.2%

  Millbrook council      open         2 for, 2 against, 1 unknown
  Eastfield council      likely yes   3 of 5
  Port Hallam council    no           too many landlords
  No council             5 neighborhoods accept, 2 grumble, 1 unknown

  Read by Dunmore in March
```

Open a council to see why:

```
Millbrook: 3 of 5 needed

  Adeyo     for        gets the school roof
  Marsh     for
  Quill     ?          new member, nobody has asked
  Hallam    against    owns 30 rental houses   > would settle for: rentals exempt
  Voss      against    promised no rise in 1928
```

**One system, two audiences.** Towns with a council are listed by council, then by member. Everywhere else is listed by neighborhood: accept, grumble, resist or unknown. A player without a council loses nothing in the interface. They get a hazier reading and a louder answer.

### Who does it

Soundings is one of three desks in the Chief of Staff's office. They share its budget, and you can set the priority or leave it to the Chief of Staff.

| Desk | Does |
|---|---|
| **Personnel** | Reads the cast; sets how many personal actions you get |
| **Soundings** | Reads councils, candidates and neighborhoods |
| **Correspondence** | Answers letters, which cools small grievances |

So the trade is between knowing what people think and doing something about it.

Quality comes from three things: the desk's money, the Chief of Staff's skill, and how long the person has been known. It buys depth in order: **position, then reason, then price.**

### Rules

1. **A position shown as known is right**, as of the date on it. It moves only if the facts do.
2. **An unknown says unknown.** Never a guess and never a percentage. Victoria 3 showed a percentage chance for each law, and its developers listed "the feeling of excessive randomness" among the problems they had to fix.
3. **Incompetence leaves gaps. Disloyalty fills them in wrongly.** Only a Chief of Staff who has turned against you can report a false position. The count then exposes it, which is how you find out.
4. **One seat in ten stays unreadable**, usually the newest or most hostile.
5. **A sham council is always readable and never informative.** You know how it will vote. You don't know what the town thinks.
6. **It lives in files.** Lose the office that holds them and every position goes back to unknown. See [12](12-the-administration.md).

### A complete forecast is a solved vote

Urban Empire also showed the forecast on screen, and "the result was already known" was its second commonest complaint. I checked how complete ours can be with [a small model](models/whipcount-toy.mjs) of five seats:

| Seats you can read | Already decided, no vote needed | Still open | Best guess wrong, when open |
|---|---|---|---|
| 40% | 19% | 81% | 23% |
| 60% | 46% | 54% | 23% |
| 80% | 76% | 24% | 30% |
| 90% | 89% | 11% | 39% |
| 100% | 100% | 0% | none |

So a good office doesn't make votes easier to win. **It makes most of them unnecessary and leaves the few that matter.** Aim for 40% with a neglected office, 80% with a good one, and never above 90%.

## Moving somebody

Click a name and you see the two or three levers that fit its reason. A lever that ignores the reason fails, so knowing the reason is worth more than the lever.

| Lever | Costs | Leaves behind |
|---|---|---|
| **Amend** the plan: move it, phase it, exempt someone | A worse plan | Nothing. The clean option |
| **Back their project** | Money or land | Others learn the price |
| **Trade** votes | Your support on their motion, by a date | A tracked promise |
| **Appoint** their ally | A post | An understanding (below) |
| **Ask them to stay away** | Less than a Yes would | They owe their voters an explanation |
| **Go to their voters** through the paper or a public meeting | Months | The whole neighborhood now has an opinion |
| **Have an employer lean on them** | A favour owed to the company | The company knows you needed it |
| **Use what the police know** | Integrity of your own office | If it comes out, everyone remembers |

These work on anyone with a position, including directors, company leaders and whoever speaks for a grievance.

Small councils make the levers matter. In the model, one seat decides the result in about a third of matters with five seats and a fifth with nine. With Urban Empire's 61 it is about 3%.

**Keep it quick.** Two clicks from slider to deal. If moving somebody becomes a minigame, it is a toll again.

## Promises and understandings

A **promise** is explicit and has a date. An **understanding** is what people assume because of what you did.

Shadow Empire has the seed of both. Relieving someone hurts less if you promise them another job, their faction resents it as well, and a *Word* score tracks whether you keep promises. When Word is low, nobody believes the next one.

**Your word** works the same way here. Kept promises raise it and broken ones lower it twice as much. It decides what a promise is worth as a lever: with a good word, "a clinic by 1933" moves somebody; with a bad one, only money does. The Administration outlives everyone in it, so its word follows it for the whole game.

**It may be the last thing you own.** In [story 3](stories/3-the-receiver.md) the Administration has lost its money, staff and waterworks, and is still the only party people trust to count the flour. A small Administration can live on being believed: counting stores, settling claims, witnessing deals between towns. *Proposed.*

| You did this | They now assume | Broken when |
|---|---|---|
| Appointed someone | A fair run in the job, about eight years | You dismiss them without cause or another post |
| Gave a council powers or a budget | They are the council's | You take them back |
| Funded a clinic three years running | It stays | You close it |
| Renewed a tax break twice | It is permanent | You let it lapse |
| Always repaired one district first | It comes first | It doesn't, in the break |

- Breaking one costs about half as much as breaking a promise. It falls on the person and their neighborhood, where it becomes a [grievance](14-grievances-and-elections.md).
- **It is always announced when it forms**: "Dunmore will expect this to last." An unwritten rule the player never saw would be a trap.
- You can end one honestly, by warning people a year ahead or by paying.
- Each person and neighborhood holds at most three, so the list stays readable.
- One held by a person ends when they die. One held by a neighborhood doesn't.

This is how good years bind you. Nothing punishes generosity in year 15. It simply can't be withdrawn for free in year 55.

## When there is a vote

Each council votes on what happens in its own town. A road or a quarantine that crosses several towns needs each of them, or an override.

> **A matter goes to a vote only if someone with a seat would lose by it, and you can't already tell the result.**

The line is drawn around losers, not actions. [Urban Empire](09-urban-empire.md) drew it around actions, and votes became a toll.

| Lane | What is in it | How it works |
|---|---|---|
| **Yours** | Siting and building inside agreed limits, appointments, company deals, contracts, repairs, petitions | You act. No vote, no wait |
| **The package** | Tax rates, how much you may build and borrow, which wards may densify, programmes such as "electrify every street" | One yearly agreement per council. Staff negotiate it and it usually passes unseen |
| **The floor** | Matters with a named loser: homes demolished, something unpleasant hosted, a neighborhood cut off, emergency powers extended | Its own vote |

A council that trusts you grants a wide package and you barely notice it. A hostile one grants a narrow package, so more of what you want reaches the floor. Real councils do this with a *consent agenda*: routine items pass together, and any member can pull one out.

"Can't already tell" is judged by **your soundings, not by the truth**. If the seats you can read settle it, you get one line: "Carried without a division", or "You haven't got the votes for this". A neglected office therefore means more votes and more surprises.

1. **Uncertainty is something you don't know, not a dice roll.** Every member's reason is fixed before the count.
2. **You can work for a No.** Members bring their own motions, and killing one is as playable as passing one.
3. **A loss leaves a route.** Amend, split it, pick another site, act first, or wait for the election. The game names at least two.
4. **Defeated means settled.** The same motion can't return until the facts or the council change.
5. **The count takes seconds** and can be skipped.
6. **At most one staged vote an hour** in good years, and one every 20 minutes of real time under strain. If more qualify, the least important go into the package.

## Act first, answer later

You can always cross the line. Break ground now, and the council votes within 90 days on whether to forgive you. In an emergency this is the normal way to work.

- **They judge the result, not the plan.** Soundings show two splits: if it goes well, and if it goes badly.
- **Forgiven**, and it stands.
- **Not forgiven**, and you pay to undo it or spend a lot of mandate to keep it.
- **Half built** counts in your favour.

It needs a brake, or acting first is always best. Each use outside a real emergency narrows next year's package, and members start voting No on principle.

Where there is no council, there is nobody to forgive you. You act, and the answer comes as strikes, unpaid rates or people leaving.

## What could go wrong

**Too many small lists.** Positions, understandings and promises could bury the player. Each appears only beside the decision it affects.
