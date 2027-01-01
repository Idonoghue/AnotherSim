// Which of the games saved by themselves may go, on the server's disk and in the browser alike. L: [{ run, at }]; run
// is one game from its beginning. The game being played keeps its newest three, a half year apart; the five games
// before it keep their last.
export const stale = (L, run, mine = 3, others = 5) => {
  const had = new Map(),
    out = [];
  for (const s of [...L].sort((a, b) => b.at - a.at)) {
    const n = had.get(s.run) || 0;
    if (s.run === run ? n < mine : !n && [...had.keys()].filter(r => r !== run).length < others) had.set(s.run, n + 1);
    else out.push(s);
  }
  return out;
};
export const slot = (run, t) => `${run}-${Math.floor(t / 6)}`;
