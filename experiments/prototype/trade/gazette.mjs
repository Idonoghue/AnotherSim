// The Marrable Advertiser. Once a month it takes what the month's work has left in econ.news, which is a plain record,
// and prints what a local paper would: the place first, the thing itself, the sum, how many hands, and seldom an
// opinion.
//   print(w): called from trade/offers.mjs at the end of the month. Adds to econ.cuttings: { t, head, text, kind?,
//   rows?, place, building?, field?, firm?, plot?, road?, who?, buildings?, plots? }: what it is about, and buildings
//   or plots only where there are several.  kind: 'advert' or 'market', and rows are for a market table
//   leads(e): where a notice leads, as 'building:b63'. unread(w), filed(w): the notices still to be read, and those
//   that have been; seen(w, e) files one. A notice is read when somebody has looked at it, and that is kept with it
//   (read: the month)
//   paper(w): everything there is to show, oldest first: cuttings, slips (what only concerns us: letters and bargains,
//   slip: true), and the plain lines of a game saved before there was a paper
// How local papers of 1890 to 1911 put things is in .claude/skills/period-letters/SKILL.md. Nothing is printed that
// isn't in the record, and nobody is quoted. Not everything is news: most months have one or two pieces, and some have
// none.
import { hash, nameOf } from './books.mjs';
import { few, cap } from './facts.mjs';
import { act } from '../core/door.mjs';
import { called } from '../core/game.mjs';
import { date } from '../core/time.mjs';
import { low, name as goodName, many } from './goods.mjs';
import { sterling, shillings, told, MONTHS } from '../page/words.mjs';
import { ACRES, tons } from '../page/units.mjs';
export const TITLE = 'The Marrable Advertiser';
const US = 'administration',
  MOST = 3,
  acres = ha => {
    const a = ha * ACRES;
    return a < 20 ? few(Math.round(a)) : String(Math.round(a / 5) * 5);
  },
  num = s => +String(s).replace(/[£,]/g, ''),
  pct = x => {
    const q = Math.round(x * 4),
      n = Math.floor(q / 4);
    return `${n}${['', '¼', '½', '¾'][q % 4]} per cent`;
  },
  article = s => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s,
  monthOf = (w, t) => MONTHS[date(w, t).month],
  when = (w, t) => `${monthOf(w, t)}${date(w, t).year === date(w).year ? '' : ` ${date(w, t).year}`}`;
const NOUN = {
  'linen mill': 'mill',
  coal: 'colliery',
  ore: 'ore pit',
  clay: 'clay pit',
  stone: 'quarry',
  sand: 'sand pit',
  salt: 'salt works',
  cartwright: 'cart works',
};

// ---- Who and what
// --------------------------------------------------------------------------------------------------------------
const noun = f => NOUN[f.way] || called(f.way),
  isFarm = f => /farms$/.test(f.name) || (f.owner?.endsWith?.('-farms') && f.id === f.owner);
function works(w, f) {
  // Messrs Tolley's brewery, Broome Colliery, the Tolley printworks, Mr Rudge's foundry, the Cray farms
  if (f.id === 'broome' && f.way === 'coal') return 'Broome Colliery';
  if (isFarm(f)) return 'the ' + f.name;
  const p = w.parties[f.owner];
  if (p?.kind === 'person' && f.name.startsWith(p.name + "'s ")) return 'Mr ' + f.name;
  if (f.name.endsWith(' ' + called(f.way))) return 'the ' + f.name;
  return f.owner === US ? `the ${noun(f)} belonging to the Administration` : `Messrs ${f.name}'s ${noun(f)}`;
}
const person = (w, id) => {
    const p = w.parties[id];
    return id === 'landlords'
      ? 'one of the landlords'
      : id === 'broome'
        ? 'the owners of Broome Colliery'
        : p?.kind === 'farm'
          ? `the farmers of ${w.places[w.firms[id]?.place]?.name || p.name.replace(/ farms$/, '')}`
          : id === US
            ? 'the Administration'
            : id === 'outside'
              ? 'a company Outside'
              : `Mr ${p?.name || nameOf(w, id)}`;
  },
  firm = (w, id) => {
    const p = w.parties[id];
    return p?.kind === 'company' && id !== 'broome'
      ? `Messrs ${p.name}`
      : id === 'landlords'
        ? 'the private landlords'
        : person(w, id);
  },
  plural = (w, id) => id === 'landlords' || id === 'broome' || ['farm', 'company'].includes(w.parties[id]?.kind),
  one = (w, id) => !(id === 'broome' || w.parties[id]?.kind === 'farm'); // one: a single person did it
const hands = f => {
    const b = f?.books?.at(-1);
    return b ? b.hands : 0;
  },
  hand = n => (n === 1 ? 'one hand' : `${few(n)} hands`),
  old = name => (/ /.test(name) ? 'the ' + name : 'Messrs ' + name),
  idle = (w, p) => Math.round(w.econ.at[p]?.idle || 0),
  out = (w, p) =>
    idle(w, p) > 14
      ? `About ${few(Math.round(idle(w, p) / 5) * 5)} persons are now out of work in ${w.places[p].name}.`
      : '',
  at = (w, e, f) => w.places[e.place || f?.place]?.name || '';

// The houses or the field somebody has put up for sale. The month's record names only the works that needs the money
const sale = (w, e) => {
  const s = (w.econ.forSale || []).findLast(s => s.from === e.who && s.t === e.t);
  return !s ? {} : s.building ? { building: s.building } : { field: s.field, place: w.fields[s.field]?.place };
};
// ---- What is printed. [what the record says, how much it matters (3 and up is printed when there's room, 9 always),
// months before the same thing is printed again, the piece] ----
// The piece gets the match, and { w, e, f, at, pick }: pick(...) chooses among ways of saying it, those used least
// first. It returns text, or { head, text, kind, key }, or nothing
const by = (w, id) => ({
  P: cap(person(w, id)),
  p: person(w, id),
  F: cap(firm(w, id)),
  f: firm(w, id),
  have: plural(w, id) ? 'have' : 'has',
  are: plural(w, id) ? 'are' : 'is',
  Phas: one(w, id) ? 'has' : 'have',
  Pis: one(w, id) ? 'is' : 'are',
});
const RULES = [
  // Trade Outside, money, the harvest
  [
    /^Buyers Outside are ordering less/,
    9,
    0,
    () => ({
      head: 'Trade',
      text: 'The accounts of trade Outside are less favourable. Buyers are giving fewer orders, and prices are falling.',
    }),
  ],
  [
    /^Trade Outside is picking up/,
    8,
    0,
    () => ({
      head: 'Trade',
      text: 'A better demand is reported from Outside, and buyers who have held off for some time are giving orders again.',
    }),
  ],
  [
    /^Money is (dearer|cheaper) Outside: ([\d.]+) per cent, and it was (\d+\.\d+)(.*)/,
    5,
    0,
    ({ m }) => ({
      head: 'Money',
      text: `Money is ${m[1]}. About ${pct(+m[2])} is now asked Outside, against ${pct(+m[3])} when it was last noticed here.${m[4] ? ' Lenders are said to be cautious while trade is bad.' : ''}`,
    }),
  ],
  [
    /^The harvest was (poor|good): (\d+) per cent/,
    8,
    0,
    ({ m, w }) => {
      const d = Math.abs(100 - m[2]),
        corn = w.econ.prices.marrable?.grain;
      return {
        head: 'The Harvest',
        text: `The corn is now in, and the yield is about ${few(d)} per cent ${m[1] === 'poor' ? 'below' : 'above'} that of a usual year.${corn ? ` It was making ${sterling(corn)} a ton at Marrable this month.` : ''}`,
      };
    },
  ],
  // Works that close, open and change hands
  [
    /^(.+) has closed\. (.+)\. (\d+) people worked there/,
    9,
    0,
    ({ m, w, e, f, L, before }) => {
      const said = before(/under consideration|are considering whether/),
        lent = L.filter(x => x.firm === e.firm && / lost £.* lent to /.test(x.text)).map(x =>
          x.text.match(/^(.*) lost (£[\d,]+) lent/),
        ),
        ours = /Administration closed/.test(m[2]),
        months = m[2].match(/for (\d+) months/);
      return [
        `${cap(works(w, f))} was closed this month${ours ? ' by order of the Administration' : ''}, and ${hand(+m[3])} ${+m[3] === 1 ? 'has' : 'have'} been discharged.`,
        ours
          ? ''
          : said
            ? `It will be remembered that this was being considered in ${said}.`
            : months
              ? `It had been working at a loss for ${few(+months[1])} months.`
              : /loans/.test(m[2])
                ? 'It is understood that there were loans which could not be met.'
                : 'It is understood that there was no money left to go on with.',
        lent.length
          ? `${cap(lent.map(x => `${/Administration/.test(x[1]) ? 'the Administration' : x[1].replace(/^The /, 'the ').replace(/^Lenders/, 'lenders')} ${/^Lenders/.test(x[1]) ? 'lose' : 'loses'} ${x[2]}`).join(', and '))} by it.`
          : '',
        out(w, f.place),
      ]
        .filter(Boolean)
        .join(' ');
    },
  ],
  [
    /^Somebody Outside has bought (.+), which had stood shut for (.+), and is making (an? .+) of it/,
    9,
    0,
    ({ m, at }) =>
      `The premises lately occupied by ${old(m[1])}, which have been closed for ${m[2]}, have been sold to a buyer Outside. It is intended to turn them into ${m[3]}.`,
  ],
  [
    /^(.+), once a foreman there, has opened (.+) again with half the machines(?: and (.+)'s backing)?/,
    9,
    0,
    ({ m, f, w }) =>
      `Work was begun again this month at ${/ /.test(m[2]) ? 'the ' + m[2] : `the ${noun(f)} lately belonging to Messrs ${m[2]}`}, which has been taken by Mr ${m[1]}, who was formerly foreman there. Only half of the machines are to be used at first${hands(f) ? `, and ${few(hands(f))} hands have been engaged` : ''}.${m[3] ? ` ${cap(m[3] === 'Private landlords' ? 'one of the private landlords' : /farms$/.test(m[3]) ? `the farmers of ${m[3].replace(/ farms$/, '')}` : 'Mr ' + m[3])} ${/farms$/.test(m[3]) ? 'have' : 'has'} an interest in it.` : ''}`,
  ],
  [
    /^(.+), who was a foreman at (.+), has been trying to raise (£[\d,]+) to open it again, and could not/,
    6,
    0,
    ({ m }) =>
      `Mr ${m[1]}, formerly foreman ${/ /.test(m[2]) ? 'at' : 'to'} ${old(m[2])}, has been endeavouring to raise ${m[3]} in order to open the works again. We understand that he has not succeeded.`,
  ],
  [
    /^A company Outside has reopened (.+) with (£[\d,]+)/,
    9,
    0,
    ({ m, f, w }) =>
      `${cap(works(w, f)).replace(/^The (\w+) belonging.*/, 'The $1')}, which has been closed for some time, has been taken by a company Outside, with a capital of ${m[2]}, and hands are being engaged.`,
  ],
  [
    /^(.+) (?:has|have) bought (.+), which had stood shut, and opened it again: (.+)/,
    9,
    0,
    ({ m, e, w }) => {
      const b = by(w, e.who);
      return `The premises lately occupied by ${old(m[2])}, which have been standing idle, have been bought by ${b.f}, and are to be worked again.`;
    },
  ],
  [
    /^The Administration has reopened (.+)/,
    9,
    0,
    ({ m, f }) =>
      `The ${noun(f)} lately belonging to ${old(m[1])} has been taken over by the Administration, and work has begun there again with about half the machinery.`,
  ],
  [
    /^The Administration has bought (.+)/,
    8,
    0,
    ({ m, f, w }) =>
      `The ${noun(f)} of ${old(m[1])} is now the property of the Administration.${hands(f) ? ` ${cap(few(hands(f)))} hands are employed there.` : ''}`,
  ],
  [
    /^(.+) now belongs to (.+)/,
    8,
    0,
    ({ e, w, f }) => `The ${noun(f)}, lately the property of the Administration, has passed to ${firm(w, e.who)}.`,
  ],
  [
    /^(.+) (?:has|have) set up (a son|a brother) in (.+) with (an? .+), (\S+) hands(?:, borrowing £[\d,]+ of it)?: (?:nobody here made (.+), and)?/,
    9,
    0,
    ({ m, e, w }) => ({
      head: m[3],
      text: `${cap(article(m[4].replace(/^an? /, '')))} is to be built here for ${m[2]} of ${person(w, e.who).replace(/^the owners of.*/, 'one of the owners of Broome Colliery')}. It will employ ${m[5]} hands.${m[6] ? ` ${{ print: 'There has been no printing done', joinery: 'Doors and windows have not been made', cycles: 'Bicycles have not been made' }[m[6]] || `${cap(m[6])} ${many(m[6]) ? 'have' : 'has'} not been made`} in the district before.` : ''}`,
    }),
  ],
  [
    /^(.+) has opened, with room for (.+) hands/,
    9,
    0,
    ({ m, f, w }) =>
      `${cap(works(w, f))} was opened this month in the premises which had been standing idle. There is room for ${m[2]} hands.`,
  ],
  [
    /^(.+) has opened$/,
    8,
    0,
    ({ f, w }) =>
      f && `${cap(works(w, f))} was opened this month${hands(f) ? `, ${few(hands(f))} hands being taken on` : ''}.`,
  ],
  // Works in difficulties
  [
    /^The owners of (.+), Outside, are asking whether to close it\. It has lost (£[\d,]+) in eight months/,
    9,
    12,
    ({ m, f, w }) =>
      `It is reported that the owners of ${works(w, f).replace('Messrs ', '')}, who are Outside, are considering whether it shall be carried on. There has been a loss of ${m[2]} in eight months. ${cap(few(hands(f)))} hands are employed there.`,
  ],
  [
    /^(.+) has cut wages to (\d+) per cent of the usual rate/,
    8,
    4,
    ({ m, f, w, pick }) => {
      const d = few(100 - m[2]),
        n = few(hands(f));
      return pick(
        `A reduction of wages has been made at ${works(w, f)}. The rate is now ${d} per cent below what is usual. ${cap(n)} hands are affected.`,
        `The hands at ${works(w, f)}, ${n} in number, have had their wages reduced, and are now paid ${d} per cent below the usual rate. Slackness of trade is given as the cause.`,
      );
    },
  ],
  [
    /^(.+) is putting (\d+) people off\. It lost (£[\d,]+) last month/,
    9,
    3,
    ({ m, f, w, pick, before }) =>
      before(/put off|discharge /)
        ? `${+m[2] === 1 ? 'One more hand has' : `A further ${hand(+m[2])} have`} been put off at ${works(w, f)}. ${hands(f) ? `There ${hands(f) === 1 ? 'is' : 'are'} ${few(hands(f))} left. ` : ''}${out(w, f.place)}`.trim()
        : pick(
            `${cap(hand(+m[2]))} ${+m[2] === 1 ? 'was' : 'were'} put off this month at ${works(w, f)}, which is understood to be working at a loss. ${out(w, f.place)}`.trim(),
            `Owing to want of trade it has been found necessary to discharge ${few(+m[2])} of the hands at ${works(w, f)}. ${out(w, f.place)}`.trim(),
          ),
  ],
  [
    /^(.+) has gone on to four days a week/,
    9,
    0,
    ({ f, w }) =>
      `${cap(works(w, f))} is on short time. Work is being carried on for four days in the week, by which means it is hoped that nobody will have to be discharged.`,
  ],
  [
    /^(.+) is working six days again/,
    7,
    0,
    ({ f, w, before }) => {
      const t = before(/on short time/);
      return `Full time has been resumed at ${works(w, f)}, where the hands have been working four days a week${t ? ` since ${t}` : ''}.`;
    },
  ],
  [
    /^(.+) is making less\. (.+)/,
    4,
    18,
    ({ m, f, w }) =>
      f.books.length < 12
        ? null
        : /cannot sell/.test(m[2])
          ? `${cap(works(w, f))} is not fully employed, there being a good deal of stock on hand.`
          : /orders/.test(m[2])
            ? `Orders are reported to be fewer at ${works(w, f)}, and less is being made.`
            : `Less is being made at ${works(w, f)}, where it is said that present prices do not cover the cost.`,
  ],
  [
    /^(.+) is paying full wages again/,
    6,
    0,
    ({ f, w, before }) => {
      const t = before(/reduction of wages|wages reduced/);
      return t
        ? `The reduction of wages which was made at ${works(w, f)} in ${t} has been withdrawn.`
        : `The hands at ${works(w, f)} have had their wages restored to the usual rate.`;
    },
  ],
  [
    /^(.+) has gone back to the ordinary wage\. It has lost money for (\d+) months/,
    5,
    0,
    ({ f, w, before }) =>
      `The advance of a shilling in the pound, which was given ${(t => (t ? `in ${t}` : 'some time ago'))(before(/advance of a shilling/))} at ${works(w, f)}, has been taken off again.`,
  ],
  [
    /^(.+) has taken off its second shift/,
    5,
    0,
    ({ f, w, before }) => {
      const t = before(/second shift has been put on/);
      return `The second shift ${t ? `which was put on in ${t} ` : ''}at ${works(w, f)} has been taken off.`;
    },
  ],
  [
    /^(.+) has sold an eighth of its machines Outside\. The rates have gone from (\d+)p to (\d+)p/,
    9,
    0,
    ({ m, f, w }) =>
      `A part of the machinery at ${works(w, f)}, amounting to about an eighth, has been sold Outside. The rates, which were ${shillings(m[2] / 100)} in the pound and are now ${shillings(m[3] / 100)}, are given as the reason.`,
  ],
  [
    /^The seam at (.+) is getting thin/,
    8,
    0,
    ({ w, f }) =>
      `The seam at present being worked at ${works(w, f)} is becoming thin, and more men are needed to raise the same quantity of coal.`,
  ],
  // Notices
  [
    /^(.+) (?:has|have) put (.+ houses|a house) in (.+) up for sale at (£[\d,]+)/,
    7,
    0,
    ({ m, e, w }) => ({
      kind: 'advert',
      head: 'To be Sold',
      text: `${cap(m[2])} at ${m[3]}, let to tenants. Price ${m[4]}. Apply to ${firm(w, e.who)}.`,
      about: sale(w, e),
    }),
  ],
  [
    /^(.+) (?:has|have) put ([\d.]+) hectares up for sale at (£[\d,]+)/,
    7,
    0,
    ({ m, e, w, at }) => ({
      kind: 'advert',
      head: 'To be Sold',
      text: `About ${acres(+m[2])} acres of land${at ? ` at ${at}` : ''}. Price ${m[3]}. Apply to ${firm(w, e.who)}.`,
      about: sale(w, e),
    }),
  ],
  [
    /^(.+) is looking for a partner with money/,
    7,
    0,
    ({ e, w, f }) => ({
      kind: 'advert',
      head: 'Partner Wanted',
      text: `With capital, in ${article(noun(f))} at ${w.places[f.place].name} employing ${few(hands(f))} hands. Apply to ${person(w, e.who)}.`,
    }),
  ],
  [
    /^(.+) is selling (\d+) tonnes of (.+) for whatever it will fetch/,
    6,
    0,
    ({ m, e, w, f }) => ({
      kind: 'advert',
      head: 'To be Cleared',
      text: `${cap(tons(+m[2], true))} of ${low(m[3])}, at what ${many(m[3]) ? 'they' : 'it'} will fetch. Apply at ${works(w, f)}, ${w.places[f.place].name}.`,
    }),
  ],
  [
    /^(.+) (?:has|have) sold houses in (.+) to a buyer Outside for (£[\d,]+)/,
    5,
    0,
    ({ m, e, w }) => ({
      head: m[2],
      text: `The houses which ${firm(w, e.who)} had advertised have been bought by a person Outside for ${m[3]}.`,
    }),
  ],
  // What people have done with their money
  [
    /^(.+) (?:has|have) built on for (£[\d,]+), room for (\d+) per cent more: (.+)/,
    7,
    0,
    ({ m, f, w, pick }) => {
      const why = /orders/.test(m[4])
        ? 'there being more orders than can be executed'
        : 'the present premises being full';
      return pick(
        `${cap(works(w, f))} is to be enlarged at a cost of ${m[2]}, ${why}.`,
        `An addition is to be made to ${works(w, f)}, which will allow of about ${few(+m[3])} per cent more being made. The cost is put at ${m[2]}.`,
      );
    },
  ],
  [
    /^(.+) has finished building on/,
    5,
    0,
    ({ f, w }) =>
      `The addition to ${works(w, f)} has been completed.${hands(f) ? ` The number of hands is now ${few(hands(f))}.` : ''}`,
  ],
  [/^(.+) is building on$/, 5, 0, ({ f, w }) => `${cap(works(w, f))} is being enlarged.`],
  [
    /^(.+) (?:has|have) put in new machines for (£[\d,]+), and (.+) fewer hands? are needed/,
    6,
    0,
    ({ m, f, w }) => `New machinery is to be put into ${works(w, f)} at a cost of ${m[2]}.`,
  ],
  [
    /^The new machines at (.+) are at work\. (.+) fewer hands are needed/,
    7,
    0,
    ({ m, f, w }) =>
      `The new machinery at ${works(w, f)} has been set to work. ${/^(No|One)$/.test(m[2]) ? '' : `It does the work of ${m[2].toLowerCase()} hands.`}`.trim(),
  ],
  [
    /^(.+) has put on a second shift: (.+) people in/,
    8,
    0,
    ({ f, w }) =>
      `A second shift has been put on at ${works(w, f)}, and a number of persons who were out of work have been taken on.`,
  ],
  [
    /^(.+) (?:has|have) raised wages by a shilling in the pound/,
    8,
    0,
    ({ f, w }) =>
      `The hands at ${works(w, f)} have received an advance of a shilling in the pound. ${cap(few(hands(f)))} are employed there.`,
  ],
  [
    /^(.+) (?:has|have) (?:gave|given) the hands Saturday afternoons/,
    8,
    0,
    ({ f, w, e }) =>
      `The hands at ${works(w, f)} are in future to have their Saturday afternoons. This has been done without any reduction in their wages, and we are pleased to record it.`,
  ],
  [
    /^(.+) (?:has|have) bored for more coal, for (£[\d,]+)/,
    7,
    0,
    ({ m, f, w }) =>
      `Boring has been begun at ${works(w, f)}, to ascertain whether there is more coal below the seam now being worked. The owners have set aside ${m[2]} for the purpose.`,
  ],
  [
    /^The boring at (.+) has found (more coal|only rock)/,
    9,
    0,
    ({ m, f, w, before }) => {
      const t = before(/^Boring has been begun/),
        B = `The boring ${t ? `begun in ${t} ` : ''}at ${works(w, f)}`;
      return m[2] === 'more coal'
        ? `${B} has been successful, and more coal has been found.`
        : `${B} has been given up, nothing but rock having been met with.`;
    },
  ],
  [
    /^(.+) (?:has|have) built (.+ houses|a house) in (.+) for (?:its|their) own hands/,
    7,
    6,
    ({ m, e, w }) => ({
      head: m[3],
      text: `${cap(m[2])} ${m[2] === 'a house' ? 'is' : 'are'} to be built by ${firm(w, e.who)} for ${plural(w, e.who) ? 'their' : 'his'} hands, there being none to let in the place.`,
    }),
  ],
  [
    /^(.+) (?:has|have) built (.+ houses|a house) to let in (.+):/,
    5,
    10,
    ({ m, e, w }) => ({
      head: m[3],
      text: `${cap(m[2])} ${m[2] === 'a house' ? 'is' : 'are'} being built here by ${firm(w, e.who)}, to let. There is at present no house empty in the place.`,
    }),
  ],
  [
    /^(.+) (?:has|have) built a shop in (.+?):/,
    4,
    12,
    ({ m, e, w }) => ({ head: m[2], text: `Another shop is to be built here, the property of ${person(w, e.who)}.` }),
  ],
  [
    /^(.+) (?:has|have) built a reading room in (.+?):/,
    8,
    0,
    ({ m, e, w, pick }) => ({
      head: m[2],
      text: pick(
        `A reading-room is to be provided here at the expense of ${person(w, e.who)}. There has for a long time been a want of some place, other than the inn, where the men could sit of an evening.`,
        `The place is to have a reading-room, which will be built by ${person(w, e.who)}. At present there is nowhere to sit but the inn.`,
      ),
    }),
  ],
  [
    /^Finished in (.+): a reading room/,
    8,
    0,
    ({ m, e, w }) => {
      const o = w.plots[e.plot]?.owner;
      return {
        head: m[1],
        text: `The new reading-room was opened this month.${o && o !== US ? ` It is the gift of ${person(w, o)}.` : ''}`,
      };
    },
  ],
  [
    /^(.+) (?:has|have) (?:gave|given) a window to the church in (.+?):/,
    7,
    0,
    ({ m, e, w, pick }) => ({
      head: m[2],
      text: pick(
        `The church has been enriched by the gift of a coloured window from ${person(w, e.who)}.`,
        `A coloured window has been placed in the church, the gift of ${person(w, e.who)}.`,
        `A window of coloured glass has been given to the church by ${person(w, e.who)}, and has been much admired.`.replace(
          ', and has been much admired',
          '',
        ),
      ),
    }),
  ],
  [
    /^(.+) (?:has|have) built a villa in (.+?) to live in/,
    6,
    0,
    ({ m, e, w }) => ({ head: m[2], text: `${by(w, e.who).P} ${by(w, e.who).Pis} building a residence here.` }),
  ],
  [
    /^Private landlords have put (.+) neglected houses right for (£[\d,]+)/,
    5,
    24,
    ({ m, w, e }) => {
      const p = w.buildings[e.building]?.place;
      return {
        head: 'House Property',
        text: `${cap(m[1])} houses which had been allowed to get out of repair are being put in order by the private landlords, at a cost of ${m[2]}.`,
      };
    },
  ],
  [
    /^(.+) (?:has|have) bought (.+ houses?) in (.+?) from (.+) for (£[\d,]+)/,
    4,
    12,
    ({ m, e, w }) => ({
      head: m[3],
      text: `${cap(m[2])} here ${/houses$/.test(m[2]) ? 'have' : 'has'} been sold to ${firm(w, e.who)} for ${m[5]}.`,
    }),
  ],
  [
    /^(.+) (?:has|have) (?:took|taken) a (\d+) per cent share in (.+) for (£[\d,]+)/,
    7,
    0,
    ({ m, e, w, f }) => `${by(w, e.who).F} ${by(w, e.who).have} taken a share in ${f ? works(w, f) : m[3]}.`,
  ],
  // Farms
  [
    /^(.+) (?:has|have) bought a steam thresher for (£[\d,]+)/,
    6,
    0,
    ({ m, pick }) =>
      pick(
        `A steam threshing machine has been bought for the farms at a cost of ${m[2]}.`,
        `The farmers have bought a steam threshing machine, for which ${m[2]} was paid.`,
      ),
  ],
  [
    /^(.+) (?:has|have) (?:went|gone) shares in a steam thresher, (£[\d,]+) between (\S+) farms/,
    6,
    0,
    ({ m }) =>
      `${cap(m[3])} of the farmers have joined together to buy a steam threshing machine, at a cost of ${m[2]}.`,
  ],
  [
    /^(.+) (?:has|have) drained ([\d.]+) hectares of wet ground at (.+?):/,
    4,
    18,
    ({ m, pick }) =>
      pick(
        `About ${acres(+m[2])} acres of wet land at ${m[3]} are being drained.`,
        `Draining is in progress at ${m[3]}, where about ${acres(+m[2])} acres have been too wet to bear a proper crop.`,
      ),
  ],
  [/^The draining at (.+) is finished, and ([\d.]+) hectares/, 0, 0, () => null],
  [
    /^(.+) (?:has|have) put ([\d.]+) hectares of (.+) at (.+?) down to grass for sheep and cattle/,
    4,
    18,
    ({ m, pick }) =>
      /hill/.test(m[3])
        ? pick(
            `About ${acres(+m[2])} acres of hill land at ${m[4]} have been laid down to grass. It is said never to have paid for ploughing.`,
            `The plough has been given up on the hill at ${m[4]}, and about ${acres(+m[2])} acres are now in grass for sheep and cattle.`,
          )
        : `About ${acres(+m[2])} acres at ${m[4]} have been laid down to grass for sheep and cattle.`,
  ],
  [
    /^(.+) (?:has|have) turned ([\d.]+) hectares of (.+) at (.+?) to dairying: (.+)/,
    5,
    12,
    ({ m }) =>
      `${m[4]} is in part to be made a dairy farm, about ${acres(+m[2])} acres being given up to cows.${/town wants milk/.test(m[5]) ? ' Milk has been scarce in the town.' : ''}`,
  ],
  [
    /^(.+) (?:has|have) let ([\d.]+) hectares of (.+) at (.+?) to a grazier/,
    4,
    12,
    ({ m }) => `About ${acres(+m[2])} acres at ${m[4]} have been let to a grazier.`,
  ],
  [
    /^(.+) (?:has|have) planted ([\d.]+) hectares of apples and plums at (.+?):/,
    6,
    10,
    ({ m }) =>
      `About ${acres(+m[2])} acres at ${m[3]} have been planted with apples and plums. The fruit is intended for the towns, to which it can be sent by the morning train.`,
  ],
  [
    /^The tenant of (.+) has given it up after a poor harvest\. (\d+) hectares/,
    9,
    0,
    ({ m }) =>
      `The tenant of ${m[1]} has given up the farm after the poor harvest. About ${acres(+m[2])} acres of it have been let for grass, and the remainder has been taken by a neighbour.`,
  ],
  [
    /^(.+) (?:has|have) bought ([\d.]+) hectares from (.+?) for (£[\d,]+)/,
    6,
    0,
    ({ m, e, w }) => {
      const q = Object.values(w.fields).find(q => q.owner === e.who && q.gone == null && q.ha === +m[2]);
      return {
        text: `About ${acres(+m[2])} acres of land belonging to ${/farms$/.test(m[3]) ? 'the ' + m[3] : person(w, Object.keys(w.parties).find(id => w.parties[id].name === m[3]) || m[3])} have been bought by ${firm(w, e.who)} for ${m[4]}.`,
        ...(q ? { about: { field: q.id, place: q.place } } : {}),
      };
    },
  ],
  // Roads, building and the Administration
  [
    /^The road from (.+) to (.+) is (mud|badly rutted)\. A load costs ([\d.]+) times/,
    7,
    10,
    ({ m, pick }) => ({
      head: 'The Roads',
      text:
        m[3] === 'mud'
          ? pick(
              `The road from ${m[1]} to ${m[2]} is reported to be little better than mud. It costs ${m[4]} times as much to send a load by it as it would by a sound road.`,
              `We have to refer to the road from ${m[1]} to ${m[2]}, which is now mud. The cost of carriage by it is ${m[4]} times what it should be.`,
            )
          : `The road from ${m[1]} to ${m[2]} is badly rutted, and carriers are charging accordingly.`,
    }),
  ],
  [
    /^The road from (.+) to (.+) has been put right/,
    5,
    12,
    ({ m }) => ({ head: 'The Roads', text: `The road from ${m[1]} to ${m[2]} has been put in repair.` }),
  ],
  [
    /^The road from (.+) to (.+) is finished/,
    9,
    0,
    ({ m, e, w }) => ({
      head: 'The Roads',
      text: `The new road from ${m[1]} to ${m[2]} has been completed and is open to traffic.${w.roads[e.road]?.mode === 'metalled' ? ' It is laid with stone throughout.' : ''}`,
    }),
  ],
  [
    /^Building has stopped at (.+) in (.+?): (.+)/,
    6,
    8,
    ({ m }) => ({
      head: m[2],
      text: `${/machines/.test(m[1]) ? 'The putting in of the new machinery' : /^draining|^a boring/.test(m[1]) ? `The ${m[1].replace(/^a /, '')}` : `The building of ${m[1]}`} is at a stand, ${/no money/.test(m[3]) ? 'the money for it having come to an end' : 'there being no builders to be had'}.`,
    }),
  ],
  [
    /^Finished in (.+): (.+)/,
    6,
    0,
    ({ m, e, w, L }) =>
      /barn/.test(m[2]) || L.some(x => / has opened$/.test(x.text) && x.place === e.place)
        ? null
        : {
            head: m[1],
            text: `${cap(m[2])} has been completed here${w.plots[e.plot]?.owner === US ? ' for the Administration' : ''}.`,
          },
  ],
  [
    /^(\d+) new plots are ready to build on in (.+)/,
    7,
    0,
    ({ m }) => ({
      head: m[2],
      text: `The new streets have been laid out, and ${few(+m[1])} plots are ready for building.`,
    }),
  ],
  [
    /^Rates go (up|down) from (\d+)p to (\d+)p/,
    9,
    0,
    ({ m }) => ({
      head: 'The Rates',
      text: `The Administration has fixed the rate at ${shillings(m[3] / 100)} in the pound. It was ${shillings(m[2] / 100)}.`,
    }),
  ],
  [
    /^A pitch in (.+) market goes (up|down) from (.+) to (.+) a month/,
    7,
    0,
    ({ m }) => ({
      head: `${m[1]} Market`,
      text: `The charge for a pitch in the market has been ${m[2] === 'up' ? 'raised' : 'lowered'} from ${m[3]} to ${m[4]} a month.`,
    }),
  ],
  [
    /^The Administration is paying (\d+) people to mend roads around (.+)/,
    9,
    0,
    ({ m }) => ({
      head: m[2],
      text: `Work has been found on the roads for ${few(+m[1])} persons who were unemployed.`,
    }),
  ],
  [
    /^The Administration has (lent|given) (£[\d,]+) to (.+)/,
    8,
    0,
    ({ m, f, w }) => ({
      head: 'The Administration',
      text: `The sum of ${m[2]} has been ${m[1]} by the Administration to ${f ? works(w, f) : m[3]}.`,
    }),
  ],
  [
    /^The Administration cannot pay everybody it employs/,
    9,
    0,
    () => ({
      head: 'The Administration',
      text: 'A number of persons employed by the Administration have not received their wages, and some of them are leaving.',
    }),
  ],
  [
    /^(Lenders Outside have|The savings bank has) gone to court over (\d+) missed payments/,
    9,
    0,
    ({ m }) => ({
      head: 'County Court',
      text: `On the application of ${/^L/.test(m[1]) ? 'lenders Outside' : 'the savings bank'}, an order has been made against the Administration, ${few(+m[2])} payments being in arrear. The debt is to be met out of the rates before anything else is paid.`,
    }),
  ],
  [
    /^The Administration has caught up with its lenders/,
    8,
    0,
    () => ({
      head: 'County Court',
      text: 'The arrears owing by the Administration have been paid, and the order upon the rates is at an end.',
    }),
  ],
  [
    /^Hardly anybody is left to collect the rates/,
    8,
    0,
    () => ({
      head: 'The Administration',
      text: 'There is hardly anybody left to collect the rates or the market dues.',
    }),
  ],
  [
    /^Nobody is looking after the pumps/,
    9,
    0,
    () => ({
      head: 'The Administration',
      text: 'The pumps have been left without attention, the men not having been paid.',
    }),
  ],
  [
    /^The schools have shut/,
    9,
    0,
    () => ({
      head: 'The Schools',
      text: 'The schools have been closed, the salaries of the teachers not having been paid.',
    }),
  ],
  [
    /^The schools are open again/,
    9,
    0,
    () => ({ head: 'The Schools', text: 'The schools were opened again this month.' }),
  ],
  [
    /^Nobody is mending the roads/,
    8,
    0,
    () => ({ head: 'The Roads', text: 'No work is being done on the roads, the men not having been paid.' }),
  ],
  [
    /^(There are collectors enough|The pumps are looked after|The road men are back)/,
    5,
    0,
    ({ m }) => ({
      head: 'The Administration',
      text: /collectors/.test(m[1])
        ? 'The rates and the market dues are being regularly collected again.'
        : /pumps/.test(m[1])
          ? 'The pumps are being attended to again.'
          : 'The road men have gone back to work.',
    }),
  ],
  // Places and people
  [
    /^(\S+) families in (.+) have given up their homes to share .* take (\d+) per cent/,
    7,
    12,
    ({ m }) => ({
      head: m[2],
      text: `${m[1]} families have given up their houses during the last few months, and are living with others or in cheaper places. Rent and rates are said to take ${few(+m[3])} per cent of what they earn.`,
    }),
  ],
  [
    /^People with work are leaving (.+?)\./,
    7,
    14,
    ({ m }) => ({
      head: m[1],
      text: `A number of families have left the place, although not out of work, wages being found to go further elsewhere.`,
    }),
  ],
  [
    /^One in (\d+) people who want work in (.+) has none/,
    8,
    12,
    ({ m, w, e }) => ({
      head: m[2],
      text: `There is much want of work here. About one in ${few(+m[1])} of those who look for it can find none.`,
    }),
  ],
  [
    /^(A|\S+) houses? in (.+) ha(?:s|ve) been pulled down\./,
    4,
    12,
    ({ m }) => ({
      head: m[2],
      text:
        m[1] === 'A'
          ? 'An old house, which had been empty for seven years, has been pulled down.'
          : `${m[1]} houses, which had been empty for seven years, have been pulled down.`,
    }),
  ],
  [
    /^(\S+) shops in (.+) have (closed for want of custom|opened) since (.+)/,
    6,
    6,
    ({ m }) => ({
      head: m[2],
      text:
        m[3] === 'opened'
          ? `${m[1]} new shops have been opened here since ${m[4]}.`
          : `${m[1]} shops have been closed here since ${m[4]} for want of custom.`,
    }),
  ],
  [
    /^(An? \S+|An inn|A shop) in (.+) has (closed for want of custom|opened)$/,
    3,
    30,
    ({ m }) => ({
      head: m[2],
      text: m[3] === 'opened' ? `${m[1]} has been opened here.` : `${m[1]} has been closed for want of custom.`,
    }),
  ],
  [
    /^(\S+) landlords in (.+) have stopped mending their houses/,
    4,
    48,
    ({ m, pick }) => ({
      head: m[2],
      text: pick(
        'Some of the houses here are being allowed to fall out of repair, the owners finding that the rents do not pay for the work.',
        'It is noticed that less is being spent on the repair of houses here. The owners say that the rents do not allow of it.',
      ),
    }),
  ],
  [
    /^(\S+) buildings in (.+) have been repaired/,
    3,
    24,
    ({ m }) =>
      ['Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'].includes(m[1]) || +m[1] > 12
        ? {
            head: m[2],
            text: `A good deal of repairing has been done here this month, ${m[1].toLowerCase()} buildings having been put in order.`,
          }
        : null,
  ],
  [
    /^Every pitch in (.+) market is taken, and (.+) more traders/,
    5,
    14,
    ({ m }) => ({
      head: `${m[1]} Market`,
      text: `Every pitch in the market is now taken, and there are others who would come if room could be found for them.`,
    }),
  ],
  [
    /^(.+) market is thin: (.+) of its (.+) pitches are taken/,
    5,
    14,
    ({ m }) => ({
      head: `${m[1]} Market`,
      text: `The market has been thinly attended. Only ${few(+m[2])} of the ${few(+m[3])} pitches are taken.`,
    }),
  ],
];
// Private business, which a paper wouldn't hear of or wouldn't print. Garside may know of it
const PRIVATE =
  /missed a payment to|has borrowed £|savings bank will not lend|has put in £|from the sale of shares| ahead: it was|horses and carts of|have built a barn|has built a barn|^(Lenders Outside|The savings bank|.+) lost £[\d,]+ lent to|A building in .+ has been repaired|lent .+ at [\d.]+ per cent|^The lease on a plot|is no longer mud/;
// Of that, what is our own business comes on a slip
const OURS = /The Administration (missed|lost)|missed a payment to The Administration|belongs to The Administration/;

// ---- Setting it
// ------------------------------------------------------------------------------------------------------------------
export function print(w) {
  const E = w.econ,
    C = (E.cuttings ??= []),
    from =
      E.printed ??
      Math.max(
        0,
        E.news.findIndex(e => e.t >= w.t),
      ),
    L = E.news.slice(from),
    got = [];
  E.printed = E.news.length;
  E.paperSince ??= from ? w.t : 0;
  const used = {};
  for (const c of C) if (c.way) used[c.way] = (used[c.way] || 0) + 1;
  const lately = (key, months) => months && C.some(c => c.key === key && w.t - c.t < months);
  for (const e of L) {
    if (e.letter || e.bargain) continue;
    if (PRIVATE.test(e.text) && !/^The Administration has/.test(e.text)) {
      if (OURS.test(e.text)) e.slip = true;
      continue;
    }
    const i = RULES.findIndex(r => r[0].test(e.text));
    if (i < 0) {
      got.push({ e, rank: 5, head: w.places[e.place]?.name || '', text: `${e.text}.` });
      continue;
    }
    const [re, rank, every, write] = RULES[i],
      f = w.firms[e.firm],
      key = `${i}.${e.firm || e.road || e.place || ''}`;
    if (lately(key, every)) continue;
    let way;
    const pick = (...S) => {
      const k = S.map((_, j) => j).sort(
        (a, b) =>
          (used[`${i}.${a}`] || 0) - (used[`${i}.${b}`] || 0) || hash(w.seed, w.t, i, a) - hash(w.seed, w.t, i, b),
      )[0];
      way = `${i}.${k}`;
      return S[k];
    };
    const before = rx => {
      const c = C.findLast(
        c => c.t > w.t - 60 && (e.firm ? c.firm === e.firm : c.place === e.place) && rx.test(c.text),
      );
      return c && when(w, c.t);
    }; // what we printed about them before: the month
    let x = write({ m: e.text.match(re), w, e, f, L, at: at(w, e, f), pick, before });
    if (!x) continue;
    if (typeof x === 'string') x = { text: x };
    got.push({ e, rank, head: at(w, e, f), key, ...(way ? { way } : {}), ...x });
  }
  const M = market(w, C);
  if (M) got.push({ rank: 5.5, e: {}, ...M });
  const Y = people(w);
  if (Y) got.push({ rank: 6, e: {}, ...Y });
  const seen = new Set(),
    lead = got
      .map((g, n) => ({ g, n }))
      .sort((a, b) => b.g.rank - a.g.rank || a.n - b.n)
      .filter(({ g }) => {
        const k = g.head + g.text;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .filter(({ g }, i) => g.rank >= 9 || i < MOST)
      .sort((a, b) => a.n - b.n);
  for (const {
    g: { e, rank, about, ...x },
  } of lead)
    C.push({
      t: w.t,
      ...x,
      ...Object.fromEntries(
        ['place', 'building', 'plot', 'firm', 'road', 'who'].filter(k => e[k] != null).map(k => [k, e[k]]),
      ),
      ...Object.fromEntries(['buildings', 'plots'].filter(k => e[k]?.length > 1).map(k => [k, e[k]])),
      ...about,
    });
}
// The corn and coal in Marrable market, four times a year if anything has moved: what each is, and what it was in the
// last table
const money = x => sterling(x).replace(/^(£[\d,]+) (\d+d)$/, '$1 0s $2'),
  TABLE = ['grain', 'flour', 'meat', 'butter', 'coal', 'brick'];
function market(w, C) {
  const P = w.econ.prices?.marrable,
    m = date(w).month;
  if (!P || ![2, 5, 8, 11].includes(m) || w.t < 3) return null;
  const before = C.findLast(c => c.kind === 'market'),
    was = before?.at,
    now = Object.fromEntries(TABLE.filter(g => P[g] > 0).map(g => [g, +P[g].toPrecision(4)])),
    G = Object.keys(now),
    move = g => (was?.[g] ? now[g] / was[g] - 1 : 0);
  if (was && !G.some(g => Math.abs(move(g)) > 0.08)) return null;
  const up = G.filter(g => move(g) > 0.03).sort((a, b) => move(b) - move(a)),
    down = G.filter(g => move(g) < -0.03).sort((a, b) => move(a) - move(b)),
    word = L =>
      L.slice(0, 2)
        .map(g => cap(g === 'grain' ? 'corn' : low(g)))
        .join(' and ')
        .replace(/ and (\w)/, (_, c) => ' and ' + c.toLowerCase()),
    text = !was
      ? ''
      : [
          up.length ? `${word(up)} dearer.` : '',
          down.length ? `${word(down)} easier.` : '',
          up.length + down.length < G.length
            ? up.length || down.length
              ? 'Other things much as before.'
              : 'Prices much as before.'
            : '',
        ]
          .filter(Boolean)
          .join(' ');
  return {
    kind: 'market',
    head: 'Marrable Market',
    text: text || 'Prices this month.',
    rows: G.map(g => [g === 'grain' ? 'Corn' : goodName(g), money(now[g]), was?.[g] ? money(was[g]) : '']),
    cols: ['A ton', monthOf(w, w.t), was ? monthOf(w, before.t) : ''],
    at: now,
    place: 'marrable',
  };
}
// In January, how many people there are, and how many a year ago
function people(w) {
  const H = w.econ.history;
  if (date(w).month !== 0) return null;
  const A = H.find(h => h.t === w.t - 1),
    B = H.find(h => h.t === w.t - 13);
  if (!A || !B) return null;
  const a = A.people,
    b = B.people,
    d = a - b;
  return {
    head: 'Population',
    text: `The number of persons in the district at the end of the year was ${a.toLocaleString('en-GB')}, being ${Math.abs(d) < 5 ? 'about the same as' : `${Math.abs(d).toLocaleString('en-GB')} ${d > 0 ? 'more' : 'fewer'} than`} a year ago.`,
  };
}

export function paper(w) {
  const { cuttings: C, news: N = [], paperSince } = w.econ;
  if (!C) return N;
  return [
    ...N.filter(e => e.letter || e.bargain || e.slip || e.t < paperSince).map(e => ({
      ...e,
      slip: true,
      from: e,
      text: told(e.text).replace(/\b(\d+)p(?= )/g, (_, n) => shillings(n / 100)),
    })),
    ...C,
  ]
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.t - b.e.t || a.i - b.i)
    .map(x => x.e);
}

// ---- What has been read
// ---------------------------------------------------------------------------------------------------------
// Letters aren't among these: a letter waits in the post until it is answered or lapses. readSince: in a game from
// before notices were filed, all up to there count as read (sim/older.mjs)
const done = (w, e) => (e.from || e).read != null || e.t < (w.econ.readSince ?? -1);
export const unread = w => paper(w).filter(e => !e.letter && !done(w, e)),
  filed = w => paper(w).filter(e => !e.letter && done(w, e));
export function seen(w, e) {
  const q = e.from || e,
    news = w.econ.news.indexOf(q);
  if (q.read == null) act(w, 'read', news < 0 ? { cutting: w.econ.cuttings.indexOf(q) } : { news });
}
export function leads(e, w) {
  const s = w && e.kind === 'advert' && !e.building && !e.field ? sale(w, e) : {};
  e = { ...e, ...s };
  const k = ['building', 'field', 'plot', 'firm', 'road', 'letter', 'bargain', 'place'].find(k => e[k]);
  return k ? (k === 'bargain' ? 'letter' : k) + ':' + e[k] : '';
} // a notice printed before it knew the house asks the list of what is for sale
