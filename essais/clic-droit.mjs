import { join } from 'node:path';
import { lancer, pause, CAPTURES } from './chrome.mjs';
const c = await lancer(join(import.meta.dirname, '..', 'extension'));
let t; for (let i = 0; i < 20 && !t; i++) { t = (await c.cdp('Target.getTargets', { filter: [{}] })).targetInfos.find((x) => x.type === 'service_worker' && x.url.includes(c.ext.id)); await pause(200); }
console.log('service worker', !!t);
const { sessionId } = await c.cdp('Target.attachToTarget', { targetId: t.targetId, flatten: true });
const sw = async (e) => { const r = await c.cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }, sessionId); return r.exceptionDetails ? 'ERREUR ' + (r.exceptionDetails.exception?.description) : r.result.value; };
const p = await c.page('https://www.youtube.com/watch?v=jNQXAC9IVRw');
await c.refuser(p); await pause(6000);
console.log('menus', await sw(`new Promise(f=>chrome.contextMenus.update('plus-tard',{},()=>chrome.contextMenus.update('defaut',{},()=>chrome.contextMenus.update('playlist',{},()=>f(chrome.runtime.lastError?.message??'les trois existent')))))`));
console.log('liens', await sw(`JSON.stringify(['https://youtu.be/jNQXAC9IVRw?si=x','https://www.youtube.com/shorts/ebHcls54-ek','https://m.youtube.com/watch?v=jNQXAC9IVRw&t=4','https://www.youtube.com/playlist?list=PL1','https://www.youtube.com/live/jNQXAC9IVRw','https://evil.com/watch?v=jNQXAC9IVRw','https://notyoutube.com/watch?v=jNQXAC9IVRw'].map(idVideo))`));
console.log('YouTube ouvert :', JSON.stringify(await sw(`ajouter({id:-1,url:'https://example.com/'},'jNQXAC9IVRw')`)));
await p.aller('https://example.com', 1500);
const t0 = Date.now();
console.log('YouTube fermé :', JSON.stringify(await sw(`ajouter({id:-1,url:'https://example.com/'},'jNQXAC9IVRw')`)), Date.now() - t0, 'ms');
await pause(500);
console.log('onglets restants', (await c.cdp('Target.getTargets')).targetInfos.filter((x) => x.type === 'page').map((x) => x.url));
console.log('captures', CAPTURES); c.fin();
