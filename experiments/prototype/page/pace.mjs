// The pace while a letter or a contract lies on the desk: time stops, and goes on as it went once the papers are put
// away. If the player sets a pace meanwhile, that one stays.
//   const pace = holding(game, set);  pace.sheet(true or false) from the letters panel;  pace.theirs() whenever anybody
//   else sets the pace
export function holding(game, set) {
  let was = 0;
  return {
    sheet(out) {
      if (out) {
        if (game.speed) {
          const n = game.speed;
          set(0);
          was = n;
        }
      } else if (was) {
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
