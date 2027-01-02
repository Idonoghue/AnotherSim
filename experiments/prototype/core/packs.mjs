// From packs to one game: order, names, changes, faults. A trial for step 4 of the rearchitecture; the contract is
// contracts/pack.d.ts, and nothing in the running game uses this yet.
//   load(packs, { scenario }) -> { goods, land, trades, ..., words, packs, told, changed, from, drawn, renamed }
// packs, base game first, as a host has read them (tools/packs/read.mjs):
//   { manifest, scripts: { 'layers/near': entry }, words: { en }, dir?, text?, faults?, url? }
// told: what the player should know: { kind, pack, text }, and of a fault also { file, line, at, found, want, help }
//   fault    the pack is left out      missing  left out because another isn't there
//   clash    two mods want different things      lost   a change to something that isn't there      note
//   plain    a kit that has a card and no drawing. Rules go by the card, and the picture shows one of ours
import { can } from './door.mjs';
import { SHAPES, KINDS, DATA, MANIFEST, faults, meant, nearest } from './shapes.mjs';
import { holes } from './words.mjs';

// The base game's names stand bare in the world, as they always have
export const full = (pack, name) => (pack === 'base' ? name : `${pack}:${name}`);
const bare = id => id.replace(/^base:/, '');
const plain = x => !!x && typeof x === 'object' && !Array.isArray(x);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/** @param {any[]} packs @param {{ scenario?: string }} [how] */
export function load(packs, { scenario } = {}) {
  /** @type {any[]} */
  const told = [];
  let L = inOrder(packs, told);
  // A pack with a fault goes, and what needs it, and then it is all done again without them
  for (;;) {
    const G = join(L, scenario);
    const wrong = G.told.filter(q => q.kind === 'fault');
    if (!wrong.length) return { ...G, told: [...told, ...G.told] };
    told.push(...wrong);
    const out = new Set(wrong.map(q => q.pack));
    L = inOrder(
      L.filter(p => !out.has(p.manifest.id)),
      told,
    );
  }
}

// What stands in the picture for a kit that has no drawing, or whose mod isn't here: the kit of our own for the same
// use
// that comes nearest in size
export function plainest(game, card) {
  const area = e => (e.size?.[0] ?? 0) * (e.size?.[1] ?? 0),
    use = e => e.for ?? 'works',
    off = k => Math.abs(area(game.kits[k]) - area(card)),
    ours = Object.keys(game.kits).filter(k => !k.includes(':') && !game.kits[k].whole),
    same = ours.filter(k => String(use(game.kits[k])) === String(use(card)));
  return (same.length ? same : ours).sort((a, b) => off(a) - off(b))[0];
}

// Each after those it needs, and otherwise as they came
function inOrder(packs, told) {
  const by = new Map(packs.map(p => [p.manifest.id, p])),
    done = new Map(),
    out = [];
  const put = (p, way = []) => {
    const m = p.manifest,
      no = text => {
        told.push({ kind: 'missing', pack: m.id, text: `${m.name} is left out: ${text}` });
        done.set(m.id, false);
        return false;
      };
    if (done.has(m.id)) return done.get(m.id);
    if (way.includes(m.id)) return no(`it needs ${way.at(-1)}, which needs it`);
    for (const [id, v] of Object.entries(m.needs || {})) {
      if (id === 'game') continue;
      const q = by.get(id);
      if (!q) return no(`it needs ${id}, which isn't there. ${meant(id, [...by.keys()])}`);
      if (!put(q, [...way, m.id])) return no(`it needs ${id}, which is left out`);
      if (q.manifest.version.split('.')[0] !== String(v).split('.')[0])
        return no(`it needs ${id} ${v}, and this is ${q.manifest.version}`);
    }
    done.set(m.id, true);
    out.push(p);
    return true;
  };
  for (const p of packs) put(p);
  return out;
}

// The line of pack.json where a path such as trades.press.uses begins
const lineOf = (text, path) => {
  let i = 0;
  for (const k of path) {
    const j = text.indexOf(`"${k}"`, i);
    if (j < 0) break;
    i = j;
  }
  return text.slice(0, i).split('\n').length;
};

function join(L, scenario) {
  /** @type {any[]} */
  const told = [];
  const G = Object.fromEntries(KINDS.map(k => [k, {}])),
    from = {}, // 'trades/cider:press': the pack it is from
    where = {}, // and the file, and its path in there
    files = {}, // where a worker finds a drawing
    packs = Object.fromEntries(L.map(p => [p.manifest.id, p]));
  const fault = (p, file, path, { at = '', found = '', want = '', help = '' }) => {
    const all = [...path, ...at.split(/\.|(?=\[)/)].filter(Boolean),
      line = file === 'pack.json' && p.text ? lineOf(p.text, all) : undefined,
      name = `${p.dir ? p.dir + '/' : p.manifest.id + '/'}${file}`,
      spot = all.join('.').replaceAll('.[', '[');
    told.push({
      kind: 'fault',
      pack: p.manifest.id,
      file: name,
      line,
      at: spot,
      found,
      want,
      help,
      text: `${name}${line ? ':' + line : ''}: ${spot ? spot + ': ' : ''}found ${found}, expected ${want}${help ? '. ' + help : ''}`,
    });
  };

  // 1. Which entries there are
  const raw = [];
  for (const p of L) {
    const m = p.manifest,
      { ...rest } = m;
    for (const k of DATA) delete rest[k];
    for (const q of p.faults || []) fault(p, q.file, [], q);
    for (const q of faults('pack', rest, () => [])) {
      const known = [...Object.keys(MANIFEST).map(k => k.replace('?', '')), ...DATA];
      fault(
        p,
        'pack.json',
        [],
        /^a field/.test(q.found) && !q.at.includes('.')
          ? { ...q, want: `one of ${known.join(', ')}`, help: nearest(q.at, known) }
          : q,
      );
    }
    const put = (kind, name, e, file, path) => {
      const at = `${kind}/${full(m.id, name)}`;
      from[at] = m.id;
      where[at] = [file, path];
      raw.push([kind, full(m.id, name), e, p]);
    };
    for (const kind of DATA)
      for (const [name, e] of Object.entries(m[kind] || {}))
        if (kind === 'portraits') put(kind, name, e, 'portraits/list.json', [name]);
        else put(kind, name, e, 'pack.json', [kind, name]);
    for (const [at, x] of Object.entries(p.scripts || {})) {
      const [kind, name] = at.split('/');
      if (kind === 'drawings' && p.url)
        for (const k of name ? [name] : Object.keys(x))
          files[full(m.id, k)] = [`${p.url}${at}.mjs`, ...(name ? [] : [k])];
      if (name) put(kind, name, x, `${at}.mjs`, []);
      else for (const k in x) put(kind, k, x[k], `${kind}.mjs`, [k]);
    }
  }
  const has = (kind, id) => `${kind}/${id}` in from,
    // Your own first, then those of the packs you need. me: the entry that says it, which never means itself: a step
    // called hire may stand for hire
    find = (kind, name, p, me) => {
      if (typeof name !== 'string') return name;
      if (name.includes(':')) return bare(name);
      const own = full(p.manifest.id, name);
      if (has(kind, own) && own !== me) return own;
      for (const id of Object.keys(p.manifest.needs || {})) {
        const got = packs[id] && find(kind, name, packs[id]);
        if (got && has(kind, got)) return got;
      }
      return name;
    };
  // 2. Every name in an entry becomes the whole name. Whoever wrote it decides where it is looked for
  const whole = (kind, s, x, p, me) => {
    if (s?.['#'])
      return plain(x) ? Object.fromEntries(Object.entries(x).map(([id, n]) => [find(s['#'], id, p), n])) : x;
    if (s?.['[]']) return Array.isArray(x) ? x.map(y => whole(kind, s['[]'], y, p, me)) : x;
    if (s === 'same') return find(kind, x, p, me);
    if (typeof s === 'string') {
      const name = s
        .split('|')
        .filter(q => KINDS.includes(q))
        .map(q => [q, find(q, x, p)])
        .find(([q, id]) => has(q, id));
      return name ? name[1] : x;
    }
    return plain(s) ? read(kind, x, p, me, s) : x;
  };
  const read = (kind, e, p, me, shape = SHAPES[kind]) => {
    if (!plain(e) || !plain(shape)) return e;
    return Object.fromEntries(
      Object.entries(e).map(([k, x]) => [k, whole(kind, shape[k] ?? shape[k + '?'] ?? shape['*'], x, p, me)]),
    );
  };
  for (const [kind, id, e, p] of raw) G[kind][id] = read(kind, e, p, id);
  // What a department says of each act, by the act's whole name
  for (const [kind, id, e, p] of raw)
    if (kind === 'departments' && plain(e?.sets))
      G[kind][id].sets = Object.fromEntries(Object.entries(e.sets).map(([k, v]) => [find('acts', k, p), v]));

  // 3. Changes, in order. Who set which field, one after the other
  const changed = {};
  const change = (on, x, by, at) => {
    const o = { ...on };
    for (const [k, v] of Object.entries(x)) {
      const here = `${at}.${k}`;
      if (plain(v) && plain(o[k])) o[k] = change(o[k], v, by, here);
      else {
        (changed[here] ??= []).push({ by, was: o[k], is: v });
        if (v === null) delete o[k];
        else o[k] = v;
      }
    }
    return o;
  };
  for (const p of L) {
    const mine = from[`scenarios/${scenario}`] === p.manifest.id && G.scenarios[scenario].changes;
    for (const [entry, x] of [p.manifest.changes, mine].flatMap(c => Object.entries(c || {}))) {
      const [kind, ...rest] = entry.split('/'),
        name = rest.join('/'),
        other = name.includes(':') && name.split(':')[0];
      if (other && other !== 'base' && !packs[other]) continue; // for a mod that isn't here
      const id = find(kind, name, p);
      if (has(kind, id)) G[kind][id] = change(G[kind][id], read(kind, x, p, id), p.manifest.id, `${kind}/${id}`);
      else {
        const all = Object.keys(from),
          help = KINDS.includes(kind)
            ? meant(name, Object.keys(G[kind]))
            : `Write it as "goods/coal". ${meant(name || kind, all)}`;
        told.push({
          kind: 'lost',
          pack: p.manifest.id,
          text: `${p.manifest.name} changes ${entry}, which isn't there. ${help}`,
        });
      }
    }
  }
  const called = id => packs[id].manifest.name;
  for (const [at, L] of Object.entries(changed)) {
    const who = [...new Set(L.map(q => q.by))],
      last = L.at(-1);
    if (who.length > 1)
      told.push({
        kind: 'clash',
        pack: last.by,
        at,
        text: `${who.map(called).join(' and ')} both change ${at}: ${L.map(q => JSON.stringify(q.is)).join(', then ')}. ${called(last.by)} is later in the list, so ${JSON.stringify(last.is)} holds`,
      });
  }
  for (const [kind, what] of [
    ['steps', 'step'],
    ['departments', 'department'],
  ]) {
    const instead = {};
    for (const id in G[kind])
      if (G[kind][id].instead) (instead[bare(G[kind][id].instead)] ??= []).push(from[`${kind}/${id}`]);
    for (const [it, who] of Object.entries(instead))
      if (who.length > 1)
        told.push({
          kind: 'clash',
          pack: who.at(-1),
          at: `${kind}/${it}`,
          text: `${who.map(called).join(' and ')} both stand for the ${what} ${it}. ${called(who.at(-1))} is later in the list, so it is asked first, and decides whether the other has its turn`,
        });
  }
  // Two departments that both look after the same thing
  const claims = {};
  for (const id in G.departments)
    for (const act of Array.isArray(G.departments[id].acts) ? G.departments[id].acts : [])
      (claims[act] ??= []).push(from[`departments/${id}`]);
  for (const [act, who] of Object.entries(claims))
    if (new Set(who).size > 1)
      told.push({
        kind: 'clash',
        pack: who.at(-1),
        at: `acts/${act}`,
        text: `Departments of ${[...new Set(who)].map(called).join(' and ')} both look after ${act}. ${called(who.at(-1))} is later in the list, so it is theirs`,
      });

  // 4. 'As in that one', and a kit's drawing along with it
  const drawn = {},
    shown = {}; // those that have no drawing, and what stands for them
  const like = (kind, id, way = []) => {
    const e = G[kind][id];
    if (!e?.like || way.includes(id) || !has(kind, e.like)) return e;
    const { like: other, ...own } = e;
    if (kind === 'kits' && !G.drawings[id]) drawn[id] = other;
    return (G[kind][id] = { ...like(kind, other, [...way, id]), ...own });
  };
  for (const kind of ['goods', 'land', 'trades', 'kits', 'surfaces', 'materials'])
    for (const id in G[kind]) like(kind, id);
  for (const id in G.kits) {
    let k = id,
      bare = false; // it is like one that has no drawing
    while (!G.drawings[k] && drawn[k]) {
      bare ||= !!shown[k];
      k = drawn[k];
    }
    if (bare) shown[id] = k;
    const p = packs[from[`kits/${id}`]],
      name = id.split(':').at(-1);
    if (!G.drawings[k] && p.manifest.id === 'base')
      fault(p, ...where[`kits/${id}`], { found: 'a card without a drawing', want: `one in drawings.mjs for ${name}` });
    // A card is all that the rules need. In the picture it gets one of ours meanwhile
    else if (!G.drawings[k]) k = shown[id] = plainest(G, G.kits[id]);
    drawn[id] = k;
    if (k !== id && !shown[id])
      told.push({ kind: 'note', pack: p.manifest.id, text: `${id} has no drawing of its own and looks like ${k}` });
  }
  for (const p of L) {
    const mine = Object.keys(shown).filter(id => from[`kits/${id}`] === p.manifest.id),
      list = L => L.join(', ').replace(/, ([^,]*)$/, ' and $1');
    if (mine.length)
      told.push({
        kind: 'plain',
        pack: p.manifest.id,
        text: `${p.manifest.name} has no drawing for ${list(mine.map(id => id.split(':').at(-1)))}. ${mine.length > 1 ? 'They stand' : 'It stands'} in the picture as ${list([...new Set(mine.map(id => shown[id]))].map(k => `a plain ${k}`))}`,
      });
  }
  // A style is like another of the same drawing, or of the card's own
  for (const id in G.kits)
    for (const [name, q] of Object.entries(G.kits[id].styles || {})) {
      const all = [...new Set([...Object.keys(G.kits[drawn[id]]?.styles || {}), ...Object.keys(G.kits[id].styles)])];
      if (
        q.like &&
        (q.like === name ? !Object.keys(G.kits[drawn[id]]?.styles || {}).includes(name) : !all.includes(q.like))
      ) {
        // Whoever brought it, and that needn't be whose kit it is
        const by = changed[`kits/${id}.styles.${name}`]?.at(-1).by,
          at = by
            ? [packs[by], 'pack.json', ['changes', `kits/${id}`]]
            : [packs[from[`kits/${id}`]], ...where[`kits/${id}`]];
        fault(...at, {
          at: `styles.${name}.like`,
          found: `"${q.like}"`,
          want: `a style of ${drawn[id]}`,
          help: meant(q.like, all),
        });
      }
    }
  for (const id in G.drawings)
    if (!has('kits', id)) {
      const p = packs[from[`drawings/${id}`]];
      fault(p, ...where[`drawings/${id}`], {
        found: 'a drawing without a card',
        want: `kits.${id.split(':').at(-1)} in pack.json`,
        help: meant(id, Object.keys(G.kits)),
      });
    }

  // 5. What is wrong. The game's own acts are entered by its rules (sim/acts.mjs), and where those aren't loaded
  // nobody can say whether there is such an act
  const ours = can().map(a => a.name),
    names = k => (k === 'acts' ? [...new Set([...Object.keys(G.acts), ...ours])] : Object.keys(G[k]));
  for (const [kind, id, , p] of raw)
    for (const q of [
      ...faults(kind, G[kind][id], names),
      ...(kind === 'departments' ? atOnce(id, G[kind][id], p, changed) : []),
    ]) {
      if (!ours.length && kind === 'departments' && q.at.startsWith('acts[')) continue;
      const by = changed[`${kind}/${id}.${q.at}`]?.at(-1).by; // or whoever changed it so
      if (by && by !== p.manifest.id) fault(packs[by], 'pack.json', ['changes', `${kind}/${id}`], q);
      else fault(p, ...where[`${kind}/${id}`], q);
    }
  for (const [id, r] of Object.entries(G.regions))
    for (const [i, [a, b]] of (r.roads || []).entries())
      for (const q of [a, b])
        if (!r.places?.[q])
          fault(packs[from[`regions/${id}`]], ...where[`regions/${id}`], {
            at: `roads[${i}]`,
            found: JSON.stringify(q),
            want: 'one of its places',
            help: meant(q, Object.keys(r.places || {})),
          });

  // What a scenario says of roads and of works has to be there. Of those of the region whatever its first scenario has
  for (const [id, s] of Object.entries(G.scenarios)) {
    const r = G.regions[s.region],
      first = Object.values(G.scenarios).find(q => q.region === s.region),
      roads = ['all', ...(r?.roads ?? []).map(([a, b]) => `${a}-${b}`)],
      owners = Object.keys({ ...first?.owners, ...s.owners }),
      check = (at, name, known, want) =>
        known.includes(name) ||
        fault(packs[from[`scenarios/${id}`]], ...where[`scenarios/${id}`], {
          ...{ at, found: JSON.stringify(name), want, help: meant(name, known) },
        });
    if (!r) continue;
    for (const k in s.roads ?? {}) check(`roads.${k}`, k, roads, 'a road of its region, or "all"');
    for (const [i, q] of (s.lately ?? []).entries())
      for (const k of q.shut ?? []) check(`lately[${i}].shut`, k, owners, 'one of its owners');
  }

  // 6. Words: a later pack's over an earlier one's
  /** @type {any} */
  const words = { say: {}, names: {}, voices: {}, formats: {}, facts: [] };
  const people = [...Object.keys(G.owners), ...Object.values(G.scenarios).flatMap(s => Object.keys(s.owners || {}))];
  for (const p of L) {
    const { say = {}, names = {}, voices = {}, formats, facts = [] } = p.words?.en || {},
      off = (at, found, want, help) => fault(p, 'words/en.json', [], { at, found, want, help });
    for (const [k, v] of Object.entries(say)) {
      if (typeof v === 'string') words.say[k] = v;
      else if (!Array.isArray(v) || v.some(q => typeof q?.say !== 'string'))
        off(`say.${k}`, JSON.stringify(v), 'a sentence, or a list of { "say": "...", "years": { "from": 1925 } }', '');
      else {
        // Wordings are added to those there are. Each belongs to a timeline and has its window, as anything has
        const had = words.say[k];
        words.say[k] = [
          ...(had === undefined ? [] : typeof had === 'string' ? [{ say: had }] : had),
          ...v.map(q => ({ ...q, ...(q.timeline ? { timeline: find('timelines', q.timeline, p) } : {}) })),
        ];
        for (const q of v)
          if (q.timeline && q.timeline !== 'any' && !has('timelines', find('timelines', q.timeline, p)))
            off(
              `say.${k}`,
              `the timeline "${q.timeline}"`,
              'the name of a timeline',
              meant(q.timeline, Object.keys(G.timelines)),
            );
      }
    }
    Object.assign(words.formats, formats);
    words.facts.push(...facts);
    for (const [k, text] of Object.entries(say))
      for (const [, , as] of (Array.isArray(text) ? text.map(q => q.say).join(' ') : String(text)).matchAll(
        /\{(\w+)(?::(\w+))?\}/g,
      ))
        if (as && !words.formats[as])
          off(`say.${k}`, `{...:${as}}`, 'a way of writing', meant(as, Object.keys(words.formats)));
    for (const [at, v] of Object.entries(names)) {
      const [kind, ...rest] = at.split('/'),
        id = find(kind, rest.join('/'), p);
      if (has(kind, id)) words.names[`${kind}/${id}`] = v;
      else
        off(
          `names.${at}`,
          `"${at}"`,
          'an entry, written as "goods/coal"',
          meant(rest.join('/') || at, Object.keys(G[kind] || G.goods)),
        );
    }
    for (const [who, v] of Object.entries(voices)) {
      const id = full(p.manifest.id, who);
      if (!people.includes(id)) off(`voices.${who}`, `"${who}"`, 'one of your owners', meant(who, people));
      words.voices[id] = v;
      // A line that names a fact there never is would never be said, and nobody would know why
      for (const text of texts(v))
        for (const f of Object.values(holes(text)).flat())
          if (!words.facts.includes(f))
            off(`voices.${who}`, `{${f}} in "${text}"`, 'a fact that letters have', meant(f, words.facts));
    }
  }
  for (const id in G.signs) {
    const e = G.signs[id],
      p = packs[from[`signs/${id}`]];
    if (!e.owner || e.owner === 'administration') continue; // we are always there, and no pack brings us
    const who = [full(p.manifest.id, e.owner), e.owner].find(q => people.includes(q));
    if (who) G.signs[id] = { ...e, owner: who };
    else
      fault(p, ...where[`signs/${id}`], {
        at: 'owner',
        found: `"${e.owner}"`,
        want: 'an owner',
        help: meant(e.owner, people),
      });
  }
  const sorts = [
    ...new Set(
      Object.values(G.events)
        .map(e => e.kind)
        .filter(Boolean),
    ),
  ];
  for (const id in G.timelines) {
    const T = G.timelines[id],
      p = packs[from[`timelines/${id}`]];
    if (!T.chances) continue;
    G.timelines[id] = {
      ...T,
      chances: Object.fromEntries(
        Object.entries(T.chances).map(([k, v]) => {
          const e = find('events', k, p);
          if (has('events', e)) return [e, v];
          if (!sorts.includes(k))
            fault(p, ...where[`timelines/${id}`], {
              at: `chances.${k}`,
              found: `"${k}"`,
              want: 'an event, or the kind of some events',
              help: meant(k, [...Object.keys(G.events), ...sorts]),
            });
          return [k, v];
        }),
      ),
    };
  }
  for (const id in G.events) {
    const e = G.events[id],
      p = packs[from[`events/${id}`]];
    if (typeof e.tells === 'string' && !(e.tells in words.say))
      fault(p, ...where[`events/${id}`], {
        at: 'tells',
        found: `"${e.tells}"`,
        want: 'a sentence under "say" in words/en.json',
        help: meant(e.tells, Object.keys(words.say)),
      });
    const to = (e.does || []).map(d => d.divert).filter(Boolean);
    if (to.length && !e.parents?.length)
      fault(p, ...where[`events/${id}`], {
        at: 'parents',
        found: 'nothing',
        want: `the timelines from which it may divert to ${to[0]}, such as "parents": ["history"]`,
        help: 'It can happen on no other',
      });
    if (e.from) {
      const who = [full(p.manifest.id, e.from), e.from].find(q => people.includes(q));
      if (who) G.events[id] = { ...e, from: who };
      else
        fault(p, ...where[`events/${id}`], {
          at: 'from',
          found: `"${e.from}"`,
          want: 'an owner',
          help: meant(e.from, people),
        });
    }
  }
  const name = (kind, id) => words.names[`${kind}/${id}`] ?? cap(id.split(':').at(-1));
  for (const k of KINDS) Object.freeze(G[k]);
  return {
    ...G,
    from,
    drawn,
    plain: shown,
    files,
    words,
    name,
    changed,
    told,
    scenario,
    renamed: Object.fromEntries(
      L.flatMap(({ manifest: m }) => Object.entries(m.renamed || {}).map(q => q.map(x => full(m.id, x)))),
    ),
    packs: L.map(({ manifest: m }) => ({ id: m.id, name: m.name, version: m.version })),
  };
}
// It is for the player to leave something to a department. Of the base game's own a few begin so, by the user's choice,
// and no mod may add to them: told of whoever wrote it, in an entry or in a change to one
const atOnce = (id, e, p, changed) =>
  [['set', e.set], ...Object.entries(plain(e.sets) ? e.sets : {}).map(([k, v]) => [`sets.${k}`, v])]
    .filter(([, v]) => (v?.set ?? v) === 'run')
    .map(([at, v]) => {
      const here = `departments/${id}.${at}`,
        by = Object.keys(changed).find(k => k === here || k.startsWith(here + '.'));
      return {
        ...{ at: by ? by.slice(`departments/${id}.`.length) : at, found: JSON.stringify(v), want: '"ask" or "hand"' },
        ...{ help: 'Only the player may leave something to a department', by },
      };
    })
    .filter(q => q.by || p.manifest.id !== 'base');
// Every plain line of a voice, however deep it lies
const texts = v => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : []);
