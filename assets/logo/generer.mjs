// Icône de Tamia, dessinée en SVG et convertie par Chrome (macOS, Node 22 ou plus) :
//   node assets/logo/generer.mjs    refait assets/logo/tamia.svg, extension/icones/*.png et magasin/images/icone-128.png
//
// Un signet, pour ce qui est mis de côté, et un gland, la réserve du tamia.
// Même recette que les autres applis : carré arrondi à 22 %, dégradé vertical d'une seule teinte, symbole blanc.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lancer, pause } from '../../essais/chrome.mjs';

const ICI = import.meta.dirname;
const SORTIE = join(ICI, '../../extension/icones');
const [HAUT, BAS] = ['#e6b28a', '#9e5a38']; // noisette
const SIGNET = 'M320 158H704Q772 158 772 226V826Q772 880 724 852L512 726L300 852Q252 880 252 826V226Q252 158 320 158Z';
const CORPS = 'M300 520H724C730 690 650 812 548 872Q512 893 476 872C374 812 294 690 300 520Z';
const CUPULE = 'M250 418C250 292 366 228 512 228S774 292 774 418Q774 470 722 470H302Q250 470 250 418Z';
const TIGE = 'M512 236Q512 176 560 146';

function svg(taille) {
  // Consigne du Store pour l'image de 128 px : dessin de 96 px, entouré de 16 px transparents.
  const cadre = taille === 128 ? '-170.67 -170.67 1365.33 1365.33' : '0 0 1024 1024';
  const gland = taille <= 32 ? 0.62 : 0.52; // plus gros dans les petites tailles, pour rester lisible
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="${cadre}"><defs><linearGradient id="fond" x2="0" y2="1"><stop stop-color="${HAUT}"/><stop offset="1" stop-color="${BAS}"/></linearGradient><mask id="signet"><path d="${SIGNET}" fill="#fff"/><g transform="translate(512 432) scale(${gland}) translate(-512 -540)"><path d="${CORPS}${CUPULE}"/><path d="${TIGE}" fill="none" stroke="#000" stroke-width="60" stroke-linecap="round"/></g></mask></defs><rect width="1024" height="1024" rx="225" fill="url(#fond)"/><rect width="1024" height="1024" fill="#fff" mask="url(#signet)"/></svg>`;
}

const c = await lancer(null, [1280, 1000]);
const p = await c.page();
mkdirSync(SORTIE, { recursive: true });
await p.s('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
for (const t of [16, 32, 48, 128]) {
  await p.ev(`document.documentElement.innerHTML=${JSON.stringify(`<body style="margin:0">${svg(t).replace('<svg ', '<svg style="display:block" ')}</body>`)};0`);
  await p.s('Emulation.setDeviceMetricsOverride', { width: t, height: t, deviceScaleFactor: 1, mobile: false });
  await pause(150);
  writeFileSync(join(SORTIE, `${t}.png`), Buffer.from((await p.s('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
}
copyFileSync(join(SORTIE, '128.png'), join(ICI, '../../magasin/images/icone-128.png'));
writeFileSync(join(ICI, 'tamia.svg'), `${svg(512).replace(' width="512" height="512"', '')}\n`);
console.log(SORTIE);
c.fin();
