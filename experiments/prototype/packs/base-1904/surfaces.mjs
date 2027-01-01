// What roads, streets and yards are laid with: what each is for, what goes beside it, and how it looks. The shader's
// own
// table (STREET in buildings/shade.mjs) has the same looks in linear light, and tools/cards-check.mjs holds the two
// together. Those that are for nothing are for yards, and for whoever asks for them by name.

/** @type {import('../../contracts').Table<import('../../contracts').Surface>} */
export default {
  dirt: {
    for: ['lane'],
    footway: 'earth',
    kerb: 'none',
    look: { pattern: 'mud', colour: '#786852', ruts: 1, rank: 2 },
  },
  gravel: {
    for: ['road', 'street'],
    footway: 'gravel',
    kerb: 'none',
    look: { pattern: 'macadam', colour: '#857b6a', ruts: 0.7, rank: 4 },
  },
  setts: {
    for: ['hard road', 'main'],
    wears: 0.4,
    footway: 'flags',
    kerb: 'stone',
    look: { pattern: 'setts', colour: '#73706a', rank: 9 },
  },
  cobbles: { for: [], footway: 'flags', kerb: 'stone', look: { pattern: 'cobbles', colour: '#7d7565', rank: 7 } },
  brick: { for: [], footway: 'flags', kerb: 'stone', look: { pattern: 'paviour', colour: '#74564a', rank: 8 } },
  flags: { for: ['steps'], look: { pattern: 'flags', colour: '#968f82', rank: 6 } },
  planks: { for: [], look: { pattern: 'planks', colour: '#7e6f5c', rank: 5 } },
  cinder: {
    for: [],
    footway: 'brick',
    kerb: 'stone',
    look: { pattern: 'cinder', colour: '#4c4844', ruts: 0.5, rank: 3 },
  },
  earth: { for: ['path'], look: { pattern: 'earth', colour: '#84745e', ruts: 0.3, rank: 1 } },
  track: { for: [], look: { pattern: 'mud', colour: '#75654f', ruts: 1, rank: 0 } },
  verge: { for: [], look: { pattern: 'grass', colour: '#545d3a', rank: 0 } },
};
