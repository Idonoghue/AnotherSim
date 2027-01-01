// The departments decide (departments/index.mjs).
import { decideAll } from '../departments/index.mjs';

export default {
  writes: ['departments', 'econ.news'],
  run(w, M) {
    decideAll(w, M.watch?.department);
  },
};
