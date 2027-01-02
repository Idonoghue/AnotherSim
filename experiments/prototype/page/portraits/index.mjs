// The portrait of somebody, wherever a person is shown: on a folder, a proposal, an objection, a personnel file.
//   portrait(person, cls)   html: a mounted photograph that fills the box it is put in. person: { id, name, born? }, or
//                           null for an empty chair
//   halftone(person, cls)   the same picture as a newspaper prints it: black dots and nothing between them, for paper
//                           that is there already
//   playing(f)              told once by the page: f() is the world that is being played
// The pictures are a pool (packs/base-1904/portraits/, and portraits/ of any mod): a folder with a list.json. Another
// pool needs nothing changed here. Who has which one is settled in faces.mjs, the same each time, and kept nowhere.
// Until a picture has come, or if there is none, a head cut out of black paper stands in for it. Only what is shown is
// fetched. Only html: nothing here decides or changes anything.
import { G } from '../../core/game.mjs';
import { esc } from '../words.mjs';
import { settle } from './faces.mjs';

if (typeof document !== 'undefined') {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./portraits.css', import.meta.url).href;
  document.head.append(css);
}
const HEAD =
    'M66 178C58 160 44 140 44 104C44 62 70 34 106 34C132 34 148 50 150 74C150 82 148 86 152 94L166 116C168 120 163 122 156 122C155 127 158 130 155 134C158 138 155 142 152 143C154 152 152 162 140 165C128 168 120 168 118 178C117 194 130 200 152 210C172 218 180 232 182 262H8C10 232 24 216 44 208C60 202 68 196 66 178Z',
  HAIR = [
    '<path d="M42 100C36 56 64 26 104 26C136 24 152 42 154 62C136 50 118 58 110 72C100 76 96 92 98 112L84 128C66 132 48 124 42 100Z"/>',
    '<path d="M118 124C112 150 120 196 138 204C156 200 164 168 158 146C150 140 146 138 156 130C146 124 130 120 118 124Z"/>',
    '<path d="M32 58C40 8 142 0 156 50L184 60C186 68 176 70 166 67L40 74C28 74 24 64 32 58Z"/>',
    '<circle cx="52" cy="60" r="25"/><path d="M44 104C36 60 66 20 112 26C138 30 150 46 150 62C128 52 104 60 92 84C84 104 70 120 50 122Z"/>',
  ];
const which = id => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HAIR.length;

const shape = person =>
  `<svg viewBox="0 0 190 250" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="190" height="250" fill="#d3bd95"/><ellipse cx="100" cy="112" rx="84" ry="104" fill="#f3e8cd"/>${person ? `<g fill="#33261b"><path d="${HEAD}"/>${HAIR[which(person.id ?? person.name)]}</g><path d="M62 196L118 184L132 203L96 216Z" fill="#efe3c8"/>` : ''}</svg>`;

// ---- The pool, and who has what of it
let world = () => null,
  pool = { of: null, list: [] },
  faces = { key: '', map: new Map() };
export const playing = f => void (world = f);
function all() {
  const P = G.portraits;
  if (pool.of !== P)
    pool = {
      of: P,
      list: Object.entries(P ?? {})
        .map(([id, f]) => ({ id, ...f }))
        .sort((a, b) => (a.id < b.id ? -1 : 1)),
    };
  return pool.list;
}
function faceOf(person) {
  const w = world(),
    L = all();
  if (!w?.departments || !L.length) return null;
  const heads = Object.values(w.departments.of).map(d => d.head?.name),
    asked = Object.keys(w.departments.of.staff?.notes?.drawn ?? {}).length,
    key = [w.seed, w.t, w.econ.news.length, asked, ...heads].join();
  if (faces.key !== key || faces.w !== w || faces.L !== L) faces = { key, w, L, map: settle(w, L) };
  return L.find(f => f.id === faces.map.get(person.name)) ?? null;
}
// Where the files of a pack lie, for the page
const folder = id =>
  id.includes(':') ? `/mods/${id.split(':')[0]}/portraits/` : '/experiments/prototype/packs/base-1904/portraits/';

// The html is the same before a picture has come and after, or the sheet would be drawn again for it. Pictures are held
// on to once they were asked for, and a sheet that is drawn again has them at once
const kept = new Map();
function show(person, cls, kind) {
  const f = person && faceOf(person),
    url = f?.[kind] && folder(f.id) + f[kind];
  if (url && typeof Image !== 'undefined' && !kept.has(url)) kept.set(url, Object.assign(new Image(), { src: url }));
  const img = url
    ? `<img src="${esc(url)}" alt="" decoding="sync" draggable="false" onload="this.closest('.portrait').classList.add('there')">`
    : '';
  return `<span class="portrait ${kind === 'halftone' ? 'dots ' : ''}${cls}" role="img" aria-label="${person ? esc(person.name) : 'Empty chair'}"><span>${shape(person)}${img}</span></span>`;
}
export const portrait = (person, cls = '') => show(person, cls, 'file');
export const halftone = (person, cls = '') => show(person, cls, 'halftone');
