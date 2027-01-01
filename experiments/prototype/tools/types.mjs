// Do the packs keep to the contracts? tsc over plain .mjs, for whoever changes the code; nobody needs it to play or to
// write a mod.
//   node tools/types.mjs          check contracts/, core/, packs/ and mods/. Exit 1 if anything is wrong
//   node tools/types.mjs --only <folder of a mod>     that mod alone
//   node tools/types.mjs --in <folder>                another copy of the repository (its top folder)
//   node tools/types.mjs --fix    and put the .d.ts files into the common layout (format.mjs knows only .mjs and .css)
//
// Files are checked as if each began with // @ts-check. What they import from the game of today is read, so that its
// shapes are known, but not judged. pack.json and words are checked too: each is turned into a line of TypeScript in
// memory, and every file in layers/, acts/... is held against the contract of its folder.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const HERE = import.meta.dirname;
const other = process.argv.indexOf('--in');
const PROTO = other > 0 ? path.resolve(process.argv[other + 1], 'experiments', 'prototype') : path.join(HERE, '..');
const need = createRequire(import.meta.url);
const WANT = JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8')).devDependencies;
for (const [name, version] of Object.entries(WANT)) {
  const have = () => {
    try {
      return JSON.parse(fs.readFileSync(path.join(HERE, 'node_modules', name, 'package.json'), 'utf8')).version;
    } catch {
      return null;
    }
  };
  if (have() === version) continue;
  // Whoever reads what comes of it wants nothing of npm's among it
  console.error(`Fetching ${name} ${version} into tools/node_modules. Once, and it takes a minute`);
  spawnSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--fetch-retries', '8'], {
    cwd: HERE,
    stdio: ['ignore', 2, 2],
    shell: process.platform === 'win32',
  });
  if (have() !== version) throw Error(`${name} ${version} is not there. In ${HERE}: npm ci`);
}
const ts = need('typescript');
const slash = f => f.replaceAll('\\', '/');
const under = d => {
  const dir = path.resolve(PROTO, d);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile())
    .map(e => slash(path.join(e.parentPath, e.name)))
    .sort();
};
const flag = process.argv.indexOf('--only');
const only = flag > 0 && slash(path.resolve(process.argv[flag + 1]));
const contracts = under('contracts').filter(f => f.endsWith('.d.ts'));
// The packs, each with its files: all of them, or the one that was asked for
const dirs = d =>
  fs
    .readdirSync(path.join(PROTO, d), { withFileTypes: true })
    .filter(e => e.isDirectory())
    .map(e => path.join(PROTO, d, e.name));
const roots = only ? [only] : [...dirs('packs'), ...dirs('mods')];
const ours = [...(only ? [] : under('core')), ...roots.flatMap(under)];
const wrong = [];

// ---- The layout of the contracts. The settings are those of format.mjs
const HOW = { printWidth: 120, singleQuote: true, arrowParens: 'avoid', endOfLine: 'lf', parser: 'typescript' };
for (const f of contracts) {
  const was = fs.readFileSync(f, 'utf8');
  const is = await need('prettier').format(was, HOW);
  const long = is.split('\n').findIndex(l => l.length > 120);
  if (long >= 0) wrong.push(`${path.relative(PROTO, f)}:${long + 1} is longer than 120 characters`);
  if (was === is) continue;
  if (process.argv.includes('--fix')) fs.writeFileSync(f, is);
  else if (!only) wrong.push(`${path.relative(PROTO, f)} isn't in the common layout: node tools/types.mjs --fix`);
}

// ---- One file in memory that holds every entry against its contract
const ONE = {
  drawings: 'Drawing',
  layers: 'Layer',
  sheets: 'Sheet',
  acts: 'Act',
  steps: 'Step',
  events: 'Event',
  departments: 'Departments.Entry',
  regions: 'Region',
};
const MANY = {
  goods: 'Good',
  land: 'LandUse',
  trades: 'Trade',
  kits: 'Card',
  owners: 'Owner',
  scenarios: 'Scenario',
  departments: 'Departments.Entry',
};
const CHECK = slash(path.join(PROTO, 'every-entry.ts')); // never written
const lines = [`import type * as C from './contracts';`];
const from = ['contracts/index.d.ts']; // which file each line is about
ours.forEach((f, i) => {
  const at = slash(path.relative(PROTO, f)),
    root = roots.find(r => f.startsWith(slash(r) + '/')),
    [folder, file, deeper] = root ? slash(path.relative(root, f)).split('/') : [];
  const says = text => {
    lines.push(text);
    from.push(at);
  };
  const is = `./${at}`;
  if (folder === 'pack.json') says(`const p${i}: C.Pack = ${JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8')))};`);
  else if (folder === 'words' && at.endsWith('.json'))
    says(`const w${i}: C.Words = ${JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8')))};`);
  else if (folder === 'words') says(`import w${i} from '${is}'; const v${i}: C.Words = w${i};`);
  else if (ONE[folder] && file && !deeper) says(`import e${i} from '${is}'; const x${i}: C.${ONE[folder]} = e${i};`);
  else if (folder && !file && MANY[folder.replace('.mjs', '')])
    says(`import t${i} from '${is}'; const y${i}: C.Table<C.${MANY[folder.replace('.mjs', '')]} | C.Like> = t${i};`);
});
const options = {
  allowJs: true,
  checkJs: true,
  noEmit: true,
  strict: true,
  noImplicitAny: false,
  useUnknownInCatchVariables: false,
  target: ts.ScriptTarget.ES2024,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  allowImportingTsExtensions: true,
  types: [],
  lib: ['lib.es2024.d.ts', 'lib.dom.d.ts', 'lib.esnext.d.ts'],
};
const host = ts.createCompilerHost(options);
const { getSourceFile, fileExists, readFile } = host;
host.getSourceFile = (f, ...a) =>
  slash(f) === CHECK ? ts.createSourceFile(f, lines.join('\n'), ts.ScriptTarget.ES2024) : getSourceFile(f, ...a);
host.fileExists = f => slash(f) === CHECK || fileExists(f);
host.readFile = f => (slash(f) === CHECK ? lines.join('\n') : readFile(f));
const mjs = ours.filter(f => f.endsWith('.mjs'));
const program = ts.createProgram([CHECK, ...contracts, ...mjs], options, host);
const judged = new Set([CHECK, ...contracts, ...mjs]);
for (const file of program.getSourceFiles()) {
  if (!judged.has(slash(file.fileName))) continue;
  if (only && slash(file.fileName) !== CHECK && !slash(file.fileName).startsWith(only + '/')) continue;
  for (const d of [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)]) {
    const text = ts.flattenDiagnosticMessageText(d.messageText, '\n  ');
    const { line } = file.getLineAndCharacterOfPosition(d.start ?? 0);
    wrong.push(
      slash(file.fileName) === CHECK
        ? `${from[line]}: ${text}`
        : `${path.relative(PROTO, file.fileName)}:${line + 1}: ${text}`,
    );
  }
}
for (const w of wrong) console.log(w);
console.log(
  `${contracts.length} contracts, ${lines.length - 1} entries and tables, ${mjs.length} files: ${wrong.length ? wrong.length + ' wrong' : 'all keep to them'}`,
);
process.exit(wrong.length ? 1 : 0);
