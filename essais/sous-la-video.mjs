import { join } from 'node:path';
import { lancer, pause, CAPTURES } from './chrome.mjs';
const c = await lancer(join(import.meta.dirname, '..', 'extension'));
const p = await c.page('https://www.youtube.com/watch?v=jNQXAC9IVRw');
await c.refuser(p); await pause(6000);
const rang = `(()=>{const m=document.querySelector('ytd-watch-metadata #actions ytd-menu-renderer');const b=m.getBoundingClientRect();const l=[...m.querySelectorAll('button')].map(e=>({n:(e.getAttribute('aria-label')||'').slice(0,28),r:e.getBoundingClientRect(),t:e.textContent.trim().slice(0,12)})).filter(x=>x.r.width>0);return {menu:[Math.round(b.width),Math.round(b.height)],lignes:[...new Set(l.map(x=>Math.round(x.r.y)))].length,h:[...new Set(l.map(x=>Math.round(x.r.height)))],b:l.map(x=>x.n+' '+Math.round(x.r.width)+(x.t?' « '+x.t+' »':''))}})()`;
for (const w of [2200, 1624, 1300, 1100, 1020, 900, 760, 640]) {
  await p.s('Emulation.setDeviceMetricsOverride', { width: w, height: 969, deviceScaleFactor: 1, mobile: false }); await pause(2500);
  console.log(w, JSON.stringify(await p.ev(rang)));
  await p.ev(`document.querySelector('ytd-watch-metadata #actions').scrollIntoView({block:'center'})`); await pause(300); await p.photo(`rang-${w}.png`);
}
// fin de vidéo
await p.s('Emulation.setDeviceMetricsOverride', { width: 1624, height: 969, deviceScaleFactor: 1, mobile: false });
await p.ev('scrollTo(0,0)'); await pause(1500);
await p.clic(580, 490); await pause(24000);
console.log(JSON.stringify(await p.ev(`(()=>{const v=document.querySelector('#movie_player video');const l=[...document.querySelectorAll('.ytp-modern-videowall-still')].map(e=>e.getBoundingClientRect()).filter(b=>b.width>0);return {fini:v.ended,t:v.currentTime,n:l.length,un:l[0]&&[l[0].x,l[0].y,l[0].width,l[0].height]}})()`)));
const un = await p.ev(`(()=>{const b=[...document.querySelectorAll('.ytp-modern-videowall-still')].map(e=>e.getBoundingClientRect()).find(b=>b.width>0);return b&&{x:b.x,y:b.y,w:b.width,h:b.height}})()`);
if (un) { await p.souris('mouseMoved', un.x + un.w / 2, un.y + un.h / 2); await pause(800); await p.souris('mouseMoved', un.x + 24, un.y + 24); await pause(500); await p.photo('fin.png'); await p.clic(un.x + 24, un.y + 24); await pause(500); console.log(await p.ev(`location.href+' '+document.getElementById('arpt-panneau').shadowRoot.querySelector('.nom').textContent`)); }
else await p.photo('fin.png');
console.log('erreurs', p.erreurs); console.log('captures', CAPTURES); c.fin();
