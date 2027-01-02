// What the paper makes of the month's record: every line in econ.news that it knows, as a matter with its facts.
//   read(c, e) -> a matter, null (nothing for a paper), or undefined (a line that it doesn't know)
//        matter: { kind, w, ...facts }   kind: under which its words stand (packs/base-1904/paper/index.mjs)
//        w: how much it matters. From 60 a great story, from 26 a story with more than one heading, from 14 a piece
//           with a heading, under that a line among the small news. mood: what it does to the editor's opinion of the
//           Administration. sum: what comes from several places in one month is told together. advert: it is advertised
//   c: what the paper knows of the world (gazette.mjs, known()). All facts are words, ready to be written down
// No sentence stands here.

// [what the record says, what is made of it]. m: the match, c: the world, e: the line, f: the works it names
const RULES = [
  // ---- Trade and money
  [/^Buyers Outside are ordering less/, (m, c) => ({ kind: 'slump', w: 72, ...c.sends() })],
  [/^Trade Outside is picking up/, () => ({ kind: 'pickup', w: 48 })],
  [
    /^Money is (dearer|cheaper) Outside: ([\d.]+) per cent, and it was (\d+\.\d+)(.*)/,
    (m, c) => ({
      ...{ kind: m[1] === 'dearer' ? 'money-dear' : 'money-cheap', w: 13 + 8 * Math.abs(m[2] - m[3]) },
      ...{ now: c.percent(+m[2]), was0: c.percent(+m[3]) },
    }),
  ],
  [
    /^The harvest was (poor|good): (\d+) per cent/,
    (m, c) => ({
      ...{ kind: 'harvest', w: 34 + Math.abs(100 - m[2]), [m[1]]: true },
      ...{ off: c.n(Math.abs(100 - m[2])), corn: c.price('grain'), market: c.main },
    }),
  ],

  // ---- Works that shut, open, and change hands
  [
    /^(.+) has closed\. (.+)\. (\d+) people worked there/,
    (m, c, e, f) => ({
      ...{ kind: 'shut', ...c.works(f), ...c.hands(+m[3]), w: Math.min(100, 34 + 0.6 * m[3]) },
      ...{ ours: /Administration closed/.test(m[2]), was: c.before(f, ['asking', 'short', 'cut', 'off']) },
      ...{ months: m[2].match(/for (\d+) months/) && c.n(+m[2].match(/for (\d+) months/)[1]) },
      ...{ lost: c.lost(f), last: c.only(f), idle: c.idle(f.place), since: f.built < c.year - 8 && String(f.built) },
      mood: /Administration closed/.test(m[2]) ? -0.3 : -0.12,
    }),
  ],
  [
    /^Somebody Outside has bought (.+), which had stood shut for (.+), and is making (an? .+) of it/,
    (m, c) => ({ kind: 'turned', w: 32, old: c.old(m[1]), stood: m[2], what: m[3] }),
  ],
  [
    /^(.+), once a foreman there, has opened (.+) again with half the machines(?: and (.+)'s backing)?/,
    (m, c, e, f) => ({
      ...{ kind: 'reopened', w: 46, ...c.works(f), ...c.hands(f), foreman: m[1], old: c.old(m[2], f) },
      ...{ who: m[3] && c.named(m[3]) },
    }),
  ],
  [
    /^(.+), who was a foreman at (.+), has been trying to raise (£[\d,]+) to open it again, and could not/,
    (m, c, e, f) => ({
      kind: 'foreman-failed',
      w: 20,
      noun: c.noun(f),
      foreman: m[1],
      old: c.old(m[2], f),
      need: m[3],
    }),
  ],
  [
    /^A company Outside has reopened (.+) with (£[\d,]+)/,
    (m, c, e, f) => ({ kind: 'reopened', w: 46, ...c.works(f), ...c.hands(f), old: c.old(m[1], f), capital: m[2] }),
  ],
  [
    /^(.+) (?:has|have) bought (.+), which had stood shut, and opened it again: (.+)/,
    (m, c, e, f) => ({ kind: 'reopened', w: 46, ...c.works(f), ...c.hands(f), old: c.old(m[2], f), ...c.who(e.who) }),
  ],
  [
    /^The Administration has reopened (.+)/,
    (m, c, e, f) => ({
      ...{ kind: 'reopened', w: 46, ...c.works(f), ...c.hands(f), old: c.old(m[1], f), ours: true, mood: 0.25 },
      stood: c.shutFor(f),
    }),
  ],
  [
    /^The Administration has bought (.+)/,
    (m, c, e, f) => ({ kind: 'bought', w: 34, ...c.works(f), ...c.hands(f), old: c.old(m[1], f) }),
  ],
  [
    /^(.+) now belongs to (.+)/,
    (m, c, e, f) => (e.who === 'administration' ? null : { kind: 'passes', w: 30, ...c.works(f), ...c.who(e.who) }),
  ],
  [
    /^(.+) (?:has|have) set up (a son|a brother) in (.+) with (an? .+), (\S+) hands(?:, borrowing £[\d,]+ of it)?: (?:nobody here made (.+), and)?/,
    (m, c, e) => ({
      ...{ kind: 'son', w: 30, ...c.who(e.who), kin: m[2], what: m[4], hands: c.n(c.number(m[5])) },
      good: m[6] && c.newspapers(m[6]),
      has: m[6] && (c.many(m[6]) || /s$/.test(m[6]) ? 'have' : 'has'),
    }),
  ],
  [
    /^(.+) has come from Outside and is building an? (.+) at (.+)/,
    (m, c) => ({ kind: 'comer', w: 40, name: m[1], trade: m[2], atrade: c.a(m[2]), mood: 0.1 }),
  ],
  [
    /^(.+) have come to (.+) from Outside, and are to build (an? .+?)(?:\. The Administration gives (£[\d,]+) towards it)?$/,
    (m, c) => ({
      ...{ kind: 'comer', w: 42, name: m[1], trade: m[3].replace(/^an? /, ''), atrade: m[3], sum: m[4] },
      mood: 0.1,
    }),
  ],
  [
    /^(.+) has opened, with room for (.+) hands/,
    (m, c, e, f) => ({ kind: 'reopened', w: 46, ...c.works(f), ...c.hands(f), old: c.old(m[1], f) }),
  ],
  [
    /^(.+) has opened$/,
    (m, c, e, f) =>
      f && {
        ...{ kind: 'opened', ...c.works(f), w: 36 + 0.5 * Math.min(60, f.size * f.work || 0), idle: c.idle(f.place) },
        room: f.size * f.work > 2 && c.n(Math.round(f.size * f.work)),
        mood: f.owner === 'administration' ? 0.15 : 0.05,
      },
  ],

  // ---- Works in difficulties, and out of them
  [
    /^The owners of (.+), Outside, are asking whether to close it\. It has lost (£[\d,]+) in eight months/,
    (m, c, e, f) => ({
      kind: 'asking',
      w: 50 + 0.15 * c.count(f),
      ...c.works(f),
      ...c.hands(f),
      loss: m[2],
      span: 'eight months',
    }),
  ],
  [
    /^(.+) has cut wages to (\d+) per cent of the usual rate/,
    (m, c, e, f) => ({
      ...{ kind: 'cut', w: 20 + 0.15 * c.count(f), ...c.works(f), ...c.hands(f), less: c.n(100 - m[2]) },
      idle: c.idle(f.place),
    }),
  ],
  [
    /^(.+) is putting (\d+) people off\. It lost (£[\d,]+) last month/,
    (m, c, e, f) => ({
      ...{ kind: 'off', w: 16 + 0.8 * m[2], ...c.works(f), ...c.hands(+m[2]), idle: c.idle(f.place) },
      ...{ left: c.count(f) - m[2] > 0 && c.n(c.count(f) - m[2]), was: c.before(f, ['off', 'cut', 'short']) },
    }),
  ],
  [
    /^(.+) has gone on to four days a week/,
    (m, c, e, f) => ({
      kind: 'short',
      w: 18 + 0.15 * c.count(f),
      ...c.works(f),
      ...c.hands(f),
      days: 'four',
      Days: 'Four',
    }),
  ],
  [
    /^(.+) is working six days again/,
    (m, c, e, f) => ({
      ...{ kind: 'sixdays', w: 17, ...c.works(f), ...c.hands(f), was: c.before(f, ['short']) },
      ...{ days: 'six', Days: 'Six' },
    }),
  ],
  [
    /^(.+) is paying full wages again/,
    (m, c, e, f) => ({ kind: 'fullpay', w: 17, ...c.works(f), ...c.hands(f), was: c.before(f, ['cut']) }),
  ],
  [/^(.+) has gone back to the ordinary wage/, (m, c, e, f) => ({ kind: 'ordinary', w: 8, ...c.works(f) })],
  [
    /^(.+) has taken off its second shift/,
    (m, c, e, f) => ({ kind: 'shift-off', w: 9, ...c.works(f), was: c.before(f, ['shift-on']) }),
  ],
  [/^(.+) has put on a second shift: /, (m, c, e, f) => ({ kind: 'shift-on', w: 24, ...c.works(f) })],
  [
    /^(.+) (?:has|have) raised wages by a shilling in the pound/,
    (m, c, e, f) => ({ kind: 'raise', w: 20, ...c.works(f), ...c.hands(f) }),
  ],
  [
    /^(.+) (?:has|have) given the hands Saturday afternoons/,
    (m, c, e, f) => ({ kind: 'halfday', w: 24, ...c.works(f), ...c.hands(f) }),
  ],
  [
    /^(.+) is making less\. (.+)/,
    (m, c, e, f) =>
      f.books.length < 12
        ? null
        : {
            ...{ kind: 'slack', w: 5, ...c.works(f) },
            [/cannot sell/.test(m[2]) ? 'stock' : /orders/.test(m[2]) ? 'orders' : 'price']: true,
          },
  ],
  [
    /^(.+) is moving some of its machines to where the rates are lower\. They are (\d+)p in the pound here, and about (\d+)p/,
    (m, c, e, f) => ({
      ...{
        kind: 'leaving',
        w: 31,
        ...c.works(f),
        ...c.hands(f),
        here: c.rate(m[2] / 100),
        there: c.rate(m[3] / 100),
        mood: -0.1,
      },
      again: c.before(null, ['leaving']),
    }),
  ],
  [
    /^(.+) has sold an eighth of its machines Outside\. The rates have gone from (\d+)p to (\d+)p/,
    (m, c, e, f) => ({
      ...{ kind: 'leaving', w: 34, ...c.works(f), here: c.rate(m[3] / 100), there: c.rate(m[2] / 100), mood: -0.15 },
    }),
  ],
  [/^The seam at (.+) is getting thin/, (m, c, e, f) => ({ kind: 'seam', w: 26, ...c.works(f) })],
  [
    /^(.+) (?:has|have) bored for more coal, for (£[\d,]+)/,
    (m, c, e, f) => ({ kind: 'boring', w: 18, ...c.works(f), cost: m[2] }),
  ],
  [
    /^The boring at (.+) has found (more coal|only rock)/,
    (m, c, e, f) => ({
      ...{ kind: m[2] === 'more coal' ? 'coal-found' : 'rock', w: m[2] === 'more coal' ? 52 : 30, ...c.works(f) },
      was: c.before(f, ['boring']),
    }),
  ],

  // ---- Advertisements that are news
  [
    /^(.+) (?:has|have) put (.+ houses|a house) in (.+) up for sale at (£[\d,]+)/,
    (m, c, e) => ({ kind: 'homes-sale', advert: true, w: 12, what: m[2], price: m[4], ...c.who(e.who), ...c.sale(e) }),
  ],
  [
    /^(.+) (?:has|have) put ([\d.]+) hectares up for sale at (£[\d,]+)/,
    (m, c, e) => ({
      ...{ kind: 'land-sale', advert: true, w: 12, acres: c.acres(+m[2]), price: m[3], ...c.who(e.who) },
      ...c.sale(e),
    }),
  ],
  [
    /^(.+) is looking for a partner with money/,
    (m, c, e, f) => ({
      ...{ kind: 'partner', advert: true, w: 12, ...c.works(f), ...c.hands(f), anoun: c.a(c.noun(f)) },
      ...c.who(e.who),
    }),
  ],
  [
    /^(.+) is selling (\d+) tonnes of (.+) for whatever it will fetch/,
    (m, c, e, f) => ({
      ...{
        kind: 'clearance',
        advert: true,
        w: 12,
        ...c.works(f),
        tons: `${c.n(+m[2])} tons`,
        good: m[3].toLowerCase(),
      },
      it: c.many(m[3]) ? 'they' : 'it',
    }),
  ],
  [
    /^(.+) (?:has|have) sold houses in (.+) to a buyer Outside for (£[\d,]+)/,
    (m, c) => ({
      kind: 'houses-sold',
      w: 7,
      what: 'the houses that were advertised',
      ...c.who('outside'),
      have: 'have',
      cost: m[3],
    }),
  ],

  // ---- What people do with their money
  [
    /^(.+) (?:has|have) built on for (£[\d,]+), room for (\d+) per cent more: (.+)/,
    (m, c, e, f) => ({
      ...{ kind: 'growing', w: 15 + c.pounds(m[2]) / 250, ...c.works(f), cost: m[2], more: c.n(+m[3]) },
      orders: /orders/.test(m[4]),
    }),
  ],
  [/^(.+) has finished building on/, (m, c, e, f) => ({ kind: 'grown', w: 8, ...c.works(f), ...c.hands(f) })],
  [
    /^(.+) is building on$/,
    (m, c, e, f) => (c.before(f, ['growing'], 3) ? null : { kind: 'starts-growing', w: 7, ...c.works(f) }),
  ],
  [
    /^(.+) (?:has|have) put in new machines for (£[\d,]+), and (.+) fewer hands? (?:are|is) needed/,
    (m, c, e, f) => ({ kind: 'machines-ordered', w: 9, ...c.works(f), cost: m[2], fewer: c.fewer(m[3]) }),
  ],
  [
    /^The new machines at (.+) are at work\. (.+) fewer hands? (?:are|is) needed/,
    (m, c, e, f) => (c.fewer(m[2]) ? { kind: 'machines', w: 16, ...c.works(f), fewer: c.fewer(m[2]) } : null),
  ],
  [
    /^(.+) (?:has|have) built (.+ houses|a house) in (.+) for (?:its|their) own hands/,
    (m, c, e) => ({ kind: 'homes-own', w: 14 + c.number(m[2]), ...c.who(e.who), what: m[2], is: c.is(m[2]) }),
  ],
  [
    /^(.+) (?:has|have) built (.+ houses|a house) to let in (.+):/,
    (m, c, e) => ({ kind: 'homes-let', w: 6, ...c.who(e.who), what: m[2], is: c.is(m[2]) }),
  ],
  [/^(.+) (?:has|have) built a shop in (.+?):/, (m, c, e) => ({ kind: 'shop-built', w: 5, ...c.who(e.who) })],
  [
    /^(.+) (?:has|have) built a reading room in (.+?):/,
    (m, c, e) => ({ kind: 'reading', w: 29, ...c.who(e.who), pays: c.plural(e.who) ? 'pay' : 'pays' }),
  ],
  [/^Finished in (.+): a reading room/, (m, c, e) => ({ kind: 'reading-open', w: 27, ...c.giver(e.plot) })],
  [
    /^(.+) (?:has|have) given a window to the church in (.+?):/,
    (m, c, e) => ({ kind: 'window', w: 17, ...c.who(e.who) }),
  ],
  [/^(.+) (?:has|have) built a villa in (.+?) to live in/, (m, c, e) => ({ kind: 'villa', w: 16, ...c.who(e.who) })],
  [
    /^Private landlords have put (.+) neglected houses right for (£[\d,]+)/,
    (m, c) => ({ kind: 'putright', w: 7, n: c.n(c.number(m[1])), cost: m[2] }),
  ],
  [
    /^(.+) (?:has|have) bought (.+ houses?) in (.+?) from (.+) for (£[\d,]+)/,
    (m, c, e) => ({
      kind: 'houses-sold',
      w: 6,
      what: m[2],
      ...c.who(e.who),
      have: c.is(m[2]) === 'is' ? 'has' : 'have',
      cost: m[5],
    }),
  ],
  [
    /^(.+) (?:has|have) (?:took|taken) a (\d+) per cent share in (.+) for (£[\d,]+)/,
    (m, c, e, f) => (f ? { kind: 'share', w: 9, ...c.works(f), ...c.who(e.who) } : null),
  ],
  [/^(.+) is getting a name Outside for its (.+)/, (m, c) => ({ kind: 'named', w: 21, good: c.newspapers(m[2]) })],

  // ---- Farms
  [
    /^(.+) (?:has|have) bought a steam thresher for (£[\d,]+)/,
    (m, c, e) => ({ kind: 'thresher', w: 16, ...c.who(e.who), cost: m[2] }),
  ],
  [/shares in a steam thresher, (£[\d,]+) between/, m => ({ kind: 'shared-thresher', w: 9, cost: m[1] })],
  [
    /^(.+) (?:has|have) drained ([\d.]+) hectares of wet ground at (.+?):/,
    (m, c) => ({ kind: 'drained', w: 4, acres: c.acres(+m[2]), farm: m[3] }),
  ],
  [
    /^The draining at (.+) is finished, and ([\d.]+) hectares/,
    (m, c) => ({ kind: 'drained-done', w: 2, acres: c.acres(+m[2]), farm: m[1] }),
  ],
  [
    /^(.+) (?:has|have) put ([\d.]+) hectares of (.+) at (.+?) down to grass for sheep and cattle/,
    (m, c) => ({ kind: 'grass', w: 4, acres: c.acres(+m[2]), farm: m[4], hill: /hill/.test(m[3]) }),
  ],
  [
    /^(.+) (?:has|have) turned ([\d.]+) hectares of (.+) at (.+?) to dairying/,
    (m, c) => ({ kind: 'dairy', w: 5, acres: c.acres(+m[2]), farm: m[4] }),
  ],
  [
    /^(.+) (?:has|have) let ([\d.]+) hectares of (.+) at (.+?) to a grazier/,
    (m, c) => ({ kind: 'grazier', w: 3, acres: c.acres(+m[2]), farm: m[4] }),
  ],
  [
    /^(.+) (?:has|have) planted ([\d.]+) hectares of apples and plums at (.+?):/,
    (m, c) => ({ kind: 'orchard', w: 5, acres: c.acres(+m[2]), farm: m[3] }),
  ],
  [/have built a barn for (.+?):/, m => ({ kind: 'barn', w: 2, farm: m[1] })],
  [
    /^The tenant of (.+) has given it up after a poor harvest\. (\d+) hectares/,
    (m, c) => ({ kind: 'tenant', w: 36, farm: m[1], acres: c.acres(+m[2]) }),
  ],
  [
    /^(.+) (?:has|have) bought ([\d.]+) hectares from (.+?) for (£[\d,]+)/,
    (m, c, e) => ({ kind: 'land-sold', w: 8, acres: c.acres(+m[2]), ...c.who(e.who), from: c.named(m[3]), cost: m[4] }),
  ],

  // ---- Roads
  [
    /^The road from (.+) to (.+) is (mud|badly rutted)\. A load costs ([\d.]+) times/,
    (m, c, e) => ({
      ...{ kind: m[3] === 'mud' ? 'road-mud' : 'road-ruts', w: m[3] === 'mud' ? 42 : 25, ...c.road(e.road) },
      ...{ times: c.times(m[4]), was: c.beforeRoad(e.road, ['road-mud', 'road-ruts', 'worst-road']) },
      mood: m[3] === 'mud' ? -0.12 : -0.05,
    }),
  ],
  [
    /^The road from (.+) to (.+) has been put right/,
    (m, c, e) => ({ kind: 'road-right', w: 9, ...c.road(e.road), mood: 0.04 }),
  ],
  [
    /^The road from (.+) to (.+) is finished/,
    (m, c, e) => ({ kind: 'road-done', w: 62, ...c.road(e.road), ...c.kept(e), mood: 0.3 }),
  ],

  // ---- Building
  [
    /^Finished in (.+): (.+)/,
    (m, c, e) =>
      /barn/.test(m[2]) || c.opens(e.place)
        ? null
        : /house/.test(m[2])
          ? {
              kind: 'homes-done',
              w: 4 + 1.6 * c.homes(e),
              what: m[2],
              homes: c.homes(e),
              ours: c.ours(e.plot),
              sum: true,
            }
          : { kind: 'civic-done', w: 22, what: m[2] },
  ],
  [
    /^(\d+) new plots are ready to build on in (.+)/,
    (m, c) => ({ kind: 'plots', w: 9 + m[1] / 4, n: c.n(+m[1]), many: m[1] > 1 }),
  ],
  [
    /^(.+) came to (£[\d,]+)\. (.+) had reckoned (£[\d,]+)/,
    (m, c) => ({
      ...{
        kind: 'overdue',
        w: 8 + (c.pounds(m[2]) - c.pounds(m[4])) / 40,
        what: c.lower(m[1]),
        spent: m[2],
        said: m[4],
      },
      mood: -0.04,
    }),
  ],
  [/^Nothing has come of what was to be built at (.+?)\./, () => ({ kind: 'nothing-came', w: 18, mood: -0.05 })],
  [/^The Administration has given up (.+?)\. /, (m, c) => ({ kind: 'gaveup', w: 24, what: m[1], mood: -0.1 })],

  // ---- The Administration
  [
    /^Rates go (up|down) from (\d+)p to (\d+)p/,
    (m, c) => ({
      ...{
        kind: 'rates-' + m[1],
        w: 44 + 1.5 * Math.abs(m[3] - m[2]),
        now: c.rate(c.w.econ.rates),
        was0: c.rate(c.rateWas() ?? m[2] / 100),
      },
      ...{ there: c.rate(c.w.econ.ratesThere), chief: c.head('finance'), mood: m[1] === 'up' ? -0.25 : 0.25 },
      again: m[1] === 'up' && c.before(null, ['rates-up'], 30),
    }),
  ],
  [
    /^A pitch in (.+) market goes (up|down) from (.+) to (.+) a month/,
    m => ({ kind: 'dues', w: 20, up: m[2] === 'up', was0: m[3], now: m[4], mood: m[2] === 'up' ? -0.05 : 0.05 }),
  ],
  [
    /^The Administration is paying (\d+) people to mend roads around (.+)/,
    (m, c, e) => ({
      ...{
        kind: 'relief',
        w: Math.min(50, 29 + m[1] / 5),
        n: c.n(+m[1]),
        for: c.relief(e.place),
        // An office decides when the month is over, and those who were counted as idle in it are at work now
        idle: c.idle(e.place, e.t === c.t ? +m[1] : 0),
      },
      mood: 0.12,
    }),
  ],
  [
    /^The Administration has (lent|given) (£[\d,]+) to ([^,]+)(, as agreed)?$/,
    (m, c, e, f) => ({
      ...{ kind: m[1], w: 18 + c.pounds(m[2]) / 200, sum: m[2], whom: f ? c.works(f).works : c.named(m[3]) },
      ...(f ? { ...c.works(f), ...c.hands(f) } : {}),
    }),
  ],
  [/^The Administration cannot pay everybody it employs/, () => ({ kind: 'unpaid', w: 88, mood: -0.5 })],
  [
    /^(Lenders Outside have|The savings bank has) gone to court over (\d+) missed payments/,
    (m, c) => ({ kind: 'court', w: 86, who: m[1].replace(/ ha(s|ve)$/, ''), n: c.n(+m[2]), mood: -0.5 }),
  ],
  [/^The Administration has caught up with its lenders/, () => ({ kind: 'caughtup', w: 40, mood: 0.3 })],
  [
    /^The bonds of (\d+) fell due, and the Administration could not repay/,
    m => ({ kind: 'bonds-unpaid', w: 70, year: m[1], mood: -0.4 }),
  ],
  [
    /^The Administration has repaid its bonds of (\d+), (£[\d,]+)/,
    m => ({ kind: 'bonds-paid', w: 14, year: m[1], sum: m[2] }),
  ],
  [/^Hardly anybody is left to collect the rates/, () => ({ kind: 'collectors', w: 14, mood: -0.05 })],
  [/^Nobody is looking after the pumps/, () => ({ kind: 'pumps', w: 64, mood: -0.3 })],
  [/^The schools have shut/, () => ({ kind: 'schools-shut', w: 80, mood: -0.4 })],
  [/^The schools are open again/, () => ({ kind: 'schools-open', w: 44, mood: 0.2 })],
  [/^Nobody is mending the roads/, () => ({ kind: 'roadmen-gone', w: 38, mood: -0.2 })],
  [
    /^(There are collectors enough|The pumps are looked after|The road men are back)/,
    m => ({
      ...{ kind: 'crew-back', w: 10, mood: 0.05 },
      [/collectors/.test(m[1]) ? 'collectors' : /pumps/.test(m[1]) ? 'pumps' : 'roads']: true,
    }),
  ],
  [
    /^The Administration now pays (.+?) per cent on a loan that stood at (.+?) per cent/,
    m => ({ kind: 'loan-cheaper', w: 5, now: `${m[1]} per cent`, was0: `${m[2]} per cent` }),
  ],

  // ---- Who sits in the Offices
  [
    /^(.+), (head of .+|Chief of Staff), has died at the age of (\d+)/,
    (m, c) => ({ kind: 'head-dead', w: 46, name: m[1], post: m[2], age: c.n(+m[3]) }),
  ],
  [
    /^(.+), who was (head of .+?|Chief of Staff), has (retired at the age of (\d+)|been dismissed|resigned|gone, not|taken a better)(.*)/,
    (m, c) => ({
      ...{ kind: /^ret/.test(m[3]) ? 'head-retired' : /^been/.test(m[3]) ? 'head-dismissed' : 'head-gone' },
      ...{ w: 30, name: m[1], post: m[2], age: m[4] && c.n(+m[4]), quarrel: /reason/.test(m[5]) },
      ...{ unpaid: /^gone/.test(m[3]), better: /^taken/.test(m[3]) },
    }),
  ],
  [/^(.+) is now (head of .+|Chief of Staff)$/, m => ({ kind: 'head-new', w: 19, name: m[1], post: m[2] })],
  [
    /^(.+) has done the work of (head of .+|Chief of Staff) for a year, and is now appointed to it/,
    m => ({ kind: 'head-new', w: 19, name: m[1], post: m[2], clerk: true }),
  ],

  // ---- Places and people
  [
    /^(\S+) families in (.+) have given up their homes to share .* take (\d+) per cent/,
    (m, c, e) => ({
      ...{ kind: 'sharing', w: 14 + c.number(m[1]), n: c.n(c.number(m[1])), part: c.n(+m[3]), mood: -0.04 },
      ...c.stand(e.place),
    }),
  ],
  [
    /^People with work are leaving (.+?)\.(?: .* is worth (.+) there and (.+) elsewhere)?/,
    m => ({ kind: 'flitting', w: 31, here: m[2], there: m[3], mood: -0.05 }),
  ],
  [
    /^One in (\d+) people who want work in (.+) has none/,
    (m, c, e) => ({
      kind: 'idle',
      w: 46 - 2 * m[1],
      one: 'one',
      ratio: c.n(+m[1]),
      count: c.idle(e.place),
      mood: -0.06,
      ...c.stand(e.place),
    }),
  ],
  [
    /^(A|\S+) houses? in (.+) ha(?:s|ve) been pulled down\./,
    (m, c) => {
      const n = m[1] === 'A' ? 1 : c.number(m[1]);
      return { kind: 'pulled', w: 4 + n, n: c.n(n), many: n > 1, years: 'seven' };
    },
  ],
  [
    /^(\S+) shops in (.+) have (closed for want of custom|opened) since (.+)/,
    (m, c) => ({
      ...{ kind: m[3] === 'opened' ? 'shops-open' : 'shops-shut', w: 5 + 2 * c.number(m[1]), sum: true },
      ...{ count: c.number(m[1]), month: m[4] },
    }),
  ],
  [
    /^(An? \S+|An inn|A shop) in (.+) has (closed for want of custom|opened)$/,
    m => ({
      ...(/inn/.test(m[1])
        ? { kind: m[3] === 'opened' ? 'inn-open' : 'inn-shut', w: 7 }
        : { kind: m[3] === 'opened' ? 'shops-open' : 'shops-shut', w: 3, count: 1, sum: true }),
    }),
  ],
  [
    /^(\S+) landlords in (.+) have stopped mending their houses/,
    (m, c) => ({ kind: 'neglect', w: 1, n: c.n(c.number(m[1])) }),
  ],
  [
    /^(\S+) buildings in (.+) have been repaired/,
    (m, c) => (c.number(m[1]) > 7 ? { kind: 'mended', w: 4, n: c.n(c.number(m[1])) } : null),
  ],
  [/^A building in .+ has been repaired/, () => null],
  [
    /^Every pitch in (.+) market is taken, and (.+) more traders/,
    (m, c) => ({ kind: 'market-full', w: 17, more: c.n(c.number(m[2])) }),
  ],
  [
    /^(.+) market is thin: (.+) of its (.+) pitches are taken/,
    (m, c) => ({ kind: 'market-thin', w: 18, taken: c.n(c.number(m[2])), pitches: c.n(c.number(m[3])) }),
  ],
];

// Our own business, which the paper doesn't hear of: it comes as a note from the clerk. And what is nobody's business
const NOTE =
    /^No (builders have come|gang has been free) yet|^Nobody at Works has had time|of ours in .+ mending before|^.+ of our buildings in|^Finance says that the offices|^No firm Outside has any wish|will not come to|is not coming: |^Economic Planning wished|missed a payment to The Administration|^The Administration (missed|lost)|belongs to The Administration|^The bargain with|as we promised/,
  QUIET =
    /missed a payment to|has borrowed £|savings bank will not lend|has put in £|from the sale of shares| ahead: it was|horses and carts of|have built a barn|has built a barn|^(Lenders Outside|The savings bank|.+) lost £[\d,]+ lent to|^The lease on a plot|is no longer mud|have written about ground/;

export function read(c, e) {
  // A letter lies with what wants an answer. The rest of what is only between us and somebody is a note
  if (e.letter || e.caller) return null;
  if (e.bargain || e.slip || NOTE.test(e.text)) return { kind: 'note', w: 0 };
  if (/^Building has stopped at/.test(e.text)) return c.oursAt(e) ? { kind: 'note', w: 0 } : null;
  for (const [re, make] of RULES) {
    const m = e.text.match(re);
    if (m) return make(m, c, e, c.w.firms[e.firm]) || null;
  }
  if (QUIET.test(e.text)) return null;
}
