// What the parts of golden.mjs share.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const PROTO = path.join(import.meta.dirname, '..', '..');
export const OUT = path.join(PROTO, 'out');
export const hash = (...parts) => {
  const h = createHash('sha1');
  for (const p of parts)
    h.update(typeof p === 'string' || ArrayBuffer.isView(p) ? p : (JSON.stringify(p) ?? 'undefined'));
  return h.digest('hex').slice(0, 12);
};
// Lines go out in one piece at the end: a process that is told to exit doesn't wait for its pipe
const said = [];
export const say = (...s) => {
  said.push(s.join(' '));
};
export const done = () => {
  fs.writeSync(1, '');
  let b = Buffer.from(said.join('\n') + '\n');
  while (b.length)
    try {
      b = b.subarray(fs.writeSync(1, b));
    } catch (e) {
      if (e.code !== 'EAGAIN') throw e;
    }
};
export const copy = x => JSON.parse(JSON.stringify(x));

// While somebody plays on this machine, the graphics card is theirs. PLAYED: their folder of saved games. Only the time
// of the files is looked at
export const whilePlaying = () => {
  if (!process.env.PLAYED) return;
  const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  const youngest = () => {
    let t = 0;
    try {
      for (const e of fs.readdirSync(process.env.PLAYED, { withFileTypes: true, recursive: true }))
        if (e.isFile()) t = Math.max(t, fs.statSync(path.join(e.parentPath, e.name)).mtimeMs);
    } catch {} // no such folder: nobody has played yet
    return t;
  };
  for (let told = 0; Date.now() - youngest() < 600000; nap(20000))
    if (!told++) console.log('somebody is playing: waiting');
};

// The world in pieces, so that it can be said which of them changed first
export const pieces = w => {
  const { econ, ...rest } = w;
  const o = {};
  for (const k in rest) o[k] = hash(rest[k] ?? null);
  for (const k in econ) o['econ.' + k] = hash(econ[k] ?? null);
  return Object.entries(o)
    .map(([k, h]) => `${k}:${h.slice(0, 6)}`)
    .join(' ');
};
// A few figures anybody can read
export const figures = w => {
  const h = w.econ.history.at(-1) || {};
  const firms = Object.values(w.firms).filter(f => f.open);
  return `people ${h.people} jobs ${h.jobs} homes ${h.homes} wage ${w.econ.wage} cash ${w.parties.administration.cash} works ${firms.length} log ${w.log.length}`;
};
