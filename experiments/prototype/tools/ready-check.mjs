// Coordinator's: does the region that ships belong to the code beside it? If not, every new machine makes it again.   node ready-check.mjs <prototype folder>
import fs from 'node:fs'; import { gunzipSync } from 'node:zlib';
const d = process.argv[2], { stamp } = await import(d + '/world/stamp.mjs'), r = JSON.parse(gunzipSync(fs.readFileSync(d + '/world/ready-1.json.gz'))), same = stamp() === r.code; console.log(same ? 'the region that ships is the right one' : 'STALE: node world/make.mjs 1 ready'); process.exit(same ? 0 : 1);
