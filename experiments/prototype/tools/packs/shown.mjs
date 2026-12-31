// Layers, sheets and acts tried on a real world, for tools/mod.mjs
import { answer, tally } from '../../page/layers/index.mjs';
import { WASH, HATCH } from '../../page/layers/draw/washes.mjs';
import { meant } from '../../core/shapes.mjs';
import { quote } from './door.mjs';
import { label } from './words.mjs';
import { least } from './pace.mjs';
const short = id => id.split(':').at(-1);
const WASHES = [...Object.keys(WASH), ...Object.keys(HATCH)];
// Today's page knows a street under `road`, where a road's name or a street's may stand
const OTHERS = ['building', 'plot', 'field', 'road'];
const asToday = a => (a.street != null && !OTHERS.some(k => a[k] != null) ? { ...a, road: a.street } : a);
const answered = (L, w, g) => answer({ ...L, paint: w => L.paint(w, g).map(asToday) }, w);
const throws = e =>
  `it throws: ${e.message}${String(e.stack).match(/(layers|sheets|acts)\/[^:]+:(\d+)/)?.[0] ? ` (${String(e.stack).match(/(layers|sheets|acts)\/[^:]+:(\d+)/)[0]})` : ''}`;

export function tryLayer(G, id, w, g) {
  const L = G.layers[id],
    r = { wrong: [], look: [], ok: [], plain: [] },
    at = `layers/${short(id)}.mjs`;
  for (const [i, t] of L.legend.entries()) {
    for (const word of t.wash.split(' '))
      if (!WASHES.includes(word))
        r.wrong.push(
          `${at}: legend[${i}].wash: found "${word}", expected one or two of ${WASHES.join(', ')}. ${meant(word, WASHES)}`,
        );
    r.look.push(...label(t.name, 'the legend', 18));
  }
  if (new Set(L.legend.map(t => t.wash)).size < L.legend.length)
    r.wrong.push(`${at}: two tones have the same wash, so nobody can tell them apart`);
  if (L.legend.length > 1 && L.legend.filter(t => !t.wash.split(' ').some(x => HATCH[x])).length > 1)
    r.look.push(
      `${at}: more than one tone has no hatching (${Object.keys(HATCH).join(', ')}). Don't tell two apart by colour alone`,
    );
  r.look.push(...label(L.name, 'the name', 12));
  try {
    const { value: q, ms } = least(() => answered(L, w, g)),
      n = tally(L, q.items);
    for (const x of [...new Set(q.bad)].slice(0, 5)) r.wrong.push(`${at}: paint: ${x}`);
    r.ok.push(
      `${short(id)}: ${q.items.length} things in ${ms.toFixed(0)} ms: ${L.legend.map(t => `${t.name} ${Math.round(n[t.tone] * 10) / 10}`).join(', ')}${L.unit ? ` ${L.unit}` : ''}`,
    );
    if (!q.items.length) r.look.push(`${at}: it paints nothing in this world`);
    for (const t of L.legend) if (!n[t.tone]) r.look.push(`${at}: nothing has the tone "${t.tone}" in this world`);
    const all = Object.values(n).reduce((a, b) => a + b, 0),
      most = L.legend.find(t => n[t.tone] > 0.95 * all);
    if (L.legend.length > 1 && most && q.items.length > 20)
      r.look.push(
        `${at}: ${Math.round((100 * n[most.tone]) / all)}% of it is "${most.tone}". Does that answer anybody's question? Put the limit where it divides`,
      );
    if (ms > 30) r.look.push(`${at}: ${ms.toFixed(0)} ms. 30 is the most`);
    const says = q.items.find(a => a.says?.length > 24)?.says;
    if (says) r.look.push(...label(says, 'says', 24));
  } catch (e) {
    r.wrong.push(`${at}: ${throws(e)}`);
  }
  return r;
}

export function trySheet(G, id, w, g) {
  const S = G.sheets[id],
    r = { wrong: [], look: [], ok: [], plain: [] },
    at = `sheets/${short(id)}.mjs`,
    pack = id.split(':')[0];
  r.look.push(...label(S.name, 'the name', 10));
  const layerOf = name => G.layers[`${pack}:${name}`] ?? G.layers[name.replace(/^base:/, '')];
  let slow = 0,
    shown = null;
  const pages = [];
  for (const place of Object.keys(w.places)) {
    try {
      const { value: P, ms } = least(() => S.read(w, place, g), 2);
      slow = Math.max(slow, ms);
      if (!Array.isArray(P?.figures) || !P.figures.length) {
        r.wrong.push(`${at}: read gives no figures for ${place}. Expected { figures: [{ name, value }], ... }`);
        break;
      }
      for (const q of [...P.figures, ...(P.bars?.rows ?? [])]) {
        const x = `${at}: "${q.name}" in ${w.places[place].name}`;
        if (typeof q.name !== 'string' || (typeof q.value !== 'string' && !Number.isFinite(q.value)))
          r.wrong.push(`${x}: found the value ${q.value}, expected a number or text`);
        if (!q.show) continue;
        const [name, having] = q.show,
          L = layerOf(name);
        if (!L) {
          r.wrong.push(`${x}: show: there is no layer "${name}". ${meant(name, Object.keys(G.layers))}`);
          continue;
        }
        const lit = answered(L, w, g)
          .items.filter(a =>
            Object.entries(having).every(([k, v]) =>
              k === 'place' ? a.place === v || a.ends?.includes(v) : a[k] === v,
            ),
          )
          .reduce((s, a) => s + a.n, 0);
        const says = q.n ?? q.value;
        if (typeof says === 'number' && Math.abs(lit - says) > 0.5)
          r.wrong.push(`${x} says ${says}, and show lights up ${lit} on the land. They have to agree`);
      }
      pages.push([place, P]);
      shown ??= [place, P];
      if (place === w.econ.main) shown = [place, P];
    } catch (e) {
      r.wrong.push(`${at}: ${throws(e)}`);
      break;
    }
  }
  if (shown) {
    const [place, P] = shown,
      line = q =>
        `${q.name} ${typeof q.value === 'number' ? Math.round(q.value * 100) / 100 : q.value}${q.of != null ? ` of ${q.of}` : ''}${q.note ? ` ${q.note}` : ''}`;
    r.ok.push(`${short(id)}: a sheet for every place, ${slow.toFixed(0)} ms at most`);
    for (const [id, P] of pages) r.plain.push(`${w.places[id].name}: ${P.figures.map(line).join('; ')}`);
    if (P.bars) r.plain.push(`${w.places[place].name}, ${P.bars.name}: ${P.bars.rows.map(line).join('; ')}`);
    for (const q of [...P.figures, ...(P.bars?.rows ?? [])]) r.look.push(...label(String(q.name), 'the name', 28));
    if (!P.figures.some(q => q.big)) r.look.push(`${at}: no figure is big: true. The first and most important one is`);
    if (P.figures.length > 7) r.look.push(`${at}: ${P.figures.length} figures. Seven fit`);
  }
  if (slow > 30) r.look.push(`${at}: ${slow.toFixed(0)} ms. 30 is the most`);
  r.look = [...new Set(r.look)];
  return r;
}

export function tryAct(G, id, w, g) {
  const r = { wrong: [], look: [], ok: [], plain: [] },
    at = `acts/${short(id)}.mjs`,
    was = JSON.stringify(w);
  try {
    const q = quote(G, id, w, {}, g);
    if (/^\(/.test(q.why))
      r.wrong.push(`${at}: with no arguments it says a key that has no words, or a fact is missing: ${q.why}`);
    else r.ok.push(`${short(id)}, asked with nothing: ${q.ok ? '' : 'no. '}${q.why}`);
    if (JSON.stringify(w) !== was) r.wrong.push(`${at}: plan() changed the world. Only do() may`);
  } catch (e) {
    r.wrong.push(`${at}: ${throws(e)}. With arguments missing or wrong it has to refuse: { no: { say: ... } }`);
  }
  r.look.push(`${at}: only the refusal was tried. A page that asks for it comes with building and offers`);
  return r;
}
