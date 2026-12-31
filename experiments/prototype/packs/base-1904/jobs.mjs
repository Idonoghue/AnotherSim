// What is done again and again, and how long it lasts. Today's game knows no such lives: a road is mended for ever, and
// a house stands until nobody lives in it. The years are from general knowledge, but for the road's. The road men put
// back a twenty-fifth of what is wrong each month (sim/index.mjs), and measured over ten years that comes to the whole
// road in six to nine. For a surface the years are those of one that wears like gravel.
/** @type {import('../../contracts').Table<import('../../contracts').Task>} */
export default {
  home: { strand: 'building', from: 'kits', lasts: [70, 140], match: true },
  shop: { strand: 'building', from: 'kits', lasts: [60, 110] },
  inn: { strand: 'building', from: 'kits', lasts: [80, 160] },
  works: { strand: 'works', from: 'kits', lasts: [50, 110] },
  farm: { strand: 'building', from: 'kits', lasts: [90, 180] },
  civic: { strand: 'building', from: 'kits', lasts: [100, 250] },
  roof: { strand: 'building', from: 'materials', lasts: [40, 80], part: true },
  windows: { strand: 'building', from: 'materials', lasts: [40, 70], part: true },
  paint: { strand: 'building', from: 'materials', lasts: [5, 12], part: true },
  sign: { strand: 'building', from: 'signs', lasts: [8, 20], part: true },
  road: { strand: 'streets', from: 'surfaces', lasts: [6, 9] },
  'hard road': { strand: 'streets', from: 'surfaces', lasts: [6, 9] },
  main: { strand: 'streets', from: 'surfaces', lasts: [8, 14] },
  street: { strand: 'streets', from: 'surfaces', lasts: [10, 25] },
  lane: { strand: 'streets', from: 'surfaces', lasts: [12, 30] },
  steps: { strand: 'streets', from: 'surfaces', lasts: [40, 90] },
  path: { strand: 'streets', from: 'surfaces', lasts: [15, 40] },
  lamp: { strand: 'streets', from: 'lamps', lasts: [20, 35] },
  letter: { strand: 'paper', from: 'forms', lasts: [3, 6] },
  agreement: { strand: 'paper', from: 'forms', lasts: [3, 6] },
  // Whoever writes for us and for the paper: they write as they learnt to, and their successor writes otherwise
  editor: { strand: 'speech', from: 'words', lasts: [12, 25] },
  clerk: { strand: 'speech', from: 'words', lasts: [15, 30] },
};
