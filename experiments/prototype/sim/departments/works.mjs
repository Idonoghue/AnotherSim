// Works: roads, repairs, and the building that is under way.
// Not written yet: it decides nothing.
import { plain } from './heads.mjs';
import { department } from './index.mjs';

department('works', {
  name: 'Works',
  clerks: 1.6,
  set: 'ask',
  sets: { spend: 'run', mend: 'run' },
  first: w => plain(w, 'works'),
  decide() {},
});
