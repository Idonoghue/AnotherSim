// Economic Planning: land, homes, works of our own, aid to others, relief, and the letters of the owners.
// Not written yet: it decides nothing.
import { plain } from './heads.mjs';
import { department } from './index.mjs';

department('planning', {
  name: 'Economic Planning',
  clerks: 1.5,
  set: 'ask',
  sets: {},
  first: w => plain(w, 'planning'),
  decide() {},
});
