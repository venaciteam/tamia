// Pilote un Chrome jetable, sans fenêtre et sans compte, avec l'extension chargée (Mac ou Windows, Node 22 ou plus).
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const CAPTURES = mkdtempSync(join(tmpdir(), 'arpt-captures-'));
const LANGUE = process.env.LANGUE ?? 'fr-FR';
const CHROME = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map((d) => join(d, 'Google/Chrome/Application/chrome.exe'))].find((c) => c && existsSync(c));
export const pause = (ms) => new Promise((f) => setTimeout(f, ms));
// fenetre : un vrai Chrome, sa fenêtre hors de l'écran. YouTube Music refuse le mode sans fenêtre.
export async function lancer(extension, taille = [1624, 969], { fenetre = false } = {}) {
  const profil = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), 'arpt-'));
  if (!CHROME) throw new Error('Chrome introuvable : donner son chemin dans la variable CHROME');
  const mode = fenetre ? ['--no-startup-window', '--window-position=-20000,-20000', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion'] : ['--headless=new'];
  const p = spawn(CHROME, [...mode, '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profil}`, '--use-mock-keychain', '--password-store=basic', '--no-first-run', '--no-default-browser-check', '--mute-audio', `--lang=${LANGUE}`, `--window-size=${taille}`, ...(fenetre ? [] : ['about:blank'])], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  let n = 0; const attente = new Map(); const ecoutes = []; let tampon = '';
  p.stdio[4].on('data', (d) => { tampon += d; let i; while ((i = tampon.indexOf('\0')) >= 0) { const m = JSON.parse(tampon.slice(0, i)); tampon = tampon.slice(i + 1); if (m.id) { const a = attente.get(m.id); attente.delete(m.id); m.error ? a.non(new Error(JSON.stringify(m.error))) : a.oui(m.result); } else ecoutes.forEach((f) => f(m)); } });
  const cdp = (method, params = {}, sessionId) => new Promise((oui, non) => { const id = ++n; attente.set(id, { oui, non }); p.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
  const ext = extension ? await cdp('Extensions.loadUnpacked', { path: extension }) : null;
  async function page(url) {
    const { targetId } = await cdp('Target.createTarget', { url: 'about:blank', ...(fenetre ? { newWindow: true, background: true, left: -20000, top: -20000, width: taille[0], height: taille[1] } : {}) });
    const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, q) => cdp(m, q, sessionId);
    await s('Page.enable'); await s('Runtime.enable'); await s('Network.enable');
    await s('Network.setExtraHTTPHeaders', { headers: { 'Accept-Language': LANGUE } }); // LANGUE=en node essais/…
    await s('Emulation.setDeviceMetricsOverride', { width: taille[0], height: taille[1], deviceScaleFactor: 1, mobile: false });
    await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
    const erreurs = []; ecoutes.push((m) => { if (m.sessionId !== sessionId) return; if (m.method === 'Runtime.exceptionThrown') erreurs.push((m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300)); if (m.method === 'Runtime.consoleAPICalled' && /arpt/.test(m.params.args[0]?.value ?? '')) erreurs.push('console: ' + m.params.args[0].value); });
    const ev = async (expression) => { const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
    const souris = (type, x, y, o = {}) => s('Input.dispatchMouseEvent', { type, x, y, ...o });
    const clic = async (x, y) => { await souris('mouseMoved', x, y); await pause(80); await souris('mousePressed', x, y, { button: 'left', clickCount: 1 }); await souris('mouseReleased', x, y, { button: 'left', clickCount: 1 }); };
    const photo = async (nom) => writeFileSync(join(CAPTURES, nom), Buffer.from((await s('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    const aller = async (u, ms = 6000) => { await s('Page.navigate', { url: u }); await pause(ms); };
    const prete = async () => { for (let i = 0; i < 40; i++) { if (await ev(`typeof ytcfg !== 'undefined' && !!document.querySelector('ytd-app')`)) return; await pause(250); } throw new Error('page YouTube non chargée'); };
    if (url) await aller(url);
    return { s, ev, souris, clic, photo, aller, prete, erreurs, targetId, sessionId };
  }
  const refuser = async (pg) => pg.ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>/tout refuser|reject all|alle ablehnen/i.test(b.textContent+b.getAttribute('aria-label')));b?.click();return !!b})()`);
  const fin = () => { p.kill(); setTimeout(() => { try { rmSync(profil, { recursive: true, force: true }); } catch {} process.exit(process.exitCode ?? 0); }, 800); };
  // Exécute du code dans l'arrière-plan de l'extension.
  async function arrierePlan() {
    let t; for (let i = 0; i < 40 && !t; i++) { t = (await cdp('Target.getTargets', { filter: [{}] })).targetInfos.find((x) => x.type === 'service_worker' && x.url.includes(ext.id)); if (!t) await pause(200); }
    const { sessionId } = await cdp('Target.attachToTarget', { targetId: t.targetId, flatten: true });
    return async (expression) => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  }
  return { cdp, page, refuser, fin, ext, ecoutes, arrierePlan };
}
