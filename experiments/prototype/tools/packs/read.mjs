// A pack from a folder on the disk, for the tools. What is right and wrong about it says core/read.mjs, as for the
// page.
//   read(folder) -> what load() in core/packs.mjs takes, and how heavy its files are
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { read as readFolder } from '../../core/read.mjs';

const slash = f => f.replaceAll('\\', '/');
export async function read(dir, { trusted = false, bare = false } = {}) {
  const full = path.resolve(dir),
    // and what of it isn't rules: pictures, models, sounds
    files = !fs.existsSync(full)
      ? []
      : fs
          .readdirSync(full, { recursive: true, withFileTypes: true })
          .filter(e => e.isFile() && !/\.md$/.test(e.name))
          .map(e => {
            const f = path.join(e.parentPath, e.name),
              whole = fs.readFileSync(f);
            return {
              name: slash(path.relative(full, f)),
              bytes: whole.length,
              packed: gzipSync(whole).length,
              rules: /\.(json|mjs)$/.test(e.name),
            };
          });
  const pack = await readFolder(
    {
      name: path.basename(full),
      dir: slash(path.relative(process.cwd(), full)) || '.',
      files: files.map(f => f.name),
      text: f => fs.readFileSync(path.join(full, f), 'utf8'),
      module: f => import(pathToFileURL(path.join(full, f)).href),
    },
    { trusted, bare },
  );
  return { ...pack, files };
}
