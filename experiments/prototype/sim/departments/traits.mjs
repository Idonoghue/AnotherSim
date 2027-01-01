// What a head is like, as the page shows it: abilities in five steps, and traits with what they really do. Reading
// only: nothing here decides or changes anything, and the same world gives the same answer.
//   WORDS                    the five steps, from the worst: ['Bad', 'Poor', 'Fair', 'Good', 'Excellent']
//   abilities(w, who)        [{ dept, step: 1 to 5, word }] for each department there is
//   judged(w, who)           null if they sit in one of our chairs, for then everybody can see what they can do. Or
//                            { by, step, word }: the Chief of Staff's opinion of them, and how good the Chief is at it.
//                            abilities() are that opinion then: the one the Chief chooses by (choose, staff.mjs)
//   does(w, who, dept)       what the ability for that department does, while they have its chair: [{ good, text }]
//   traits(w, who, dept)     [{ id, name, does: [{ good, text }] }]. good: true, false, or null if it is neither
// who: a head, or anybody from candidates() or find() in heads.mjs.
//
// EVERY EFFECT NAMED HERE IS ONE THE RULES HAVE. Where it stands is said beside it, and traits-check.mjs holds some of
// them against what really happens. Whoever changes a rule changes the line; an effect that is gone goes from here too.
// A leaning counts from .25 on, the lowest at which any department does something else on account of it.
import { clamp } from '../money.mjs';
import { exp, pow } from '../../core/sums.mjs';
import { age } from './heads.mjs';
import { departments, handed, office } from './index.mjs';

export const WORDS = ['Bad', 'Poor', 'Fair', 'Good', 'Excellent'];
const FROM = 0.25,
  VERY = 0.66,
  stepOf = x => Math.min(5, Math.max(1, Math.floor(x * 5 + 1e-9) + 1)),
  grade = x => ({ step: stepOf(x), word: WORDS[stepOf(x) - 1] }),
  good = text => ({ good: true, text }),
  bad = text => ({ good: false, text }),
  HALF = ['', '½'],
  // 2½, 3
  halves = x => {
    const n = Math.round(x * 2);
    return `${n > 1 ? Math.floor(n / 2) : ''}${HALF[n % 2]}` || '0';
  },
  QUARTER = ['', '¼', '½', '¾'],
  quarters = x => {
    const n = Math.round(x * 4);
    return `${n > 3 ? Math.floor(n / 4) : ''}${QUARTER[n % 4]}`;
  },
  percent = x => Math.round(100 * Math.abs(x)) + '%';

// ---- Abilities
const sits = (w, who) => Object.values(office(w).of).some(d => d.head?.id === who.id),
  // What can be seen of it: all, of somebody who works here. Of anybody else, what the Chief of Staff takes it for
  seen = (w, who, dept) => {
    const x = who.able[dept] ?? 0.3;
    return sits(w, who) ? x : clamp(handed(w, 'staff').guess('person:' + who.id, x, { spread: 0.9 }));
  };
export function judged(w, who) {
  if (sits(w, who)) return null;
  const me = handed(w, 'staff');
  return { by: me.head?.name ?? null, ...grade(me.able) };
}
export const abilities = (w, who) => Object.keys(departments(w)).map(dept => ({ dept, ...grade(seen(w, who, dept)) }));

// What the able and the poor have in each chair. Of somebody who is only judged it is what the Chief expects
const CHAIR = {
  // finance-terms.mjs, interest: 2 per cent from the worst to the best. finance-sight.mjs, foresee
  finance(x, { interest }) {
    const more = interest * (0.5 - x),
      q = quarters(Math.abs(more));
    return [
      !q
        ? { good: null, text: 'Lenders ask the usual rate.' }
        : more < 0
          ? good(`Lenders ask ${q} per cent less.`)
          : bad(`Lenders ask ${q} per cent more.`),
      { good: null, text: `Foresees ${3 * Math.round(clamp(8 + 32 * x, 12, 36) / 3)} months.` },
    ];
  },
  // works-terms.mjs, craft and out. How a road wears by it: wears() in renewal.mjs
  works(x, terms) {
    const craft = 1 + terms.craft * (x - 0.5),
      slower = 1 - 1 / craft,
      out = clamp(terms.out * (0.5 - x), 0, 0.9);
    return [
      Math.abs(slower) < 0.03
        ? { good: null, text: 'Work lasts as long as usual.' }
        : slower > 0
          ? good(`Roads made now wear ${percent(slower)} slower.`)
          : bad(`Roads made now wear ${percent(slower)} faster.`),
      ...(out > 0.03 ? [bad(`Work may cost ${percent(1 / (1 - out) - 1)} more than they say.`)] : []),
      // tasks() in sim/gangs.mjs: how near they come to what each road wants
      ...(x >= 0.7 ? [good('Sends gangs where they are needed most.')] : []),
      ...(x < 0.35 ? [bad('Sends gangs wrongly.')] : []),
    ];
  },
  // haggled() in sim/acts.mjs
  planning(x) {
    const less = 0.2 * (x - 0.5);
    return [
      Math.abs(less) < 0.01
        ? { good: null, text: 'Pays the usual price for land and works.' }
        : less > 0
          ? good(`Pays ${percent(less)} less for land and works.`)
          : bad(`Pays ${percent(less)} more for land and works.`),
    ];
  },
  // candidates() in heads.mjs
  staff(x) {
    const n = clamp(Math.round(1 + 4 * x), 1, 5);
    return [
      (n > 3 ? good : n < 3 ? bad : text => ({ good: null, text }))(
        `Finds ${n} ${n > 1 ? 'people' : 'person'} from Outside for an empty post.`,
      ),
    ];
  },
};
export const does = (w, who, dept) => CHAIR[dept]?.(seen(w, who, dept), departments(w)[dept]?.terms) ?? [];

// ---- Traits
// Months of all we pay that they want left in hand: judge.mjs (sound), and in each department the same
const keeps = d => clamp(3 - 2.5 * d, 0.5, 5.5),
  // and what part of our income may go on loans before they are against a project: judge.mjs, 'pinched'
  share = d => percent(0.35 + 0.2 * d),
  // months of loss after which a works of ours is given up: ours() in planning-aid.mjs
  shuts = (c, d) => Math.max(1, Math.floor(9 + 9 * c + 4 * d) + 1),
  reserve = (d, few = 'Leaves only') =>
    d > 0
      ? bad(`${few} ${halves(keeps(d))} months’ costs in hand.`)
      : good(`Keeps ${halves(keeps(d))} months’ costs in hand.`);

// By leaning, and by the chair they have: (how far they lean, all their leanings)
const LEANS = {
  daring: {
    names: ['Thrifty', 'Daring'],
    finance: d =>
      d > 0
        ? [
            good(`Allows projects until loans take ${share(d)} of income.`), // wouldRaise
            ...(d > 0.4 ? [good('Raises large sums by bonds.')] : []), // raise
            reserve(d, 'Keeps only'),
            ...(d > 0.5 ? [bad('Doesn’t repay cheap loans early.')] : []), // early
          ]
        : [
            reserve(d),
            good('Repays loans early.'), // early: patience
            bad(`Opposes projects once loans take ${share(d)} of income.`),
            ...(d < -0.4 ? [bad('Never borrows to build.')] : []), // forUse
          ],
    planning: d =>
      d > 0
        ? [
            good(d > 0.35 ? 'Plans the largest works we could pay for.' : 'Plans larger works.'), // sizes
            ...(d > 0.35 ? [bad('Passes over small ones.')] : []), // look: trifle
            reserve(d),
          ]
        : [
            reserve(d),
            ...(d < -0.4 ? [good('Puts half our money into one plan at most.')] : []), // look: most
            bad('Plans smaller works.'),
            ...(d <= -0.35 ? [bad('Never borrows for them.')] : []), // borrows
          ],
    works: d =>
      d > 0
        ? [
            good(d > 0.4 ? 'Makes up all bad roads at once.' : 'Makes up roads sooner.'), // better, choices
            ...(d > 0.4 ? [bad('Borrows for them.')] : []),
            reserve(d),
          ]
        : [reserve(d), bad('Waits longer before making up a road.')],
    staff: d =>
      d > 0
        ? [
            good('More people: work is done sooner.'),
            bad(`Hires ${percent(exp(0.5 * d) - 1)} more than usual.`), // sizes: taste
          ]
        : [
            good(`Hires ${percent(1 - exp(0.5 * d))} fewer than usual.`),
            bad('Fewer people: work takes longer.'),
            bad('Prefers heads who ask less pay.'), // choose: thrift
          ],
  },
  public: {
    names: ['Favours private firms', 'Favours public ownership'],
    finance: p =>
      p > 0
        ? [good('More comes in to build with.'), bad('Sets higher rates.')] // rates: margin, cap
        : [good('Keeps the rates lower.'), bad('Less comes in.')],
    planning: (p, { care = 0 }) =>
      p > 0
        ? [
            good('Buys private works that do well.'), // buyIdea
            ...(p > 0.45 ? [good('Buys works in trouble, to save them.')] : []), // aid
            ...(p >= 0.3 ? [bad('Never invites firms from Outside.')] : []), // invite
          ]
        : [
            good('Invites firms, who build with their own money.'),
            ...(p + 0.5 * care <= -0.3 ? [bad('Leaves single houses to private builders.')] : []), // homes
          ],
    // choices
    works: p => (p > 0 ? [good('Makes up roads a little sooner.')] : [bad('Makes up roads a little later.')]),
    staff: p =>
      p > 0
        ? [good('More people: work is done sooner.'), bad(`Hires ${percent(exp(0.3 * p) - 1)} more than usual.`)]
        : [good(`Hires ${percent(1 - exp(0.3 * p))} fewer than usual.`), bad('Fewer people: work takes longer.')],
  },
  care: {
    names: ['Hard-hearted', 'Kind'],
    finance: c =>
      c > 0
        ? [
            good(c > 0.3 ? 'Lowers rates and market dues.' : 'Lowers rates when money lies idle.'),
            bad('Less comes in.'),
          ] // rates: give. dues
        : [good('More comes in.'), bad('Raises market dues.')],
    planning: (c, { daring = 0 }) =>
      c > 0
        ? [
            good('More relief work, and sooner.'), // relief
            good('Builds homes sooner.'), // homesIdea
            bad(`Shuts works of ours only after ${shuts(c, daring)} months of loss.`),
          ]
        : [
            good(`Shuts works of ours after ${shuts(c, daring)} months of loss.`),
            bad('Less relief work, and later.'),
            bad('Builds homes later.'),
          ],
    works: c =>
      c > 0
        ? [good('Renews worn roads sooner.'), bad('Asks for more gangs.')] // LIMIT, asks
        : [
            good('Asks for fewer gangs.'),
            bad('Lets roads wear longer.'),
            ...(c < -0.4 ? [bad('Leaves ruins standing.')] : []), // mending
          ],
    staff: c =>
      c > 0
        ? [bad(`Hires ${percent(exp(0.15 * c) - 1)} more than usual.`)]
        : [good(`Hires ${percent(1 - exp(0.15 * c))} fewer than usual.`)],
  },
  kin: {
    names: ['', 'Favours friends'],
    // sizes, choose, turnOut
    staff: k => [
      bad('Gives more people to heads they like.'),
      bad('Prefers friends as heads.'),
      ...(k > 0.3 ? [bad('Never dismisses a friend.')] : []),
    ],
  },
};

export function traits(w, who, dept) {
  const out = [],
    old = who.born == null ? 0 : age(w, who),
    name = departments(w)[dept]?.name ?? dept,
    L = Object.entries({ ...who.leans, kin: who.kin ?? 0 })
      .filter(([k, x]) => LEANS[k] && Math.abs(x) >= FROM)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  for (const [id, x] of L) {
    const q = LEANS[id],
      word = q.names[x > 0 ? 1 : 0];
    out.push({
      id,
      name: Math.abs(x) >= VERY && ['daring', 'care'].includes(id) ? `Very ${word.toLowerCase()}` : word,
      does: q[dept]?.(x, who.leans) ?? [
        {
          good: null,
          text:
            id === 'kin'
              ? 'Only matters as Chief of Staff.'
              : dept.includes(':') // its mod is told of it, and may go by it or not
                ? `What that does in ${name} is for its mod to say.`
                : `No effect in ${name}.`,
        },
      ],
    });
  }
  // What becomes of them: live() in heads.mjs
  const sat = sits(w, who);
  if ((who.room?.[dept] ?? 0) >= 0.08)
    out.push({ id: 'learns', name: 'Still learning', does: [good(`Gets better at ${name} with the years.`)] });
  if (old < 58 && seen(w, who, dept) >= 0.8)
    out.push({ id: 'sought', name: 'Sought after', does: [bad('May leave for a better post after two years.')] });
  if (old >= 60) {
    const year = 1 - pow(1 - (old - 59) * 0.0035, 12);
    out.push({
      id: 'old',
      name: 'Near retirement',
      does: [
        bad(`${Math.round(100 * year)}% chance of retiring within a year.`),
        ...(old > 64 ? [bad('Abilities fail a little each year.')] : []),
      ],
    });
  }
  if (sat && who.unpaid)
    out.push({
      id: 'unpaid',
      name: 'Unpaid',
      does: [
        bad(
          who.unpaid > 2
            ? `No pay for ${who.unpaid} months. May leave any month.`
            : `No pay for ${who.unpaid} month${who.unpaid > 1 ? 's' : ''}. Leaves if it goes on.`,
        ),
      ],
    });
  if (sat && (who.mood ?? 0) < -0.2) out.push({ id: 'mood', name: 'Discontented', does: [bad('May resign.')] });
  return out;
}
