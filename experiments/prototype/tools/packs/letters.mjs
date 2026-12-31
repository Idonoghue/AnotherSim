// Every letter that a voice has lines for, written as the game would write it, for tools/mod.mjs
import { write, CAST } from '../../trade/letters.mjs';
const REASONS = ['fall', 'short', 'road', 'idle', 'rates', 'plots', 'works', 'ahead'];
export function letters(G, w, who) {
  const v = G.words.voices[who],
    out = [],
    f = Object.values(w.firms).find(f => f.owner === who),
    good = f && G.trades[f.way]?.makes,
    place = f?.place ?? w.econ.main,
    road = Object.values(w.roads).find(r => r.a === place || r.b === place),
    shut = Object.values(w.firms).find(q => !G.land[q.way] && q !== f);
  const offer = {
    fall: { give: [{ k: 'bear', share: 0.5 }], ask: [{ k: 'keep', hands: f?.books?.at(-1)?.hands ?? 5 }] },
    short: { give: [{ k: 'lend', amount: 120, rate: 5 }], ask: [{ k: 'keep', hands: 4 }] },
    road: { give: [{ k: 'road', road: road.id, mode: 'metalled', by: 18 }], ask: [{ k: 'now', amount: 60 }] },
    idle: { give: [], ask: [{ k: 'lend', amount: 400, rate: 4 }] },
    rates: { give: [{ k: 'rates', share: 0.25 }], ask: [{ k: 'keep', hands: 4 }] },
    plots: { give: [{ k: 'plots', place, n: 2 }], ask: [{ k: 'now', amount: 20 }] },
    works: { give: [{ k: 'works', works: shut?.id }], ask: [{ k: 'now', amount: 300 }] },
    ahead: { give: [{ k: 'buy', good, tonnes: 5, price: good ? G.goods[good].price : 1 }], ask: [] },
  };
  const ways = REASONS.flatMap(r => [...(v.first?.[r] ? [[r, true]] : []), ...(v[r]?.length ? [[r, false]] : [])]);
  for (const [kind, first] of ways) {
    const about = `about ${kind}${first ? ', the first time' : ''}`;
    if (!f && !['road', 'idle', 'works'].includes(kind)) {
      out.push({ about, wrong: 'only somebody with a works writes about this, and this owner has none' });
      continue;
    }
    // The first word is said when nothing has been written yet, the others when it has been used
    const was = CAST[who];
    CAST[who] = { ...was, [kind]: was[kind].filter(x => !!x.first === first) };
    const l = {
      id: 'x',
      t: w.t,
      until: w.t + 3,
      state: 'open',
      to: who,
      kind,
      say: { good, at: 1, cut: 2, was: 0.4, now: 0.5 },
      offer: { to: who, ...(f ? { firm: f.id } : {}), months: 24, ...offer[kind] },
    };
    try {
      const x = write({ ...w, trade: { ...w.trade, letters: [] } }, l);
      if (x.used.some(u => u.startsWith('anybody.')))
        out.push({
          about,
          wrong: `none of its own lines could be said, so a stranger's stands there: "${x.text}". A line is said only if every {fact} in it is there; see node tools/mod.mjs list facts`,
        });
      else out.push({ about, text: x.text });
    } catch (e) {
      out.push({ about, wrong: e.message });
    }
    CAST[who] = was;
  }
  if (!ways.length)
    out.push({
      about: 'letters of his or her own',
      text: "none. The game writes for them in anybody's words when they have something to ask.",
    });
  return out;
}
