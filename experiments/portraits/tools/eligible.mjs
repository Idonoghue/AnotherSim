// Which of the found photographs may be used: every maker known and dead by 1956, one person, a plain studio portrait.
//   node eligible.mjs <source dir> <man|woman>      prints ids; writes eligible-<sex>.json, in the form contact.mjs reads
import { readFileSync, writeFileSync, mkdirSync, symlinkSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const [dir, sex] = process.argv.slice(2),
  found = JSON.parse(readFileSync(join(dir, 'found.json'), 'utf8')),
  makers = JSON.parse(readFileSync(join(dir, 'makers.json'), 'utf8')),
  year = (s) => +(/\d{4}/.exec(s ?? '')?.[0] ?? 9999),
  not = /uniform|militair|klederdracht|japan|chin|indi|hond|fiets|dubbel|en vrouw|en man|reproductie|ten voeten|hoofddoek|kostuum|verkleed|acteur|actrice|predikant|reclame|dode|overleden|kat\b|jeugd|student|schilder/i;
export const list = Object.entries(found).filter(
  ([id, f]) =>
    f.pic && makers[id]?.length && makers[id].every((m) => year(m.died) <= 1956) && !not.test(f.title) && (sex === 'man' ? /(^| )man\b/i.test(f.title) && !/vrouw/i.test(f.title) : /vrouw/i.test(f.title)),
);
const out = join(dir, sex);
mkdirSync(out, { recursive: true });
if (!existsSync(join(out, 'small'))) symlinkSync('../small', join(out, 'small'));
writeFileSync(join(out, 'found.json'), JSON.stringify(Object.fromEntries(list)));
console.log(sex, list.length);
