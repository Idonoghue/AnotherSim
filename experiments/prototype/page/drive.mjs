// Drives a page in headless Chrome, with no packages: for tests and pictures.   import { drive } from './drive.mjs'
// Always run scripts that use it through the queue:   node experiments/prototype/gpu.mjs node <script>
import '../packs/base-1904/index.mjs'; // a test may run the rules here in Node as well
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
export const OUT = path.join(import.meta.dirname, '..', 'out');
const CHROME = () => {
  const f = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find(p => p && fs.existsSync(p));
  if (!f) throw Error('Set CHROME to your browser');
  return f;
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
// A fixed wait. spent.nap adds them up, for the table of tools/test.mjs: better to wait for a thing (until, T.calm)
export const spent = { nap: 0 };
export const nap = async ms => {
  const t = Date.now();
  await sleep(ms);
  spent.nap += Date.now() - t;
};

export async function drive(
  url,
  {
    w = 1280,
    h = 720,
    dpr = 1,
    limit = 240,
    quiet = false,
    headed = false,
    plain = false,
    profile = null,
    flags = [],
  } = {},
) {
  const tmp =
      profile ||
      fs.mkdtempSync(
        path.join(os.tmpdir(), 'sim-page-'),
      ) /* profile: a folder to keep, for a browser that has been here before */,
    p = spawn(
      CHROME(),
      [
        ...(headed ? [] : ['--headless=new']),
        '--no-first-run',
        ...(plain ? [] : ['--ignore-gpu-blocklist']),
        '--remote-debugging-port=0',
        `--window-size=${w},${h}`,
        `--user-data-dir=${tmp}`,
        ...flags,
        'about:blank',
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
  // Chrome sometimes never starts. Then nobody may wait for it, and the graphics card least of all: 40 s, and it is put
  // away. A profile that is to be kept is left alone
  const early = setTimeout(() => {
    console.error('Chrome did not answer in 40 s: stopped');
    p.kill('SIGKILL');
    if (!profile)
      try {
        fs.rmSync(tmp, { recursive: true, force: true });
      } catch {}
    process.exit(1);
  }, 40000);
  // Whoever starts it and falls over must not leave it behind
  process.on('exit', () => p.kill('SIGKILL'));
  const ws = await new Promise((yes, no) => {
      let t = '';
      p.stderr.on('data', d => {
        t += d;
        const m = t.match(/ws:\/\/\S+/);
        if (m) yes(m[0]);
      });
      p.on('exit', () => no(Error('Chrome stopped: ' + t.slice(-500))));
    }),
    S = new WebSocket(ws);
  await new Promise((yes, no) => {
    S.onopen = yes;
    S.onerror = no;
  });
  let n = 0;
  const wait = new Map(),
    log = [];
  let session;
  const ask = (method, params = {}, id = session) =>
    new Promise((yes, no) => {
      wait.set(++n, { yes, no });
      S.send(JSON.stringify({ id: n, method, params, ...(id ? { sessionId: id } : {}) }));
    });
  const note = s => {
    log.push(s);
    if (!quiet) console.log('  page:', s.slice(0, 1200));
  };
  const heard = new Map();
  S.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id && heard.has(m.method)) return heard.get(m.method)(m.params);
    if (m.id) {
      const q = wait.get(m.id);
      wait.delete(m.id);
      m.error ? q.no(Error(m.error.message)) : q.yes(m.result);
    } else if (m.method === 'Runtime.consoleAPICalled')
      note(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description ?? '').join(' '));
    else if (m.method === 'Runtime.exceptionThrown') {
      const e = m.params.exceptionDetails;
      note('uncaught ' + (e.exception?.description || e.text));
    } else if (m.method === 'Log.entryAdded')
      note(m.params.entry.level + ' ' + m.params.entry.text + ' ' + (m.params.entry.url || ''));
  };
  const { targetInfos } = await ask('Target.getTargets', {}, null),
    { sessionId } = await ask(
      'Target.attachToTarget',
      { targetId: targetInfos.find(t => t.type === 'page').targetId, flatten: true },
      null,
    );
  session = sessionId;
  await ask('Runtime.enable');
  await ask('Log.enable');
  await ask('Page.enable');
  await ask('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false });
  clearTimeout(early);
  let over = false;
  const close = async () => {
    if (over) return;
    over = true;
    clearTimeout(kill);
    try {
      await Promise.race([ask('Browser.close', {}, null), sleep(1500)]);
    } catch {}
    p.kill();
    S.close();
    await sleep(300);
    if (!profile)
      try {
        fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {}
  };
  const kill = setTimeout(() => {
    console.error('took longer than ' + limit + ' s: stopped');
    close().then(() => process.exit(1));
  }, limit * 1000);
  const run = async (f, ...args) => {
    const src = typeof f === 'function' ? `(${f})(...${JSON.stringify(args)})` : f,
      r = await ask('Runtime.evaluate', { expression: src, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const mouse = (type, x, y, o = {}) => ask('Input.dispatchMouseEvent', { type, x, y, button: 'none', ...o });
  if (url !== 'about:blank') await ask('Page.navigate', { url });
  let context = null;
  // A page as in a browser nobody has used yet: no games kept, no sheets drawn. The one before is thrown away with
  // all it stored. first: what runs in it before anything else does
  const fresh = async ({ w, h, dpr = 1, first } = {}) => {
    const old = context;
    context = (await ask('Target.createBrowserContext', {}, null)).browserContextId;
    const { targetId } = await ask(
        'Target.createTarget',
        { url: 'about:blank', browserContextId: context, width: w, height: h },
        null,
      ),
      a = await ask('Target.attachToTarget', { targetId, flatten: true }, null);
    session = a.sessionId;
    log.length = 0;
    heard.clear();
    for (const k of ['Runtime', 'Log', 'Page']) await ask(k + '.enable');
    await ask('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false });
    await ask('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (first) await ask('Page.addScriptToEvaluateOnNewDocument', { source: first });
    if (old) await ask('Target.disposeBrowserContext', { browserContextId: old }, null);
  };
  return {
    fresh,
    ask,
    run,
    log,
    close,
    nap,
    pid: p.pid,
    on: (method, f) => heard.set(method, f), // on: be told of something Chrome says, such as a frame of a film
    until: async (f, ms = 60000, ...args) => {
      const t = Date.now();
      let first = true; // looks often at the beginning: most things come at once
      for (;;) {
        const v = await run(f, ...args);
        if (v) return v;
        if (Date.now() - t > ms) throw Error('waited too long for ' + String(f).slice(0, 100));
        await sleep(first ? 30 : 150);
        first = Date.now() - t < 1500;
      }
    },
    shot: async name => {
      const { data } = await ask('Page.captureScreenshot', { format: 'png' }),
        f = path.join(OUT, name + '.png');
      fs.writeFileSync(f, Buffer.from(data, 'base64'));
      return f;
    },
    move: (x, y) => mouse('mouseMoved', x, y),
    wheel: (x, y, d) => mouse('mouseWheel', x, y, { deltaX: 0, deltaY: d }),
    click: async (x, y) => {
      await mouse('mouseMoved', x, y);
      await mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 });
      await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
    },
    drag: async (x, y, X, Y, { button = 'left', steps = 20, ms = 16 } = {}) => {
      const buttons = { left: 1, right: 2, middle: 4 }[button];
      await mouse('mouseMoved', x, y);
      await mouse('mousePressed', x, y, { button, buttons, clickCount: 1 });
      for (let i = 1; i <= steps; i++) {
        await mouse('mouseMoved', x + ((X - x) * i) / steps, y + ((Y - y) * i) / steps, { button, buttons });
        await nap(ms);
      }
      await mouse('mouseReleased', X, Y, { button, clickCount: 1 });
    },
    key: async (key, { ms = 0, code = key.length === 1 ? 'Key' + key.toUpperCase() : key } = {}) => {
      const t = key.length === 1 ? { text: key } : key === 'Enter' ? { text: '\r', windowsVirtualKeyCode: 13 } : {};
      await ask('Input.dispatchKeyEvent', { type: 'keyDown', key, code, ...t });
      if (ms) await nap(ms);
      await ask('Input.dispatchKeyEvent', { type: 'keyUp', key, code });
    },
    type: text => ask('Input.insertText', { text }),
  };
}
