// node --test compare-check.mjs. Is the comparison itself right? No graphics card needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, CLASSES, detail, difference, measure, offset, ssim } from './compare-metrics.mjs';
import { placed } from './orbit-town.mjs';
import { TYPES } from './glsl.mjs';
import { rng } from './core.mjs';

const W = 96, H = 64;
const paint = f => {
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data.set([...f(x, y), 255], (y * W + x) * 4);
  return { w: W, h: H, data };
};
const grey = v => [v, v, v];
const waves = (dx = 0, dy = 0) => paint((x, y) => grey(128 + 50 * Math.sin((x + dx) / 5) + 40 * Math.cos((y + dy) / 6)));

test('a picture has no difference from itself', () => {
  const m = measure(waves(), waves());
  assert.equal(m.mean, 0);
  assert.equal(m.off, 0);
  assert.equal(m.ssim, 1);
  assert.equal(m.detail, 1);
  assert.deepEqual(m.offset.map(Math.abs), [0, 0]);
});

test('brightness shift is signed and stays in its channel', () => {
  const d = difference(paint(() => [110, 100, 70]), paint(() => [100, 100, 100]));
  assert.deepEqual(d.bias, [10, 0, -30]);
  assert.equal(d.mean, 40 / 3);
  assert.equal(d.off, 1);
});

test('a view shifted by part of a pixel is noticed, in the right direction', () => {
  const [x, y] = offset(waves(.5, -.3), waves());
  assert(Math.abs(x + .5) < .03 && Math.abs(y - .3) < .03, `${x} ${y}`);
});

test('blur lowers detail and noise raises it, and both lower similarity', () => {
  const r = rng(5), noise = Array.from({ length: W * H }, () => r() * 60);
  const sharp = paint((x, y) => grey(80 + noise[y * W + x]));
  const at = (x, y) => noise[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
  const soft = paint((x, y) => grey(80 + (at(x, y) + at(x + 1, y) + at(x, y + 1) + at(x + 1, y + 1)) / 4));
  assert(detail(soft) < detail(sharp) * .6);
  assert(ssim(soft, sharp) < .9);
});

test('every pixel belongs to one class, and outlines reach one pixel further', () => {
  const id = t => TYPES.indexOf(t);
  const kinds = paint((x, y) => [x < 20 ? id('ground') : x < 40 ? id('leaf') : x < 60 ? id('glass') : id('brick'), x === 70 ? 255 : 0, 0]);
  const c = classify(kinds), count = CLASSES.map((_, i) => c.filter(v => v === i).length / H);
  assert.deepEqual(count, [3, 20, 20, 20, 33]);
  const p = measure(paint(x => grey(x === 70 ? 200 : 100)), paint(() => grey(100)), c).parts;
  assert.equal(p.ground.mean, 0);
  assert(p.outlines.mean > 30);
  assert(Math.abs(Object.values(p).reduce((n, v) => n + v.share, 0) - 1) < .01);
});

test('bounds of a turned plant hold every corner', () => {
  const m = { lo: [-1, -3, 0], hi: [2, 1, 5] };
  for (const a of [0, .7, 2, 4.1]) {
    const b = placed(m, [100, 200, 30, a]), c = Math.cos(a), s = Math.sin(a);
    for (const x of [-1, 2]) for (const y of [-3, 1]) {
      const X = 100 + c * x - s * y, Y = 200 + s * x + c * y;
      assert(X >= b.lo[0] - 1e-9 && X <= b.hi[0] + 1e-9 && Y >= b.lo[1] - 1e-9 && Y <= b.hi[1] + 1e-9);
    }
    assert.deepEqual([b.lo[2], b.hi[2]], [30, 35]);
  }
});
