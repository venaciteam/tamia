// Jamais deux horloges sur une même miniature : la nôtre s'efface quand YouTube montre la sienne, sans clignoter.
import { join } from 'node:path';
import { lancer, pause } from './chrome.mjs';

const c = await lancer(join(import.meta.dirname, '..', 'extension'), [1280, 1000]);
const VIGNETTES = `[...document.querySelectorAll('yt-thumbnail-view-model,ytd-thumbnail')].filter(e=>!e.closest('yt-collections-stack,yt-collection-thumbnail-view-model')&&!e.closest('a')?.href.includes('list=')).map(e=>e.getBoundingClientRect()).filter(b=>b.width>110&&b.y>120&&b.bottom<960)`;
const ETAT = `(()=>{const h=document.getElementById('arpt-panneau');const r=h?.shadowRoot;const vu=!!h&&h.style.display!=='none';const [tard,liste]=r?.querySelectorAll('.bouton')??[];return {horloge:vu&&tard.getBoundingClientRect().width>0,signet:vu&&liste.getBoundingClientRect().width>0,x:vu?Math.round(liste.getBoundingClientRect().x):0,y:vu?Math.round(liste.getBoundingClientRect().y):0,nom:r?.querySelector('.nom').textContent,youtube:!!document.querySelector('yt-thumbnail-hover-overlay-toggle-actions-view-model button')}})()`;
let fautes = 0;
const juger = (bon, texte) => { if (!bon) fautes++; console.log(bon ? 'bon  ' : 'FAUTE', texte); };

async function page(nom, url, natif) {
  const p = await c.page(url);
  if (await c.refuser(p)) await pause(2000);
  await p.aller(url, 2500); await p.prete(); await pause(2500);
  // chaque image affichée est notée : deux horloges ensemble, même un instant, comptent comme une faute
  await p.ev(`(()=>{window.__images=0;window.__doubles=0;const f=()=>{const e=${ETAT};window.__images++;if(e.horloge&&e.youtube)window.__doubles++;requestAnimationFrame(f)};f()})()`);
  // publicités et playlists peuvent repousser la première vidéo hors de l'écran : descendre jusqu'à elle
  await p.ev(`${VIGNETTES}.length||([...document.querySelectorAll('yt-thumbnail-view-model,ytd-thumbnail')].find((e)=>{const l=(e.closest('a')??e.querySelector('a'))?.href??'';return e.getBoundingClientRect().width>110&&l.includes('/watch?v=')&&!l.includes('list=')&&!e.closest('ytd-ad-slot-renderer')})?.scrollIntoView({block:'center'}),0)`); await pause(600);
  const cibles = (await p.ev(`${VIGNETTES}.map(b=>({x:b.x,y:b.y,w:b.width,h:b.height}))`)).slice(0, 3);
  for (const v of [...cibles, ...cibles.slice(0, 1)]) {
    await p.souris('mouseMoved', v.x + v.w / 2, v.y + v.h / 2); await pause(150);
    await p.souris('mouseMoved', v.x + v.w / 2 + 5, v.y + v.h / 2 + 5); await pause(900);
  }
  const e = await p.ev(ETAT); const v = cibles[0];
  juger(cibles.length > 0 && e.signet && e.horloge === !natif && e.youtube === natif, `${nom} : horloge de YouTube ${e.youtube ? 'oui' : 'non'}, la nôtre ${e.horloge ? 'oui' : 'non'}, signet ${e.signet ? 'oui' : 'non'}`);
  juger(e.x === Math.round(v.x + 8 + (natif ? 0 : 38)), `${nom} : signet ${natif ? 'à la première place' : 'à côté de l’horloge'}`);
  await p.souris('mouseMoved', e.x + 16, e.y + 16); await pause(300);
  const survol = await p.ev(ETAT); await p.clic(e.x + 16, e.y + 16); await pause(500);
  const clic = await p.ev(ETAT);
  juger(/playlist/i.test(survol.nom) && /connexion|sign in/i.test(clic.nom) && (await p.ev('location.href')) === url, `${nom} : « ${survol.nom} », puis « ${clic.nom} » au clic, page inchangée`);
  const n = await p.ev('[window.__images,window.__doubles]');
  juger(n[1] === 0, `${nom} : ${n[1]} image avec deux horloges sur ${n[0]}`);
  if (p.erreurs.length) { fautes++; console.log('erreurs', p.erreurs); }
}
const PAGES = [
  ['chaîne', 'https://www.youtube.com/@BlenderStudio/videos', true],
  ['recherche', 'https://www.youtube.com/results?search_query=blender+open+movie', false],
  ['Shorts d’une chaîne', 'https://www.youtube.com/@BlenderStudio/shorts', false],
];
// « node essais/doublon.mjs 2 » : une seule page, pour les lancer en même temps.
for (const [i, args] of PAGES.entries()) if (!process.argv[2] || Number(process.argv[2]) === i + 1) await page(...args);
console.log('fautes', fautes); if (fautes) process.exitCode = 1; c.fin();
