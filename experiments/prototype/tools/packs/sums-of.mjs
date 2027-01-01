import { at, corners } from '../../core/time.mjs';
// What the numbers of a mod's goods, trades and uses of land come to, for tools/mod.mjs: [[tag, text], ...]
export const tonnes = x =>
  x >= 10 ? `${Math.round(x)} tonnes` : x >= 1 ? `${+x.toPrecision(2)} tonnes` : `${Math.round(x * 1000)} kilos`;
const p = x => `£${x.toFixed(2)}`;
const pc = x => `${Math.round(x * 100)}%`;
// year: of the prices, unless an entry comes later. Then the year in which it is usual counts
// wage: a month's pay in that year; people: how many buy; km: roads that could be laid with something
export function sums(G, mine, { year = 1904, wage: WAGE = 5.4, people: PEOPLE = 4300, km = 29.5 } = {}) {
  const out = [];
  const when = e => {
    const { from, usual } = corners(e.years);
    const y = Number.isFinite(usual) ? usual : from;
    return !Number.isFinite(y) || ((e.timeline ?? 'history') === 'history' && y < year) ? year : y;
  };
  // A price in the years of another timeline is no use to an entry of this one
  const price = (g, e) => {
    const q = G.goods[g];
    return at(q?.price ?? 0, q?.timeline === e.timeline ? when(e) : when(q ?? {}));
  };
  const worth = (o, e) => Object.entries(o || {}).reduce((s, [g, q]) => s + q * price(g, e), 0);
  const left = t => {
    const value = price(t.makes, t) + worth(t.also, t),
      goods = worth(t.uses, t),
      pay = at(t.work, when(t)) * WAGE;
    return { value, goods, pay, share: 1 - (goods + pay) / value };
  };
  // What works of today are left with: all but the fattest and the leanest tenth
  const usual = Object.entries(G.trades)
    .filter(([id, t]) => !id.includes(':') && !t.digs)
    .map(([, t]) => left(t).share)
    .sort((a, b) => a - b);
  const [low, high] = [usual[Math.floor(usual.length * 0.1)], usual[Math.floor(usual.length * 0.9)]];
  const short = id => id.split(':').at(-1);
  for (const id of mine.trades) {
    const t = G.trades[id],
      q = left(t);
    const [hands, work] = [at(t.hands, when(t)), at(t.work, when(t))];
    const text = `${short(id)}${when(t) === year ? '' : `, in the year ${when(t)}`}: a tonne of ${short(t.makes)} fetches ${p(q.value)} and takes ${p(q.goods)} of goods and ${p(q.pay)} of wages. ${pc(q.share)} is left for coal bills, repairs, rates and the owner; trades of today are left with ${pc(low)} to ${pc(high)}`;
    out.push([q.share <= 0 ? 'no' : q.share < low || q.share > high ? 'see' : 'ok', text]);
    out.push(['plain', `a works of the usual size, ${hands.toFixed(0)} hands, makes ${tonnes(hands / work)} a month`]);
  }
  for (const id of mine.goods) {
    const e = G.goods[id];
    const by = Object.entries({ ...G.trades, ...G.land })
      .filter(([, t]) => (t.makes ?? t.gives) === id || t.also?.[id])
      .map(([k]) => short(k));
    const into = Object.entries(G.trades)
      .filter(([, t]) => t.uses?.[id])
      .map(([k]) => short(k));
    // What roads are laid with, once every road here is
    const laid = Object.entries(G.surfaces).filter(([, x]) => x.uses?.[id]);
    const roads = Math.max(0, ...laid.map(([, x]) => (x.uses[id] * km * (x.wears ?? 1)) / 7.5 / 12));
    into.push(...laid.map(([k]) => `roads of ${short(k)}`));
    into.push(
      ...['kits', 'surfaces', 'trades', 'materials'].flatMap(k =>
        Object.entries(G[k])
          .filter(([, x]) => x.needs?.includes(id))
          .map(([x]) => short(x)),
      ),
    );
    const month = (at(e.bought ?? 0, when(e)) * PEOPLE) / 12 + roads;
    const text = `${short(id)}: ${by.length ? `made by ${by.slice(0, 4).join(', ')}` : 'only from Outside'}; ${
      [
        into.length && `used by ${into.slice(0, 4).join(', ')}`,
        (e.bought || roads) &&
          `about ${tonnes(month)} a month are wanted here${
            // A curve: the last year it names as well
            typeof e.bought === 'object'
              ? ` in ${when(e)}, and ${tonnes((Object.values(e.bought).at(-1) * PEOPLE) / 12)} by ${Object.keys(e.bought).at(-1)}`
              : ''
          }`,
      ]
        .filter(Boolean)
        .join(', and ') || 'nobody wants it'
    }`;
    out.push([
      into.length || e.bought ? 'ok' : 'no',
      into.length || e.bought ? text : `${text}. Give it "bought", tonnes a head a year, or a trade that uses it`,
    ]);
    if (e.travels !== 'light' && by.length && !into.some(k => !k.startsWith('roads')) && month < 1)
      out.push([
        'see',
        `${short(id)} is too heavy or perishable to send far, and people here want only ${tonnes(month)} a month. Right for somebody small, if "size" is as small`,
      ]);
  }
  // A surface: what a kilometre takes, beside the hard road of today (sim/acts.mjs), whose stone costs £170
  for (const id of mine.surfaces || []) {
    const e = G.surfaces[id],
      takes = Object.entries(e.uses || {});
    out.push([
      'plain',
      takes.length
        ? `${short(id)}: a kilometre takes ${takes.map(([g, q]) => `${q} tonnes of ${short(g)}`).join(' and ')}, ${p(worth(e.uses, e))} at the prices Outside. A kilometre of setts costs £170 to buy. Nobody is charged for it yet, and the price doesn't weigh in the choice: only whether it can be had`
        : `${short(id)}: it says nothing of what it takes ("uses", tonnes a kilometre)`,
    ]);
  }
  const acre = l => at(l.tonnes, when(l)) * price(l.gives, l) - at(l.work, when(l)) * WAGE;
  for (const id of mine.land) {
    const l = G.land[id];
    out.push([
      acre(l) > 3 * acre(G.land.grain) || acre(l) < 0 ? 'see' : 'ok',
      `${short(id)}: a hectare leaves ${p(acre(l))} a year after wages. Corn leaves ${p(acre(G.land.grain))}`,
    ]);
  }
  return out;
}
