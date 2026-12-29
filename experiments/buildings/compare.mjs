// node compare.mjs [scene ...]   Draws the same planned town with the baker and
// with the live renderer, and measures both against the slow tracer in trace.mjs.
// First use packs the scenes, which takes a few minutes. Report: out/compare.html
// Add --pack to rebuild the scenes, --report to only rewrite the page.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { page } from './compare-report.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
// site, planner's hand, pattern, zoom, size, middle of the view, camera turn.
export const SCENES = {
  close: ['knoll', 'falk', 'organic', 5, 1920, 1080, 376, 306, 0],
  east: ['knoll', 'falk', 'organic', 5, 1280, 720, 376, 306, 1],
  back: ['knoll', 'falk', 'organic', 5, 1280, 720, 376, 306, 2],
  wide: ['knoll', 'falk', 'organic', 4, 1280, 720, 376, 306, 0],
  north: ['north', 'falk', 'curvilinear', 4, 1280, 720, 380, 300, 3],
};
const flags = process.argv.slice(2).filter(a => a.startsWith('--'));
const names = process.argv.slice(2).filter(a => !a.startsWith('--'));
for (const n of names) if (!SCENES[n]) throw Error('Scenes: ' + Object.keys(SCENES).join(', '));
if (!names.length) names.push(...Object.keys(SCENES));
const out = f => path.join(dir, 'out', f);

function run(args, env) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, args, { cwd: dir, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
    let text = '';
    p.stdout.on('data', d => text += d);
    p.on('error', reject);
    p.on('exit', c => c ? reject(Error(args.join(' ') + ' failed\n' + text)) : resolve(text));
  });
}
async function pack(name) {
  const [site, hand, pattern, zoom, w, h, x, y, turn] = SCENES[name];
  const text = await run(['odd.mjs', 'pack', site, hand, pattern, zoom, w, h, x, y].map(String),
    { LAND: 'compare-' + name, REF: '1', TURN: String(turn), THREADS: '3', EVENT: '', EVENTS: '', CENTRE: '', CLIMATE: '', PAD: '' });
  console.log('packed', name + ':', text.trim().split('\n')[0]);
}

fs.mkdirSync(out(''), { recursive: true });
if (!flags.includes('--report')) {
  // Two at a time, with half the tracer's threads each. A moment apart, since
  // every run first writes the same patched copies of the planner to out/.
  const todo = names.filter(n => flags.includes('--pack') || !fs.existsSync(out(`compare-${n}.bin`)));
  await Promise.all([0, 1].map(async lane => {
    if (lane) await new Promise(r => setTimeout(r, 6000));
    for (let n; (n = todo.shift());) await pack(n);
  }));
  // One at a time: they time the graphics card. Keeping Chrome's profile keeps
  // its compiled shaders, which are most of the wait.
  const PROFILE = process.env.PROFILE || path.join(os.tmpdir(), 'anothersim-compare');
  fs.mkdirSync(PROFILE, { recursive: true });
  for (const name of names) {
    console.log('drawing', name);
    await run(['gpu-run.mjs', 'compare', name], { LAND: 'compare-' + name, ASK: process.env.ASK || '', PROFILE, LIMIT: process.env.LIMIT || '300' });
  }
}
const results = Object.keys(SCENES).filter(n => fs.existsSync(out(`compare-${n}.json`))).map(n => JSON.parse(fs.readFileSync(out(`compare-${n}.json`))));
fs.writeFileSync(out('compare.html'), page(results));
for (const r of results) {
  console.log(`\n${r.name}: zoom ${r.zoom}, ${r.w} x ${r.h}. Difference from the tracer, 0 to 255`);
  console.table(Object.fromEntries(Object.entries(r.images).map(([k, m]) => [k, { mean: m.mean, 'visibly off %': +(m.off * 100).toFixed(1), ssim: m.ssim, detail: m.detail, 'ms a frame': r.cost.frame[k] ?? '' }])));
}
console.log('\n' + out('compare.html'));
