// Opens a page that can import anything in this checkout and write pictures to out/portraits.
//   import { open } from './page.mjs';   const p = await open();   await p.run(f, ...args);   await p.close();
// In the page: save(name, canvas | blob | text) writes out/portraits/<name>, load(path) gives a picture from there.
// The port is a free one, so a game that is running is left alone.
import http from 'node:http';
import { createReadStream } from 'node:fs';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { drive } from '../../prototype/page/drive.mjs';

export const ROOT = path.resolve(import.meta.dirname, '../../..');
export const OUT = path.join(ROOT, 'experiments/prototype/out/portraits');
const KIND = {
  '.mjs': 'text/javascript',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.css': 'text/css',
};
const inside = (dir, name) => {
  const f = path.resolve(dir, '.' + path.posix.normalize('/' + name));
  return f.startsWith(dir + path.sep) ? f : null;
};
export async function serve() {
  const s = http.createServer(async (q, a) => {
    try {
      const u = new URL(q.url, 'http://x'),
        name = decodeURIComponent(u.pathname);
      if (q.method === 'POST' && name.startsWith('/save/')) {
        const f = inside(OUT, name.slice(6));
        if (!f) throw 0;
        const parts = [];
        for await (const c of q) parts.push(c);
        await mkdir(path.dirname(f), { recursive: true });
        await writeFile(f, Buffer.concat(parts));
        return a.writeHead(204).end();
      }
      if (name === '/blank') {
        a.writeHead(200, { 'content-type': KIND['.html'] });
        return a.end('<!doctype html><meta charset="utf-8"><body style="margin:0">');
      }
      const f = inside(ROOT, name);
      if (!f || !(await stat(f)).isFile()) throw 0;
      a.writeHead(200, { 'content-type': KIND[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      createReadStream(f).pipe(a);
    } catch {
      a.writeHead(404).end();
    }
  });
  await new Promise((f) => s.listen(0, '127.0.0.1', f));
  return { url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() };
}
export async function open({ at = '/blank', gpu = false, ...o } = {}) {
  const s = await serve();
  // Without gpu everything is done by the processor, and the queue for the graphics card needn't be asked
  const p = await drive(s.url + at, { limit: 1500, plain: !gpu, flags: gpu ? [] : ['--disable-gpu'], ...o });
  await p.run(async () => {
    window.OUTDIR = '/experiments/prototype/out/portraits/';
    window.save = async (name, x) => {
      const body = x instanceof HTMLCanvasElement ? await new Promise((f) => x.toBlob(f, 'image/png')) : x;
      const r = await fetch('/save/' + name, { method: 'POST', body });
      if (!r.ok) throw Error('not saved: ' + name);
    };
    window.load = async (name) => {
      const i = new Image();
      i.src = name.startsWith('/') ? name : OUTDIR + name;
      await i.decode();
      return i;
    };
  });
  const close = p.close;
  return { ...p, url: s.url, close: async () => (await close(), s.close()) };
}
