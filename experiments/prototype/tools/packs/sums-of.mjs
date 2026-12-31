// What the numbers of a mod's goods, trades and uses of land come to, for tools/mod.mjs: [[tag, text], ...]
const p = x => `£${x.toFixed(2)}`;
const pc = x => `${Math.round(x * 100)}%`;
// wage: a month's pay in the year of the prices; people: how many buy
export function sums(G, mine, { wage: WAGE = 5.4, people: PEOPLE = 4300 } = {}) {
  const out = [];
  const worth = o => Object.entries(o || {}).reduce((s, [g, q]) => s + q * (G.goods[g]?.price ?? 0), 0);
  const left = t => {
    const value = G.goods[t.makes].price + worth(t.also);
    return { value, goods: worth(t.uses), pay: t.work * WAGE, share: 1 - (worth(t.uses) + t.work * WAGE) / value };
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
    const text = `${short(id)}: a tonne of ${short(t.makes)} fetches ${p(q.value)} and takes ${p(q.goods)} of goods and ${p(q.pay)} of wages. ${pc(q.share)} is left for coal bills, repairs, rates and the owner; trades of today are left with ${pc(low)} to ${pc(high)}`;
    out.push([q.share <= 0 ? 'no' : q.share < low || q.share > high ? 'see' : 'ok', text]);
    out.push([
      'plain',
      `a works of the usual size, ${t.hands.toFixed(0)} hands, makes ${(t.hands / t.work).toFixed(0)} tonnes a month`,
    ]);
  }
  for (const id of mine.goods) {
    const e = G.goods[id];
    const by = Object.entries({ ...G.trades, ...G.land })
      .filter(([, t]) => (t.makes ?? t.gives) === id || t.also?.[id])
      .map(([k]) => short(k));
    const into = Object.entries(G.trades)
      .filter(([, t]) => t.uses?.[id])
      .map(([k]) => short(k));
    const month = ((e.bought ?? 0) * PEOPLE) / 12;
    const text = `${short(id)}: ${by.length ? `made by ${by.slice(0, 4).join(', ')}` : 'only from Outside'}; ${[into.length && `used by ${into.slice(0, 4).join(', ')}`, e.bought && `people here buy about ${month < 10 ? month.toFixed(1) : month.toFixed(0)} tonnes a month`].filter(Boolean).join(', and ') || 'nobody wants it'}`;
    out.push([
      into.length || e.bought ? 'ok' : 'no',
      into.length || e.bought ? text : `${text}. Give it "bought", tonnes a head a year, or a trade that uses it`,
    ]);
    if (e.travels !== 'light' && by.length && !into.length && month < 2)
      out.push([
        'see',
        `${short(id)} is too heavy or perishable to send far, and people here want only ${month.toFixed(1)} tonnes a month`,
      ]);
  }
  const acre = l => l.tonnes * (G.goods[l.gives]?.price ?? 0) - l.work * WAGE;
  for (const id of mine.land) {
    const l = G.land[id];
    out.push([
      acre(l) > 3 * acre(G.land.grain) || acre(l) < 0 ? 'see' : 'ok',
      `${short(id)}: a hectare leaves ${p(acre(l))} a year after wages. Corn leaves ${p(acre(G.land.grain))}`,
    ]);
  }
  return out;
}
