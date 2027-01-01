// Every shader program of the live view, as it is handed to the graphics card, after all the swapping of lines in
// view/gl.mjs.
// Made in Node: the real view over a WebGL that does nothing (view/dry.mjs). pictures.mjs compares what a real browser
// is given with this list.
// The texts themselves lie in out/golden/now/shaders/ afterwards, to be compared by eye. In the list: of every program
// a hash, its length, and a hash of every fortieth part.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, say, done } from './common.mjs';
import { shaderLines } from './shader-lines.mjs';

const { LiveGpu } = await import('../../view/gl.mjs');
const { dry } = await import('../../view/dry.mjs');
const seen = [];
const any = new Proxy({}, { get: (o, k) => (o[k] ||= { l: 1, t: 0 }) });
// dry() puts a program that does nothing in the place of later(); this one listens as well
Object.defineProperty(LiveGpu.prototype, 'later', {
  set() {},
  get: () => (v, f) => {
    seen.push([v, f]);
    return { u: any, uniforms: [] };
  },
});
const quiet = console.error;
console.error = () => {}; // places without a drawing are told of, and don't matter here
const { tick } = await dry({ month: 0 });
for (let i = 0; i < 20; i++) await tick();
console.error = quiet;
const dir = path.join(OUT, 'golden', 'now', 'shaders');
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
for (const [name, text, line] of shaderLines(seen)) {
  fs.writeFileSync(path.join(dir, name + '.glsl'), text);
  say(line);
}
done();
process.exit(0);
