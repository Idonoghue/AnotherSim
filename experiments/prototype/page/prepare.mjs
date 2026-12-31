// Makes one missing thing in a process of its own, for serve.mjs. Lines that begin with "say " are shown in the page.
//   node prepare.mjs world <seed>          node prepare.mjs place <seed> <place>          node prepare.mjs far <seed>
import { load } from '../world/make.mjs';
const [what, seed, place] = process.argv.slice(2),
  world = await load(+seed, false, what !== 'world');
if (what === 'place') {
  const { bake } = await import('../world/bake.mjs');
  await bake(world, place, { say: s => console.log('say ' + s) });
}
if (what === 'far') await (await import('../world/far.mjs')).farModels(world);
process.exit(0);
