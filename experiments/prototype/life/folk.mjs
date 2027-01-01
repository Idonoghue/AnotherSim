// Who somebody is to look at: which figure, how tall and how broad, and what they wear. dress(who, r) turns a plain
// word ('man', 'woman', 'old', ...) into one of the many. The dyes are the dull ones of the time.
const COAT = [
    0x5a4e42, 0x34322f, 0x7a6c58, 0x3c485c, 0x6e6a64, 0x46543f, 0x84745a, 0x565a60, 0x8a8478, 0x2e2c30, 0x6c4a38,
    0x94805f,
  ],
  LEGS = [0x5a5248, 0x3a3836, 0x7a6e5a, 0x8c7f66, 0x565c66, 0x6a665e, 0x9a8c70],
  SHIRT = [0xc4bba4, 0xa8b0b4, 0xb8ab90, 0xd0c8b4, 0xa89878, 0x8496a4, 0xb49a88],
  WAIST = [0x4a443e, 0x6e5640, 0x44526a, 0x586048, 0x7a4630, 0x3a383a, 0x8a7858],
  BLOUSE = [0xd2c8b2, 0xb8ac96, 0x9a8c9a, 0x7f92a6, 0xa8705a, 0xc8bca0, 0x7c7684, 0x9aa08c, 0x8a4c42, 0xcabfae],
  GOWN = [0x4a4448, 0x64564a, 0x4a5c78, 0x7c5c4e, 0x626c58, 0x8a7a64, 0x3a3c44, 0x6a4c5c, 0x94826a, 0x707682],
  SHAWL = [0x94846e, 0x6a666a, 0xa43c2e, 0x6c7c94, 0xb4a484, 0x76866a, 0x86603f, 0xc0b294, 0x5a5660, 0x9a5a44],
  BONNET = [0x4a464c, 0x6a5a50, 0x7a6e80, 0x94806a],
  PINNY = [0xd0c6b0, 0xc0b6a4, 0xa4aab2, 0xb89a90];
const pick = (r, L) => L[Math.floor(r() * L.length) % L.length],
  one = (r, W) => {
    let x = r();
    for (const k in W) if ((x -= W[k]) < 0) return k;
    return Object.keys(W)[0];
  };
const SORTS = {
  man: { man: 0.5, hand: 0.27, stout: 0.13, porter: 0.05, gent: 0.05 },
  worker: { man: 0.5, hand: 0.5 },
  navvy: { navvy: 0.75, hand: 0.25 },
  child: { boy: 0.7, hoopboy: 0.3 },
  gent: { gent: 0.68, stout: 0.17, squire: 0.1, bobby: 0.05 },
  old: { old: 0.7, granny: 0.3 },
  woman: { woman: 0.32, mill: 0.3, maid: 0.14, matron: 0.16, granny: 0.08 },
  lady: { lady: 0.66, matron: 0.13, pram: 0.1, maid: 0.11 },
  fieldwoman: { maid: 0.6, mill: 0.4 },
  trader: { matron: 0.3, maid: 0.45, mill: 0.25 },
  keeper: { keeper: 1 },
  boy: { boy: 1 },
  girl: { girl: 1 },
};
// From May to September some change their hats for straw; from November to March coats and mufflers come out, and
// shawls go over the head.
const LIGHT = { hand: 'mower', gent: 'boater' },
  WARM = { hand: 'muffled', man: 'muffled', lady: 'matron', maid: 'mill', woman: 'mill' },
  time = s => (s > 4.2 && s < 8.8 ? 's' : s < 2.7 || s > 10.3 ? 'w' : '');
export function dress(life, who, r) {
  let kind = one(r, SORTS[who] || { [who]: 1 });
  const now = time(life.season),
    other = now === 's' ? LIGHT[kind] : now === 'w' ? WARM[kind] : null;
  if (other && r() < (now === 's' ? 0.6 : kind === 'hand' ? 0.8 : 0.5)) kind = other;
  const t = L => life.tint(pick(r, L)),
    child = kind === 'boy' || kind === 'hoopboy' || kind === 'girl',
    step = Math.floor(1 + r() * 7 + (kind === 'matron' || kind === 'stout' ? 1 : 0));
  let A, B, C;
  if (kind === 'girl') {
    A = t(BLOUSE);
    B = t(GOWN);
    C = t(PINNY);
  } else if (kind === 'boy' || kind === 'hoopboy') {
    A = t(COAT);
    B = t(LEGS);
    C = t(WAIST);
  } else if (['hand', 'keeper', 'porter', 'mower', 'navvy', 'hodman'].includes(kind)) {
    A = t(SHIRT);
    B = t(LEGS);
    C = t(WAIST);
  } else if (kind === 'bobby') {
    A = life.tint(0x222733);
    B = life.tint(0x24262c);
    C = A;
  } else if (kind === 'squire') {
    A = t([0x1f1d1f, 0x2a2a2e, 0x2c2622]);
    B = t([0x5c5650, 0x3a383a, 0x6a6258]);
    C = t(WAIST);
  } else if (['man', 'stout', 'gent', 'old', 'boater', 'muffled'].includes(kind)) {
    A = t(COAT);
    B = r() < 0.3 ? A : t(LEGS);
    C = t(WAIST);
  } else if (kind === 'lady' || kind === 'pram') {
    A = r() < 0.3 ? t(GOWN) : t(BLOUSE);
    B = t(GOWN);
    C = t([0x5a2c2c, 0x2c3446, 0x2a282a, 0x3c4a3a]);
  } else if (kind === 'matron') {
    A = t(GOWN);
    B = t(GOWN);
    C = t(BONNET);
  } else {
    A = t(BLOUSE);
    B = t(GOWN);
    C = t(kind === 'granny' ? BONNET : SHAWL);
  }
  return {
    kind,
    A,
    B,
    C,
    size: child
      ? 0.84 + 0.26 * r()
      : (/^(woman|lady|mill|matron|granny|maid|pram)$/.test(kind) ? 0.93 : 0.95) + 0.11 * r(),
    broad: 16 * step,
  };
}
// Whoever is drawn by the clock alone, without a memory: the same number always gives the same person.
const kept = new Map();
export function someone(life, who, n) {
  const key = who + (n & 63) + time(life.season);
  let p = kept.get(key);
  if (!p || p.life !== life) {
    let h = (n & 63) * 7919 + who.length * 131 + 17;
    const r = () => (h = (h * 16807) % 2147483647) / 2147483647;
    r();
    r();
    kept.set(key, (p = dress(life, who, r)));
    p.life = life;
  }
  return p;
}
