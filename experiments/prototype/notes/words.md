# Words
Stage: `why`, quotes, units, the contract's clauses and shorter first approaches are done and installed (30 Dec). The third blind test is answered: 14 of 20 right. The letters may change again. No further test until the whole game has been played. Page tests on the installed files: farm, cash book and contract pass. Letter passes as far as the draft pad, where test-paper.mjs still looks for `.office`, the old terms form, so check (stamping, refusal, agreement) has not run since the contract came in. That line is Paper's.

Installed
- trade/garside.mjs: `opinion(world, letter or { to, offer })`, a line or two. The sums and his view of each person are in one list there. trade/offer-panel.mjs asks it.
- trade/gazette.mjs: The Marrable Advertiser. `print(world)` runs at the end of offers.due() and adds to econ.cuttings: { t, head, text, kind?, rows?, cols?, place, building, firm, plot, road, who }. econ.news stays as it was, the plain record, and nothing in sim/ has changed. A pattern there reads each plain sentence, so whoever changes a sentence in sim/ should run news.mjs: a sentence it doesn't know is printed as it stands.
- sim/acts.mjs: every quote and refusal written again, as an estimate would put it.
- trade/letters.mjs: a turn like "so-and-so has written to you about it" is used once in eight months, whoever writes (TURNS). No two letters within eight months begin with the same four words if it can be helped.
- trade/letters.mjs: letters lean on what has happened (mid, sore), some have a thing beside the point (aside), and foremen who take over a works have a name and one of three manners. trade/facts.mjs has what that needs. trade/replies.mjs gives a foreman his manner.
- replies and the docket as before: `letter.docket`, `reply.docket`, `reply.brief`.

Paper's own sentences (30 Dec, 05:40, installed): read and mended in page/paper/trade-panel.mjs (the clerk's note is now headed Remarks) and page/paper/records.mjs ("Save", "saved today", not "lay by"). page/paper/survey.mjs left as it was. **Paper: bring your private copy up to date before the next install.**
Corn, never Grain: letters.mjs, web.mjs and inspect.mjs mended. The record still calls it `grain`.
Signs for gables: out/signs.md.

Haggling (30 Dec, installed): counter() and onPaper() in trade/mind.mjs, `gave` in trade/offers.mjs, `stand` and `altered()` in trade/replies.mjs
- Nobody asks for more than their own letter did, or goes back on what they have conceded since. If one change within that isn't enough, they undo a thing we altered, or stand by what they last wrote (`answer.stands`: 'letter' or 'last', with a line for each writer).
- The letter holds until it is closed, whatever has happened, because it can be signed as it stands. A later answer lapses if they would no longer sign it; then they say why (`answer.since`), once, and may go back as far as the letter.
- If they can no longer do what the letter says (no money, no hands), the letter doesn't bind them, and they say that.
- node out/words/haggle.mjs [show n | since | bad] checks it. trade/sweep.mjs can't: it asks what they would accept and never haggles.
- node out/words/gifts.mjs: every real letter offers something. The landlords' £50 for nothing was a letter made up by test-paper.mjs.

First approaches (30 Dec): FIRSTS and FOREMEN_FIRST in trade/letters.mjs, `first(...)`. The first word on a matter asks for one thing and leaves the terms to the sheet. Four times in five it comes before the lines that make out a case. Each is said once in a game. New ones go at the end of a list, because saved games keep the numbers of the phrases they have used.

The contract: trade/clauses.mjs
- heading, clause, brief, term, figure, closing, manner. What each gives is in out/contract-parts.md, with my answer to Paper at the end.
- Four manners: a works' printed form ("The Mill shall pay..."), a solicitor's sheet, a farmer's or tradesman's plain one ("We will pay..."), and ours ("The Administration to pay..."). They share the places for figures.
- `figure()` in trade/terms.mjs writes a figure of a bargain wherever it stands. The docket uses it too.
- A counter-offer's note now only gives the reason and says that the sheet is altered. The figures are on the sheet, and in the docket.
- The reason comes from the one thing they altered (`altered()` in trade/replies.mjs), never from a figure they let stand, and nobody objects to a figure of their own. "I can get it for less" is only said when it is so. node out/words/altered.mjs checks it.
- About two letters in five speak of the sheet that comes with them. Half of all letters are a first word on a matter, a third stand in the middle of a dealing, the rest make out a case (node out/words/firsts.mjs).
- node out/words/clauses.mjs all, or sheets.

Weights and measures: page/units.mjs, the only place where anything is converted
- The record keeps tonnes, hectares, kilometres and decimal pounds. What is shown is tons, acres, miles, yards and feet, and pounds, shillings and pence.
- One rule for weight: a ton is the record's tonne, figure for figure (a real ton is 1.6 per cent more). So a price times a weight is always the sum in the books.
- To call: `acres(ha)`, `miles(km)`, `yards(m)`, `feet(m)`, `squareYards(m2)`, `amount(good, q)` and `unit(good)` for goods (gas in cubic feet, electricity in units), `each(good, price)` for the price that goes with them, `tons(q)` for a mixed load, `percent(5.25)`. Each gives the whole phrase, "8¼ acres".
- page/words.mjs: `exact()` now gives £ s d, the same as `sterling()`. `told()` also puts right old weights and measures in a sentence, for games saved before.
- node out/words/measures.mjs reads everything a player can read and fails on a tonne, a hectare, a metre or £1.23. Run it after changing words anywhere.
- In sim/ and trade/ a part of a bargain is still `tonnes`, and the plain news in econ.news still says hectares. Nobody reads either.

For Paper
- I changed " a tonne" to " a ton" in page/paper/scale.mjs, three places, and prices in trade/offer-panel.mjs, four.
- News: page/main.mjs now shows `paper(world)` from trade/gazette.mjs. Each entry may have `head` (the place), `kind` ('advert' or 'market', also the li's class; a slip's class is office-slip), `rows` and `cols` (the market table), and `slip: true` for letters and bargains, which aren't from a newspaper and ought to look like something else.
- I put one line in paper.css, under "News: cuttings from the paper", so that the table and the list keep their width. The look is yours.
- page/test-news.mjs takes two pictures of it: out/words-paper-few.png and -all.png (my copies: out/words/shot-news.png, shot-news-all.png).
- The docket must always show whole. The longest letters are 88 words.

How to look
- node out/words/measure.mjs show 400 (SEEDS=1,2,...,12), answers.mjs show 40, notes.mjs 1,2,3,4 show 60, quotes.mjs (every quote and refusal of our own acts), news.mjs 1,2,3 show, kinds.mjs rates,works,short.
- out/words/blind-test-3.md, answers in blind-answers-3.md. shelf/news/shelf.md: 47 real pieces of local news.
- Work in out/words/tree, then first.mjs, trade/check.mjs, sim/check.mjs 1 before copying. Paper is at work in trade/offer-panel.mjs: change single lines there, never copy the file over.

Known faults
- The user knew 16 of 20 in both tests. The judge in shelf/judge.py knows 92 in 100, and knew 96 before.
- A figure Garside gives for a bad or good spell is our own estimate, the same as on the slip beside the terms.
- The "Messrs" and "Mr" of the paper are by rule: a company is Messrs, a person Mr.
- `rates` and `works` letters haven't come up in play. They were read with kinds.mjs.

## Labels changed

**page/desk.mjs**
- Not ready yet. The part of the game that carries out our orders is still being written. -> Not ready.
- Not ready yet. This panel is still being written. -> Not ready.
- Goods' : 'Offers -> Goods' : 'Letters
- Build, goods, offers -> Build, goods, letters
- why: 'Not ready yet. -> why: 'Not ready.
- One home, with a garden -> One home
- Homes side by side, sharing walls -> Homes in a row
- A shop with rooms over it -> With rooms over
- inn: 'Beer, beds and stabling', school: 'For the children of the place', church: 'For the whole place -> inn: '', school: '', church
- That could not be done -> Not done
- q.no || 'Leave it -> q.no || 'Cancel
- Choose open ground beside the place. -> Choose open ground.
- go: 'Lay them out -> go: 'Lay out
- marked out. They can be built on when the street is made up. -> marked out. Ready when the street is made.
- Something already stands there. -> Already built on.
- Choose one of the marked plots. -> Choose a marked plot.
- go: 'Build it -> go: 'Build
- label: 'To make, each month -> label: 'Output a month
- Click open ground beside ${esc(at)} to lay out new streets and plots there. -> Click open ground beside ${esc(at)}.
- Go to a place first. New streets are laid out on its ground. -> Go to a place first.
- Better roads make every load cheaper to move. -> (gone)
- ${count(L.length, 'plot')} of ours ${L.length === 1 ? 'suits' : 'suit'} it in ${esc(at)}. Click one on the ground. -> ${count(L.length, 'plot')} in ${esc(at)}. Click one.
- No plot we hold in ${esc(at)} is right for it. -> No plot of ours in ${esc(at)} fits.
- else o += ' Choose what to put up. -> (gone)
- add('Close it -> add('Close
- go: 'Close it -> go: 'Close
- add('Buy the works -> add('Buy
- go: 'Buy it -> go: 'Buy
- add('Lend it money -> add('Lend
- add('Give it money -> add('Give
- Lend it' : 'Give it -> Lend' : 'Give
- add('Reopen it as ours -> add('Reopen
- go: 'Reopen it -> go: 'Reopen
- Pull it down -> Pull down
- Mend it -> Mend
- add('Buy it -> add('Buy
- title: 'Buy the building and its plot -> title: 'Buy the building and plot
- add('Buy the plot -> add('Buy
- add('Buy the field -> add('Buy
- o.push(['Build here -> o.push(['Build
- Let private builders have it' : 'Keep it for ourselves -> Offer for sale' : 'Keep
- add('Pay for relief work -> add('Relief work
- go: 'Begin it -> go: 'Begin
- label: 'To be paid back over -> label: 'Over
- Make a proper road -> Make a road
- Came in last month -> In, last month
- Went out -> Out
- In all -> Total
- ${pounds(-net)} more went out than came in. -> ${pounds(-net)} short.
- ${pounds(net)} more came in than went out. -> ${pounds(net)} over.
- No month has passed yet. -> No account yet.
- Paid each month -> A month
- Pay some back -> Repay
- title: 'Pay some back', go: 'Pay it -> title: 'Repay', go: 'Repay
- We owe nothing. -> None.
- Borrow from Outside -> Borrow Outside
- Borrow from the savings bank -> Borrow at the bank
- Borrow from the savings bank' : 'Borrow from Outside -> Borrow at the savings bank' : 'Borrow Outside
- go: 'Borrow it -> go: 'Borrow
- Spent on roads -> Roads
- Change rates -> Set rates
- Change roads -> Set roads
- go: 'Set them -> go: 'Set
- title: 'Keeping the roads up', go: 'Spend it -> title: 'Roads', go: 'Set
- Save this one -> Save
- Press again to load it. This game will be lost unless you save it. -> Press again to load. Anything unsaved is lost.
- None yet. -> None.
- Yes, back to March 1904 -> Yes, begin again
- Hands -> Keys
- It could not be saved -> Not saved
- It could not be loaded: ${e.message} -> Not loaded: ${e.message}
- it was played on an older map of this region, and the ground has changed since. -> it belongs to an older map.

**page/inspect.mjs**
- All of it -> All
- Most of it -> Most
- About half of it -> About half
- A little of it -> A little
- None of it -> None
- They have promised us to keep ${num(f.keep)} on. -> Promised us to keep ${num(f.keep)} hands.
- Price of a tonne -> Price
- What it costs to make -> Cost
- Make ${esc(party.name)} an offer -> Make an offer
- New. Nobody has moved in yet. -> New. Nobody in yet.
- ['Living here -> ['People
- [b.owner === US ? 'Brings us' : 'Brings the owner -> ['Rent a year
- ${pounds(lived * rent * 12)} a year -> ${pounds(lived * rent * 12)}
- ['Cost to build -> ['Cost
- ['Marked out for -> ['For
- ['Work done -> ['Done
- ['Spent so far -> ['Spent
- ['Builders on it -> ['Builders
- ['Down to -> ['Crop
- ['Loads last month -> ['Last month
- Work on it is ${ -> Work ${
- ['Want paid work -> ['Want work
- ['Have it -> ['In work
- ['Places nobody has filled -> ['Unfilled
- ['Plots we hold -> ['Our plots
- Make the shopkeepers an offer -> Offer to the shopkeepers
- The plot it stood on -> The plot

**page/index.html**
- Offers<b id="letters -> Letters<b id="letters
- title="Slow, day by day (1)" aria-label="Slow, day by day -> title="Slow (1)" aria-label="Slow
- title="Turn north to the top -> title="North (N
- title="About this place -> title="This place
- title="Money and loans -> title="Money

**page/main.mjs**
- Nothing has happened yet. -> No news.
- Bargains have stopped being carried out. The game goes on without them. -> Bargains have stopped. The game goes on.
- This browser can't draw the 3D picture, so there is only the map. -> No 3D in this browser. Map only.
- The graphics card keeps stopping, so there is only the map. Reload the page to try again. -> The graphics card keeps stopping. Map only. Reload to try again.

**page/paper/ledger.mjs**
- Close the book -> Close
- Pay some back -> Repay
- Each month We owe -> A month Owed
- We owe nothing. -> None.
- Borrow from Outside -> Borrow Outside
- Borrow from the savings bank -> Borrow at the bank
- The plate of money in and out is drawn when there are six months to show. -> Drawn after six months.
- Came in last month -> In
- Went out -> Out
- In all -> Total
- More went out than came in' : 'More came in than went out -> Against us' : 'In our favour
- No month has passed yet. -> No account yet.
- Spent on roads, a month -> Roads, a month
- Change rates -> Set rates
- Change roads -> Set roads
- Not ready yet. -> Not ready.
- Loans, land and building are left out. -> Without loans, land or building.
- Money coming in -> In
- Money going out -> Out

**page/paper/cards.mjs**
- Put away -> Close

**page/paper/rail.mjs**
- How fast time goes -> Speed
- Hour of the day -> Hour
- Time of the year -> Season
- The time of the year. Drag the pointer -> Season
- The hour of the day. Drag the sun -> Hour

**page/paper/index.mjs**
- The terms have been altered. Turn back to theirs to agree to them -> The terms have been altered
- That letter is closed. These would be fresh terms. -> This letter is closed.
- They will wait until ${p.until}. -> Answer by ${p.until}.
- We have ${p.purse} in hand. -> We have ${p.purse}.
- They will hear ${p.talk.left === 1 ? 'one more offer' : 'two more offers'}. -> ${p.talk.left === 1 ? 'One offer' : 'Two offers'} left.
- They will hear no more offers. -> No offers left.
- They will hear no more offers -> No offers left
- These terms can’t be offered as they stand -> These terms can’t be offered
- All letters (${p.inbox}) and bargains -> Letters (${p.inbox}
- All letters and bargains -> Letters
- title="Turn back to their terms -> title="Their terms

**trade/offer-panel.mjs**
- Offers & letters -> Letters
- Three estimates at today’s wages. -> At today’s wages.
- Prices follow their recorded swings, with a usual year standing in where records are short. -> Prices as far as they have moved before.
- Income varies with trade.'} -> }
- Land and the cost of building roads are outside the cash totals. -> Land and road building are not counted.
- A bad spell could take more than we have in hand. -> This could cost more than we have.
- The solid line shows prices so far. -> (gone)
- Shading shows the range in these estimates. -> Shaded: from bad to good.
- At present output the works needs about -> The works needs
- Outside to cover costs. -> to cover its costs.
- Letters to us -> Letters
- Read terms -> Read
- No letters awaiting a reply. Choose an owner above to write first. -> None.
- Our bargains -> Bargains
- No promises outstanding. -> None.
- Past bargains -> Past
- They still owe us':'We still owe them -> They owe us':'We owe them
- Write again -> Write
- Break it for -> Break
- Keep it -> Keep
- Break this bargain… -> Break
- No longer available. Remove this term. -> No longer available.
- opts.paper?'Write a line in':'Add a term… -> Add
- Restore their terms -> Their terms
- Use their terms -> Take these
- That letter is closed. These would be fresh terms. -> This letter is closed.
- Send & sign if agreed -> Sign and send
- Ask Garside first -> Ask Garside
- Choose what we offer and what we ask in return. -> Nothing offered yet.
- Remove terms that are no longer available. -> Some terms are no longer available.
- Write to an owner… -> Write to…
- Letters ('+O.letters(w).length+') & bargains -> Letters ('+O.letters(w).length
- Talks with ${who(id)} -> ${who(id)}
- We have ${pounds(cash(w,US))} in hand. -> We have ${pounds(cash(w,US))}.

**trade/web-panel.mjs**
- Goods web -> Goods
- ['What there is','Worth making?','If it stops'] -> ['Now','Worth making','If it stops']
- Point to trace a chain. Click to keep it. -> Click to keep.
- Savings compare the cost of bringing in the goods with bringing in their materials. Pick a good for the figures. -> What making it here would save.
- Pick a supply to cut. Red lines follow working firms that would have to stop. -> Red would stop.
- The monthly account -> Last month
- Tonnes, except for electricity and gas. A dash means none recorded. -> Tonnes, but for electricity and gas.
- Typical workforce and inputs for one '+d.unit -> Usual hands, and what one '+d.unit+' takes
- At this pace, about ${pounds(d.bill)} a year goes on bringing it in. -> Bringing it in costs about ${pounds(d.bill)} a year.
- No other works here depends on it. -> No works here needs it.
- In and out are estimated from the balance. -> In and out are estimates.
- Worth making? -> Worth making
- Worth making here? -> Worth making
- Make an offer -> Offer

**sim/acts.mjs**
- Everybody pays ${Math.round(rate * 100)}p on each pound of rent, and it was ${Math.round(E.rates * 100)}p. It comes out of what homes spend, what shopkeepers live on and what works clear. Where a home comes to cost too much, families share or move, and then rents fall and landlords stop mending -> ${Math.round(rate * 100)}p in the pound, from ${Math.round(E.rates * 100)}p. Homes, shops and works all pay. If homes cost too much, families share or leave
- Everybody with a pitch in ${at_(w, place)} market pays ${money(due)} a month, and it was ${money(M.due)}. -> A pitch is ${money(due)} a month, from ${money(M.due)}.
- Those who clear least stay at home, and the rest have more custom each -> Some traders will stay away
- More of those who could only just make it pay will come, and share the same custom -> More traders will come
- Nothing changes'} -> No change'}
- The roads will wear, and every load will cost more to move -> The roads will wear and loads will cost more
- The roads will get better, slowly -> The roads will slowly improve
- The roads will stay about as they are -> The roads will stay as they are
- ${bad} time${bad > 1 ? 's' : ''} in the last five years we did not pay what we owed, and they remember -> We missed ${bad} payment${bad > 1 ? 's' : ''} in the last five years
- About ${pounds(E.income)} comes in each month, and loans already take ${pounds(service)}. ${who} would ${room < 50 ? 'lend us nothing more' : `not go beyond ${pounds(room * .97)} over ${months} months`} -> We take about ${pounds(E.income)} a month and loans cost ${pounds(service)}. ${who} will lend ${room < 50 ? 'no more' : `at most ${pounds(room * .97)} over ${months} months`}
- . The farm goes on working it and pays us rent -> . The farm stays on and pays us rent
- We keep that plot for ourselves -> Not for sale
- Anybody who wants to build may have it for ${ -> For sale at ${
- . If it fails, so does the loan -> . If it fails the money is lost
- to ${who}, and it does not come back -> to ${who}
- to start on. After that it lives on what it sells -> to start on
- people lose their work. We keep what money it has -> people lose their work. Its money comes to us
- We pay up to ${Math.round(hands)} people ${pounds(w.econ.wage * .85 * 12)} a year each to mend the roads around ${P.name}, for ${months} months. -> Up to ${Math.round(hands)} people mend the roads around ${P.name} for ${months} months, at ${pounds(w.econ.wage * .85 * 12)} a year each.
- Nearly everybody there has work already, so few may come -> Few there are out of work
- It needs ${g}, which has to come from farms close by. A hectare of grain leaves a farmer ${pounds(left('grain'))} a year after wages and a hectare for ${g} leaves ${pounds(Math.max(0, left(g)))}, so they would want about £${want.toFixed(2)} a tonne. Then -> It needs ${g} from farms close by, and they would want about £${want.toFixed(2)} a tonne. Then
- It would cost ${pounds(cost)}, and we have ${pounds(have)}. That is not enough to begin -> It would cost ${pounds(cost)}. We have ${pounds(have)}, which is not enough to begin
- . We have ${pounds(have)}, so it stops unless more comes in -> . We have only ${pounds(have)} of that now
