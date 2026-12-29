# 11 Towns and councils

A town can have its own elected council, and each council behaves according to who is on it. You deal with councils. The people inside explain them.

Councils are optional. A player can go the whole game without creating one. What isn't optional is that [grievances](14-grievances-and-elections.md) build up, and that something has to be done about them.

## Towns come from how you build

Nobody declares a town. A **town** is a connected built-up area, and the settlement pattern decides how many there are.

| You build | You get | What it is like to govern |
|---|---|---|
| One dense city | One town and, if you allow it, one large council | One deal settles everything. One enemy can stop everything |
| Several separate towns | Several small councils | Easy to outweigh one at a time, hard to bring together |
| Sprawl | Towns that grow into each other | Fights over merging, borders and who pays |

- Each town is divided into **wards**: a neighborhood, several, or part of a large one. A ward elects one member.
- Everything outside an incorporated town is run by the Administration directly.
- When two towns meet they can merge or stay apart. In real cases, places often incorporate to avoid being annexed by a neighbour, to control growth, or to keep their taxes to themselves.
- **There is no mayor.** Councils share out their own work.

| Town population | Seats |
|---|---|
| under 8,000 | 1, a spokesperson |
| 8,000 | 3 |
| 25,000 | 5 |
| 75,000 | 7 |
| 250,000 | 9 (maximum) |

This also matters when the centre fails. A region of several towns loses one council. A region with one city loses its only one. See [12](12-the-administration.md).

### Breaking away

**Settled:** a comfortable district can split from its town and take its rates with it. It should be **rare and slow**. **Proposed:** how.

It needs all of these at once, for years:

- a clear edge, such as a river, a ridge or a railway
- services of its own, bought because [the shared ones fell short](14-grievances-and-elections.md#what-people-are-used-to)
- a grievance the town has left unanswered
- somebody able to speak for it

Each step shows long before the last one: private wells, a member who votes against everything, a petition, a draft [charter](#the-charter). That should take ten years or more, and mending any one of the four stops it. If it happens, the old town keeps the old pipes and loses its best payers.

Most regions should never see it. The threat is the useful part.

## Four answers to public pressure

People want a say when things go wrong and nobody listens. Each town can get a different answer.

| Answer | What you do | Good when | How it fails |
|---|---|---|---|
| **Satisfy** | Fix what they complain about. District offices, services, letters | Money is plentiful | Stops working the year the money stops |
| **Incorporate** | Give the town a council, with elections as free as you choose | You expect hard times | It says no when you are in a hurry |
| **Steer** | Favour quiet neighborhoods, split a protest, lean on an employer or the paper | Trouble sits in one or two places | The places you passed over find each other |
| **Force** | Ban meetings, arrest speakers | You are short of time | You can't see what is coming, and everything is your fault |

Do nothing, and in the end a town elects its own council, on terms it wrote and with a grudge.

A comfortable town may refuse the council you offer. In 1953 the residents of Oak Ridge, Tennessee, run by the US Atomic Energy Commission, voted self-government down, 4,584 to 1,120. Hong Kong's colonial government got through decades of rapid growth on advisory bodies and quiet opinion polling.

Three rules keep this a real choice:

1. **A freely elected council tells you the truth.** Under force people stop saying what they think, so grievances go out of sight, not down.
2. **A concession calms people as much as it is hard to take back.**
3. **Early terms are yours, late terms are theirs.** Incorporate a contented town and you write its powers. Wait for the rates strike and you sign what you are given.

### What an incorporated town takes on

- Its own local services, which frees your departments.
- Its own borrowing, which matters when yours is near its limit.
- Part of the credit and part of the blame.
- Its own borders, which become real in a break. It can refuse refugees, keep back fuel or ignore a quarantine.

## Reading a council

This is the main screen for local politics. Members are one click further in.

```
MILLBROOK COUNCIL           5 wards, free elections, next in 1933

  Jobs         Works: Voss     Money: Quill     Order and relief: Adeyo
  Led by       Voss
  Wants        the tannery kept, lower rates
  Split        Voss and Hallam, since the clinic vote
  Good at      works                    Bad at   money
  Legitimacy   strong
  Toward you   cool, and hardening
  Working on   keeping the tannery

  Grievances   tap water (you)      rents (the council)      smoke (the tannery)
```

A practised player reads that and knows what is coming: the tannery will be kept, and Quill will overpay for it.

### Jobs, not averages

You want the make-up of a council to drive how it behaves, and players to learn to read it. **There is one way to ruin that: averaging the members.** The more people you average, the more every council looks the same. I measured it in [a small model](models/town-toy.mjs), where one member alone varies by 0.29:

| Seats | Difference between councils, if ability is averaged | If each service is run by one job holder | Chance the ablest member has no job |
|---|---|---|---|
| 3 | 0.17 | 0.27 | none |
| 5 | 0.13 | 0.25 | 21% |
| 9 | 0.10 | 0.22 | 44% |

So nothing is averaged. Each council has three **jobs**: money, works, and order and relief. **Each job is done as well as the person who holds it.** Members share them out among themselves, by standing and friendship more than ability.

The last column is a gift. In a large council the best person is often on the back bench, and getting them into the right job is something you can work on.

### What drives a council

| Read this | It decides |
|---|---|
| **Who holds each job** | How well the town is run, service by service |
| **Who leads**: the member with most standing | What the council works on, and whom to bargain with |
| **The deepest split**: the worst relationship between two members | How often it stalls |
| **What most of them share** | Which rules it tries and which it refuses |

Some patterns a player will learn. None is coded as a type; they fall out of the four readings.

| Make-up | Tends to |
|---|---|
| Able but split | Run good services and agree on nothing new |
| Weak but united | Ask you for everything, sign bad deals, keep the crowd calm |
| One strong member, the rest weak | Decide fast through one person, and fall apart when they go |
| Low integrity in the money job | Contract prices creep up |
| Many who lived through the last break | Hoard, and vote for reserves |
| Able, united and hostile | Refuse, then organise the neighbouring towns |

### How many people is too many?

I argued last time that several councils would mean more people than a player could know. You answered that players will deal with the council and read its members when it matters, as in Crusader Kings. I think that is right, and I have dropped the cap on characters. A few hundred cost the simulation very little.

What stays scarce is the player's attention, so the limit moves there. **A council speaks with one voice, about one thing at a time.** It works on one project, chosen by whoever leads. It asks you only when it needs your money, your land or a change of rule. Six councils then ask about once every five minutes or so between them.

## Members

Every member is a full character with the ordinary [character sheet](04-governance-and-cast.md), friends and rivals.

| Trait | High | Low |
|---|---|---|
| **Administration** | About half the town's cases in their job never reach you | Permits pile up and land on your directors |
| **Negotiation** | Good terms from companies; can hold a crowd; moves credit and blame | Gives away ten years of rates to keep a mill that was staying anyway |
| **Technical** | Asks for the right bridge, spots a bad plan | The clinic opens before its water main |
| **Integrity** | Clean contracts | Paving goes to a cousin at 30% over |
| **Loyalty** | Takes blame for you and shares credit | Takes the credit and passes you the blame |
| **Ambition** | Wants the bigger job, then one of your departments | Content, and easily passed over |
| **Leaning** | Decides which rules they try | The same |

Chicago shows how far one local member can reach. By unwritten custom its alderpersons have controlled zoning, licences, permits, property-tax reductions, contracts and patronage jobs in their own wards. The same custom has produced real service for residents, and extortion charges.

**Some of them used to work for you.** An able director who left on bad terms may turn up on a council, knowing what you knew. See [Crossing over](04-governance-and-cast.md).

**Giving a member one of your departments.** You can offer a director's chair to a council member. It pleases their town and puts that department's failures in their name. It also means their town's pipes get mended first. After the 1900 hurricane, Galveston, Texas, replaced its government with five commissioners who each ran a department, and by the end of 1914, 383 cities had copied it. It faded because elected people weren't necessarily any good at running a service, and nobody was in overall charge.

## Credit and blame

Two scores move in every town with a council. **Trust** is what people think of the Administration. **Standing** is what a ward thinks of its member. A finished school or a dry tap is split between them.

> **What a council can carry = the powers it really has × its legitimacy.**

**Legitimacy** is how far residents believe the council is theirs. You pointed out that a centralised regime should find it harder to pass blame downwards, because its local officials have no mandate of their own. That is right, and there is direct evidence. In Russian cities the ruling party was punished more for a bad economy where mayors were appointed than where they were elected.

Then the people matter:

1. **Ability sets how far a member can shift it. Loyalty sets which way.** An able friend carries your blame. An able enemy hands it back with interest.
2. **Nothing disappears.** Blame that leaves you lands on them.
3. **Carrying blame for things they can't control turns them against you.**
4. **When their standing is gone, voters choose somebody else**, who may well have promised the opposite.

### The scapegoat trick closes itself

I worried that a player could seat a harmless nobody and let them take the blame. Your two corrections deal with it. You can't choose members unless you rig the election, and a rigged council has no legitimacy to carry blame with. The model, over 60 strained years:

| Elections | Trust in you, if legitimacy is ignored | Trust in you, if it counts | Blame the council carries |
|---|---|---|---|
| No council | 24 | 24 | none |
| Free | 47 | 47 | 42% |
| Managed | 47 | 45 | 26% |
| Sham | 47 | **36** | 6% |

Without legitimacy, rigging every election would cost nothing. How elections work is in [14](14-grievances-and-elections.md).

### What sharing power costs

An earlier [model](models/credit-toy.mjs) showed that handing a district everything was always best in a strained region, because it cost nothing. These costs have to bite:

- What gets built is **their** project, not yours.
- Powers can't be taken back for free. They become an [understanding](13-votes-and-promises.md).
- They put their town first. Someone else's main goes unrepaired.
- Standing is what people follow when the taps run dry. The better they are, the less they need you.

**Good councils cost you control, and bad ones cost you the town.**

### Powers: what you sign away

You start with every power in every town. **Incorporating a town means handing some over.** That is what makes ruling alone attractive: you can simply do things.

| Power | While it is yours | Once a council has it |
|---|---|---|
| **Rates** | Any level, any street, from tomorrow | Agreed once a year |
| **Ordinances** | Opening hours, licences, curfews, who may trade | They write their own |
| **Prices and markets** | Cap rents, fix prices, buy up the coal, license a single supplier | Not in their town without consent |
| **Land** | Take it at a price you set, clear it, rezone it | A fair price, a hearing and usually a vote |
| **Order** | Patrols, bans, arrests | Their own constables for daily matters |
| **Streets** | Draw, widen or close any of them | They draw their own, if [the charter](#the-charter) says so |
| **Works** | Renew and build in whatever order you like | Local repairs and pipes are theirs |
| **Trunk lines** | Yours | **Still yours, always** |

- **You choose which powers go**, if you act while the town is content. Wait for a strike and the town chooses.
- **A sham council holds none of them**, whatever its letterhead says.
- **Freedom isn't penalised by the rules. The simulation sends the bill.** Cap rents and landlords stop mending. Take land cheaply and the next company wants a guarantee. Fix the price of coal too low and it is sold somewhere else.
- **Trunk lines are leverage.** You can cut off a town's power or water. It works, and it goes in the record for good.
- **Your pencil gets shorter**, if you hand over streets. The town then draws them itself, in its own style. This is how the player feels power shifting without being told. See [17](17-planning-and-building.md#your-pencil-gets-shorter).

### The charter

**Your direction:** a council draws its own streets only if its charter hands that over. **Proposed:** the rest.

A **charter** is the file that creates a town. It lists the powers above, line by line. Streets are the line players will care about most, so it has a middle setting:

| The charter says | Who draws | What you can do |
|---|---|---|
| **Kept** | Your Planning director | Anything, as before |
| **Shared** | The council draws, you sign | Approve, send back or refuse. Refusing is public |
| **Handed over** | The council | Ask, pay or lean on them |

**You can write conditions into it**, in the same words as a [brief](17-planning-and-building.md#how-much-do-you-want-to-decide): "keep the terraces, nothing over four floors". So you can give a town its streets and still protect what you love about it.

**Why would anyone hand over streets?** A player who enjoys drawing never will, unless keeping them costs something. It should cost blame, not a penalty. A council can only carry blame for powers it has, so whoever keeps the streets also keeps every eviction, every flooded cellar and every road that was never widened. It is also something to bargain with: a town that is about to write its own terms may settle for this one.

**Taking streets back** later needs the council's consent. Without it you are breaking your word in public, and it stays in the record.

It is too early to balance this against free councils. What matters now is that each way of ruling lets you do things the other can't.

## Projects: events with an author

Each council is always working on **one thing it wants done**. Directors and company leaders work the same way.

| Kind of project | Goes well | Goes badly |
|---|---|---|
| **Build** something | A school half paid for by the mill | A tram spur to land a member owns |
| **Bring in or keep a company** | 400 jobs on fair terms | A ten-year rates holiday for a firm that was staying |
| **Change a rule**, in their town first | Milk inspection works, and three towns ask for it | A rent limit stops repairs, and it is in the record |
| **Expose** something | The paving ring is broken | A good director resigns over a false charge |
| **Look after their own** | Loyal streets, quick favours | Patronage, and a captured contract |
| **Hold**, in the break | A food store that is shared | A food store that is hidden |

**This replaces a deck of random events.** Weather, prices and disease come from the world. Everything else that happens has somebody behind it, who can be helped, bargained with or blocked.

A rule that works in one town is asked for in others. That is where new policy comes from, so there is still no list of laws to browse.

## What it connects to

**A link counts only if it runs both ways and the player can see it.** Otherwise it is a hidden modifier. Councils use the same cases, contracts, petitions and rules as everyone else, which is what makes this many links affordable.

| System | What the council does to it | What it does to the council |
|---|---|---|
| **Settlement** | Resists or invites growth, merges or refuses | Decides how many councils there are and how strong |
| **Grievances** | Settles them or lets them grow | Decide who gets elected |
| **Directors and cases** | Settles local cases; fights over whose pipe comes first | A bad director makes it look bad |
| **Trust** | Carries credit and blame | Standing rises and falls with it |
| **Companies** | Brings them in, keeps them, sells out to them | Campaign money, a job afterwards |
| **Land and building** | Redraws petitions, speeds or stalls permits | Landowners court it |
| **Infrastructure** | Wants new things with a plaque, resists renewals nobody sees | The burst main is its to explain |
| **Corruption** | Breaks a ring or lets it in | Can be captured |
| **Rules** | Tries reforms locally | A success makes its name |
| **Soundings** | A true reading of the town, if elections are free | You know what it wants |
| **Living memory** | Those who lived through a break defend the reserves | Each election, fewer voters remember why |
| **The Administration** | Its hall can take in your offices | Whoever hosts you gains |
| **The break** | Gets rationing obeyed, opens or hides stores | The first cut is in its name |
| **The record** | Names stay on bridges and mistakes | |

## How each answer changes the break

| Answer | First weeks | Later |
|---|---|---|
| **Free council** | Argues over every cut | A cut it stands behind needs little force |
| **Sham council** | Signs anything | Nobody follows it |
| **Satisfy** | Calm | Falls apart when money stops fixing shortages |
| **Steer** | Favoured places cooperate | They expect to be kept first |
| **Force** | Instant obedience | One police director's loyalty holds everything up |

## One town, three councils

It is 1931 in Millbrook. The tannery wants to leave and the mains are forty years old.

- **Adeyo leads, able and friendly.** She finds out the tannery is bluffing and offers it a spur in place of a tax break. She tells people the mains will take two years, and they believe her. You learn about both from the monthly report.
- **Voss leads, able and hostile.** The tannery stays on the same terms. The paper says Voss saved it from the Administration's neglect. The mains are your fault, and Eastfield's council has started writing to him.
- **Quill holds the money, weak and well-meaning.** He promises the tannery ten years without rates. It was never leaving. The mains case sits on his desk until one bursts in January.

Same town, same simulation, and nobody has voted on anything.

## What could go wrong

- **Too much happens without the player.** If an able council runs everything, the player watches. The costs above have to bite.
- **Reading a council may be guesswork.** Test it: show a player five council cards and ask what each will do. If they do no better than chance, the readings are wrong.
- **Fourteen links may read as noise.** Start with four: grievances, cases, credit and blame, and companies.
- **One settlement pattern may turn out best.** Compact and scattered regions should each be the wrong choice sometimes.
- **Steering and force are unpleasant to play well.** That is intended. The game must record them plainly and never reward them with a joke.
