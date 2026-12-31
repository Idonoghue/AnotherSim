// A slump comes by the dice of sim/index.mjs (outside), and is told here.
/** @type {import('../../../contracts').Event} */
export default { when: ({ econ: { slump } }) => slump.left > 0 && { months: slump.left }, tells: 'slump' };
