// Do six parts cover every offer the player made in the 1904-1913 playthrough, and could the books have answered them?
// Run: node docs/design/models/offers-1904.mjs
//
// Each row is one offer or request, from the thread and experiments/playthrough/dice.log. I sorted them by hand, so another reader would move a few.
// Parts: M money, P price, L land or its use, W work, T a thing built or lent, C if or until when.
// No such part: may (leave to do something, or a limit), who (who decides), else (what happens if it's broken).
// Not an offer: tell (tell, ask or show), favour (nothing given for it), any (open to anybody), idea (do something with a third person).
const OFFERS = [
  ['1904 May', 'Tolley', 'a lease on Long Field instead of a sale', 'LM'], ['1904 May', 'Pallister', 'may raise the weir, for a rent', 'M may'], ['1904 Aug', 'Tolley', '95 a year, a strip kept back and nothing permanent built on it', 'LMC may'],
  ['1904 Nov', 'Pallister', 'the Administration lays out 45 plots, he pays for his drain', 'TM'], ['1904 Dec', 'Marrable farms', 'buy two hectares', 'LM'], ['1904 Dec', 'Pallister', 'half his drain for half the rents', 'M'],
  ['1905 May', 'the Company', 'carries half the widening', 'MT'], ['1905 July', 'the Company', '500 now, for land', 'M'], ['1905 Oct', 'Marrable farms', 'buy the station land', 'LM'], ['1905 Oct', 'Overhill', 'show them the accounts', 'tell'], ['1905 Oct', 'the Company', 'our crews build the line, off our half', 'WM'],
  ['1906 Mar', 'Pallister', 'half the weir rent if every hand is kept', 'MWC'], ['1906 May', 'Pallister', 'a year without rent if nine families stay', 'MLC'], ['1906 May', 'Pallister', 'a toll of .12', 'P'], ['1906 Sept', 'the Company', 'water for engines, 180 a year', 'MT'], ['1906 Dec', "Gant's End", 'hire its men for the mill', 'WM'],
  ['1907 Jan', 'Thorley', '10 a month and a tenth, answers to Pym, there to make money', 'MW who'], ['1907 Sept', 'Pallister', 'reopen the shed: it was part of the weir bargain', 'W favour'], ['1907 Oct', 'Marrable farms', 'tell them about F first', 'tell'], ['1908 Mar', 'Fairlie', 'F, to farm', 'LM'],
  ['1908 Dec', 'Broome', 'what has been done to find a seam?', 'tell'], ['1908 Dec', 'the pit owners', 'part of the cost of boring', 'MT'], ['1909 Jan', 'the pit owners', 'a found seam must be mined, or the right passes to us', 'MTC else'], ['1909 Feb', 'Cray', 'may we cut the woods?', 'may'], ['1909 Mar', 'the pit owners', 'a loan if the shaft starts this summer', 'MTC'],
  ['1909 July', 'the Company', '1,200 tonnes a month at 1.57', 'PC'], ['1909 Aug', 'Pallister', 'shorter hours, nobody put off', 'W favour'], ['1909 Nov', 'Averill', 'free power for the pond land', 'PL'], ['1909 Nov', 'the Company', 'start the coal early', 'PC'],
  ['1910 July', 'anybody', '2,000 in bonds at 5 per cent', 'MC any'], ['1910 Nov', 'Pallister', 'go back to full production', 'W favour'], ['1910 Nov', "Stennet's miners", 'jobs on the dam', 'WM'],
  ['1911 Feb', 'the pit owners', '.40 a tonne for the heap', 'P'], ['1911 Sept', 'Pallister', 'sell half his cloth ahead', 'idea'], ['1911 Sept', 'Pallister', 'rent a clothing shed', 'TM'], ['1911 Sept', "Stennet's builders", 'twelve of them, four months', 'WMC'],
  ['1912 Jan', 'Lorrimer', 'buy his cheap bricks', 'P'], ['1912 Jan', 'Marrable farms', 'two hectares for plots', 'LM'], ['1912 July', 'Holm Weir', "a council, on Garside's terms", 'who'], ['1912 Oct', 'the council', 'the loan of Iredale', 'T'], ['1912 Oct', 'the pit owners', 'leave 3,000 tonnes for Stennet', 'PC'],
  ['1912 Dec', 'Pallister', 'half the drain', 'M'], ['1912 Dec', 'the council', 'half the drain', 'M'], ['1912 Dec', 'the council', 'may we cut the common?', 'may'], ['1913 Mar', 'Marrable farms', 'two more hectares', 'LM'], ['1913 July', 'Lowmere farms', 'land for plots', 'LM'], ['1913 Oct', 'the council', 'split the wood money, hold the price at 1.20', 'MP'],
];
const EXTRA = ['may', 'who', 'else', 'favour', 'any', 'idea', 'tell'], has = (o, x) => o[3].split(' ').includes(x), extra = o => EXTRA.filter(x => has(o, x));
const fit = OFFERS.filter(o => !extra(o).length), count = x => OFFERS.filter(o => has(o, x)).length;
console.log(`1. ${OFFERS.length} offers and requests. The six parts cover ${fit.length} (${Math.round(fit.length / OFFERS.length * 100)}%).`);
for (const x of EXTRA) console.log('  ', x.padEnd(7), count(x), OFFERS.filter(o => has(o, x)).map(o => o[1] + ': ' + o[2]).join(' | '));
const letters = o => o[3].split(' ').filter(w => /^[MPLWTC]+$/.test(w)).join(''); console.log('   each part used:', [...'MPLWTC'].map(l => l + ' ' + OFFERS.filter(o => letters(o).includes(l)).length).join(', '));
const plus = OFFERS.filter(o => !extra(o).some(x => !['may', 'who', 'favour', 'any'].includes(x))); console.log(`   With two more parts (may, who), an empty side allowed, and "to anybody": ${plus.length}. Left over: ${OFFERS.filter(o => !plus.includes(o)).map(o => o[2]).join(' | ')}`);

// 2. What was it worth to them, in pounds, by the playthrough's own figures? Then: did my odds agree?
const worth = (a, n = 20, rate = .05) => a * (1 - (1 + rate) ** -n) / rate, W = 5.4;
const ASKED = [ // [who, what, worth to them, my odds, what the dice said, how worked]
  ['Pallister', 'half the rents', worth(300, 20, .06) - (6000 - 550), .1, 'no', '300 a year against 5,450 to build'], ['Pallister', 'a tenth of the rents', worth(540, 20, .06) - (6000 - 550), .75, 'yes', '540 a year against 5,450'],
  ['Averill', 'his corner for 300', 300 - 200, .2, 'no', '200 is what the court would give'], ['the Company', '500 as a gift', -500, .3, 'no', ''], ['the Company', '500 as an advance', -500 * .04 * .25, .8, 'yes', 'three months of interest'],
  ['the Company', 'our crews at 2,000', 0, .5, 'no', "worth 2,000 at its own men's pay"], ['the Company', 'our crews at 1,500', 500, .7, 'yes', ''], ['Pallister', 'keep every hand two years', 14.6 * 24 + 120, .15, 'no', 'at the cloth price of the day; at 126 a tonne it is -1,533'],
  ['Pallister', 'nine families stay a year', 120 - 9 * .9 * 12, .9, 'yes', 'rent off against nine lost rents'], ['Pallister', 'reopen the whole shed, 1907', 400 * 11 / 45 * 12, .15, 'no', 'the same profit on 11 more looms'], ['the owners', 'guarantee a shaft', -6000, .2, 'no', 'a shaft, whatever coal is worth then'],
  ['the owners', 'or the right lapses', 525, .7, 'yes', 'half the boring paid'], ['Pallister', 'short hours, 1909', 0, .5, 'no', 'pays for 549 hands, not 545: under 1 per cent'], ['Averill', 'free power', 300 + worth(40) - 350, .35, 'yes', 'a wire and 40 a year against 350'],
  ['anybody', 'bonds', 2000 * (.05 - .037), .9, 'yes', 'a year, over the bank'], ['the owners', '.40 a tonne', 33600 * .4 - 4000, .8, 'yes', 'they would take 4,000 for the heap'], ['Marrable farms', '600 for two hectares', 600 - 2 * 7 / .05, .85, 'yes', '7 a hectare a year as grain land'],
  ['Pallister', 'half the drain, 1912', -150, .5, 'no', ''], ['the owners', 'leave 3,000 tonnes', 0, .85, 'yes', 'same price, paid later'],
];
const CANT = ['Pallister: open now, 1910', 'Pallister: sell ahead', 'Pallister: the clothing shed', 'Thorley: 10 a month and a tenth', 'the Company: 180 for water', 'the owners: half the boring', 'the owners: a loan for the shaft', 'the Company: 1,200 a month at 1.57', 'the Company: coal early', 'Cray: a plain yes', 'the council: half the drain', 'the council: the common', 'the council: split the wood money'];
console.log(`\n2. ${ASKED.length} answers I can price from the figures I had, ${CANT.length} I can't\n   ${''.padEnd(44)} worth to them   my odds   dice`); let same = 0; const apart = [];
for (const [who, what, v, odds, dice, how] of ASKED) { const even = Math.abs(v) < 60, ok = even ? odds >= .4 : v > 0 ? odds >= .5 : odds <= .4; if (ok) same++; else apart.push(who + ': ' + what); console.log('  ', (who + ': ' + what).padEnd(44), String(Math.round(v)).padStart(10), String(odds).padStart(12), dice.padStart(7), ok ? '      ' : '  <-- ', how); }
console.log(`   Money agrees with my odds in ${same} of ${ASKED.length}. Apart: ${apart.join(' | ')}\n   Can't price: ${CANT.join(' | ')}`);
