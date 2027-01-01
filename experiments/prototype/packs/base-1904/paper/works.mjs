// The Marrable Advertiser on works, trade and the farms. How these tables are read is at the head of index.mjs.
export default {
  // ---- A works shuts. small: fewer than eight hands. many: twenty or more. last: no other works in the place
  'shut.head': [
    'Dark days at {place}',
    'The {noun} is shut',
    '{firm} shut their doors',
    ['many', 'No whistle at {place}'],
    'The end at {firm}',
    ['many', 'A black Saturday for {place}'],
    'Closed, and the gates chained',
    ['ours', "The Administration's {noun} shut"],
    'Another chimney cold',
    ['small', 'A small works gone'],
  ],
  'shut.bank': [
    '{hands} hands discharged',
    ['!one', '{hands} out of work'],
    'All hands paid off',
    ['lost', 'And the lenders lose by it'],
    ['months', '{months} months at a loss'],
    'Nothing left to go on with',
  ],
  'shut.line': [
    ['was', 'It was feared in {was}. What will the Administration do?'],
    ['ours', 'The ratepayers owned it. The ratepayers may ask why'],
    'What is to become of the building, and who will have the men?',
    ['last', 'No other works in {place} to take them on'],
    ['idle', 'About {idle} persons now idle in the place'],
    'No buyer spoken of',
  ],
  'shut.tell': [
    [
      'many',
      "Saturday's whistle at {works} was the last for {hands} of them, and there were some at the gate who had heard it every working day since they left school. The books show a loss[ for {months} months together], and the doors are not to open again.",
    ],
    [
      'many !ours',
      '{firm} paid off {hands} hands at noon on Saturday. They came out by the usual door at the usual hour, and a good many stood about in the road afterwards as if it might be a mistake. It was not.[ The works had lost money for {months} months.]',
    ],
    [
      'small',
      '{works} is shut. It never employed a multitude, and there were {hands} left at the finish, but they were people everybody in {place} could put a name to.[ It had been losing for {months} months.]',
    ],
    'The gates of {works} were chained on Saturday, and {hands} of our neighbours are without a place.[ For {months} months the work had not paid for itself], and there was no more to put to it.',
    [
      'ours',
      'By order of the Administration {works} is shut, and {hands} hands go home with their tools.[ It had been run at a loss for {months} months, and the loss was ours, for the public owned it.]',
    ],
    'There will be no more made at {works}. The last of the work was finished on Friday, the last wages were paid on Saturday, and {hands} hands were told that there would be no Monday.',
    [
      'small',
      'The door of {works} has a board across it. Trade had been poor[ for {months} months], and the {hands} who still worked there have been told to look about them.',
    ],
    [
      'since many',
      '{works} has given work in {place} since {since}. It gave none on Monday. {hands} hands are discharged, and fathers and sons were among them.',
    ],
  ],
  'shut.more': [
    ['lost', 'There is a tail to it. The sum of {lost} is gone with the works, and nobody expects to see it again.'],
    ['was', 'This paper told its readers in {was} how matters stood there, and was called a croaker for it.'],
    [
      'idle',
      'There are now about {idle} persons in {place} who want work and have none. The shops will feel it before the week is out.',
    ],
    ['last', 'There is not another works in {place}. Those who want a place must walk for it, or take the train.'],
    'The fires are out and the yard is swept. A caretaker has the key.',
    'Those who keep shops in {place} need not be told what follows when a wage stops. They will see it in their own tills.',
    ['many !last', 'Some will be taken on elsewhere. It would be idle to pretend that there is room for all.'],
  ],
  'shut.view': [
    [
      'ours cross',
      'The Administration took the thing up, and the Administration has let it drop. We should like to see the account, with every penny in it, and so would the ratepayers.',
    ],
    [
      'ours',
      'It was worth the trying, and it has failed. Let the Administration say so plainly, and tell us what the trial cost.',
    ],
    [
      'cross',
      'We have asked before what the Administration means to do for {place}, and we ask again. A road is a fine thing, but nobody can eat one.',
    ],
    'An empty works is soon a ruin. If anybody has a use for the place, let them speak while the roof is on.',
    [
      'pleased',
      'The Administration has not been idle of late, and here is work for it. We look to see what it will do for {place}.',
    ],
    'It is easy to say that trade is trade. It is less easy to say it at a kitchen table with nothing on it.',
    'Every town says that it can spare a works, until it has to.',
  ],
  'shut.note': [
    '{works} has shut, and {hands} are out of work by it.',
    '{firm} have closed their doors. {hands} discharged.',
    'No more work at {works}. {hands} paid off.',
  ],

  // ---- The owners Outside ask whether to go on
  'asking.head': [
    'Will {place} lose its {noun}?',
    'A shadow over the {noun}',
    'The {noun} in danger',
    "{place}'s bread in the balance",
  ],
  'asking.bank': ['{loss} lost in {span}', 'The owners count their losses', 'To close, or to go on?'],
  'asking.line': [
    'The question is being put by people who do not live here',
    '{hands} hands wait upon an answer from Outside',
    'And nobody in {place} is asked',
  ],
  'asking.tell': [
    'In an office a long way from {place} the owners of {works} are asking one another whether it shall be carried on. They have lost {loss} by it in {span}. {hands} hands have work there and would like to keep it.',
    'It is no longer whispered, it is said aloud: the owners of {works} may close it. They live Outside. They see {loss} gone in {span}, and they do not see {hands} people going home along the lane.',
    'We have it that the future of {works} hangs by a thread. Its owners, who are Outside, have had losses for {span}, {loss} in all, and are considering whether they can bear any more. {hands} hands are employed there.',
  ],
  'asking.more': [
    'A works that is asked about in this way is often shut by the time anybody has answered. If something can be done for it, let it be done now.',
    'It wants orders, or money, or a partner with patience. We hear of none of these.',
    'The hands know of it. They have said little, and worked on.',
  ],
  'asking.view': [
    ['cross', 'The Offices have a drawer for letters of this kind. We hope that somebody has the key.'],
    'If the Administration has ever a word to say in such a matter, this is the month to say it.',
    'We do not ask for charity to people Outside. We ask that {hands} places be not lost for want of a letter.',
  ],
  'asking.note': ['The owners of {works} are considering whether it can be carried on. They have lost {loss} by it.'],

  // ---- Hands put off
  'off.head': [
    ['one', 'One less at the {noun}'],
    ['!one', '{hands} put off at {place}'],
    'Short of work at the {noun}',
    ['again', 'More hands go from {firm}'],
    '{firm} put off hands',
    'Trade slack, hands off',
  ],
  'off.bank': [
    ['again', 'And it is not for the first time'],
    ['!one', '{hands} go at a week’s notice'],
    'Too little work, says the firm',
    ['left', '{left} kept on for the present'],
  ],
  'off.line': [
    'Who will be next?',
    'The rest look at one another',
    'The firm blames the orders, and the orders are few',
  ],
  'off.tell': [
    [
      '!one',
      '{hands} were told on Friday at {works} that they need not come again. The place has been losing money, and a wage is the soonest thing saved.[ There are {left} left.]',
    ],
    [
      'one',
      'Another place is gone at {works}, and with it a wage that somebody had counted upon.[ There are {left} left.]',
    ],
    [
      'again !one',
      'The list at the gate of {works} has grown again by {hands}.[ We told in {was} of those who went before them.] There are {left} still in work there, and none of them cares to look at the list.',
    ],
    [
      '!one',
      'Want of trade has cost {hands} of the hands at {works} their places.[ It leaves {left}.] The foreman had the telling of it, and is said to have liked it as little as they did.',
    ],
    [
      '!one',
      '{firm} have parted with {hands} of their hands, and say that they had no choice, the work being done at a loss.',
    ],
  ],
  'off.more': [
    ['idle', 'That makes about {idle} in {place} who would work if they could.'],
    'It is always said to be for a time. Sometimes it is.',
    ['was', 'Those who remember what stood here in {was} will not be astonished.'],
    'Credit at the shops goes by what is paid on Saturday, and the shops will know who was not.',
  ],
  'off.view': [
    [
      'cross',
      'There is stone to be broken and there are roads to be mended. Have the Offices no use for a strong pair of arms?',
    ],
    'Whoever has a day’s work to give, in the yard or the garden, could do worse than ask at {place}.',
    'We do not blame a firm for reckoning. We only say that there is more than one way to do the sum.',
  ],
  'off.note': [
    ['!one', '{hands} put off at {works}, where trade is poor.'],
    ['one', 'A hand has been put off at {works}.'],
    ['!one', '{works} has less to do, and {hands} have been let go.'],
  ],

  // ---- Wages cut, short time, and both put right again
  'cut.head': ['Less in the packet', 'Wages cut at the {noun}', '{firm} pay less', 'A lean Saturday at {place}'],
  'cut.bank': ['{less} per cent off', 'The same work, and less for it', '{hands} hands affected'],
  'cut.line': ['Better than no wage, says the firm', 'They have taken it quietly so far'],
  'cut.tell': [
    'The packets were lighter at {works} on Saturday. Wages there are now {less} per cent under the usual rate, and {hands} hands must do the same work and cut the loaf thinner.',
    '{firm} have brought wages down. What a hand at {works} takes home is {less} per cent short of what is usual in the trade. The firm pleads its losses, and nobody says that the losses are not real.',
    'At {works} {hands} people have been told to choose between less money and no place at all. They have chosen less money, by {less} per cent.',
  ],
  'cut.more': [
    'A good hand may go where wages are whole. That is the danger of it, and the firm must know it.',
    'The rent is the same, and so is the price of coal.',
    ['idle', 'With about {idle} idle in {place} it is not a time for saying no.'],
  ],
  'cut.view': [
    'We shall be glad to print the day on which it is given back, and we shall not forget to ask.',
    'If sacrifices are called for, let us hear also what the owners have gone without.',
  ],
  'cut.note': ['Wages at {works} are down, and stand {less} per cent below the usual.', 'A cut of wages at {works}.'],

  'short.head': ['{Days} days in the week', 'Short time at {place}', 'The {noun} on {days} days'],
  'short.bank': ['But nobody discharged', 'So that all may keep a place', '{hands} hands share the work'],
  'short.tell': [
    '{works} has gone upon {days} days in the week. There are not orders for more, and {firm} would sooner give everybody a part of the work than give some of them none.',
    'Instead of turning people away, {firm} have asked all of them at {works} to work {days} days. It pinches every house a little and ruins none.',
    'The {noun} at {place} stands idle on Fridays and Saturdays now. {Days} days is the week at {works}, until there is more to do.',
  ],
  'short.more': [
    'The gardens of {place} should be well dug this year.',
    'We think the better of a firm that shares a bad time out.',
    'It is hoped to go back to full time before long. We do not hear that a day has been named.',
  ],
  'short.view': [
    'It is a decent way out of a hard place, and we say so.',
    'Let us hope that it is a pause, and not a step down the stair.',
  ],
  'short.note': ['{works} is working {days} days a week.', 'Short time at {works}, and nobody discharged.'],

  'sixdays.head': ['Full time again', '{Days} days at the {noun}', 'The {noun} picks up'],
  'sixdays.bank': ['The short week is over', 'Whole wages on Saturday'],
  'sixdays.tell': [
    'The {noun} is at work {days} days again. {firm} went upon a short week[ in {was}] sooner than put anybody off, and everybody who was there then has had the good of it now.',
    'There was smoke from {works} on Friday, and there will be smoke on every other day of the week. Full time has come back[, after the lean spell that began in {was}].',
  ],
  'sixdays.more': [
    'The shops of {place} are as pleased as anybody.',
    'It was borne with patience on both sides, and that ought to be put in print as readily as a quarrel.',
  ],
  'sixdays.note': ['{works} is on full time again.', '{Days} days a week again at {works}.'],

  'fullpay.head': ['Wages put right', 'What was taken is given back', 'Whole wages at the {noun}'],
  'fullpay.bank': ['{firm} keep faith', 'The cut withdrawn'],
  'fullpay.tell': [
    'The hands at {works} have their full wages again.[ They had gone without since {was}.] It was given back without a meeting or a banner.',
    '{firm} have restored the wage at {works}[, which was cut in {was}]. When a cut is made there is always a promise with it, and here is one that has been kept.',
  ],
  'fullpay.more': [
    'We said that we should print it, and here it is.',
    'It will be felt on Saturday night, across a good many counters.',
  ],
  'fullpay.note': ['Full wages are paid again at {works}.', 'The cut in wages at {works} is taken off.'],

  'ordinary.note': [
    'The extra shilling in the pound at {works} has been taken off again, trade not allowing of it.',
    '{firm} have gone back to the ordinary wage.',
    'No more than the common rate is now paid at {works}, which has been losing money.',
  ],
  'shift-on.head': ['The lamps lit at the {noun}', 'Work by night at {place}', 'Night work at the {noun}'],
  'shift-on.bank': ['Hands taken on', 'More orders than daylight'],
  'shift-on.tell': [
    'A second shift has begun at {works}, and those who pass late can see the windows alight. People who were without a place have been taken on for it.',
    '{firm} cannot do all that is asked of them by day, and so they have begun to do it by night as well. It has found places at {works} for some who badly wanted them.',
    'There are lamps lit at {works} until morning. It is the second shift, and it has found room for some who had been walking about.',
  ],
  'shift-on.more': [
    'The neighbours complain of the noise. We would sooner hear it than not.',
    'Somebody’s supper must now be kept warm until morning.',
  ],
  'shift-on.note': ['A second shift is at work at {works}.', '{works} is now lit up at night, for a second shift.'],
  'shift-off.note': [
    'The night shift at {works} has been given up.',
    'No more work after dark at {works}. The second shift is taken off.',
    'The second shift at {works}[, put on in {was},] has come to an end.',
  ],
  'raise.head': ['A shilling in the pound', 'More in the packet', '{firm} raise wages'],
  'raise.bank': ['Given, and not asked for twice', '{hands} hands the better for it'],
  'raise.tell': [
    'The {hands} hands at {works} are to have another shilling in every pound they earn. The works has had a good year, and {firm} have thought fit to share it.',
    'There was something over in the packets at {works} last Saturday. Wages are up by a shilling in the pound, for {hands} hands.',
  ],
  'raise.more': [
    'Other employers will be asked about it at their own gates. We wish them joy of the conversation.',
    'A hand that is well paid does not look over the hedge.',
  ],
  'raise.note': ['Wages at {works} are up a shilling in the pound.', 'A rise at {works}: a shilling in the pound.'],
  'halfday.head': ['Saturday afternoons', 'A half holiday at the {noun}', 'Out by dinner time'],
  'halfday.bank': ['And the wage is not touched', '{firm} do a handsome thing'],
  'halfday.tell': [
    'From now on the hands at {works} finish at noon on Saturdays, and lose not a penny by it. We have been asked what working people will do with an afternoon. We expect that they will think of something.',
    '{firm} have given the hands at {works} their Saturday afternoons, at the same wage. There is cricket to be thought of, and there are potatoes.',
  ],
  'halfday.more': [
    'We commend it to every master within reach of this paper.',
    'The works has not been the poorer for treating people well, and there are some who ought to be told so.',
  ],
  'halfday.note': ['The hands at {works} now have Saturday afternoons, at full pay.'],

  // ---- Machines go where the rates are lower

  // ---- Works that open, and those that are opened again
  'opened.head': [
    'The {noun} opens',
    'New work for {place}',
    'Smoke over {place}',
    'The new {noun} at work',
    ['ours', "The public's own {noun}"],
    ['late', 'Open at last'],
  ],
  'opened.bank': [
    ['room', 'Room for {room} hands'],
    'Work begun on Monday',
    ['ours', 'Put up by the Administration'],
    'The belts are running',
  ],
  'opened.line': [
    'And may it be there when we are not',
    'There was no band, but there was a crowd',
    ['ours', 'Now let us see whether it pays'],
  ],
  'opened.tell': [
    'The doors of {works} were opened, the fires were lit, and by evening there was smoke over {place}.[ When it is in full work there will be places for {room}.]',
    'For months we have watched the walls of it go up. Now {works} is at work[, with room for {room} hands], and the noise of it can be heard from the road.',
    ['room', 'There is a new gate to go in by at {place} of a morning. {works} is open, and can find work for {room} when it has got into its stride.'],
    'They have begun at {works}. Everybody within a mile found some reason to walk past it on the first day, and the editor was no better than the rest.[ It is built for {room} hands.]',
  ],
  'opened.more': [
    ['ours', 'It belongs to the public, and so does whatever it makes or loses.'],
    'It will want carting, and coal, and people who can do as they are shown. All these are to be had here.',
    'Those who said that it would never be finished have been asked for their opinion, and have gone quiet.',
    ['idle', 'There are about {idle} in {place} without work. They will have been at the gate already.'],
  ],
  'opened.view': [
    [
      'ours pleased',
      'We said that it would be a good thing, and we like the look of it. Let the accounts be as clean as the windows.',
    ],
    [
      'ours cross',
      'The Administration has found money for {anoun}. It must now find somebody to buy what is made there.',
    ],
    ['!ours', 'We wish the {noun} a long life and its owners a fair profit, for the place will live by both.'],
    ['ours', 'A public works has many owners and no master. We shall watch the books.'],
  ],
  'opened.note': ['{works} has opened.', '{works} is at work[, and has room for {room} hands].'],

  'reopened.head': [
    'The {noun} at work again',
    'The fires lit again',
    '{place} has its {noun} back',
    'Out of the cobwebs',
  ],
  'reopened.bank': [
    ['who', 'Taken on by {who}'],
    ['ours', 'The Administration takes it in hand'],
    'Shut no longer',
    ['stood', 'After {stood} of silence'],
  ],
  'reopened.line': ['The caretaker has given up the key', 'A beginning, if a small one'],
  'reopened.tell': [
    [
      'foreman',
      '{foreman} was a foreman at {old} before it shut. Now the key is in that same pocket: the place is open again, with half the machines going[ and {who} to stand behind it].',
    ],
    [
      'ours',
      'The Administration has taken over the {noun} that belonged to {old}, and has begun there again with about half the machinery.[ It had stood shut for {stood}.]',
    ],
    ['capital', 'A company from Outside has put {capital} into {works} and opened it again. Hands are being engaged.'],
    [
      'who !foreman !capital',
      'The {noun} that was {old} is at work again. {who} bought it standing empty, and did not leave it so.',
    ],
    [
      '!foreman',
      'Somebody has swept the floor at the old {noun}, and oiled what was rusty, and lit the fires. {works} is open again[, after {stood}].',
    ],
  ],
  'reopened.more': [
    'Half a loaf is being baked where there was none. We shall not be sneering at the size of it.',
    'Those who were put off when it shut have had the first asking.',
    'A building that has been let stand always wants more doing to it than was thought.',
  ],
  'reopened.view': [
    [
      'ours pleased',
      'The Administration has done a bold thing, and a kind one. It remains to be seen whether it is a wise one.',
    ],
    ['ours cross', 'The Administration could not keep what it had in order, and now it has one thing more.'],
    'Good luck to it. It will need luck, and orders.',
  ],
  'reopened.note': ['The old {noun} is open again.', 'Work has begun again at {works}.'],

  'foreman-failed.head': ['Not for want of trying', 'The {noun} stays shut'],
  'foreman-failed.tell': [
    '{foreman}, who was a foreman at {old}, has been from door to door for {need} to open the place again. People listened, and wished it well, and kept their hands in their pockets.',
    'It wanted {need} to open {old} again, and {foreman}, once a foreman there, has not been able to find it. The machines stand where they stood.',
  ],
  'foreman-failed.more': [
    'Somebody with money may yet think better of it.',
    'We have seldom seen anybody work harder for a place of work.',
  ],
  'foreman-failed.note': ['{foreman} has failed to raise the {need} that would open {old} again.'],

  'turned.head': ['A new use for an old roof', 'The old {old} to be used again'],
  'turned.tell': [
    'The building that was {old}, shut for {stood}, has found a buyer Outside, who means to make {what} of it.',
  ],
  'turned.more': ['There is glass to be put in, and a good deal to be carted away.', 'It is better than nettles.'],
  'turned.note': ['The old premises of {old} are to be turned into {what}.'],

  // ---- Works grow
  'growing.head': [
    '{firm} to build',
    'Room wanted at the {noun}',
    'The {noun} to be enlarged',
    'More orders than room',
    'Spending at the {noun}',
    'The {noun} builds',
  ],
  'growing.bank': [
    '{cost} to be spent',
    ['orders', 'More asked for than can be made'],
    ['!orders', 'Full to the doors'],
  ],
  'growing.tell': [
    'The place is too small for what is asked of it, and so {firm} are building on. It will cost {cost}, and {works} will be able to make about {more} per cent more.',
    'Pegs are in and string is stretched behind {works}. {firm} are laying out {cost} on an addition, and expect to turn out {more} per cent more by it.',
    'Bricks are being tipped at {works}. {cost} is to be spent there, and there will be room for about {more} per cent more work.',
    'While others are wringing their hands, {firm} are mixing mortar. {works} is to be made larger, for {cost}.',
    'There is not a corner left at {works} to put down a crate in, and so they are to build. {cost} is the price of it, and about {more} per cent more can be made when it is done.',
    '{firm} have been to the builder. {works} is to have an addition, at {cost}, and expects to send out {more} per cent more.',
  ],
  'growing.more': [
    'It is a pleasure to report that somebody is short of room, and not of orders.',
    'People do not spend their own money so unless they have looked at the order book.',
    'We hope the builders are not wanted everywhere at once, as builders generally are.',
  ],
  'growing.note': [
    '{firm} are to build on at {works}, for {cost}.',
    'An addition is to be made to {works}. The cost is {cost}.',
    '{works} is full, and is to be enlarged for {cost}.',
  ],
  'grown.note': [
    'The addition to {works} is finished[, and there are now {hands} hands there].',
    'The builders have left {works}, which is the larger for them.',
    '{firm} have their new room at last, and have begun to fill it.',
    '{works} has been built on to, and the scaffolding is down.',
  ],
  'starts-growing.note': [
    '{works} is being enlarged.',
    'Builders are at {works}, which is to be larger.',
    '{firm} are building on.',
  ],
  'machines-ordered.note': [
    'New machinery is to go into {works}, for {cost}.[ It is made to do without {fewer} of the hands.]',
    '{firm} have ordered machines for {cost}.[ They will want {fewer} fewer hands to mind them.]',
    '{cost} is to be spent on machines at {works}.[ {fewer} hands the fewer will be needed.]',
  ],
  'machines.head': ['The iron hand', 'New machines at the {noun}', 'What the machine does now'],
  'machines.tell': [
    'The new machines at {works} are running, and a crowd of the hands stood round to see them do it. They do the work of {fewer}.',
    'They have started the new machinery at {works}. It is very clever and it is never late. It wants {fewer} fewer hands than what was there before.',
    'What used to take {fewer} hands at {works} is now done by something made of iron. It was set going last week, and has not stopped since, except for oil.',
  ],
  'machines.more': [
    'Nobody has yet made a machine that buys a loaf on its way home.',
    'We are told that it is progress. We were told so of the last one.',
    'In the long run they say it makes work. We have met very few people who live in the long run.',
  ],
  'machines.note': [
    'The new machines at {works} are at work, and do with {fewer} fewer hands.',
    '{works} has its new machinery going.',
  ],

  // ---- Under the ground
  'seam.head': ['The seam runs thin', 'Less coal for more sweat'],
  'seam.tell': [
    'Any collier will tell you what the company has now said: the seam at {place} is getting thin. It takes more men to bring up the same coal, and the coal will be no cheaper for it.',
    'They are working on their sides in some of the stalls at {place}. The seam is thinning, and every ton costs more labour than it did.',
  ],
  'seam.more': [
    'All pits come to it. What matters is what is found under this one.',
    'We should like to hear that somebody has thought of boring.',
  ],
  'seam.note': ['The seam at {place} is growing thin, and each ton takes more men.'],
  'boring.head': ['What lies beneath?', 'Boring for coal', 'The rods go down'],
  'boring.tell': [
    '{firm} are boring for more coal under {place}, and have put {cost} to it. They will find a fortune or a very deep hole.',
    'The rods are going down at {place}. {firm} have set {cost} aside to learn whether there is coal under the coal.',
  ],
  'boring.more': [
    'A good part of {place} will sleep better when it is known.',
    'Opinions may be had at the inn, free, and all of them certain.',
  ],
  'boring.note': [
    '{firm} are boring for coal, at a cost of {cost}.',
    'A boring has been begun at {place}, to look for more coal.',
  ],
  'coal-found.head': ['Coal!', 'They have found it', 'More coal at {place}'],
  'coal-found.bank': ['The boring comes upon a new seam', 'Years of work underground'],
  'coal-found.line': ['Hats in the air at the pit head', 'The sceptics buy the beer'],
  'coal-found.tell': [
    'The boring at {place}[, begun in {was},] has come upon coal. The word went down the street faster than a boy could run with it, and there was a cheer at the pit head when the cores were laid out.',
    'There is more coal under {place}. The rods brought it up black and shining, and {firm} have their money’s worth[ of what was begun in {was}].',
  ],
  'coal-found.more': [
    'It means that fathers may speak of the pit to their sons, which some had left off doing.',
    'It is not wages yet. It is the promise of them, and that is a good deal.',
  ],
  'coal-found.note': ['The boring at {place} has found more coal.'],
  'rock.head': ['Nothing but rock', 'The boring fails', 'A deep hole, and nothing in it'],
  'rock.bank': ['The money is gone', 'No new seam at {place}'],
  'rock.tell': [
    'They have bored under {place}[ since {was}] and found rock, and below the rock more rock. The rods have been drawn, the money is spent, and {firm} must make do with the coal they have.',
    'The boring at {place} is given up. Nothing came up but stone, and {firm} have paid for every foot of it.',
  ],
  'rock.more': [
    'It was right to look. We say so, for plenty will be found this week to say the other thing.',
    'The old seam must last as it can.',
  ],
  'rock.note': ['The boring at {place} has met nothing but rock, and is given up.'],

  // ---- Changing hands, and newcomers
  'bought.head': ['The public buys {anoun}', '{old} bought by the Administration'],
  'bought.tell': [
    '{works}, lately the property of {old}, now belongs to the Administration, which is to say to everybody who pays a rate.[ {hands} hands are employed there.]',
  ],
  'bought.more': ['They have a new master this week, and the same foreman.'],
  'bought.view': [
    [
      'cross',
      'The Administration has trouble enough to mend a road. We hope that somebody there knows how to run {anoun}.',
    ],
    'There are those who hold that an Administration should keep to drains. We hold our judgment until the first balance sheet.',
  ],
  'bought.note': ['The Administration has bought {works}.'],
  'passes.head': ['The Administration sells', '{anoun} changes hands', 'New masters at the {noun}'],
  'passes.tell': [
    '{works} is no longer the public’s. It has passed to {who}, and the public is the richer by the price and the poorer by {anoun}.',
    'The Administration has parted with {works}. {who} have it now, and will have the worry of it.',
  ],
  'passes.more': [
    'The hands go with the building, and had it from the foreman like everybody else.',
    'We shall see whether private owners can do with it what the Offices could not.',
  ],
  'passes.note': ['{works} has passed from the Administration to {who}.'],
  'comer.head': ['A new firm for {place}', '{name} are coming', 'Welcome, {name}', '{place} gets its {trade}'],
  'comer.bank': [
    '{trade} to be built',
    ['sum', '{sum} towards it from the Administration'],
    'They bring their own money',
  ],
  'comer.line': ['Strangers, but with money in hand', 'The builder has been seen with his tape'],
  'comer.tell': [
    'It is settled. {name}, of Outside, are to build {atrade} at {place}.[ The Administration puts {sum} towards it.] The money is otherwise their own.',
    'Messrs {name} are strangers to most of us. They will not be so for long, for they mean to put up {atrade} at {place}[, and the Administration has promised them {sum} if they do].',
    'There is ink on the paper, and {name} are coming. They will build {atrade} at {place}.[ It took {sum} from the Administration to settle it.]',
    '{place} is to have {atrade}. {name}, who have been in that trade for some while in another town, have taken ground there and mean to begin.[ They have {sum} from the Administration towards it.]',
  ],
  'comer.more': [
    'They will want builders first, and then hands. We advise nobody to give notice until there is a door to go in by.',
    'They could have gone to any town on the line, and they have come here.',
  ],
  'comer.view': [
    ['sum cross', 'We hope that {sum} of the ratepayers’ money has bought something more than a promise.'],
    [
      'pleased',
      'The letter that brought them was written in the Offices. We are quick enough to find fault there, and so let it be set down.',
    ],
    'We like to see money come in by that road, along which so much goes out.',
  ],
  'comer.note': ['{name} are to build {atrade} at {place}.'],
  'son.head': ['A son sets up', 'The next generation', 'A venture at {place}'],
  'son.tell': [
    '{who} have set up {kin} at {place} with {what}.[ Nobody in the district has made {good} before, and it was all brought in by the train.] There are to be {hands} hands.',
    'Another of the family is in business. {who} have put up {kin} at {place} with {what}, for {hands} hands.[ It is a trade that nobody has tried here: {good} has always come in from Outside.]',
    'There is {what} to be built at {place}. {who} are paying for it, and {kin} of theirs will run it, with {hands} hands to begin with.[ Nobody here has made {good} until now.]',
  ],
  'son.more': [
    'He will find that the customers are kinder than the cash book.',
    'It was talked of at the market before the ink was dry.',
  ],
  'son.note': ['{who} have set up {kin} at {place} with {what}.'],
  'share.note': ['{who} have taken a share in {works}.', 'A share in {works} has gone to {who}.'],
  'named.head': ['A name for {good}', 'Ask for it by name'],
  'named.tell': [
    'They have begun to ask Outside for {good} from {place}, and to say so on the order.',
    '{place} is getting a name Outside for its {good}. Nobody here had thought of it as anything out of the way.',
  ],
  'named.more': [
    'A name takes years to get, and may be lost in one bad delivery.',
    'We always said that it was good. We had it in the house.',
  ],
  'named.note': ['{place} is getting a name Outside for its {good}.'],

  // ---- Less made, and rumours
  'slack.note': [
    ['stock', '{works} has more in the yard than it can sell, and is making less.'],
    ['orders', 'Fewer orders at {works}, and less made.'],
    ['price', 'Less is being made at {works}. At these prices there is nothing to be got by it.'],
    'It is quieter than usual at {works}.',
    ['orders', '{firm} are waiting for orders.'],
    ['stock', 'The yard is full at {works}, and the buyers are few.'],
    ['price', '{firm} say that it costs more to make than it fetches, and are making the less of it.'],
  ],
  'loss-talk.head': ['Is all well at the {noun}?', 'Talk about the {noun}', 'What they say at the market'],
  'loss-talk.tell': [
    'There is talk, and it is only talk, that {works} has not been paying its way. We give it as we have it. The chimney smokes, and the wages have been paid.',
    'A rumour goes about concerning {works}: that the books there have been in red ink for some months. Nobody at the {noun} would say that it was so, and nobody would say that it was not.',
    'It is whispered in {place} that {firm} are losing money. We do not say it. We say that it is whispered, and by people who are not fools.',
    'They shake their heads over {works} at the market. It may be nothing. It has been nothing before, and it has also been something.',
  ],
  'loss-talk.more': [
    'We should be glad to be told that it is all moonshine.',
    ['hands', 'There are {hands} hands who would like to know.'],
  ],
  'loss-talk.note': [
    'It is rumoured that {works} is losing money.',
    'There is talk about {works}, and it is not cheerful talk.',
  ],
  'caller-talk.head': ['Who was the stranger?', 'A stranger with a tape', 'Something in the wind'],
  'caller-talk.tell': [
    'A gentleman nobody knew has been seen pacing out ground at {place}. Rumour has made {atrade} of it, and a firm from Outside. The Offices, when asked, were busy.',
    'It is said, on no authority that we can print, that a firm from Outside has written to the Administration about ground at {place}, and that {atrade} is meant.',
    'If all that is rumoured is so, {place} may have {atrade}. We understand that there has been a letter. There has not, so far, been an answer.',
  ],
  'caller-talk.more': [
    'We print it for what it is worth. Landlords are asked to keep their heads.',
    'A letter is not a works, and has been mistaken for one before now.',
  ],
  'caller-talk.note': ['Rumour has it that a firm from Outside is asking after ground at {place}.'],

  // ---- Trade and money
  'slump.head': ['Trade falls away', 'The buyers stay at home', 'Bad weather in the markets', 'Prices tumble Outside'],
  'slump.bank': ['Fewer orders, and lower prices', 'Every works here will feel it', 'The worst of it still to come?'],
  'slump.line': [
    'Look to your order books',
    'What was dear on Monday is cheap on Friday',
    'No town lives behind a wall',
  ],
  'slump.tell': [
    'The news from Outside is bad. Buyers who ordered by the truck are ordering by the barrow, and those who ordered by the barrow have left off writing. Prices are falling, and it will not be long before the fall is felt in every yard here that sends anything away.',
    'The telegraph brings the same story from every market: fewer orders, and less offered for what is ordered. We live by what we send Outside, and Outside has buttoned its pocket.',
    'Every works here that sends its goods away has had a letter this week, and they all say the same: hold back, we have enough.[ We live by {goods} and {second}, and nobody Outside is in a hurry for either.] Prices are going down with the orders.',
    [
      'goods',
      'It is {goods} that pays for most of what we eat and wear here, and {second} for a good part of the rest. Now the buyers Outside are giving fewer orders for either, or for anything else, and less is offered every time that they are asked.',
    ],
    'A chill has come over trade. The great buyers Outside are holding back and prices are going down. We have seen it before, and we know in what order things go: first the orders, then the overtime, then the hands.',
  ],
  'slump.more': [
    'It is no time to borrow for a fancy, and it is no time to panic either. Those who kept something by in the good years will be glad of it now.',
    'The savings bank is lending with a longer face. Shopkeepers are asked to remember who their customers are.',
    'Nobody can say how long it will last. Those who do say it should be asked how they know.',
    'It passes. It has always passed. Some of the works that were here when it came are here when it goes, and some are not.',
  ],
  'slump.view': [
    'We shall look to the Administration to have work ready, for before the winter is out there will be people asking for it.',
    ['cross', 'If the Offices have laid nothing by, it is not for want of being told.'],
    ['pleased', 'The Administration has shown some sense in better times. Now it can show it in worse.'],
  ],
  'slump.note': ['Buyers Outside are giving fewer orders, and prices are falling.'],
  'pickup.head': ['The tide turns', 'Trade is better', 'Orders again', 'The worst is over'],
  'pickup.bank': ['Buyers Outside take heart', 'Prices begin to rise'],
  'pickup.line': ['It is early to cheer, but not to smile', 'The postman brings orders, and not excuses'],
  'pickup.tell': [
    'They are writing again. Buyers Outside who had not been heard of since trade fell off are giving orders, and asking how soon. Nobody is building a monument to it yet, but the clerks who open the post are humming.',
    'It has been a long lean time, and it seems to be over. There are orders from Outside, and the prices that go with them are better.',
  ],
  'pickup.more': [
    'To those who held on, our respects. To those who could not, there may be work again.',
    'The works that kept their hands together will be the quickest away.',
  ],
  'pickup.note': ['Trade Outside is mending, and orders are coming in again.'],
  'money-dear.head': ['Money is dearer', 'The price of borrowing'],
  'money-dear.tell': [
    'Whoever wants to borrow Outside must now pay about {now}. When we last looked it was {was0}.[ The lenders are nervous, with trade as it is.]',
    'Money has gone up. Lenders Outside ask about {now}, and it was {was0}. It is a poor month for anybody with a building half up.',
  ],
  'money-dear.more': ['Those who owe already may sleep. Their bargain is made.', 'The prudent will wait, if they can.'],
  'money-dear.note': ['Money Outside is dearer, at about {now}.', 'Lenders Outside now ask about {now}.'],
  'money-cheap.head': ['Money is cheaper', 'A good month for borrowers'],
  'money-cheap.tell': [
    'Lenders Outside are content with about {now}, and it was {was0}. If anybody has a thing to build and the nerve to build it, this is the time.',
    'Money can be had for about {now}, against {was0} before. We mention it to the Administration, which has been known to owe some.',
  ],
  'money-cheap.more': [
    'It has to be paid back, all the same. Cheap money has ruined more people than dear.',
    'The savings bank will have to look to its own rate.',
  ],
  'money-cheap.note': ['Money Outside is cheaper, at about {now}.', 'It costs less to borrow Outside: about {now}.'],

  // ---- The farms
  'harvest.head': [
    ['poor', 'A poor harvest'],
    ['poor', 'Thin stacks'],
    ['poor', 'Short in the ear'],
    ['good', 'The barns are full'],
    ['good', 'A harvest to remember'],
    ['good', 'Corn to the rafters'],
    ['usual', 'The harvest is in'],
    ['usual', 'Neither fat nor lean'],
    ['usual', 'Harvest home'],
    ['usual', 'Corn in, and no complaints'],
    ['good', 'More corn than barn'],
    ['poor', 'Little to carry'],
  ],
  'harvest.bank': [
    ['poor', '{off} per cent under a usual year'],
    ['good', '{off} per cent over a usual year'],
    ['usual', 'A fair year, and no more'],
    ['corn', 'Corn at {corn} the ton'],
  ],
  'harvest.line': [
    ['poor', 'The farmers say that it is the worst ever known. They say so every year, but this time it is bad'],
    ['good', 'And still the farmers find something to shake their heads at'],
    ['good', 'Waggons late into the evening'],
    ['poor', 'Rent day comes round all the same'],
  ],
  'harvest.tell': [
    [
      'poor',
      'The last waggon is in, and there was room in it. Our corn this year is about {off} per cent short of a usual crop, and the stacks look it.[ It was making {corn} the ton at {market}.]',
    ],
    [
      'poor',
      'You may walk round some of this year’s ricks without getting tired. The yield is about {off} per cent below the common run, and there are farms where the corn was hardly worth the cutting.[ Corn stands at {corn} the ton.]',
    ],
    [
      'good',
      'There are ricks this year where nobody living has seen a rick before. The crop is about {off} per cent above a usual one, and every barn in the district is stuffed with it.[ Corn is {corn} the ton.]',
    ],
    [
      'good',
      'The reapers went home by moonlight, and the horses walked in their sleep. It is a splendid crop, about {off} per cent over the usual[, and corn is making {corn} the ton].',
    ],
    [
      'usual',
      'The corn is carried, and it is an honest middling crop, much as in any other year.[ It is making {corn} the ton at {market}.]',
    ],
    [
      'usual',
      'The fields are bare and the ricks are thatched. Nobody is ruined by this harvest and nobody is made.[ Corn is {corn} the ton.]',
    ],
    [
      'poor',
      'They had done with carrying early, and that is never a good sign. The corn is about {off} per cent under a usual year.[ It makes {corn} the ton, which is some comfort to those who have any.]',
    ],
    [
      'poor',
      'A farmer showed us an ear of corn in the palm of his hand, and did not say anything. The crop is about {off} per cent short[, and the price is {corn} the ton].',
    ],
    [
      'good',
      'The corn stood so thick this year that the reaper had to be rested. It is in, and it is about {off} per cent more than we are used to.[ The price is {corn} the ton.]',
    ],
    [
      'good',
      'They were still carrying by lamplight, and nobody complained of it. It is a great crop, about {off} per cent over a usual one[, and corn stands at {corn} the ton].',
    ],
    [
      'usual',
      'It is an ordinary harvest, and there have been years when we should have been thankful for the word.[ Corn is {corn} the ton.]',
    ],
    [
      'usual',
      'The stubble is pale and the geese are on it. As to the crop, it was what it mostly is.[ At the market they ask {corn} the ton.]',
    ],
  ],
  'harvest.more': [
    [
      'poor',
      'It is felt beyond the farm gate. A farmer who has had a bad year does not buy boots, or a cart, or give to the reading room.',
    ],
    ['poor', 'The gleaners had a short day of it.'],
    ['good', 'The millers will pay the less for it. There is no pleasing everybody in a cornfield.'],
    ['good', 'The harvest suppers were loud. We were at one of them, and are still hearing it.'],
    ['usual', 'The harvest hymns were sung, and meant.'],
  ],
  'harvest.note': [
    ['poor', 'The corn is in, and is about {off} per cent short.'],
    ['good', 'The corn is in, and is about {off} per cent over the usual.'],
    ['usual', 'The corn is in. A usual year.'],
  ],
  'drained.note': [
    'About {acres} acres of wet land at {farm} are being drained.',
    'The drainers are at {farm}, where about {acres} acres have stood in water every winter.',
    'Pipes are going in at {farm}, under about {acres} acres that grew more rushes than corn.',
    'About {acres} acres at {farm} are to be made dry at last.',
    'Draining has begun at {farm}, on about {acres} acres.',
  ],
  'drained-done.note': [
    'The draining at {farm} is finished, and about {acres} acres should bear the better for it.',
    '{farm} has its new drains, under about {acres} acres.',
    'They have done with draining at {farm}. About {acres} acres may be walked over in ordinary boots.',
  ],
  'grass.note': [
    'The plough is given up on about {acres} acres at {farm}, which are laid down to grass.',
    'About {acres} acres at {farm} have gone down to grass, for sheep and cattle.',
    ['hill', 'The hill at {farm} has beaten the plough at last. About {acres} acres are down to grass.'],
    'More grass: about {acres} acres at {farm}, where there was corn.',
  ],
  'dairy.note': [
    'About {acres} acres at {farm} are given over to cows.',
    '{farm} is in part to be a dairy. About {acres} acres go to it.',
    'Milk in place of corn at {farm}, on about {acres} acres.',
  ],
  'orchard.note': [
    'About {acres} acres at {farm} have been planted with apples and plums, for the morning train.',
    'Fruit trees are going in at {farm}, on about {acres} acres. Boys are asked to be patient.',
    'An orchard of about {acres} acres has been planted at {farm}.',
    'Apples and plums are to grow at {farm}, where about {acres} acres grew corn.',
  ],
  'grazier.note': [
    'About {acres} acres at {farm} have been let to a grazier.',
    'A grazier has taken about {acres} acres at {farm}.',
  ],
  'thresher.head': ['Steam in the stackyard', 'The new thresher'],
  'thresher.tell': [
    '{who} have a steam thresher. It cost {cost}, and frightened the horses and the vicar on its way from the station.',
    'A steam threshing machine has been bought by {who}, for {cost}. It is to be seen at work by anybody who does not mind the dust.',
  ],
  'thresher.more': [
    'The flail may now be hung up over the chimney piece, for visitors.',
    'It does in a day what used to fill the winter. What the winter is to be filled with now is not its affair.',
  ],
  'thresher.note': [
    '{who} have bought a steam thresher, for {cost}.',
    'A steam thresher for {who}. The price was {cost}.',
  ],
  'shared-thresher.note': [
    'The farmers have joined together for a steam thresher, at {cost}.',
    'A steam thresher has been bought in common by the farmers, for {cost}.',
    'The farmers go shares in a steam thresher, at {cost}. There will be argument about whose turn it is.',
  ],
  'tenant.head': ['{farm} given up', 'A farm without a farmer', 'Beaten by the harvest'],
  'tenant.bank': ['The tenant goes after the bad harvest', 'About {acres} acres let for grass'],
  'tenant.tell': [
    'The tenant of {farm} has given it up. The harvest was the end of it. About {acres} acres are let for grass and a neighbour takes the rest, and the house stands with its shutters to.',
    'There is no light in the kitchen at {farm}. After the harvest we have had, the tenant could not go on. A neighbour will work a part of the land, and about {acres} acres go down to grass.',
  ],
  'tenant.more': [
    'We have known farmers leave for a better farm. That is not what this was.',
    'It takes a good many years to learn a farm, and a morning to leave it.',
  ],
  'tenant.note': ['The tenant of {farm} has given it up after the bad harvest.'],
  'barn.note': [
    'A barn is to go up at {farm}.',
    'A new barn for {farm}, where there was more corn than roof.',
    '{farm} is building a barn.',
    'They are to have a barn at {farm}.',
  ],
  'land-sold.note': [
    'About {acres} acres have been bought by {who} from {from}, for {cost}.',
    '{who} have added about {acres} acres to what they hold. They were {from}’s, and fetched {cost}.',
  ],
};
