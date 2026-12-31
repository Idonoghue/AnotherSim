// How the little server lives and ends: a log that says why it ended, --stay to outlive the terminal or agent that
// started it, --stop to end it. For serve.mjs, in Node only.
// out/serve.log (serve-trial.log with --trial) has one line for each start and end. out/serve-<port>.json is there
// while a server runs, touched every 20 s, so the next one can say when a server that was killed was last alive.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { stale } from './rounds.mjs';
const nap = ms => new Promise(r => setTimeout(r, ms)),
  quoted = a => (/[^\w./:=\\-]/.test(a) ? `"${a}"` : a),
  clock = d =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${d.toTimeString().slice(0, 8)}`;
const alive = pid => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};
const ask = async (port, u = '/state', o = {}) => {
  try {
    const r = await fetch(`http://127.0.0.1:${port}${u}`, { ...o, signal: AbortSignal.timeout(3000) });
    return r.ok ? await r.json().catch(() => ({})) : null;
  } catch {
    return null;
  }
};

export function life({ out, trial, kept, file }) {
  // kept: which folder of saved games this server looks after. Two servers with the same one are the same game
  const LOG = path.join(out, trial ? 'serve-trial.log' : 'serve.log'),
    note = port => path.join(out, `serve-${port}.json`),
    staying = process.argv.includes('--staying');
  let mine = null,
    told = false,
    orphan = false;
  const log = s => {
    try {
      fs.mkdirSync(out, { recursive: true });
      fs.appendFileSync(LOG, `${clock(new Date())}  ${process.pid}  ${s}\n`);
    } catch {
      /* a full disk must not stop the game */
    }
  };
  const ended = why => {
    if (told) return;
    told = true;
    log(`Ended: ${why}`);
    if (mine)
      try {
        fs.rmSync(mine);
      } catch {}
  };
  const notes = () => {
    try {
      return fs
        .readdirSync(out)
        .filter(f => /^serve-\d+\.json$/.test(f))
        .map(f => {
          try {
            return {
              ...JSON.parse(fs.readFileSync(path.join(out, f), 'utf8')),
              last: fs.statSync(path.join(out, f)).mtime,
              f: path.join(out, f),
            };
          } catch {
            return null;
          }
        })
        .filter(Boolean);
    } catch {
      return [];
    }
  };
  const flags = process.argv
    .slice(2)
    .filter((a, i, L) => !['--stay', '--staying', '--port'].includes(a) && L[i - 1] !== '--port');

  // What starts this server again from any folder, in any terminal
  const command = port =>
    ['node', `"${file}"`, ...(port === 1904 ? [] : ['--port', port]), ...flags.map(quoted), '--stay'].join(' ');

  // Whatever can be known about the end is written down before it comes
  function begin() {
    try {
      if (fs.statSync(LOG).size > 3e5) fs.writeFileSync(LOG, fs.readFileSync(LOG, 'utf8').slice(-1e5));
    } catch {}
    for (const n of notes())
      if (!alive(n.pid)) {
        log(
          `The server on port ${n.port} (process ${n.pid}) ended without a word: killed, or the machine went down. It was last alive at ${clock(n.last)}`,
        );
        try {
          fs.rmSync(n.f);
        } catch {}
      }
    // whoever read what we print has gone. That is no reason to stop
    for (const s of [process.stdout, process.stderr]) s.on('error', () => {});
    if (staying) console.log = console.error = (...a) => log(a.join(' '));
    const WHY = {
      SIGINT: 'Ctrl+C',
      SIGTERM: 'another program told it to stop (SIGTERM)',
      SIGHUP: 'its terminal was closed (SIGHUP)',
      SIGBREAK: 'Ctrl+Break',
    };
    for (const s in WHY)
      try {
        process.on(s, () => {
          ended(WHY[s]);
          process.exit(0);
        });
      } catch {
        /* not a signal here */
      }
    for (const k of ['uncaughtException', 'unhandledRejection'])
      process.on(k, e => {
        ended(`${k === 'uncaughtException' ? 'an error nobody caught' : 'a promise nobody caught'}: ${e?.stack || e}`);
        console.error(e);
        process.exit(1);
      });
    process.on('exit', code => ended(`it came to its end, exit ${code}`));
  }
  function listening(port) {
    const from = process.ppid;
    mine = note(port);
    log(
      `Started on port ${port}${staying ? ', to stay' : `, by process ${from}`}. Node ${process.version}, ${process.platform}`,
    );
    try {
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(mine, JSON.stringify({ pid: process.pid, port, stay: staying, kept, started: Date.now() }));
    } catch {}
    setInterval(() => {
      try {
        fs.utimesSync(mine, new Date(), new Date());
      } catch {}
      if (!staying && !orphan && (process.ppid !== from || !alive(from))) {
        orphan = true;
        log(`What started it (process ${from}) has ended. It goes on`);
      }
    }, 20000).unref();
  }

  // Outside the job of whoever starts it. On Windows a program can put everything it starts into a job that dies with
  // it, and node can't step out of one; what the system's own WMI starts was never in it.
  const byWmi = args => {
    const q = s => `'${s.replace(/'/g, "''")}'`,
      line = args.map(a => `"${a}"`).join(' '),
      ps = `$ErrorActionPreference='Stop'; $s = New-CimInstance -CimClass (Get-CimClass Win32_ProcessStartup) -Property @{ShowWindow=[uint16]0} -ClientOnly; $r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{CommandLine=${q(line)}; CurrentDirectory=${q(path.dirname(file))}; ProcessStartupInformation=$s}; exit $r.ReturnValue`;
    const r = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(ps, 'utf16le').toString('base64')],
      { windowsHide: true, stdio: 'ignore', timeout: 30000 },
    );
    return r.status === 0;
  };
  async function stay(port) {
    const there = await ask(port);
    if (there?.kept === kept) {
      console.log(`AnotherSim is already at http://127.0.0.1:${port}/`);
      return 0;
    }
    fs.mkdirSync(out, { recursive: true });
    const args = [process.execPath, file, '--port', String(port), ...flags, '--staying'],
      from = Date.now();
    if (process.platform !== 'win32' || !byWmi(args)) {
      const fd = fs.openSync(LOG, 'a');
      spawn(args[0], args.slice(1), {
        detached: true,
        windowsHide: true,
        stdio: ['ignore', fd, fd],
        cwd: path.dirname(file),
      }).unref();
    }
    for (let i = 0; i < 100; i++) {
      await nap(150);
      const n = notes().find(n => n.stay && n.kept === kept && n.started >= from - 1000);
      if (n && (await ask(n.port))?.pid === n.pid) {
        console.log(
          `AnotherSim is at http://127.0.0.1:${n.port}/   It stays when this window closes.\nTo stop it: node "${file}" --stop${n.port === 1904 ? '' : ` --port ${n.port}`}`,
        );
        return 0;
      }
    }
    console.error(`It did not start. ${LOG} may say why.`);
    return 1;
  }
  // Without --port: every server of this folder that was started to stay
  async function stop(port) {
    const L = notes().filter(n => (port ? n.port === port : n.stay));
    let done = 0;
    for (const n of L) {
      const s = await ask(n.port);
      if (!s || s.pid !== n.pid) {
        if (!alive(n.pid))
          try {
            fs.rmSync(n.f);
          } catch {}
        continue;
      }
      await ask(n.port, '/stop', { method: 'POST', headers: { 'x-anothersim': '1' } });
      for (let i = 0; i < 40 && alive(n.pid); i++) await nap(100);
      if (alive(n.pid)) console.error(`The server on port ${n.port} is still there (process ${n.pid})`);
      else {
        done++;
        console.log(`Stopped the server on port ${n.port}`);
      }
    }
    if (!done) console.log(port ? `No server of this folder is on port ${port}` : 'Nothing to stop');
    return 0;
  }
  return { log, begin, listening, ended, command, stay, stop };
}

// ---- Games the page saves by itself ----
// In a folder of their own, saves/self/<game>-<half year>.json, so that they can never land on a game the player named.
// rounds.mjs says which are dropped.
export function rounds(SAVES, month) {
  const DIR = path.join(SAVES, 'self'),
    fileOf = key => (/^[a-z0-9]{4,12}-\d{1,5}$/.test(key) ? path.join(DIR, key + '.json') : null),
    MONTHS = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
  const list = () => {
    let L;
    try {
      L = fs.readdirSync(DIR).filter(f => f.endsWith('.json'));
    } catch {
      return [];
    }
    return L.map(f => {
      const key = f.slice(0, -5),
        at = fs.statSync(path.join(DIR, f)).mtimeMs,
        d = new Date(at);
      return {
        name: `Autosave, ${d.getDate()} ${MONTHS[d.getMonth()]}, ${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}`,
        at,
        t: month(path.join(DIR, f)),
        self: key,
        run: key.split('-')[0],
      };
    });
  };
  return {
    list,
    file: fileOf,
    named: name => {
      const s = list()
        .sort((a, b) => b.at - a.at)
        .find(s => s.name === name);
      return s ? fileOf(s.self) : null;
    },
    put(key, text, at) {
      const f = fileOf(key);
      if (!f) throw Error('no such round');
      fs.mkdirSync(DIR, { recursive: true });
      fs.writeFileSync(f + '.new', text);
      fs.renameSync(f + '.new', f);
      if (at > 0) fs.utimesSync(f, new Date(at), new Date(at));
      for (const s of stale(list(), key.split('-')[0])) fs.rmSync(fileOf(s.self), { force: true });
    },
  };
}
