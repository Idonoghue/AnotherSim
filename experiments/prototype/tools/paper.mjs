// Reads the newspaper without a screen: plays a region and prints its issues as text.
//   node tools/paper.mjs [--seed 1] [--years 20] [--left run|ask|hand] [--from 1] [--to 240] [--only heads]
//   --left      how everything is left to the departments (run)
//   --from --to which months are printed.  --only heads: a line for each issue
//   --keep f    writes the game to a file, as the page saves it
//   --dull, --great    only issues of this weight
import fs from 'node:fs';
import '../fake.mjs';
import { act, begin } from '../core/door.mjs';
import { G, use } from '../core/game.mjs';
import { write } from '../core/save.mjs';
import { when, show } from '../page/words.mjs';
import { departments, office } from '../sim/departments/index.mjs';
import '../sim/departments/all.mjs';
import { month, start } from '../sim/index.mjs';
import { issues, title, wires } from '../trade/gazette.mjs';
import { post } from '../trade/offers.mjs';
import { load } from '../world/make.mjs';

// A region of this seed, with everything left to the departments in this way
export async function region(seed, left = 'run') {
  const w = start(JSON.parse(JSON.stringify(await load(seed))));
  begin(w);
  for (const id of Object.keys(departments())) {
    for (const name of Object.keys(office(w).of[id].sets)) act(w, 'leaveTo', { dept: id, act: name, set: null });
    act(w, 'leaveTo', { dept: id, set: left });
  }
  show(w);
  return w;
}
export function text(w, q) {
  const o = [`==== ${title(w)}, No. ${q.n}, ${q.day[2]} ${when(q.t)}   [${q.size}]`],
    story = s =>
      o.push(
        '',
        s.head.toUpperCase(),
        ...[s.bank && `  ${s.bank}`, s.line && `  / ${s.line} /`].filter(Boolean),
        ...s.text,
      );
  story(q.lead);
  q.pieces.forEach(story);
  if (q.small.length) o.push('', '-- small news');
  for (const s of q.small)
    o.push(`${s.place ? s.place.toUpperCase() + '. ' : ''}${s.items.map(x => x.text).join(' ')}`);
  if (q.works) {
    o.push('', '-- public works');
    for (const r of q.works.rows)
      o.push(
        `${r.what}${r.at ? ', ' + r.at : ''}  ${r.part}%  ${r.by ? 'by ' + when(r.by) : r.why}${r.late ? ' (late)' : ''}`,
      );
    if (q.works.more) o.push(`and ${q.works.more} more`);
  }
  if (q.offices) o.push('', '-- from the offices', ...q.offices.map(x => x.text));
  o.push('', `-- markets: ${q.market.text}`, q.market.rows.map(r => r.join(' ')).join('; '));
  if (q.letter) o.push('', '-- to the editor', q.letter.text, `        ${q.letter.by}`);
  for (const a of q.adverts ?? []) o.push('', `[ ${a.head} / ${a.text}${a.price ? ` / ${a.price}` : ''} ]`);
  for (const x of wires(w).filter(x => x.t === q.t)) o.push('', `TELEGRAM ${x.clock} ${x.text}   ${x.from ?? ''}`);
  for (const x of q.notes ?? []) o.push(`   (note) ${x.text}`);
  return o.join('\n');
}

if (process.argv[1] === import.meta.filename) {
  const argv = process.argv.slice(2),
    opt = (k, or) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : or),
    w = await region(+opt('seed', 1), opt('left', 'run')),
    years = +opt('years', 20);
  void [G, use];
  for (let t = 0; t < years * 12; t++) month(w, { due: post });
  const from = +opt('from', 1),
    to = +opt('to', years * 12);
  for (const q of issues(w)) {
    if (q.t < from || q.t > to) continue;
    if (argv.includes('--dull') && q.size !== 'modest') continue;
    if (argv.includes('--great') && q.size !== 'great') continue;
    console.log(
      opt('only') === 'heads'
        ? `${q.t} ${q.size.padEnd(6)} ${[q.lead, ...q.pieces].map(s => `${s.kind}: ${s.head}`).join(' | ')}`
        : text(w, q) + '\n',
    );
  }
  if (opt('keep')) fs.writeFileSync(opt('keep'), write(w));
  const all = JSON.stringify(issues(w)).length,
    whole = JSON.stringify(w).length;
  console.log(
    `${issues(w).length} issues, ${Math.round(all / 1000)} KB of ${Math.round(whole / 1000)}. Telegrams: ${wires(w).length}`,
  );
}
