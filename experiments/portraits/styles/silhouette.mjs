// Heads cut out of black paper, with fine lines in bronze for hair, ear and dress, as the cutters at the seaside and in
// the market halls did them. Only numbers and curves: anybody, any age, no file at all.
//   silhouette({ key, ... }, W, H, px)     CUT: what can be said of a person
import { canvas, clamp, clouds, dice, mix, noise, paint, pen, trace } from '../image.mjs';

export const CUT = {
  staff: { woman: 1, age: 46, nose: 0.25, hook: 0.3, tip: 0.1, lips: -0.3, chin: 0.25, fat: 0.3, hair: 'up', collar: 'high', beads: 1, seed: 3 },
  finance: { age: 56, nose: 0.9, hook: 0.8, tip: -0.3, lips: 0, chin: 0, fat: 0.1, hair: 'thin', beard: 1, collar: 'wing', bow: 1, glasses: 1, stoop: 0.5, seed: 5 },
  works: { age: 47, nose: 0.2, hook: 0.1, tip: 0, lips: 0, chin: 0.1, fat: 0.7, neck: 1, hair: 'short', moustache: 1.25, collar: 'turned', hat: 'bowler', seed: 8 },
  planning: { age: 37, nose: 0.3, hook: -0.5, tip: 0.9, lips: 0.2, chin: 0.9, fat: 0, hair: 'parted', collar: 'turned', tie: 1, lift: 0.5, seed: 11 },
  candidate: { woman: 1, age: 27, nose: -0.2, hook: -0.2, tip: 0.7, lips: 0.7, chin: 0.2, fat: 0, hair: 'curls', collar: 'stock', sleeves: 1, seed: 14 },
};
const GOLD = '#c8a25c';

function person(q) {
  const old = clamp((q.age - 30) / 40),
    w = q.woman ?? 0,
    n = q.nose ?? 0,
    k = q.hook ?? 0,
    t = q.tip ?? 0,
    l = q.lips ?? 0,
    c = q.chin ?? 0,
    f = (q.fat ?? 0) + old * 0.35,
    b = w ? 0.2 : 1,
    N = q.neck ?? 0,
    s = (q.stoop ?? 0) + old * 0.3;
  const face = [
    [600, 196], [660 - 6 * b, 252], [692 - 9 * b, 326], [702 - 4 * b, 388], [704 + 9 * b, 424], [692 - 2 * b, 455],
    [706 + 9 * k, 490], [724 + 13 * k + 8 * n, 522 + 3 * n], [743 + 8 * k + 15 * n - 3 * t, 550 + 6 * n - 10 * t], [754 + 17 * n, 568 + 8 * n - 13 * t], [752 + 16 * n, 583 + 8 * n - 11 * t], [738 + 9 * n, 596 + 6 * n - 5 * t],
    [716 + 2 * n, 604], [711, 620], [724 + 7 * l, 638], [725 + 8 * l, 651], [706, 662], [718 + 8 * l, 674], [713 + 5 * l, 690],
    [698, 704], [704 + 17 * c, 730], [697 + 16 * c, 758], [666 + 6 * c, 779 + 6 * f],
    [618, 786 + 34 * f], [566 + 12 * N, 806 + 34 * f], [538 + 22 * N, 850 + 16 * f], [534 + 26 * N, 905], [556 + 20 * N, 960],
  ];
  const back = [[322 - 26 * N - 6 * s, 850], [318 - 22 * N - 4 * s, 770], [292 - 8 * N, 690], [236, 600], [200, 480], [208, 360], [262, 252], [368, 180], [490, 160]];
  const body = w
    ? [[556, 940], [604, 985], [676, 1040], [716, 1110], [722, 1190], [640, 1235], [300, 1235], [176, 1190], [168, 1110], [204, 1035], [268, 975], [318, 930]]
    : [[560, 930], [622, 985], [712, 1046], [762, 1120], [776, 1200], [700, 1240], [250, 1240], [120, 1200], [116, 1110], [170, 1010], [256 - 14 * s, 930], [308 - 16 * s, 870]];
  return { old, w, f, face, back, body, out: [...face, ...back] };
}
const path = (x, pts, closed = true) => {
  x.beginPath();
  trace(x, pts, true, closed);
};
// Lines that run between two others, like hair
function between(x, a, b, n, roll, { from = 0, to = 1, skip = 0.12, width = 2.4 } = {}) {
  const at = (p, t) => {
    const i = clamp(t, 0, 0.9999) * (p.length - 1),
      j = i | 0,
      u = i - j,
      g = (m) => p[clamp(m, 0, p.length - 1)],
      h = (m) => 0.5 * (2 * g(j)[m] + (g(j + 1)[m] - g(j - 1)[m]) * u + (2 * g(j - 1)[m] - 5 * g(j)[m] + 4 * g(j + 1)[m] - g(j + 2)[m]) * u * u + (3 * g(j)[m] - g(j - 1)[m] - 3 * g(j + 1)[m] + g(j + 2)[m]) * u * u * u);
    return [h(0), h(1)];
  };
  for (let i = 0; i < n; i++) {
    if (roll() < skip) continue;
    const v = (i + 0.5 + (roll() - 0.5) * 0.5) / n,
      s = from + roll() * 0.1,
      e = to - roll() * 0.22,
      w = width * (0.6 + roll() * 0.7),
      M = 26;
    // Each line swells in the middle, as a brush leaves it
    for (let k = 0; k < M; k++) {
      const t0 = mix(s, e, k / M),
        t1 = mix(s, e, (k + 1.2) / M),
        p = at(a, t0),
        q = at(b, t0),
        p1 = at(a, t1),
        q1 = at(b, t1);
      x.lineWidth = w * (0.25 + Math.sin((Math.PI * (k + 0.5)) / M));
      x.beginPath();
      x.moveTo(mix(p[0], q[0], v), mix(p[1], q[1], v));
      x.lineTo(mix(p1[0], q1[0], v), mix(p1[1], q1[1], v));
      x.stroke();
    }
  }
}
// An edge of small locks, cut with the points of the scissors
const locks = (pts, size, roll, closed = true) => {
  const o = [];
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i],
      b = pts[(i + 1) % n],
      d = Math.hypot(b[0] - a[0], b[1] - a[1]),
      m = Math.max(1, Math.round(d / (size * 2.9)));
    for (let k = 0; k < m; k++) {
      const t = k / m,
        nx = (b[1] - a[1]) / d,
        ny = -(b[0] - a[0]) / d,
        r = size * (0.5 + roll());
      for (const [f, g] of [[0, 0], [0.22, 0.75], [0.55, 1], [0.85, 0.6]]) o.push([mix(a[0], b[0], t + (f * (0.9 + roll() * 0.2)) / m) + nx * r * g, mix(a[1], b[1], t + f / m) + ny * r * g]);
    }
  }
  return o;
};
function cut(x, q, ink, fine) {
  const p = person(q),
    roll = dice(q.seed * 97),
    dark = () => ((x.fillStyle = ink), (x.strokeStyle = ink)),
    gold = (w = 2.6) => ((x.strokeStyle = GOLD), (x.lineWidth = w * fine), (x.lineCap = 'round'), (x.globalAlpha = 0.92)),
    PAPER = '#efe5cd';
  const lift = (q.lift ?? 0) * 0.05 - ((q.stoop ?? 0) + p.old * 0.3) * 0.035;
  dark();
  path(x, p.body);
  x.fill();
  // The collar lets the card show through
  const neckline = () => {
    if (q.collar === 'wing' || q.collar === 'turned') {
      x.fillStyle = PAPER;
      path(x, [[310, 846], [420, 880], [545, 868], [566, 915], [574, 965], [470, 985], [360, 955], [300, 905]]);
      x.fill();
      dark();
      if (q.bow) (path(x, [[548, 930], [604, 902], [622, 940], [610, 985], [566, 968]]), x.fill());
      else if (q.tie || q.collar === 'turned') (path(x, [[548, 938], [590, 950], [640, 1040], [600, 1050], [552, 985]]), x.fill());
    } else if (q.collar === 'stock') {
      x.fillStyle = PAPER;
      path(x, [[322, 838], [430, 868], [556, 846], [572, 900], [600, 965], [650, 1030], [560, 1060], [470, 990], [330, 930]]);
      x.fill();
      dark();
    }
  };
  x.save();
  x.translate(430, 900);
  x.rotate(-lift);
  x.translate(-430, -900);
  path(x, [...p.face, [520, 1000], [360, 1000], ...p.back]);
  x.fill();
  const scalp = [[640, 236], [560, 176], [460, 158], [360, 176], [262, 248], [206, 356], [200, 480], [238, 606], [296, 704]],
    line = [[650, 280], [590, 330], [566, 400], [556, 470], [470, 452], [410, 500], [396, 590], [372, 680], [330, 730]];
  if (q.hair === 'short' || q.hair === 'parted' || q.hair === 'thin') {
    const g = q.hair === 'thin' ? 5 : q.hair === 'parted' ? 24 : 14,
      top = scalp.map(([a, b], i) => {
        const d = Math.hypot(a - 440, b - 460);
        const r = i < 1 ? g * (q.hair === 'parted' ? 1.5 : 0.3) : g;
        return [a + ((a - 440) / d) * r, b + ((b - 460) / d) * r];
      });
    path(x, [...(q.hair === 'parted' ? [[690, 262], [668, 212]] : []), ...top, [420, 640], [520, 420]]);
    x.fill();
    if (!q.hat) {
      gold();
      const start = q.hair === 'thin' ? 0.28 : 0.02;
      between(x, top.map(([a, b]) => [mix(a, 440, 0.045), mix(b, 460, 0.045)]), line, q.hair === 'thin' ? 9 : 13, roll, { from: start, width: 2.9 * fine });
    } else {
      gold();
      between(x, scalp.map(([a, b]) => [mix(a, 440, 0.05), mix(b, 460, 0.05)]), line, 11, roll, { from: 0.62, to: 1.06, width: 2.9 * fine });
    }
    x.globalAlpha = 1;
    dark();
  }
  if (q.hair === 'up') {
    const roll1 = [[694, 300], [704, 246], [668, 176], [580, 120], [470, 98], [352, 112], [248, 176], [182, 288], [174, 420], [206, 560], [272, 680], [330, 742], [420, 600], [560, 380]];
    path(x, roll1);
    x.fill();
    path(x, locks([[318, 140], [330, 66], [404, 26], [486, 40], [520, 100], [470, 150], [390, 168]], 5, roll));
    x.fill();
    gold();
    between(x, [[690, 292], [682, 232], [600, 146], [470, 116], [352, 130], [250, 196], [200, 320], [206, 460], [262, 640]], [[676, 318], [610, 330], [548, 370], [500, 410], [430, 430], [380, 480], [352, 560], [330, 640], [320, 716]], 15, roll, { width: 3 * fine });
    between(x, [[336, 128], [352, 70], [420, 42], [490, 60], [506, 110]], [[372, 150], [390, 112], [430, 96], [466, 104], [476, 130]], 6, roll, { width: 2.6 * fine });
    x.globalAlpha = 1;
    dark();
  }
  if (q.hair === 'curls') {
    const hull = [[700, 330], [716, 268], [690, 196], [610, 130], [500, 96], [380, 104], [270, 160], [196, 262], [176, 390], [196, 520], [250, 640], [330, 730], [430, 600], [560, 400]];
    path(x, locks(hull, 13, roll));
    x.fill();
    path(x, locks([[300, 130], [312, 62], [380, 24], [452, 44], [470, 110], [400, 150]], 11, roll));
    x.fill();
    x.save();
    path(x, hull.map(([a, b]) => [mix(a, 440, 0.05), mix(b, 420, 0.05)]));
    x.clip();
    gold();
    for (let i = 0; i < 64; i++) {
      const a = 2.25 + roll() * 3.6,
        d = 165 + roll() * 165,
        X = 445 + Math.cos(a) * d * 0.86,
        Y = 430 + Math.sin(a) * d * 0.98,
        r = 13 + roll() * 15,
        s = roll() * 6.3;
      if (X > 540 && Y > 260 + (700 - X) * 0.5) continue;
      x.beginPath();
      for (let k = 0; k <= 14; k++) {
        const u = s + k * 0.42,
          e = r * (1 - k / 20);
        k ? x.lineTo(X + Math.cos(u) * e, Y + Math.sin(u) * e) : x.moveTo(X + Math.cos(u) * e, Y + Math.sin(u) * e);
      }
      x.lineWidth = (1.6 + roll() * 1.5) * fine;
      x.stroke();
    }
    x.restore();
    x.globalAlpha = 1;
    dark();
  }
  // Ear
  if (q.hair !== 'curls') {
    gold(3.2);
    path(x, [[470, 560], [446, 520], [444, 470], [474, 444], [508, 456], [512, 496], [494, 530], [486, 566], [470, 572]], false);
    x.stroke();
    x.lineWidth *= 0.7;
    path(x, [[466, 498], [480, 470], [498, 480], [488, 510], [474, 528]], false);
    x.stroke();
    x.globalAlpha = 1;
  }
  if (q.beard) {
    dark();
    path(x, locks([[700, 612], [748, 618], [786, 652], [778, 700], [768, 770], [730, 846], [668, 884], [606, 866], [556, 800], [520, 690], [500, 590], [540, 560], [620, 640]], 8, roll));
    x.fill();
    gold();
    between(x, [[716, 622], [760, 640], [772, 690], [756, 770], [700, 860]], [[520, 590], [536, 680], [570, 770], [610, 830], [650, 872]], 15, roll, { from: 0.06, width: 2.9 * fine });
    x.globalAlpha = 1;
  }
  if (q.moustache) {
    const m = q.moustache;
    dark();
    path(x, [[690, 610], [726, 604], [752 + 10 * m, 620], [770 + 12 * m, 650], [762 + 10 * m, 676 + 10 * m], [738, 664], [704, 664], [676, 640]]);
    x.fill();
    gold(2.2);
    between(x, [[700, 614], [736, 614], [764, 634], [768 + 8 * m, 668]], [[694, 640], [722, 646], [744, 654], [756, 668]], 6, roll, { width: 2.4 * fine });
    x.globalAlpha = 1;
  }
  if (q.glasses) {
    gold(4);
    x.beginPath();
    x.ellipse(716, 470, 15, 31, 0.06, 0, 7);
    x.moveTo(702, 462);
    x.quadraticCurveTo(600, 448, 500, 452);
    x.stroke();
    x.globalAlpha = 1;
  }
  // Jaw and the corner of the mouth, just told
  gold(2.2);
  x.globalAlpha = 0.6;
  if (!q.beard) {
    path(x, [[520, 640], [560, 716 + 14 * p.f], [630, 756 + 12 * p.f]], false);
    x.stroke();
  }
  x.globalAlpha = 1;
  if (q.hat === 'bowler') {
    dark();
    path(x, [[196, 352], [190, 250], [236, 140], [340, 76], [470, 62], [590, 92], [664, 170], [690, 268], [700, 318], [560, 330], [340, 352]]);
    x.fill();
    path(x, [[140, 352], [176, 332], [330, 346], [520, 322], [690, 290], [790, 250], [822, 262], [800, 296], [700, 338], [540, 366], [330, 390], [190, 388]]);
    x.fill();
    gold(3);
    path(x, [[196, 330], [340, 330], [520, 304], [686, 262]], false);
    x.stroke();
    path(x, [[194, 296], [340, 292], [520, 266], [676, 222]], false);
    x.stroke();
    x.lineWidth *= 0.8;
    path(x, [[160, 356], [330, 372], [530, 346], [700, 312], [806, 270]], false);
    x.stroke();
    x.globalAlpha = 0.75;
    path(x, [[262, 214], [310, 136], [400, 98]], false);
    x.stroke();
    x.globalAlpha = 1;
  }
  x.restore();
  neckline();
  // Dress
  gold(2.8);
  const ln = (...pts) => (path(x, pts, false), x.stroke());
  if (q.collar === 'high') {
    ln([318, 862], [420, 892], [556, 862]);
    ln([300, 912], [420, 944], [570, 916]);
    x.fillStyle = GOLD;
    for (let i = 0; i < 11; i++) {
      const t = i / 10,
        X = mix(326, 556, t),
        Y = 842 + Math.sin(t * Math.PI) * 26 - t * 4;
      x.beginPath();
      x.arc(X, Y, 6.2 * Math.sqrt(fine), 0, 7);
      x.fill();
    }
    for (let i = 0; i < 46; i++) {
      const X = 210 + roll() * 470,
        Y = 985 + roll() * 190;
      x.beginPath();
      x.ellipse(X, Y, 10, 5.5, 0.5, 0, 7);
      x.lineWidth = 1.7 * fine;
      x.stroke();
    }
  } else if (q.collar === 'stock') {
    ln([572, 925], [470, 1000], [452, 1100], [470, 1235]);
    ln([330, 940], [380, 1030], [400, 1130], [404, 1235]);
    x.strokeStyle = '#8d8064';
    x.lineWidth = 2.4 * fine;
    ln([326, 872], [430, 902], [566, 882]);
    ln([330, 902], [440, 936], [586, 922]);
    x.fillStyle = GOLD;
    x.beginPath();
    x.arc(588, 958, 15, 0, 7);
    x.fill();
    gold(2.6);
    for (let i = 0; i < 9; i++) ln([196 + i * 9, 1046 - i * 5], [190 + i * 17, 1100], [206 + i * 20, 1180]);
  } else {
    ln([312, 930], [430, 1010], [520, 1100], [560, 1235]);
    ln([590, 985], [600, 1060], [566, 1130], [560, 1235]);
    ln([312, 930], [330, 1010], [390, 1060], [352, 1092], [440, 1180], [530, 1230]);
    for (const Y of [1172, 1222]) {
      x.beginPath();
      x.arc(604, Y, 8, 0, 7);
      x.stroke();
    }
    if (q.collar === 'wing') ((x.strokeStyle = '#8d8064'), ln([520, 880], [552, 920], [574, 930]));
  }
  x.globalAlpha = 1;
}
export function silhouette(s, W, H, px) {
  const q = s.cut ?? CUT[s.key],
    c = canvas(W * px, H * px),
    x = pen(c),
    small = H < 200,
    tiny = H < 90,
    seed = q.seed * 13;
  const card = paint(W * px, H * px, (X, Y) => {
    const a = X / px,
      b = Y / px,
      r = Math.min(a, b, W - a, H - b),
      n = (noise(a / 1.2, b / 1.2, seed) - 0.5) * 0.035 + (clouds(a / 30, b / 30, seed + 1) - 0.5) * 0.11 - 0.1 * (1 - clamp((r + noise(a / 3, b / 3, 2) * 2) / 4)),
      fox = clamp((clouds(a / 9, b / 9, seed + 5, 3) - 0.75) * 9) * 0.09;
    return [0.945 + n - fox * 0.4, 0.905 + n - fox, 0.81 + n - fox * 1.5];
  });
  x.drawImage(card, 0, 0);
  // Cut larger for a small box
  const k = ((tiny ? 1.06 : small ? 0.98 : 0.84) * H) / 1200,
    ox = W / 2 - (tiny ? 470 : 455) * k,
    oy = tiny ? -H * 0.005 : small ? H * 0.045 : H * 0.085;
  const big = canvas(W * px * 2, H * px * 2),
    y = pen(big);
  y.scale(2 * px, 2 * px);
  y.beginPath();
  if (small) y.rect(0, 0, W, H);
  else y.ellipse(W / 2, H / 2, W / 2 - 15, H / 2 - 15, 0, 0, 7);
  y.clip();
  y.translate(ox, oy);
  y.scale(k, k);
  cut(y, q, '#17130f', tiny ? 2.0 : small ? 1.5 : 1.0);
  // Paper has a thickness and throws a small shadow; black paper is never quite black
  x.save();
  x.shadowColor = 'rgba(50,25,5,.5)';
  x.shadowBlur = 2 * px;
  x.shadowOffsetX = 0.7 * px;
  x.shadowOffsetY = 1.1 * px;
  x.imageSmoothingQuality = 'high';
  x.drawImage(big, 0, 0, W * px, H * px);
  x.restore();
  const im = x.getImageData(0, 0, W * px, H * px),
    d = im.data;
  for (let Y = 0, i = 0; Y < H * px; Y++)
    for (let X = 0; X < W * px; X++, i += 4) {
      const l = d[i] + d[i + 1] + d[i + 2];
      if (l < 170) {
        const g = (noise(X / px / 0.9, Y / px / 0.9, 5) - 0.5) * 9 + (clouds(X / px / 18, Y / px / 30, 6) - 0.35) * 26;
        d[i] += g * 1.05;
        d[i + 1] += g * 0.95;
        d[i + 2] += g * 0.85;
      }
    }
  x.putImageData(im, 0, 0);
  if (!small) {
    x.scale(px, px);
    for (const [o, w, col] of [[9, 2.6, '#1d1813'], [13, 0.8, '#a07c3c']]) {
      x.strokeStyle = col;
      x.lineWidth = w;
      x.beginPath();
      x.ellipse(W / 2, H / 2, W / 2 - o, H / 2 - o, 0, 0, 7);
      x.stroke();
    }
  } else if (!tiny) {
    x.scale(px, px);
    x.strokeStyle = '#a07c3c';
    x.lineWidth = 0.8;
    x.strokeRect(4.5, 4.5, W - 9, H - 9);
  }
  return c;
}
// Somebody new, from a number
export function anybody(n) {
  const r = dice(n * 7919 + 3),
    w = r() < 0.45 ? 1 : 0,
    age = 22 + r() * 48,
    pick = (a) => a[(r() * a.length) | 0],
    s = (k = 1) => (r() + r() - 1) * k;
  return {
    woman: w, age, nose: s(1.1), hook: s(1), tip: s(1), lips: s(0.9), chin: s(1), fat: r() * 0.9, neck: w ? 0 : r() * 0.8, stoop: age > 50 ? r() * 0.7 : 0, lift: s(0.5), seed: n + 20,
    hair: w ? pick(['up', 'up', 'curls']) : age > 50 ? pick(['thin', 'short']) : pick(['short', 'parted', 'short']),
    beard: !w && r() < (age > 45 ? 0.5 : 0.15) ? 1 : 0, moustache: !w && r() < 0.55 ? 0.6 + r() * 0.8 : 0, glasses: r() < 0.22 ? 1 : 0, hat: !w && r() < 0.3 ? 'bowler' : 0,
    collar: w ? pick(['high', 'stock']) : pick(['wing', 'turned']), bow: r() < 0.4 ? 1 : 0, tie: 1,
  };
}
