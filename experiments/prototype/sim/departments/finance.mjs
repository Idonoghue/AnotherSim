// Finance: loans, rates and dues.
// Not written yet: it decides nothing.
import { plain } from './heads.mjs';
import { department } from './index.mjs';

department('finance', {
  name: 'Finance',
  clerks: 2.2,
  set: 'ask',
  sets: { repay: 'run' },
  first: w => plain(w, 'finance'),
  decide() {},
});
