// The live view without a graphics card or a browser: the real view/ code in Node, its real workers and its real
// reckoning of memory, over a WebGL that does nothing. For tests of what is loaded, queued and drawn, never of how it
// looks or how fast it is.
//   const { view, world, tick, faults } = await dry({ w, h, beat, slow, cap, rnd, open });   open: whatever else open()
//   in index.mjs should be told   needs out/world-1.json and the six drawings
// beat: milliseconds between frames. slow: up to so many ms more for every answer of a worker. fail: how often, 0 to 1,
// a worker fails to make a model. cap: megabytes the card may hold. rnd: a number from 0 to 1, so that a seed gives the
// same luck again.
import fs from 'node:fs';
import path from 'node:path';
import { Worker as Thread, isMainThread, workerData, parentPort } from 'node:worker_threads';
const OUT = path.join(import.meta.dirname, '..', 'out'),
  ROOT = path.join(import.meta.dirname, '..', '..', '..');

// What a page's server would answer.
globalThis.fetch = async u => {
  const p = String(u),
    f = p.startsWith('/bake/')
      ? path.join(OUT, `bake-1-${p.slice(6)}.bin`)
      : p === '/far'
        ? path.join(OUT, 'far-1.bin')
        : path.join(ROOT, p);
  if (!fs.existsSync(f)) return new Response('nothing there', { status: 404 });
  const b = fs.readFileSync(f);
  return new Response(b, { headers: { 'content-length': String(b.length) } });
};

if (!isMainThread && workerData?.dry) {
  // a worker as a browser has it
  globalThis.WorkerGlobalScope = class {};
  globalThis.self = globalThis;
  const heard = [];
  globalThis.onmessage = null;
  globalThis.addEventListener = (t, f) => {
    if (t === 'message') heard.push(f);
  };
  globalThis.postMessage = (m, move) => parentPort.postMessage(m, move);
  const early = [];
  let up = false;
  const tell = data => {
    for (const f of heard) f({ data });
    globalThis.onmessage?.({ data });
  };
  parentPort.on('message', m => {
    up ? tell(m) : early.push(m);
  });
  await import(workerData.dry);
  up = true;
  early.splice(0).forEach(tell);
}

export async function dry({
  w = 1920,
  h = 1200,
  beat = 16,
  slow = 0,
  cap = 1536,
  rnd = Math.random,
  late = 0,
  fail = 0,
  month = 10,
  baked,
  open: more = {},
} = {}) {
  const live = new Set();
  globalThis.Worker = class {
    // each answer comes in its turn, some of them late
    constructor(url) {
      this.t = new Thread(new URL(import.meta.url), { workerData: { dry: String(url) } });
      this.due = 0;
      live.add(this.t);
      this.t.on('message', data => {
        if (fail && data.r?.full === undefined && data.r?.block && rnd() < fail)
          data = { n: data.n, error: 'failed on purpose' };
        const n = performance.now();
        this.due = Math.max(this.due, n) + (slow ? rnd() * slow : 0);
        setTimeout(() => this.onmessage?.({ data }), this.due - n);
      });
      this.t.on('error', e => this.onerror?.(e));
    }
    postMessage(m, move) {
      this.t.postMessage(m, move);
    }
    terminate() {
      live.delete(this.t);
      this.t.terminate();
    }
  };
  globalThis.requestAnimationFrame = f => setTimeout(() => f(performance.now()), beat);
  globalThis.devicePixelRatio = 1;
  // WebGL that says yes to everything. Names are numbers of their own, for the code compares them.
  const names = new Map(),
    own = {
      getParameter: k => (k === names.get('FRAMEBUFFER_BINDING') ? null : 16384),
      getExtension: () => ({ COMPLETION_STATUS_KHR: 1, provokingVertexWEBGL() {} }),
      getSyncParameter: () => gl.SIGNALED,
      isContextLost: () => false,
      getError: () => 0,
      getProgramParameter: () => true,
      getShaderParameter: () => true,
      getContextAttributes: () => ({}),
      getUniformLocation: () => 1,
      readPixels() {},
    };
  const gl = new Proxy(own, {
    get(o, k) {
      if (k in o || typeof k !== 'string') return o[k];
      if (/^[A-Z]/.test(k)) {
        if (!names.has(k)) names.set(k, 5000 + names.size);
        return names.get(k);
      }
      return (o[k] = /^(create|fence)/.test(k) ? () => ({}) : () => {});
    },
  });
  const canvas = {
    width: w,
    height: h,
    getContext: () => gl,
    addEventListener() {},
    getBoundingClientRect: () => ({ width: w, height: h, left: 0, top: 0 }),
  };
  const { LiveGpu } = await import('./gl.mjs'),
    any = new Proxy({}, { get: (o, k) => (o[k] ||= { l: 1, t: 0 }) });
  LiveGpu.prototype.later = () => ({ u: any, uniforms: [] });
  LiveGpu.prototype.pending = () => 0;
  LiveGpu.prototype.use = () => {};
  const { open, mark } = await import('./index.mjs'),
    sim = await import('../sim/index.mjs'),
    make = () => JSON.parse(fs.readFileSync(path.join(OUT, 'world-1.json'), 'utf8')),
    world = make(),
    faults = [];
  baked ??= new Map(Object.values(world.buildings).map(b => [b.id, mark(b)]));
  sim.start(world);
  while (world.t < month) sim.month(world, {});
  const view = await open(canvas, world, {
      ...more,
      baked,
      tell: m => {
        if (m.problem) faults.push(m.problem);
      },
    }),
    g = view.gpu;
  if (cap < 1536)
    Object.defineProperty(g, 'available', {
      get() {
        return cap * 1048576 - this.bytes;
      },
    });
  if (late) {
    const was = Object.getOwnPropertyDescriptor(LiveGpu.prototype, 'behind').get;
    Object.defineProperty(g, 'behind', {
      get() {
        return was.call(this) || rnd() < late;
      },
    });
  }
  return {
    view,
    world,
    sim,
    mark,
    faults,
    make,
    close: () => {
      view.close();
      for (const t of live) t.terminate();
    },
    tick: () => new Promise(requestAnimationFrame),
  };
}
