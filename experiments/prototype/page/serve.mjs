// The game's own small server. One command, nothing to install:
//   node experiments/prototype/page/serve.mjs [--port 1904] [--seed 1] [--keep] [--stay]          node
//   experiments/prototype/page/serve.mjs --stop [--port 1904]
// --stay lets it outlive the terminal or the agent that starts it, and --stop ends it. Why it ended is in out/serve.log
// (start/stay.mjs).
// --keep uses the drawings there are, even if the code that made them has changed since.
// It listens on this machine only. The first run makes the region and draws up each place, which takes a while; the
// page says how far it has got.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { G } from '../core/game.mjs';
import { stamp } from '../world/stamp.mjs';
import { FIRST, nameOf } from '../world/told.mjs';
import { life, rounds } from './start/stay.mjs';
import { shelf } from './start/shelf.mjs';

const month = f => {
  const b = Buffer.alloc(240),
    fd = fs.openSync(f, 'r');
  try {
    fs.readSync(fd, b, 0, 240, 0);
  } finally {
    fs.closeSync(fd);
  }
  const m = b.toString('utf8').match(/^\{"seed":[^,]*,"t":(\d+)/);
  return m ? +m[1] : null;
}; // which month a saved game is at: it stands at the head of the file
// real games stay out of out/, which is scratch. Tests start the server with --trial, so they can't touch anybody's
// games; --trial=<name> is a shelf of its own, for tests side by side
const HERE = import.meta.dirname,
  PROTO = path.join(HERE, '..'),
  ROOT = path.join(PROTO, '..', '..'),
  OUT = path.join(PROTO, 'out'),
  TRIAL = process.argv.find(a => a.startsWith('--trial')),
  SAVES = TRIAL ? path.join(OUT, 'saves-trial' + TRIAL.slice(7).replace(/[^\w]+/g, '-')) : path.join(PROTO, 'saves');
const PREPARE = path.join(HERE, 'prepare.mjs');
const flag = (name, or) => {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : or;
};
const SEED = +flag('seed', 1),
  PORT = +flag('port', 1904),
  KEEP = process.argv.includes('--keep');
// KEPT: which saved games these are, so that a browser never mixes a trial's with the player's
const KEPT = createHash('sha1').update(SAVES).digest('hex').slice(0, 10),
  own = life({ out: OUT, trial: !!TRIAL, kept: KEPT, file: path.join(HERE, 'serve.mjs') }),
  self = rounds(SAVES, month),
  // --mods <folder>: other mods than those in mods/. For tests, and for whoever keeps them elsewhere
  MODS = shelf({
    base: path.join(PROTO, 'packs', 'base-1904'),
    mods: path.resolve(flag('mods', path.join(PROTO, 'mods'))),
    saves: SAVES,
  });
if (process.argv.includes('--stop')) process.exit(await own.stop(process.argv.includes('--port') ? PORT : 0));
if (process.argv.includes('--stay')) process.exit(await own.stay(PORT));
own.begin();
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};
// the only folders the page may read
const OPEN = [path.join(ROOT, 'experiments'), path.join(ROOT, 'docs', 'design', 'models')];

// ---- Making what is missing
// --------------------------------------------------------------------------------------------------
// Each job runs in a process of its own, so the page is served meanwhile; two at a time where there are processors and
// memory for it, for one can't use more than one. The page asks /state and shows `say`.
const jobs = new Set();
process.on('exit', () => {
  for (const p of jobs) p.kill();
}); // a drawing nobody waits for any more
const run = (args, label, tell) =>
  new Promise((yes, no) => {
    const p = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let err = '';
    jobs.add(p);
    // Windows gives a lower one next to nothing while other programs keep every processor busy: a place took minutes
    // for seconds
    if (process.platform !== 'win32')
      try {
        os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
      } catch {
        /* it only runs less politely */
      }
    p.stdout.on('data', d => {
      for (const l of String(d).split('\n')) if (l.startsWith('say ')) tell(l.slice(4));
    });
    p.stderr.on('data', d => {
      err = (err + d).slice(-4000);
    });
    p.on('error', no);
    p.on('exit', () => jobs.delete(p));
    p.on('exit', code =>
      code
        ? no(
            Error(
              `${label} failed. ${
                err
                  .trim()
                  .split('\n')
                  .filter(l => /Error|error/.test(l))[0] ||
                err.trim().split('\n').at(-1) ||
                'exit ' + code
              }`,
            ),
          )
        : yes(),
    );
  });
const read = f => {
  try {
    return fs.readFileSync(f, 'utf8');
  } catch {
    return null;
  }
};
// busy: [region, place, what it is doing], the one begun first in front. A drawing takes up to 400 MB
const busy = [],
  MANY = os.availableParallelism() >= 6 && os.totalmem() > 7e9 ? 2 : 1;
// What there is of each region: its world, and its places as they are drawn up. The first is made at once, and any
// other when somebody asks for it. Whoever was asked for last is served first.
// world/bake.mjs says which file a place is in, and whether it is still right for this region and these kits
let baker = null;
const regions = new Map(),
  asked = [];
class Region {
  constructor(id) {
    this.id = id;
    this.name = nameOf(SEED, id);
    this.state = { world: 'waiting', places: {}, say: '', failed: null };
    this.wanted = []; // places somebody is waiting for
    this.text = this.world = this.far = null;
  }
  // The region is made again when the code that makes it has changed
  async make() {
    const { state, name, id } = this,
      file = path.join(OUT, `world-${name}.json`);
    try {
      if (!fs.existsSync(file) || (!KEEP && read(path.join(OUT, `world-${name}.code`)) !== stamp(id))) {
        state.world = 'making';
        state.say = 'Surveying the region: roads, plots and the first buildings';
        console.log(state.say);
        await run([PREPARE, 'world', String(SEED), id], 'Making the region', t => {
          state.say = t;
        });
      }
      this.text = fs.readFileSync(file, 'utf8');
      this.world = JSON.parse(this.text);
      baker ??= { ...(await import('../world/bake.mjs')), ...(await import('../world/far.mjs')) };
      state.world = 'ready';
      for (const place in this.world.places) state.places[place] = 'waiting';
      drawUp();
    } catch (e) {
      state.world = 'failed';
      state.failed = e.message;
      console.error(e.message);
    }
  }
  known(place) {
    try {
      const f = this.file(place);
      return (
        fs.existsSync(f) &&
        (KEEP || JSON.parse(fs.readFileSync(f + '.json', 'utf8')).key === baker.keyOf(this.world, place))
      );
    } catch {
      return false;
    }
  }
  file(place) {
    return baker.fileFor(this.name, place);
  }
  want(place) {
    this.wanted.unshift(place);
    drawUp();
  }
  next() {
    const { places } = this.state;
    for (const id in places) if (places[id] === 'waiting' && this.known(id)) places[id] = 'ready';
    return [...this.wanted, ...Object.keys(places)].find(id => places[id] === 'waiting');
  }
  draw(place) {
    const { state } = this,
      { name } = this.world.places[place],
      job = [this, place, `Drawing up ${name}`],
      t = Date.now(),
      tell = s => {
        job[2] = s;
        const mine = busy.filter(j => j[0] === this);
        state.say = (mine.find(j => j[1] === this.wanted[0]) || mine[0] || job)[2];
      };
    state.places[place] = 'making';
    busy.push(job);
    tell(job[2]);
    console.log(job[2]);
    run([PREPARE, 'place', String(SEED), this.id, place], job[2], tell)
      .then(
        () => {
          state.places[place] = fs.existsSync(this.file(place)) ? 'ready' : 'failed: nothing was written';
          console.log(`  ${name} is ready (${((Date.now() - t) / 1000).toFixed(0)} s)`);
        },
        e => {
          state.places[place] = 'failed: ' + e.message;
          console.error('  ' + e.message);
        },
      )
      .then(() => {
        busy.splice(busy.indexOf(job), 1);
        drawUp();
      });
  }
  // The light models of all that is seen from afar, when nothing else is left to draw. The page does without them, only
  // its worker is busy for ten seconds more at every start.
  farModels() {
    if (this.far) return;
    this.far = 'looking';
    const f = baker.farFile(this.name);
    try {
      if (fs.existsSync(f) && (KEEP || baker.farKeyIn(f) === baker.farKey(this.world))) {
        this.far = 'ready';
        return;
      }
    } catch {}
    if (KEEP) {
      this.far = 'none';
      return;
    }
    run([PREPARE, 'far', String(SEED), this.id], 'Drawing up what is seen from afar', () => {}).then(
      () => {
        this.far = 'ready';
      },
      e => {
        this.far = 'none';
        console.error('  ' + e.message);
      },
    );
  }
}
// The region an address asks for, and the first if it names none. null: there is no such region
function regionOf(u) {
  const id = u.searchParams.get('region') ?? FIRST;
  if (!G.regions[id]) return null;
  let r = regions.get(id);
  if (!r) {
    regions.set(id, (r = new Region(id)));
    asked.unshift(r);
    r.make();
  } else if (asked[0] !== r) asked.unshift(...asked.splice(asked.indexOf(r), 1));
  return r;
}
function drawUp() {
  const ready = asked.filter(r => r.state.world === 'ready');
  while (busy.length < MANY) {
    const r = ready.find(r => r.next());
    if (!r) break;
    r.draw(r.next());
  }
  if (!busy.length) for (const r of ready) r.farModels();
}

// ---- Answers
// -----------------------------------------------------------------------------------------------------------------
const say = (r, code, text, type = 'text/plain; charset=utf-8') => {
  // A picture stays what it is, and a sheet with it is drawn again and again
  r.writeHead(code, { 'content-type': type, 'cache-control': type.startsWith('image/') ? 'max-age=600' : 'no-store' });
  r.end(text);
};
const body = (q, most = 64e6) =>
  new Promise((yes, no) => {
    const c = [];
    let n = 0;
    q.on('data', d => {
      n += d.length;
      if (n > most) {
        no(Error('too big'));
        q.destroy();
      } else c.push(d);
    });
    q.on('end', () => yes(Buffer.concat(c)));
    q.on('error', no);
  });
const saveName = s =>
  String(s || '')
    .replace(/[^\p{L}\p{N} ,.'-]/gu, '')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 60);

async function answer(q, r) {
  const u = new URL(q.url, 'http://x'),
    p = decodeURIComponent(u.pathname);
  // Only this machine, and only our own page: another site open in the browser can't reach in.
  const host = (q.headers.host || '').replace(/:\d+$/, '');
  if (!['127.0.0.1', 'localhost'].includes(host)) return say(r, 403, 'not here');
  if (q.method !== 'GET' && q.headers['x-anothersim'] !== '1') return say(r, 403, 'not from here');
  if (p === '/') {
    r.writeHead(302, { location: '/experiments/prototype/page/index.html' + (q.url.match(/\?.*/)?.[0] || '') });
    return r.end();
  }
  // What follows is asked of a region: ?region=<id>, or the first. Another than that is made when it is first asked for
  const at = ['/state', '/world', '/far'].includes(p) || /^\/(want|bake)\//.test(p) ? regionOf(u) : null;
  if (!at && /^\/(state|world|far|want\/.*|bake\/.*)$/.test(p)) return say(r, 404, 'There is no such region');
  const state = at?.state;
  if (p === '/state')
    return say(
      r,
      200,
      JSON.stringify({ ...state, seed: SEED, pid: process.pid, kept: KEPT, command: own.command(port) }),
      TYPES['.json'],
    );
  if (p === '/world')
    return at.text
      ? say(r, 200, at.text, TYPES['.json'])
      : say(r, state.failed ? 500 : 503, state.failed || state.say || 'The region is still being made');
  if (p === '/stop' && q.method === 'POST') {
    say(r, 200, '{}', TYPES['.json']);
    own.ended('--stop');
    return setTimeout(() => process.exit(0), 80);
  }
  // What can be played with (start/shelf.mjs), and the files of a mod
  if (p === '/packs') {
    if (q.method !== 'PUT') return say(r, 200, JSON.stringify(MODS.list()), TYPES['.json']);
    const { on } = JSON.parse(await body(q));
    return say(r, 200, JSON.stringify(MODS.choose(on)), TYPES['.json']);
  }
  if (p.startsWith('/mods/') && q.method === 'GET') {
    const f = MODS.file(p.slice(6));
    return f ? say(r, 200, f.text, f.type) : say(r, 404, 'There is no such file in a mod');
  }
  if (p === '/layers') {
    const d = path.join(HERE, 'layers');
    return fs.existsSync(d)
      ? say(
          r,
          200,
          JSON.stringify(
            fs
              .readdirSync(d)
              .filter(f => f.endsWith('.mjs') && f !== 'index.mjs')
              .sort(),
          ),
          TYPES['.json'],
        )
      : say(r, 404, 'no layers');
  }
  // What the browser shows in place of its own error when this server is gone: a page kept by a service worker
  // (start/away.mjs)
  if (p === '/away')
    return say(
      r,
      200,
      fs
        .readFileSync(path.join(HERE, 'start', 'away.html'), 'utf8')
        .replace('{command}', () => own.command(port).replace(/&/g, '&amp;').replace(/</g, '&lt;')),
      TYPES['.html'],
    );
  if (p === '/away.js') {
    r.writeHead(200, { 'content-type': TYPES['.js'], 'cache-control': 'no-store' });
    return r.end(fs.readFileSync(path.join(HERE, 'start', 'away.mjs')));
  } // from the root, or it would not be asked about /
  if (p.startsWith('/want/')) {
    const id = p.slice(6);
    if (!at.world && /^[a-z]{1,20}$/.test(id)) at.wanted.unshift(id);
    if (state.places[id] === 'waiting') at.want(id);
    return say(r, 200, state.places[id] || 'no such place');
  } // draw this one next
  if (p.startsWith('/bake/')) {
    const id = p.slice(6);
    if (!(id in state.places)) return say(r, 404, `there is no place called ${id}`);
    if (state.places[id] === 'waiting') {
      if (!at.known(id)) at.want(id);
      else state.places[id] = 'ready';
    }
    if (state.places[id] !== 'ready')
      return say(
        r,
        state.places[id].startsWith('failed') ? 500 : 503,
        state.places[id].startsWith('failed') ? state.places[id].slice(8) : state.say,
      );
    const f = at.file(id);
    r.writeHead(200, {
      'content-type': 'application/octet-stream',
      'content-length': fs.statSync(f).size,
      'cache-control': 'no-store',
    });
    return fs
      .createReadStream(f)
      .on('error', () => r.destroy())
      .pipe(r);
  }
  if (p === '/far') {
    const f = at.far === 'ready' && baker.farFile(at.name);
    if (!f || !fs.existsSync(f)) return say(r, 404, 'not made');
    r.writeHead(200, {
      'content-type': 'application/octet-stream',
      'content-length': fs.statSync(f).size,
      'cache-control': 'no-store',
    });
    return fs
      .createReadStream(f)
      .on('error', () => r.destroy())
      .pipe(r);
  }
  // Saved games: the world as plain JSON, one file each in saves/.
  if (p === '/saves') {
    fs.mkdirSync(SAVES, { recursive: true });
    return say(
      r,
      200,
      JSON.stringify(
        fs
          .readdirSync(SAVES)
          .filter(f => f.endsWith('.json'))
          .map(f => ({
            name: f.slice(0, -5),
            at: fs.statSync(path.join(SAVES, f)).mtimeMs,
            t: month(path.join(SAVES, f)),
          }))
          .concat(self.list())
          .sort((a, b) => b.at - a.at),
      ),
      TYPES['.json'],
    );
  }
  if (p.startsWith('/self/')) {
    const key = p.slice(6),
      f = self.file(key);
    if (!f) return say(r, 400, 'no such round');
    if (q.method === 'PUT') {
      const b = await body(q);
      JSON.parse(b);
      self.put(key, b, +q.headers['x-at']);
      return say(r, 200, key);
    }
    return fs.existsSync(f)
      ? say(r, 200, fs.readFileSync(f), TYPES['.json'])
      : say(r, 404, 'There is no such saved game');
  }
  if (p.startsWith('/saves/')) {
    const name = saveName(p.slice(7));
    if (!name) return say(r, 400, 'A saved game needs a name');
    const f = path.join(SAVES, name + '.json');
    if (q.method === 'PUT') {
      const b = await body(q);
      JSON.parse(b);
      fs.mkdirSync(SAVES, { recursive: true });
      fs.writeFileSync(f + '.new', b);
      fs.renameSync(f + '.new', f);
      return say(r, 200, name);
    }
    if (!fs.existsSync(f)) {
      const s = q.method === 'GET' && self.named(p.slice(7));
      return s ? say(r, 200, fs.readFileSync(s), TYPES['.json']) : say(r, 404, 'There is no such saved game');
    }
    if (q.method === 'DELETE') {
      fs.rmSync(f);
      return say(r, 200, 'gone');
    }
    return say(r, 200, fs.readFileSync(f), TYPES['.json']);
  }
  if (q.method !== 'GET') return say(r, 405, 'no');
  const f = path.join(ROOT, p),
    type = TYPES[path.extname(f)];
  if (!type || !OPEN.some(d => f.startsWith(d + path.sep)) || !fs.existsSync(f)) return say(r, 404, 'nothing there');
  // A few shared modules open files when they run in Node. In a browser those parts are never called, so the import is
  // all that has to go.
  if (f.endsWith('.mjs'))
    return say(
      r,
      200,
      fs
        .readFileSync(f, 'utf8')
        .replace(/import\s+(\*\s+as\s+)?([\w$]+|\{[^}]*\})\s+from\s+'node:[^']+';?/g, (_, all, name) =>
          name[0] === '{' ? `const ${name.replace(/\s+as\s+/g, ': ')} = {};` : `const ${name} = null;`,
        ),
      type,
    );
  say(r, 200, fs.readFileSync(f), type);
}

const srv = http.createServer((q, r) =>
  answer(q, r).catch(e => {
    if (!r.headersSent) say(r, 500, e.message);
    else r.destroy();
  }),
);
let port = PORT;
srv.on('error', e => {
  if (e.code !== 'EADDRINUSE') throw e;
  if (port - PORT > 20) {
    console.error(`Ports ${PORT} to ${port} are all in use. Try --port 8000`);
    process.exit(1);
  }
  srv.listen(++port, '127.0.0.1');
});
srv.on('listening', () => {
  own.listening(port);
  if (!process.argv.includes('--staying'))
    console.log(`AnotherSim is at http://127.0.0.1:${port}/   (Ctrl+C stops it)`);
  regionOf(new URL('http://x/'));
});
srv.listen(port, '127.0.0.1');
