import { join } from 'node:path';
import { lancer, pause, CAPTURES } from './chrome.mjs';
// Fait défiler une page sous une barre fixe, comme celle des filtres de l'accueil (absente sans compte :
// elle est reproduite ici), et vérifie que les boutons ne la recouvrent jamais.
const c = await lancer(join(import.meta.dirname, '..', 'extension'));
const p = await c.page('https://www.youtube.com/@BaladeMentale/videos');
await c.refuser(p); await pause(6000);
await p.ev(`(()=>{const b=document.createElement('div');b.id='fausse-barre';b.style.cssText='position:fixed;left:240px;right:0;top:56px;height:56px;z-index:2000;background:#333';b.addEventListener('click',()=>{window.__barre=(window.__barre||0)+1});document.querySelector('ytd-app').append(b)})()`);
const v = await p.ev(`(()=>{const a=document.querySelector('ytd-rich-item-renderer yt-thumbnail-view-model');const b=a.getBoundingClientRect();return {x:b.x,y:b.y+scrollY,w:b.width,h:b.height}})()`);
console.log('miniature', JSON.stringify(v));
const lire = `(()=>{const h=document.getElementById('arpt-panneau');const b=h?.shadowRoot.querySelector('.boutons').getBoundingClientRect();return h&&h.style.display!=='none'?{haut:Math.round(b.top),bas:Math.round(b.bottom)}:null})()`;
let fautes = 0;
let pire = 0;
for (let haut = 200; haut > -v.h + 10; haut -= 12) {
  await p.ev(`scrollTo(0,${v.y - haut})`); await pause(120);
  const reel = await p.ev(`document.querySelector('ytd-rich-item-renderer yt-thumbnail-view-model').getBoundingClientRect().top`);
  const bas = reel + v.h;
  if (bas < 125) break;
  await p.souris('mouseMoved', v.x + v.w / 2 + (haut % 3), bas - 6); await pause(120);
  const b = await p.ev(lire);
  const place = bas - Math.max(reel, 112) >= 8 + 32; // assez de miniature visible pour les boutons
  const bon = b ? b.haut >= 112 && b.haut >= reel && b.bas <= bas : !place;
  if (!bon) { fautes++; console.log('FAUTE', { reel, bas, b }); }
  if (b) pire = Math.max(pire, b.haut - Math.max(reel, 112));
}
console.log('fautes', fautes, '; écart maximal sous la barre ou le bord', pire, 'px');
// souris sur la barre, miniature derrière : pas de bouton, et le clic va à la barre
await p.ev(`scrollTo(0,${v.y - 60})`); await pause(300);
await p.souris('mouseMoved', v.x + 24, 84); await pause(300);
console.log('souris sur la barre :', JSON.stringify(await p.ev(lire)));
await p.clic(v.x + 24, 84); await pause(300);
console.log('clic reçu par la barre :', await p.ev('window.__barre||0'), await p.ev('location.pathname'));
await p.souris('mouseMoved', v.x + v.w / 2, 200); await pause(500); await p.photo('defilement.png');
// coût d'un mouvement de souris, boutons repoussés sous la barre (cas le plus lourd)
console.log('coût', await p.ev(`(()=>{let n=0;const o=document.elementsFromPoint.bind(document);const t=performance.now();for(let i=0;i<200;i++){for(const e of o(${v.x + 40},200)){for(let k=e;k;k=k.parentElement)getComputedStyle(k).position;n++}}return ((performance.now()-t)/200).toFixed(2)+' ms par sondage, sans mémoire'})()`));
console.log('erreurs', p.erreurs, 'captures', CAPTURES); c.fin();
