# 00 Critique of the pitch

You asked for adversarial criticism. Sources are in [08](08-research.md).

## Verdict

The central idea is good and aims at a real weakness. City builders get easier as you succeed, and a game where success creates exposure answers that. The newest direct competitor shows the gap: reviewers of Citystate Metropolis (Early Access, 10 December 2026) like its roads and buildings but say it turns repetitive after a few hours and lacks goals.

As written, though, the pitch would fail on four points: the secret, the ramp, the council votes and the scale. The rest are fixable details.

## Serious problems

### 1. A secret genre change needs hiding in the interface, not the marketing

Draft 1 argued about the store page. You answered that a small game won't be spoiled widely, and that the real aim is how it *feels*: players shouldn't sense the arc from the progression tree. That is a better goal, and I agree.

It also turns the criticism on my own draft, which gave the arc away through survival gauges, empty cabinet chairs and a fate picker in the setup menu.

**Change:** the interface shows only what exists or what someone is asking for. No tree, no locked buttons, no empty slots. See [02](02-structure-and-pacing.md).

| Layer | Hidden? |
|---|---|
| That times get harder | A light hint in the store text is enough |
| What is coming, when, and the shape of the whole | Yes, including from the interface |
| Why something happened | Never. Always one click away |

One caution stands. If nothing hints at depth, some players will leave in the good years thinking that is the whole game. So Act I has to be a good city builder on its own, and the first scare stays inside 90 minutes. Players also keep a permanent copy of their region at its peak.

### 2. The turn arrives after most players have left

At a comfortable 12 minutes per game year, 60 calm years is 12 hours, and a twist that late is one few people see.

**Change:** a first real scare inside 90 minutes, sustained pressure from about hour 4, the turn near hour 9, and a campaign of 11 to 13 hours. Hour 9 is still late. Two things cover for it: Act II has to be good on its own, and an "inherit a region" start begins at year 40 and reaches the turn in about five hours. See [02](02-structure-and-pacing.md).

### 3. The ramp will not emerge by itself

I wanted to claim that ageing infrastructure and debt would create the difficulty naturally. I built a toy model to check, and it says no.

| 120-year run, 60 parameter combinations | Budgets that go negative | Median final margin |
|---|---|---|
| Ageing only, typical player | 0 of 60 | +17% |
| Ageing only, neglectful player | 7 of 60 | +12% |
| Ageing plus outside pressure, prudent player | 35 of 60 | +7% |
| Ageing plus outside pressure, typical player | 56 of 60 | −8% |
| Ageing plus outside pressure, neglectful player | 60 of 60 | −13% |

With no outside pressure and no ageing, the region gets *easier* every decade. So the design needs an external squeeze. The player's choices decide how deep it cuts far more than when it arrives: prudence bought about seven years. Most parameters are guesses, so trust the direction, not the figures.

**Change:** outside pressure that never reads how well you are doing. Secret rubber-banding would be found and resented. It was going to follow one curve, the same every game. You ruled that out later, because a returning player would learn it. Pressure now comes and goes, and the reliable part of the ramp is [complexity](02-structure-and-pacing.md#the-ramp).

### 4. Voting on everything has been tried, and it wore players out

Urban Empire (2017) scored 65 with critics, and only 262 of its 893 English Steam reviews are positive. I read the 203 that discuss the council. The commonest complaints are repetition and waiting (about 36), votes whose result was already known (about 34) and parties with no life or deals (about 21). The full study is in [09](09-urban-empire.md).

**Change:** a matter reaches a vote only when someone with a seat would lose by it and the result isn't clear. Everything else is yours, or passes in a yearly package. See [13](13-votes-and-promises.md).

### 5. At region scale, nobody cares who dies

Frostpunk's designers tried to build a bond with each citizen and found it didn't scale. The headline of that talk's write-up is "Empathising with 500 people is hard". Frostpunk 2 went to thousands, and several reviews called it detached. You are proposing a million.

**Change:** don't ask for empathy with people. Ask for it with places and colleagues. Neighborhoods are the characters: each has a name, a founding story and a permanent record of what you did to it. Around them is a named cast: directors you know well, and councils you learn to read.

### 6. A region simulator runs on the wrong clock for survival

At 8 minutes per year, an 18-month pandemic is over in 12 minutes. **Change:** the turn slows the clock from months to weeks, so the same pandemic lasts about 80 minutes.

A second switch matters as much. In a city builder, money solves every shortage because imports are unlimited. The turn is the moment that stops being true.

## Design conflicts

### 7. "No unlocks" conflicts with 150 years of history

Zoning is a tool you want on minute one, yet New York's 1916 code is usually called the first comprehensive one in the US. Your own list includes HR and economic development departments, which don't belong in 1850.

**Change:** history sets the price, not the permission. You can found a planning commission in 1870; it costs far more mandate and the staff will be bad at it. Only physical technology waits for its date, and population never gates anything.

### 8. Automatic requests can empty out the early game

If companies ask for the right zoning, road and rail, the player's job is to click yes. **Change:** a petition is a drawn plan with a requester, a benefit and a catch. You can redraw it, bargain or refuse. The ones you wave through are what hurts you in Act II.

### 9. No rational player would share power

You give up control and gain an argument. **Change:** an incorporated town runs its own services, borrows for itself, carries part of the blame and tells you the truth about what people want. In return you lose control of what gets built there. You can also never grant one, and manage the demand in other ways. See [11](11-voice-and-council.md).

### 10. Shadow Empire's cards come with Shadow Empire's clutter

Its manual warns that you "can end up with a huge pile of Stratagems" you will never use, and caps the pile at 300. Reviews praise the depth and criticise the interface. **Change:** a hand of seven, cards that expire, and a firm rule that taxes, budgets and zoning are never cards.

One correction: Shadow Empire has no integrity stat. It has egoism, a "heroic" score, and a corruption level that can rise when relations fall below 70. Integrity as you describe it is a simplification, and I think a better one.

### 11. Six apocalypses is six games

**Change:** a fate may only add one new mechanic; everything else must be pressure on the existing lifelines. Start with two: long winter, then pandemic. Political fracture and nuclear exchange follow. See [05](05-fates.md).

Nuclear also has a scale problem. On a 16 km map a 10-kiloton ground burst reaches 29% of the area with at least light damage. Scaled to 100 kilotons, it reaches almost all of it. "One or more impacts in the region" has to mean small weapons, or bursts near the edge.

### 12. The cabinet is missing Health and Education

You can't run a pandemic without a health department. I added both and merged others to hold the cabinet at ten.

### 13. History without its victims

Critics have long said SimCity sanitises race and class. A 1900 to 1980 region without covenants, lending maps or clearance would be a strange thing to call historical. **Change:** these exist as real policies, usually offered by someone persuasive, with the effects recorded against the neighborhoods they hit. This needs outside readers before it ships.

### 14. An engaging steady state is a contradiction

A region in balance is a solved game. In [a second toy model](models/cycles-toy.mjs), a region with calm surroundings always settles, and a careful player never collapses unless the outside world does.

**Change:** no resting point. The world has its own irregular cycles, and caution gets politically dearer as the people who remember the last collapse die. See [10](10-the-long-game.md).

### 15. "Fictional and undefined" still has to answer five questions

Money, law, trade, migration and technology all come from somewhere. **Change:** one unnamed Outside supplies all five and is never explained. See [01](01-vision.md).

### 16. A good forecast kills the vote it predicts

Showing the expected split beside every policy is right, and it should be instant. But Urban Empire showed its forecast too, and "already known" was its second commonest complaint. In [a small model](models/whipcount-toy.mjs), reading every seat leaves no open votes at all.

**Change:** the forecast is never complete. A strong office reads about 80% of seats, which settles three matters in four without a vote and leaves the rest open. See [13](13-votes-and-promises.md).

### 17. Whoever the player is, one fire shouldn't end the game

Draft 3 answered the colony ship with an undying Commissioner, and ended the game if their building fell. You preferred an abstract Administration living in real buildings, and that is better. **Change:** offices hold staff, records and reach. Losing them degrades or resets what a department can do, and the Administration can rebuild from the edge of the region. See [12](12-the-administration.md).

### 18. "No council" must not be a slower way to get a council

If refusing only delays the inevitable, the choice is fake. **Change:** three other answers, each with its own running cost and its own way of failing in the break. This is still unproven.

### 19. Councils that absorb blame invite an obvious abuse

Install a nobody, let them take the blame, replace them, repeat. You closed this yourself with two corrections: members are elected, not picked, and officials with no mandate can't carry blame. In [a small model](models/town-toy.mjs), rigging every election costs nothing if legitimacy is ignored, and drops trust from 47 to 36 if it counts. See [11](11-voice-and-council.md).

That creates a new risk. If free councils are better in every way, half the game is a trap. **Change:** ruling alone keeps every power in your hands, over rates, ordinances, markets, land and police. You can do things a council would never allow, and the simulation sends the bill later.

### 20. "Connect it to everything" can turn into noise

Fourteen systems each nudged by dozens of people is a pile of hidden modifiers. **Change:** councils get no special powers. They act through the same cases, contracts and petitions as everyone else, work on one project at a time, and a link counts only if it runs both ways and the player can see it. The prototype starts with four links.

### 21. Parties tend to come from the machinery, not the map

You suspected this, and the games I checked point the same way. In Shadow Empire the number of factions follows from how many leaders you employ. **Change:** no parties, and no substitute for them either. Grievances belong to neighborhoods, add up into town and regional issues, and hold the long memory that people no longer pass on. See [14](14-grievances-and-elections.md).

### 22. Averaging characters destroys them

You want a council's make-up to drive its behaviour, as characters do in Crusader Kings. The easy way to build that is to average the members, and it fails: with nine members, councils differ from each other about a third as much as people do, so they all feel alike. **Change:** each of a council's three jobs is done exactly as well as the one person who holds it, and the leader and the worst feud decide the rest. See [11](11-voice-and-council.md).

### 23. Automatic streets were one of the things players disliked about Urban Empire

You would rather not draw roads or zones, and you'd like the game to do it. The closest game to yours did that, and in its reviews about 22 players complain and about 5 are pleased. Their cities felt like somebody else's and all looked alike. **Change:** keep the automation, and replace what drawing gave people. The ground shapes each plan, a named director draws it with recognisable habits, and the pattern still matters in a break. See [17](17-planning-and-building.md).

### 24. If every warning is right, there is no decision

In my own five stories the person who objects is nearly always proved right. If the simulation does that, the best strategy is to obey every note. **Change:** some directors must warn loudly about nothing, and being wrong should cost them your attention later. See [18](18-what-the-stories-show.md).

## What I would not change

- **Statistical population instead of agents.** Right for the scale. The UK transport department's 2024 review found only one microsimulation land-use package in practical use, and cites one research group's "retreat from all-micro modelling". Expect some players to miss following one resident home.
- **Tight finance and politics as the only limits.** This is the strongest anti-genre choice in the pitch.
- **HR capacity limiting social actions.** Keep it. I extended it so that HR also controls how accurately you can read people.
- **One character system for cabinet and business.** Cheaper to build and better for the story.
- **A continuous map.** It makes neighborhoods, commuting and a centre that can move work.

## Procedural buildings are not a differentiator

Citystate Metropolis, made by one developer, already ships parameter-driven buildings and a crowd-based population it says passes a million. Pages I read describe no elections, factions or eras. Your distinct ground is the cast, the turn and the whole-life arc, so prototype those first and leave the renderer until later.
