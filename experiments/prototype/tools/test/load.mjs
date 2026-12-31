// How busy the machine is with other things: what all processors did in a time, less what this test, its browser and
// its
// server did. Only then can a slow page be told from a busy machine.
import os from 'node:os';
import { execFileSync } from 'node:child_process';
const all = () => {
  let busy = 0,
    total = 0;
  for (const { times: t } of os.cpus()) {
    busy += t.user + t.nice + t.sys + t.irq;
    total += t.user + t.nice + t.sys + t.irq + t.idle;
  }
  return { busy, total };
};
// Milliseconds of processor time of this process and all it has started. Windows has no quick way to ask: nothing is
// taken off there
const ours = () => {
  if (process.platform === 'win32') return 0;
  const kids = new Map(),
    ms = new Map();
  for (const l of execFileSync('ps', ['-axo', 'pid=,ppid=,time='], { encoding: 'utf8' }).split('\n')) {
    const m = l.trim().match(/^(\d+)\s+(\d+)\s+(?:(\d+)-)?([\d:.]+)$/);
    if (!m) continue;
    ms.set(+m[1], (m[4].split(':').reduce((s, x) => s * 60 + +x, 0) + (+m[3] || 0) * 86400) * 1000);
    (kids.get(+m[2]) || kids.set(+m[2], []).get(+m[2])).push(+m[1]);
  }
  let sum = 0;
  for (const L = [process.pid]; L.length;) {
    const p = L.pop();
    sum += ms.get(p) || 0;
    L.push(...(kids.get(p) || []));
  }
  return sum;
};
// const end = others();  ...  end() is the share of the processors, 0 to 100, that others had meanwhile
export const others = () => {
  const a = all(),
    o = ours();
  return () => {
    const b = all();
    return Math.max(0, Math.round((100 * (b.busy - a.busy - (ours() - o))) / Math.max(1, b.total - a.total)));
  };
};
// More than this and nobody can judge a time. Two processors of eight, and what a quiet machine does by itself
export const TOO_BUSY = 35;
