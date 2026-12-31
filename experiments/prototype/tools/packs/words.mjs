// Words measured: what a program can see of .claude/skills/period-letters. For tools/mod.mjs.
//   letter(text), news(text), label(text, what) -> [what to look at]
const words = s => s.split(/\s+/).filter(Boolean);
const sentences = s => s.split(/(?<=[.?!])\s+/).filter(Boolean);
const COMMON = [
  [
    /\b(\w+n't|I'm|I'll|I've|I'd|it's|that's|we'll|we're|you'll|you're|can't|don't|won't)\b/i,
    m => `"${m[0]}": nobody wrote contractions. Write it out`,
  ],
  [/!/, () => 'an exclamation mark: nobody was performing'],
  [/[—–]/, () => 'a dash for effect. Use a comma or a new sentence'],
  [
    /\b(tonnes?|hectares?|kilomet\w+|km|kilos?|kg|litres?|metres?)\b/i,
    m => `"${m[0]}": people say tons, acres, miles, gallons, yards. Give the fact a format: {x:tons}`,
  ],
  [/£\d+\.\d/, m => `"${m[0]}": pounds, shillings and pence. Give the fact the format money`],
  [/\{(\w+)\}/, m => `{${m[1]}} was not filled in`],
  [
    /\b(okay|ok|guys|impact|issue|update|team|support|focus|ensure|please note|reach out)\b/i,
    m => `"${m[0]}" is a word of today`,
  ],
];
const common = s =>
  COMMON.map(([re, say]) => [s.match(re), say])
    .filter(([m]) => m)
    .map(([m, say]) => say(m));

export function letter(text) {
  const out = common(text),
    n = words(text).length,
    S = sentences(text.replaceAll('\n', ' '));
  if (n > 70) out.push(`${n} words. Two to four sentences is a normal letter, and 70 words is long`);
  if (S.length > 4) out.push(`${S.length} sentences. Four are many`);
  if (S.length > 1 && S.every(q => words(q).length < 6))
    out.push('nothing but very short sentences: only somebody who hardly writes does that');
  const long = S.find(q => words(q).length > 45);
  if (long) out.push(`a sentence of ${words(long).length} words`);
  if (!/[.?]$/.test(text.trim())) out.push('it does not end with a full stop');
  return out;
}
export function news(text) {
  const out = common(text),
    n = words(text).length;
  if (n > 32) out.push(`${n} words. A line of news has 32 at most`);
  if (/[.]$/.test(text)) out.push('a line of news has no full stop at its end');
  return out;
}
export function label(text, what, most) {
  const out = common(text);
  if (text.length > most) out.push(`${what} "${text}" is ${text.length} letters long. ${most} fit`);
  return out;
}
