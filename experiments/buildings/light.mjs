// Light presets. Sun and sky multiply separately baked layers, so time of day costs no re-render.
export const LIGHT = {
  day: { sun: [2.1, 1.95, 1.86], sky: [.64, .6, .64], lamp: 0, win: 0, refl: .9, sat: 1.18, sharp: .18 },
  flat: { sun: [1.9, 1.9, 1.9], sky: [.6, .6, .6], lamp: 0, win: 0, refl: 1, sat: 1, sharp: 0 },
  dusk: { sun: [1.15, .62, .36], sky: [.42, .40, .66], lamp: .7, win: .75, occ: .55, refl: .55, sat: 1.05, sharp: .45 },
  night: { sun: [.075, .105, .22], sky: [.085, .115, .25], lamp: 1.6, win: 1.0, occ: .55, refl: .07, sat: 1.05, sharp: .45 },
  winter: { sun: [1.75, 1.68, 1.66], sky: [.72, .78, .96], lamp: 0, win: 0, refl: .9, sat: .82, sharp: .5 },
};
