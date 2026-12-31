// What a street is made of, from one side to the other. One table feeds the paper plan, the plan on the ground and the
// finished street.
// Strips: walk (pavement), trees (verge), park (kerbside standing), lane, green (planted middle), shared (no kerb,
// everyone uses all of it).
const S = (surface, ...strips) => ({ surface, strips });
export const SECTIONS = {
  road: S('asphalt', ['walk', 2], ['lane', 3.8], ['lane', 3.8], ['walk', 2]),
  falk: {
    main: S('asphalt', ['walk', 2.4], ['lane', 3.8], ['lane', 3.8], ['walk', 2.4]),
    street: S('setts', ['walk', 1.8], ['lane', 3.2], ['lane', 3.2], ['walk', 1.8]),
  },
  amsel: {
    main: S('setts', ['walk', 1.2], ['lane', 3.2], ['lane', 3.2], ['walk', 1.2]),
    lane: S('gravel', ['shared', 5]),
    street: S('gravel', ['shared', 5]),
  },
  kettering: {
    main: S(
      'asphalt',
      ['walk', 2.8],
      ['trees', 1.4],
      ['park', 2.2],
      ['lane', 3.6],
      ['green', 3.4],
      ['lane', 3.6],
      ['park', 2.2],
      ['trees', 1.4],
      ['walk', 2.8],
    ),
    street: S(
      'asphalt',
      ['walk', 2],
      ['trees', 1.2],
      ['park', 2.2],
      ['lane', 3.1],
      ['lane', 3.1],
      ['trees', 1.2],
      ['walk', 2],
    ),
  },
};
export const section = (hand, cls) => (cls === 'road' ? SECTIONS.road : SECTIONS[hand]?.[cls] || null);
export const total = s => s.strips.reduce((a, [, w]) => a + w, 0);
// Strips with their offsets from the middle: [kind, from, to].
export const laid = s => {
  let x = -total(s) / 2;
  return s.strips.map(([k, w]) => {
    const r = [k, x, x + w];
    x += w;
    return r;
  });
};
export const NAMES = { asphalt: 'asphalt', setts: 'stone setts', gravel: 'gravel' },
  LABEL = { road: 'Valley road', main: 'Main street', street: 'Street', lane: 'Lane' };
export const describe = s => {
  const n = k => s.strips.filter(q => q[0] === k).length,
    l = n('lane');
  return [
    `${total(s).toFixed(1)} m`,
    n('shared') ? 'shared, no kerb' : `${l} lane${l > 1 ? 's' : ''}`,
    n('park') ? 'kerbside standing' : '',
    n('trees') ? 'trees' : '',
    NAMES[s.surface],
  ]
    .filter(Boolean)
    .join(', ');
};
