// Our own four departments, at their desks. Whoever plays the game loads this once: the page, the tools, a replay. What
// each is stands in its own file, and packs/base-1904/departments.mjs has the same four for the packs' sake, without
// putting anybody anywhere: where this isn't loaded there are no departments at all, a mod's neither.
import finance from './finance.mjs';
import { department } from './index.mjs';
import planning from './planning.mjs';
import staff from './staff.mjs';
import works from './works.mjs';

for (const [id, e] of Object.entries({ staff, finance, works, planning })) department(id, e);
