// The live view without a graphics card or a browser: the real view/ code in Node, its real workers and its real
// reckoning of memory, over a WebGL that does nothing. For tests of what is loaded, queued and drawn, never of how it
// looks or how fast it is.
//   const { view, world, tick, faults } = await dry({ w, h, beat, slow, cap, rnd, open });   open: whatever else open()
//   in index.mjs should be told   needs out/world-1.json and the six drawings
// beat: milliseconds between frames. slow: up to so many ms more for every answer of a worker. fail: how often, 0 to 1,
// a worker fails to make a model. cap: megabytes the card may hold. rnd: a number from 0 to 1, so that a seed gives the
// same luck again.
// The time in here is not the machine's. It stands still while anybody works, the workers too, and goes on to whatever
// is due next once all is done: so a busy machine changes nothing, a seed gives the same journey every time, and
// nobody waits for a clock. A look at the watch costs `look` ms (0.05 plays a quiet machine, 0.2 one that has a quarter
// of its strength to spare), or work that is done a slice at a time would never see its
// slice end; an answer of a worker costs WORK, and what `slow` adds.
import '../packs/base-1904/index.mjs';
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

const WORK = 12;
function clock(LOOK) {
  const soon = setImmediate,
    later = setTimeout,
    due = [];
  let now = 1000,
    next = 0,
    on = true;
  const C = { waiting: 0, arrived: [], answered: () => {} };
  globalThis.performance.now = () => (now += LOOK);
  globalThis.setTimeout = (f, ms = 0, ...a) => {
    const t = { at: now + Math.max(0, +ms || 0), n: next++, f, a, unref() {} };
    due.push(t);
    return t;
  };
  globalThis.clearTimeout = t => {
    const i = due.indexOf(t);
    if (i >= 0) due.splice(i, 1);
  };
  (async () => {
    while (on) {
      // whatever is ready by itself, and whoever is at work, first
      for (;;) {
        for (let i = 0; i < 4; i++) await new Promise(yes => soon(yes));
        if (!on || C.waiting < 1) break;
        await new Promise(yes => (C.wake = yes));
      }
      // in an order of their own, whichever thread was quicker today
      for (const q of C.arrived.splice(0).sort((a, b) => a.who - b.who || a.n - b.n)) C.answered(q);
      if (!due.length) {
        await new Promise(yes => later(yes, 1));
        continue;
      }
      let k = 0;
      for (let i = 1; i < due.length; i++)
        if (due[i].at < due[k].at || (due[i].at === due[k].at && due[i].n < due[k].n)) k = i;
      const [t] = due.splice(k, 1);
      now = Math.max(now, t.at);
      t.f(...t.a);
    }
  })();
  C.stop = () => {
    on = false;
    C.wake?.();
  };
  return C;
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
  look = 0.05,
} = {}) {
  const live = new Set(),
    C = clock(look);
  let hired = 0,
    heard = 0;
  globalThis.Worker = class {
    // each answer comes in its turn, some of them late
    constructor(url) {
      this.t = new Thread(new URL(import.meta.url), { workerData: { dry: String(url) } });
      this.due = 0;
      this.asked = new Set();
      const who = hired++;
      live.add(this.t);
      this.t.on('message', data => {
        C.arrived.push({ who, n: heard++, to: this, data });
        // The last word on a question: parts of an answer may come before it
        const q = data.n ?? 'the country';
        if (data.n === undefined ? data.done || data.error : data.part === undefined) this.done(q);
      });
      this.t.on('error', e => {
        for (const q of [...this.asked]) this.done(q);
        this.onerror?.(e);
      });
    }
    done(q) {
      if (!this.asked.delete(q)) return;
      C.waiting--;
      C.wake?.();
    }
    postMessage(m, move) {
      const q = m.n ?? (m.k ? null : 'the country'); // tools and ground are given, not asked
      if (q !== null && !this.asked.has(q)) {
        this.asked.add(q);
        C.waiting++;
      }
      this.t.postMessage(m, move);
    }
    terminate() {
      for (const q of [...this.asked]) this.done(q);
      live.delete(this.t);
      this.t.terminate();
    }
  };
  C.answered = ({ to, data }) => {
    if (fail && data.r?.full === undefined && data.r?.block && rnd() < fail)
      data = { n: data.n, error: 'failed on purpose' };
    const n = performance.now();
    to.due = Math.max(to.due, n) + WORK + (slow ? rnd() * slow : 0);
    setTimeout(() => to.onmessage?.({ data }), to.due - n);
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
      C.stop();
      for (const t of live) t.terminate();
    },
    tick: () => new Promise(requestAnimationFrame),
  };
}
