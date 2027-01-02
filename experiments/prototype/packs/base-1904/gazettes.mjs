// The newspaper, and how often it comes out. THIS IS THE ONE NUMBER: 1 is every month, 3 is January, April, July and
// October. Nothing else has to be changed with it: the paper tells of all the months since the last one, and whatever
// waits for an answer waits at least until the next (core/press.mjs). What it is called and what it says are words
// (paper/, and places.names in words/en.mjs).
// A mod changes it from its pack.json:   "changes": { "gazettes/advertiser": { "every": 1 } }
/** @type {import('../../contracts').Table<import('../../contracts').Newspaper>} */
export default { advertiser: { every: 3 } };
