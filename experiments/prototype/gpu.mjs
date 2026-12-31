// One graphics job at a time on this laptop:   node gpu.mjs <command> [args...]    Waits its turn, runs the command,
// gives the turn back.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const lock = path.join(import.meta.dirname, 'out', 'gpu.lock'),
  who = path.join(lock, 'pid'),
  nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms),
  alive = p => {
    try {
      process.kill(p, 0);
      return true;
    } catch {
      return false;
    }
  };
fs.mkdirSync(path.dirname(lock), { recursive: true });
for (let told = 0; ;) {
  try {
    fs.mkdirSync(lock);
    fs.writeFileSync(who, String(process.pid));
    break;
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    let p = 0;
    try {
      p = +fs.readFileSync(who, 'utf8');
    } catch {}
    let age = 0;
    try {
      age = Date.now() - fs.statSync(lock).mtimeMs;
    } catch {
      continue;
    }
    if (p ? !alive(p) : age > 5000) {
      fs.rmSync(lock, { recursive: true, force: true });
      continue;
    }
    if (!told++) console.error(`waiting for the graphics card (process ${p} has it)`);
    nap(400);
  }
}
let r;
try {
  r = spawnSync(process.argv[2], process.argv.slice(3), { stdio: 'inherit' });
} finally {
  fs.rmSync(lock, { recursive: true, force: true });
}
if (r.error) throw r.error;
process.exit(r.status ?? 1);
