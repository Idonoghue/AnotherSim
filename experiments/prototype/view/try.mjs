// Tries the view on its own, on an old pack, before there are real bakes.   node ../gpu.mjs node try.mjs [w h]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { drive } from '../page/drive.mjs';
const ROOT = path.join(import.meta.dirname, '..', '..', '..'),
  [w = 1280, h = 720] = process.argv.slice(2).map(Number),
  PACK = path.join(import.meta.dirname, '..', 'out', 'land-base.bin');
const srv = http
  .createServer((q, r) => {
    const p = new URL(q.url, 'http://x').pathname;
    if (p === '/') {
      r.setHeader('content-type', 'text/html');
      return r.end(
        '<!doctype html><style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas id=c></canvas><script type=module src=/experiments/prototype/view/try-page.mjs></script>',
      );
    }
    if (p === '/bake/try') {
      r.setHeader('content-length', fs.statSync(PACK).size);
      return fs.createReadStream(PACK).pipe(r);
    }
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !/\.(mjs|json)$/.test(f) || !fs.existsSync(f)) {
      r.statusCode = 404;
      return r.end();
    }
    r.setHeader('content-type', f.endsWith('json') ? 'application/json' : 'text/javascript');
    r.end(fs.readFileSync(f, 'utf8').replace(/import\s+([\w$]+)\s+from\s+'node:[^']+';?/g, 'const $1 = null;'));
  })
  .listen(0, '127.0.0.1');
await new Promise(r => srv.on('listening', r));
const d = await drive(`http://127.0.0.1:${srv.address().port}/`, { w, h });
try {
  await d.until(() => window.ready || window.failed, 90000);
  const bad = await d.run('window.failed');
  if (bad) throw Error(bad);
  await d.nap(1500);
  await d.shot('view-try-1');
  console.log(JSON.stringify(await d.run('window.report()')));
  await d.run('view.look({ ppm: 12 })');
  await d.nap(2500);
  await d.shot('view-try-2');
  await d.run('view.look({ ppm: 3, turn: 1.3 })');
  await d.nap(2500);
  await d.shot('view-try-3');
  await d.run('view.look({ ppm: 5, turn: 0 })');
  await d.nap(1500);
  console.log(JSON.stringify(await d.run('window.edit()')));
  await d.nap(1500);
  await d.shot('view-try-4');
  console.log(JSON.stringify(await d.run('window.report()')));
} catch (e) {
  console.error(e.message);
}
await d.close();
srv.close();
process.exit(0);
