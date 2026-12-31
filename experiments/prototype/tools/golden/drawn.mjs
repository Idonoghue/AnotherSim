// Everything the page needs for its pictures, made with the code as it is now: the six drawings and what is seen from
// afar. Without the graphics card, so before its turn is taken.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PROTO } from './common.mjs';

export const drawn = async () => {
  const { load } = await import('../../world/make.mjs');
  const { fileFor, keyOf } = await import('../../world/bake.mjs');
  const { farFile, farKey, farKeyIn } = await import('../../world/far.mjs');
  const w = await load(1);
  const make = (...what) => {
    const r = spawnSync(process.execPath, [path.join(PROTO, 'page', 'prepare.mjs'), ...what], {
      stdio: ['ignore', 'ignore', 'inherit'],
      windowsHide: true,
    });
    if (r.status) throw Error(what.join(' ') + ' could not be drawn');
  };
  const key = id => {
    try {
      return JSON.parse(fs.readFileSync(fileFor(1, id) + '.json', 'utf8')).key;
    } catch {
      return null;
    }
  };
  for (const id in w.places) if (!fs.existsSync(fileFor(1, id)) || key(id) !== keyOf(w, id)) make('place', '1', id);
  if (!fs.existsSync(farFile(1)) || farKeyIn(farFile(1)) !== farKey(w)) make('far', '1');
};
