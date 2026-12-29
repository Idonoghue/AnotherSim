// Makes one missing thing in a process of its own, for serve.mjs. Lines that begin with "say " are shown in the page.
//   node prepare.mjs world <seed>          node prepare.mjs place <seed> <place>
import { load } from '../world/make.mjs';
const [what, seed, place] = process.argv.slice(2), world = await load(+seed, what === 'world', what === 'place');
if (what === 'place') { const { bake } = await import('../world/bake.mjs'); await bake(world, place, { say: s => console.log('say ' + s) }); }
process.exit(0);
