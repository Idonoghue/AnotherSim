// The pace while papers lie on the desk: time stops, and goes on as it went once the last of them is put away. If the
// player sets a pace meanwhile, that one stays.
//   const pace = holding(game, set);  pace.sheet(true or false, who) from the letters, the cabinet, the newspaper and a
//   telegram, each for itself;  pace.theirs() whenever anybody else sets the pace
export function holding(game, set) {
  let was = 0;
  const out = new Set();
  return {
    sheet(lies, who = 'letters') {
      if (lies) {
        out.add(who);
        if (game.speed) {
          const n = game.speed;
          set(0);
          was = n;
        }
      } else if (out.delete(who) && !out.size && was) {
        const n = was;
        was = 0;
        set(n);
      }
    },
    theirs() {
      was = 0;
    },
  };
}
// A press beside the papers puts them away and does nothing else. Returns true if there were any. While a stamp is
// coming down it waits for it
export function putBy(game) {
  const o = game.offers;
  if (!o?.isOpen || !document.querySelector('#offers').classList.contains('lying')) return false;
  if (!document.querySelector('.held')) o.close();
  return true;
}
