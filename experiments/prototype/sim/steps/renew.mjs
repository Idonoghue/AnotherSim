// What is worn out is made anew, by what is usual now.
import { copyDebts } from '../money.mjs';
import { renewal } from '../renewal.mjs';

export default {
  writes: ['buildings', 'firms', 'log', 'parties', 'roads', 'streets'],
  run(w) {
    copyDebts(w);
    renewal(w);
  },
};
