// From packs to one game: order, names, changes, faults. A trial for step 3 of the rearchitecture; the contract is
// contracts/pack.d.ts, and nothing in the running game uses this yet.
//   load(packs, { scenario }) -> { goods, land, trades, ..., words, packs, told, changed }
// packs: what a host has read, base game first: { manifest, scripts: { 'layers/near': entry }, words: { en }, lent? }
// told: what the player should know, [{ kind: 'fault' | 'missing' | 'clash' | 'note', pack, text }]
import { SHAPES, DATA, faults } from './shapes.mjs';
import { holes } from './words.mjs';

export const KINDS = Object.keys(SHAPES);
// The base game's names stand bare in the world, as they always have
export const full = (pack, name) => (pack === 'base' ? name : `${pack}:${name}`);
const bare = id => id.replace(/^base:/, '');
const plain = x => !!x && typeof x === 'object' && !Array.isArray(x);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/** @param {any[]} packs @param {{ scenario?: string }} [how] */
export function load(packs, { scenario } = {}) {
  const told = [];
  let L = inOrder(packs, told);
  // A pack with a fault goes, and what needs it, and then it is all done again without them
  for (;;) {
    const G = join(L, scenario);
    const out = new Set(G.told.filter(q => q.kind === 'fault').map(q => q.pack));
    if (!out.size) return { ...G, told: [...told, ...G.told] };
    told.push(...G.told.filter(q => q.kind === 'fault'));
    L = inOrder(
      L.filter(p => !out.has(p.manifest.id)),
      told,
    );
  }
}

// Each after those it needs, and otherwise as they came
function inOrder(packs, told) {
  const by = new Map(packs.map(p => [p.manifest.id, p])),
    done = new Map(),
    say = (p, text) => {
      told.push({ kind: 'missing', pack: p.manifest.id, text: `${p.manifest.name} is left out: ${text}` });
      return false;
    };
  const put = (p, way = []) => {
    const m = p.manifest;
    if (done.has(m.id)) return done.get(m.id);
    if (way.includes(m.id)) return say(p, `it needs ${way.at(-1)}, which needs it`);
    for (const [id, v] of Object.entries(m.needs || {})) {
      if (id === 'game') continue;
      const q = by.get(id);
      if (!q || !put(q, [...way, m.id])) {
        done.set(m.id, say(p, `it needs ${id}, which isn't there`));
        return false;
      }
      if (q.manifest.version.split('.')[0] !== String(v)) {
        done.set(m.id, say(p, `it needs ${id} ${v}, and this is ${q.manifest.version}`));
        return false;
      }
    }
    done.set(m.id, true);
    out.push(p);
    return true;
  };
  const out = [];
  for (const p of packs) put(p);
  return out;
}

function join(L, scenario) {
  const told = [],
    G = Object.fromEntries(KINDS.map(k => [k, {}])),
    from = {}, // whose an entry is
    names = Object.fromEntries(L.map(p => [p.manifest.id, p])),
    fault = (pack, at, text) => told.push({ kind: 'fault', pack, text: `${pack}: ${at} ${text}` });

  // 1. Which entries there are
  const raw = [];
  for (const p of L) {
    const m = p.manifest,
      tables = { ...Object.fromEntries(DATA.map(k => [k, m[k] || {}])) };
    for (const [at, x] of Object.entries(p.scripts || {})) {
      const [kind, name] = at.split('/');
      if (!KINDS.includes(kind)) continue;
      tables[kind] = { ...tables[kind], ...(name ? { [name]: x } : x) };
    }
    for (const kind in tables)
      for (const [name, e] of Object.entries(tables[kind])) {
        const id = full(m.id, name);
        from[`${kind}/${id}`] = m.id;
        raw.push([kind, id, e, p]);
      }
  }
  const has = (kind, id) => `${kind}/${id}` in from,
    needs = p => Object.keys(p.manifest.needs || {}).filter(id => names[id]),
    // Your own first, then those of the packs you need
    find = (kind, name, p) => {
      if (typeof name !== 'string') return name;
      if (name.includes(':')) return bare(name);
      const own = full(p.manifest.id, name);
      if (has(kind, own)) return own;
      for (const id of needs(p)) {
        const got = find(kind, name, names[id]);
        if (has(kind, got)) return got;
      }
      return name;
    };
  // 2. Every name in an entry becomes the whole name. Whoever wrote it decides where it is looked for
  const read = (kind, e, p) => {
    if (!plain(e) || !SHAPES[kind]) return e;
    const o = { ...e };
    for (const k in o) {
      const s = SHAPES[kind][k],
        t = typeof s === 'string' ? s.replace('?', '') : '';
      if (t.startsWith('of ') && plain(o[k]))
        o[k] = Object.fromEntries(Object.entries(o[k]).map(([id, n]) => [find(t.slice(3), id, p), n]));
      else if (t === 'same') o[k] = find(kind, o[k], p);
      else if (KINDS.includes(t)) o[k] = find(t, o[k], p);
    }
    const settle = w =>
      w
        ? {
            ...w,
            trade: has('trades', find('trades', w.trade, p)) ? find('trades', w.trade, p) : find('land', w.trade, p),
          }
        : w;
    if (kind === 'owners' && o.works) o.works = settle(o.works);
    if (kind === 'scenarios')
      o.owners = Object.fromEntries(Object.entries(o.owners || {}).map(([id, q]) => [id, read('owners', q, p)]));
    return o;
  };
  for (const [kind, id, e, p] of raw) G[kind][id] = read(kind, e, p);

  // 3. Changes, in order. Who set which field last, and who else had set it
  const changed = {};
  const change = (on, x, by, at) => {
    const o = { ...on };
    for (const [k, v] of Object.entries(x)) {
      const here = `${at}.${k}`;
      if (plain(v) && plain(o[k])) {
        o[k] = change(o[k], v, by, here);
        continue;
      }
      (changed[here] ??= []).push({ by, was: o[k], is: v });
      if (v === null) delete o[k];
      else o[k] = v;
    }
    return o;
  };
  for (const p of L) {
    const all = [p.manifest.changes, from[`scenarios/${scenario}`] === p.manifest.id && G.scenarios[scenario].changes];
    for (const [entry, x] of all.flatMap(c => Object.entries(c || {}))) {
      const [kind, ...rest] = entry.split('/'),
        name = rest.join('/'),
        other = name.includes(':') && name.split(':')[0];
      if (other && other !== 'base' && !names[other]) continue; // for a mod that isn't here
      const id = find(kind, name, p);
      if (!has(kind, id))
        told.push({
          kind: 'note',
          pack: p.manifest.id,
          text: `${p.manifest.name} changes ${entry}, which isn't there`,
        });
      else G[kind][id] = change(G[kind][id], read(kind, x, p), p.manifest.id, `${kind}/${id}`);
    }
  }
  const called = id => names[id].manifest.name;
  for (const [at, L] of Object.entries(changed)) {
    const who = [...new Set(L.map(q => q.by))];
    if (who.length < 2) continue;
    const last = L.at(-1);
    told.push({
      kind: 'clash',
      pack: last.by,
      text: `${who.map(called).join(' and ')} both change ${at}: ${L.map(q => JSON.stringify(q.is)).join(', then ')}. ${called(last.by)} is later in the list, so ${JSON.stringify(last.is)} holds`,
    });
  }
  const instead = {};
  for (const id in G.steps)
    if (G.steps[id].instead) (instead[bare(G.steps[id].instead)] ??= []).push(from[`steps/${id}`]);
  for (const [step, who] of Object.entries(instead))
    if (who.length > 1)
      told.push({
        kind: 'clash',
        pack: who.at(-1),
        text: `${who.map(called).join(' and ')} both replace the step ${step}. ${called(who.at(-1))} is later in the list, so its own holds`,
      });

  // 4. 'As in that one', and a kit's drawing along with it
  const drawn = {};
  const like = (kind, id, way = []) => {
    const e = G[kind][id];
    if (!e?.like || way.includes(id) || !has(kind, e.like)) return e;
    const { like: of, ...own } = e;
    if (kind === 'kits' && !G.drawings[id]) drawn[id] = of;
    return (G[kind][id] = { ...like(kind, of, [...way, id]), ...own });
  };
  for (const kind of ['goods', 'land', 'trades', 'kits']) for (const id in G[kind]) like(kind, id);
  for (const id in G.kits) {
    let k = id;
    while (!G.drawings[k] && drawn[k]) k = drawn[k];
    if (!G.drawings[k]) {
      const p = names[from[`kits/${id}`]];
      if (!p.lent)
        fault(
          p.manifest.id,
          `kits/${id}`,
          `has no drawing: drawings/${id.split(':').at(-1)}.mjs, or "like" with the name of a kit that has one`,
        );
      else k = plainest(G, id);
    }
    drawn[id] = k;
  }

  // 5. What is wrong
  for (const [kind, id, , p] of raw)
    for (const [k, text] of faults(kind, G[kind][id], has)) {
      const by = changed[`${kind}/${id}.${k}`]?.at(-1).by ?? p.manifest.id;
      fault(by, `${kind}/${id}${k ? `, ${k}` : ''}`, text);
    }
  for (const [kind, table] of [
    ['owners', G.owners],
    ...Object.entries(G.scenarios).map(([id, s]) => [`scenarios/${id}, owners`, s.owners]),
  ])
    for (const [id, o] of Object.entries(table))
      if (o.works && !has('trades', o.works.trade) && !has('land', o.works.trade))
        fault(
          from[`owners/${id}`] ?? from[kind.split(',')[0]],
          `${kind}/${id}, works.trade`,
          `is ${JSON.stringify(o.works.trade)}, which is no trade and no use of land`,
        );
  for (const [id, r] of Object.entries(G.regions))
    for (const [a, b] of r.roads || [])
      for (const q of [a, b])
        if (!r.places?.[q])
          fault(from[`regions/${id}`], `regions/${id}, roads`, `lead to ${q}, which is no place there`);

  // 6. Words: a later pack's over an earlier one's, a language over English
  /** @type {any} */
  const words = { say: {}, names: {}, voices: {}, formats: {}, facts: [] };
  for (const p of L) {
    const { say, names: called = {}, voices = {}, formats, facts = [] } = p.words?.en || {};
    Object.assign(words.say, say);
    Object.assign(words.formats, formats);
    words.facts.push(...facts);
    for (const [at, v] of Object.entries(called)) {
      const [kind, id] = at.split('/');
      words.names[`${kind}/${find(kind, id, p)}`] = v;
    }
    for (const [who, v] of Object.entries(voices)) {
      words.voices[full(p.manifest.id, who)] = v;
      // A line that names a fact there never is would never be said, and nobody would know why
      for (const text of texts(v))
        for (const f of Object.values(holes(text)).flat())
          if (!words.facts.includes(f))
            fault(p.manifest.id, `words, voices.${who}`, `names {${f}}, and no letter has such a fact: "${text}"`);
    }
  }
  const name = (kind, id) => words.names[`${kind}/${id}`] ?? cap(id.split(':').at(-1));
  for (const k of KINDS) Object.freeze(G[k]);
  return {
    ...G,
    from,
    drawn,
    words,
    name,
    changed,
    told,
    packs: L.map(({ manifest: m }) => ({ id: m.id, name: m.name, version: m.version })),
  };
}
// Every plain line of a voice, however deep it lies
const texts = v => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : []);
// For the kit of a mod that isn't here: the kit for the same use that comes nearest in size
function plainest(G, id) {
  const {
    size: [w, d],
    for: use = 'works',
  } = G.kits[id];
  return Object.keys(G.kits)
    .filter(k => G.drawings[k] && !G.kits[k].whole && (G.kits[k].for ?? 'works') === use)
    .sort(
      (a, b) =>
        Math.abs(G.kits[a].size[0] * G.kits[a].size[1] - w * d) -
        Math.abs(G.kits[b].size[0] * G.kits[b].size[1] - w * d),
    )[0];
}
// What there is of a kind in this year
export const inYear = (table, year) =>
  Object.fromEntries(Object.entries(table).filter(([, e]) => year >= (e.from ?? -1e9) && year <= (e.until ?? 1e9)));
