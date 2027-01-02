// The regions a new game can begin in, first the one that is shown at once: { id, name, say, from, region, test? }.
//   id     the scenario it is (contracts/place.d.ts). ?profile=<id> begins in it, and a saved game remembers it
//   say    what it is like, in one plain sentence
//   from   where its world is read, as it was made and before its first day (worlds.mjs)
//   test   it is for trying something out, and not for playing
// packs.mjs fills the list whenever packs are loaded, so a mod's are in it as well. Those in a region that a mod brings
// are left out: the land is always the Marrable Country's so far.
// How an address of the server says which region is meant. The first needs no name
export const ask = region => (region ? `?region=${encodeURIComponent(region)}` : '');
export const REGIONS = [];
export const list = scenarios =>
  REGIONS.splice(
    0,
    REGIONS.length,
    ...Object.entries(scenarios)
      .filter(([, s]) => !s.region.includes(':'))
      .map(([id, { name, about = '', region, test }]) => ({
        ...{ id, name, say: about, from: '/world' + ask(region === 'marrable' ? '' : region), region },
        ...(test ? { test } : {}),
      })),
  );
