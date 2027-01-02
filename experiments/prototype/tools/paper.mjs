// Reads the newspaper without a screen: plays a region and prints its issues as text.
//   node tools/paper.mjs [--seed 1] [--years 20] [--left run|ask|hand] [--from 1] [--to 240] [--only heads]
//   --left      how everything is left to the departments (run)
//   --ill       nothing is left to them, and whoever governs does everything wrong: ruin() below. For hearing how the
//               paper speaks of such a one, beside the same month without it
//   --from --to which months are printed.  --only heads: a line for each issue
//   --keep f    writes the game to a file, as the page saves it
//   --dull, --great    only issues of this weight
import fs from 'node:fs';
import '../fake.mjs';
import { act, begin, quote } from '../core/door.mjs';
import { G, use } from '../core/game.mjs';
import { write } from '../core/save.mjs';
import { when, show } from '../page/words.mjs';
import { departments, office } from '../sim/departments/index.mjs';
import '../sim/departments/all.mjs';
import { month, start } from '../sim/index.mjs';
import { issues, letters, title, wires } from '../trade/gazette.mjs';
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
// Somebody who ruins a region, and only by what a player can do as well. Called before every month: no more money for
// the roads, the rates up and up, works bought and shut, and a road begun and left lying
export function ruin(w) {
  const US = 'administration',
    done = (k, args) => !!quote(w, k, args).ok && act(w, k, args)?.ok !== false,
    ours = () => w.econ.sites.filter(s => s.payer === US),
    buy = () => {
      const F = Object.values(w.firms)
        .filter(f => f.open && f.owner !== US && f.building && f.hands > 5)
        .sort((a, b) => b.hands - a.hands);
      F.find(f => done('buyWorks', { firm: f.id }));
    },
    shut = () => {
      for (const f of Object.values(w.firms)) if (f.open && f.owner === US) done('closeWorks', { firm: f.id });
    },
    { t } = w;
  if (t === 1) {
    done('spend', { roads: 0 });
    done('borrow', { amount: 9000, months: 120 });
  }
  if (t > 1 && t % 22 === 2) buy();
  if (t % 22 === 7) shut();
  if (t % 24 === 9) done('rates', { rate: w.econ.rates + 0.08 });
  if (t === 24) done('dues', { due: 1.2 });
  if (t > 9 && t < 40 && !ours().length)
    Object.values(w.roads)
      .filter(l => l.mode !== 'rail' && l.mode !== 'metalled')
      .sort((a, b) => b.km - a.km)
      .find(l => done('road', { road: l.id }));
  if (t % 30 === 20) for (const s of ours()) done('stopWork', { site: s.id });
  if (t % 30 === 4) for (const s of ours()) done('goOn', { site: s.id });
}
export function text(w, q) {
  const o = [`==== ${title(w)}, No. ${q.n}, ${q.day[2]} ${when(q.t)}   [${q.size}]`],
    story = s =>
      o.push(
        '',
        s.head.toUpperCase(),
        ...[s.bank && `  ${s.bank}`, s.line && `  / ${s.line} /`].filter(Boolean),
        ...(s.dated ? [`${s.dated}. ${s.text[0]}`, ...s.text.slice(1)] : s.text),
      );
  story(q.lead);
  q.pieces.forEach(story);
  if (q.small.length) o.push('', '-- small news');
  for (const s of q.small)
    o.push(
      `${s.place ? s.place.toUpperCase() + '. ' : ''}${s.items.map((x, i) => `${x.dated && x.dated !== s.items[i - 1]?.dated ? `(${x.dated.slice(0, 3)}.) ` : ''}${x.text}`).join(' ')}`,
    );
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
  for (const l of letters(q)) o.push('', '-- to the editor', l.text, `        ${l.by}`);
  for (const a of q.adverts ?? []) o.push('', `[ ${a.head} / ${a.text}${a.price ? ` / ${a.price}` : ''} ]`);
  for (const x of wires(w).filter(x => x.t === q.t)) o.push('', `TELEGRAM ${x.clock} ${x.text}   ${x.from ?? ''}`);
  for (const x of q.notes ?? []) o.push(`   (note) ${x.month ? x.month.slice(0, 3) + '. ' : ''}${x.text}`);
  return o.join('\n');
}

if (process.argv[1] === import.meta.filename) {
  const argv = process.argv.slice(2),
    opt = (k, or) => (argv.includes('--' + k) ? argv[argv.indexOf('--' + k) + 1] : or),
    ill = argv.includes('--ill'),
    w = await region(+opt('seed', 1), ill ? 'hand' : opt('left', 'run')),
    years = +opt('years', 20);
  void [G, use];
  for (let t = 0; t < years * 12; t++) {
    if (ill) ruin(w);
    month(w, { due: post });
  }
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
