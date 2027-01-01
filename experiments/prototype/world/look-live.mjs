// Real pictures of a baked place, through view/ in Chrome. Always through the queue:
//   node experiments/prototype/gpu.mjs node experiments/prototype/world/look-live.mjs holm [seed] [x,y,ppm,turn[,name]]
//   ...      x and y are region metres; leave the shots out for one of the whole place and one of its middle
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { drive } from '../page/drive.mjs';
import { fileFor } from './bake.mjs';
import { load } from './make.mjs';
const [id = 'holm', ...rest] = process.argv.slice(2),
  seed = /^\d+$/.test(rest[0] || '') ? +rest.shift() : 1,
  w = await load(seed),
  P = w.places[id],
  ROOT = path.join(import.meta.dirname, '..', '..', '..'),
  C = P.centre || [P.at[0] + P.W / 2, P.at[1] + P.D / 2];
const shots = rest.length
  ? rest.map((s, i) => {
      const [x, y, ppm = 5, turn = 0, name] = s.split(',');
      return { x: +x, y: +y, ppm: +ppm, turn: +turn, name: name || String(i) };
    })
  : [
      { x: P.at[0] + P.W / 2, y: P.at[1] + P.D / 2, ppm: 1.5, turn: 0, name: 'all' },
      { x: C[0], y: C[1], ppm: 6, turn: 0, name: 'middle' },
    ];
const srv = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  const send = (type, b) => {
    r.writeHead(200, { 'content-type': type, 'content-length': Buffer.byteLength(b) });
    r.end(b);
  };
  if (p === '/')
    return send(
      'text/html',
      `<body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas><script type=module>import { open } from '/experiments/prototype/view/index.mjs'; try { const w = await (await fetch('/world')).json(), v = window.v = await open(document.getElementById('c'), w); v.scale = 1; await v.show('${id}'); const go = () => { v.frame(); requestAnimationFrame(go); }; go(); window.ok = 1; } catch (e) { window.bad = String(e.stack || e); }</script>`,
    );
  if (p === '/world') return send('application/json', JSON.stringify(w));
  if (p.startsWith('/bake/')) {
    const f = fileFor(seed, path.basename(p));
    r.writeHead(200, { 'content-length': fs.statSync(f).size });
    return fs.createReadStream(f).pipe(r);
  }
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !/\.(mjs|json)$/.test(f) || !fs.existsSync(f)) {
    r.writeHead(404);
    return r.end();
  }
  if (f.endsWith('.json')) return send('application/json', fs.readFileSync(f));
  send(
    'text/javascript',
    fs
      .readFileSync(f, 'utf8')
      .replace(/import\s+(\*\s+as\s+)?([\w$]+|\{[^}]*\})\s+from\s+'node:[^']+';?/g, (_, all, name) =>
        name[0] === '{' ? `const ${name.replace(/\s+as\s+/g, ': ')} = {};` : `const ${name} = null;`,
      ),
  );
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const d = await drive(`http://127.0.0.1:${srv.address().port}/`, { w: 1440, h: 860, limit: 170 });
try {
  await d.until(() => window.ok || window.bad, 150000);
  const bad = await d.run(() => window.bad);
  if (bad) throw Error(bad);
  for (const s of shots) {
    await d.run(s => {
      v.look(s);
      window.n0 = v.stats.frame;
      window.t0 = performance.now();
    }, s);
    await d.until(() => performance.now() - window.t0 > 1500 && !v.busy && v.stats.frame - window.n0 > 40, 40000);
    await d.nap(700);
    console.log(await d.shot(`live-${id}-${s.name}`));
  }
  console.log(JSON.stringify(await d.run(() => ({ ...v.stats, name: v.gpu.name }))));
} finally {
  await d.close();
  srv.close();
  srv.closeAllConnections();
}
process.exit(0);
