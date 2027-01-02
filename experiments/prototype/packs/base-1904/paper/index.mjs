// What stands in The Marrable Advertiser, and in the telegrams. Every line can be added to by a mod, in its
// words/en.json under "say", with the same keys: "paper.shut.head": [{ "say": "...", "if": "many !ours" }].
//
//   paper.<what>.<part>    what: a sort of news, as trade/press/rules.mjs and standing.mjs name it. part:
//       head     the heading.  bank: the second one under it.  line: a line in italics under that
//       tell     the story.  more: a sentence or two that may follow.  view: what the editor thinks of it
//       note     the same in one sentence, for the column of small news, where the place stands before it
//   paper.letter.<about>   a letter to the editor, and paper.signed.<about> who signs it. 'any' asks for nothing
//   paper.advert.<what>    an advertisement: its heading, then | and its words, and after another | the price
//   paper.did.<act>        what an office has done, for the column of that name
//   paper.market.<what>    the line over the prices
//   wire.<what>            a telegram
//
// {fact}   a fact from the record, ready to be written down. A line that needs one that isn't there is passed over, and
//          what stands in [ ] is left out then
// if       only when it is so: words with a space between, ! for not. Beside the facts there are always
//          angry, cross, pleased and glad, for how the editor looks at the Administration just now (an angry editor is
//          cross as well, and a glad one pleased), and again, if the paper has told of the same thing before. What is
//          written for his temper comes before what always does, as soon as it has rested (temper.mjs)
//
// RULES FOR WHOEVER WRITES HERE (.claude/skills/period-letters, "Local news"): no figure, number, name or place in the
// wording itself, only in { }. What is invented round it must not be able to contradict the record, or make the player
// believe something about the game that isn't so. No word that wasn't there in 1905. New lines go at the end of a list,
// because a saved game remembers by their place which have been used. tools/paper-check.mjs reads all this.
import TOWNS from './towns.mjs';
import STATE from './state.mjs';
import WORKS from './works.mjs';
import REST from './rest.mjs';
import TEMPER from './temper.mjs';

const as = L => [L].flat(1).map(x => (typeof x === 'string' ? { say: x } : { if: x[0], say: x[1] })),
  under = (name, T) => Object.fromEntries(Object.entries(T).map(([k, L]) => [name + k, as(L)]));
const PAPER = { ...WORKS, ...TOWNS, ...STATE, ...REST.paper };
for (const k in TEMPER) PAPER[k] = [...[PAPER[k] ?? []].flat(), ...TEMPER[k]];
export default { ...under('paper.', PAPER), ...under('wire.', REST.wire) };
