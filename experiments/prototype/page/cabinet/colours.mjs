// The colour of each department, the same wherever it is met: its folder, the band of its proposals, its objections,
// its plans on the map.
//   colour(id)   { paper, dark, ink }   paper: the card of its folder. dark: lines and edges on it, and its pencil on
//                                       the map. ink: small print on `paper`, dark enough to read (4.5 to 1 at least)
// A department that came with a mod and isn't named here gets one of the spare ones, always the same for the same id.
const OF = {
    staff: { paper: '#d9bd84', dark: '#8a6526', ink: '#46320f' },
    finance: { paper: '#a5ba9c', dark: '#47694a', ink: '#22371f' },
    works: { paper: '#cf9f80', dark: '#8f4a2b', ink: '#4a2211' },
    planning: { paper: '#a3b8c4', dark: '#3f6680', ink: '#1b3446' },
  },
  SPARE = [
    { paper: '#bba9bd', dark: '#6b4c74', ink: '#3a2542' },
    { paper: '#c3bd8d', dark: '#6f6a2b', ink: '#37340f' },
    { paper: '#c9a5a0', dark: '#8a4547', ink: '#471d20' },
    { paper: '#9fbdb8', dark: '#2f6a66', ink: '#15383a' },
    { paper: '#c4b6a6', dark: '#6d5440', ink: '#3a2a1c' },
    { paper: '#a9adc4', dark: '#4d5286', ink: '#262b52' },
  ];

export const colour = id =>
  (Object.hasOwn(OF, id) && OF[id]) ||
  SPARE[[...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % SPARE.length];
