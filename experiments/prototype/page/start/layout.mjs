// Where everything lies on the table before a new game: the map at the top left, under it what is signed, and the
// folders
// on the right. Everything there is in ems of one size, so a larger window shows the same table larger; what doesn't
// fit
// is written smaller until it does, and what is left over goes between the lines.
//   both()            is there room for the two folders side by side
//   layout(box)       sets the sizes, once the html is in the page and before the papers are drawn. box: the page, or
//                     the same laid out where nobody sees it, and then the map stays as it is
//   fit(box)          the same for somebody's personnel file that lies over it
//   cards()           how large the cards of the starts are written: their paper is ruled for it
// The map is the game's own, on its own canvas. It can only lie in the middle of #stage, so that is laid round the spot
// where the map is to be: as high as the map, and reaching over the edge of the window on the left.
export const both = () => innerWidth >= 1640 && innerHeight >= 840;
const GAP = 8,
  ASPECT = 0.801, // of the map's sheet
  LEAST = 11.5, // pixels: smaller than that nobody reads it, and it may rather be scrolled
  AIR = 0.44, // ems at the most, over and under a line
  NAMES = 430; // pixels: in a lower map its names run into one another
export const cards = () => (innerHeight < 800 ? 0.93 : innerHeight > 1000 ? 1.08 : 1);

// The largest size up to `most` at which it is no higher than `room`. Every look at a height makes the browser lay all
// of
// it out, so each try is reckoned from the one before. Larger type needs higher lines and more of them: a height goes
// with the square of the size, or a little less, and so no try goes too far down
function largest(most, room, set, high) {
  for (let v = Math.max(LEAST, most), i = 0; ; i++) {
    set(v);
    const h = high();
    if (h <= room || v <= LEAST || i > 7) return;
    v = Math.max(LEAST, Math.min(v - 0.1, v * Math.sqrt(room / h)));
  }
}
// And how much air there is between the lines at that size
function airy(room, set, high) {
  set(0);
  const h = high();
  let v = AIR;
  for (let i = 0; i < 5 && v > 0.01; i++) {
    set(v);
    const more = high() - h;
    if (h + more <= room) return;
    v *= Math.max(0, Math.min(0.96, (room - h) / more));
  }
  set(0);
}
export function fit(box) {
  const e = box.querySelector('.personal');
  for (const k of [1, 0.95, 0.9, 0.85, 0.8]) {
    e.firstElementChild.style.fontSize = k === 1 ? '' : `${1.08 * k}em`;
    if (e.offsetHeight <= innerHeight - 2 * GAP) break;
  }
}
export function layout(box) {
  const [W, H] = [innerWidth, innerHeight],
    two = both(),
    take = box.querySelector('.st-take'),
    desk = box.querySelector('.st-folders'),
    folders = [...desk.children],
    left = Math.round(W * (two ? 0.322 : 0.428)),
    most = two ? Math.min(W / 1920, H / 1040) * 17.4 : Math.min((W / 1280) * 15.4, (H / 720) * 15.6),
    room = H - 2 * GAP,
    // As high as its sheets are by themselves, before they share what is left
    high = e => e.offsetHeight;
  box.style.setProperty('--left', `${left}px`);
  desk.classList.add('measured');
  for (const e of folders) e.style.removeProperty('--air');
  // Both folders in one size, and their lines each as far apart as there is room
  largest(
    ...[most, room],
    f => (box.style.fontSize = `${f.toFixed(2)}px`),
    () => Math.max(...folders.map(high)),
  );
  for (const e of folders) {
    airy(
      room,
      v => e.style.setProperty('--air', `${v.toFixed(3)}em`),
      () => high(e),
    );
    e.classList.toggle('long', high(e) > room);
  }
  desk.classList.remove('measured');
  if (box.matches('.ahead')) return;
  // Every name on one line of its card
  const names = [...take.querySelectorAll('.st-start b')],
    long = Math.max(1, ...names.map(e => e.scrollWidth / e.clientWidth));
  take.style.setProperty('--name', Math.max(0.76, 1 / long).toFixed(3));
  // The choice and the line to sign on go by themselves: a long list of starts makes no account smaller
  largest(
    ...[Math.min(most, 17.4), H * 0.56],
    f => (take.style.fontSize = `${f.toFixed(2)}px`),
    () => high(take),
  );
  const under = take.offsetHeight + 2.6 * GAP,
    map = Math.min(H - under, (left - GAP) * ASPECT + 24),
    spare = Math.max(0, H - under - map),
    top = spare * 0.4,
    S = document.body.style;
  take.style.top = `${Math.round(top + map + spare * 0.2)}px`;
  S.setProperty('--map-top', `${Math.round(top)}px`);
  S.setProperty('--map-high', `${Math.round(map)}px`);
  S.setProperty('--map-off', `${Math.round(W - left)}px`);
  S.setProperty('--map-wide', `${left}px`);
  S.setProperty('--map-small', Math.min(1, map / NAMES).toFixed(4));
}
