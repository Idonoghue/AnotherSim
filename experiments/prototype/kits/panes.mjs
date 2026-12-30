// Windows, doors and marks on walls that know where their own lower left corner is and how big they are, so that the shader can draw what is in them (../../buildings/facing.mjs). Each has a material of its own; a material costs 48 bytes and no triangles.
// The slow tracer draws them too, more simply. Whatever is turned with a building turns `spot` with it: turn() in buildings/lots.mjs.
export const GLAZE = { two: 0, six: 1, case: 2, one: 3, lat: 4, shop: 5, mill: 6, none: 7 }, KIND = { home: 0, shop: 1, church: 2, works: 3 };
// skin: what a wall is finished with, or what is marked on it
export const SKIN = { render: 2, paint: 3, stone: 4, door: 5, iron: 6, sign: 8, bricked: 9, roofline: 10, soot: 11, pipe: 12, sill: 13, corner: 14, cornerR: 15 };
// Which load of slates or tiles a roof came from, above 0 to 1: facing.mjs makes its quiet tint of it. The same for what was built about the same time in the same corner of a place. hex: another colour of roof on the same building is a repair or a later wing, and may come from elsewhere.
// Not judged by the user yet, so off unless asked for: tints (a quiet colour of its own for each roof) and windows (drawn in the shader, with curtains and goods). Off, roofs and windows are what they were on 29 December. A place has to be drawn again after a change here.
export const TRY = { tints: false, windows: false, ...(typeof process !== 'undefined' && process.env?.SURFACES ? Object.fromEntries(process.env.SURFACES.split(',').map(k => [k, true])) : {}) };
const hash = (...k) => { let h = 2166136261; for (const v of k) { h = Math.imul(h ^ Math.round(v), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822519); } return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
export function loadOf(st, hex) { if (!TRY.tints || st.quarter === undefined) return 0; const at = [st.quarter, Math.floor((st.built ?? 1860) / 10)]; st.roofed ??= hex; return .001 + .998 * (hex !== st.roofed && hash(...at, hex) < .4 ? hash(...at, hex, 7) : hash(...at)); }
export const knows = (s, mat) => TRY.windows && !!s && s.mats[mat].type === 'glass';
const spotted = (s, mat, f, u0, u1, v0, v1, d, o) => { const { org, ...m } = s.mats[mat]; return s.mats.push({ org, ...m, spot: s.xf(...f.at(u0, v0, d)), wide: u1 - u0, high: v1 - v0, ...o }) - 1; };
// Glass with its sash and bars. sash: a material whose colour the wood takes, or for a shop the colour of what it sells. deep: how far the glass lies behind the wall.
export function pane(s, f, glass, u0, u1, v0, v1, d, seed, { glaze = 'two', kind = 'home', deep = .15, sash, trade = 0 } = {}) { return spotted(s, glass, f, u0, u1, v0, v1, d, { c: s.mats[sash].c, glaze: GLAZE[glaze] + 8 * KIND[kind] + 32 * trade + Math.max(.01, Math.min(.9, deep)) }); }
export function setPane(s, f, glass, u0, u1, v0, v1, d, seed, o) { f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], pane(s, f, glass, u0, u1, v0, v1, d, seed, o), seed); }
export function leaf(s, f, mat, u0, u1, v0, v1, d) { if (!s) return f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], mat); f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], spotted(s, mat, f, u0, u1, v0, v1, d, { skin: SKIN.door })); }
// A mark on a wall: a thin sheet over it, in the wall's own material.
export function mark(s, f, wall, what, u0, u1, v0, v1, d = .014, o = {}) { f.quad([u0, v0, d], [u1, v0, d], [u1, v1, d], [u0, v1, d], spotted(s, wall, f, u0, u1, v0, v1, d, { part: undefined, ivy: 0, soot: 0, skin: SKIN[what], ...o })); }
