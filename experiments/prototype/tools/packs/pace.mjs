// How long something takes, whatever the machine and however busy it is. Beside what is measured runs a piece of work
// that is always the same, and the time is given as it would be on the machine for which the limits were set.
//   beat()                 the piece once, and its milliseconds
//   fair(ms, beats)        ms, by the beats that were taken in between
//   least(f, n)            f() n times with beats in between, the quickest that counts: { ms, value }
const CALM = 0.25; // milliseconds that the piece takes on a MacBook Pro of 2024 with nothing else to do
const THINGS = Object.fromEntries(
  Array.from({ length: 900 }, (_, i) => [
    `b${i}`,
    {
      id: `b${i}`,
      place: `p${i % 6}`,
      gone: i % 11 ? null : 3,
      at: [(i * 7919) % 4000, (i * 104729) % 3000],
      n: i % 7,
    },
  ]),
);
export let sum = 0; // so that nobody can leave the work out
const piece = () => {
  const of = {};
  for (const b of Object.values(THINGS).filter(b => b.gone == null)) (of[b.place] ??= []).push(b);
  for (const p in of)
    for (const b of of[p]) {
      let best = Infinity;
      for (let i = 0; i < 10; i++)
        best = Math.min(best, Math.hypot(b.at[0] - of[p][i].at[0], b.at[1] - of[p][i].at[1]) + b.n);
      sum += best;
    }
};
for (let i = 0; i < 300; i++) piece(); // so that it is compiled as it will be from then on
export const beat = () => {
  const t = performance.now();
  piece();
  return performance.now() - t;
};
export const median = L => [...L].sort((a, b) => a - b)[L.length >> 1] ?? 0;
export const fair = (ms, beats) => (ms * CALM) / (median(beats) || CALM);
export function least(f, n = 3) {
  const beats = [beat(), beat()];
  let ms = Infinity,
    value;
  for (let i = 0; i < n; i++) {
    const t = performance.now();
    value = f();
    ms = Math.min(ms, performance.now() - t);
    beats.push(beat(), beat());
  }
  return { ms: (ms * CALM) / Math.min(...beats), value };
}
