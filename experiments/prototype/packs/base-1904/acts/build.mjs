// Building, for now only wrapped: the plan is today's, with its sentence ready made. Building is one of the things that
// play has still to settle (contracts/play.d.ts).
import { quote, build } from '../../../sim/acts.mjs';
const said = text => ({ say: 'as-it-is', text });

/* * @type {import('../../../contracts').Act<{ plot: string, kit?: string, way?: string, size?: number, name?:
 * string, seed?: number }>} */
export default {
  plan(world, args) {
    /** @type {any} */
    const q = quote(world, 'build', args);
    if (!q.ok) return { no: said(q.why) };
    const { cost, now, months, begins, needs } = q;
    return { cost, now, monthly: q['a month'], months, begins, needs, say: said(q.why), do: () => build(world, args) };
  },
};
