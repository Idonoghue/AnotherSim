// Math as a mod gets it: everything Math has, with the sums that differ from machine to machine in the game's own way
// (core/sums.mjs). The page's server puts it in place of Math in every file of a mod, so whoever writes Math.exp(x)
// gets
// the same everywhere, and nobody else's Math is touched.
import { SUMS } from './sums.mjs';
export const MATH = Object.freeze(Object.assign(Object.create(Math), SUMS));
