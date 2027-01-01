// The tests, with one command. It runs to its end and says it all with its exit code: nobody needs a loop round it.
//   node tools/test.mjs changed        what can be touched by what differs from rearch, quickest first, those that need
//                                      the graphics card last
//   node tools/test.mjs all            everything
//   node tools/test.mjs letters view   these; `paper` is all whose name begins so
//   node tools/test.mjs list           what there is, and what each is about
// --stop       stops at the first fault
// --no-card    leaves out what needs the graphics card, and says so
// --table      at the end, what each spent on starting, loading, fixed waits and work
// --since <c>  for `changed`: what differs from this commit
// --in <dir>   another copy of the repository. --log <dir>: where the logs go (out/tests)
// One line a test, and under it the reason of each fault. "not judged" is neither passed nor failed: the machine was
// too busy to judge a time. Exit 0: no fault. 1: a fault. 2: not understood.
// GPU=<another checkout's gpu.mjs> says whose lock is shared; without it, that of the worktree called main, or the
// repository's own. JOBS=<n>: so many side by side. PLAYED=<a folder of saved games>: waits with the card while
// somebody plays (golden/common.mjs).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork, spawn, execFileSync } from 'node:child_process';
import { TESTS } from './test/list.mjs';
import { others, TOO_BUSY } from './test/load.mjs';
import { imports, partOf } from './parts.mjs';
import { whilePlaying } from './golden/common.mjs';

const here = path.join(import.meta.dirname, '..');
const WIDTH = 16;

// Whose lock of the graphics card
export function lockOf(proto) {
  if (process.env.GPU) return path.resolve(process.env.GPU);
  try {
    const L = execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: here, encoding: 'utf8' })
      .split('\n')
      .filter(l => l.startsWith('worktree '))
      .map(l => path.join(l.slice(9), 'experiments', 'prototype', 'gpu.mjs'))
      .filter(f => fs.existsSync(f));
    const main = L.find(f => f.split(/[\\/]/).at(-4) === 'main') || L[0];
    if (main) return main;
  } catch {} // no git here: an unpacked copy
  return path.join(proto, 'gpu.mjs');
}

// ---- What a change can touch
function changedSince(since, repo) {
  const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim();
  const base =
    since ||
    ['origin/rearch', 'rearch']
      .map(b => {
        try {
          return git('merge-base', b, 'HEAD');
        } catch {
          return null;
        }
      })
      .find(Boolean);
  if (!base) throw Error('nothing to compare with: no branch rearch here. Say --since <commit>');
  const L = [git('diff', '--name-only', base), git('ls-files', '--others', '--exclude-standard')]
    .join('\n')
    .split('\n')
    .filter(Boolean);
  return [...new Set(L)].map(f => path.posix.relative('experiments/prototype', f));
}
const PLAYS = ['page/drive.mjs', 'tools/test/kit.mjs', 'tools/test/inside.mjs', 'tools/test/lane.mjs'];
export function touched(files, repo) {
  const down = new Map();
  for (const [a, b] of imports(repo).pairs) (down.get(a) || down.set(a, []).get(a)).push(b);
  // Of the page itself only the files that are named: they import everything
  const CARRIES = ['page/main.mjs', 'page/start/', 'page/desk.mjs'];
  const reach = (roots, but) => {
    const seen = new Set();
    for (const L = [...roots]; L.length;) {
      const f = L.pop();
      if (seen.has(f) || but?.(f)) continue;
      seen.add(f);
      if (!CARRIES.some(c => f.startsWith(c))) L.push(...(down.get(f) || []));
    }
    return seen;
  };
  const all = [...new Set([...down.keys(), ...[...down.values()].flat()])];
  const out = new Map();
  for (const [name, kind, , how, about] of TESTS) {
    if (about.includes('*')) {
      out.set(name, files[0]);
      continue;
    }
    // Files that stand for themselves, and those whose imports count too
    const own = new Set([how[0], ...about.filter(a => a.endsWith('!')).map(a => a.slice(0, -1))]),
      within = about.filter(a => a.endsWith('/')),
      roots = about
        .filter(a => !a.endsWith('!'))
        .flatMap(a => (a.endsWith('/') ? all.filter(f => f.startsWith(a) && partOf(f) !== 'tools') : [a]));
    const drawn = kind === 'card' || kind === 'timed' || about.includes('-rules'),
      R = reach(kind === 'sums' ? [how[0], ...roots] : roots, drawn ? f => partOf(f) === 'rules' : undefined),
      why = files.find(f => own.has(f) || R.has(f) || (within.some(a => f.startsWith(a)) && partOf(f) !== 'tools'));
    // How page tests are played is a matter for all of them
    if (why || (kind !== 'sums' && files.some(f => PLAYS.includes(f)))) out.set(name, why);
  }
  return out;
}

// ---- Running them
const spelt = s => (s < 9.95 ? s.toFixed(1) : String(Math.round(s)));
export async function run(names, { repo = path.join(here, '..', '..'), log, stop = false, table = false, order } = {}) {
  const proto = path.join(repo, 'experiments', 'prototype'),
    gpu = lockOf(proto),
    LOG = path.resolve(log || path.join(here, 'out', 'tests')),
    left = TESTS.filter(t => names.has(t[0])).map(([name, kind, s, how, , time]) => ({ name, kind, s, how, time })),
    done = [],
    began = Date.now(),
    children = new Set();
  fs.mkdirSync(LOG, { recursive: true });
  process.on('exit', () => {
    for (const p of children) p.kill();
  });
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(1));
  left.sort((a, b) => (order === 'quick' ? a.s - b.s : b.s - a.s));
  let over = false;
  const told = r => {
    done.push(r);
    const bad = r.faults.length,
      how = bad ? 'FAULT' : r.unjudged.length ? 'ok, but' : 'ok';
    console.log(`${r.name.padEnd(WIDTH)} ${how.padEnd(7)} ${spelt(r.ms.all / 1000).padStart(5)} s`);
    for (const f of r.faults.slice(0, 8)) console.log(`${' '.repeat(WIDTH)} ${f.slice(0, 400)}`);
    if (bad > 8) console.log(`${' '.repeat(WIDTH)} and ${bad - 8} more`);
    for (const u of r.unjudged) console.log(`${' '.repeat(WIDTH)} ${u}`);
    if (bad) console.log(`${' '.repeat(WIDTH)} all of it: ${path.join(LOG, r.name + '.log')}`);
    if (bad && stop) over = true;
  };
  const next = kind => {
    if (over) return null;
    const i = left.findIndex(t => t.kind === kind);
    return i < 0 ? null : left.splice(i, 1)[0];
  };
  // Those that are sums: a process each. Its reasons are the lines it calls wrong, or its last ones
  const again = [];
  const sums = async (t, alone) => {
    const busy = alone && others();
    const file = path.join(LOG, t.name + '.log'),
      out = fs.openSync(file, 'w'),
      from = Date.now(),
      args = t.how.map(a => a.replace('{in}', proto).replace('{repo}', repo));
    // format, parts and types come from here: an unpacked copy has no Prettier
    if (args.includes('--in')) args[0] = path.join(here, args[0]);
    const code = await new Promise(yes => {
      const p = spawn(process.execPath, args, { cwd: proto, stdio: ['ignore', out, out], windowsHide: true });
      children.add(p);
      try {
        os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); // the pages go first
      } catch {}
      p.on('error', e => yes(e.message));
      p.on('exit', (c, signal) => {
        children.delete(p);
        yes(c ?? signal);
      });
    });
    fs.closeSync(out);
    const L = fs
      .readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .filter(l => l.trim());
    const wrong = L.filter(l => /\b(WRONG|FAULT|BAD)\b|Error:|^STALE/.test(l)).map(l => l.trim()),
      real = wrong.filter(l => !/^\d+ (checks|wrong)/.test(l)), // the last line often only counts them
      slow = code !== 0 && t.time && real.length > 0 && real.every(l => t.time.test(l));
    if (slow && !alone && !over) {
      again.push(t);
      console.log(
        `${t.name.padEnd(WIDTH)} only a time was wrong: once more at the end, when nothing else of ours runs`,
      );
      return;
    }
    const n = busy ? busy() : 0,
      off = slow && n > TOO_BUSY;
    told({
      name: t.name,
      kind: t.kind,
      faults: code === 0 || off ? [] : wrong.length ? wrong : [`exit ${code}: ${L.slice(-3).join(' / ')}`],
      unjudged: off ? real.map(l => `${l.slice(0, 160)}: not judged, load ${n} %`) : [],
      ms: { all: Date.now() - from },
    });
  };
  // Pages: a lane plays one after another. If it falls over, a new one goes on with the rest
  const lane = async kind => {
    let p = null;
    for (let t; (t = next(kind));) {
      if (kind !== 'flat') whilePlaying();
      if (!p) {
        p = fork(
          path.join(proto, 'tools', 'test', 'lane.mjs'),
          [...(kind === 'flat' ? [] : ['--card']), '--gpu', gpu],
          { cwd: proto, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] },
        );
        children.add(p);
        p.said = '';
        p.stderr.on('data', d => {
          p.said = (p.said + d).slice(-1500);
        });
        await new Promise(yes => p.once('message', yes).once('exit', yes));
      }
      const from = Date.now();
      const r = await new Promise(yes => {
        const hear = m => {
            if (m.waits !== undefined) return console.log(`(waiting for the graphics card: process ${m.waits} has it)`);
            p.off('exit', gone);
            p.off('message', hear);
            yes(m);
          },
          gone = code => {
            children.delete(p);
            const said = p.said.trim().split('\n').slice(0, 3).join(' ');
            p = null;
            yes({
              name: t.name,
              faults: [`its browser or its lane stopped (${code}): ${said}`],
              unjudged: [],
              ms: { all: Date.now() - from },
            });
          };
        p.on('message', hear);
        p.once('exit', gone);
        p.send({ name: t.name, file: t.how[0], log: path.join(LOG, t.name + '.log') });
      });
      told({ kind, ...r });
    }
    if (p) {
      const end = new Promise(yes => p.once('exit', yes));
      p.disconnect();
      await end;
      children.delete(p);
    }
  };
  const some = async (n, f) => Promise.all(Array.from({ length: n }, f));
  const each = kind => async () => {
    for (let t; (t = next(kind));) await sums(t);
  };
  const cores = os.availableParallelism(),
    MANY = +process.env.JOBS || Math.max(2, Math.min(cores - 2, Math.floor(os.totalmem() / 2.5e9))),
    LANES = Math.max(1, Math.min(3, Math.ceil(MANY / 2)));
  const card = () => lane('card'),
    judges = async () => {
      await lane('timed');
    };
  // The region the others read is made first, if it isn't there
  if (!fs.existsSync(path.join(proto, 'out', 'world-1.json')))
    execFileSync(process.execPath, ['--input-type=module', '-e', "await (await import('./world/make.mjs')).load(1)"], {
      cwd: proto,
    });
  if (order === 'quick') {
    // An answer soon: first what needs no card, then the card
    await Promise.all([some(LANES, () => lane('flat')), some(Math.max(1, MANY - LANES), each('sums'))]);
    await card();
  } else
    await Promise.all([
      some(LANES, () => lane('flat')).then(() => some(LANES, each('sums'))),
      some(Math.max(1, MANY - LANES), each('sums')),
      card(),
    ]);
  await judges();
  for (const t of again) await sums(t, true);
  // Scripts of their own that open Chrome: the lock is taken for them
  for (let t; (t = next('hand'));) await sums({ ...t, how: [gpu, process.execPath, ...t.how] });

  const bad = done.filter(r => r.faults.length),
    not = done.filter(r => r.unjudged.length);
  fs.writeFileSync(path.join(LOG, 'times.json'), JSON.stringify(done, null, 1));
  if (table) tableOf(done);
  const least = `${done.length} tests in ${spelt((Date.now() - began) / 1000)} s`;
  if (left.length) console.log(`stopped at the first fault: ${left.length} not run`);
  if (not.length) console.log(`not judged, neither passed nor failed: something in ${not.map(r => r.name).join(', ')}`);
  console.log(
    bad.length ? `${least}: ${bad.length} with faults: ${bad.map(r => r.name).join(', ')}` : `${least}: no faults`,
  );
  return bad.length ? 1 : 0;
}
export function tableOf(done) {
  const s = ms => (ms === undefined ? '' : (ms / 1000).toFixed(1)).padStart(8);
  console.log(`${'seconds'.padEnd(WIDTH)}   start    load    waits    work     all  queued`);
  for (const r of [...done].sort((a, b) => b.ms.all - a.ms.all))
    console.log(
      r.name.padEnd(WIDTH) + s(r.ms.start) + s(r.ms.load) + s(r.ms.nap) + s(r.ms.work) + s(r.ms.all) + s(r.ms.queued),
    );
}

// The names meant by what was typed
export const named = L => {
  const out = new Set();
  for (const n of L) {
    const hit = TESTS.filter(t => t[0] === n || t[0].startsWith(n + '-'));
    if (!hit.length) throw Error(`no test is called ${n}. node tools/test.mjs list says what there is`);
    for (const t of hit) out.add(t[0]);
  }
  return out;
};
export const usual = () => new Set(TESTS.filter(t => t[1] !== 'hand').map(t => t[0]));

if (path.resolve(process.argv[1] || '') === import.meta.filename) {
  const args = process.argv.slice(2),
    flag = k => {
      const i = args.indexOf('--' + k);
      return i >= 0 && args.splice(i, 1).length > 0;
    },
    value = k => {
      const i = args.indexOf('--' + k);
      return i >= 0 ? args.splice(i, 2)[1] : undefined;
    };
  const o = { stop: flag('stop'), table: flag('table'), log: value('log') },
    noCard = flag('no-card'),
    since = value('since'),
    to = value('in');
  if (to) o.repo = path.resolve(to);
  let names;
  try {
    if (args[0] === 'list') {
      for (const [n, kind, s, , about] of TESTS)
        console.log(`${n.padEnd(WIDTH)} ${kind.padEnd(6)} ${String(s).padStart(3)} s  ${about.join(' ')}`);
      process.exit(0);
    }
    if (args[0] === 'all') names = usual();
    else if (args[0] === 'changed') {
      const files = changedSince(since, o.repo || path.join(here, '..', '..')),
        T = touched(files, o.repo || path.join(here, '..', '..'));
      names = new Set([...T.keys()].filter(n => usual().has(n)));
      o.order = 'quick';
      console.log(`${files.length} files differ, ${names.size} of ${usual().size} tests can be touched by them`);
      if (!names.size) process.exit(0);
    } else if (args.length) names = named(args);
    else throw Error('node tools/test.mjs changed | all | <names> | list     the head of the file says more');
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  if (noCard) {
    const L = TESTS.filter(t => names.has(t[0]) && (t[1] === 'card' || t[1] === 'timed')).map(t => t[0]);
    for (const n of L) names.delete(n);
    if (L.length) console.log(`left out, for they need the graphics card: ${L.join(', ')}`);
  }
  process.exit(await run(names, o));
}
