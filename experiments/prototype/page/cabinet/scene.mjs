// The open drawer, seen from above over its front: where everything in it is, for the page and for the painter alike
// (furnish.mjs). Only sums, no page. All in px of the room above the desk, W by H; n: how many folders.
//   scene(n, W, H)   { f, tight, dir, box, front,
//                      folders: [{ x, y, w, h, f, tab: { x, w, h }, papers, pitch, room, lift }] }
//     f         the size of the writing. Of each folder its own: those further back are a little smaller
//     tight     there are too many for a picture and three lines on each: then it is one line, on lower tabs
//     dir       { x, y, w, h }   the Directive beside it
//     box       { x, w, rim, lip, inset }   its outer left at the front, how wide, the height of its back rim, how
//               thick the sides are, and how much narrower it is at the back, on each side
//     front     { y, h }   the front board
//     folders   from the back to the front. y: the top of its tab. papers: how much of what is in it stands out over
//               its face. pitch: from its face's top edge to that of the next. room: how much of the face nothing ever
//               covers, neither the next folder nor its tab. lift: by how much it has to rise so that all can be read
// Nobody has to remember that a folder's tab stands before the one behind it: `room` has left that out.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  lerp = (a, b, t) => a + (b - a) * t;
const NEEDS = 4.9, // in the folder's own writing: what stands on a face, and a little air
  LINE = 2;

export function scene(n, W, H, tight = false) {
  const f = Math.min(16.4 * (H / 628) ** 0.76, (16.4 * W) / 1280),
    all = Math.min(W, H * 2.06),
    left = (W - all) / 2 + 1.1 * f,
    dw = Math.min(0.262 * all, 23.5 * f),
    gap = 1.3 * f,
    bw = all - 2.2 * f - dw - gap,
    fh = Math.max(0.105 * H, 4 * f),
    fy = H - fh,
    box = { x: left, w: bw, rim: 0.7 * f, lip: 0.85 * f, inset: 0.105 * bw },
    // where the inside of its left wall is at this height
    wall = y => box.x + box.lip + box.inset * (1 - (y - box.rim) / (fy - box.rim)),
    at = i => (n > 1 ? i / (n - 1) : 1),
    tabH = i => (tight ? 1.62 : 1.95) * f * lerp(0.95, 1, at(i)),
    papers = i => (tight ? 0.62 : 1.1) * f * lerp(0.9, 1, at(i)),
    top = box.rim + 0.55 * f + tabH(0) + papers(0),
    shares = Array.from({ length: n }, (_, i) => lerp(1, 1.07, at(i))),
    each = (fy - top + 0.5 * f) / shares.reduce((a, b) => a + b, 0);
  let y = top;
  const folders = shares.map((s, i) => {
    const pitch = s * each,
      size = Math.max(Math.min(f, 14.6), f * lerp(0.94, 1, at(i))),
      x = wall(y) + 0.5 * f,
      w = 2 * (box.x + bw / 2 - x),
      last = i === n - 1,
      room = pitch - (last ? 0.9 * f : tabH(i + 1) + papers(i + 1)),
      tw = 14.2 * size,
      q = {
        ...{ x, y: y - papers(i) - tabH(i), w, f: size, pitch, room, papers: papers(i) },
        // one beside the other from left to right, as far as there is room beside the paper that waits
        tab: { x: 1.1 * f + (n > 1 ? i / (n - 1) : 0) * (w - tw - 9.9 * f), w: tw, h: tabH(i) },
        lift: Math.max(0, (tight ? LINE : NEEDS) * size - room),
      };
    // As deep as it can be seen, risen or not
    q.h = tabH(i) + papers(i) + (last ? fy + 1.2 * f - y : pitch + 1.4 * f) + q.lift;
    y += pitch;
    return q;
  });
  if (!tight && folders.some(q => q.room < 4.2 * q.f)) return scene(n, W, H, true);
  return {
    ...{ W, H, f, tight, box, front: { y: fy, h: fh }, folders },
    dir: { x: left + bw + gap, y: 1.1 * f, w: dw, h: H - 3 * f },
  };
}
