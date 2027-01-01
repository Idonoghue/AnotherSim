// Puts all code of the game into one layout, by machine. It changes the layout and nothing else.
//   node tools/format.mjs            put everything right
//   node tools/format.mjs --check    only say what is not right; exit 1 if anything is
//   --in <folder>                    another copy of the repository (its top folder) in place of this one
//   node tools/format.mjs <files>    only these
// Which files: README.md, "For agents". What a file looks like afterwards depends on its text alone, not on the
// machine.
//
// Prettier does the work, in the one version that package.json here names (fetched by `npm ci` into tools/node_modules
// on the first run). It leaves long comments as they are, so a second step sees to those:
//   a comment line of its own that is too long is broken at spaces;
//   a comment at the end of a line that is too long goes above the statement, property or element it stands behind.
// Long strings, and shaders, which are strings, can't be broken without changing them.
// Before a changed file is written, both texts are read as programs and compared. If they don't say the same, or a word
// of a comment is gone, the file is left alone and the run fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { createRequire } from 'node:module';

const HERE = import.meta.dirname;
const WIDTH = 120;
const HOW = {
  printWidth: WIDTH,
  singleQuote: true,
  semi: true,
  arrowParens: 'avoid',
  embeddedLanguageFormatting: 'off',
  objectWrap: 'collapse',
  endOfLine: 'lf',
};
const VERSION = JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8')).devDependencies.prettier;

// ---- Which files
// Everything in the prototype, and whatever that imports from the older experiments and from docs. Of its own old
// experiments, only what is still imported.
const OLD = [path.join('view', 'spike'), path.join('sim', 'probes')];
const LEFT_OUT = new Set(['out', 'saves', 'node_modules', 'golden']);
export function filesOf(repo) {
  const proto = path.join(repo, 'experiments', 'prototype');
  const seen = new Set();
  const take = f => {
    if (seen.has(f) || !fs.existsSync(f)) return;
    seen.add(f);
    for (const m of fs
      .readFileSync(f, 'utf8')
      .matchAll(/(?:from\s*|import\s*\(?\s*|new URL\(\s*)['"](\.{1,2}\/[^'"`]+?\.(?:mjs|js|css))['"]/g))
      take(path.resolve(path.dirname(f), m[1]));
  };
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) {
        if (OLD.includes(path.relative(proto, f)) || (d === proto && LEFT_OUT.has(e.name)) || e.name === 'node_modules')
          continue;
        walk(f);
      } else if (/\.(mjs|js|css)$/.test(e.name)) take(f);
    }
  };
  walk(proto);
  return [...seen].sort();
}

// ---- Prettier
async function prettier() {
  const home = path.join(HERE, 'node_modules', 'prettier');
  const have = () => {
    try {
      return JSON.parse(fs.readFileSync(path.join(home, 'package.json'), 'utf8')).version;
    } catch {
      return null;
    }
  };
  if (isMainThread && have() !== VERSION) {
    console.log(`Fetching Prettier ${VERSION} into tools/node_modules`);
    const r = spawnSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--fetch-retries', '8'], {
      cwd: HERE,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
    if (r.status || have() !== VERSION) throw Error(`Prettier ${VERSION} is not there. In ${HERE}: npm ci`);
  }
  return createRequire(import.meta.url)('prettier');
}

// ---- Long comments
const LISTS = [
  'body',
  'consequent',
  'cases',
  'properties',
  'elements',
  'arguments',
  'declarations',
  'params',
  'specifiers',
];
const walkTree = (n, f) => {
  if (Array.isArray(n)) for (const q of n) walkTree(q, f);
  else if (n && typeof n.type === 'string') {
    f(n);
    for (const k in n) if (k !== 'comments' && k !== 'tokens' && n[k] && typeof n[k] === 'object') walkTree(n[k], f);
  }
};
const parse = async (p, text) => (await p.__debug.parse(text, { parser: 'babel', ...HOW }, { massage: false })).ast;
const breakAt = (words, room) => {
  // at the last space that fits. Spaces inside a line stay as they are
  const out = [];
  while (words.length > room) {
    let i = words.lastIndexOf(' ', room);
    if (i <= 0) i = words.indexOf(' ', room);
    if (i <= 0) break;
    out.push(words.slice(0, i).trimEnd());
    words = words.slice(i + 1).trimStart();
  }
  return [...out, words];
};
const wrapped = (c, indent) => {
  // a comment as lines of its own
  if (c.type === 'CommentLine') {
    const [, lead, words] = c.value.match(/^(\s*)(.*?)\s*$/);
    return breakAt(words, WIDTH - indent.length - 2 - lead.length).map(l => `${indent}//${lead}${l}`);
  }
  const L = breakAt(c.value.trim(), WIDTH - indent.length - 6);
  return L.map((l, i) => `${indent}${i ? ' *' : '/*'} ${l}${i === L.length - 1 ? ' */' : ''}`);
};
async function longComments(p, text) {
  let lines = text.split('\n');
  if (!lines.some(l => l.length > WIDTH && /\/\/|\/\*/.test(l))) return text;
  const ast = await parse(p, text);
  const starts = [0];
  for (const l of lines) starts.push(starts.at(-1) + l.length + 1);
  const lineOf = at => {
    let a = 0,
      b = lines.length;
    while (a < b - 1) {
      const m = (a + b) >> 1;
      if (starts[m] <= at) a = m;
      else b = m;
    }
    return a;
  };
  const items = [];
  walkTree(ast.program, n => {
    for (const k of LISTS) if (Array.isArray(n[k])) for (const q of n[k]) if (q?.end) items.push([q.start, q.end]);
  });
  const opens = at => {
    const i = lineOf(at);
    return !text.slice(starts[i], at).trim();
  }; // the first thing on its line
  const above = new Map(); // line -> comments to stand above it
  const cut = new Map(); // line -> what is left of it
  for (const c of ast.comments) {
    const i = lineOf(c.start),
      l = lines[i];
    if (l.length <= WIDTH || c.value.includes('\n')) continue;
    const before = l.slice(0, c.start - starts[i]),
      after = l.slice(c.end - starts[i]);
    const indent = before.match(/^\s*/)[0];
    if (!before.trim()) {
      // it begins the line: it gets lines of its own, and what comes after it starts a new one
      cut.set(i, [...wrapped(c, indent), ...(after.trim() ? [indent + after.trim()] : [])]);
      continue;
    }
    if (after.trim() || cut.has(i)) continue; // in the midst of a line: it stays
    // The widest thing that ends here and starts a line; or else the thing this line starts with
    const ends = items
      .filter(([a, b]) => b <= c.start && lineOf(b) === i && /^[\s,;)\]}]*$/.test(text.slice(b, c.start)) && opens(a))
      .sort((a, b) => a[0] - b[0])[0];
    const first = items.find(([a]) => lineOf(a) === i && opens(a));
    const at = ends ? lineOf(ends[0]) : first ? i : -1;
    if (at < 0) continue;
    const there = lines[at].match(/^\s*/)[0];
    above.set(at, [...(above.get(at) || []), ...wrapped(c, there)]);
    cut.set(i, [before.trimEnd()]);
  }
  lines = lines.flatMap((l, i) => [...(above.get(i) || []), ...(cut.get(i) || [l])]);
  return lines.join('\n');
}
// The same for a style sheet, where every comment is a block. Those of several lines are left alone
const longStyleComments = text =>
  text
    .split('\n')
    .flatMap(l => {
      const m = l.length > WIDTH && l.match(/^(\s*)([^"']*?)\s*\/\*((?:(?!\*\/).)*)\*\/$/);
      if (!m) return [l];
      const [, indent, code, value] = m;
      const own = wrapped({ type: 'CommentBlock', value }, indent);
      return code ? (/^[}\s]*$/.test(code) ? [indent + code, ...own] : [...own, indent + code]) : own;
    })
    .join('\n');

// ---- The same program?
const SKIP = new Set([
  'start',
  'end',
  'loc',
  'range',
  'extra',
  'comments',
  'tokens',
  'errors',
  'leadingComments',
  'trailingComments',
  'innerComments',
  'raw',
]);
const bare = n => {
  if (Array.isArray(n)) return n.filter(q => q?.type !== 'EmptyStatement').map(bare);
  if (!n || typeof n !== 'object') return n;
  const o = {};
  for (const k of Object.keys(n).sort()) if (!SKIP.has(k) && !k.startsWith('__')) o[k] = bare(n[k]);
  if ((n.type === 'ObjectProperty' || n.type === 'ObjectMethod' || n.type === 'ClassMethod') && !n.computed && n.key)
    o.key = String(n.key.name ?? n.key.value); // 'a': 1 and a: 1
  return o;
};
const wordsOf = L =>
  L.map(c => c.value)
    .join(' ')
    .split(/[\s*]+/)
    .filter(Boolean)
    .sort()
    .join(' ');
async function same(p, a, b, css) {
  if (css) {
    const words = t => wordsOf([...t.matchAll(/\/\*([\s\S]*?)\*\//g)].map(m => ({ value: m[1] })));
    const rest = t =>
      t
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .toLowerCase()
        .replace(/"/g, "'")
        .replace(/='([\w-]+)'\]/g, '=$1]')
        .replace(/(?<![\w.])0+(?=\.\d)/g, '')
        .replace(/(\.\d*[1-9])0+(?!\d)/g, '$1')
        .replace(/\s+/g, ' ')
        .replace(/ ?([{};,>~+()]) ?/g, '$1')
        .replace(/: /g, ':')
        .replace(/;+(?=})/g, '')
        .trim();
    if (rest(a) !== rest(b)) return 'the rules are not the same';
    return words(a) === words(b) ? '' : 'the comments are not the same';
  }
  const [x, y] = [await parse(p, a), await parse(p, b)];
  if (JSON.stringify(bare(x.program)) !== JSON.stringify(bare(y.program))) return 'the program is not the same';
  return wordsOf(x.comments) === wordsOf(y.comments) ? '' : 'the comments are not the same';
}

// ---- One file
export async function format(p, file, text) {
  const css = file.endsWith('.css');
  const layout = t => p.format(t, { filepath: file, ...HOW });
  let now = text.replaceAll('\r\n', '\n').replace(/^\uFEFF/, '');
  for (let i = 0; i < 4; i++) {
    // until nothing moves any more: then a second run finds nothing to do either
    const next = css ? longStyleComments(await layout(now)) : await longComments(p, await layout(now));
    if (next === now) return now;
    now = next;
  }
  if ((await layout(now)) !== now) throw Error('never comes to rest');
  return now;
}
if (!isMainThread) {
  const p = await prettier();
  parentPort.on('message', async ({ file, check }) => {
    try {
      const was = fs.readFileSync(file, 'utf8');
      const now = await format(p, file, was);
      if (now === was) return parentPort.postMessage({ file });
      const wrong = await same(p, was.replaceAll('\r\n', '\n'), now, file.endsWith('.css'));
      if (wrong) return parentPort.postMessage({ file, wrong });
      if (!check) fs.writeFileSync(file, now);
      parentPort.postMessage({ file, changed: true });
    } catch (e) {
      parentPort.postMessage({ file, wrong: e.message.split('\n').slice(0, 6).join('\n') });
    }
  });
}

// ---- All of them
if (isMainThread && path.resolve(process.argv[1] || '') === import.meta.filename) {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const at = args.indexOf('--in');
  const repo = path.resolve(at < 0 ? path.join(HERE, '..', '..', '..') : args[at + 1]);
  const named = args.filter((a, i) => !a.startsWith('--') && (at < 0 || i !== at + 1)).map(f => path.resolve(f));
  await prettier();
  const files = named.length ? named : filesOf(repo);
  const queue = [...files],
    got = [];
  await Promise.all(
    Array.from(
      { length: Math.min(files.length, Math.max(1, Math.min(6, os.availableParallelism() - 1))) },
      () =>
        new Promise((yes, no) => {
          const w = new Worker(new URL(import.meta.url));
          const next = () => {
            if (queue.length) w.postMessage({ file: queue.shift(), check });
            else {
              w.terminate();
              yes();
            }
          };
          w.on('message', r => {
            got.push(r);
            next();
          });
          w.on('error', no);
          next();
        }),
    ),
  );
  got.sort((a, b) => a.file.localeCompare(b.file));
  const name = f => path.relative(repo, f).replaceAll('\\', '/');
  const wrong = got.filter(r => r.wrong),
    changed = got.filter(r => r.changed);
  for (const r of wrong) console.log(`LEFT ALONE ${name(r.file)}: ${r.wrong}`);
  if (check) for (const r of changed) console.log(`not in the common layout: ${name(r.file)}`);
  console.log(
    `${files.length} files, ${changed.length} ${check ? 'to be put right: node experiments/prototype/tools/format.mjs' : 'put right'}${wrong.length ? `, ${wrong.length} left alone` : ''}`,
  );
  process.exit(wrong.length || (check && changed.length) ? 1 : 0);
}
