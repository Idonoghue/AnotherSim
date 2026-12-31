// Light presets. Sun and sky multiply separately baked layers, so time of day costs no re-render.
export const LIGHT = {
  day: { sun: [2.1, 1.95, 1.86], sky: [0.64, 0.6, 0.64], lamp: 0, win: 0, refl: 0.9, sat: 1.18, sharp: 0.18 },
  flat: { sun: [1.9, 1.9, 1.9], sky: [0.6, 0.6, 0.6], lamp: 0, win: 0, refl: 1, sat: 1, sharp: 0 },
  dusk: {
    sun: [1.15, 0.62, 0.36],
    sky: [0.42, 0.4, 0.66],
    lamp: 0.7,
    win: 0.75,
    occ: 0.55,
    refl: 0.55,
    sat: 1.05,
    sharp: 0.45,
  },
  night: {
    sun: [0.075, 0.105, 0.22],
    sky: [0.085, 0.115, 0.25],
    lamp: 1.6,
    win: 1.0,
    occ: 0.55,
    refl: 0.07,
    sat: 1.05,
    sharp: 0.45,
  },
  winter: { sun: [1.75, 1.68, 1.66], sky: [0.72, 0.78, 0.96], lamp: 0, win: 0, refl: 0.9, sat: 0.82, sharp: 0.5 },
};
