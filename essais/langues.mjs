import { join } from 'node:path';
import { lancer, pause } from './chrome.mjs';
// Une langue par passage : LANGUE=en node essais/langues.mjs
const c = await lancer(join(import.meta.dirname, '..', 'extension'));
const p = await c.page('https://www.youtube.com/watch?v=jNQXAC9IVRw');
await c.refuser(p); await pause(3000);
await p.aller('https://www.youtube.com/watch?v=jNQXAC9IVRw', 7000);
console.log(JSON.stringify(await p.ev(`(()=>{
  const m=document.querySelector('ytd-watch-metadata #actions ytd-menu-renderer');const d=(m.polymerController??m).data??{};
  const e=[...(d.topLevelButtons??[]),...(d.flexibleItems??[])];
  return {langue:document.documentElement.lang,
    boutons:[...m.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>(b.closest('#arpt-rangee')?'* ':'')+b.getAttribute('aria-label')),
    donnees:e.map(x=>{const t=JSON.stringify(x);return Object.keys(x)[0]+' '+t.length+' playlist='+/add_to_playlist|addToPlaylist/i.test(t)+' '+[...t.matchAll(/"(?:accessibilityText|label|iconName|title)":"([^"]{1,40})"/g)].map(z=>z[1]).slice(0,5).join(' / ')})}
})()`), null, 1));
await p.souris('mouseMoved', 1300, 150); await pause(1200);
const v = await p.ev(`(()=>{const h=document.getElementById('arpt-panneau');return h?.style.transform})()`);
const [x, y] = (v ?? '').match(/[\d.]+/g)?.map(Number) ?? [];
if (x) { await p.souris('mouseMoved', x + 10, y + 10); await pause(300); const n = `document.getElementById('arpt-panneau').shadowRoot.querySelector('.nom').textContent`; const a = await p.ev(n); await p.souris('mouseMoved', x + 50, y + 10); await pause(300); const b = await p.ev(n); await p.clic(x + 10, y + 10); await pause(300); console.log(a, '|', b, '|', await p.ev(n)); }
console.log(await p.ev(`globalThis[Symbol.for('arpt-textes')].t('signal')('x')`), p.erreurs); c.fin();
