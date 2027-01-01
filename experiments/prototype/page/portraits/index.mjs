// The portrait of somebody, wherever a person is shown: on a folder, a proposal, an objection, a personnel file.
//   portrait(person, cls)   html: a mounted picture that fills the box it is put in. person: { id, name, age? }, or
//   null
//                           for an empty chair
// What is here are only stand-ins, heads cut out of black paper, and the same person always has the same one. Which
// kind of picture it is to be is still being tried out; whoever shows a person asks here and needs to change nothing
// when that is settled. Only html: nothing here decides or changes anything.
import { esc } from '../words.mjs';

const HEAD =
    'M66 178C58 160 44 140 44 104C44 62 70 34 106 34C132 34 148 50 150 74C150 82 148 86 152 94L166 116C168 120 163 122 156 122C155 127 158 130 155 134C158 138 155 142 152 143C154 152 152 162 140 165C128 168 120 168 118 178C117 194 130 200 152 210C172 218 180 232 182 262H8C10 232 24 216 44 208C60 202 68 196 66 178Z',
  HAIR = [
    '<path d="M42 100C36 56 64 26 104 26C136 24 152 42 154 62C136 50 118 58 110 72C100 76 96 92 98 112L84 128C66 132 48 124 42 100Z"/>',
    '<path d="M118 124C112 150 120 196 138 204C156 200 164 168 158 146C150 140 146 138 156 130C146 124 130 120 118 124Z"/>',
    '<path d="M32 58C40 8 142 0 156 50L184 60C186 68 176 70 166 67L40 74C28 74 24 64 32 58Z"/>',
    '<circle cx="52" cy="60" r="25"/><path d="M44 104C36 60 66 20 112 26C138 30 150 46 150 62C128 52 104 60 92 84C84 104 70 120 50 122Z"/>',
  ];
const which = id => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HAIR.length;

export const portrait = (person, cls = '') =>
  `<span class="portrait ${cls}" role="img" aria-label="${person ? esc(person.name) : 'Empty chair'}"><svg viewBox="0 0 190 250" width="100%" height="100%" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect width="190" height="250" fill="#d3bd95"/><ellipse cx="100" cy="112" rx="84" ry="104" fill="#f3e8cd"/>${person ? `<g fill="#33261b"><path d="${HEAD}"/>${HAIR[which(person.id ?? person.name)]}</g><path d="M62 196L118 184L132 203L96 216Z" fill="#efe3c8"/>` : ''}</svg></span>`;
