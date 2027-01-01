// Pictures of streets, yards, fields and what stands on them, through the slow tracer and the live renderer.   node
// look-land.mjs <scene> [cpu|gpu|both] [zoom] [month] [w h] [cx cy] [scale]
// Scenes are in look-scenes.mjs. Anything with gpu must go through the queue:   node experiments/prototype/gpu.mjs node
// experiments/prototype/kits/look-land.mjs streets gpu
// node look-land.mjs same <pack.bin>   draws an old pack with the three shared files as they were (out/land-before) and
// as they are, and counts pixels that differ.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { png } from '../../buildings/image.mjs';
import { camera, dot } from '../../buildings/camera.mjs';
import { packGround } from '../../buildings/ground-gl.mjs';
import { packMesh } from '../../buildings/gpu-worker.mjs';
import { Scene } from '../../buildings/core.mjs';
import { planner } from '../../buildings/land.mjs';
const here = import.meta.dirname,
  OUT = path.join(here, '..', 'out'),
  ROOT = path.join(here, '..', '..');
fs.mkdirSync(OUT, { recursive: true });
export const viewAt = (cam, [x, y, z], w, h) => {
  const u = dot([x, y, z], cam.right),
    v = dot([x, y, z], cam.up);
  return { u0: u - w / 2 / cam.ppm, v1: v + h / 2 / cam.ppm, w, h };
};

// The planner's own tracer, with the two lines from README.md if land.mjs has not taken them yet.
let kept;
export const tracer = () =>
  (kept ||= (async () => {
    await planner();
    const from = path.join(ROOT, 'buildings', 'out'),
      read = f => fs.readFileSync(path.join(from, f), 'utf8'),
      once = (t, a, b) => {
        if (t.split(a).length !== 2) throw Error('not found: ' + a);
        return t.replace(a, () => b);
      };
    let c = read('cover-copy.mjs');
    if (!c.includes('period(g, C')) {
      c = once(
        c,
        '    if (C < 0) { const surf',
        '    if (period(g, C, W, P, ci, wi, pi, cl_, ct, wl, wt, pl, pt, x, y, rag, n, O, A)) return;\n    if (C < 0) { const surf',
      );
      c = once(c, '    wilds(x, y, pz, n, bd,', '    if (field(g, x, y, bd, A)) return;\n    wilds(x, y, pz, n, bd,');
      c = `import { period, field } from '${pathToFileURL(path.join(ROOT, 'buildings', 'shade.mjs'))}';\n` + c;
    }
    const save = (f, t) => {
      const p = path.join(OUT, f);
      fs.writeFileSync(p + process.pid, t);
      fs.renameSync(p + process.pid, p);
      return pathToFileURL(p);
    };
    save('land-cover.mjs', c);
    return import(save('land-cast.mjs', once(read('cast-copy.mjs'), './cover-copy.mjs', './land-cover.mjs')));
  })());
export async function cpu(T, cam, view, o = {}) {
  const C = await tracer();
  return C.render({ pack: C.pack(T.models, T.copies), ground: T.ground }, view, cam, { ss: 3, ...o });
}

// One file for the live renderer. T: { models, copies, ground, mid }, model 0 being the ground.
export function pack(T, cam, view, zoom, turn) {
  const parts = [];
  let size = 0;
  const blob = a => {
      const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength),
        o = size,
        pad = (4 - (b.length % 4)) % 4;
      parts.push(b, Buffer.alloc(pad));
      size += b.length + pad;
      return [o, b.length];
    },
    mesh = s => {
      const p = packMesh(s);
      return { n: p.n, lo: p.lo, hi: p.hi, buf: blob(new Uint8Array(p.buf)), mats: blob(p.mats) };
    };
  const at = new Map();
  for (const [m, ...p] of T.copies) if (m) (at.get(m) || at.set(m, []).get(m)).push(p[0], p[1], p[2], p[3] || 1e-6);
  const plants = [...at]
    .filter(([m]) => T.models[m].n)
    .map(([m, L]) => {
      const q = mesh(T.models[m]);
      return { ...q, low: q, at: blob(new Float32Array(L)) };
    });
  const { F, U, M, ...rest } = packGround(T.ground),
    head = Buffer.from(
      JSON.stringify({
        zoom,
        turn,
        view,
        area: [0, 0, 1, 1],
        mid: T.mid,
        plants,
        buildings: [],
        ground: { ...rest, F: blob(F), U: blob(U), M: blob(M) },
        events: [],
      }),
    ),
    len = Buffer.alloc(4);
  len.writeUInt32LE(head.length);
  return Buffer.concat([len, head, Buffer.alloc((4 - (head.length % 4)) % 4), ...parts]);
}
// packSnorm2x16 answers nonsense through Chrome's Metal path on this Mac, so every wall there counts as a floor. Until
// orbit-shaders.mjs packs normals by hand, the pictures from here do. ASIS=1 leaves it out.
const HANDPACK =
  '(uint(int(round(clamp(h.x, -1., 1.) * 32767.)) & 65535) | uint(int(round(clamp(h.y, -1., 1.) * 32767.)) & 65535) << 16)';
// Draw packs in Chrome with the repository's own live renderer. jobs: [{ name, pack: Buffer, zoom, turn, w, h, scale,
// old, time, checks }]
export async function gpu(jobs, limit = 150) {
  const chrome = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(p => p && fs.existsSync(p));
  if (!chrome) throw Error('Set CHROME to your browser');
  const got = {};
  let done;
  const end = new Promise(r => (done = r)),
    body = q =>
      new Promise(r => {
        const c = [];
        q.on('data', d => c.push(d));
        q.on('end', () => r(Buffer.concat(c)));
      });
  const srv = http
    .createServer(async (q, r) => {
      const u = new URL(q.url, 'http://x'),
        n = u.searchParams.get('name');
      if (q.method === 'POST') {
        const b = await body(q);
        if (u.pathname === '/save')
          got[n] = { w: +u.searchParams.get('w'), h: +u.searchParams.get('h'), data: new Uint8Array(b) };
        r.end();
        if (u.pathname === '/done') done(JSON.parse(b));
        return;
      }
      if (u.pathname === '/') {
        r.setHeader('content-type', 'text/html');
        return r.end(
          '<script>onerror=(m,f,l)=>fetch("/done",{method:"POST",body:JSON.stringify({error:m+" "+f+":"+l})})</script><script type=module src=/prototype/kits/look-page.mjs></script>',
        );
      }
      if (u.pathname === '/jobs') return r.end(JSON.stringify(jobs.map(({ pack, ...j }) => j)));
      if (u.pathname.startsWith('/pack/')) return r.end(jobs[+u.pathname.slice(6)].pack);
      let p = u.pathname.slice(1);
      const base = path.basename(p);
      if (p.startsWith('old/')) {
        const dir = `prototype/out/${process.env.OLD || 'land-before'}/`;
        p = fs.existsSync(path.join(ROOT, dir + base)) ? dir + base : p.slice(4);
      }
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT) || !/\.(mjs|json)$/.test(f) || !fs.existsSync(f)) {
        r.statusCode = 404;
        return r.end();
      }
      r.setHeader('content-type', f.endsWith('json') ? 'application/json' : 'text/javascript');
      r.end(
        base === 'orbit-shaders.mjs' && !process.env.ASIS
          ? fs.readFileSync(f, 'utf8').replace('packSnorm2x16(h), seed', () => HANDPACK + ', seed')
          : fs.readFileSync(f),
      );
    })
    .listen(0, '127.0.0.1');
  await new Promise(r => srv.on('listening', r));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land-')),
    p = spawn(
      chrome,
      [
        '--headless=new',
        '--no-first-run',
        '--ignore-gpu-blocklist',
        `--user-data-dir=${tmp}`,
        `http://127.0.0.1:${srv.address().port}/`,
      ],
      { stdio: 'ignore' },
    ),
    kill = setTimeout(() => done({ error: 'timed out' }), limit * 1000),
    res = await end;
  clearTimeout(kill);
  p.kill();
  srv.close();
  srv.closeAllConnections();
  setTimeout(() => fs.rm(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }, () => {}), 500);
  if (res.error) throw Error(res.error);
  return { got, ...res };
}
const solid = i => {
  const d = new Uint8Array(i.data.length);
  for (let k = 0; k < d.length; k += 4) {
    const a = i.data[k + 3] / 255;
    for (let c = 0; c < 3; c++) d[k + c] = i.data[k + c] * a + [58, 62, 54][c] * (1 - a);
    d[k + 3] = 255;
  }
  return { ...i, data: d };
};
export const apart = (a, b) => {
  let e = 0,
    off = 0,
    worst = 0;
  const n = a.data.length / 4;
  for (let i = 0; i < a.data.length; i += 4) {
    let m = 0;
    for (let k = 0; k < 3; k++) {
      const d = Math.abs(a.data[i + k] - b.data[i + k]);
      e += d;
      m = Math.max(m, d);
    }
    worst = Math.max(worst, m);
    if (m > 2) off++;
  }
  return { mean: +(e / n / 3).toFixed(4), worst, offByOver2: off, of: n };
};

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [scene, how = 'cpu', zoom = 5, month = 2, w = 1280, h = 760, cx, cy, scale = 1] = process.argv.slice(2),
    z = +zoom;
  if (scene === 'same') {
    const b = fs.readFileSync(how),
      D = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))),
      job = { pack: b, zoom: D.zoom, turn: D.turn || 0, w: 1280, h: 720, scale: 1, time: 1 },
      r = await gpu([
        { ...job, name: 'was', old: 1 },
        { ...job, name: 'is' },
      ]);
    png(path.join(OUT, 'land-same-before.png'), solid(r.got.was));
    png(path.join(OUT, 'land-same-after.png'), solid(r.got.is));
    console.log(r.gpu, JSON.stringify({ ...apart(r.got.was, r.got.is), times: r.times }));
    process.exit(0);
  }
  const { SCENES } = await import('./look-scenes.mjs'),
    T = await SCENES[scene]({ month: +month, zoom: z }),
    cam = camera(0, z);
  cam.ppm *= +scale;
  const mid = cx === undefined || cx === '-' ? T.mid : [+cx, +cy];
  mid[2] = T.h(mid[0], mid[1]);
  T.mid = mid;
  const view = viewAt(cam, mid, +w, +h),
    tag = `land-${scene}-${z}${month != 2 ? '-m' + month : ''}${process.env.TAG || ''}`;
  let tris = 0;
  for (const c of T.copies) if (c[0]) tris += T.models[c[0]].n;
  console.log(scene, T.copies.length - 1, 'things,', tris, 'triangles');
  if (how !== 'gpu') {
    const r = await cpu(T, cam, view);
    png(path.join(OUT, tag + '-cpu.png'), r);
    console.log('traced', Math.round(r.ms), 'ms');
    T.r = r;
  }
  if (how !== 'cpu') {
    const r = await gpu([
      { name: 'a', pack: pack(T, cam, view, z, 0), zoom: z, turn: 0, w: +w, h: +h, scale: +scale, time: 1 },
    ]);
    png(path.join(OUT, tag + '-live.png'), solid(r.got.a));
    console.log(r.gpu, JSON.stringify(r.times), T.r ? JSON.stringify(apart(T.r, solid(r.got.a))) : '');
  }
  process.exit(0);
}
