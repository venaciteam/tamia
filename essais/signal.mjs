import { join } from 'node:path';
import { lancer, pause } from './chrome.mjs';
// Le bandeau vert : jamais pour un plein écran ou une fenêtre ouverte, toujours pour une vraie panne.
const c = await lancer(join(import.meta.dirname, '..', 'extension'));
const p = await c.page('https://www.youtube.com/watch?v=jNQXAC9IVRw');
await c.refuser(p); await pause(5000);
const bandeau = `document.querySelector('#arpt-signal')?.shadowRoot.querySelector('span').textContent??null`;
const touche = async (key, code, n) => { await p.s('Input.dispatchKeyEvent', { type: 'keyDown', key, code, text: key.length === 1 ? key : undefined, windowsVirtualKeyCode: n }); await p.s('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: n }); };
const VIDEO = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';
const CHAINE = 'https://www.youtube.com/@BaladeMentale/videos';
const DUREE = 19500; // 8 s d'attente, trois échecs à 4 s d'écart, et de la marge
let fautes = 0;
async function cas(nom, attendu, url, agir, duree = DUREE) {
  await p.aller(url, 2000); await p.prete();
  await p.ev(`ytcfg.set('LOGGED_IN',true)`); // les contrôles ne tournent qu'avec un compte
  await agir?.();
  await pause(duree);
  const b = await p.ev(bandeau);
  const bon = attendu ? !!b?.includes(attendu) : b === null;
  if (!bon) fautes++;
  console.log(bon ? 'bon  ' : 'FAUTE', nom, '→', b ?? 'pas de bandeau');
}
const pleinEcran = async () => { await p.clic(580, 490); await pause(800); await touche('f', 'KeyF', 70); await pause(500); console.log('      plein écran :', await p.ev('!!document.fullscreenElement')); };
const CAS = [
  () => cas('vidéo normale', null, VIDEO),
  async () => {
    await cas('plein écran tout de suite', null, VIDEO, pleinEcran);
    await touche('f', 'KeyF', 70); await pause(10000);
    const b = await p.ev(bandeau); if (b) fautes++;
    console.log('      sorti du plein écran :', await p.ev('!document.fullscreenElement'), b ?? 'pas de bandeau');
  },
  () => cas('voile par-dessus la page', null, CHAINE, () => p.ev(`(()=>{const v=document.createElement('div');v.style.cssText='position:fixed;inset:0;z-index:3000;background:#0008';document.body.append(v)})()`)),
  () => cas('chaîne normale', null, CHAINE),
  () => cas('VRAIE panne : rangée renommée', 'sous la vidéo', VIDEO, () => p.ev(`setInterval(()=>{document.querySelector('ytd-watch-metadata #actions')?.setAttribute('id','actions-neuf');document.getElementById('arpt-rangee')?.remove()},50);0`)),
  () => cas('VRAIE panne : miniatures renommées', 'miniatures', CHAINE, () => p.ev(`setInterval(()=>{for(const a of document.querySelectorAll('a[href*="/watch?v="]'))a.removeAttribute('href')},50);0`)),
  async () => { // panne passagère : le bandeau se retire tout seul
    await p.aller(VIDEO, 2000); await p.prete(); await p.ev(`ytcfg.set('LOGGED_IN',true);window.__t=setInterval(()=>{const r=document.getElementById('arpt-rangee');if(r)r.style.display='none'},50);0`);
    await pause(DUREE); const avant = await p.ev(bandeau);
    await p.ev(`clearInterval(window.__t);document.getElementById('arpt-rangee').style.display='';0`); await pause(6000);
    const apres = await p.ev(bandeau); if (!avant || apres) fautes++;
    console.log(avant && !apres ? 'bon  ' : 'FAUTE', 'panne passagère →', avant ? 'bandeau' : 'rien', 'puis', apres ? 'bandeau' : 'retiré');
  },
];
// « node essais/signal.mjs 2/4 » : le deuxième quart des cas, pour en lancer quatre en même temps.
const [part, parts] = (process.argv[2] ?? '1/1').split('/').map(Number);
for (const [i, f] of CAS.entries()) if (i % parts === part - 1) await f();
console.log('fautes', fautes); if (fautes) process.exitCode = 1; c.fin();
