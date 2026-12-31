// A cider press: the mill house with its loft for the fruit, a lower press room, a cask shed, and the apples lying in
// heaps in the yard. Street along y = 0, everything inside 0..W by 0..D, metres. X() turns the plan about for every
// second press.
const LOOKS = {
  stone: {
    built: [1780, 1885],
    wall: 'stone',
    hex: [0xa09684, 0x948c80],
    slate: [0x545860, 0x585c5c],
    trim: [0xbcb09c],
  },
  brick: {
    built: [1840, 1914],
    wall: 'brick',
    hex: [0x94543e, 0x8c4c3a],
    slate: [0x8a4c36, 0x945640],
    trim: [0xb0a48e],
  },
};

/** @type {import('../../../contracts').Drawing} */
export default function press(s, r, W, D, st, kit) {
  const c = kit.start(s, r, W, D, st, LOOKS),
    { m, mx: X, R2, busy } = c.grow(),
    back = D - 1.4,
    deep = Math.min(9, D * 0.34),
    split = W * 0.6;
  kit.yard(c, 'dirt', 0x7f745f);
  kit.worn(c, 5);
  kit.ruts(c, [[X(W * 0.45), 0], [X(W * 0.45), D * 0.3], [X(W * 0.7), D * 0.45]]); // prettier-ignore

  // The mill house, where a horse walks the stone round. The fruit goes up into the loft
  const [a0, a1] = R2(1.4, split),
    mill = kit.block(c, a0, back - deep, a1, back, 5.4, 2, { bay: 3.4, w: 0.9, h: 1.1, sill: 1, quoin: m.trim });
  kit.pitch(c, mill, { axis: 'x', rise: deep * 0.42, ridge: m.trim });
  kit.arched(mill.F[0], m, mill.F[0].W * 0.3, 2.8, 3, { arch: 1, open: busy });
  kit.hoist(c, mill.F[0], mill.F[0].W * 0.72, 5.4, 2, 2.7, { d: 0.9 });

  // The press room beside it, lower, with a hearth
  const [b0, b1] = R2(split + 0.05, W - 1.4),
    room = kit.block(c, b0, back - deep + 1.6, b1, back, 3.3, 1, { bay: 2.8, w: 1, h: 1.2, quoin: m.trim });
  kit.pitch(c, room, { axis: 'x', rise: deep * 0.32, ridge: m.trim });
  kit.arched(room.F[0], m, room.F[0].W * 0.5, 2.4, 2.6, { open: busy });
  kit.pots(c, X(W - 2.2), back - deep / 2, 3.2, 3.3 + deep * 0.32 + 1.1);
  if (busy) c.puff(X(W - 2.2), back - deep / 2, 5.4 + deep * 0.32, 0.25);

  // Casks along the side, more of them in a busy year
  for (let i = 0, y = 3; y < back - deep - 2; i++, y += 1.05)
    if (c.q.chance(c.some(0.3, 0.95))) kit.lying(c, X(2.4) - 0.5, y, 0, 0.44, 'x');

  // Heaps of fruit waiting for the mill, and what is left of it afterwards
  const fruit = [0x6a2c1e, 0x75602a, 0x5c5c2c].map(hex =>
      m.M('heap', hex, { c2: kit.srgb(0x6e4a26), size: 0.08, round: 80, plant: 1 }),
    ),
    pomace = m.M('heap', 0x5e4224, { c2: kit.srgb(0x7a5c34), size: 0.05, long: 0.6, plant: 1 });
  for (let i = 0; i < Math.round(c.some(0, 5)); i++)
    kit.heap(
      c,
      X(W - 4 - (i % 2) * 4.4 + c.q.range(-0.6, 0.6)),
      4 + i * 2.1,
      c.q.range(1.4, 2.1),
      1.3,
      0.8,
      fruit[i % 3],
    );
  kit.heap(c, X(5.6), back - deep - 2, 1.6, 1.1, c.kept ? 0.7 : 0.3, pomace);

  if (busy) {
    kit.cart(c, X(W * 0.5), D * 0.42, 0, fruit[0], { horse: true });
    for (let i = 0; i < 4 * c.work; i++) kit.barrel(c, X(split + 1 + i), back - deep + 0.5);
    kit.hands(c, 4, X(W * 0.5) - 4, D * 0.3, X(W * 0.5) + 4, D * 0.55);
  }
  kit.wall(c, X(0.4), 0.6, X(0.4), back, 1.5);
  kit.wall(c, X(W - 0.4), 0.6, X(W - 0.4), back, 1.5);
  kit.tree(c, X(W - 2.4), 2.6, 4.2);
  kit.neglect(c, { blocks: [mill, room] });
  return 5.4 + deep * 0.42;
}
