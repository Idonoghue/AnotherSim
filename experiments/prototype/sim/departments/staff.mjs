// The Chief of Staff: who heads each department, how many clerks it has, and what they are paid.
// Not written yet: it decides nothing.
import { plain } from './heads.mjs';
import { department } from './index.mjs';

department('staff', {
  name: 'Chief of Staff',
  clerks: 0.9,
  set: 'ask',
  sets: {},
  first: w => plain(w, 'staff'),
  decide() {},
});
