// The people at the head of the departments.
//   plain(w, id)    who sits there on the first day: does things as they have always been done here. Able .5 in
//                   everything and no leanings, so that the terms are those the game was balanced with
// Everything else about heads comes with the Chief of Staff: candidates, working lives, experience, who follows whom.
import { unit } from '../money.mjs';

const NAMES = ['Aldous', 'Birkett', 'Cotterell', 'Dacre', 'Endicott', 'Fenn', 'Gedge', 'Haslam', 'Ibbotson', 'Jessop'];
export const plain = (w, id) => {
  const taken = Object.values(w.departments?.of ?? {}).map(d => d.head?.name),
    free = NAMES.filter(n => !taken.includes(n));
  return {
    id: 'h:' + id,
    name: free[Math.floor(unit(w, 'head', id) * free.length)],
    since: w.t,
    able: { staff: 0.5, finance: 0.5, planning: 0.5, works: 0.5 },
    leans: { daring: 0, public: 0, care: 0 },
  };
};
