// The same news in another temper. What stands here goes behind the lists of the other files, under the same keys, and
// is
// said only while the editor is in that temper (trade/press/mood.mjs):
//   angry      how people fare is bad, and the Administration is to blame for it. He no longer reasons with the
//   Offices:
//              he accuses them, asks by what right, and prints the date. Angry as a paper of 1904 is: cold, exact, with
//              "we protest" and "how long?", and never a word that he would have to take back
//   cross      something is wrong and he says so; angry is cross as well
//   pleased    things go well, and he gives credit for it, a little grudgingly
//   glad       they go very well. He is proud of the place, and generous; glad is pleased as well
// Whoever says nothing of his temper is in none, and that is how the other files speak. How the Administration is
// called
// is in `called`, and the leading articles are `grievances` and `blessings`.
// The rules of index.mjs hold here as well.

const TOWNS = {
  // ---- Roads
  'road-done.head': [
    ['angry', 'One road mended'],
    ['angry', 'At last, a road'],
    ['glad', 'Another good road for the district'],
    ['glad', 'The district gets its road'],
  ],
  'road-done.bank': [
    ['cross', 'It has been long enough in coming'],
    ['glad', 'Well planned, and well laid'],
  ],
  'road-done.line': [
    ['angry', 'We know of others'],
    ['glad', 'A cheer for all who had a hand in it'],
  ],
  'road-done.tell': [
    [
      'angry',
      'The road from {a} to {b} is open, and may be used without danger to life. We set it down because it is true, and because we have so little else of the kind to set down.',
    ],
    [
      'glad',
      'There was bunting at both ends when the road from {a} to {b} was opened[, all {km} of it]. The first waggon over it was pulled up every few yards by people who wanted to walk beside it.',
    ],
  ],
  'road-done.view': [
    [
      'angry',
      'One good road does not buy a pardon for the rest. Let them go on to the next, and let them not stop for congratulations.',
    ],
    ['angry', 'They can do it, then. That is the worst of it: they could have done it at any time.'],
    ['glad', 'A district that makes roads like this one has made up its mind to get on.'],
    ['glad', 'We have not always been gentle with the Offices. Today we shake hands.'],
  ],
  'road-mud.head': [
    ['angry', 'A road unfit for cattle'],
    ['angry', 'A disgrace to the district'],
    ['angry', 'Is this what we pay for?'],
    ['pleased', 'A bad place in the road'],
  ],
  'road-mud.bank': [
    ['angry', 'Who will answer for it?'],
    ['cross', 'The carters have had enough'],
  ],
  'road-mud.tell': [
    [
      'angry',
      'The road from {a} to {b} has been let go until it is no road at all. A carrier charges {times} times the proper price to take a load over it, and nobody who has seen his horse down in it will call him greedy. This was a sound road once. It was not lost in a night.',
    ],
    [
      'angry',
      'Anybody who doubts what neglect costs may put on his boots and walk from {a} to {b}. He will come back without one of them. A load by that road costs {times} times what it should, and every loaf and every scuttle of coal that comes by it has paid the difference.',
    ],
    [
      'pleased',
      'It is a pity to have to say it, when so much has been done elsewhere, but the road from {a} to {b} has gone to mud. Loads by it cost {times} times the proper price. We do not doubt that it will be seen to.',
    ],
  ],
  'road-mud.view': [
    [
      'angry',
      'We charge the Offices with this road, by name and in print, and we shall do so in every issue until it is mended.',
    ],
    ['angry', 'The rates were called for on the day. Where are the stones?'],
    ['glad', 'The men who made the other roads have only to be told.'],
  ],
  'road-ruts.head': [
    ['angry', 'Going the way of the others'],
    ['angry', 'Another road let go'],
    ['glad', 'A stitch in time'],
  ],
  'road-ruts.tell': [
    [
      'angry',
      'Now it is the turn of the road from {a} to {b}. The ruts are a foot for whoever likes to measure, and carting costs {times} times what it ought. We have seen how this ends. So have the Offices, for they have let it happen before.',
    ],
    [
      'pleased',
      'The road from {a} to {b} is beginning to rut, and a load costs {times} times what it did when it was sound. A few cartloads of stone now would save a great many later.',
    ],
  ],
  'road-ruts.view': [
    ['angry', 'Nobody can plead that he was not told. We are telling them.'],
    ['glad', 'We mention it as one mentions a loose button to a well dressed man.'],
  ],
  'road-right.note': [
    ['angry', 'The road from {a} to {b} has been patched, and not before time.'],
    ['glad', 'The road from {a} to {b} is as good as ever. That was quick.'],
  ],
  // ---- The rates
  'rates-up.head': [
    ['angry', 'They want more'],
    ['angry', 'The rates: it is an outrage'],
    ['angry', 'Squeezed again'],
    ['glad', 'The rates are to go up'],
  ],
  'rates-up.bank': [
    ['angry', 'For what? We ask it in the name of everybody who pays'],
    ['angry', 'It comes out of your pocket'],
    ['glad', 'There is something to show for it'],
  ],
  'rates-up.line': [
    ['angry', 'How long is this to be borne?'],
    ['cross', 'Hold on to your purse'],
  ],
  'rates-up.tell': [
    [
      'angry',
      'It was {was0} in the pound, and it is to be {now}. No meeting was called, and the reason that is given would not satisfy a child. Widows will pay it, and men on short wages, and shops that do not take enough in a day to light the window.',
    ],
    [
      'angry',
      'The demand will be {now} in the pound, where it was {was0}. The Administration has looked at a district with its belt already drawn to the last hole, and has made another hole.',
    ],
    [
      'glad',
      'Nobody likes it, and we do not pretend to. The rate goes from {was0} to {now} in the pound. But whoever goes about the district can see where the last of it went, and most people would sooner pay for a thing than go without.',
    ],
  ],
  'rates-up.more': [
    ['angry there', 'In other places they ask {there}. People know it, and they can read a railway time table.'],
  ],
  'rates-up.view': [
    [
      'angry',
      'We protest. We do so in the plainest words that we have, and we invite every ratepayer who can hold a pen to do the same.',
    ],
    ['angry', 'There is a point at which a rate becomes a fine for living here. We have come to it.'],
    ['glad', 'They have earned a hearing. Let them not earn another before we have got over this one.'],
  ],
  'rates-down.head': [
    ['angry', 'A little of our own back'],
    ['glad', 'Lower rates, and no worse for it'],
  ],
  'rates-down.tell': [
    [
      'angry',
      'The rate is to be {now} in the pound, and no longer {was0}. The Administration will expect to be thanked. We do not thank a man for taking his foot off ours.',
    ],
    [
      'glad',
      'The rate comes down from {was0} to {now} in the pound, and it comes down in a district where the lamps are lit and the accounts are paid. There are not many towns that can say as much, and we hope that they hear of it.',
    ],
  ],
  'rates-down.view': [
    ['angry', 'It is the first sensible thing to come out of that building for longer than we care to reckon.'],
    ['glad', 'This is good housekeeping, and we know of no higher praise.'],
  ],
  // ---- Houses
  'homes-done.head': [
    ['angry ours', 'A few roofs, at last'],
    ['glad', 'The district is building'],
    ['glad', 'Smoke from new chimneys'],
  ],
  'homes-done.tell': [
    [
      'angry ours',
      'Finished, after everything: {list}. People who have waited so long will forgive the smell of the paint.',
    ],
    [
      'glad',
      'There is light in the windows of {list}, where there was a heap of sand. Curtains went up the same evening. It is a fine thing to live in a place that other people want to live in.',
    ],
  ],
  'homes-done.view': [
    ['angry ours', 'It is a beginning. It ought to have been made long since.'],
    ['glad', 'If anybody asks what the district is coming to, we can show him.'],
  ],
  'empty-houses.head': [
    ['angry', 'They have gone, and no wonder'],
    ['angry', 'Knock, and nobody answers'],
    ['angry', 'What has become of {place}?'],
    ['pleased', 'Room for more at {place}'],
  ],
  'empty-houses.tell': [
    [
      'angry',
      'There are {n} empty houses at {place}, out of {homes}. There were families in them. Ask at the Offices where they went, and a clerk will look in a drawer. Ask at the station, and the porter can tell you, for he put their boxes in the van.',
    ],
    [
      'cross',
      'Of {homes} houses at {place}, {n} stand empty. The nettles are up to the sills. A street dies from one end, like a hedge, and somebody ought to be looking at the other end.',
    ],
    [
      'pleased',
      'There are houses to be had at {place}: {n} of them, out of {homes}. In a district that is doing as well as ours they will not be empty long, and whoever comes first may choose.',
    ],
  ],
  'empty-houses.view': [
    ['angry', 'People do not leave a place that is looked after. We say no more, because there is no need to.'],
    ['glad', 'We have work, and here are the roofs. It only wants somebody to say so in the next county.'],
  ],
  'full-houses.head': [
    ['angry', 'Families in the scullery'],
    ['glad', 'They will not stop coming'],
  ],
  'full-houses.tell': [
    [
      'angry',
      'Every house at {place} is taken, all {homes}, and people are lying on other people’s floors. It has been known at the Offices for as long as it has been known anywhere. They have been told of it by us and by others, and have written it down.',
    ],
    [
      'glad',
      'There is not a house to be had at {place}. All {homes} are taken. It is a trouble, but it is the trouble of a place that is getting on, and we had sooner have it than the other kind.',
    ],
  ],
  'full-houses.view': [
    ['angry', 'If it takes more than this to make them build, we should like to be told what it is.'],
    ['glad', 'Let us have bricks. They will be paid for in rent before the mortar is dry.'],
  ],
  'sharing.view': [
    ['angry', 'This is what a rate looks like from underneath: a bed moved into another family’s kitchen.'],
  ],
  'worn.head': [
    ['angry', 'Roofs that nobody mends'],
    ['cross', '{place} is falling to bits'],
  ],
  'worn.tell': [
    [
      'angry',
      'We went down the worst street in {place} and counted, and stopped at {n}. Sacking in the windows, slates in the gutter, doors that are lifted and not opened. People are asked for rent for this. They are asked for rates on it too.',
    ],
  ],
  'neglect.note': [
    ['cross', 'More landlords have put away the ladder. They say that the place is not worth a slate.'],
    ['angry', 'Roofs are being left to go. Nobody mends what he means to leave.'],
  ],
  'pulled.note': [['angry', 'More walls down. There will soon be a fine view.']],
  // ---- Shops, and who comes and goes
  'shops-shut.head': [
    ['angry', 'Shutters up, and up, and up'],
    ['angry', 'The high street is dying'],
  ],
  'shops-shut.tell': [
    [
      'angry many',
      '{n} shops have put up their shutters {where}. A shop is the first to know when there is no money about, and the last to say so, because it frightens the customers. They have nothing to lose by saying it now.',
    ],
  ],
  'shops-shut.view': [
    ['angry', 'The Offices do not keep a shop. We sometimes wonder whether any of them has ever been into one.'],
  ],
  'shops-shut.note': [
    ['cross one', 'Another shop has shut. There was nobody to serve.'],
    ['angry many', '{n} more shops have shut {where}. It passes without remark now.'],
  ],
  'shops-open.head': [['glad', 'Trade is brisk, and room is wanted for it']],
  'shops-open.tell': [
    [
      'glad many',
      '{n} new shops have opened {where}, and every one of them had somebody waiting on the step. People have money in their pockets here, and shopkeepers have noses.',
    ],
  ],
  'shops-open.note': [
    ['angry many', '{n} shops have opened {where}. Brave people.'],
    ['glad one', 'A new shop, with a queue at it.'],
    ['glad many', '{n} new shops {where}, and all of them busy.'],
  ],
  'flitting.head': [
    ['angry', 'They are leaving us'],
    ['angry', 'Who will be left?'],
  ],
  'flitting.tell': [
    [
      'angry',
      'These are not idlers who are going from {place}. They had work, and they have given it up, sold the mangle and taken a ticket.[ A month’s pay is worth {here} here when all is paid, and {there} elsewhere.] They did the sum on the back of a rate demand, and it was not a hard one.',
    ],
  ],
  'flitting.view': [
    ['angry', 'We used to ask what was wrong with people who left. Now we ask what is wrong with us, who stay.'],
  ],
  'folk-down.head': [
    ['angry', 'We are being emptied'],
    ['angry', 'Fewer and fewer'],
    ['angry', 'The long road out of {place}'],
  ],
  'folk-down.tell': [
    [
      'angry',
      'A year ago {before} people lived at {place}. Today it is {people}. No sickness took them and no flood. They were driven out by what it costs to live here and what there is to be had for it, and both of those are somebody’s business.',
    ],
    [
      'cross',
      '{place} had {before} people a year ago, and has {people} now. The school has room to spare. So has the churchyard, for they do not stay long enough to need it.',
    ],
  ],
  'folk-down.view': [
    ['angry', 'We ask those who govern us to read that again, and to tell us what they did while it was going on.'],
  ],
  'folk-up.head': [
    ['glad', 'The place to be'],
    ['glad', 'They have heard of us'],
    ['glad', '{place} is growing'],
  ],
  'folk-up.tell': [
    [
      'glad',
      'There were {before} people at {place} a year ago, and there are {people} now. They come for the work and they stay for the rest of it. An old man who remembers when it was a pump and a duck pond says that he has given up learning names.',
    ],
  ],
  'folk-up.view': [['glad', 'People vote with their boots, and these have voted for us.']],
  // ---- Who cannot be paid
  'unpaid.head': [
    ['angry', 'Bankrupt in all but name'],
    ['angry', 'They cannot pay their own people'],
  ],
  'unpaid.view': [
    [
      'angry',
      'Any shopkeeper who did this would have the bailiffs in. We want to know who signed for what, and when, and we want it read out in public.',
    ],
  ],
  'court.view': [
    [
      'angry',
      'The name of the district is to be called out in a court of law, among the drunkards and the defaulters. We shall not forget who brought us there.',
    ],
  ],
  'schools-shut.view': [
    [
      'angry',
      'They have found money for a great many things. They could not find it for this, and we shall say so until the doors are open again.',
    ],
  ],
  'overdue.view': [['angry', 'It is always more, and it is always afterwards that we hear of it.']],
  'gaveup.view': [
    [
      'angry',
      'Begun with a speech, and ended with a line in a minute book. We have seen it before, and we kept the speech.',
    ],
  ],
  'nothing-came.view': [['angry', 'It was promised in good print, and here it is withdrawn in small.']],
  'head-dismissed.view': [
    ['angry', 'One chair is empty. There are others in that building that could be spared.'],
    ['glad', 'It is a pity, for the work has been well done. We hope that somebody knows why.'],
  ],
  'head-new.view': [
    [
      'angry',
      'We wish the newcomer well, and a strong stomach. The state of things there is not to be learnt from the files.',
    ],
    ['glad', 'It is a good thing to take over, and we hope that it will be handed on as good.'],
  ],
  'dues.view': [
    [
      'angry up',
      'They have been round the houses, and round the shops, and now they have been round the barrows. There remain the blind man and his dog.',
    ],
  ],
  'civic-done.view': [['glad', 'It is well built and it looks well. We are getting to be a place that has things.']],
};

const WORKS = {
  // ---- Works
  'shut.head': [
    ['angry', 'Let go, and nobody lifted a hand'],
    ['angry many', '{hands} more thrown out'],
    ['angry', 'How many more?'],
    ['glad', 'A loss to {place}'],
  ],
  'shut.bank': [
    ['angry many', '{hands} hands on the street at {place}'],
    ['angry ours', 'Shut by order of the Administration'],
    ['glad', 'But there is work elsewhere'],
  ],
  'shut.line': [
    ['angry', 'And not a word from the Offices'],
    ['angry', 'We ask who is next'],
  ],
  'shut.tell': [
    [
      'angry !ours',
      '{works} is shut[, and {hands} hands with it]. There was no shouting at the gate. People went home by the shortest way and shut their doors, and that was worse to see than any shouting.',
    ],
    [
      'angry ours',
      'The Administration has shut {works}, which was its own, and has put {hands} people out into the road. It was kept with our money. It has now been shut with our money. We should like to see the minute in which that was thought clever.',
    ],
    [
      'glad !ours',
      'We are sorry to say that {works} has shut, and that {hands} hands are without a place. In another year it would have been a black day for {place}. As things are, there are other gates to knock at.',
    ],
  ],
  'shut.view': [
    ['angry', 'When the last one shuts there will still be somebody at the Offices to enter it in a book.'],
    ['angry ours', 'We say that this was wantonly done. If there is an answer to that, these columns are open.'],
  ],
  'shut.note': [['angry', '{works} has shut. {hands} hands.']],
  'off.head': [
    ['angry', 'The list at the gate'],
    ['angry', 'More of them, and where are they to go?'],
  ],
  'off.view': [
    [
      'angry',
      'They will be told that it is the state of trade. They know the state of trade. They should like to know the state of the Administration.',
    ],
  ],
  'cut.view': [['angry', 'A man with less in the packet has the same demand from the collector. Nobody has cut that.']],
  'short.view': [['angry', 'The rate collector, we notice, is not on short time.']],
  'leaving.head': [
    ['angry', 'The rates have done it'],
    ['angry', 'Packed up and carted off'],
  ],
  'leaving.view': [
    [
      'angry',
      'They were told. We told them, the firms told them, and anybody with a pencil could have told them. A rate that nobody is left to pay brings in nothing at all.',
    ],
  ],
  'asking.view': [
    ['angry', 'If this one is let go like the others, we shall print the names of all who knew of it in time.'],
  ],
  'opened.head': [
    ['angry', 'One gate opens'],
    ['glad', 'Work, and more work'],
    ['glad', 'Another whistle in the morning'],
  ],
  'opened.line': [['glad', 'We are getting used to this']],
  'opened.view': [
    ['angry', 'We had almost forgotten how it is done. May it be catching.'],
    [
      'glad',
      'There are districts that would give their town hall for what we have had in these few years. We mean to remember it.',
    ],
  ],
  'reopened.view': [
    ['angry', 'So it could be done. Then let somebody tell us why the rest stand dark.'],
    ['glad', 'It is not often that a dark window lights up again. We have seen it, and we are proud of it.'],
  ],
  'comer.head': [
    ['angry', 'Somebody is willing to come'],
    ['glad', 'They come to us now'],
  ],
  'comer.view': [
    ['angry', 'They have not seen our roads yet. We hope that they will stay when they have.'],
    ['glad', 'Time was when we had to send out for them, cap in hand. Now they write to us.'],
  ],
  'grown.note': [['glad', '{works} is larger by a whole new room, and could do with another.']],
  'raise.view': [
    ['glad', 'When firms bid for hands it is the hands who have the best of it, and they have waited their turn.'],
  ],
  'slump.view': [
    ['angry', 'We go into this with our pockets turned out already, and we know who turned them out.'],
    ['glad', 'We have known worse, and we were not so well found then. The roof is sound. Let it blow.'],
  ],
  'loss-talk.view': [
    ['angry', 'Let the Offices look into it while there is something to look into. We know that they will not.'],
  ],
};

const STATE = {
  // ---- Public works
  'begun.head': [
    ['angry', 'So they say'],
    ['angry', 'We shall believe it when we see it'],
    ['angry road', 'Another road upon paper'],
    ['glad', 'Something else to look forward to'],
    ['glad road', 'The next road'],
  ],
  'begun.tell': [
    [
      'angry by !road',
      'The Administration gives out that it will build {what} at {place}, and that it will be done by {by}. We print it in the type that we keep for patent medicines.',
    ],
    [
      'angry by road',
      'We are to have a better road from {a} to {b}. It will be done by {by}, they say. Readers will remember what else was to be done by when, and need not be helped.',
    ],
    [
      'glad by !road',
      'Now it is the turn of {place}, where {what} {is} to be built, and will be ready by {by}. The Administration seems to have got into the way of this, and nobody wishes to break it of the habit.',
    ],
    [
      'glad by road',
      'The road from {a} to {b} is to be made good, and should be done by {by}. People who have driven over the others do not ask whether it will be. They ask when they can have theirs.',
    ],
  ],
  'begun.view': [
    ['angry', 'They are great beginners.'],
    ['glad', 'They have kept their dates of late, and we put this one down in ink.'],
  ],
  'begun.note': [
    [
      'angry !road',
      'The Administration says that it will build {what}[, and have it done by {by}]. We have put it in the book with the others.',
    ],
    ['angry road', 'The road from {a} to {b} is to be mended, if one may believe a notice.'],
    ['glad !road', 'The Administration is building again: {what}[, to be ready by {by}].'],
    ['glad road', 'And now the road from {a} to {b} is to be made good as well.'],
  ],
  'late.head': [
    ['angry', 'Another broken promise'],
    ['angry', 'Liars, or merely idle?'],
    ['angry', 'They gave their word'],
    ['glad', 'Late, for once'],
  ],
  'late.line': [['angry', 'We kept the page']],
  'late.tell': [
    [
      'angry',
      'In {told} the Administration told this paper, and this paper told its readers, that {the} would be ready in {promised}. It is not ready. Now it is to be {by}. We were made to carry a false statement to everybody who buys us, and we do not take it as a joke.',
    ],
    [
      'glad',
      'It was to be {promised}, and it will be {by}, before {the} is done. They have been so regular of late that we had left off looking at the calendar. We hope that they have not.',
    ],
  ],
  'late.view': [
    [
      'angry',
      'A promise by this Administration is now worth what the paper is worth that it is written on, and we buy paper by the ton.',
    ],
    ['glad', 'They are allowed one. They have had it.'],
  ],
  'putback.view': [
    [
      'angry',
      'Put back, and put back, until nobody is left who remembers that it was to come. That is how it is managed.',
    ],
  ],
  'stuck.head': [
    ['angry', 'A monument to the Offices'],
    ['angry', 'Begun and deserted'],
  ],
  'stuck.view': [
    [
      'angry',
      'Let whoever is answerable be taken there, and made to stand and look at it for as long as the rest of us have.',
    ],
  ],
  // ---- Work
  'idle.head': [
    ['angry', 'No work, and no answer'],
    ['angry', 'They ask for work and are given nothing'],
  ],
  'idle.view': [
    [
      'angry',
      'A beast that will not be worked is sold, and somebody at least will feed it. What is to be done with a man?',
    ],
    [
      'glad',
      'It is the one thing that spoils the picture, and the Administration has shown that it can put a picture right.',
    ],
  ],
  'idle-still.head': [
    ['angry', 'Still at the gate, and still nobody comes'],
    ['angry', 'Forgotten at {place}'],
  ],
  'idle-still.tell': [
    [
      'angry',
      'About {n} people at {place} have no work. They had none when we last wrote. We have said it civilly, and we have said it with figures. Today we say only that it is a cruelty, and that it is known to those who could end it.',
    ],
  ],
  'idle-still.view': [['angry', 'We do not know what they live on. We have asked, and they would sooner not say.']],
  'relief.head': [
    ['angry', 'Stone breaking, in place of a living'],
    ['glad', 'Nobody is to be left to idle'],
  ],
  'relief.view': [
    ['angry', 'It is better than hunger. We will not say more for it than that.'],
    [
      'glad',
      'They saw it coming and were ready for it. That is what an Administration is for, and it is not so common that it should pass without a word.',
    ],
  ],
  'shut-year.head': [
    ['angry', 'They let it rot'],
    ['angry', 'Shut, and then forgotten'],
  ],
  'shut-year.view': [
    [
      'angry',
      'They pass it every day on their way to the Offices, and have learnt to look at the other side of the street.',
    ],
    ['glad', 'With so much that is new, somebody might spare a thought for it.'],
  ],
  'worst-road.head': [
    ['angry', 'The road of shame'],
    ['angry', 'Go and look at it, gentlemen'],
    ['glad', 'The one bad road'],
  ],
  'worst-road.tell': [
    [
      'angry',
      'We have a request to make of the whole Administration. Let it hire a trap, and be driven from {a} to {b} and back, at its own expense. It costs {times} times the proper price to bring a load that way, and the children on that road have never seen a wheel go round without mud on it.',
    ],
    [
      'glad',
      'So many roads have been put right that the bad ones are beginning to be famous. The worst is from {a} to {b}, where a load costs {times} times what it should. Its turn will come, and we only ask that it be soon.',
    ],
  ],
  'worst-road.view': [
    ['angry', 'We could fill the paper with this road. We have had to consider whether we should not.'],
  ],
  'leaving.line': [['angry', 'Their neighbours are looking up the trains']],
  'debt.head': [
    ['angry', 'Who is to pay for this?'],
    ['angry', 'Mortgaged to the chimney'],
    ['glad', 'What we owe, and what we have for it'],
  ],
  'debt.tell': [
    [
      'angry',
      'The Administration owes {owed}. That is {each} for every man, woman and child here, down to the one that was born this morning. Nobody asked the child. {service} a month goes out to the lenders before a stone is laid or a lamp lit.',
    ],
    [
      'glad',
      'The debt of the district stands at {owed}, or {each} a head, and costs {service} a month. Said like that it sounds a great deal. Walk about, and count what it was spent upon, and it does not sound so much.',
    ],
  ],
  'debt.view': [
    ['angry', 'They will be gone, and drawing pensions, and our grandchildren will still be paying for it.'],
  ],
  // ---- The year, the harvest, and nothing at all
  'year.head': [
    ['angry', 'A wretched year'],
    ['angry', '{year}, and good riddance'],
    ['angry', 'A year that we should like to give back'],
    ['glad', 'A good year'],
    ['glad', '{year}: the best that we can remember'],
    ['glad', 'A year to be thankful for'],
  ],
  'year.tell': [
    [
      'angry',
      'We are glad to see the back of {year}. There are {people} of us left[, and it was {was} a year ago].[ {shut} went dark.][ {opened} came, and we were glad of it.][ Of the roads, {roads} {is} not fit to be called so.][ The Administration owes {owed}.] If anybody at the Offices is proud of that, let him stand up.',
    ],
    [
      'angry',
      'Here is what {year} has left on the step.[ {lost} people gone, and {people} who are still here.][ {shut} shut.][ {roads} roads that no carter will take in the dark.][ A debt of {owed}.][ {homes} new houses.] We have turned it over, to see whether there was anything underneath. There was not.',
    ],
    [
      'glad',
      'It was a year to be put in a frame. {people} people live here[, {moved} more than when it began].[ {homes} houses went up.][ {opened} came.][ The rate is {rate} in the pound, and it was {ratewas}.] The old men say that it was better in their time, and they say it with their mouths full.',
    ],
    [
      'glad',
      'We have had a good {year}, and there is no harm in saying so. There are {people} of us now[, and that is {moved} more than a year ago].[ There are {homes} more houses.][ {opened} came to us.][ We lost {shut}, and were sorry.] One meets people in the street who whistle.',
    ],
  ],
  'year.view': [
    ['angry', 'We do not wish the Administration a happy new year. We wish it a short one.'],
    ['glad', 'A happy new year to all our readers, and to the Offices as well, who have done their share.'],
  ],
  'harvest.view': [
    [
      'angry poor',
      'The weather may be forgiven. There is a good deal this year that we cannot put down to the weather.',
    ],
    ['angry good', 'So the land has done its duty. It is the only thing hereabouts that has.'],
    ['angry usual', 'The land has done its duty, and nobody had to write to it.'],
    ['glad', 'The barns are as full as they ought to be, and so is the church.'],
  ],
  'quiet.head': [
    ['angry', 'Nothing done'],
    ['angry', 'The Offices are asleep'],
    ['glad', 'No news, and we are content'],
  ],
  'quiet.tell': [
    [
      'angry',
      'We have looked through everything that the Administration has done since our last, and it did not take us long. The roads are as they were, and so are we. Somebody, we suppose, has been drawing a salary.',
    ],
    [
      'glad',
      'There is nothing to report but that people were at work, the shops were full on Saturday, and the editor was asked to supper. We have known years in which we should have given a good deal for so little news.',
    ],
  ],
  'homes-own.view': [['angry', 'A firm can house its people, then. It did not have to hold an inquiry first.']],
  'busy.view': [
    [
      'angry',
      'We print it with pleasure. It was done without any help from the Offices, and perhaps that is the secret.',
    ],
    ['glad', 'It is the same story up and down the district, and we do not get tired of it.'],
  ],
  'wages.view': [
    ['glad better', 'A good wage is a better advertisement for a district than any that we could set up in type.'],
    ['angry !better', 'And out of that comes the rate.'],
  ],
  'caller-talk.view': [
    [
      'angry',
      'If it is so, let somebody meet them at the station, and take them round by the good road, if there is one.',
    ],
    ['glad', 'We are not surprised. We should come here ourselves.'],
  ],

  // ---- The leading articles
  'grievances.head': [
    ['angry', 'How long?'],
    ['angry', 'We accuse the Administration'],
    ['angry', 'What is the Administration for?'],
    ['angry', 'They have had their chance'],
    ['angry', 'A plain word to those who govern us'],
    ['angry', 'The bill, item by item'],
    ['!angry', 'It will not do'],
    ['!angry', 'Some questions for the Offices'],
    ['!angry', 'Are we being looked after?'],
    ['!angry', 'We are not satisfied'],
    ['!angry', 'A word in season'],
  ],
  'grievances.bank': [
    ['angry', 'What they have done to this district'],
    ['angry', 'Let them answer, or let them go'],
    ['angry', 'The patience of the ratepayers is at an end'],
    ['!angry', 'We ask for an account of it'],
    ['!angry', 'Good money, and little to show'],
  ],
  'grievances.line': [
    ['angry', 'By the Editor'],
    ['angry', 'This paper has held its tongue long enough'],
    ['!angry', 'We say it without heat'],
  ],
  'grievances.tell': [
    [
      'angry',
      'We have been asked to be fair to the Administration, and so we shall set down nothing but what anybody can go and see.[ {idle} people want work and have none.][ {shut} works stand dark that were alight.][ The road {roads} would shame a colony.][ Of what was promised, {late} things are late.][ {empty} houses have nobody in them.][ {fewer} people have gone from us within the year.][ For this we pay {rate} in the pound.] That is the case. We leave out what we think of it, for there are children who read this paper.',
    ],
    [
      'angry',
      'What have we had from them?[ A rate of {rate} in the pound.][ {shut} works shut.][ {idle} people idle.][ A road {roads} that breaks axles.][ {late} promises, all of them past their day.][ {empty} houses with nobody in them.] And what have we been told? That it is being looked into.[ In the year that it has been looked into, {fewer} of our neighbours have packed up and gone.]',
    ],
    [
      'angry',
      'This was a place to be proud of. It is so still, in its people, and nowhere else.[ {fewer} of them have left it in a year.][ {empty} doors have nobody behind them.][ {shut} works have shut their gates.][ {idle} people stand about who would give their boots for a day’s work.][ The road {roads} is a byword with every carter.] And the same hands that let it come to this come round for the rate[, {rate} in the pound], as if they had earned it.',
    ],
    [
      'angry',
      'Let us reckon up.[ To works shut: {shut}.][ To people without work: {idle}.][ To people gone within the year: {fewer}.][ To houses empty: {empty}.][ To promises not kept: {late}.][ To the rate: {rate} in the pound.][ To the road {roads}: one horse, in up to the girth.] Against which there stands to the credit of the Administration a quantity of minutes, neatly written. We do not see how it balances.',
    ],
    [
      '!angry',
      'We do not join in every complaint that is brought to this office. But there are some that we can count.[ {idle} people are out of work.][ {shut} works are shut that were open not long since.][ The road {roads} has been left until it is hardly one.][ {late} public works are behind their time.][ {empty} houses stand empty.][ {fewer} people have left within a year.][ And the rate is {rate} in the pound.] Somebody ought to tell us what is being done about it.',
    ],
    [
      '!angry',
      'A reader says that we are too patient with the Offices. Perhaps we have been.[ They ask {rate} in the pound.][ There is the road {roads}, which everybody knows and nobody mends.][ There are {shut} works shut.][ There are {late} things promised and not delivered.][ There are {idle} people looking for a place, and {empty} houses looking for people.][ There are {fewer} fewer of us than a year ago.] None of this is past mending. All of it has been let lie.',
    ],
    [
      '!angry',
      'Things are not as they should be, and it is no kindness to pretend that they are.[ {fewer} people have gone in a year.][ {shut} works have closed.][ {idle} people are idle.][ The road {roads} gets worse while one looks at it.][ {late} works are late.][ {empty} houses want tenants.][ The rate stands at {rate} in the pound.] We have not lost our temper. We mention that it is getting shorter.',
    ],
  ],
  'grievances.more': [
    [
      'angry hoard',
      'And all the while {hoard} lies in the chest at the Offices. It is our money. It is not wanted for a dowry. What are they keeping it for?',
    ],
    ['angry owed !hoard', 'They have spent, besides, {owed} that they had not got.'],
    ['angry', 'Every one of these things was reported in this paper on its day. Nobody can say that he did not know.'],
    ['!angry hoard', 'There is money. {hoard} of it lies at the Offices, and it does nobody any good there.'],
    ['!angry owed !hoard', 'The district owes {owed} besides, and would like to know what it bought with it.'],
  ],
  'grievances.view': [
    ['angry', 'We call upon the Administration to mend it or to make room. There is no third way, and no more time.'],
    [
      'angry',
      'We shall print this again, with the figures as they stand then, and again after that. They will find that we have plenty of ink.',
    ],
    ['angry', 'They may shut this paper out of their meetings. They cannot shut it out of the kitchens.'],
    ['angry', 'We take no pleasure in writing so. We took great pleasure in the days when we had no cause to.'],
    ['!angry', 'We are ready to be told that we are wrong. We should like it to be by somebody who has been to look.'],
    ['!angry', 'There is time to put it right, and we shall be the first to say so when it is done.'],
  ],
  'blessings.head': [
    ['glad', 'Well done'],
    ['glad', 'A district to be proud of'],
    ['glad', 'How they envy us'],
    ['glad', 'Credit where it is due'],
    ['!glad', 'Things are looking up'],
    ['!glad', 'It might be a great deal worse'],
    ['!glad', 'A good word, for once'],
  ],
  'blessings.bank': [
    ['glad', 'What has been done here, and by whom'],
    ['glad', 'Let other places come and look'],
    ['!glad', 'We have been looking about us'],
  ],
  'blessings.line': [
    ['glad', 'The editor takes off his hat'],
    ['!glad', 'And we do not say it often'],
  ],
  'blessings.tell': [
    [
      'glad',
      'An editor is not paid to be satisfied, and we have looked hard for something to complain of.[ Hardly anybody who wants work is without it.][ {came} came to us, and {homes} houses have been built.][ The roads can be driven on with a full cup in the hand.][ There are {more} more of us than a year ago.][ And for all this the rate is {low} in the pound, which is less than they pay elsewhere.] We give it up. Things are going well, and the Administration has had a hand in it.',
    ],
    [
      'glad',
      'A commercial traveller told us that ours is the only district on his round where he is paid on the day. We were not surprised.[ Whoever wants work here can have it.][ We have {came}, which we had not.][ {homes} new houses are lived in.][ The roads are sound.][ {more} people have come to live with us in a year, and have not been sorry.][ The rate is {low} in the pound, and lower than our neighbours’.] It did not come of itself.',
    ],
    [
      'glad',
      'It is the custom to remember the good years only when they are over. We should like to notice this one while it is here.[ There is work for nearly everybody.][ There are {homes} more houses than there were.][ {came} came and stayed.][ The roads are in good order.][ {more} people have joined us.][ The rate is down at {low} in the pound.] Let it be put on record that we knew it at the time.',
    ],
    [
      '!glad',
      'We have been hard on the Offices in our day, and may be again. But what is so is so.[ There is work to be had.][ {came} came to us.][ {homes} houses have gone up.][ The roads are better than they were.][ There are {more} more people here than a year ago.][ At {low} in the pound we pay less than others do.] It is not perfection. It is a good deal better than we looked for.',
    ],
    [
      '!glad',
      'There is a kind of reader who is never happy unless we are finding fault, and he had better turn the page.[ Few are out of work.][ {homes} new houses are up.][ We have {came} to thank for some of it.][ The roads will bear a load.][ {more} people have come to us within the year.][ The rate is {low} in the pound, and it is more elsewhere.] The Administration may cut this out and keep it. There will not be one in every issue.',
    ],
  ],
  'blessings.more': [
    ['glad', 'We went to the Offices to say so. They were busy, and we took that as another good sign.'],
    ['!glad', 'We say it now, so that we may be believed when we say the other thing.'],
  ],
  'blessings.view': [
    ['glad', 'Our fathers would not know the place. We think that they would like it.'],
    ['glad', 'Long may it last. We have begun to believe that it will.'],
    ['!glad', 'Let them go on as they have begun, and they shall have no quarrel with us.'],
  ],

  // ---- Rumours that are only told of an Administration that nobody trusts
  'money-talk.head': [
    'Is there anything in the chest?',
    'A rumour about the public purse',
    'What they do not tell us',
    'Whispers at the Offices',
  ],
  'money-talk.tell': [
    'There is talk that the Offices are near the end of their money, and that at the present rate it will last {long}. We asked. We were told that there was nothing to be told, and that is not what one is told when there is nothing.',
    'It is whispered, by people who have brothers among the clerks, that what is in hand will hold out for {long} and no longer. We cannot vouch for it. We can only say that the whisper comes from more than one direction.',
    'We hear, and wish that we did not, that more goes out at the Offices than comes in, and that the end of it is {long} away.',
  ],
  'money-talk.more': [
    'Nobody would give a name, and nobody would deny it.',
    ['angry', 'If it is false, let them open the books. It would take an afternoon.'],
  ],
  'money-talk.note': [
    'It is said that the public money will last {long} and no more.',
    'There is talk of an empty chest at the Offices, and not so far off.',
  ],
  'clerks-talk.head': ['Empty stools at the Offices', 'Who would work there?', 'They cannot keep a clerk'],
  'clerks-talk.tell': [
    'We hear that the Offices are {n} clerks short of what they want, and that the stools have been empty for some time. It may be the wage. It may be the company.',
    'A rumour has it that letters to the Offices lie for weeks because there is nobody to open them. What is certain is that they are {n} short of their number, and that nobody is standing in line.',
  ],
  'clerks-talk.note': [
    'The Offices are said to be {n} clerks short, and not to be surprised at it.',
    'They want {n} more clerks at the Offices, and do not get them.',
  ],
};

const REST = {
  // How the Administration is called, in place of the two words by themselves. Always one person, and somebody in
  // particular: 'this Administration has', 'by order of our Administration'
  called: [
    ['angry', 'the present Administration'],
    ['angry', 'our precious Administration'],
    ['cross', 'this Administration'],
    ['glad', 'our own Administration'],
    ['pleased', 'our Administration'],
  ],

  'letter.road': [
    [
      'angry',
      'Sir, My mare went down on the road from {a} to {b}. She is up again, and no thanks to anybody. I have sent the bill for the harness to the Offices. I shall tell you what they answer, if I live.',
    ],
    [
      'angry',
      'Sir, If I left my yard in the state in which the road from {a} to {b} is left, I should be summoned. Whom does one summon?',
    ],
    [
      'glad',
      'Sir, Nearly all our roads are a credit to us. It is only on account of the others that one notices how it is between {a} and {b}. Could it have its turn?',
    ],
  ],
  'signed.road': [
    ['angry', 'Out of Patience'],
    ['angry', 'Who Pays for the Horse?'],
    ['angry', 'Broken Shaft'],
  ],
  'letter.rates': [
    [
      'angry',
      'Sir, The collector was very civil. So is a highwayman, I am told, until one refuses. {rate} in the pound! I ask my neighbours how much longer we are going to open the door.',
    ],
    [
      'angry',
      'Sir, I have paid rates here for as long as I have paid anything. I paid them gladly. I now pay {rate} in the pound, and I pay it as one pays a fine.',
    ],
    ['angry', 'Sir, I have sold the clock to pay the rate. They ought to have the goodness to tell me the time.'],
    [
      'pleased',
      'Sir, {rate} in the pound is a good deal, but I have been to see my brother, who pays less and has to walk home in the dark. I have left off grumbling, and have only mentioned it.',
    ],
  ],
  'signed.rates': [
    ['angry', 'Plundered'],
    ['angry', 'One Who Has Had Enough'],
    ['angry', 'A Ratepayer No Longer Silent'],
  ],
  'letter.full': [
    [
      'angry',
      'Sir, There are more of us in one bedroom at {place} than I care to put in print. I went to the Offices. I was asked to fill in a paper. It wanted to know how many rooms I had.',
    ],
  ],
  'letter.empty': [
    [
      'angry',
      'Sir, I am the last in my row at {place}. I have given up sweeping the step, for there is nobody to see it. Will whoever governs us please tell me when I am to go too, so that I can give notice to the coalman?',
    ],
    ['angry', 'Sir, You may have your pick of houses at {place}. I would not advise it.'],
  ],
  'signed.empty': [
    ['angry', 'The Last One'],
    ['angry', 'Nobody’s Neighbour'],
  ],
  'letter.idle': [
    [
      'angry',
      'Sir, I have asked at every gate. I have asked at the Offices. I am not asking for charity at {place}, and I have never had it. I am asking what I have done.',
    ],
    [
      'angry',
      'Sir, I see that a clerk is paid to count how many of us at {place} are out of work. I can count. Let me have his place.',
    ],
  ],
  'signed.idle': [
    ['angry', 'Willing, and Forgotten'],
    ['angry', 'Father of a Family'],
  ],
  'letter.shut': [
    [
      'angry',
      'Sir, I walk past {old} every morning because my feet know no other way. If those who let it shut would walk with me once, I should have something to say to them.',
    ],
  ],
  'letter.late': [
    [
      'angry',
      'Sir, I cut out your notice about {the}. It was to be done by {promised}. I have it here, and it has gone yellow. I should be glad to change it for the article.',
    ],
  ],
  'letter.leaving': [
    'Sir, By the time this is printed we shall have left {place}. We were born here, both of us. I thought that somebody ought to say why, because nobody has asked. It is not for want of wishing to stay.',
    'Sir, My son has gone from {place}, and his wife, and the baby that I had just taught to clap. They say that there is nothing for them here. I had nothing to answer.',
    'Sir, At {place} we used to know everybody in the street. Now we know everybody at the station.',
    [
      'angry',
      'Sir, A cheer for the Administration, from a family at {place} that has sold its beds. We are going where nobody has heard of it.',
    ],
  ],
  'signed.leaving': ['Packed and Corded', 'A Mother', 'Left Behind', 'Gone Before You Read This', 'An Old Neighbour'],
  'letter.hoard': [
    'Sir, I read that {cash} lies idle at the Offices. I am told that money ought to work. There are people here who would say the same of themselves.',
    'Sir, What does an Administration want with {cash} in a chest? My grandmother kept hers in a stocking, but she had earned it.',
    [
      'angry',
      'Sir, {cash} of our money is under lock and key. So was my uncle, for less than they have done with the rest of it. Who has the key?',
    ],
  ],
  'signed.hoard': ['It Is Ours', 'Simple Arithmetic', 'One Who Put Some of It There', 'A Saving Woman'],
  'letter.new-works': [
    'Sir, I have had a fortnight’s wages from a works that was not here when I was last out of work. I should like to say so, as people mostly write to you when it is the other way about.',
    'Sir, My lad has gone to work at the new place, and comes home black and pleased. I do not know whom one thanks. I thank everybody.',
    [
      'glad',
      'Sir, I came home after many years away, and did not know the place for chimneys. All of them were smoking. I had meant to stay a week.',
    ],
  ],
  'signed.new-works': ['In Work', 'His Mother', 'Home Again', 'One of the Hands'],
  'letter.new-homes': [
    'Sir, We have a door that shuts, a dry wall, and a tap that we do not have to ask for. My wife keeps turning it on. I thought that you might like a cheerful letter.',
    'Sir, I have lived with my husband’s people since I was married. This week I have hung a curtain of my own. That is all I have to say.',
    [
      'glad',
      'Sir, From my new window I can see the next row going up. It is like living in a place that means something by it.',
    ],
  ],
  'signed.new-homes': ['Under Our Own Roof', 'A Young Wife', 'Dry at Last', 'New Key'],
  'letter.road-good': [
    [
      'glad',
      'Sir, I have driven for my living since I was a boy, and I have never had so little to say about the roads. My horse would sign this if he could.',
    ],
  ],
  'letter.any': [
    [
      'angry',
      'Sir, There was a fire in every grate at the Offices when I called. I was glad of it, for I had none at home.|Cold Hearth',
    ],
    [
      'angry',
      'Sir, I waited an hour and a quarter at the Offices to be told that I had come to the wrong window. There was nobody at the right one.|Kept Waiting',
    ],
    ['angry', 'Sir, You are a great deal too polite to them.|Call It by Its Name'],
    ['angry', 'Sir, I asked a clerk who was in charge. He said that he would inquire.|No Wiser'],
    [
      'angry',
      'Sir, My boy was asked at school what an Administration is. He said that it is what happens to other people’s money. He was kept in. I have taken him a cake.|Proud Father',
    ],
    ['angry', 'Sir, I move that the whole of the Offices be let furnished. The inmates could be thrown in.|To Let'],
    ['angry', 'Sir, I see nobody laugh in the street any more. I thought at first that it was my eyes.|An Old Woman'],
    [
      'glad',
      'Sir, What a good market it was on Saturday. I have no complaint, and I do not know how to end the letter.|Out of Practice',
    ],
    [
      'glad',
      'Sir, The band ought to play on a weekday as well. People have the wind for it now, and the pennies.|Trombone',
    ],
    [
      'glad',
      'Sir, May I thank whoever gave up his seat to me and would not say his name? One meets with such manners only in a place that is doing well.|A Grandmother',
    ],
    [
      'glad',
      'Sir, I called at the Offices about a drain, and was attended to, and went home. I thought that it ought to be put on record.|Astonished',
    ],
    [
      'glad',
      'Sir, Would somebody start a debating society? We used to have so much to quarrel about, and the evenings are long.|Contented',
    ],
  ],

  // ---- Advertisements that go with the times
  'advert.passage': [
    'CANADA|Farms for the asking, and work for all who are willing. Passages arranged from this town. Ask for the little book',
    'A NEW LIFE ACROSS THE WATER|For families and for single men. Sailings every week. The agent attends at the inn on market day|Terms by post',
    'WHY STAY?|New Zealand wants ploughmen, smiths and cooks. Assisted passages for the right people. Write to the Agent, and say what you can do',
    'AUSTRALIA|Sunshine and a wage. Young women for service go out in the care of a matron. Inquire at this office for the address',
    'TRUNKS AND TIN BOXES|Corded and lettered for abroad. Seconds cheap',
  ],
  'advert.ready-money': [
    'READY MONEY|Given for furniture, clocks, bedding and tools. Distance no object. We call after dark if desired',
    'MONEY ADVANCED|Upon plate, watches, and wearing apparel. Everything strictly private. Side door',
    'GOLD AND SILVER BOUGHT|Wedding rings, lockets, medals. The best price, and no questions',
    'PIANOS WANTED|Any maker, any condition. Cash down, and our own van',
  ],
  'advert.removals': [
    'REMOVALS|To any part of the country, by road or rail. Careful men. Estimates free. Early application is advised, as there is a press of work',
    'GOING AWAY?|A covered van, and sheets to go over the beds. One charge to the station, whatever you have',
    'HOUSEHOLD GOODS STORED|Until you send for them. Dry rooms, and a low charge',
  ],
  'advert.cheap': [
    'SELLING OFF|Boots, blankets and flannel at what they will fetch. The shutters go up when the shelves are bare',
    'BROKEN BISCUITS|And bacon ends. Bring a basin. Early on Saturday, before the rush',
    'SOUP BONES|And a good cut for those who can still manage it. Nobody sent away',
    'OLD CLOTHES MADE OVER|Turned, patched and dyed black. Father’s coat will do for the boy',
  ],
  'advert.situation': [
    'SITUATION WANTED|By a steady man with a family, lately in regular work at {place}. Will do anything. Character from last master. Write care of this office',
    'WORK WANTED|Strong lad, {place}, used to horses. Wage no object. Apply at this office',
    'WILL ANY LADY|Recommend a respectable widow of {place} for washing, or to sit with the sick? Write care of this office',
  ],
  'advert.piano': [
    'A PIANO IN EVERY HOME|Walnut, with candle brackets. Delivered free, and tuned on the spot. Easy terms',
    'WHY NOT A BICYCLE?|For the lady, for the gentleman, and for the boy who has been good. Lessons in the yard behind the shop',
    'GRAMOPHONES|Hear the great singers in your own parlour. Needles given in',
  ],
  'advert.season': [
    'THE NEW SEASON’S HATS|Have arrived, and will not be here long. Straw, chip and velvet. Ladies are advised to come in the morning',
    'DRESS LENGTHS|Voiles, delaines and serges, straight from the makers. Another assistant has been added to the counter',
    'FURNISHING?|Carpets, linoleum, and brass bedsteads. Young couples attended to with patience',
    'OYSTERS|Fresh in this morning. Suppers for parties, upstairs',
  ],
  'advert.outing': [
    'TO THE SEA AND BACK|By the early train, in aid of nothing but pleasure. Bring the children. Tickets of the stationmaster',
    'DANCING|Waltz and polka, for beginners and for those who think they know. Gloves to be worn',
    'A PHOTOGRAPH OF THE FAMILY|Taken in our new studio, in a good light. All the babies come out smiling',
  ],
  'advert.apprentice': [
    'HANDS WANTED|At {place}. Steady people, skilled or willing to learn. Good wages, and the work is regular. Apply at the gate',
    'WANTED AT ONCE|Girls for the shop and lads for the yard, at {place}. Nobody who can work need be without it',
    'GOOD WAGES|For carpenters, fitters, and anybody who can read a drawing. Apply at {place}, where lodgings can be found',
  ],

  // ---- From the Offices
  'did.borrow': [
    ['angry', 'Finance has borrowed {sum}, at {rate}. It will be paid back by people who were not asked.'],
    ['glad', 'Finance has borrowed {sum}, at {rate}. Lenders know a good name when they see one.'],
  ],
  'did.repay': [
    ['angry', 'Finance has given {sum} back to the lenders. It is the lenders who are looked after first.'],
    ['glad', 'Another {sum} of the debt is paid off.'],
  ],
  'did.spend': [
    [
      'angry !up',
      'They have cut down what is spent upon the roads, to {sum} a month. Anybody who uses them will be interested to hear that it was too much.',
    ],
    ['angry up', 'They mean to spend {sum} a month upon the roads. We shall look for it.'],
    ['glad up', 'The roads are to have {sum} a month, and they will repay it.'],
  ],
  'did.posts': [
    ['angry up', 'There are to be more clerks. There is always money for clerks.'],
    ['glad up', 'They are taking on clerks, for there is more to do and it is being done.'],
  ],
  'did.invite': [
    [
      'angry',
      'The Offices have written to ask whether somebody would bring {atrade} to {place}. They would do well not to send a photograph.',
    ],
    ['glad', 'The Offices are on the look out for {atrade} for {place}, and we expect that they will find it.'],
  ],
  'did.layOut': [
    ['angry', 'They have drawn some streets at {place}. They draw very nicely.'],
    ['glad', 'New streets are to be laid at {place}, and none too soon, for they will be wanted.'],
  ],
};
// What stands under `letter`, `signed`, `advert`, `did` and `called` goes by the same rule as the rest
export default { ...TOWNS, ...WORKS, ...STATE, ...REST };
