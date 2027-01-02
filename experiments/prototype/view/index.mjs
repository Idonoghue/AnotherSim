// The live 3D view of the region. It draws places from their bakes and the record, follows the record's change log, and
// says what is under the cursor. It never writes to the record.
//   const view = await open(canvas, world);  await view.show('marrable');  each frame: view.follow(world);
//   view.frame();
// Any number of places can be loaded. Each has its own ground, meshes and light, and the one under the camera is drawn.
// Anything slow is a generator run a slice at a time from frame(): the next light round the camera, or a change to a
// building. Only one runs at once, so each starts from a settled scene.
// What the record says stands in a place must be in its picture. Three things see to it: complete() before a place
// takes over, one job for each building that newer news can't push out (check), and guard(), which compares the two
// twice a second, puts right what is missing and notes it in stats.problems.
import { LiveGpu } from './gl.mjs';
import { Town, prepare, within, spanOf } from './town.mjs';
import { Light, Quick } from './light.mjs';
import { skyAt, dayLong, NOONISH } from './sky.mjs';
import { dressOf, weatherOf } from './season.mjs';
import { Stage } from './stage.mjs';
import { tuned } from './keep.mjs';
import { date, mark } from '../record.mjs';
import { crew } from './work.mjs';
import { Cuts } from './cut.mjs';
import { repave } from './paving.mjs';
import { ZOOM_PX, ZOOM_PITCH, dot } from '../../buildings/camera.mjs';
import { SURFACES } from '../kits/land.mjs';
// pixels a metre at the baker's five zooms
const D = Math.PI / 180,
  PPM = ZOOM_PX.map(v => v / (16 * (Math.cos(22.5 * D) + Math.sin(22.5 * D))));
export const NEAREST = 15,
  FURTHEST = 0.85,
  NEAR = [
    [150, 2, 0.25],
    [225, 2.5, 0.25],
    [340, 3.5, 0.25],
    [500, 5, 0.5],
  ]; // NEAR: half width in metres, size of a sky cell, step of the relief map
// COST: milliseconds on an M1 (out/speed2/slices.mjs), only to share work out. KEPT_WORK: how much of it goes into a
// frame while the picture is kept. Such a frame is short, and a new light that filled it up would make it twice as long
// as the one before; so the light round the camera is begun earlier instead, and gets as much of a frame as the speed
// of the pan asks for: see making(). MORE: what a quick pan may put on top, out of what it saves. NEAR_COSTS: all of
// one. SETTLE: frames until a still picture stops changing
const WIDE = 2,
  SCALES = [1, 0.85, 0.72, 0.6, 0.5, 0.42],
  COST = { sun: 3.2, sky: 2.6, skypatch: 0.7, add: 1.8, relief: 0.5, broad: 2.4, wide: 0.8, back: 1.2 },
  KEPT_WORK = 5,
  MORE = 4,
  NEAR_COSTS = 230,
  SETTLE = 44;
const FADE = 450; // milliseconds in which one light takes over from another
// THE DAY GOES ROUND. ROUND is the switch: does the hour go on by itself while time runs? ?day=1 or ?day=0 in the
// page's address goes before it, and open() may be told as well.
// It is a day of the eye, on a clock of its own: the calendar's days fly by far too fast for the sun to follow. It
// never touches the record. light, dark: seconds of play the sun is up and down, whatever the season. step: how many
// degrees the sun goes between two shadow maps, each of which fades into the next. lag: the same for a light that isn't
// on show. every: milliseconds from one picture to the next under a still camera, which glide into each other: see
// slowly() in stage.mjs.
const ROUND = true,
  DAY = { light: 390, dark: 90, step: 0.6, lag: 4, every: 700 },
  apartBy = deg => 1 - Math.cos(deg * D);
// THE PICTURE IS KEPT WHILE THE CAMERA PANS, and only what comes into view or has changed is drawn. KEEP is the switch:
// ?keep=0 or ?keep=1 in the page's address goes before it, and open() may be told as well. How it works, and the
// numbers to tune, in keep.mjs; ?keep=band:9,areas:3 tries others.
const KEEP = false; // until the Windows laptop has had its last look at it: ?keep=1
const EASE = true; // the user's choice, by pictures: see adapt()
// milliseconds a building may wait for its light. Then it is put in as it is, and the light follows
const LATEST = 1000;
export const TILT = [18, 64]; // degrees from straight down, least and most
// Which way the camera looks. turn is in quarter turns and may be any number. The tilt eases between the baker's own
// angles, and `tilt` degrees are added to it.
export function basis(ppm, turn, tilt = 0) {
  let k = 0;
  while (k < 4 && PPM[k + 1] < ppm) k++;
  const t = k > 3 ? 0 : Math.max(0, Math.min(1, Math.log(ppm / PPM[k]) / Math.log(PPM[k + 1] / PPM[k]))),
    p =
      Math.max(TILT[0], Math.min(TILT[1], ZOOM_PITCH[k] + ((ZOOM_PITCH[k + 1] ?? 45) - ZOOM_PITCH[k]) * t + tilt)) * D,
    y = (-67.5 + 90 * turn) * D,
    sy = Math.sin(y),
    cy = Math.cos(y),
    sp = Math.sin(p),
    cp = Math.cos(p);
  return { fwd: [-sp * cy, -sp * sy, -cp], right: [-sy, cy, 0], up: [-cp * cy, -cp * sy, sp] };
}
export { mark };

const inAddress = k => new URLSearchParams(globalThis.location?.search || '').get(k),
  asked = () => {
    const q = inAddress('day');
    return q === null ? null : q !== '0';
  },
  askedKeep = () => {
    const q = inAddress('keep');
    return (q === null ? KEEP : q !== '0') ? tuned(q) : null;
  };
export async function open(
  canvas,
  world,
  {
    url = place => `/bake/${place}${world.region ? `?region=${encodeURIComponent(world.region)}` : ''}`,
    tell = () => {},
    baked = null,
    keep = 1,
    can = () => true,
    round = asked() ?? ROUND,
    kept = askedKeep() /* numbers for keep.mjs, or null to draw every picture whole */,
  } = {},
) {
  const g = new LiveGpu(canvas),
    gl = g.gl;
  try {
    const c = await (await fetch('/experiments/buildings/bounce.json')).json();
    if (c.blk) {
      g.blk = c.blk;
      g.gnd = c.gnd;
    }
  } catch {}
  const work = crew(),
    stage = new Stage(g, kept),
    sites = new Map(),
    stats = {
      frame: 0,
      scale: 1,
      near: 0,
      swaps: 0,
      edits: 0,
      waiting: 0,
      tris: 0,
      buildings: 0,
      slow: [],
      problems: [],
    };
  const cam = { mid: [0, 0, 0], ppm: 5, turn: 0, tilt: 0, speed: [0, 0] };
  let ready = 0;
  const warm = stage.warm(part => {
    ready = part;
  });
  warm.catch(() => {});
  prepare(g, world);
  let going = true,
    puffed = 0,
    here = null,
    W = 1,
    H = 1,
    awake = SETTLE,
    scale = 0,
    forced = 0,
    recent = [],
    calm = 0,
    failed = {},
    lastAt = 0,
    pace = 4,
    drew = false,
    moved = 0;
  // The hour and the time of year. sky({ hour, season, run }) -> { hour, season, month, round, run }: hour 0 to 24;
  // season the time of year as a month, 0 to 12 from the first of January, or null to follow the calendar. round: does
  // the day go round by itself? run: true to let it, false to hold it at its hour. Called with nothing it only answers.
  // The colour of the light and the side it comes from follow at once under the hand, and over a third of a second when
  // the calendar moves them: see dawn(). Shadows moved by hand come from one rough map drawn each frame, and the sets'
  // own maps are drawn again in slices when the hand rests. When only the calendar moves, the new maps are made beside
  // the old.
  let fallen = [0, 0, 0, 0],
    lain = -1e9,
    hour = NOONISH,
    season = null,
    touched = -1e9,
    rough = false,
    quick = null,
    turned = -1e9,
    aim,
    sun;
  const month = () => season ?? date(world).month + 0.5;
  const point = () => {
    aim = skyAt(hour, month());
    aim.month = month();
    g.sowing = Math.floor(aim.month) % 12;
    fallen = weatherOf(date(world).year, aim.month, hour);
    const m = aim.month,
      L = aim.L,
      cold = Math.max(0, Math.cos(((m - 0.6) / 6) * Math.PI));
    L.sat *= 1 - 0.1 * cold;
    L.sun = L.sun.map((v, i) => v * (1 + cold * [-0.05, -0.01, 0.06][i]));
  };
  point();
  sun = aim.sun;
  stage.L = aim.L;
  let held = false,
    ticked = 0,
    chase = 0,
    swift = 0,
    onShow = null,
    hours = [hour, hour],
    next = hour;
  /* onShow: the hour the picture shows under a still camera, a second or so behind. hours: of the two pictures it
   * glides between, and next: of the one being made */
  const loose = () => round && !held && !rough,
    // swift: degrees a millisecond the light moves by. chase: until when the light runs after a jump
    turning = () => loose() && going;
  function march(dt) {
    if (!turning()) return;
    if (aim.month !== month()) {
      if (onShow !== null) {
        hour = onShow;
        stage.halt();
      }
      rephase(aim.month, month());
    }
    const long = dayLong(month()),
      h = Math.abs(((hour - 12.1 + 36) % 24) - 12),
      t = Math.max(0, Math.min(1, (h - long + 0.6) / 1.2)),
      night = t * t * (3 - 2 * t),
      was = aim,
      ms = Math.max(0, Math.min(dt, 100));
    if (!ms) return;
    hour = (hour + ((((1 - night) * 2 * long) / DAY.light + (night * (24 - 2 * long)) / DAY.dark) * ms) / 1000) % 24;
    point();
    if (was.day === aim.day && was.month === aim.month) swift = Math.acos(Math.min(1, dot(was.sun, aim.sun))) / D / ms;
    // UNREST: how much of the running day can be seen in a second. 1 is a shadow's tip, ten metres up, that moves
    // UNREST[0] pixels, or a light that changes by the part UNREST[1]. Below that a kept picture needn't hurry after
    // it, and in the dead of night nothing changes at all.
    const a = was.L,
      b = aim.L,
      most = (p, q) => Math.max(...p.map((v, i) => Math.abs(v - q[i]))) / Math.max(1e-3, ...p),
      one = k => Math.abs((a[k] || 0) - (b[k] || 0));
    unrest =
      was.day !== aim.day
        ? 9
        : Math.max(
            (((10 * swift * 1000 * D) / Math.max(0.05, aim.sun[2]) ** 2) * cam.ppm) / UNREST[0],
            (Math.max(most(a.sun, b.sun), most(a.sky, b.sky), one('lamp'), one('win')) * 1000) / ms / UNREST[1],
          );
  }
  // Another month has another sunrise, up to an hour from the last. The day keeps its place between sunrise and sunset,
  // not the hour, or the sun would leap.
  const rephase = (a, b) => {
    const h = ((hour - 12.1 + 36) % 24) - 12,
      u = Math.abs(h),
      p = dayLong(a),
      q = dayLong(b),
      v = u < p ? (u / p) * q : q + ((u - p) / (12 - p)) * (12 - q);
    hour = (12.1 + Math.sign(h) * v + 24) % 24;
    onShow = null;
  };
  let unrest = 0;
  const UNREST = [2, 0.025],
    gentle = () => !turning() || unrest < 1;
  let sunny = aim.day;
  const toward = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k),
    apart = (a, b) => (Array.isArray(a) ? Math.max(...a.map((v, i) => Math.abs(v - b[i]))) : Math.abs(a - b));
  function dawn(dt, now) {
    if (stage.L === aim.L && sun === aim.sun) return;
    if (turning() && now > chase) {
      stage.L = aim.L;
      sun = aim.sun;
      sunny = aim.day;
      return;
    }
    /* the day itself goes in steps nobody sees */ const k = rough ? 1 : 1 - Math.exp(-Math.min(dt, 100) / 300),
      A = stage.L,
      B = aim.L;
    if (k === 1 || Object.keys(B).every(q => A[q] !== undefined && apart(A[q], B[q]) < 0.002)) stage.L = B;
    else {
      const L = {};
      for (const q in B) L[q] = A[q] === undefined ? B[q] : toward(A[q], B[q], k);
      stage.L = L;
    }
    if (
      k === 1 ||
      sunny !== aim.day /* the sun gives way to the moon while neither gives any light */ ||
      off(sun) < 1e-7
    ) {
      sun = aim.sun;
      sunny = aim.day;
    } else {
      const v = toward(sun, aim.sun, k),
        l = Math.hypot(...v);
      sun = v.map(q => q / l);
    }
    wake();
  }
  // The land's clothes follow the month: at once under the hand, over a second or so when the calendar turns. Leaves,
  // colours and flowers cost nothing; the fields' rows are painted again behind.
  // Snow and frost come and thaw over a second or so as well when the calendar turns, not between one frame and the
  // next.
  function lie(now) {
    const tiny = turning() && stage.winter.every((v, i) => Math.abs(v - fallen[i]) < 0.02),
      far = lain < 0 || !going || season !== null || rough ? 9 : (now - lain) / 1100;
    lain = now;
    if (stage.winter.every((v, i) => v === fallen[i])) return;
    stage.winter = stage.winter.map((v, i) => v + Math.max(-far, Math.min(far, fallen[i] - v)));
    if (!tiny) {
      awake = Math.max(awake, SETTLE);
      stage.keep?.renew();
    }
  }
  let worn = null,
    wornAt = 0,
    sownMo = -1,
    sownAt = 0,
    sowed = 0;
  function wear(now) {
    const to = aim.month;
    let m = worn ?? to;
    if (worn !== null && worn !== to) {
      let d = ((to - worn + 18) % 12) - 6;
      const far = !going || season !== null || rough || Math.abs(d) > 2.5 ? 9 : (now - wornAt) / 900;
      m = Math.abs(d) <= far ? to : (worn + Math.sign(d) * far + 12) % 12;
    }
    wornAt = now;
    if (m === worn) return;
    worn = m;
    const w = (stage.wear = dressOf(m));
    g.show = w.show;
    g.leafy = w.key;
    g.bare = !w.leafy;
    awake = Math.max(awake, SETTLE);
    stage.keep?.renew();
  }
  function sky(o) {
    if (o?.run !== undefined && held === !!o.run) {
      held = !o.run;
      wake();
    }
    if (o && (o.hour !== undefined || o.season !== undefined)) {
      if (Number.isFinite(+o.hour)) {
        onShow = null;
        stage.halt();
      }
      if (Number.isFinite(+o.hour)) hour = +o.hour === 24 ? 24 : ((+o.hour % 24) + 24) % 24;
      if (o.season !== undefined) season = o.season == null ? null : ((+o.season % 12) + 12) % 12;
      const was = sun;
      point();
      if (rough || off(was) > 1e-5 || o.season !== undefined) {
        rough = true;
        touched = performance.now();
        if (here?.turning) {
          here.task.return();
          here.task = null;
          here.turning = false;
        }
      }
      wake();
    }
    return { hour, season, month: month(), frost: fallen[1], snow: fallen[2], round, run: round && !held };
  }
  // off: 0 when two suns are the same, .004 for five degrees
  const off = (a, b = aim.sun) => (a ? 1 - Math.min(1, dot(a, b)) : 9),
    slack = (s, l) =>
      !loose() ? 1e-6 : apartBy(l === (closest(s) || (broad(s) ? s.wide : s.whole)) ? DAY.step : DAY.lag),
    alikeSuns = (a, b) =>
      off(a, b) <
      (loose() && gentle()
        ? apartBy(2.5 * DAY.step)
        : 1e-6) /* nobody sees the one take over from the other in a kept picture */,
    behind = (s, l) => off(l.sun) > slack(s, l) || l.leafy !== g.leafy,
    stale = s => [s.whole, s.near].some(l => l && (behind(s, l) || l.bare !== g.bare));
  function* face(s) {
    s.turning = true;
    const to = aim.sun,
      over = rough,
      L = [s.near, s.whole].filter(l => l && (over ? off(l.sun, to) > 1e-6 || l.leafy !== g.leafy : behind(s, l)));
    try {
      for (const l of L) yield* l.turn(to, over);
      if (over) {
        rough = false;
        setBy();
      }
      turned = performance.now();
      if (!s.gently) wake();
      for (const l of [s.near, s.whole])
        if (l && l.bare !== g.bare) {
          yield* l.resky();
          wake();
        }
    } finally {
      s.turning = false;
    }
  }
  // Below WIDE pixels a metre most of the picture may lie outside the place, where its light sets don't reach: a shadow
  // map of its own, much coarser, goes along with the camera.
  function* widen(s) {
    const R = reach() * 1.25 + 80 + lead();
    if (s.wide && !covers(s)) {
      g.toss(...s.wide.parts);
      s.wide = null;
    }
    /* zoomed out past its edge: a rough map drawn at once stands in for a few frames */ const w = new Quick(g, 3072),
      kept = stage.keep && slid;
    let done = false;
    s.edits = stats.edits;
    try {
      const at = local(s),
        v = cam.speed,
        k = kept ? Math.min(0.6, ((R - reach() - lead()) * 0.7) / (Math.hypot(...v) + 1e-6)) : 0;
      at[0] += v[0] * k;
      at[1] += v[1] * k;
      /* where the camera will be in .6 s, or it has outrun the map by the time that is ready */ yield* w.build(
        s.town,
        aim.sun,
        at,
        R,
        ...(kept ? [24, 'wide'] : []),
      );
      done = true;
    } finally {
      if (!done) w.dispose();
    }
    const like = !!s.wide && s.wide.R === w.R && alikeSuns(s.wide.sun, w.sun) && s.wide.leafy === w.leafy;
    if (s.wide) g.toss(...s.wide.parts);
    s.wide = w;
    if (!rough) setBy();
    if (!s.gently) wake(SETTLE, like);
  }
  // It serves until there is a set round the camera, however near that is by then. It used to go at WIDE, where the
  // widest set doesn't always reach yet: from there on the country lay without a shadow, and all its woods turned
  // bright and dark again.
  // closest: the set round the camera, for as long as it is of use
  const broad = s =>
      !!s.town?.country &&
      (s.near
        ? cam.ppm < WIDE * 0.98 /* so that it is ready when the near set goes */
        : cam.ppm < WIDE || need(s).level < 0),
    closest = s => (cam.ppm >= 1.7 || (cam.ppm > 1.4 && s.town.country && !covers(s)) ? s.near : null);
  const covers = (s, more = 1) => {
    const w = s.wide,
      m = local(s);
    return !!w && w.R > reach() * more + lead() + Math.max(Math.abs(m[0] - w.at[0]), Math.abs(m[1] - w.at[1]));
  };
  let slid = false,
    stood = ''; // slid: did the camera slide when it last moved, rather than zoom or turn?
  const soon = () => (stage.keep && slid ? 1.2 : 1.14); // while the picture is kept, it is made a slice a frame
  // the next step of the day's shadows is made while the last is still coming in, and never two before one is on show
  const narrow = s => {
      if (!broad(s)) return false;
      /* never both: each is large */ const w = s.wide;
      return (
        !w ||
        (behind(s, w) && !rough && now_() - turned > 200 && nextStep(s)) ||
        s.edits !== stats.edits ||
        !covers(s, soon()) /* the next is begun before the edge of this one shows */ ||
        w.R > reach() * 2.6 + lead()
      );
    },
    now_ = () => performance.now(),
    nextStep = s =>
      !turning() ||
      (shown?.s === s &&
        shown.u.sunT === (closest(s) || (broad(s) && s.wide) || s.whole).sunT &&
        (!before || way > 0.8));
  // here_: only what town.tell() and the tiles of ground name looks different, and a kept picture needn't be gone over
  // for it.
  // lead: how much further a kept picture is drawn while the camera pans, in metres. Not while it zooms or turns: those
  // pictures are whole
  const wake = (n = SETTLE, here_ = false) => {
      awake = Math.max(awake, n);
      stage.soften();
      if (here_ !== true) stage.keep?.hurry();
    },
    setBy = () => {
      if (quick) g.toss(...quick.parts);
      quick = null;
    },
    local = s => [cam.mid[0] - s.at[0], cam.mid[1] - s.at[1], cam.mid[2]],
    reach = (more = 0) =>
      Math.hypot(W + 2 * more, (H + 2 * more) / Math.abs(basis(cam.ppm, cam.turn, cam.tilt).fwd[2])) / 2 / cam.ppm,
    lead = () => (stage.keep && slid ? reach(stage.keep.ahead) - reach() : 0);

  // The rough map, for a hand on the clock, and for the first moments of a wide view. The second kind serves for as
  // long as it reaches: drawn again for every frame of zooming out it cost as much as the picture.
  const drawn = (s, m, R) => {
    const q = (quick ||= new Quick(g)).draw(s.town, aim.sun, m, R);
    q.of = null;
    return q;
  };
  const standIn = (s, m) => {
    const q = quick,
      o = q?.of;
    if (
      o &&
      o.town === s.town &&
      o.edits === stats.edits &&
      o.leafy === g.leafy &&
      off(o.sun) < 1e-6 &&
      Math.max(Math.abs(m[0] - o.at[0]), Math.abs(m[1] - o.at[1])) + reach() * 1.02 + lead() < o.R &&
      o.R < reach() * 2.6 + lead()
    )
      return q;
    const R = reach() * 1.25 + 80 + lead();
    drawn(s, m, R).of = { town: s.town, edits: stats.edits, leafy: g.leafy, sun: aim.sun, at: [...m], R };
    return quick;
  };

  // ---- What lies beyond the light round the camera ----
  // A quick hand outruns that light, and where it ended the country lay without a shadow, along a straight line. So a
  // second map stands behind it: coarse, two pixels or so to a texel, but of the sun alone, over a wide stretch of land
  // and made in a few frames. The shaders go over from the one to the other within some metres.
  // It is made as soon as the first light round the camera stands, and again when the camera nears its end, so that it
  // is there before anybody needs it. Its sun may be a little behind.
  // While a kept picture pans, it is made as fine as the light round the camera: a coarse one has no shadows of trunks,
  // and the crowns' lay on the ground by themselves. The sun's map is a twelfth of what such a light costs; the light
  // of the sky, which is the rest, may come later. It reaches less far, and for a zoom the coarse one is made again.
  const BACK = 2048,
    FINE = 4096,
    fineBack = () => !!stage.keep && slidFast() && g.available > 2e8,
    reachesOn = (w, s, ahead = 0) => {
      const m = local(s),
        v = cam.speed;
      return w.R > reach() + lead() + Math.max(...[0, 1].map(k => Math.abs(m[k] + v[k] * ahead - w.at[k])));
    },
    slidFast = () => slid && Math.hypot(...cam.speed) > 1;
  function* behindIt(s) {
    const fine = fineBack(),
      R = reach() * 2.2 + (fine ? 0 : 120),
      at = local(s),
      v = cam.speed,
      k = Math.min(1.5, ((R - reach() - lead()) * 0.6) / (Math.hypot(...v) + 1e-6));
    at[0] += v[0] * k;
    at[1] += v[1] * k;
    const w = new Quick(g, fine ? FINE : BACK);
    w.edits = stats.edits;
    let done = false;
    try {
      yield* w.build(s.town, aim.sun, at, R, 10, 'back', fine ? 'near' : 'far');
      done = true;
    } finally {
      if (!done) w.dispose();
    }
    const late = !s.back || !reachesOn(s.back, s);
    if (s.back) g.toss(...s.back.parts);
    s.back = w;
    if (late && s.near) beyond(s, s.near);
  }
  function shelter(s) {
    // once a frame, a slice at the most. Returns how many
    if (!s.town.country || !closest(s) || !s.near || rough) {
      if (s.backing) {
        s.backing.return();
        s.backing = null;
      }
      if (s.back && !closest(s)) {
        g.toss(...s.back.parts);
        s.back = null;
      }
      return 0;
    }
    if (s.backing?.fine && !slid) {
      s.backing.return();
      s.backing = null;
    } // begun in a pan, and now the camera zooms: that must not pay for it
    const w = s.back,
      fast = slidFast();
    if (
      !s.backing &&
      (!w ||
        !reachesOn(w, s, fast ? 0.7 : 0) ||
        w.R > reach() * 5 + 400 ||
        (w.size < FINE && fineBack()) ||
        ((fast || !s.task) &&
          (off(w.sun) > apartBy(3 * DAY.step) || w.leafy !== g.leafy || (w.edits !== stats.edits && !s.queue.size))))
    )
      s.backing = Object.assign(behindIt(s), { fine: fineBack() });
    if (!s.backing) return 0;
    if (s.backing.next().done) s.backing = null;
    if (fast && stage.keep) owed = Math.min(owed, 0) - 2; // toil() does so much less in this frame
    return 1;
  }

  // ---- One light for another ----
  // Light sets and shadow maps are made beside the ones on show, and nothing may be seen of the moment the new ones
  // take over: they differ a little in their grain, and after a month in where the sun stands. So the shaders hold two
  // lights and go over from one to the other.
  // shown: what lights the picture now, before: what did until a moment ago. One change at a time; whatever comes
  // meanwhile waits. When there is only one, the light round the camera has that of the whole place behind it.
  // What is given up in between goes into the bin (g.toss), and is let go when neither uses it any more.
  let shown = null,
    before = null,
    begun = 0,
    lasts = FADE,
    way = 1,
    bin = [];
  g.toss = (...L) => {
    bin.push(L);
  };
  const lightOf = (s, l, q, near) => {
      const u = l.uniforms();
      if (q) for (const k of ['sunT', 'sunM', 'sunBias']) u[k] = q[k];
      return { s, u, sun: (q || l).sun, lift: near ? 0.06 : 0.3, rim: near ? 1 : 0, at: l.at, R: l.R };
    },
    sameLight = (a, b) => a.u.sunT === b.u.sunT && a.u.sk === b.u.sk && a.rim === b.rim,
    second = u => Object.fromEntries(Object.entries(u).map(([k, v]) => [k + '2', v]));
  function lights(s, m, now) {
    const near = closest(s),
      want = lightOf(
        s,
        near || s.whole,
        rough
          ? drawn(s, m, reach() * 1.15 + 20 + lead())
          : near || !s.town.country
            ? null
            : s.wide && (covers(s) || !broad(s))
              ? s.wide
              : broad(s) || quick?.of?.town === s.town
                ? standIn(s, m)
                : null,
        !!near,
      );
    if (!shown || shown.s !== s) {
      shown = want;
      before = null;
    } else if (sameLight(shown, want)) shown = want;
    else {
      for (const q of [shown, before])
        if (q && q.u.sunT === want.u.sunT) Object.assign(q.u, { sunM: want.u.sunM, sunBias: want.u.sunBias });
      /* the rough map, drawn over itself */ if (!before) {
        before = shown;
        shown = want;
        before.like =
          before.rim === want.rim &&
          !!before.sun &&
          !!want.sun &&
          alikeSuns(before.sun, want.sun) &&
          Math.abs(before.u.sunBias / want.u.sunBias - 1) < 1e-6;
        /* the same light and as fine, only further on */ begun = now;
        lasts = rough ? 150 : flying ? 1500 : FADE;
        way = 0;
        if (before.rim && want.rim && before.u.sk !== want.u.sk) beyond(s, before);
        // The next step of the day: as long as the sun takes to get there. Nobody need draw more often for it.
        if (loose() && before.sun && want.sun && before.rim === want.rim && before.u.sk === want.u.sk) {
          const deg = Math.acos(Math.min(1, dot(before.sun, want.sun))) / D;
          if (deg < 5 * DAY.step) {
            before.slow = true;
            lasts = Math.max(FADE, Math.min(4000, deg / Math.max(swift, 1e-5)));
          }
        }
      } else if (before.slow && !(want.sun && want.u.sk === shown.u.sk)) {
        before.slow = false;
        lasts = 150 / Math.max(0.01, 1 - way);
        begun = now - way * lasts;
      } /* something else is waiting */
    }
    // what lights the picture, for tests
    stats.light = `${shown.rim ? 'near' : shown.u.sunT === s.wide?.sunT ? 'wide' : shown.u.sunT === quick?.sunT ? 'rough' : 'whole'}${before ? ' ' + Math.round(way * 100) + '%' : ''}`;
    if (rough) stage.keep?.renew();
    if (before && !before.slow) wake(SETTLE, before.like);
    const c = s.back || null,
      b = before || (shown.rim ? lightOf(s, s.whole, c) : shown),
      d = (c || s.whole).uniforms?.() || c;
    return {
      ...shown.u,
      ...second(b.u),
      sunT3: d.sunT,
      sunM3: d.sunM,
      sunBias3: d.sunBias,
      back: before && shown.rim && b.rim ? 1 : 0,
      ...(before && shown.rim && before.u.sk === shown.u.sk
        ? (({ sk, ok, lo, sz, cell }) => ({ sk2: sk, ok2: ok, lo2: lo, sz2: sz, cell2: cell }))(s.whole.uniforms())
        : {}),
      // never quite 0: the shaders would leave the new light out altogether, and where the old one doesn't reach there
      // would be no shadow at all. A kept picture holds on to a strip drawn like that
      close: before ? Math.max(way, 0.001) : shown.rim,
      lift: [shown.lift, b.lift],
      rims: [shown.rim, b.rim],
      twin: before && before.u.sk === shown.u.sk ? 1 : 0,
    };
  }
  // What a kept picture shows that lay outside the last light round the camera was lit by the coarse one, and is drawn
  // again as soon as there is a better: when the next light round the camera comes on show, for out there it counts in
  // full from the first moment, and when the coarse map itself has only just come. Asked for by the quarter of the
  // window, in cells of a sixteenth.
  function beyond(s, { at, R }) {
    if (!stage.keep) return;
    const b = basis(cam.ppm, cam.turn, cam.tilt),
      m = local(s),
      lean = [0, 1].map(k => b.up[k] - (b.fwd[k] * b.up[2]) / b.fwd[2]),
      a = stage.keep.ahead,
      f = stage.vw / W,
      w = (W + 2 * a) / 16,
      h = (H + 2 * a) / 16,
      Q = [null, null, null, null];
    for (let j = 0; j < 16; j++)
      for (let i = 0; i < 16; i++) {
        const x = i * w - a,
          y = j * h - a;
        let out = false;
        for (const [c, d] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          const u = (x + c * w - W / 2) / cam.ppm,
            v = (y + d * h - H / 2) / cam.ppm;
          if (Math.max(...[0, 1].map(k => Math.abs(m[k] + b.right[k] * u + lean[k] * v - at[k]))) > R * 0.9) out = true;
        }
        if (!out) continue;
        const k = (i > 7 ? 1 : 0) + (j > 7 ? 2 : 0),
          r = [x, y, x + w, y + h];
        Q[k] = Q[k]
          ? [Math.min(Q[k][0], r[0]), Math.min(Q[k][1], r[1]), Math.max(Q[k][2], r[2]), Math.max(Q[k][3], r[3])]
          : r;
      }
    for (const r of Q) if (r) stage.keep.redraw(r.map(v => v * f));
  }
  function fade(now) {
    if (before && (way = Math.min(1, (now - begun) / lasts)) >= 1) {
      if (before.like && before.rim && !gentle()) stage.keep?.hurry(2);
      /* under a low sun two lights round the camera differ a little: what is kept goes over to the new one now */
      before = null;
    }
    if (bin.length)
      bin = bin.filter(L => {
        if (
          L.some(
            t =>
              t?.tex &&
              (stage.holds(t) || [shown, before].some(q => q && (q.u.sunT === t || q.u.sk === t || q.u.ok === t))),
          )
        )
          return true;
        g.free(...L);
        return false;
      });
  }

  // A place, from its bake, with everything that has happened to it since.
  function load(place) {
    const was = sites.get(place);
    if (was) return was.loading;
    const p = world.places[place];
    if (!p) return Promise.reject(Error(`there is no place called ${place}`));
    const s = {
      id: place,
      at: p.at,
      town: null,
      whole: null,
      near: null,
      next: null,
      task: null,
      queue: new Map(),
      ready: [],
      pave: [],
      read: 0,
      used: 0,
      world: null,
      doing: null,
      tries: new Map(),
      looked: 0,
      unlit: [],
      unlitAt: 0,
    };
    sites.set(place, s);
    return (s.loading = (async () => {
      tell({ place, part: 0, say: `Fetching ${p.name}` });
      // Buildings the record has and the drawing hasn't, or not as they are now, are begun as soon as the ground is
      // known: the workers have time for them while the rest is sent to the card.
      const early = new Map(),
        begin = ids => {
          const drawn = new Set(ids),
            log = baked ? null : new Set(world.log.filter(e => e.type === 'altered').map(e => e.id));
          for (const b of Object.values(world.buildings))
            if (
              b.place === place &&
              b.gone == null &&
              !world.plots[b.plot].far &&
              (!drawn.has(b.id) ||
                (baked ? baked.get(b.id) !== undefined && baked.get(b.id) !== mark(b) : log.has(b.id)))
            ) {
              const q = raise(s, b.id);
              q.catch(() => {});
              early.set(b.id, [mark(b), q]);
            }
        };
      const made = await work(
        'load',
        { place, url: url(place) },
        part => tell({ place, part: part * 0.5, say: `Fetching ${p.name}` }),
        begin,
      );
      tell({ place, part: 0.55, say: `Setting out ${p.name}` });
      const known = b => world.buildings[b] && world.buildings[b].gone == null,
        log = baked ? null : new Set(world.log.filter(e => e.type === 'altered').map(e => e.id)),
        altered = {
          has: id => (baked ? baked.get(id) !== undefined && baked.get(id) !== mark(world.buildings[id]) : log.has(id)),
        };
      s.read = world.log.length;
      s.world = world;
      await stage.begin();
      s.town = new Town(
        g,
        made,
        id => !id.startsWith('bake') && (!known(id) || altered.has(id)),
        true,
        id => world.buildings[id]?.kit,
      );
      /* How much at a time: little while another place is on show, more while the map is, most when there is nothing
       * yet to disturb. */
      const pace_ = () => (!here?.live || here === s ? 2 : performance.now() - lastAt < 150 ? 0 : 1),
        show_ = () => pace_() < 2,
        turn = () => new Promise(requestAnimationFrame);
      {
        let sent = 0,
          t = performance.now(),
          u = t,
          step = 0;
        for (const n of s.town.filling)
          if (
            (slowly('filling ' + step++, u), (u = performance.now()), 0) ||
            (sent += n) > [2.5e6, 1e7, 2e7][pace_()] ||
            performance.now() - t > [4, 8, 14][pace_()]
          ) {
            await turn();
            if (!s.town) throw Error('left behind');
            sent = 0;
            t = u = performance.now();
          }
      }
      const T = s.town;
      s.name = p.name;
      for (const b of T.order) if (world.buildings[b.id]) b.mark = baked?.get(b.id) ?? mark(world.buildings[b.id]);
      /* as it was drawn: it may have changed since this began */ s.loose = T.order.filter(
        b => !world.buildings[b.id],
      ).length;
      // laid out since the drawing was made
      if (T.D.read != null) s.pave = world.log.slice(T.D.read).filter(e => e.type === 'street' || e.type === 'plot');
      await T.region?.(world, place); // the rest of the region, lightly, if town.mjs can draw it
      for (const _ of new Cuts(T, s.at).follow(world, true))
        if (!show_()) {
          await turn();
          if (!s.town) throw Error('left behind');
        } // fields divided since, before any light is made
      // Buildings the record has and the bake hasn't.
      const missing = Object.values(world.buildings).filter(
          b => b.place === place && b.gone == null && !world.plots[b.plot].far && !T.items.has(b.id),
        ),
        many = missing.length;
      for (const b of missing)
        if (early.get(b.id)?.[0] !== mark(b)) {
          const q = raise(s, b.id);
          q.catch(() => {});
          early.set(b.id, [mark(b), q]);
        }
      let done = 0,
        from = performance.now();
      for (const b of missing) {
        // each as it comes, but not many in one frame: a yard takes a millisecond or two to paint
        try {
          const e = early.get(b.id),
            want = mark(b),
            m = await (e && e[0] === want ? e[1] : raise(s, b.id));
          if (!s.town) throw Error('left behind');
          if (performance.now() - from > [4, 8, 14][pace_()]) {
            await turn();
            if (!s.town) throw Error('left behind');
            from = performance.now();
          }
          settle(s, itemOf(T, b.id, m), m, b, null, want);
        } catch (e) {
          if (!s.town) throw e;
          unmade(s, b, e);
        }
        tell({ place, part: 0.55 + (0.15 * ++done) / many, say: `Raising buildings in ${p.name}` });
      }
      if (!show_()) await g.passed();
      const [x0, y0, x1, y1] = T.outer;
      const R = Math.max(x1 - x0, y1 - y0) / 2;
      s.whole = new Light(g, stage.p, T, aim.sun, [(x0 + x1) / 2, (y0 + y1) / 2], {
        R,
        cell: 8,
        step: Math.max(0.5, (2 * R) / 3072),
        sunSize: 4096,
        kind: 'far',
      });
      let n = 0,
        t = performance.now(),
        due = 0,
        sent = null;
      for (const k of s.whole.build()) {
        n++;
        due += COST[k] || 1;
        const p_ = pace_();
        if (due > [5, 14, 40][p_] || performance.now() - t > [4, 8, 14][p_]) {
          // gently, if somebody is looking at another place or the map meanwhile
          tell({ place, part: 0.7 + 0.3 * Math.min(1, n / 90), say: `Lighting ${p.name}` });
          if (p_ < 2) await turn();
          else {
            const before = sent;
            sent = g.passed();
            await before;
            if (!before) await turn();
          }
          /* the card works through one lot while the next is written */ due = 0;
          t = performance.now();
        }
      }
      await sent;
      let over = false;
      const end = warm.finally(() => {
        over = true;
      });
      while (!over) {
        tell({ place, part: ready, say: `Preparing to draw ${p.name}` });
        await Promise.race([end, new Promise(yes => setTimeout(yes, 200))]);
      } // only the first time: the biggest programs are still being compiled
      await complete(s, pace_);
      // everything sent has been worked through, so asking costs nothing
      for (let i = 0, e; i < 6 && (e = gl.getError()); i++)
        if (e === gl.OUT_OF_MEMORY) trouble(`the graphics card had no memory left while ${p.name} was being set out`);
      s.live = true;
      read(s);
      tell({ place, part: 1 });
      wake();
      return s;
    })().catch(e => {
      if (sites.get(place) === s) sites.delete(place);
      try {
        empty(s);
      } catch {}
      trouble(`${p.name}: ${e.message}`);
      throw e;
    }));
  }
  // Give back all it holds. A place that failed half way has to do so too, or each new try finds less room than the
  // last.
  function empty(s) {
    if (shown?.s === s || before?.s === s) shown = before = null;
    if (s.task) {
      s.task.return();
      s.task = null;
    }
    s.backing?.return();
    s.backing = null;
    for (const l of [s.whole, s.near, s.next, s.wide, s.back]) l?.dispose();
    s.wide = s.back = null;
    s.town?.dispose();
    s.whole = s.near = s.next = s.town = s.doing = null;
    s.live = false;
    s.ready = [];
    s.unlit = [];
    s.queue.clear();
  }
  function drop(s) {
    empty(s);
    if (sites.get(s.id) === s) sites.delete(s.id);
  }
  // Places nobody is in or on the way to. One that was still being fetched when the camera went elsewhere is let go
  // here as soon as it has come.
  let awaited = null;
  const tidy = () => {
    for (const q of [...sites.values()]
      .filter(q => q.live && q !== here && q.id !== awaited && q.id !== ahead?.id)
      .sort((a, b) => b.used - a.used)
      .slice(keep - 1))
      drop(q);
  };

  // ---- Nothing of the record may be missing ----
  const standing = b => b && b.gone == null,
    absent = s => {
      const L = [];
      for (const b of Object.values(world.buildings))
        if (b.place === s.id && b.gone == null && !world.plots[b.plot].far && !s.town.items.has(b.id)) L.push(b);
      return L;
    },
    isNew = (s, j) => !j.wild && !!j.m && standing(world.buildings[j.id]) && !s.town.items.has(j.id);
  // A model that couldn't be made or put in: said once, and tried again after 0.6 seconds, 1.2, 2.4 and so on, half a
  // minute at the most.
  function unmade(s, b, e) {
    const t = s.tries.get(b.id) || { n: 0 };
    t.n++;
    t.at = performance.now();
    s.tries.set(b.id, t);
    if (t.n === 1) trouble(`${b.kit} ${b.id} in ${world.places[s.id].name}: ${e.message}`);
  }
  // Built while the place was being set out, or failed the first time. The place takes over only when they are in,
  // unless they keep failing or new ones keep coming: then guard() goes on with it.
  async function complete(s, pace_) {
    for (let n = 0; n < 4; n++) {
      const L = absent(s);
      if (!L.length) return;
      const made = L.map(b => {
        const want = mark(b);
        return raise(s, b.id).then(
          m => ({ id: b.id, want, m, b }),
          e => {
            unmade(s, b, e);
          },
        );
      });
      let from = performance.now();
      for (const q of made) {
        const job = await q;
        if (!s.town) throw Error('left behind');
        if (performance.now() - from > [4, 8, 14][pace_()]) {
          await new Promise(requestAnimationFrame);
          if (!s.town) throw Error('left behind');
          from = performance.now();
        }
        if (job && standing(job.b) && !s.town.items.has(job.id))
          try {
            put(s, job);
          } catch (e) {
            unmade(s, job.b, e);
          }
      }
    }
  }
  // The switch itself, old for new, within one frame. Returns the boxes of ground that changed.
  function exchange(s, job, item, old, L, boxes) {
    const T = s.town,
      ground = [],
      laps = [],
      t0 = performance.now(),
      lap = k => laps.push(`${k} ${Math.round(performance.now() - t0)}`);
    if (old) {
      T.remove(old);
      const b = world.buildings[job.id],
        poly = job.poly || (b && plotOf(s, b));
      if (poly && !item) {
        T.clearPlants(poly, false);
        ground.push(T.plough(poly, { use: 'rough' }));
      }
    }
    if (item && job.wild) {
      item.stage = job.stage;
      T.add(item);
    } else if (item) ground.push(settle(s, item, job.m, job.b, old, job.want));
    lap('ground');
    if (s.queue.get(job.id) === job) s.queue.delete(job.id);
    s.tries.delete(job.id);
    if (world.buildings[job.id] && s.live) check(s, job.id);
    stats.edits++;
    for (const l of L) {
      l.resun(boxes);
      lap('sun');
    }
    shaded(T, boxes);
    if (old) {
      if (s === here && s.live) T.leave(old, performance.now());
      else T.drop(old);
    }
    if (item && s === here && s.live) item.came = performance.now();
    s.laps = `${job.b?.kit || ''} ${laps.join(', ')}`;
    wake(SETTLE, true);
    return ground.filter(Boolean);
  }
  // Its shade falls away from the sun, and what lies in it looks different too.
  const shaded = (T, boxes) => {
    const [x, y, z] = sun || aim.sun;
    for (const b of boxes) {
      const h = Math.min(90, (b.hi[2] - b.lo[2] + 2) / Math.max(0.05, z)),
        d = [-x * h, -y * h];
      T.tell(
        [0, 1].map(k => Math.min(b.lo[k], b.lo[k] + d[k])).concat(b.lo[2] - 4),
        [0, 1].map(k => Math.max(b.hi[k], b.hi[k] + d[k])).concat(b.hi[2]),
      );
    }
  };
  // casts the same shade, near enough
  const alike = (old, item) =>
    !!old &&
    !!item &&
    [0, 1, 2].every(i => Math.abs(old.lo[i] - item.lo[i]) < 0.4 && Math.abs(old.hi[i] - item.hi[i]) < 0.4);
  // Make a change at once. The sun is right in the same frame; the light of the sky round it is owed, and worked out
  // behind.
  function put(s, job) {
    const T = s.town,
      old = T.items.get(job.id);
    if (!old && !job.m) {
      if (s.queue.get(job.id) === job) s.queue.delete(job.id);
      return;
    }
    const item = job.m && itemOf(T, job.id, job.m),
      L = [s.whole, s.near].filter(Boolean),
      boxes = [old, item].filter(Boolean);
    if (item && old?.near)
      try {
        item.near = T.one(item.full, item);
      } catch {
        /* the lighter one will do */
      }
    if (!job.wild && !alike(old, item)) {
      if (!s.unlit.length) s.unlitAt = performance.now();
      s.unlit.push({
        lo: [0, 1, 2].map(i => Math.min(...boxes.map(b => b.lo[i]))),
        hi: [0, 1, 2].map(i => Math.max(...boxes.map(b => b.hi[i]))),
      });
    }
    for (const q of exchange(s, job, item, old, L, boxes)) for (const l of L) if (l.covers(q)) l.reground(q);
  }
  // The light that is owed, for all such changes together. From four on it costs less to do the whole set again than
  // each by itself.
  function* relight(s) {
    const boxes = s.unlit;
    s.unlit = [];
    let done = false;
    const patches = [];
    try {
      for (const l of [s.whole, s.near])
        if (l) {
          const L = boxes.map(b => l.cells([b])).filter(Boolean);
          if (L.length > 3) yield* l.resky();
          else for (const c of L) patches.push([l, yield* l.sky(...c)]);
        }
      yield 'rest';
      done = true;
    } finally {
      if (!done) {
        for (const [, q] of patches) g.free(q.t, q.k);
        s.unlit = boxes.concat(s.unlit);
      }
    }
    for (const [l, q] of patches) l.setSky(q);
    for (const l of [s.whole, s.near])
      if (l) for (const b of boxes) if (l.covers([...b.lo.slice(0, 2), ...b.hi.slice(0, 2)])) l.resun([b]);
    /* a light begun before the change may lack it */ for (const b of boxes)
      s.town.tell([b.lo[0] - 14, b.lo[1] - 14, b.lo[2] - 2], [b.hi[0] + 14, b.hi[1] + 14, b.hi[2]]);
    wake(SETTLE, true);
  }
  // Twice a second, and as soon as a place takes over. The log tells the view of every change, so this finds nothing
  // unless something has gone wrong.
  function guard(s, now) {
    if (now - s.looked < 500) return;
    s.looked = now;
    const T = s.town,
      wait = id => {
        const t = s.tries.get(id);
        return !!t && now - t.at < Math.min(30000, 300 * 2 ** t.n);
      },
      L = [];
    if (T.items.size !== T.order.length) {
      T.order = [...T.items.values()];
      T.version++;
      trouble(`the list of what stands in ${world.places[s.id].name} was out of step, and has been made again`);
      wake();
    }
    for (const b of absent(s)) {
      const q = s.queue.get(b.id);
      if (q) {
        if (q.m || q === s.doing || now - q.at < 15000) continue;
        s.queue.delete(b.id); /* its worker never answered */
      }
      if (wait(b.id)) continue;
      if (!s.tries.has(b.id)) L.push(b.id);
      check(s, b.id);
    }
    if (L.length) {
      stats.missing = (stats.missing || 0) + L.length;
      trouble(
        `${L.length} of ${world.places[s.id].name}'s buildings were missing and are being put in: ${L.slice(0, 12).join(' ')}`,
      );
    }
    for (const it of T.order) {
      const b = world.buildings[it.id];
      if (b && it.mark !== undefined && !s.queue.has(it.id) && !wait(it.id) && (b.gone != null || it.mark !== mark(b)))
        check(s, it.id);
    } // out of date: a change that failed
    // Life's half-built and half-gone houses, under names of its own: one whose work is over, or whose plot has a new
    // house, would stand in it for good. A look apart, for Life takes its own away first.
    const over = T.order.filter(it => {
      const [k, id] = it.id.split(':');
      if (s.queue.has(it.id)) return false;
      if (k === 'site') return !(world.econ?.sites || []).some(q => q.id === id);
      const p = k === 'down' && world.plots[world.buildings[id]?.plot];
      return !!p && !!p.building && T.items.has(p.building);
    });
    for (const it of over)
      if (s.over?.has(it.id)) {
        const job = { id: it.id, want: null, poly: null, at: now };
        s.queue.set(it.id, job);
        s.ready.push(job);
      }
    s.over = new Set(over.map(it => it.id));
    const lost = g.country?.lost(now);
    if (lost?.length)
      trouble(
        `${lost.length} buildings seen from afar were missing and have been asked for again: ${lost.slice(0, 12).join(' ')}`,
      );
    if (T.tight && !s.tight) {
      s.tight = true;
      trouble(
        `no room on the graphics card for the full models in ${world.places[s.id].name}: ${Math.round(g.bytes / 1e6)} MB in use`,
      );
    }
  }
  // No change waits for its light longer than LATEST. They used to, one after another, each for a hundred drawings:
  // when a player built, with every stage of every house in the same line, it grew for years, and finished houses stood
  // in it by the dozen while their plots lay bare.
  // What is missing altogether goes first. Returns the milliseconds it took.
  function hurry(s, now) {
    const from = performance.now(),
      spent = () => performance.now() - from,
      d = s.doing;
    if (s.task && d && now - d.at > (isNew(s, d) ? LATEST : 2 * LATEST)) {
      s.task.return();
      s.task = s.doing = null;
    }
    if (!s.ready.length) return 0;
    for (const first of [true, false])
      for (let i = 0; i < s.ready.length && spent() < 5;) {
        const j = s.ready[i];
        j.at ??= now;
        /* Life's own */ if (now - j.at < LATEST || (first && !isNew(s, j))) {
          i++;
          continue;
        }
        s.ready.splice(i, 1);
        if (s.queue.get(j.id) !== j) continue;
        try {
          put(s, j);
        } catch (e) {
          broken(s, j, e);
        }
        if (!first && g.late) break;
      }
    return spent();
  }
  // A change that threw. It must not stay in the queue as if it were still coming, or nobody asks again.
  function broken(s, j, e) {
    const b = world.buildings[j.id],
      mine = s.queue.get(j.id) === j;
    if (mine) s.queue.delete(j.id);
    if (b && mine) unmade(s, b, e);
    else trouble(e.message);
  }
  // Which change comes next: what is missing, then what the camera sees, then the rest, each in the order they came.
  function following(s) {
    const [x, y] = local(s),
      r = reach(),
      R = s.ready,
      seen = j => {
        const q = s.town.items.get(j.id) || j.m;
        return !!q && q.lo[0] < x + r && q.hi[0] > x - r && q.lo[1] < y + r && q.hi[1] > y - r;
      };
    let best = 0,
      rank = 9;
    for (let i = 0; i < R.length && rank; i++) {
      const k = isNew(s, R[i]) ? 0 : seen(R[i]) ? 1 : 2;
      if (k < rank) {
        rank = k;
        best = i;
      }
    }
    return R.splice(best, 1)[0];
  }
  const slowly = (what, from) => {
    const ms = performance.now() - from;
    if (ms > 20) {
      stats.slow.push(`${what} ${Math.round(ms)} ms`);
      if (stats.slow.length > 20) stats.slow.shift();
    }
  };
  const trouble = m => {
    stats.problems.push(m);
    if (stats.problems.length > 40) stats.problems.shift();
    tell({ problem: m });
  };
  const raise = (s, id) => {
    const b = world.buildings[id],
      p = world.plots[b.plot];
    return work(
      'raise',
      {
        place: s.id,
        id,
        world: {
          t: world.t,
          starts: world.starts,
          places: { [s.id]: { at: s.at } },
          plots: { [p.id]: { ...p } },
          buildings: { [id]: { ...b } },
        },
      },
      null,
      null,
      !!s.live && !s.town.items.has(id),
    );
  }; // what is missing goes before what has only changed
  // a works that is only busier or slacker, or a market with more or fewer stalls, keeps the yard it has: repainting a
  // colliery's takes 60 ms
  const still = m => {
    const q = JSON.parse(m || '[]');
    if (q[4]) {
      delete q[4].work;
      delete q[4].filled;
    }
    return JSON.stringify(q);
  };
  const itemOf = (T, id, m) => {
    const item = T.make(id, m);
    item.smoke ??= m.smoke || [];
    return item;
  }; // smoke: [[x, y, z above the floor, amount]], for whoever draws it
  const plotOf = (s, b) => world.plots[b.plot]?.poly.map(([x, y]) => [x - s.at[0], y - s.at[1]]);
  // Put a finished building on its plot, with its yard. Returns the box of ground that changed.
  // want: the state the model was made for, which the record may have left behind since.
  function settle(s, item, m, b, old, want = mark(b)) {
    item.mark = want;
    const poly = plotOf(s, b);
    if (!poly) {
      s.town.add(item);
      return null;
    }
    if (old && still(old.mark) === still(item.mark)) {
      s.town.add(item);
      return null;
    }
    s.town.clearPlants(poly, true);
    s.town.add(item);
    return s.town.plough(poly, { foot: m.foot, slabs: m.slabs });
  }

  // The change log. Only what the log names is looked at; a different world (a loaded game) is compared building by
  // building.
  function follow(w) {
    world = w;
    for (const s of sites.values()) if (s.town && s.live) read(s);
  }
  function read(s) {
    const w = world,
      fresh = w !== s.world,
      ids = new Set();
    s.world = w;
    if (fresh) {
      s.queue.clear();
      s.ready = [];
      s.tries.clear();
      for (const b of s.town.order) if (!b.id.startsWith('bake')) ids.add(b.id);
      for (const b of Object.values(w.buildings))
        if (b.place === s.id && b.gone == null && !w.plots[b.plot].far) ids.add(b.id);
    } else
      for (let i = s.read; i < w.log.length; i++) {
        const e = w.log[i];
        if (e.type === 'built' || e.type === 'altered' || e.type === 'cleared') ids.add(e.id);
        else if (e.type === 'street' || e.type === 'plot') s.pave.push(e);
      }
    s.read = w.log.length;
    for (const id of ids) if (!id.startsWith('wild:')) check(s, id);
    fallow(s);
    s.town.cut.look(w);
    if (repave(s.town, s.at, s.id, w)) wake(SETTLE, true);
    if (fresh) s.town.region?.(w, s.id);
  }
  // Plots that have stood empty for years scrub over: looked at when the month turns.
  function fallow(s) {
    const T = s.town,
      last = new Map(),
      busy = new Set((world.econ?.sites || []).flatMap(q => q.plots || (q.plot ? [q.plot] : [])));
    for (const b of Object.values(world.buildings))
      if (b.place === s.id && b.gone != null) last.set(b.plot, Math.max(last.get(b.plot) ?? 0, b.gone));
    const seen = new Set();
    for (const p of Object.values(world.plots)) {
      if (p.place !== s.id || p.gone != null || p.far) continue;
      const id = 'wild:' + p.id,
        y = (world.t - (last.get(p.id) ?? 0)) / 12,
        stage = p.building || busy.has(p.id) || p.use === 'open' ? 0 : y < 2 ? 0 : y < 4 ? 1 : y < 8 ? 2 : 3;
      seen.add(id);
      bush(s, id, stage, p);
    }
    for (const id of T.items.keys()) if (id.startsWith('wild:') && !seen.has(id)) bush(s, id, 0);
  }
  function bush(s, id, stage, p) {
    const had = s.town.items.get(id)?.stage || 0,
      q = s.queue.get(id);
    if ((q ? q.stage : had) === stage || (q?.stage === undefined && q)) return;
    const job = { id, stage, wild: true, want: null, at: performance.now() };
    s.queue.set(id, job);
    if (!stage) {
      s.ready.push(job);
      return;
    }
    work('wild', {
      place: s.id,
      seed: +p.id.slice(1) || 1,
      stage,
      poly: p.poly.map(([x, y]) => [x - s.at[0], y - s.at[1]]),
    }).then(
      m => {
        if (s.queue.get(id) !== job) return;
        job.m = m;
        s.ready.push(job);
      },
      () => {
        if (s.queue.get(id) === job) s.queue.delete(id);
      },
    );
  }
  // One job for each building. Newer news doesn't take it out of the queue, for a new house changes nearly every month
  // while people settle in, and would begin again at the back for as long as months fly. change() looks again when it
  // is in.
  function check(s, id) {
    const b = world.buildings[id],
      old = s.town.items.get(id),
      mine = b && b.place === s.id && !world.plots[b.plot].far,
      want = b && b.gone == null && mine ? mark(b) : null,
      q = s.queue.get(id);
    if (b && !mine && !old) return;
    if ((old?.mark ?? null) === want && !q) return;
    if (q && (q.want === want || (want && q.want))) return;
    const job = { id, want, at: performance.now() };
    s.queue.set(id, job);
    if (!want) {
      job.poly = b ? plotOf(s, b) : null;
      s.ready.push(job);
      return;
    }
    raise(s, id).then(
      m => {
        if (s.queue.get(id) !== job) return;
        job.m = m;
        job.b = b;
        s.ready.push(job);
      },
      e => {
        if (s.queue.get(id) !== job) return;
        s.queue.delete(id);
        unmade(s, b, e);
      },
    );
  }
  // One change: work out the light as it will be, then switch everything over within a single frame.
  function* change(s, job) {
    const T = s.town,
      old = T.items.get(job.id);
    if (s.queue.get(job.id) !== job) return;
    if (!old && !job.m) {
      s.queue.delete(job.id);
      return;
    }
    const item = job.m && itemOf(T, job.id, job.m),
      swap = { out: old ? [old] : [], put: item ? [item] : [] },
      boxes = [...swap.out, ...swap.put],
      L = [s.whole, s.near].filter(Boolean),
      patches = [],
      same = job.wild || alike(old, item);
    if (item && s.near) item.near = T.one(item.full, item);
    let done = false;
    try {
      for (const l of same ? [] : L) {
        const c = l.cells(boxes);
        if (c) patches.push([l, yield* l.sky(...c, swap)]);
      }
      yield 'rest';
      done = s.queue.get(job.id) === job && T.items.get(job.id) === old; /* called off meanwhile? */
    } finally {
      if (!done) {
        for (const [, q] of patches) g.free(q.t, q.k);
        if (item) T.drop(item);
        if (s.queue.get(job.id) === job) s.ready.unshift(job);
      }
    }
    if (!done) return;
    for (const [l, q] of patches) l.setSky(q);
    const ground = exchange(s, job, item, old, L, boxes);
    for (const l of [s.whole, s.near])
      for (const q of ground)
        if (l && q && l.covers(q)) {
          yield 'rest';
          l.reground(q);
          wake(SETTLE, true);
        } // how high the grass stands may follow a frame later: nobody can see it
  }
  // Ground laid out since the drawing was made: a new plot is cleared to rough grass, a new street is painted in its
  // surface, without kerbs. The next drawing up does it properly.
  function* pave(s, { type, id }) {
    const T = s.town,
      q = type === 'street' ? world.streets[id] : world.plots[id];
    if (!q || q.place !== s.id || q.gone != null || q.far) return;
    const loc = ([x, y]) => [x - s.at[0], y - s.at[1]],
      done = [];
    if (type === 'plot') {
      if (q.building) return;
      const P = q.poly.map(loc);
      T.clearPlants(P, true);
      done.push(T.plough(P, { use: 'rough' }));
    } else {
      // past the square the place was drawn for, only the country's map can show it
      const [X0, Y0, X1, Y1] = T.inner,
        far = q.pts.map(loc),
        R = q.w / 2 + (q.walk || 0) + 1.5;
      for (let i = 1; i < far.length; i++) {
        const [a, b] = [far[i - 1], far[i]],
          n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6);
        for (let k = 0; k < n; k++) {
          const at = t => [0, 1].map(o => a[o] + ((b[o] - a[o]) * t) / n),
            [u, v] = [at(k), at(k + 1)],
            s = [
              Math.min(u[0], v[0]) - R,
              Math.min(u[1], v[1]) - R,
              Math.max(u[0], v[0]) + R,
              Math.max(u[1], v[1]) + R,
            ];
          if (s[0] < X0 || s[1] < Y0 || s[2] > X1 || s[3] > Y1) (T.strips ||= []).push(s);
        }
      }
      const L = SURFACES[q.surface] || SURFACES.gravel,
        h = q.w / 2 + (q.walk || 0),
        p = q.pts.map(loc);
      for (let i = 1; i < p.length; i++) {
        const [a, b] = [p[i - 1], p[i]],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l],
          at = (o, k, w) => [o[0] + u[0] * k - u[1] * w, o[1] + u[1] * k + u[0] * w],
          P = [at(a, -0.6, -h), at(b, 0.6, -h), at(b, 0.6, h), at(a, -0.6, h)];
        T.clearPlants(P, true);
        done.push(T.plough(P, { slabs: [{ p: P, type: L.type, c: L.c }] }));
        yield 'relief';
      }
    }
    for (const l of [s.whole, s.near])
      if (l)
        for (const b of done)
          if (b && l.covers(b)) {
            l.reground(b);
            yield 'relief';
          }
    wake(SETTLE, true);
  }
  // Fields that have been divided: the plough, the new hedge and the old one, see cut.mjs. The sun is put right in the
  // same frame.
  function* recut(s) {
    for (const boxes of s.town.cut.follow(world)) {
      if (boxes.length) {
        stats.edits++;
        for (const l of [s.whole, s.near]) if (l) for (const b of boxes) l.resun([b]);
        shaded(s.town, boxes);
      }
      wake(SETTLE, true);
      yield 'rest';
    }
  }
  // The next light round the camera. Same grid, same numbers, so nothing shows when it takes over.
  function* recentre(s, level, at) {
    const [R, cell, step] = NEAR[level],
      T = s.town;
    while (!T.want(...at, R + 10, 4)) yield 'sun';
    const n = (s.next = new Light(g, stage.p, T, aim.sun, at, { R, cell, step, sunSize: 4096, kind: 'near' }));
    n.level = level;
    let done = false;
    try {
      yield* n.build();
      done = true;
    } finally {
      if (!done) {
        n.dispose();
        s.next = null;
      }
    }
    const like = !!s.near && need(s).slack > lead() && s.near.leafy === n.leafy && alikeSuns(s.near.sun, n.sun);
    /* all in sight lay in the last one: nobody can see that this one took over */ if (s.near) g.toss(...s.near.parts);
    s.near = n;
    s.next = null;
    stats.swaps++;
    wake(SETTLE, like);
  }
  // What the camera needs: which size of near light, and how much room is left before its edge shows. Below 2 pixels a
  // metre the light of the whole place is fine enough by itself.
  function need(s) {
    const r = reach(),
      level = cam.ppm < 2 ? -1 : NEAR.findIndex(n => n[0] > r * 1.3 + 14),
      n = s.near,
      m = local(s);
    return { r, level, slack: n ? n.R - r - Math.max(Math.abs(m[0] - n.at[0]), Math.abs(m[1] - n.at[1])) : -1e9 };
  }
  // In a small window a kept frame is quicker still, so it carries less, and the light takes longer. Full HD is what
  // KEPT_WORK was found for.
  // While the camera slides the next light is made for where it will be when that is ready, so the slower it is made
  // the further ahead it lies. Each serves for as long as the camera takes from its one side to the other, and in that
  // time the next must be made: that says how much of it a frame has to carry. If that is more than 1.8 times
  // KEPT_WORK and MORE, none is begun: it would be late anyway, and shelter() has a map behind it. Nobody asks for so
  // much unless the camera slides fast, and then a kept frame has saved more than that.
  // work: in a frame. takes: seconds until it stands. outrun: too quick for it.
  let beatMs = 17,
    given = false;
  const making = (spare, left) => {
    const k = Math.max(0.6, Math.min(1, Math.sqrt((stage.vw * stage.vh) / 2e6))),
      v = slid ? Math.hypot(...cam.speed) : 0,
      asked = (NEAR_COSTS * v * beatMs) / 1000 / Math.max(5, 1.7 * (spare - lead())),
      most = KEPT_WORK * k * 1.8 + MORE;
    given = asked > most * (given ? 0.8 : 1);
    const work = left ? most : Math.max(KEPT_WORK * k, Math.min(most, asked));
    return { v, work, takes: ((NEAR_COSTS / work) * beatMs) / 1000, outrun: given };
  };
  let owed = 0;
  function toil(s, now, idle, spent = 0) {
    const q = need(s);
    if (s.near && q.level < 0 && !closest(s) && !s.task) {
      g.toss(...s.near.parts);
      s.near = null;
      wake();
    }
    const spare = q.level < 0 ? 0 : NEAR[q.level][0] - q.r,
      make = making(spare, slid && q.slack < 0 /* the camera has left the light behind */),
      pan = stage.keep ? make.v : 0,
      early = Math.min(spare * 0.97, lead() + pan * make.takes * 1.1),
      /* a kept picture is drawn that much further, and must find the light there */ due =
        q.level >= 0 && (!s.near || q.slack < Math.max(spare * 0.55, pan ? early : 0) || s.near.level > q.level + 1),
      urgent = q.level >= 0 && s.near && q.slack < spare * 0.25;
    // A set begun for somewhere the camera has since left is no use.
    if (s.next) {
      const m = local(s),
        left = pan ? make.takes * Math.max(0, 1 - s.made / NEAR_COSTS) : 0,
        off = Math.max(...[0, 1].map(k => Math.abs(m[k] + cam.speed[k] * left - s.next.at[k])));
      /* where the camera will be when it is ready */ if (
        q.level < 0 ||
        (pan && make.outrun) ||
        s.next.R - q.r - off < 0 ||
        s.next.level > q.level + 1
      ) {
        s.task.return();
        s.task = null;
      }
    }
    // the hand came back to where the shadows already are: put the rough map away, or it is drawn every frame for good
    if (rough && !s.task && now - touched > 140 && !stale(s)) {
      rough = false;
      setBy();
      wake();
    }
    // the light the camera is about to run out of goes before the sun's next step
    const first = pan > 0 && due && s.near && !rough && !make.outrun && q.slack < early;
    if (
      !s.task &&
      !first &&
      stale(s) &&
      (rough
        ? now - touched > 140 && !before
        : worn === aim.month &&
          nextStep(s) &&
          (!going || now - turned > (!flying && loose() ? 0 : loose() ? 1500 : 3000)))
    ) {
      s.gently = loose() && [s.near, s.whole].every(l => !l || (l.leafy === g.leafy && l.bare === g.bare));
      s.task = face(s);
    }
    if (!s.task && !first && narrow(s)) {
      s.gently = loose() && covers(s, soon()) && s.edits === stats.edits && s.wide.leafy === g.leafy;
      s.task = widen(s);
    }
    if (quick && !rough && s.near) setBy();
    if (s.wide && s.near && cam.ppm > WIDE * 1.05) {
      g.toss(...s.wide.parts);
      s.wide = null;
    }
    if (!s.task) {
      s.gently = false;
      if (due && !(pan && s.near && make.outrun) && ((slid && s.near) || now - moved > (s.near && !urgent ? 0 : 60))) {
        /* a steady pan never stands still: this used to wait until it did, and no light was begun as long as it went
         * on */
        const v = cam.speed,
          m = local(s),
          l = Math.hypot(...v),
          k = pan
            ? make.takes + ((Math.max(0, spare - lead()) * 0.8) / (l + 1e-6)) * Math.min(1, (l * 2) / (spare + 1e-6))
            : 1.2 * Math.min(1, (spare * 0.5) / (l * 1.2 + 1e-6));
        s.made = 0;
        s.task = recentre(s, q.level, [Math.round(m[0] + v[0] * k), Math.round(m[1] + v[1] * k)]);
      } else if (s.town.cut.news) s.task = recut(s);
      else if (s.unlit.length && (!s.ready.length || now - s.unlitAt > 1500)) s.task = relight(s);
      else if (s.ready.length) {
        const j = (s.doing = following(s));
        j.at ??= now;
        s.task = change(s, j);
      } else if (s.pave.length) s.task = pave(s, s.pave.shift());
    }
    if (!s.task) return 0;
    const began = performance.now(),
      most = Math.max(1, (idle ? 9 : 6) - spent);
    const wait = q.level >= 0 && (!s.near || urgent),
      rate = Math.min(
        stage.keep && !stage.keep.whole ? make.work : 1e9,
        (stage.land.next ? 0.4 : 1) * pace * (urgent ? 3 : wait ? 2 : idle ? 1.6 : 1),
      );
    let left =
        Math.min(owed, 0) +
        rate * (wait ? 1 : Math.max(1, Math.min(2.5, s.queue.size / 8))) /* the town must not fall behind the record */,
      n = 0;
    /* what one slice took too much is made up in the next frame */ while (
      left > 0 &&
      performance.now() - began < most
    ) {
      // `left` guards the card, `most` this thread: a slice can cost more in calls than in drawing
      let r;
      const t = performance.now();
      if (s.gently && n) break;
      /* a slice a frame is enough for the day */ try {
        r = s.task.next();
        if (performance.now() - t > 25) {
          stats.slow.push(`${stats.did} ${r.value || 'end'} ${Math.round(performance.now() - t)} ms ${s.laps || ''}`);
          if (stats.slow.length > 20) stats.slow.shift();
        }
      } catch (e) {
        const j = s.doing;
        s.task = s.doing = null;
        if (!j) {
          s.unlit = [];
          trouble(e.message);
        } else {
          s.ready = s.ready.filter(q => q !== j);
          broken(s, j, e);
        }
        break;
      }
      if (r.done) {
        s.task = s.doing = null;
        break;
      }
      if (r.value === 'rest') break;
      left -= COST[r.value] || 1;
      s.made += COST[r.value] || 1;
      n++;
      if (
        r.value === 'wide' &&
        stage.keep &&
        !stage.keep.whole &&
        n >= (Math.hypot(...cam.speed) * 0.45 > reach() * 0.2 ? 2 : 1)
      )
        break; /* one slice in a frame, or two if the camera would outrun the map */
    }
    owed = left;
    return n;
  }

  // The camera. mid is the point of land in the middle of the screen, in region metres.
  const box = () => {
    const r = canvas.getBoundingClientRect();
    W = Math.max(1, r.width || canvas.width);
    H = Math.max(1, r.height || canvas.height);
  };
  const site = (x, y) => {
    let best = null,
      bd = 1e9;
    for (const p of Object.values(world.places)) {
      const dx = Math.max(p.at[0] - x, 0, x - p.at[0] - p.W),
        dy = Math.max(p.at[1] - y, 0, y - p.at[1] - p.D),
        d = Math.hypot(dx, dy);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return [best, bd];
  };
  function land(p) {
    if (!here?.town) return p;
    const q = [p[0] - here.at[0], p[1] - here.at[1], p[2]],
      [x0, y0, x1, y1] = here.town.bounds || here.town.outer,
      b = basis(cam.ppm, cam.turn, cam.tilt),
      h = here.town.onLand(q, b.fwd),
      at = q.map((v, i) => v + b.fwd[i] * h.t);
    at[0] = Math.max(x0 + 60, Math.min(x1 - 60, at[0]));
    at[1] = Math.max(y0 + 60, Math.min(y1 - 60, at[1]));
    at[2] = here.town.height(at[0], at[1]);
    return [at[0] + here.at[0], at[1] + here.at[1], at[2]];
  }
  const stir = () => {
    moved = performance.now();
    calmest = [];
    if (rest !== null) {
      scale = rest;
      rest = null;
    }
    awake = Math.max(awake, SETTLE);
  };
  function look(o = {}) {
    if (o.ppm) cam.ppm = Math.max(FURTHEST, Math.min(NEAREST, o.ppm));
    if (o.turn !== undefined) cam.turn = o.turn;
    if (o.tilt !== undefined) cam.tilt = o.tilt;
    if (o.x !== undefined) {
      const [p, d] = site(o.x, o.y),
        s = sites.get(p?.id);
      if (s?.live && !here?.town?.bounds) here = s;
      cam.mid = [o.x, o.y, here?.town ? here.town.height(o.x - here.at[0], o.y - here.at[1]) : 0];
      cam.mid = land(cam.mid);
    }
    if (Object.keys(o).length) stir();
    return { x: cam.mid[0], y: cam.mid[1], ppm: cam.ppm, turn: cam.turn, tilt: cam.tilt };
  }
  // Slide the picture by so many pixels, as a hand would.
  function slide(dx, dy) {
    const b = basis(cam.ppm, cam.turn, cam.tilt),
      f = [-b.right[1], b.right[0]],
      k = dy / cam.ppm / Math.abs(b.fwd[2]),
      was = cam.mid;
    cam.mid = land([
      was[0] - (b.right[0] * dx) / cam.ppm + f[0] * k,
      was[1] - (b.right[1] * dx) / cam.ppm + f[1] * k,
      was[2],
    ]);
    stir();
  }
  // Zoom or turn, keeping what is under one spot of the screen where it is.
  function about(px, py, o) {
    const at = ray(px, py),
      G = here?.town ? here.town.onLand(at.from, at.dir) : null,
      p = G ? at.from.map((v, i) => v + at.dir[i] * G.t) : null;
    if (o.ppm) cam.ppm = Math.max(FURTHEST, Math.min(NEAREST, o.ppm));
    if (o.turn !== undefined) cam.turn = o.turn;
    if (o.tilt !== undefined) cam.tilt = o.tilt;
    if (p) {
      const b = basis(cam.ppm, cam.turn, cam.tilt),
        u = (px - W / 2) / cam.ppm,
        v = (H / 2 - py) / cam.ppm;
      cam.mid = land([0, 1, 2].map(i => p[i] + (i < 2 ? here.at[i] : 0) - b.right[i] * u - b.up[i] * v));
    }
    stir();
  }
  function ray(px, py) {
    const b = basis(cam.ppm, cam.turn, cam.tilt),
      m = here ? local(here) : cam.mid,
      u = (px - W / 2) / cam.ppm,
      v = (H / 2 - py) / cam.ppm;
    return { from: m.map((q, i) => q + b.right[i] * u + b.up[i] * v), dir: b.fwd };
  }
  function project([x, y, z]) {
    const b = basis(cam.ppm, cam.turn, cam.tilt),
      q = [
        x - cam.mid[0],
        y - cam.mid[1],
        (z ?? (here?.town ? here.town.height(x - here.at[0], y - here.at[1]) : 0)) - cam.mid[2],
      ];
    return [W / 2 + dot(q, b.right) * cam.ppm, H / 2 - dot(q, b.up) * cam.ppm];
  }
  // Plots by hundred-metre square, made again when the record gains or loses any.
  let plots = null,
    counted = -1;
  const plotAt = (x, y) => {
    if (!plots || counted !== world.next) {
      counted = world.next;
      plots = new Map();
      for (const p of Object.values(world.plots)) {
        const X = p.poly.map(q => q[0]),
          Y = p.poly.map(q => q[1]);
        for (let i = Math.floor(Math.min(...X) / 100); i <= Math.floor(Math.max(...X) / 100); i++)
          for (let j = Math.floor(Math.min(...Y) / 100); j <= Math.floor(Math.max(...Y) / 100); j++) {
            const k = i + ',' + j;
            (plots.get(k) || plots.set(k, []).get(k)).push(p);
          }
      }
    }
    return (
      (plots.get(Math.floor(x / 100) + ',' + Math.floor(y / 100)) || []).find(
        p => p.gone == null && within(p.poly, x, y),
      ) || null
    );
  };
  function pick(px, py) {
    if (!here?.live) return null;
    box();
    const r = ray(px, py),
      h = here.town.hit(r.from, r.dir),
      at = [h.at[0] + here.at[0], h.at[1] + here.at[1], h.at[2]],
      b = h.id && world.buildings[h.id],
      p = b ? world.plots[b.plot] : plotAt(at[0], at[1]);
    return {
      place: b?.place || p?.place || here.id,
      plot: p?.id || null,
      building: b ? b.id : p?.building || null,
      at,
      loose: !!h.id && !b,
    };
  }

  // Walking from one place to the next, once the land between them is drawn. The place ahead is loaded as the camera
  // comes near and takes over without the camera moving. can(place) says whether its drawing exists yet.
  let ahead = null,
    notBefore = 0;
  function roam(now) {
    if (!here?.live || !here.town.bounds || ahead || now < notBefore) return;
    const [p, d] = site(cam.mid[0], cam.mid[1]);
    if (!p || p.id === here.id || d > 800 || !can(p.id)) return;
    const h = world.places[here.id],
      away = Math.hypot(
        Math.max(h.at[0] - cam.mid[0], 0, cam.mid[0] - h.at[0] - h.W),
        Math.max(h.at[1] - cam.mid[1], 0, cam.mid[1] - h.at[1] - h.D),
      );
    if (away < d) return;
    const g0 = (ahead = { id: p.id });
    load(p.id).then(
      s => {
        if (ahead !== g0) return tidy();
        ahead = null;
        if (!s.live || here === s) return;
        if (site(cam.mid[0], cam.mid[1])[0]?.id !== p.id) {
          drop(s);
          notBefore = performance.now() + 1500;
          return;
        }
        const old = here;
        here = s;
        s.used = performance.now();
        cam.was = null;
        stage.move(s.at[0] - old.at[0], s.at[1] - old.at[1]);
        cam.mid = land(cam.mid);
        drop(old);
        wake();
        tell({ moved: p.id });
      },
      () => {
        if (ahead === g0) ahead = null;
        notBefore = performance.now() + 8000;
      },
    );
  }

  // When everything is still, the picture is drawn once more as large as the card can manage without freezing the hand
  // (70 ms a frame), and goes back to its working size at the first movement.
  let rest = null,
    usual = 16,
    calmest = [];
  /* for each size, the quickest since the camera moved: what a frame takes without a month's work in it */
  const refine = () => {
    if (forced || rest !== null || !scale || (EASE && flying)) return;
    const ms = EASE ? (calmest[scale] ?? usual) : usual,
      i = SCALES.findIndex(v => ms * (v / SCALES[scale]) ** 2 < 70);
    if (i < 0 || i >= scale) return;
    rest = scale;
    scale = i;
    awake = Math.max(awake, 24);
    /* few, for each may take long; and no more than the last of the easing, so that it sharpens without a jolt */
    stage.easing = 24;
  };

  // Render scale. Measured from the time between frames that follow each other, because that is what a player sees. A
  // size that proved too slow isn't tried again for a while.
  // Frames spent loading don't count: they are slow whatever the size.
  // EASE: a still picture drawn large does not stay so when months start to fly under it, with something new in every
  // frame. After 60 slow ones in a row it goes back to its working size, and stays there while they fly: smoother, but
  // softer. When time stops, or goes slowly enough to watch, the picture is drawn large again as soon as it has
  // settled.
  // A pan with the picture kept is quicker than the whole pictures it ends in. Those aren't counted, or each stop would
  // make the picture coarser. After a zoom or a turn, which were whole pictures themselves, everything counts, or a
  // zoom in short steps would never get to the twenty frames it takes and go on at half the pace.
  function adapt(dt, now) {
    if (stage.keep?.whole && stage.keep.slid && !flying && stage.keep.rest && now - moved < 1500) return;
    if (EASE && flying && rest !== null && drew && !forced && dt < 300) {
      recent.push(dt);
      if (recent.length < 60) return;
      const m = recent.sort((a, b) => a - b)[30];
      recent = [];
      if (m > 27) {
        scale = rest;
        rest = null;
        wake();
      }
      return;
    }
    if (forced || rest !== null || !drew || dt > 300 || ahead || (here?.next && !here.near)) {
      recent = [];
      return;
    }
    recent.push(dt);
    if (recent.length < 20) return;
    const m = (usual = recent.sort((a, b) => a - b)[12]);
    recent = [];
    calmest[scale] = Math.min(calmest[scale] ?? m, m);
    if (m > 27 && scale < SCALES.length - 1) {
      failed[scale] = now;
      scale++;
      calm = 0;
    } else if (m < 19) {
      if (++calm > 5 && scale && !(now - failed[scale - 1] < 15000)) {
        scale--;
        calm = 0;
      }
    } else calm = 0;
  }
  // How much background work a frame may carry. A frame that comes every 16.7 ms has a whole beat to spare: if it is
  // late anyway, better one with much than many with a little. One that needs
  // two beats by itself has next to nothing. So only frames without such work are measured, whatever the picture's
  // size, and if there are none for a while, the work stops for a moment.
  let quiet = [],
    since = 0,
    laden = 0;
  function share(dt) {
    if (stats.slices || stage.land.did) {
      since = 0;
      if (++laden > 90) {
        laden = 0;
        hush = 6;
      }
      return;
    }
    if (++since < 4 || !drew || dt > 300) return;
    laden = 0;
    quiet.push(dt);
    if (quiet.length < 6) return;
    const m = quiet.sort((a, b) => a - b)[3];
    quiet = [];
    pace = m > 36 ? Math.max(1.5, pace * 0.6) : m > 24 ? Math.max(3, pace * 0.7) : Math.min(7, pace * 1.3);
  }
  let hush = 0;
  // Does the game's time run? While it doesn't, nothing moves by itself, and the picture settles for good.
  let marked = null;
  const run = on => {
    going = !!on;
    if (flying && !(on > 2)) landed = true;
    flying = on > 2;
  };
  let flying = false,
    landed = false; // on: the game's speed, 0 to 3, or just yes or no. At 3 a month takes 1.3 seconds
  // The canvas as large as the screen has points. Changing it waits for the card, .3 s on Windows when the first
  // picture did it.
  const fit = () => {
    const k = Math.min(2, globalThis.devicePixelRatio || 1),
      full = [Math.round(W * k), Math.round(H * k)];
    if (canvas.width !== full[0] || canvas.height !== full[1]) {
      canvas.width = full[0];
      canvas.height = full[1];
      wake();
    }
    return full;
  };
  // now: from requestAnimationFrame, or performance.now(), which is a few milliseconds ahead of it. Everything here
  // that fades, melts or waits reckons with a clock that only goes forward, so a step back counts as none.
  function frame(now = performance.now()) {
    now = Math.max(now, lastAt);
    box();
    const dt = now - lastAt;
    lastAt = now;
    if (dt > 4 && dt < 100) beatMs += (dt - beatMs) * 0.1;
    {
      const at = [cam.ppm, cam.turn, cam.tilt].join(),
        to = cam.mid.join();
      if (stood !== at + '|' + to) {
        slid = stood.startsWith(at + '|');
        stood = at + '|' + to;
      }
    }
    adapt(dt, now);
    share(dt);
    if (hush) hush--;
    if (going) stage.now += Math.max(0, Math.min(dt, 100)) / 1000;
    roam(now);
    const s = here;
    if (!s?.live) return false;
    stage.land.even = going || now - moved < 250;
    stage.land.hush = hush;
    march(dt);
    if (aim.month !== month() || aim.month !== marked) {
      const was = aim;
      if (aim.month !== month()) point();
      marked = aim.month;
      chase = now + 1500;
      if (off(was.sun) > 0.0004) wake();
    }
    dawn(dt, now);
    fade(now);
    wear(now);
    lie(now);
    {
      const mo = Math.floor(aim.month) % 12;
      if (mo !== sownMo) {
        sownMo = mo;
        sownAt = now;
      }
      if (
        stage.land.town &&
        !stage.land.next &&
        (now - sownAt > (going ? 450 : 0) || now - sowed > 6000) &&
        stage.land.sow(mo)
      ) {
        sowed = now;
        wake(SETTLE, true);
      }
    } // when months fly past, the rows follow every sixth second; the colours never wait
    const m = local(s),
      was = cam.was || m,
      k = Math.min(1, dt / 120);
    if (dt > 0 && dt < 300) cam.speed = [0, 1].map(i => cam.speed[i] * (1 - k) + ((m[i] - was[i]) / dt) * 1000 * k);
    cam.was = m;
    const idle = now - moved > 250;
    if (idle) cam.speed = [0, 0];
    if (landed && (flying || (idle && !s.task))) {
      landed = false;
      if (EASE) refine();
    } // time has stopped or slowed down: no need to wait until the soft picture has settled
    const f = forced || SCALES[scale],
      w = Math.max(16, Math.round(W * f)),
      h = Math.max(16, Math.round(H * f)),
      full = fit();
    s.town.clock = now;
    if (s.town.settle()) wake(SETTLE, true);
    if (stage.keep) {
      stage.keep.creeps = turning() && unrest > 0.02;
      if (!gentle()) stage.keep.hurry();
    }
    guard(s, now);
    const spent = hurry(s, now);
    if (cam.ppm > 2) s.town.want(m[0], m[1], reach() + 15 + lead(), 3, now);
    else if (cam.ppm < 1.8 && !s.next) s.town.unwant();
    g.late = g.behind;
    const task = s.task ? (s.near && s.next ? 'light' : s.next ? 'first light' : 'change') : '',
      glide = Math.min(1, (now - ticked) / DAY.every),
      tick = awake === 0 && !stage.painting && turning() && glide > 0.5 && !(stage.waits && glide < 1),
      slices = hush || tick || (g.late && s.near) || stage.keep?.moves ? 0 : shelter(s) + toil(s, now, idle, spent);
    stats.did = `${task} ${slices}`;
    stats.waiting = s.queue.size;
    stats.slices = slices;
    drew = awake > 0 || stage.painting;
    const eye = () => ({ ...basis(cam.ppm, cam.turn, cam.tilt), ppm: (cam.ppm * w) / W, mid: m }),
      fine = cam.ppm * f > 2.2 ? 'near' : 'far';
    if (
      !drew &&
      tick &&
      stage.vw === w &&
      stage.vh === h &&
      (stage.job || ((next = hour), 1)) &&
      stage.slowly(glide >= 1, s.town, eye(), stage.job ? null : lights(s, m, now), sun, fine)
    ) {
      hours = [hours[1], next];
      ticked = now;
      stats.ticks = (stats.ticks || 0) + 1;
    }
    if (!drew && round) {
      const q = Math.min(1, stage.drift < 1 ? glide : 1);
      onShow = (hours[0] + (((hours[1] - hours[0] + 36) % 24) - 12) * q + 24) % 24;
    }
    if (!drew) {
      if (EASE && idle && !s.task) refine();
      /* the last frame may have come while months still flew */ const day = turning();
      if (!going || (!day && !stage.pots && !stage.wet && !stage.movers?.active) || now - puffed < 30) return false;
      puffed = now;
      if (day) {
        if (stage.drift < 1) stage.drift = Math.min(1, (now - ticked) / DAY.every);
        stage.relit(sun);
      }
      if (!stage.breathe()) return false;
      stage.present(...full);
      return true;
    }
    if (onShow !== null) {
      stage.halt();
      if (round && !rough) {
        const even = stage.L === aim.L;
        hour = onShow;
        point();
        if (even) {
          stage.L = aim.L;
          sun = aim.sun;
          sunny = aim.day;
        }
      }
      onShow = null;
    }
    hours = [hour, hour]; // the day goes on from the hour that was on show, or the light would catch up in one step
    awake = Math.max(0, awake - 1, stage.easing);
    if ((awake === 0 || (now - moved > 700 && !before && scale)) && idle && !flying && !stage.painting && !s.task)
      refine(); // the picture may still be easing in: no reason to leave it soft
    stage.size(w, h);
    if (g.country) g.country.eye = [cam.mid[0], cam.mid[1], cam.ppm];
    const r = stage.draw(s.town, eye(), lights(s, m, now), sun, fine);
    ticked = now;
    stage.present(...full);
    g.mark();
    stats.frame++;
    stats.scale = f;
    stats.size = [w, h];
    stats.drawn = stage.drawn;
    stats.tris = Math.round(r.tris);
    stats.buildings = r.buildings;
    stats.near = s.near?.R || 0;
    stats.bytes = g.bytes;
    return true;
  }
  async function show(place, o = {}) {
    if (worn === null) {
      point();
      wear(performance.now());
    }
    /* before any light is drawn, or it is drawn for the wrong leaves */ ahead = null;
    awaited = place;
    const s = await load(place).finally(() => {
        if (awaited === place) awaited = null;
      }),
      p = world.places[place];
    s.used = performance.now();
    if (here && here !== s) {
      if (here.task) {
        here.task.return();
        here.task = here.doing = null;
      }
      here.near?.dispose();
      here.near = null;
      here.wide?.dispose();
      here.wide = null;
      here.backing?.return();
      here.backing = null;
      here.back?.dispose();
      here.back = null;
      shown = before = null;
    }
    here = s;
    for (const q of [...sites.values()]
      .filter(q => q.live && q !== s)
      .sort((a, b) => b.used - a.used)
      .slice(keep - 1))
      drop(q);
    cam.was = null;
    stage.reset();
    const mid = s.town.mid;
    look({ x: p.at[0] + (mid?.[0] ?? p.W / 2), y: p.at[1] + (mid?.[1] ?? p.D / 2), ...o });
    // The ground in view, a few tiles at a time, before the picture is uncovered: all of it in the first frame took an
    // eighth of a second.
    for (let i = 0; i < 40 && here === s && s.live; i++) {
      box();
      const f = forced || SCALES[scale],
        b = basis(cam.ppm, cam.turn, cam.tilt);
      s.town.settle();
      stage.land.update(s.town, { ...b, ppm: cam.ppm * f, mid: local(s) }, W * f, H * f, true);
      if (!stage.land.gaps && !stage.land.next) break;
      await new Promise(requestAnimationFrame);
    }
    const practise = stage.keep && !stats.shown;
    // And the first frames, for the same reason: people and carts are set out in them, which takes five the first time,
    // and programs draw for the first time.
    const least = stats.shown ? 3 : 6;
    stats.shown = true;
    for (let i = 0, good = 0; i < 16 && good < 2 && here === s && s.live; i++) {
      const t = await new Promise(requestAnimationFrame);
      if (here !== s || !s.live) break;
      frame(t);
      await g.passed();
      good = i + 2 >= least && performance.now() - t < 60 && stage.movers?.ready() !== false ? good + 1 : 0;
    }
    // A short pan there and back, until what is kept has once been moved into the other set of targets: the first time
    // that takes the ASUS 16 to 59 ms.
    if (practise && here === s && s.live) {
      const mid = cam.mid;
      for (let i = 0, past = false; i < 14 && !past && here === s && s.live; i++) {
        slide(30, 18);
        const t = await new Promise(requestAnimationFrame);
        if (here !== s || !s.live) break;
        frame(t);
        past = !!stage.drawn?.moved;
        await g.passed();
      }
      if (here === s) {
        cam.mid = mid;
        cam.was = null;
        cam.speed = [0, 0];
        stage.keep.renew();
        wake();
        if (s.live) {
          frame(await new Promise(requestAnimationFrame));
          await g.passed();
        }
      }
    }
    if (round && here === s && s.live && stage.lit) {
      const m = local(s),
        now = performance.now();
      for (
        let i = 0;
        i < 40 &&
        here === s &&
        s.live /* or it has been left meanwhile */ &&
        !stage.slowly(
          true,
          s.town,
          { ...basis(cam.ppm, cam.turn, cam.tilt), ppm: (cam.ppm * stage.vw) / W, mid: m },
          stage.job ? null : lights(s, m, now),
          sun,
          'far',
        );
        i++
      )
        await g.passed();
      wake();
    }
    /* and what the running day needs, for its first time takes a tenth of a second */ recent = [];
    quiet = [];
    return s;
  }
  // Let go of everything: the page has changed canvas, or is closing.
  function close() {
    work.stop();
    for (const s of [...sites.values()]) {
      try {
        drop(s);
      } catch {}
    }
    for (const L of bin) g.free(...L);
    bin = [];
    here = null;
  }
  box();
  fit();
  return {
    show,
    close,
    run,
    sky,
    basis: () => basis(cam.ppm, cam.turn, cam.tilt),
    look,
    slide,
    about,
    frame,
    follow,
    pick,
    project,
    plotAt,
    stats,
    wake,
    gpu: g,
    stage,
    sites,
    cam,
    set scale(v) {
      forced = v;
      wake();
    },
    get scale() {
      return forced || SCALES[scale];
    },
    get here() {
      return here?.id;
    },
    get busy() {
      return (
        !!here &&
        ((!!before && !before.slow) ||
          (!!here.task && !here.gently) ||
          here.queue.size > 0 ||
          here.unlit.length > 0 ||
          here.pave.length > 0 ||
          here.town.cut.news ||
          stale(here) ||
          ((stage.land.town?.maps.sown ?? 5) !== Math.floor(aim.month) % 12 && !!stage.land.town?.maps.fields))
      );
    },
    height: (x, y) => (here?.town ? here.town.height(x - here.at[0], y - here.at[1]) : 0),
  };
}
export { spanOf };
