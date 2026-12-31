/** @type {import('../../../contracts').Event} */
export default {
  month: 9,
  when: ({ econ: { harvest } }) => Math.abs(harvest - 1) > 0.12 && { harvest },
  tells: f => (Number(f.harvest) < 1 ? 'harvest.poor' : 'harvest.good'),
};
