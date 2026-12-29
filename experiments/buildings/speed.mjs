// node speed.mjs <scene> [mode] Where a frame of a planned town goes, and whether a change made it faster.
//   profile   times each pass on the graphics card, over a whole turn of the camera
//   time      times variants in short alternating blocks, so slow drift hits all of them alike
//   pictures  draws variants at rest and mid-turn and says how far apart they are
//   path      frame times along the orbit for each variant
// VARIANTS is JSON: { "name": { "from": "new" or a commit, "o": { options of district() } } }.
// Default: the working files ("new") against the last commit ("old").
// Needs the packs that compare.mjs makes. Run one at a time: it times the graphics card.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const [scene = 'close', mode = 'time', ...rest] = process.argv.slice(2);
const variants = JSON.parse(process.env.VARIANTS || '{"old":{"from":"HEAD"},"new":{"from":"new"}}');
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && fs.existsSync(p));
if (!chrome) throw Error('Set CHROME to your browser');

// Each commit's files are served from a folder of their own: /<commit>/orbit-gl.mjs.
const past = new Map();
function source(from, file) {
  if (from === 'new') return fs.readFileSync(path.join(dir, file));
  if (from === 'kept') return fs.readFileSync(path.join(process.env.KEPT, file)); // an earlier copy in a folder of its own
  const key = from + '/' + file;
  if (!past.has(key)) past.set(key, execFileSync('git', ['show', `${from}:./${file}`], { cwd: dir, maxBuffer: 1e8 }));
  return past.get(key);
}
const body = q => new Promise(r => { const c = []; q.on('data', d => c.push(d)); q.on('end', () => r(Buffer.concat(c))); });
let done;
const finished = new Promise(r => done = r);
const server = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x');
  if (q.method === 'POST') {
    const b = await body(q);
    if (u.pathname === '/log') console.error(b.toString());
    if (u.pathname === '/file') fs.writeFileSync(path.join(dir, 'out', path.basename(u.searchParams.get('name'))), b);
    r.end();
    if (u.pathname === '/done') done(JSON.parse(b));
    return;
  }
  if (u.pathname === '/') { r.setHeader('content-type', 'text/html'); return r.end('<script type=module src=/new/speed-page.mjs></script>'); }
  if (u.pathname === '/land') return r.end(fs.readFileSync(path.join(dir, 'out', `compare-${scene}.bin`)));
  if (u.pathname === '/bounce') return r.end(fs.readFileSync(path.join(dir, 'bounce.json')));
  const [, from, file] = u.pathname.split('/');
  try {
    if (!file?.endsWith('.mjs')) throw 0;
    r.setHeader('content-type', 'text/javascript');
    r.end(source(from, path.basename(file)));
  } catch { r.statusCode = 404; r.end(); }
}).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r));
const profile = process.env.PROFILE || path.join(os.tmpdir(), 'anothersim-speed');
fs.mkdirSync(profile, { recursive: true });
const query = new URLSearchParams({ scene, mode, variants: JSON.stringify(variants), tag: process.env.TAG || '', crop: process.env.CROP || '', rounds: rest[0] || '' });
const browser = spawn(chrome, ['--headless=new', '--no-first-run', '--ignore-gpu-blocklist', `--user-data-dir=${profile}`,
  `http://127.0.0.1:${server.address().port}/?${query}`], { stdio: 'ignore' });
const kill = setTimeout(() => done({ error: 'timed out' }), +(process.env.LIMIT || 400) * 1000);
const result = await finished;
clearTimeout(kill);
browser.kill();
server.close();
server.closeAllConnections();
if (result.error) { console.error(result.error); process.exit(1); }
fs.writeFileSync(path.join(dir, 'out', `speed-${scene}-${mode}${process.env.TAG || ''}.json`), JSON.stringify(result));
for (let [title, table] of Object.entries(result.tables)) {
  if (mode === 'profile') { // passes down, variants across
    const names = Object.keys(table), rows = [...new Set(names.flatMap(n => Object.keys(table[n])))];
    table = Object.fromEntries(rows.filter(r => names.some(n => table[n][r])).map(r => [r, Object.fromEntries(names.map(n => [n, table[n][r]]))]));
  }
  console.log(`\n${scene}: ${title}`);
  console.table(table);
}
process.exit(0);
