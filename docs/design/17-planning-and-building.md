# 17 Planning and building

How the region gets built when you would rather not draw roads. This answers the biggest gap in [the first story](15-one-regions-story.md).

**Your direction:** automatic by default, with hand tools for those who want them. Roads follow the ground. People settle unplanned land by themselves. A dragged area fills with streets and lots in a chosen pattern. Department heads matter at every step. **Proposed:** everything else here.

## In short

**You say what and where. The departments work out how.** A place can start in three ways:

| Who starts it | What you do | Example |
|---|---|---|
| **People settle** | Nothing | Shacks along the trail to the quarry |
| **Someone proposes** | Read, change, approve | A director, company or council wants forty hectares upriver |
| **You mark an area** | Drag, pick a pattern, approve | "Modest houses up the north slope" |

All three make the same streets and the same paperwork, so you can mix them freely or never touch two of them.

## This has been tried, and players disliked it

Urban Empire also had you drag out a district and filled in the streets. I searched its 893 English Steam reviews for comments on this. About 22 complain and about 5 like it. This is a keyword search, so treat the counts as rough.

| Complaint | In their words | What was missing |
|---|---|---|
| It isn't mine | "cities which were made by themselves when you ordered" | Authorship |
| It is all the same | "You build your city by dragging a grid to make a district, so your cities don't feel very unique or organic" | The ground |
| One choice wins | "Use dense grid. Always dense grid" | Consequences |
| Nobody can explain it | "Half of this game is trying to figure out why the roads are DOING THAT THING?!" | A reason |

You are in the other group: "not a fan of drawing out roadways", as one of the five put it. The lesson is that automating the drawing is fine, but drawing was supplying four things, and each needs a replacement:

1. **The ground shapes every plan**, so no two places match.
2. **A person drew it**, with habits you can recognise.
3. **The pattern still matters forty years later.**
4. **Every odd thing has a reason, and usually a name.**

The rest of this doc is those four.

## What happens by itself

1. **Somebody builds** where the ground is good: flat, dry, near water, work, a road or other people. A little randomness keeps it from looking computed.
2. **They reach the nearest road by the easiest way**, counting slope. So paths bend round hills, and new paths join old ones instead of running beside them.
3. **Use makes roads.** A trail that carts use becomes a lane, then a street.
4. **Land beside a road is divided into lots**, narrow and deep where land is dear.
5. **Corners fill first**, usually with a shop.
6. At about 500 people the place gets a name.

A published method for generating villages works much like this. Its authors stress that a new road attracts settlers and new houses extend the road, so the two have to grow together.

**One rule sets how free this is**, for the region or for any part of it:

| Setting | Who may build | Suits |
|---|---|---|
| **Open** (default in 1900) | Anyone, anywhere sensible | Players who like to be surprised |
| **By permit** | Only beside a road, or on an approved plan | The middle |
| **Only where drawn** | Nobody without your plan | Players who want every street to be theirs |

Stricter settings need more Planning staff and more [reach](12-the-administration.md). Where your reach ends, people build anyway.

**Unplanned places are cheap now and dear later.** Pipes are hard to add between houses that are already there. In Tanzania, areas laid out with basic services before anyone moved in ended up with better housing decades later than nearby areas that weren't. In Chile, improving informal settlements where they stood cost about a third less per household than moving people, and only that route brought lasting gains. So the order is: plan ahead if you can, improve if you didn't, and clear only with a reason.

## Marking an area

1. **Drag a shape.**
2. **Pick a pattern**, or leave it to Planning.
3. **A ghost plan appears** when you let go, laid over the ground. In the [experiment](19-planning-experiment.md) that takes about 0.3 seconds.
4. **Nudge it.** Change the block size or the main street's direction. Pin something: *keep* this wood, *aim at* the bridge, *leave room for* a square.
5. **Send it round** the departments (below).

You can pick up the pencil at any point and draw one street by hand. The plan refits around it.

**No dice in the drawing office.** The same area, the same instructions and the same director always give the same plan. To get another, change the instructions or ask someone else. Otherwise players will redraw until something pretty comes up, and planning becomes a slot machine.

**To connect two places**, click both ends. Works offers two routes, such as the short steep one and the long gentle one. You choose, bend it or draw your own.

**What the ghost shows** (your direction): lots, not buildings. Who builds what comes later, and it isn't Planning's to promise. Only what the Administration builds itself, such as a school or a station, appears as a building. Streets are drawn in full, because they are what you are really deciding.

### Streets

**Proposed.** A street is a short list of strips from one side to the other: pavement, trees, kerbside standing, lanes, and a surface. The plan, the ghost and the finished street all draw from the same list, so what you approve is what you get.

| Hand | Ordinary street | What it is good for |
|---|---|---|
| Falk | 10 m: pavements, two lanes, stone setts | A bit of everything, cheaply |
| Amsel | 5 m: one shared strip of gravel, no kerb | Cheap now. No room for a tram, a sewer trench and a fire engine at once |
| Kettering | 14.8 m: pavements, trees, standing, two lanes, asphalt | Expensive now. Has room for whatever 1950 brings |

**Width means two things, and a plan declares both.** The *right of way* is the public parcel, from lot line to lot line. The *section* is what gets laid inside it: lanes, pavements, trees, surface. The widths above are rights of way.

The section can be changed for money. The right of way only grows by buying the house fronts, so **it is the longest promise in the game**. A wide one with a narrow road down the middle is how you leave room for a tram nobody has asked for yet.

### Lots

**Proposed.** Lots keep their area, not their shape: narrow and deep on long blocks, wedges on bends and round dead ends. Neighbours meet along one line, and the ground behind goes to whoever backs onto it. This matters more than it sounds, because it decides whether anything but a grid can be dense. The numbers are in [19](19-planning-experiment.md).

### What a plan declares

**Your direction:** Planning sets the rules and the ground, and the buildings are generated to fit them. **Proposed:** the split below.

| Planning declares | Building generation decides |
|---|---|
| Lots, rights of way, street sections | The structure on each lot, whatever the lot's shape |
| Where retaining walls and bridges go, and how big | What they look like |
| Building codes, if any: setbacks, height, how much of the lot is covered | Style, age and wear |

Codes should stay few. If a player can't see a rule from the air, leave it out. Setbacks and height pass that test easily.

### Patterns

| Pattern | Good at | Bad at | Decades later | In a break |
|---|---|---|---|---|
| **Grid** | Flat land. Quick, cheap, easy to extend | Slopes: steps, cuts and floods | Easiest to rebuild and thicken | Many ways round a blockage. Hard to seal |
| **Curvilinear** (follows the ground) | Hills, drainage, views | More road per house, odd lots | Keeps its value. Hard to thicken | Slow for trucks, safe from floods |
| **Dendritic** (branches off one road) | Quiet, cheap for whoever builds it | Everything depends on one or two junctions | Awkward to serve by tram | One blockage cuts most people off. Easiest to seal |
| **Superblock** | Mills and estates. Little road, one boiler | One owner, few entrances | Wears out all at once | Easy to heat, fairly easy to seal, all or nothing |
| **Organic** (it just grew) | Free. Mixed uses, close neighbors | Pipes, fire engines, addresses | Loved or cleared | Rarely cut off. Four or so ways in. People know who needs help |

Most of this is my reasoning from how street networks work. Blockages and ways in were measured on [generated plans](19-planning-experiment.md), where the planner mattered as much as the pattern. One claim has outside evidence: **street patterns last.** A study of roads worldwide calls the layout "an essentially permanent backbone", and finds that places with poorly connected streets go on building them.

Grids also have a quiet advantage in paperwork. In part of Ohio, some land was surveyed in squares and the land next to it by trees and streams. The squares went with higher land values, more roads and fewer legal disputes. That suits [what happens when Planning loses its records](12-the-administration.md): a grid can be worked out again from two corners, and a lane can't.

If one pattern turns out to be best everywhere, this has failed the way Urban Empire did.

### What you place yourself

**You place the bones: trunk roads, railways, stations, bridges, harbours, reservoirs, squares and big parks.** There are few of them, they last for the whole game, and everything else grows round them. A station is a better toy than a street, because you put down one thing and watch a quarter form.

## Every plan goes round the cabinet

This is where your directors come in. A plan is a **file**. It goes from desk to desk, and each director clips a note to it.

```
NORTH SLOPE        38 hectares, about 900 homes        March 1908

  Planning    I. Falk      Terraces along the hill. Leave the gully open, it runs in spring.
  Finance     A. Loy       410,000 to 480,000. Works' last four came in a fifth over.
  Works       T. Renn      A grid would cost a quarter less. My crews know grids.

  Approve        Send back to a desk        Change it        Refuse
```

**The decision is whom to believe.** Falk is right about the gully, Loy is right about Renn, and Renn is right about the money.

### Four desks, four questions

The obvious version is a quality bonus from each director, multiplied together. That would be dull, and you could never see it. Instead each desk settles a different thing and leaves a different mark on the map:

| Desk | The question | A good director | A weak one | Where it shows |
|---|---|---|---|---|
| **Planning** | What is drawn? | Reads the ground, leaves room for later | A neat plan with a flaw, which another desk's note may name | The shape of the streets |
| **Finance** | What do you think it will cost? | A narrow range, and right | A wide range, or a cheerful one | The debt |
| **Works** | What do you really get? | As drawn, on time | Late, thin, cheap underneath | Sinking roads, slipped banks |
| **Utilities** | How long will it last, and who is connected first? | Pipes sized for forty years, laid before the paving | Sized for today, so the street is dug up twice | Trenches, standpipes, dim lights |

In v1, Works and Utilities are one director, so roads compete with sewers for one person's attention. That is a reason to split them later, and a reason their director won't want you to.

Finance's cheerful range is realistic. In a study of 258 transport projects, costs ran over by 45% on average for rail, 34% for bridges and tunnels and 20% for roads. Slow projects ran over most.

Other desks add a note only when they have something to say: Health about drains, Economic Development about a company that wants the site, Order about who already lives there.

### Hands

**Every Planning director has a hand**: a favourite pattern, a block size, a street width, how closely they follow the ground, whether they leave squares. Works directors have one too, in what they build well and what they cut short.

- **Hiring shows it.** Three candidates each draw the same piece of your own ground, and you pick a drawing. It teaches the whole system in ten seconds.
- **The map keeps it.** Skilled players will look at a quarter and say who was in office, the way tree rings show wet years.

This costs little to make, because a hand is a few settings and rules, and it answers "all the same" better than more patterns would. Three hands [now exist](19-planning-experiment.md). Give each director **one thing they will argue for**, such as an old path or an open gully.

### Who decides the look?

**Your worry:** character this deep could take the look of the town away from the player. It is a fair one. An earlier draft gave each director one thing they "never give up", and said you could have another pattern "with less of a feel for it". Both could spoil the look of your town because of a person you hired.

**The rule: you own the look, and a director fills in what you leave blank.** You agreed it for your own staff. The levers below are still proposed. Every setting in a plan is looked up in this order, and the first answer wins:

1. **What you drew or pinned**
2. **The brief** for that area, or for the whole region
3. **The director's habit**

So a player with no opinions gets a town with an author, and a player with strong ones gets the town in their head. Your ways to steer, from lightest to heaviest:

| Lever | Reaches | Costs |
|---|---|---|
| **Point at a street and say "more like this"** | One plan, or a whole brief | Nothing |
| **Write the look into the brief**: pattern, street width, trees, how close houses stand | Everything from now on | Nothing, unless it crosses the one thing they argue for |
| **Overrule a note** | One plan | Your initials in the file, and some of their goodwill |
| **Draw it yourself** | One street | Your time |
| **Hire someone else** | Everything left blank | [Mandate](04-governance-and-cast.md), and whatever the last one knew |

**Consequences land on people, not on the picture.** Overrule Falk about the gully and it gets built over, exactly as you asked. She says so in the file, remembers it, and after enough of these she leaves. When the gully floods, her note is on top.

**Skill is not taste.** Skill is reading the ground, honest drains, junctions that work. Taste is grids or curves. A skilled director draws your taste better than a poor one who shares it. So a player with a strong vision hires for skill and writes a full brief, and a player without one hires the drawing they like.

**A few candidates, not a long list.** With twenty to choose from you would shop for your own taste, and the person would stop mattering. Three at a time is enough if you can send them away, ask for a style, and wait some months for three more. Who applies depends on your reputation.

**Losing the pencil belongs to towns, not to your own staff.** A town draws its own streets only if [its charter](11-voice-and-council.md#the-charter) hands that over.

**The danger on the other side:** if steering is free, directors become wallpaper. So a director needs other ways to be somebody, which is the next section.

**How to test it:** pick a picture of a town, write one brief for it, and give it to all three hands. All three should come out looking like the picture. If you can still see Kettering in it, the rule isn't working.

The amounts can wait. The order can't, because the planning engine has to record where every setting came from.

### More than a drawing

**Your question:** how else can a Planning director show who they are? **Proposed:** five ways. None changes the look of the town unless you say yes.

| | What it changes | How the player meets it |
|---|---|---|
| **What they notice**, and what they miss | What you know | Notes, surveys, remarks on streets you drew yourself |
| **How they get it done** | Who resents it | The time it takes, and the grievance it leaves or doesn't |
| **What they let through** | What moves in | Permits, and the log of what was decided without you |
| **What they long for** | What you are offered | One pet plan that keeps coming back |
| **What they name** | What it is called for good | Street names, and the lettering on their maps |

You draw a street down to the river, through a row of old cottages. All three directors put it exactly where you drew it.

| | Ines Falk | Dov Amsel | Maud Kettering |
|---|---|---|---|
| **Clips a note** | "There is a spring under number nine." | "Eleven families. Two won't go." | "Aim it at the church and it will be on postcards." |
| **Doesn't mention** | What it will cost | That two carts can't pass | That anybody lives there |
| **Clears the way** | Waits for the leases to end. Two years | Knocks on every door. Eight months | Sends notices. Six weeks, and a grievance |
| **Lets through** | Anything, except near water | Nearly everything, including a still | Nothing on the front street. Never looks behind it |
| **Keeps asking for** | The wood above the town, before anyone wants it | A covered market | An avenue to the station |
| **Names it** | Spring Lane | Cottage Row | Exhibition Road |

**The first two matter most.**

- **What you aren't told has a reason.** They didn't see it, didn't care, or didn't think it worth telling you, and all three change with experience and with how you treat them. The table shows one day in their lives, not a fixed type. See [21](21-directors-in-person.md).
- **The same street can make different enemies.** Which way it was done goes into the neighborhood's [grievances](14-grievances-and-elections.md), and so into who gets elected. That joins the cabinet to the councils without touching the map.

**Pet plans go in a drawer.** One per director, raised again only when something has changed. Refuse it and it stays on file. Somebody may find it forty years later, when the land is empty.

**As a town takes over its own drawing, your director turns from drawing to persuading.** A council that respects them runs its new street up to meet yours. One that doesn't stops it a field short.

**Where this could fail**

- **If the notes are always right, you just obey them.** Somebody who knows a subject well also raises false alarms about it. Sometimes there is no spring.
- **Permits can turn into a hidden modifier.** Leave them out unless you can see the result on the map or in the log.
- **Names are charm, not character.** They are nearly free, so do them, but they can't carry it alone.

**All five work for other chairs too**, with permits swapped for whatever that desk waves through. Finance and Works are worked out in [21](21-directors-in-person.md). That makes this more useful than hands, which only ever suited Planning and Works.

**The cheap test:** one identical drawing, three files. If a player can tell whose is whose, character never needed the drawing.

### Pairs

Two directors who like or hate each other should be visible from the air.

| Pair | Get along | Don't |
|---|---|---|
| **Planning and Works** | Built as drawn | Works "corrects" whatever you didn't draw or pin, and you hear afterwards |
| **Works and Utilities** | Pipes go in, then paving | New street, then a trench down the middle of it |
| **Finance and Works** | Honest estimates | Works quotes low, starts, and asks for the rest |
| **Planning and Economic Development** | Land is bought before the news is out | Somebody's cousin buys it first |

### Crews

Works has a fixed number of crews, visible on the map. **New streets and old repairs use the same ones.** That is the only brake on building, and it ties the good years to the bill. The line *Crews: 5 building, 1 repairing* tells a careful player what is coming in thirty years without a word of warning.

## How much do you want to decide?

| You give | It lasts | Example |
|---|---|---|
| **A brief** | Years | "Grow north. Modest houses, keep the woods. Up to 400,000 a year" |
| **An area** | One plan | A dragged shape and a pattern |
| **A line** | One street | Drawn by hand |

**A brief is how you play without zoning.** Your Planning director then files their own plans, approves the small ones and brings you the ones with an argument in them. Everything they settle goes into **Decided without you**. The better the director, the less you need to look.

So most growth can happen without hand-placing anything, and the skill moves into choosing people and wording briefs.

## Your pencil gets shorter

You said the changing balance between the Administration and the councils is what pulls you in. Building is the best place to feel it, because it is what players do most.

- **1900.** You can draw every street in the region.
- **A town incorporates.** If [its charter](11-voice-and-council.md#the-charter) hands over streets, they are drawn in the hand of whoever has the works job. You keep trunk roads and trunk pipes. You can ask, pay or lean on them.
- **1950.** If you gave the streets away, half the map draws itself in five different hands, and you are drawing the lines between. If you kept them, every street is yours and so is every complaint.
- **A council collapses, or a town comes back to you.** So does your pencil, and so do its pipes.
- **The centre falls.** No land titles, so nobody can draw there at all.

No menu says power has shifted. Your main tool just reaches less far.

## Paper

You imagined policies and events as paper reports with notes clipped on. I think that should be the whole decision interface, because the file already carries plans, petitions, rules, complaints and emergencies.

- **A file never closes.** Bills, photographs and angry letters get added to it. Click a street and its file opens. A neighborhood's record is a drawer of them.
- **Notes are how you know your directors.** One opinion, a dozen words, signed. Over the years you learn who worries and who sells.
- **You can overrule a note.** It stays in the file with your initials on it.
- **You can also take one out.** The paperclip leaves a rust mark. A disloyal Chief of Staff can do the same before you ever see the note, and the mark is your only clue.
- **In a break, paper runs short.** Notes come on the backs of old plans.
- **When an office burns, its files go.** The replacement begins: *original lost*.

**Where I would hold the line:**

1. **Paper is for decisions, not controls.** Budgets, sliders and map layers stay plain and fast. Hunting for a number in a typed report is charming once.
2. **The layout never moves.** Letterhead, type and paper age with the years. The approve button stays put, as [06](06-eras-and-art.md) already says.
3. **Plain type is one setting away** for anyone who can't read handwriting.
4. **Opening a file stops the clock.** Nobody should lose a town because they read slowly.

## The first hour

A decision every two to three minutes, with no tutorial.

| Minutes | You |
|---|---|
| **0 to 5** | Choose where to land. Hire a Planning director from three drawings of the same hill |
| **5 to 15** | Mark the first area, or give a brief and watch. A trail to the quarry appears by itself |
| **15 to 25** | A company's ghost plan arrives, and two directors disagree about it in the margin |
| **25 to 35** | The place gets a name. There are shacks in the gully. Leave them, pipe them or clear them? |
| **35 to 50** | Place the station yourself. Land prices jump round it. The first job comes in over budget |
| **50 to 60** | First complaint. First choice between a new street and an old pipe. Somebody proposes a fifth desk |

**What should feel good:** the ghost turning into scaffolds, then roofs, then lit windows. A curve that fits the hill exactly. A square you left room for, full on a market day twenty years on.

## What could go wrong

- **The toy disappears.** If plans arrive finished, the player's hands have nothing to do. Watch whether people *want* to nudge the ghost. If they only click approve, it has failed.
- **A flaw reads as a bug.** Players blame the software first. Every flaw needs a name on it before or soon after.
- **The layouts have to be good.** A capable director must beat a player's quick sketch, or automation is a punishment. This is probably the hardest technical work in the doc.
- **The same argument every time.** A director adds a note only when it would change something.
- **Directors as obstacles.** A note never blocks you. It costs time, money or somebody's opinion of you.

**The cheapest useful test was a picture**, and it is built: three directors draw the same hill in five patterns each. Can you tell who drew which, and do you like looking at them? The test and results are in [19](19-planning-experiment.md). It can't say whether nudging a plan is fun.

## For version 1

Grid, curvilinear and organic. Superblock and dendritic come next, though all five came out of one tool in the experiment, so leaving two out may save little. Briefs, areas and hand-drawn streets from the start, because they are three ways into one tool.
