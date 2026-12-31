// Does the installed Chrome, and Edge, offer WebGPU on this card with no special flags? And with the one that lifts the browser's own ban?   node gpu.mjs node view/webgpu/probe.mjs [--allowed]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { drive, OUT } from '../../page/drive.mjs';
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><title>probe</title>'); }); await new Promise(y => srv.listen(1950, '127.0.0.1', y));
const ALLOWED = process.argv.includes('--allowed'), all = {}, browsers = { chrome: 'C:/Program Files/Google/Chrome/Application/chrome.exe', edge: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' };
for (const [name, exe] of Object.entries(browsers)) for (const headed of ALLOWED ? [false] : [false, true]) {
  if (!fs.existsSync(exe)) continue; process.env.CHROME = exe; const d = await drive('http://127.0.0.1:1950/', { plain: true, quiet: true, headed, flags: ALLOWED ? ['--enable-unsafe-webgpu', '--enable-webgpu-developer-features'] : [], limit: 60 }), key = name + (headed ? ' with a window' : ' without a window');
  try {
    all[key] = await d.run(async () => {
      const o = { agent: navigator.userAgent, secure: isSecureContext, gpu: !!navigator.gpu }; if (!navigator.gpu) return o; o.format = navigator.gpu.getPreferredCanvasFormat();
      for (const [k, q] of Object.entries({ plain: {}, high: { powerPreference: 'high-performance' }, compatibility: { featureLevel: 'compatibility' } })) { const a = await navigator.gpu.requestAdapter(q).catch(e => String(e)); if (!a || typeof a === 'string') { o[k] = a; continue; } const i = {}; for (const n in a.info) if (typeof a.info[n] !== 'function') i[n] = a.info[n]; const limits = {}; for (const n in a.limits) limits[n] = a.limits[n]; o[k] = { info: i, core: a.features.has('core-features-and-limits'), features: [...a.features].sort(), ...(k === 'plain' ? { limits } : {}) }; }
      const a = await navigator.gpu.requestAdapter(); if (a) { const t = performance.now(); try { const dev = await a.requestDevice({ requiredFeatures: ['timestamp-query', 'indirect-first-instance', 'shader-f16', 'subgroups'].filter(f => a.features.has(f)) }); o.device = { ok: true, ms: performance.now() - t, features: [...dev.features].sort() }; dev.destroy(); } catch (e) { o.device = String(e); } } return o;
    });
    if (ALLOWED) continue;
    await d.ask('Page.navigate', { url: (name === 'edge' ? 'edge' : 'chrome') + '://gpu' }); await d.nap(5000);
    const text = await d.run(() => { const all = n => (n.shadowRoot ? all(n.shadowRoot) : '') + [...n.childNodes].map(c => c.nodeType === 3 ? c.data : c.nodeType === 1 && !/STYLE|SCRIPT/.test(c.tagName) ? all(c) + (/^(DIV|TR|LI|P|H\d|UL|TABLE)$/.test(c.tagName) ? '\n' : ' ') : '').join(''); return all(document.body).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n'); }).catch(e => String(e)); fs.writeFileSync(path.join(OUT, `webgpu-${name}${headed ? '-window' : ''}-gpu.txt`), text);
  } catch (e) { all[key] = { ...all[key], trouble: String(e) }; } finally { await d.close(); }
}
fs.writeFileSync(path.join(OUT, ALLOWED ? 'webgpu-allowed.json' : 'webgpu-probe.json'), JSON.stringify(all, null, 1)); console.log(JSON.stringify(all, (k, v) => k === 'limits' ? undefined : v, 1)); srv.close(); process.exit();
