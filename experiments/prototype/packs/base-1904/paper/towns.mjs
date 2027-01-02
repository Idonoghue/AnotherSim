// The Marrable Advertiser on the towns, the roads, the rates and the Administration. How these tables are read is at
// the head of index.mjs.
export default {
  // ---- Shops. where: 'at Cray', or with how many in each place if there are several
  'shops-shut.head': [
    'Shutters up',
    'More shutters than shops',
    'Trade leaves the High Street',
    'The shops of {place}',
  ],
  'shops-shut.tell': [
    [
      'single many',
      '{n} shops have put up their shutters at {place}[ since {month}]. Custom has gone elsewhere, or has gone without.',
    ],
    [
      'single many',
      'Walk down the street at {place} and count the shutters. {n} shops have shut[ since {month}] for want of anybody to serve.',
    ],
  ],
  'shops-shut.more': [
    'A shop that shuts takes the lamp in its window along with it.',
    'The landlord will want a tenant, and the tenant will want customers.',
  ],
  'shops-shut.note': [
    '{shops} {have} shut {where} for want of custom.',
    'Want of custom has shut {shops} {where}.',
    '{shops} {where} {have} put up the shutters.',
    ['one single', 'One shopkeeper fewer. Another has sold the scales and the counter.'],
    'The bell over the door will not ring again at {shops} {where}. Too few came in.',
    '{shops} {where} {have} given up, there being too little taken over the counter.',
  ],
  'shops-open.head': ['New shops for {place}', 'Something fresh in the window', 'Business is brisk'],
  'shops-open.tell': [
    [
      'single many',
      '{n} shops have opened at {place}[ since {month}], and there is paint still wet on some of the doors. People do not hang out a sign where nobody is buying.',
    ],
    [
      'single many',
      'There are {n} new names over shop windows at {place}[ since {month}]. It is a better sign of the times than anything said at a meeting.',
    ],
  ],
  'shops-open.more': [
    'The older shops say that they are not at all put out. They have washed their windows.',
    'We wish them good weight and prompt payers.',
  ],
  'shops-open.note': [
    '{shops} {have} opened {where}.',
    '{newshops} {where}, and somebody in an apron on the step.',
    '{newshops} {where}. The old ones have taken to dusting.',
    'There {are} {newshops} {where}.',
    'Trade is thought good enough for {newshops} {where}.',
    'Look in at {newshops} {where}. Civility costs nothing in an opening week.',
  ],
  'inn-shut.note': [
    'An inn has shut {where}. The thirsty have further to walk.',
    'Last orders have been called for good at an inn {where}.',
  ],
  'inn-open.note': [
    'An inn has opened {where}.',
    'There is a new inn {where}, and already a party that will not go into it.',
  ],

  // ---- Rent, want of work, people who go
  'flitting.head': [
    'Flitting from {place}',
    'Carts on the road from {place}',
    '{place} packs up',
    'Gone for better wages',
  ],
  'flitting.bank': [
    'They have work, and still they go',
    ['there', 'A month’s pay worth {here} here and {there} elsewhere'],
  ],
  'flitting.line': ['The carter has never been so busy', 'And nobody waves them back'],
  'flitting.tell': [
    'You may see them any morning on the road from {place}, with the bed on the cart and the clock on somebody’s knee. They are not out of work.[ When rent, rates and the shops have been paid, a month’s wage is worth {here} there, and {there} elsewhere], and people can count.',
    '{place} is losing people it can ill spare. They have places, and are giving them up.[ A month’s pay goes as far as {here} there after all is paid. In other towns it goes as far as {there}.]',
  ],
  'flitting.more': [
    'At this rate the place will have more chimneys than people.',
    'Those who go are the ones who can. That is what ought to trouble us.',
    'The schoolmaster has had to rub names off the slate.',
  ],
  'flitting.view': [
    ['cross', 'The Offices will find it out when they come to collect.'],
    'Lower rents, lower rates or better pay would hold them. Something of the kind might be managed.',
  ],
  'flitting.note': [
    'Families with work are leaving, as their wages go further elsewhere.',
    'More carts going out than coming in.',
  ],

  // ---- Houses
  'pulled.head': ['Down they come', 'The pick and the crowbar', 'Gone from the street'],
  'pulled.tell': [
    [
      'many',
      '{n} houses have been pulled down at {place}. Nobody had lived in them for {years} years, unless it was starlings. People stood and watched their grandmothers’ wallpaper come out into the daylight.',
    ],
    [
      'many',
      'There is more sky than there was at {place}. {n} houses that had stood empty for {years} years have come down.',
    ],
  ],
  'pulled.more': [
    'It may be that they were past saving. Nobody was ever past wanting a roof.',
    'The bricks are for sale, and the ground is for nettles until somebody has a better idea.',
  ],
  'pulled.note': [
    ['!many', 'An old house that nobody had lived in for {years} years has been pulled down.'],
    ['!many', 'An empty house has come down. It had waited {years} years for a tenant.'],
    ['many', '{n} empty houses have been pulled down. They had stood so for {years} years.'],
    ['many', 'The housebreakers have taken down {n} houses that had been empty for {years} years.'],
    ['!many', 'Down has come a house that was {years} years empty, and some good plums with it.'],
  ],
  'neglect.head': ['Buckets on the stairs', 'Who mends the roof?'],
  'neglect.tell': [
    'The landlords of {n} houses {where} have left off mending them. The rents, they say, do not pay for it. We notice that the rents are collected all the same.',
  ],
  'neglect.more': [
    'A slate costs a few pence. A ceiling costs more.',
    'Tenants are advised to keep a bucket, and a receipt.',
  ],
  'neglect.note': [
    'Some landlords {where} have left off repairing, and say that the rents do not pay for it.',
    'Repairs are being put off {where}. The landlords plead low rents.',
    'There are slates missing {where}, and landlords who do not mean to put them back.',
    'Houses {where} are being let go. Their owners say that it does not pay to mend them.',
    'Another wet corner {where}: owners find the rents too low to mend for.',
    'Tenants {where} have given up asking for the glazier. The owners are not spending.',
    'Less and less is laid out on old houses {where}.',
    'Paint is peeling {where}, and the owners look the other way.',
  ],
  'mended.note': [
    'A good deal of mending has been done. {n} buildings have been put in order.',
    '{n} buildings have been repaired, and look the younger for it.',
    'Slaters and glaziers have been busy. {n} buildings are the better for them.',
  ],
  'putright.note': [
    'The private landlords are putting {n} neglected houses in order, at a cost of {cost}.',
    '{cost} is being spent by the private landlords on {n} houses that badly wanted it.',
    'Tenants had begun to look elsewhere, and the landlords have found {cost} to mend {n} houses.',
    'The private landlords have sent for the slater at last. {n} houses are being mended, for {cost}.',
  ],
  'plots.head': [
    'Pegs and string',
    'Room to build at {place}',
    'New streets at {place}',
    'Ground for building',
    'Streets, and nobody in them yet',
  ],
  'plots.tell': [
    'The new streets at {place} are laid, and {n} plots stand ready with a peg at each corner. There is nothing to see there yet but kerbs and hope.',
    'You may walk down a street at {place} on which there is not a single house. There are {n} plots on it, all ready for the builder.',
    'Kerbs are down and drains are in at {place}, and {n} plots lie ready. The surveyor has taken his pegs out of the way of the cart, and somebody has put them back.',
    '{n} plots may be built on at {place} from today. The new streets are made up, and as straight as the ground allows.',
  ],
  'plots.more': [
    'Names for the streets are to be settled later. Suggestions have been received, and some of them could be printed.',
    'Children have taken possession in the meantime.',
  ],
  'plots.note': [
    ['many', '{n} new plots are ready to build on.'],
    ['many', 'The new streets are made up, with {n} plots along them.'],
    ['many', 'Room for the builder: {n} plots, all pegged out.'],
    ['!many', 'There is a new plot to be built on.'],
    ['!many', 'One more plot is pegged out.'],
  ],
  'homes-own.head': ['{firm} house their hands', 'A roof with the wage', 'Houses for the hands', 'Built by the firm'],
  'homes-own.tell': [
    'There is nothing to let at {place}, and so {who} are building {what} for the people who work for them. It saves a long walk at both ends of the day.',
    '{who} could find hands for {place} but no beds for them. {what} {is} to be built.',
    '{who} will put up {what} at {place}, and let to their own people. They had tried to take on hands, and the hands had asked where they were to sleep.',
    'Those who work for {who} at {place} are to have a roof from the same place as their wages. {what} {is} to be built for them, as there is nothing to let.',
  ],
  'homes-own.more': [
    'It is handsome, and it is also good business.',
    'Who loses the work will lose the house as well. We hope that it has been thought of.',
  ],
  'homes-own.note': [
    '{who} are building {what} for their own hands.',
    '{what} {is} to go up for the hands of {who}, as nothing is to be had.',
  ],
  'homes-let.note': [
    '{who} {are} building {what}, to let. There is nothing else empty there.',
    '{what} to let {is} being built by {who}.',
    '{who} {are} putting up {what}, and will not want for tenants.',
  ],
  'shop-built.note': [
    '{who} {are} to build a shop, there being more custom than the shops can serve.',
    'Another shop is to be built, by {who}.',
    '{who} {have} taken ground for a shop.',
  ],
  'houses-sold.note': [
    '{what} {have} been sold to {who} for {cost}.',
    '{who} {have} bought {what}, and given {cost}.',
    'For {cost}, {what} {have} gone to {who}.',
  ],
  'villa.head': ['A fine house', 'Money comes to live at {place}'],
  'villa.tell': [
    '{who} {are} building a house at {place} that will have more windows than some streets have. There is talk of a carriage sweep.',
  ],
  'villa.more': [
    'We are told that the bath has a room to itself.',
    'The neighbours will be able to see it. It is thought that they are meant to.',
  ],
  'villa.note': ['{who} {are} building a fine house.', 'A villa is going up for {who}.'],

  // ---- Given to the place
  'reading.head': [
    'Somewhere to sit',
    'A reading room for {place}',
    'Books in place of beer',
    'A lamp for the evenings',
  ],
  'reading.bank': ['A lamp, a fire and a newspaper', 'And nothing to pay at the door'],
  'reading.tell': [
    'There has never been anywhere to sit at {place} of an evening but the inn, and the inn expects you to drink. {who} {are} to give the place a reading room, and {pays} for all of it.',
    'On a winter night there is one lighted door at {place}, and it is the inn’s. There is to be another, and behind it a reading room. {who} {are} to build it.',
    'A reading room is to be built at {place}, and {who} {are} to pay for it. Until now whoever wished to sit down of an evening had to buy something first.',
    '{who} {have} done what this paper has recommended to people of means for years, and {are} to give {place} a reading room.',
  ],
  'reading.more': [
    'This paper will be found on the table there, we trust, and not under the lamp.',
    'The landlord of the inn has said nothing. He has had his sign painted.',
    'Books will be welcome, if the last page is still in them.',
  ],
  'reading.note': [
    '{who} {are} to give the place a reading room.',
    'A reading room is to be built, at the cost of {who}.',
  ],
  'reading-open.head': ['The reading room open', 'The lamp is lit', 'Quiet, please'],
  'reading-open.tell': [
    'The reading room at {place} has its door open and its stove lit.[ It is the gift of {who}.] On the first evening every chair was taken, and there was a discussion about whose turn it was with the illustrated paper.',
    'Boots are to be wiped, and there is to be no spitting. Otherwise everybody is welcome at the new reading room at {place}[, which {who} gave].',
    'They lit the lamp in the reading room at {place} for the first time last week.[ {who} gave it.] The illustrated papers went first, then the seat by the stove, and before closing there was somebody asleep over a volume of sermons.',
    '{place} has somewhere to sit in the evening. The reading room is open[, by the kindness of {who}], and whoever has an hour and clean hands may go in.',
  ],
  'reading-open.more': [
    'It cost less than a mile of bad road, and will be more used.',
    'May the young find their way to it before they find their way elsewhere.',
    'We hear that the inn has bought a dartboard.',
  ],
  'reading-open.note': [
    'The new reading room is open.',
    'There is a fire in the reading room, and the door is on the latch.',
  ],
  'window.head': ['Coloured light', 'A window for the church', 'In glass and lead'],
  'window.tell': [
    'There is a new window in the church at {place}, the gift of {who}. When the sun gets round to it there is red and blue on the flagstones, and the children do not hear the sermon.',
    '{who} {have} given the church at {place} a coloured window. Some hold that the saint has too much beard. We think it very handsome.',
    'The glazier has come and gone, and the church at {place} has a coloured window in it. {who} {have} paid for it, and asked that nothing should be said from the pulpit. Nothing was said about the newspaper.',
    'People who have not been seen in church at {place} since their own wedding were there on Sunday. {who} {have} given it a window of coloured glass, and everybody wished to be able to say what they thought of it.',
  ],
  'window.more': [
    'It will be there when everybody who has an opinion on it is not.',
    'Nobody was asked to subscribe, which made it the more admired.',
  ],
  'window.note': [
    '{who} {have} given the church a coloured window.',
    'A window of coloured glass has been put into the church, the gift of {who}.',
    'The church has a new window, from {who}.',
  ],
  'civic-done.head': ['{What} for {place}', 'Open to all'],
  'civic-done.tell': [
    '{What} has been finished at {place}[, for the Administration]. Every child in the place had been through it by the evening, and some of the grandmothers.',
  ],
  'civic-done.more': ['It was wanted, and here it is.'],
  'civic-done.note': ['{What} has been finished.', 'They have finished {what}.'],

  // ---- The market
  'market-full.head': ['Not a pitch to be had', 'Elbows at the market', 'Full from end to end'],
  'market-full.tell': [
    'Every pitch in {place} market is taken[, and there are {more} who would come if somebody would move over]. You can buy a goose there, and a bootlace, and an opinion.',
    'There is no getting a barrow into {place} market. Every pitch is let[, and {more} traders have asked and been sent away].',
    'There is not room to put down a basket in {place} market. Every pitch is taken[, and {more} who wanted one have been told to come again].',
    'They were selling from the steps at {place} last market day, because there was nowhere else left to sell from. Every pitch is let[, and {more} traders are waiting for one].',
  ],
  'market-full.more': [
    'A place that turns trade away at the gate might think of a wider gate.',
    'The dues are paid without a murmur, or nearly.',
  ],
  'market-full.note': ['Every pitch in the market is taken.', 'The market is full, and traders are turned away.'],
  'market-thin.head': ['Gaps at the market', 'Where are the stalls?', 'A thin market'],
  'market-thin.tell': [
    'Of the {pitches} pitches in {place} market only {taken} are taken. One may hear one’s own boots there, which was never so on a market day.',
    '{taken} stalls and a good deal of empty stone: that is {place} market, which has room for {pitches}.',
    'It was a poor show at {place} on market day. {taken} pitches were taken, of {pitches}, and the keeper had time to read the paper.',
  ],
  'market-thin.more': [
    'The traders blame the dues, the roads, and one another.',
    'Some say that it is the custom that has gone. The custom says that it is the stalls.',
  ],
  'market-thin.view': [
    [
      'cross',
      'The Administration takes its due from every pitch. It has contrived to make the sum smaller by making the charge larger.',
    ],
    'Cheaper pitches would fill the gaps. We make a present of the idea.',
  ],
  'market-thin.note': ['Only {taken} of the {pitches} pitches in the market are taken.'],
  'dues.head': [
    ['up', 'The stallholders are not pleased'],
    ['up', 'Dearer to sell a cabbage'],
    ['!up', 'Cheaper pitches'],
    ['!up', 'Good news for barrows'],
    ['up', 'The price of a pitch'],
    ['!up', 'Room for the small trader'],
    ['up', 'Market dues raised'],
    ['!up', 'Market dues lowered'],
  ],
  'dues.tell': [
    [
      'up',
      'A pitch in {place} market is now {now} a month, and it was {was0}. What was said about it at the stalls cannot be set in type.',
    ],
    [
      '!up',
      'A pitch in {place} market is down to {now} a month, from {was0}. Some faces may be seen there again that had not been seen for a while.',
    ],
    [
      'up',
      'The Administration wants {now} a month for a pitch in {place} market. Until now it has been content with {was0}.',
    ],
    ['!up', 'It costs less to stand in {place} market. {now} a month is the charge, in place of {was0}.'],
    [
      'up',
      'Whoever sells in {place} market will pay {now} a month to stand there. It was {was0}, and that was thought enough by everybody but the Administration.',
    ],
    [
      '!up',
      'The Administration has thought better of its market dues. A pitch at {place} costs {now} a month, where it was {was0}.',
    ],
    [
      'up',
      'From {was0} to {now} a month: that is what has happened to the price of a pitch in {place} market, and the stallholders had it from the man with the book.',
    ],
    [
      '!up',
      'There is good news for anybody with a barrow. {place} market asks {now} a month for a pitch now, and no longer {was0}.',
    ],
  ],
  'dues.more': [
    ['up', 'It will be found again in the price of eggs.'],
    ['!up', 'We hope to see it in the price of eggs, and do not count upon it.'],
    ['up', 'Some of the smaller ones will reckon whether it is worth the walk.'],
    ['!up', 'It is the small ones who stay away first, and who come back first.'],
  ],
  'dues.view': [
    ['up cross', 'They have taxed the roof, and now they have found the barrow.'],
    ['!up', 'It was asked for, and it has been done. We can say so when it is so.'],
  ],
  'dues.note': [
    ['up', 'A pitch in the market goes up from {was0} to {now} a month.'],
    ['!up', 'A pitch in the market comes down from {was0} to {now} a month.'],
    ['up', 'The market dues are raised to {now} a month.'],
    ['!up', 'The market dues are lowered to {now} a month.'],
  ],

  // ---- Roads
  'road-done.head': [
    '{road}',
    'The road is open',
    '{end} is nearer',
    'Carts on the new road',
    ['kept', 'Done, and when they said'],
  ],
  'road-done.bank': [
    'Dry wheels at last',
    ['hard', 'Stone from end to end'],
    ['kept', 'Finished in good time'],
    ['lateby', '{lateby} months behind, but done'],
    'From {a} to {b}, dry shod',
  ],
  'road-done.line': [
    'Let those who called it folly walk on it',
    ['lateby', 'It was promised for {promised}. We forgive, and do not forget'],
    'The carter’s horse approves',
  ],
  'road-done.tell': [
    'A cheer went up when a waggon with a load of coal on it went over the new road from {a} to {b} without a wheel sinking. [It is hard stone the whole way, and ]it is open to everybody.',
    'The barrier is down and the lamps have been taken in. The new road from {a} to {b} is open[, and {km} of it lie as flat as a table].',
    'You can now go from {a} to {b} and keep your hat on.[ The new road is {km} of sound work.] An old carter who was asked what he thought got down, stamped on it, and got up again.',
    'They have finished the road from {a} to {b}. We walked it on Sunday, with half of {a}, and met half of {b} coming the other way.',
  ],
  'road-done.more': [
    ['loads', 'About {loads} tons went that way in the month, road or no road. It will go the easier now.'],
    'The price of a load goes by the state of the road, and every shop will feel the difference.',
    ['lateby', 'We were told that we should have it by {promised}. Well, we have it.'],
    [
      'kept',
      'It was promised for {promised}, and there it lies. We have waited years to be able to print such a sentence.',
    ],
  ],
  'road-done.view': [
    [
      'pleased',
      'Credit where it is due: the Administration said that it would make a road, and it has made one. Now for the next.',
    ],
    [
      'cross',
      'One good road does not mend the others. But it is a good road, and we shall not be so small as to say less.',
    ],
    'This is what rates are for. We wish that it could be said more often.',
    'It wants looking after now. A road is like a roof, and the Offices are apt to forget a thing when it is finished.',
  ],
  'road-done.note': ['The new road from {a} to {b} is open.'],
  'road-mud.head': [
    'The {end} road a bog',
    'Mud to the axle',
    'Lost: one road',
    'A disgrace on wheels',
    ['again', 'Still mud'],
  ],
  'road-mud.bank': ['{times} times the cost to send a load', '{a} to {b}, if you dare'],
  'road-mud.line': [
    'The Administration is invited to drive over it',
    ['was', 'We wrote of it in {was}. It has got no drier'],
    'Bring a rope',
  ],
  'road-mud.tell': [
    'It is called the road from {a} to {b}, and it is mud. It costs {times} times as much to send a load by it as by a sound road, and some loads do not arrive.',
    'A horse went in up to the hocks last week on the road from {a} to {b}, and was got out with planks. It is mud, and nothing but mud. Carriers ask {times} times the proper price, and we cannot find it in us to blame them.',
    'If the Administration wishes to know where the road from {a} to {b} has gone, it is under the water. What a load costs by it is {times} times what it should be.',
  ],
  'road-mud.more': [
    'Doctors use it too, and so do midwives.',
    ['loads', 'There are {loads} tons a month to be got over it somehow.'],
    'The bill is paid at every counter at {a} and at {b}.',
  ],
  'road-mud.view': [
    [
      'cross',
      'There is a Department of Works. We have seen the name on the door. We should like to see it on a shovel.',
    ],
    ['!cross', 'The Administration has mended worse. We ask it to take a pair of stout boots and go and look.'],
    'What do we pay rates for? We put the question as civilly as we can, with mud on our trousers.',
  ],
  'road-mud.note': ['The road from {a} to {b} is mud, and a load by it costs {times} times what it should.'],
  'road-ruts.head': ['Ruts', 'Hold on to your teeth', 'The {end} road again', 'A road in want of stone'],
  'road-ruts.tell': [
    'The road from {a} to {b} is in a bad way. The ruts are deep enough to lose a boot in, and a load costs {times} times what it would on a sound one.',
    'We have had complaints of the road from {a} to {b}, and we have driven over it, and we add our own. Carriers are charging {times} times the fair price.',
    'Somebody has broken a spring between {a} and {b}, and somebody will break a neck. The road is badly rutted, and carting by it costs {times} times what it ought.',
  ],
  'road-ruts.more': [
    'A few loads of stone now would save a great many later. It is no secret. Every farmer knows it.',
    ['loads', '{loads} tons went over it in the month, and every one of them made it worse.'],
  ],
  'road-ruts.view': [
    ['cross', 'The Offices will say that it is on a list. We have heard a good deal about that list.'],
    'A word to the road men, if anybody can find them: it is the part by the turning that is worst.',
  ],
  'road-ruts.note': [
    'The road from {a} to {b} is badly rutted.',
    'Carriers complain of the road from {a} to {b}, which is full of ruts.',
  ],
  'road-right.note': [
    'The road from {a} to {b} has been put right.',
    'Stone has been laid where it was wanted on the road from {a} to {b}.',
    'The road from {a} to {b} is fit to drive on again.',
  ],

  // ---- Rates, and work found
  'rates-up.head': [
    'Up go the rates',
    'The ratepayer pays',
    'Another turn of the screw',
    '{now} in the pound',
    ['again', 'The rates up again'],
    'Rates: {now}',
    'Dearer to live here',
  ],
  'rates-up.bank': ['{now} in the pound, from {was0}', 'Homes, shops and works all to pay', 'Where is it to end?'],
  'rates-up.line': [
    'The Offices are sorry. They always are',
    'Look for it on your next demand',
    'And what shall we have for it?',
  ],
  'rates-up.tell': [
    'The Administration has put the rates up. It was {was0} in the pound and it is to be {now}, and everybody with a roof or a counter will pay it.',
    'There will be some plain speaking when the next demand notes go out. The rate is {now} in the pound. It was {was0}.',
    'From {was0} in the pound to {now}: that is the Administration’s news for its ratepayers, and it was not delivered by a brass band.',
    'The rate is fixed, and it is fixed higher: {now} in the pound, in place of {was0}. Those who had put something by for the winter now know what it was for.',
    '{now} in the pound. We set it in the plainest type we have, so that there may be no mistake about it. Until now it has been {was0}.',
    'Shopkeepers stood in their doorways on Saturday and did sums on their fingers. The rate goes from {was0} in the pound to {now}.',
  ],
  'rates-up.more': [
    'The landlord will put it on the rent, the shopkeeper will put it on the tea, and the customer will look for somebody to put it on.',
    'In other towns the rate is about {there}. We merely mention it.',
    'It may be that it could not be helped. Then let the figures be printed, and we will print them.',
    'A works may take its machines to a cheaper town. A cottage stays where it is, and pays.',
  ],
  'rates-up.view': [
    ['cross', 'We have paid, and looked about us for what we paid for. Now we are to pay more and look harder.'],
    ['pleased', 'We had begun to speak well of the Administration. It is a pity to be interrupted.'],
    'A rate is fair when it can be seen: in a road, in a pump that works, in a school with a teacher in it. We shall go round and look.',
  ],
  'rates-up.note': ['The rate goes up from {was0} to {now} in the pound.'],
  'rates-down.head': ['Down come the rates', 'We rub our eyes', 'Something for the ratepayer', 'A lighter demand'],
  'rates-down.bank': ['{now} in the pound, from {was0}', 'Read it again, it is no misprint'],
  'rates-down.line': ['Let it not be the last time', 'The Offices have surprised everybody'],
  'rates-down.tell': [
    'The rates are to come down. It will be {now} in the pound where it was {was0}, and we have had the figure read over to us to be certain of it.',
    'It is not often that we can say it, and so we shall say it slowly. The rate is lowered, from {was0} in the pound to {now}.',
    'An Administration has been known to put up a rate. Ours has put one down: {now} in the pound, and it was {was0}.',
    '{now} in the pound is the new rate. The old one was {was0}. There were no speeches, and the notice was so small that some of our readers will have it first from us.',
    'Whoever pays rates may pay a little less of them. {was0} in the pound is over and done with, and it is {now} from now on.',
  ],
  'rates-down.more': [
    'There are works that were looking over the hedge at cheaper towns. They may now look back.',
    'What is saved will be spent, and most of it within a mile.',
  ],
  'rates-down.view': [
    ['pleased', 'Good roads and a lower rate do not often walk in together. We take off our hat.'],
    ['cross', 'It is welcome. It would be more so if the roads were not being starved to pay for it.'],
    'We hope that it has been reckoned out to the end, and that we shall not be asked for it back.',
  ],
  'rates-down.note': ['The rate comes down from {was0} to {now} in the pound.'],
  'lent.head': ['A loan to {firm}', 'Public money for the {noun}'],
  'lent.tell': [
    'The Administration has lent {sum} to {works}. It is the ratepayers’ money, and it is to come back.',
    '{sum} of the public’s money has gone as a loan to {works}[, where {hands} hands are employed].',
  ],
  'lent.view': [
    ['cross', 'We have known money to go out of that door and lose its way home.'],
    'To lend is right, if it keeps people in their places. We shall ask after it from time to time, as a creditor does.',
  ],
  'lent.note': [
    'The Administration has lent {sum} to {works}.',
    '{sum} has been lent to {works} out of the public purse.',
  ],
  'given.head': ['{sum} given', 'A present from the ratepayers'],
  'given.tell': [
    'The Administration has given {sum} to {whom}. It is not a loan, and nobody will be asked for it back.',
    '{sum} has gone from the Administration to {whom}, as a gift.',
  ],
  'given.view': [
    ['cross', 'The Administration is generous. It is easy to be, with our money.'],
    'It may save more than it costs. That is for the next few months to show.',
  ],
  'given.note': ['The Administration has given {sum} to {whom}.', 'A gift of {sum} from the Administration to {whom}.'],

  // ---- When the money runs out
  'unpaid.head': ['Wages not paid', 'The public purse is empty', 'A scandal at the Offices', 'Nothing in the box'],
  'unpaid.bank': ['People who worked for us go without', 'The Administration cannot meet its bill'],
  'unpaid.line': ['And some of them will not come back', 'Somebody knew of this. Who?'],
  'unpaid.tell': [
    'People went to the Offices for their wages and came away without them. The Administration cannot pay everybody it employs, and some are already leaving.',
    'There was a line of people at the door of the Offices on Saturday, and the box was empty before the end of it was reached. The Administration has not been able to pay all who work for it, and some will not be there on Monday.',
    'We did not believe it, and went to ask, and it is so. Wages are owing at the Offices. The Administration has more people to pay than it has money, and those who got none are leaving.',
    'The Administration has not paid its own people. There is no softer way to put it. Those who had nothing are looking for another place, and will find one before the Administration finds another like them.',
  ],
  'unpaid.more': [
    'We do not blame those who go. They have rent to pay, and some of them pay it to the Administration.',
    'They mend the roads and mind the pumps. We shall notice that they are gone when we turn the handle.',
    'It is no answer to say that it will be made up later. The baker does not bake later.',
  ],
  'unpaid.view': [
    'Stop the building, sell what can be sold, go to the lenders with hat in hand: but pay them.',
    'We have been told, year upon year, that the finances were in hand. In whose?',
    'Let everything else wait. A wage that is earned is a debt, and the first one.',
  ],
  'unpaid.note': ['The Administration has not been able to pay all its people.'],
  'court.head': ['The Administration in court', 'Judgment for the lenders', 'Before the judge'],
  'court.bank': ['{n} payments missed', 'The rates are seized to pay the debt'],
  'court.line': ['Who will lend to us now?', 'Every ratepayer was in the dock'],
  'court.tell': [
    '{who} went to law over {n} payments that the Administration had missed, and won. From now on the lenders are paid out of the rates before anybody else is, before the teachers, the road men or the pumps.',
  ],
  'court.more': [
    'We were in the gallery, and were ashamed.',
    'It took the judge a very short time. There was no defence, because there is none.',
  ],
  'court.view': [
    'Somebody must go through the books with a pencil and a hard heart. If there is nobody at the Offices who can, let them say so.',
  ],
  'court.note': ['The Administration has been taken to court over {n} missed payments.'],
  'caughtup.head': ['Paid up', 'Out of the judge’s hands'],
  'caughtup.tell': [
    'The Administration has paid what it was behind with, and the court has let go of the rates. We may hold up our heads at other people’s markets again.',
  ],
  'caughtup.view': [
    'And now let it be written up over the mantelpiece at the Offices, where it can be seen: never again.',
  ],
  'caughtup.note': ['The Administration has caught up with its lenders, and the court is done with us.'],
  'bonds-paid.note': ['The Administration has paid off its bonds of {year}, {sum} in all.'],
  'bonds-unpaid.head': ['Bonds not met', 'A promise on paper'],
  'bonds-unpaid.tell': [
    'The bonds of {year} fell due, and the Administration could not repay them. Those who held them had its word, with a seal on it.',
  ],
  'bonds-unpaid.view': ['A seal costs a shilling. What it stood for was worth a good deal more.'],
  'bonds-unpaid.note': ['The bonds of {year} fell due, and have not been repaid.'],
  'pumps.head': ['Nobody at the pumps', 'Look to your water'],
  'pumps.bank': ['The men have gone unpaid', 'Who will answer for it?'],
  'pumps.tell': [
    'There is nobody looking after the pumps. The men who did it were not paid, and have gone. Fill what you can while the handle still answers.',
  ],
  'pumps.view': ['There are things that an Administration may put off. Clean water is not among them.'],
  'pumps.note': ['Nobody is minding the pumps.'],
  'schools-shut.head': ['The schools shut', 'No bell this morning', 'Shame'],
  'schools-shut.bank': ['The teachers have not been paid', 'Children in the street'],
  'schools-shut.line': ['They will remember it longer than their tables'],
  'schools-shut.tell': [
    'The schools are shut. The teachers had not had their salaries, and have gone. Children stood at the gate with their slates and were sent home, and a good many of them cheered, not knowing any better.',
  ],
  'schools-shut.more': [
    'Mothers who go out to work have nobody to leave them with.',
    'What is not learnt this year is not easily learnt later.',
  ],
  'schools-shut.view': ['We have been angry with the Administration before. We had not known how angry we could be.'],
  'schools-shut.note': ['The schools are shut, the teachers not having been paid.'],
  'schools-open.head': ['The bell rings again', 'Back to their slates'],
  'schools-open.tell': [
    'The schools are open. The teachers are paid, the stoves are lit, and the children went in looking as if they had been sentenced.',
  ],
  'schools-open.more': ['We never thought to be so pleased at the sound of the multiplication table.'],
  'schools-open.note': ['The schools are open again.'],
  'collectors.note': [
    'Hardly anybody is left at the Offices to collect the rates. We do not expect many to complain of it.',
  ],
  'roadmen-gone.head': ['Nobody on the roads', 'The road men have gone'],
  'roadmen-gone.tell': [
    'You will see no road men now. They were not paid, and they have hung up their shovels. Every rut that is made this month will be there next month, and deeper.',
  ],
  'roadmen-gone.view': [
    'It costs more to make a road than to keep one. The Administration is about to learn which sum is the larger.',
  ],
  'roadmen-gone.note': ['Nobody is at work on the roads, the men not having been paid.'],
  'crew-back.note': [
    ['pumps', 'The pumps are being looked after again.'],
    ['roads', 'The road men are back at work.'],
    ['collectors', 'There are collectors enough again at the Offices, as you will find.'],
  ],

  // ---- What the Administration builds, and how it goes
  'overdue.head': ['{spent}, and not {said}', 'Somebody cannot add'],
  'overdue.tell': [
    '{What} has cost the public {spent}. It was to have cost {said}. The difference has been paid, and the person who did the sum has still, we believe, a pencil.',
  ],
  'overdue.view': [
    ['cross', 'If this is how they reckon a small thing, we tremble for the large ones.'],
    'Prices move, and walls are crooked. We should only like to be told before, and not after.',
  ],
  'overdue.note': [
    '{What} cost the Administration {spent}. It had been put at {said}.',
    'The public has paid {spent} for {what}, which was to have cost {said}.',
  ],
  'nothing-came.head': ['Much talk, no bricks', 'It is off'],
  'nothing-came.tell': [
    'Nothing is to come of what was to have been built at {place}. It was talked of for months, and has now been left off being talked of.',
  ],
  'nothing-came.note': ['Nothing has come of what was to be built.'],
  'gaveup.head': ['Given up', 'They have thrown down the trowel'],
  'gaveup.tell': [
    'The Administration has given up {what}. It was begun with the public’s money, and it has been left off with the public’s money, and there it stands.',
  ],
  'gaveup.view': ['Somebody should be made to walk past it every day on the way to the Offices.'],
  'gaveup.note': ['The Administration has given up {what}.'],

  // ---- Who sits in the Offices. {post}: 'head of Works'
  'head-dead.head': ['Death of {name}', '{name}'],
  'head-dead.bank': ['{Post} to the last', 'Aged {age}'],
  'head-dead.line': ['The blinds are down at the Offices'],
  'head-dead.tell': [
    'We record with regret the death of {name}, {post}, at the age of {age}. The blinds at the Offices are drawn, and there is a hat still on the peg.',
    '{name}, who was {post}, is dead, aged {age}. We had our differences in this column, and they were always answered by return of post, and in a clear hand.',
    'The death is announced of {name}, {post}. Age, {age}. The clerks walked behind, and so did some who had been refused things, which says something.',
  ],
  'head-dead.more': [
    'The chair will have to be filled. It will not be filled quickly with the like.',
    'It is a post in which one is noticed chiefly when a thing goes wrong. We noticed seldom.',
  ],
  'head-dead.note': ['{name}, {post}, has died at the age of {age}.'],
  'head-gone.head': ['{name} goes', 'An empty chair at the Offices', ['quarrel', 'A door slams at the Offices']],
  'head-gone.bank': [
    ['quarrel', 'The way things are done is given as the reason'],
    '{Post} resigns',
    ['unpaid', 'Gone, and never paid'],
  ],
  'head-gone.tell': [
    [
      'quarrel',
      '{name} has resigned as {post}, and has not gone quietly. The reason given is the way in which things are done there. We have wondered about that ourselves.',
    ],
    [
      '!quarrel !unpaid !better',
      '{name} is no longer {post}. There has been a resignation, a handshake, and no explanation.',
    ],
    [
      'unpaid',
      '{name}, who was {post}, has gone, not having been paid. We do not know what else the Administration expected.',
    ],
    [
      'better',
      '{name} is leaving us. A better post has been found Outside for the {post}, and they do not come back from there.',
    ],
  ],
  'head-gone.more': [
    'Papers will lie on that desk until somebody is found to sit at it.',
    ['better', 'It is the good ones who are sent for.'],
    ['quarrel', 'We understand that there were words, and that some of them were long.'],
  ],
  'head-gone.note': ['{name}, who was {post}, has resigned.'],
  'head-retired.head': ['{name} retires', 'A well-earned armchair'],
  'head-retired.tell': [
    '{name}, who was {post}, has retired at the age of {age}. The clerks gave a clock. It is understood that bees are to be kept.',
    'At {age}, {name} has had enough of being {post}, and has gone home to a garden. There were speeches, and they were brief, by request.',
  ],
  'head-retired.more': [
    'We have had many a hard word for the Offices. We have a kind one for this servant of them.',
    'The next one will find the pencils sharpened.',
  ],
  'head-retired.note': ['{name}, who was {post}, has retired at the age of {age}.'],
  'head-dismissed.head': ['Dismissed', '{name} put out'],
  'head-dismissed.tell': [
    '{name}, who was {post}, has been dismissed. The Administration gives no reason, and there are as many going about as there are people to give them.',
  ],
  'head-dismissed.more': ['It was done on one day, and a box was fetched on the next.'],
  'head-dismissed.note': ['{name}, who was {post}, has been dismissed.'],
  'head-new.head': ['A new {post}', '{name} takes the chair', 'New broom at the Offices'],
  'head-new.bank': ['{name} appointed'],
  'head-new.tell': [
    '{name} is the new {post}. We offer our good wishes, and a list of the roads that we should begin with.',
    'There is a fresh name on a door at the Offices. {name} is now {post}.',
    'The Administration has found somebody to be {post}: {name}, who has begun already, and was seen carrying in a lamp.',
    ['clerk', '{name} has done the work of {post} for a year, without the name of it. Now the name has been added.'],
  ],
  'head-new.more': [
    'A new broom should be tried on the stairs first.',
    'We shall judge by what is done, and give it a year.',
    'Callers are asked to let the ink dry.',
  ],
  'head-new.note': ['{name} is now {post}.', '{name} has been appointed {post}.'],
  'loan-cheaper.note': [
    'The Administration has talked a lender down. It now pays {now} on a loan that stood at {was0}.',
    'A little saved: {now} in place of {was0}, on one of the Administration’s loans.',
    'Finance has got a loan made cheaper, from {was0} to {now}.',
    'One of the public debts is to cost {now}, and no longer {was0}.',
  ],

  // ---- When nothing else has happened: how things stand. Each only when it is so
  'year.head': [
    'The year {year}',
    '{year}: how we stand',
    'The old year and the new',
    'Good-bye to {year}',
    'What {year} brought',
    'The accounts of {year}',
  ],
  'year.bank': [
    ['up', '{moved} more of us than a year ago'],
    ['down', '{moved} fewer of us than a year ago'],
    ['same', 'As many of us as a year ago'],
    ['opened', 'New works: {opened}'],
  ],
  'year.line': [
    ['shut', 'Shut in the year: {shut}'],
    ['up crowded', 'And where are they all to sleep?'],
    ['down', 'And what are we going to do about it?'],
    'With the compliments of the season to all our readers',
  ],
  'year.tell': [
    'Another calendar goes into the stove. {year} found us {was} and leaves us {people}.[ It gave us {opened}.][ It took from us {shut}.][ {homes} houses were built that were not there before.]',
    'If {year} were to be judged like a shopkeeper, by what is in the till, here is the till. People: {people}[, or {moved} more][, or {lost} fewer].[ New houses: {homes}.][ Opened: {opened}.][ Shut: {shut}.]',
    'We asked people in the street what sort of year {year} had been, and had as many answers as people. Here are the figures, which do not argue. There are {people} of us, and at the beginning there were {was}.[ There are {homes} more houses.][ {opened} came.][ {shut} went.]',
    'We have been through the figures for {year}, so that our readers need not. On the last day of it there were {people} people in the district[, which is {moved} more than a year before][, which is {lost} fewer than a year before].[ There are {homes} more houses to live in than there were.][ We have gained {opened}.][ We have lost {shut}.]',
    'So that was {year}. It leaves {people} of us[, or {moved} more than it found][, or {lost} fewer than it found].[ {homes} houses were built.][ To its credit stands {opened}.][ We have to take off {shut}.]',
  ],
  'year.more': [
    ['dearer', 'The rate began the year at {ratewas} in the pound and ended it at {rate}.'],
    ['owed', 'The Administration owes {owed}. We mention it in the spirit of the season.'],
    ['roads', 'Of the roads, {roads} {is} fit to be ashamed of.'],
  ],
  'year.view': [
    [
      'pleased',
      'We have known worse years, and worse Administrations. May we be able to write the same when this one is out.',
    ],
    ['cross', 'We wish the Administration a happy new year. It has some way to go to deserve one.'],
    'Make of it what you please. We shall be here again in January to add it up.',
  ],
  'year.note': ['At the end of {year} there were {people} people in the district.'],
};
