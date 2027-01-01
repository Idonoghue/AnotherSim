// The papers of the news, for the painters of page/paper/ (draw.mjs there). Nothing here may touch the page.
//   press:<id>      newsprint: thin and grey, folded across and down the middle, browner the older it is. The other
//   side
//                   of the leaf shows through. press:folded is the same, folded small, as it lies on the desk
//   ask:<dept>.<id> what wants an answer, on the card of the department's folder. ask:post.<id> from anybody else
import { colour } from '../cabinet/colours.mjs';
import { dice } from '../paper/stock.mjs';

const BACK =
  'the collector of the rates will attend at the Offices on Tuesday and on Friday between ten and four persons in arrear are reminded that costs will be added LOST a brown retriever answers to Captain SALE of live and dead stock seven milch cows a useful mare quiet in all work and a quantity of hay the annual tea was held in the schoolroom and was well attended COALS best house delivered WANTED a strong lad for the yard apply before noon'.split(
    ' ',
  );
export const pressStock = (id, w, h) => {
  const small = id.startsWith('folded'),
    old = Math.min(1, +(id.match(/~(\d+)/)?.[1] ?? 0) / 240),
    r = dice('press' + id);
  return {
    w,
    h,
    seed: 'press' + (small ? 'folded' : id),
    base: old > 0.5 ? '#dacfb2' : old > 0.1 ? '#dcd4bf' : '#dcd8cb',
    core: '#e9e5d8',
    edges: { all: 'worn' },
    rag: 0.8,
    tooth: 2.2,
    tan: 0.35 + old * 0.8,
    fox: 0.05 + old * 0.3,
    crumple: small ? 0.3 : 0.26,
    turn: small ? -1.1 : -0.45,
    shadow: small ? 1 : 1.2,
    folds: small ? {} : { h: [0.5], v: [0.5] },
    worn: 0.06 + old * 0.2, // a line of print runs along the fold, and has to be read
    ...(small ? { leaves: 3, under: ['#cfcabb', '#d8d3c5', '#c9c4b4'] } : {}),
    print: (x, a, b) => {
      x.save();
      x.translate(a, 0);
      x.scale(-1, 1);
      x.font = '12px "Old Standard"';
      x.fillStyle = 'rgba(40,36,30,.05)';
      let k = (r() * BACK.length) | 0;
      const cols = small ? 1 : 3,
        wide = (a - 60) / cols;
      for (let c = 0; c < cols; c++)
        for (let y = small ? 20 : 120; y < b - 20; y += 15) {
          let u = 30 + c * wide;
          while (u < 30 + (c + 1) * wide - 40) {
            const q = BACK[k++ % BACK.length];
            x.fillText(q, u, y);
            u += x.measureText(q).width + 4;
          }
        }
      x.restore();
    },
  };
};
export const askStock = (id, w, h) => {
  const [dept] = id.split('.'),
    r = dice('ask' + id),
    post = dept === 'post';
  return {
    w,
    h,
    seed: 'ask' + id,
    base: post ? ['#f0e6cd', '#efe9da', '#ece2c4'][(r() * 3) | 0] : colour(dept).paper,
    laid: post ? 0.9 : 0.25,
    edges: { all: 'cut' },
    tan: 0.25,
    crumple: 0.2,
    fox: post ? 0.15 : 0.05,
    turn: (r() - 0.5) * 1.5,
    shadow: 0.9,
  };
};
