// Makes one missing thing in a process of its own, for serve.mjs. Lines that begin with "say " are shown in the page.
//   node prepare.mjs world <seed> <region>          node prepare.mjs place <seed> <region> <place>
//   node prepare.mjs far <seed> <region>
import { load } from '../world/make.mjs';
const say = s => console.log('say ' + s),
  [what, seed, region, place] = process.argv.slice(2),
  world = await load(+seed, false, what !== 'world', region, say);
if (what === 'place') {
  const { bake } = await import('../world/bake.mjs');
  await bake(world, place, { say });
}
if (what === 'far') await (await import('../world/far.mjs')).farModels(world);
process.exit(0);
