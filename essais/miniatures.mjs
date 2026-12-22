import { join } from 'node:path';
import { lancer, pause, CAPTURES } from './chrome.mjs';
const c = await lancer(join(import.meta.dirname, '..', 'extension'));
const p = await c.page('https://www.youtube.com/results?search_query=documentaire+astronomie');
console.log('refus cookies', await c.refuser(p)); await pause(6000);
const vign = `(()=>{const r=[];for(const a of document.querySelectorAll('a[href*="/watch?v="],a[href^="/shorts/"]')){const t=a.closest('ytd-thumbnail')??a.querySelector('yt-thumbnail-view-model,img');if(!t)continue;const b=t.getBoundingClientRect();if(b.width>=90&&b.height>50&&b.top>60&&b.bottom<innerHeight&&b.left>=0&&b.right<innerWidth)r.push({x:b.left,y:b.top,w:b.width,h:b.height,tag:t.tagName,href:a.getAttribute('href').slice(0,60)})}return r})()`;
const etat = `(()=>{const h=document.getElementById('arpt-panneau');const r=h?.shadowRoot;return {vu:h?.style.display,tr:h?.style.transform,nom:r?.querySelector('.nom').textContent,vise:r?.querySelector('.vise')?.parentElement&&[...r.querySelectorAll('.bouton')].findIndex(b=>b.classList.contains('vise')),apercu:(()=>{const v=document.querySelector('ytd-video-preview');const b=v?.getBoundingClientRect();return b&&Math.round(b.width)})(),url:location.pathname}})()`;
async function survol(nom) {
  const l = await p.ev(vign); if (!l.length) { console.log(nom, 'aucune miniature'); return; }
  const v = l[0]; console.log('\n==', nom, l.length, 'miniatures ;', v.tag, Math.round(v.w) + 'x' + Math.round(v.h), v.href);
  await p.souris('mouseMoved', v.x + v.w / 2, v.y + v.h / 2); await pause(1800);
  console.log('centre', JSON.stringify(await p.ev(etat)));
  await p.photo(nom + '-centre.png');
  await p.ev(`window.__sauts=[];window.__o?.disconnect();window.__o=new MutationObserver(m=>m.forEach(x=>__sauts.push(document.getElementById('arpt-panneau').style.display+document.getElementById('arpt-panneau').style.transform)));window.__o.observe(document.getElementById('arpt-panneau'),{attributes:true,attributeFilter:['style']})`);
  const bx = v.x + 8 + 16, by = v.y + 8 + 16;
  for (let i = 0; i <= 20; i++) { await p.souris('mouseMoved', v.x + v.w / 2 + (bx - v.x - v.w / 2) * i / 20, v.y + v.h / 2 + (by - v.y - v.h / 2) * i / 20); await pause(30); }
  for (let i = 0; i < 40; i++) { await p.souris('mouseMoved', bx + (i % 5) - 2, by + (i % 3) - 1); await pause(60); }
  console.log('sur le bouton', JSON.stringify(await p.ev(etat)), 'états distincts', await p.ev('[...new Set(__sauts)]'));
  await p.photo(nom + '-bouton.png');
  await p.clic(bx, by); await pause(400);
  console.log('après clic', JSON.stringify(await p.ev(etat)));
  await p.souris('mouseMoved', bx + 38, by); await pause(300);
  console.log('second bouton', JSON.stringify(await p.ev(etat)));
  await p.souris('mouseMoved', 5, 300); await pause(300);
  console.log('dehors', (await p.ev(etat)).vu);
}
await survol('recherche');
await p.aller('https://www.youtube.com/@BaladeMentale/videos'); await survol('chaine');
await p.aller('https://www.youtube.com/@BaladeMentale'); await survol('accueil-chaine');
await p.aller('https://www.youtube.com/watch?v=jNQXAC9IVRw'); await survol('colonne');
await p.aller('https://www.youtube.com/@BaladeMentale/shorts'); await survol('shorts');
console.log('\nerreurs', p.erreurs, 'signal', await p.ev(`document.getElementById('arpt-signal')?.shadowRoot.textContent`));
console.log('captures', CAPTURES); c.fin();
