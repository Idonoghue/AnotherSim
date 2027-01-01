// One graphics job at a time on this laptop:   node gpu.mjs <command> [args...]    Waits its turn, runs the command,
// gives the turn back.
// take() and give() are the same for a program that needs the card only now and then (tools/test/lane.mjs). at: the
// gpu.mjs whose lock it is, for several checkouts share one.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
const lockOf = at => path.join(path.dirname(at), 'out', 'gpu.lock'),
  alive = p => {
    try {
      process.kill(p, 0);
      return true;
    } catch {
      return false;
    }
  };
// One try: null if we have it now, else the number of the process that has it, or 0 if nobody knows
function attempt(lock) {
  for (;;) {
    try {
      fs.mkdirSync(lock);
      fs.writeFileSync(path.join(lock, 'pid'), String(process.pid));
      return null;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let p = 0;
      try {
        p = +fs.readFileSync(path.join(lock, 'pid'), 'utf8');
      } catch {}
      let age = 0;
      try {
        age = Date.now() - fs.statSync(lock).mtimeMs;
      } catch {
        continue;
      }
      if (p ? alive(p) : age <= 5000) return p;
      fs.rmSync(lock, { recursive: true, force: true });
    }
  }
}
export async function take(at, tell = () => {}) {
  const lock = lockOf(at);
  fs.mkdirSync(path.dirname(lock), { recursive: true });
  for (let told = 0, p; (p = attempt(lock)) !== null; await new Promise(r => setTimeout(r, 400))) if (!told++) tell(p);
}
export const give = at => fs.rmSync(lockOf(at), { recursive: true, force: true });

if (path.resolve(process.argv[1] || '') === import.meta.filename) {
  await take(import.meta.filename, p => console.error(`waiting for the graphics card (process ${p} has it)`));
  let r;
  try {
    r = spawnSync(process.argv[2], process.argv.slice(3), { stdio: 'inherit' });
  } finally {
    give(import.meta.filename);
  }
  if (r.error) throw r.error;
  process.exit(r.status ?? 1);
}
