import { join } from 'node:path';
import { lancer, pause, CAPTURES } from './chrome.mjs';
// Passe d'une vidéo à l'autre sans recharger : YouTube affiche alors du texte sur ses boutons.
const c = await lancer(join(import.meta.dirname, '..', 'extension'));
const p = await c.page('https://www.youtube.com/watch?v=jNQXAC9IVRw');
await c.refuser(p); await pause(6000);
const rang = `(()=>{const m=document.querySelector('ytd-watch-metadata #actions ytd-menu-renderer');const l=[...m.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0);const y=l.map(e=>e.getBoundingClientRect().top);return m.clientWidth+' px, '+(Math.max(...y)-Math.min(...y)<10?'1 ligne':'PLUSIEURS LIGNES')+' : '+l.map(e=>(e.closest('#arpt-rangee')?'*':'')+(e.getAttribute('aria-label')||'').slice(0,14)+' '+Math.round(e.getBoundingClientRect().width)).join(' | ')})()`;
const largeur = (w) => p.s('Emulation.setDeviceMetricsOverride', { width: w, height: 969, deviceScaleFactor: 1, mobile: false });
console.log('arrivée   ', await p.ev(rang));
// « texte » en argument : reproduit la variante de YouTube où les boutons portent leur nom.
if (process.argv.includes('texte')) await p.ev(`(()=>{const noms={Partager:'Partager',Enregistrer:'Enregistrer'};const f=()=>{for(const b of document.querySelectorAll('ytd-watch-metadata #actions yt-button-view-model button')){if(b.dataset.t)continue;b.dataset.t=1;b.classList.remove('ytSpecButtonShapeNextIconButton');b.classList.add('ytSpecButtonShapeNextIconLeading');const t=document.createElement('div');t.className='ytSpecButtonShapeNextButtonTextContent';t.textContent=noms[(b.getAttribute('aria-label')||'').split(' ')[0]]||'Bouton';b.querySelector('[class*=NextIcon]').after(t)}};f();new MutationObserver(f).observe(document.querySelector('ytd-watch-metadata'),{childList:true,subtree:true})})()`);
let b = null;
for (let i = 0; i < 20 && !b; i++) {
  b = await p.ev(`(()=>{const a=[...document.querySelectorAll('#secondary a[href*="/watch?v="], #related a[href*="/watch?v="]')].find(a=>{const r=a.getBoundingClientRect();return r.width>60&&r.top>70&&r.bottom<innerHeight});const r=a?.getBoundingClientRect();return r?{x:r.x+r.width/2,y:r.y+r.height/2}:null})()`);
  if (!b) await pause(500);
}
if (!b) { console.log('aucune vidéo dans la colonne de droite'); c.fin(); process.exit(1); }
await p.clic(b.x, b.y); await pause(6000);
for (const w of [1624, 1500, 1400, 1300, 1200, 1100, 1020, 900, 760, 640, 1000, 1400, 1624, 2000]) {
  await largeur(w); await pause(2500);
  console.log(String(w).padEnd(10), await p.ev(rang));
  if ([1624, 1400, 1300].includes(w)) { await p.ev(`document.querySelector('ytd-watch-metadata #actions').scrollIntoView({block:'center'})`); await p.photo(`navigation-${w}.png`); }
}
// stabilité : la rangée ne doit plus bouger une fois posée
await p.ev(`window.__m=0;new MutationObserver(m=>{window.__m+=m.length}).observe(document.getElementById('arpt-rangee'),{attributes:true,subtree:true,childList:true})`);
await pause(5000);
console.log('changements en 5 s au repos :', await p.ev('__m'));
console.log('erreurs', p.erreurs); console.log('captures', CAPTURES); c.fin();
