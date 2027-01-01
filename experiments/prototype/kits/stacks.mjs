// Building stuff as the carter left it: bricks laid course on course, slates on edge, planks on sticks. Each piece is
// its own, a little out of line. For kits and for life/building.mjs.
//   const S = stacks(s, r, { brick: [hex, ...] });  S.bricks([x, y], long, wide, high, angle);  S.slates([x, y], many,
//   angle);  S.planks([x, y], long, wide in planks, high in planks, angle);  S.heap([x, y], radius, high, material,
//   size of a lump)
// s: a Scene, or anything with material() and quad2(). r: a random function. Nothing lies lower than 5 cm, or the
// ground's painter would take it for ground.
import { srgb } from '../../buildings/shade.mjs';
const BRICK = [0xa9552f, 0x964827, 0xb66238, 0x843d26, 0xc07446],
  SLATE = [0x4c505a, 0x40444c, 0x585a62],
  DEAL = [0xb39a6c, 0xa58a5e, 0xc0a87a];
export function stacks(s, r, { brick = BRICK, slate = SLATE, deal = DEAL } = {}) {
  const made = {},
    M = (k, L, age) => (made[k] ||= L.map(h => s.material({ type: 'rough', c: srgb(h), board: 0, age }))),
    clay = () => M('clay', brick, 0.2),
    any = L => L[Math.floor(r() * L.length)];
  // One block, turned by a about its middle.
  const block = (x, y, z, l, w, h, a, m) => {
      const C = Math.cos(a),
        S = Math.sin(a),
        Q = [
          [-l, -w],
          [l, -w],
          [l, w],
          [-l, w],
        ].map(([i, j]) => [x + (C * i - S * j) / 2, y + (S * i + C * j) / 2]);
      for (let i = 0; i < 4; i++) {
        const p = Q[i],
          q = Q[(i + 1) % 4];
        s.quad2([...p, z], [...q, z], [...q, z + h], [...p, z + h], m, r());
      }
      s.quad2(...Q.map(q => [...q, z + h]), m, r());
    },
    B = 0.235,
    D = 0.115,
    T = 0.078;
  return {
    block,
    brick: (x, y, z, a) => block(x, y, z, B, D, T - 0.006, a, any(clay())),
    // Headers and stretchers by turns, the top courses begun on, a few that fell off. loose: how many of those.
    bricks(c, l, w, H, a, loose = 7) {
      const n = Math.max(1, Math.round(H / T)),
        C = Math.cos(a),
        S = Math.sin(a),
        at = (u, v) => [c[0] + C * u - S * v, c[1] + S * u + C * v];
      for (let i = 0; i < n; i++) {
        const z = 0.02 + i * T,
          last = i > n - 3,
          along = i % 2 === 0,
          du = (along ? B : D) + 0.012,
          dv = (along ? D : B) + 0.012,
          nu = Math.round(l / du),
          nv = Math.round(w / dv);
        for (let q = 0; q < nu; q++)
          for (let k = 0; k < nv; k++) {
            if ((!last && q && k && q < nu - 1 && k < nv - 1) || (last && n > 1 && r() < (i === n - 1 ? 0.62 : 0.24)))
              continue;
            const [x, y] = at(
              (q - (nu - 1) / 2) * du + (r() - 0.5) * 0.022,
              (k - (nv - 1) / 2) * dv + (r() - 0.5) * 0.022,
            );
            block(
              x,
              y,
              n === 1 ? 0.055 : z,
              along ? B : D,
              along ? D : B,
              T - 0.006,
              a + (r() - 0.5) * 0.05,
              clay()[Math.floor(r() * r() * brick.length)],
            );
          }
      }
      if (n > 3)
        s.quad2(
          ...[
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([i, j]) => [...at(i * l * 0.45, j * w * 0.42), 0.02 + (n - 2) * T]),
          clay().at(-2),
          0.4,
        );
      for (let i = 0; i < loose; i++) {
        const t = r() * 6.283,
          k = 1.05 + r() * 0.5,
          [x, y] = at(Math.cos(t) * l * 0.55 * k, Math.sin(t) * w * 0.7 * k);
        this.brick(x, y, 0.055, r() * 6.283);
      }
    },
    slates(c, n, a) {
      const C = Math.cos(a),
        S = Math.sin(a),
        L = M('slate', slate, 0.3);
      for (let i = 0; i < n; i++) {
        const u = (i - n / 2) * 0.034,
          h = 0.44 + (r() - 0.5) * 0.05,
          w = 0.27 + (r() - 0.5) * 0.03,
          t = 0.1 + (r() - 0.5) * 0.05,
          P = (x, y, z) => [c[0] + C * x - S * y, c[1] + S * x + C * y, z],
          m = L[i % L.length];
        s.quad2(P(u, -w, 0.02), P(u, w, 0.02), P(u + t, w, h), P(u + t, -w, h), m, r());
        if (i === n - 1 || i === 0) s.quad2(P(u, w, 0.02), P(u, -w, 0.02), P(u + t, -w, h), P(u + t, w, h), m, r());
        s.quad2(P(u + t, -w, h), P(u + t, w, h), P(u + t - 0.03, w, h + 0.004), P(u + t - 0.03, -w, h + 0.004), m, r());
        for (const e of [-w, w])
          s.quad2(P(u, e, 0.02), P(u - 0.03, e, 0.02), P(u + t - 0.03, e, h), P(u + t, e, h), m, r());
      }
    },
    planks(c, L, nw, nh, a) {
      const C = Math.cos(a),
        S = Math.sin(a),
        K = M('deal', deal, 0.25);
      for (const u of [-L * 0.34, L * 0.32]) block(c[0] + C * u, c[1] + S * u, 0, 0.08, nw * 0.2 + 0.1, 0.13, a, K[1]);
      for (let j = 0; j < nh; j++)
        for (let i = 0; i < nw; i++) {
          if (j === nh - 1 && nh > 1 && r() < 0.35) continue;
          const v = (i - (nw - 1) / 2) * 0.19 + (r() - 0.5) * 0.04,
            u = (r() - 0.5) * 0.35;
          block(
            c[0] + C * u - S * v,
            c[1] + S * u + C * v,
            0.13 + j * 0.062,
            L * (0.86 + 0.2 * r()),
            0.165,
            0.045,
            a + (r() - 0.5) * 0.035,
            any(K),
          );
        }
    },
    // What was tipped or thrown up: steep in the middle, slumped to a flat apron with an uneven rim, bitten into on the
    // side the shovels work from, with lumps on it and round it. big: how large its lumps are.
    heap(c, R, H, m, big = 0.07) {
      if (!(H > 0.03)) return;
      const n = 16,
        rows = [
          [1, 0.055],
          [0.86, 0.1],
          [0.68, 0.33],
          [0.48, 0.64],
          [0.28, 0.88],
          [0.1, 1],
        ],
        turn = r() * 6.283,
        oval = 0.74 + 0.2 * r(),
        rim = Array.from({ length: n }, () => 0.84 + 0.3 * r()),
        from = s.n,
        bite = Math.floor(r() * n),
        lean = [(r() - 0.5) * 0.3 * R, (r() - 0.5) * 0.3 * R];
      const P = rows.map(([k, h], q) =>
          Array.from({ length: n }, (_, i) => {
            const a = turn + (i / n) * 6.283,
              near = Math.min(Math.abs(i - bite), n - Math.abs(i - bite)),
              cut = near < 3 && q > 0 && q < 5 ? 0.82 + 0.06 * near : 1,
              l = R * k * (rim[i] * k + (1 - k)) * cut * (0.95 + 0.1 * r());
            return [
              c[0] + Math.cos(a) * l + lean[0] * (1 - k),
              c[1] + Math.sin(a) * l * oval + lean[1] * (1 - k),
              Math.max(0.055, H * h * (q > 1 ? 0.9 + 0.2 * r() : 1)),
            ];
          }),
        ),
        top = [c[0] + lean[0], c[1] + lean[1], H * (0.98 + 0.06 * r())];
      for (let q = 1; q < rows.length; q++)
        for (let i = 0; i < n; i++) {
          const e = (i + 1) % n;
          s.quad2(P[q - 1][i], P[q - 1][e], P[q][e], P[q][i], m, r());
        }
      for (let i = 0; i < n; i++) s.tri(P.at(-1)[i], P.at(-1)[(i + 1) % n], top, m, r());
      const lump = (x, y, z, e) => {
        const k = [
            [-e, -e * 0.7, 0],
            [e * 0.8, -e, 0],
            [e, e * 0.6, 0],
            [-e * 0.6, e, 0],
          ].map(v => [x + v[0] * (0.7 + 0.5 * r()), y + v[1] * (0.7 + 0.5 * r()), z]),
          t = [x + (r() - 0.5) * e, y + (r() - 0.5) * e, z + e * (1 + 0.5 * r())];
        for (let i = 0; i < 4; i++) s.tri(k[i], k[(i + 1) % 4], t, m, r());
      };
      for (let i = 0; i < 9 + R * 9; i++) {
        const a = r() * 6.283,
          k = i % 3 ? 1.02 + 0.35 * r() : 0.3 + 0.6 * r(),
          q = Math.min(
            5,
            rows.findIndex(v => v[0] <= k),
          ),
          h = k > 1 ? 0.055 : H * (rows[Math.max(0, q)]?.[1] ?? 0) - big * 0.4;
        lump(
          c[0] + Math.cos(a) * R * k * 0.98 + lean[0] * Math.max(0, 1 - k),
          c[1] + Math.sin(a) * R * k * oval + lean[1] * Math.max(0, 1 - k),
          Math.max(0.055, h),
          big * (0.5 + r()),
        );
      }
      s.smooth(from, 62);
    },
  };
}
