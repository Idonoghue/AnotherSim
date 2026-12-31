/** @type {import('../../../contracts').Event} */
export default {
  month: 10,
  when: ({ econ: { harvest } }) => harvest < 0.9 && { harvest },
  tells: 'short-of-fruit',
  from: 'hollis',
};
