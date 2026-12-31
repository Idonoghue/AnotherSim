// A drawing tried at every size and in every state, without a browser: what a program can see of
// .claude/skills/not-low-poly. For tools/mod.mjs.
//   tryKit(game, id) -> { wrong: [...], look: [...], says }       picture(game, id, file)
import { Scene } from '../../../buildings/core.mjs';
import { make } from '../../../buildings/kits.mjs';
import { packMesh } from '../../../buildings/gpu-worker.mjs';
import { TYPES } from '../../../buildings/glsl.mjs';
import { glazeAll } from '../../kits/panes.mjs';
import { flat } from '../../kits/flat-check.mjs';
import { styled } from './pour.mjs';
import { beat, fair } from './pace.mjs';

export const STATES = {
  'at work': {},
  'half at work': { work: 0.5 },
  idle: { work: 0 },
  new: { settled: 0, built: 1904 },
  'sixty years old': { settled: 60, built: 1844 },
  'two hundred years old': { settled: 200, built: 1704 },
  'of another time': { settled: 10, built: 1950, year: 1960 },
  'empty for a year': { empty: 1, vac: true },
  'in bad repair': { empty: 5, vac: true, ruin: 1 },
  'falling down': { empty: 9, vac: true, ruin: 2 },
  'from afar': { lod: { thin: 0.25, leaves: 5 } },
};
export function model(id, seed, W, D, { lod, ...st } = {}, extra = {}) {
  const s = Object.assign(new Scene(), lod);
  s.info = {};
  const height = make(s, id, seed, { year: 1904, built: 1880, age: 0.3, ...st, ...extra }, W, D);
  glazeAll(s, id);
  return { s, height };
}
const style_ = s => (s ? `${s.split('/').at(-1)}, ` : '');
const MOST = 20000,
  SLOW = 30;

// The kit has to be poured already: pour.mjs. Every style is tried in every size, and at the usual size in every state
// and age. If the drawing is one of ours, it is enough that it can be drawn
export function tryKit(G, id) {
  const { size, stretch: [lo, hi] = [0.75, 1.25] } = G.kits[id],
    sizes = [
      [1, 1],
      [lo, lo],
      [lo, hi],
      [hi, lo],
      [hi, hi],
    ].map(([a, b]) => [size[0] * a, size[1] * b]),
    wrong = new Set(),
    look = new Set(),
    n = [Infinity, 0],
    flats = new Map(),
    looks = new Set(),
    styles = Object.keys(G.kits[id].styles || {}).map(k => styled(G, id, k));
  if (!styles.length) styles.push(undefined);
  // Only other numbers for one of our drawings: how it stands on its plot and how long it takes are ours to mend
  const given = G.drawn[id] !== id && !G.drawn[id].includes(':');
  let models = 0,
    slow = 0;
  const took = [];
  const throws = {};
  const beats = [beat()];
  const numbers = Object.values(G.kits[id].styles || {}).some(q => q.numbers);
  const seen = f => {
    const k = `${f.why}, ${f.type} ${f.colour}`;
    flats.set(k, Math.max(flats.get(k) || 0, f.share));
  };
  const tries = styles.flatMap((style, k) =>
    sizes.flatMap(([W, D], i) =>
      Object.entries(STATES)
        .filter(([name]) => !i || name === 'at work' || (!k && !given))
        .flatMap(([name, st]) =>
          (i || name !== 'at work' ? [3] : [3, 8]).map(seed => ({ W, D, name, st: { ...st, style }, seed })),
        ),
    ),
  );
  for (const { W, D, name, st, seed } of tries) {
    const at = `${style_(st.style)}${W.toFixed(0)} x ${D.toFixed(0)} m, ${name}, seed ${seed}`;
    let q;
    let ms = Infinity;
    try {
      // Twice, for the time and to see that both are the same
      for (let i = 0; i < (given ? 1 : 2); i++) {
        const t = performance.now();
        const now = model(id, seed, W, D, st);
        ms = Math.min(ms, performance.now() - t);
        if (q && (now.s.n !== q.s.n || now.s.pos.slice(0, now.s.n * 9).join() !== q.s.pos.slice(0, q.s.n * 9).join()))
          wrong.add(
            `two drawings of the same building differ at ${at}. Take chance from r or c.q, not from Math.random`,
          );
        q ??= now;
      }
      beats.push(beat(), beat());
    } catch (e) {
      const line = String(e.stack).match(/drawings\/[^:]+:(\d+)/)?.[1];
      const t = (throws[`${e.message}${line ? ` (line ${line})` : ''}`] ??= { n: 0, at });
      t.n++;
      continue;
    }
    if (models++ > 5) took.push(ms);
    const { s, height } = q,
      P = s.pos;
    if (s.info.name) looks.add(s.info.name);
    if (!(height > 0)) wrong.add(`it says that it is ${height} m high at ${at}. A drawing returns its height`);
    if (s.n < 50) wrong.add(`it draws only ${s.n} triangles at ${at}`);
    if (name === 'at work') {
      n[0] = Math.min(n[0], s.n);
      n[1] = Math.max(n[1], s.n);
      if (s.n > MOST) wrong.add(`${s.n} triangles at ${at}. ${MOST} is the most`);
      if (!given || numbers) for (const f of flat(s).list) seen(f);
    }
    if (name === 'at work' && !given) {
      // chart: nothing is pushed back into the plot, so that a kit which builds too wide can be seen
      const raw = model(id, seed, W, D, st, { chart: 1, bend: () => {}, raw: 1 }).s;
      let out = 0,
        low = 0;
      for (let k = 0; k < raw.n * 9; k += 3) {
        out = Math.max(out, -raw.pos[k], raw.pos[k] - W, -raw.pos[k + 1], raw.pos[k + 1] - D);
        low = Math.min(low, raw.pos[k + 2]);
      }
      if (out > 0.75) wrong.add(`it stands ${out.toFixed(1)} m over the edge of its plot at ${at}`);
      if (low < -0.3) wrong.add(`it goes ${(-low).toFixed(1)} m into the ground at ${at}`);
    }
    for (let k = 0; k < s.n * 9; k++)
      if (!Number.isFinite(P[k])) {
        wrong.add(`a corner is nowhere (${P[k]}) at ${at}`);
        break;
      }
    for (const m of s.mats)
      if (!TYPES.includes(m.type)) wrong.add(`there is no material "${m.type}". There are ${TYPES.join(', ')}`);
    try {
      packMesh(s);
    } catch (e) {
      wrong.add(`the picture cannot take it at ${at}: ${e.message}`);
    }
  }
  for (const [what, t] of Object.entries(throws))
    wrong.add(`it throws in ${t.n} of ${tries.length} tries, first at ${t.at}: ${what}`);
  if (!models) return { wrong: [...wrong], look: [], says: 'nothing could be drawn' };
  slow = fair(took.sort((a, b) => a - b)[Math.floor(took.length * 0.9)] ?? 0, beats);
  const [a, b] = ['at work', 'idle'].map(k => model(id, 3, ...sizes[0], { ...STATES[k], style: styles[0] }).s.n);
  if ((G.kits[id].for ?? 'works') === 'works' && a === b && !given)
    look.add('it looks the same at work and idle. c.busy, c.work and c.some(least, most) say how much is going on');
  let one = 0;
  for (const [what, share] of flats) {
    if (what.startsWith('one flat colour')) one += share;
    else if (share > 0.05 || /curve/.test(what)) wrong.add(`${what}: ${(share * 100).toFixed(1)}% of what is seen`);
  }
  if (one > 0.02)
    (one > 0.03 ? wrong : look).add(
      `${(one * 100).toFixed(1)}% of what is seen is one flat colour (2% is the most): ${[...flats]
        .filter(q => q[0].startsWith('one'))
        .map(([k, v]) => `${k.slice(17)} ${(v * 100).toFixed(1)}%`)
        .join(', ')}`,
    );
  if (slow > SLOW && !given) look.add(`it takes ${slow.toFixed(0)} ms. ${SLOW} is the most`);
  return {
    wrong: [...wrong],
    look: [...look],
    says: `${models} models, ${styles.length > 1 ? `${styles.length} styles, ` : ''}${sizes.length} sizes, ${Object.keys(STATES).length} states${looks.size ? `, looks ${[...looks].join(' and ')}` : ''}: ${n[0]} to ${n[1]} triangles, ${slow.toFixed(0)} ms each, ${(one * 100).toFixed(1)}% one flat colour`,
  };
}

// A sheet of pictures, made by the processor: the kit beside a cottage of ours, the measure of how rich things look. If
// it is only other numbers for one of our drawings, then beside that one
export async function picture(G, id, file) {
  const { camera, fit, bounds, render } = await import('../../../buildings/trace.mjs');
  const { resolve, LIGHT, png, sheet } = await import('../../../buildings/image.mjs');
  const { size, stretch: [lo, hi] = [0.75, 1.25] } = G.kits[id];
  const shot = async (id, W, D, st, rot = 0, seed = 3) => {
    const { s } = model(id, seed, W, D, st),
      c = camera(rot, 5);
    c.ppm = 11;
    return resolve(await render(s, fit(bounds(s), c), c, { ss: 2, sky: 2 }), LIGHT.day);
  };
  const [W, D] = size,
    from = G.drawn[id],
    [measure, w, d] = from === id || !G.kits[from] ? ['cottage', 12, 26] : [from, ...G.kits[from].size],
    styles = Object.keys(G.kits[id].styles || {}).map(k => ({ style: styled(G, id, k) })),
    a = styles[0] ?? {},
    b = styles.at(-1) ?? {};
  const cells = [
    await shot(id, W, D, a),
    await shot(id, W, D, a, 2, 8),
    await shot(measure, w, d, {}),
    await shot(id, W * hi, D * hi, b, 0, 5),
    await shot(id, W * lo, D * lo, { ...b, ...STATES.idle }),
    await shot(id, W, D, { ...a, ...STATES['in bad repair'] }),
  ];
  png(file, sheet(cells, 3));
  return { measure, styles: styles.length };
}

// A piece of street, eighteen metres of it, beside what else could lie there. New, for wear is added by the graphics
// card. Says what lies where, from left to right
export async function street(G, id, file) {
  const { camera, fit, bounds, render } = await import('../../../buildings/trace.mjs');
  const { resolve, LIGHT, png } = await import('../../../buildings/image.mjs');
  const { srgb } = await import('../../../buildings/shade.mjs');
  const jobs = G.surfaces[id].for,
    others = Object.keys(G.surfaces).filter(k => k !== id && G.surfaces[k].for.some(j => jobs.includes(j))),
    row = [id, ...others].slice(0, 3),
    s = new Scene(),
    L = 18,
    of = (type, colour) => s.material({ type, c: srgb(parseInt(colour.slice(1), 16)), age: 0.2 }),
    flat = (x0, x1, z, m) => s.quad([x0, 0, z], [x1, 0, z], [x1, L, z], [x0, L, z], m),
    stone = { stone: '#a09a8e', timber: '#66553f' };
  let x = 0;
  for (const k of row) {
    const e = G.surfaces[k],
      foot = G.surfaces[e.footway] ?? G.surfaces[`${id.split(':')[0]}:${e.footway}`],
      up = e.kerb && e.kerb !== 'none' ? 0.12 : 0.02;
    for (const [a, b, what] of [
      [0, 1.6, 'foot'],
      [1.6, 1.75, 'kerb'],
      [1.75, 7.25, 'road'],
      [7.25, 7.4, 'kerb'],
      [7.4, 9, 'foot'],
    ]) {
      const look = what === 'road' || !foot ? e.look : foot.look;
      if (what === 'kerb' && stone[e.kerb]) s.box(x + a, 0, 0, x + b, L, up, of('stone', stone[e.kerb]));
      else flat(x + a, x + b, what === 'road' ? 0.02 : up, of(look.pattern, look.colour));
    }
    x += 10.5;
  }
  const c = camera(0, 5);
  c.ppm = 22;
  png(file, resolve(await render(s, fit(bounds(s), c), c, { ss: 3, sky: 2 }), LIGHT.day));
  return row;
}
