// Le bouton de YouTube Music : son activation dans les réglages, l'ancienne barre et la nouvelle.
// Sans compte, dans un vrai Chrome dont la fenêtre est hors de l'écran : YouTube Music refuse le mode sans fenêtre.
// L'enregistrement réel, avec la dernière playlist reprise, ne s'essaie qu'avec un compte.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lancer, pause, CAPTURES } from './chrome.mjs';

let fautes = 0;
const juger = (bon, texte, detail) => { if (!bon) fautes++; console.log(bon ? 'bon  ' : 'FAUTE', texte, bon || detail === undefined ? '' : JSON.stringify(detail)); };
const c = await lancer(join(import.meta.dirname, '..', 'extension'), [1500, 900], { fenetre: true });
const sw = await c.arrierePlan();
const MORCEAU = 'ylGjvwXV3HA';
const ADRESSE = `https://music.youtube.com/watch?v=${MORCEAU}`;
const attendre = async (pg, js, ms = 12000) => { for (let i = 0; i < ms / 250; i++) { const r = await pg.ev(js).catch(() => null); if (r) return r; await pause(250); } return null; };

const p = await c.page();
await p.s('Network.setCookie', { name: 'SOCS', value: 'CAI', domain: '.youtube.com', path: '/', secure: true });
await p.aller(ADRESSE, 3000);
const BARRE = `!!document.querySelector('ytmusic-player-bar .middle-controls-buttons > ytmusic-menu-renderer')?.getBoundingClientRect().width&&!!document.querySelector('#movie_player')?.getPlayerResponse?.()?.videoDetails`;
const BOUTON = `(()=>{const e=document.getElementById('tamia-musique');const b=e?.querySelector('button').getBoundingClientRect();return b&&b.width?{x:b.x+b.width/2,y:b.y+b.height/2,w:Math.round(b.width),h:Math.round(b.height),nom:e.querySelector('button').title,avant:e.previousElementSibling?.tagName,apres:e.nextElementSibling?.tagName,classe:e.className}:null})()`;
juger(await attendre(p, BARRE, 20000), 'barre du lecteur chargée', await p.ev(`document.title+' '+!!document.querySelector('ytmusic-player-bar')`));
await pause(1500); juger(!(await p.ev(BOUTON)), 'accès non accordé : rien n’est posé');

// ---- activation dans les réglages
const r = await c.page(`chrome-extension://${c.ext.id}/reglages.html`);
const M = `(()=>{const d=document.getElementById('musique');const b=d.querySelector('button').getBoundingClientRect();return {etat:d.firstElementChild.textContent,bouton:d.querySelector('button').textContent,x:b.x+b.width/2,y:b.y+b.height/2,haut:Math.round(document.body.getBoundingClientRect().height)}})()`;
await attendre(r, `document.querySelector('#musique button').textContent`);
let e = await r.ev(M); juger(!e.etat && /Activer|Turn on/.test(e.bouton), `réglages : [${e.bouton}]`, e);
writeFileSync(join(CAPTURES, 'reglages-avant.png'), Buffer.from((await r.s('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
// La demande de Chrome s'affiche hors de la page. L'accès est donc inscrit d'avance par la page des extensions
// de ce Chrome jetable : le clic l'obtient alors sans question.
const x = await c.page('chrome://extensions/');
await x.ev(`chrome.developerPrivate.addHostPermission('${c.ext.id}','https://music.youtube.com/*')`);
await r.s('Page.bringToFront'); await pause(300); await r.clic(e.x, e.y); await pause(1500);
const acces = () => sw(`chrome.permissions.contains({origins:['https://music.youtube.com/*']})`);
const scripts = () => sw(`chrome.scripting.getRegisteredContentScripts().then(l=>l.map(s=>s.id+' '+s.world+' '+s.persistAcrossSessions).join())`);
e = await r.ev(M);
juger(await acces() && (await scripts()) === 'musique MAIN true', `activé : ${e.etat} [${e.bouton}]`, { e, acces: await acces(), scripts: await scripts() });
writeFileSync(join(CAPTURES, 'reglages-apres.png'), Buffer.from((await r.s('Page.captureScreenshot', { format: 'png' })).data, 'base64'));

// ---- l'ancienne barre, celle des visites sans compte
await p.s('Page.bringToFront');
let b = await attendre(p, BOUTON, 5000);
juger(b && b.w === 40 && b.avant === 'YTMUSIC-LIKE-BUTTON-RENDERER' && b.apres === 'YTMUSIC-MENU-RENDERER', `page déjà ouverte : le bouton arrive sans la recharger, « ${b?.nom} », entre les pouces et les trois points`, b);
await p.photo('ancienne.png');
const OUVERTE = `document.querySelector('ytmusic-app-layout')?.hasAttribute('player-page-open')||document.querySelector('ytmusic-app-layout')?.playerPageOpen||false`;
const avant = await p.ev(`JSON.stringify([location.href,${OUVERTE}])`);
await p.clic(b.x, b.y); await pause(500);
const bulle = await p.ev(`document.getElementById('tamia-musique-bulle')?.textContent`);
juger(/onnexion|Sign in/.test(bulle ?? '') && avant === await p.ev(`JSON.stringify([location.href,${OUVERTE}])`), `sans compte : « ${bulle} », la page du lecteur ne bouge pas`, { bulle, avant });

// la commande envoyée, avec un compte simulé ; la demande est arrêtée avant de partir
await p.ev(`(()=>{ytcfg.set('LOGGED_IN',true);window.__cmd=[];const a=document.querySelector('ytmusic-app');for(const o of [a,a.polymerController,a.inst])if(typeof o?.handleCommandWithCommandHandler==='function')o.handleCommandWithCommandHandler=(c)=>{window.__cmd.push(c)}})()`);
await p.clic(b.x, b.y); await pause(150); await p.clic(b.x, b.y); await pause(300);
const cmd = await p.ev(`JSON.stringify(window.__cmd)`);
juger(cmd === JSON.stringify([{ addToPlaylistEndpoint: { videoId: MORCEAU } }]), 'double clic : une seule demande, pour le morceau en cours', cmd);
await pause(1200);

// ---- la nouvelle barre, reproduite (elle n'est montrée qu'à certains comptes)
await p.ev(`(()=>{const o=document.querySelector('ytmusic-player-bar');o.style.display='none';const n=document.createElement('div');n.id='fausse';n.style.cssText='position:fixed;left:0;right:0;bottom:0;height:72px;background:#212121;display:flex;justify-content:flex-end;z-index:9999';n.innerHTML=window.trustedTypes?.createPolicy('essai',{createHTML:s=>s}).createHTML('<div class="ytMusicMiniPlayerRightSection" style="display:flex;gap:8px;align-items:center;padding:0 16px"><div class="ytMusicMiniPlayerTimeInfo">0:00</div><div class="ytMusicMiniPlayerActionBar">pouces</div><div class="ytMusicMiniPlayerVolumeWrapper"><button>son</button></div><div class="ytMusicMiniPlayerMenuButton"><button class="ytSpecButtonShapeNextHost modele" style="width:32px"><div class="ytSpecButtonShapeNextIcon">…</div></button></div></div>');n.addEventListener('click',()=>{window.__barre=(window.__barre||0)+1});document.body.append(n)})()`);
await pause(2500); b = await p.ev(BOUTON);
const n = await p.ev(`(()=>{const e=document.getElementById('tamia-musique');return {nombre:document.querySelectorAll('#tamia-musique').length,avant:e.previousElementSibling?.className,apres:e.nextElementSibling?.className,hote:e.className,bouton:e.querySelector('button').className,icone:e.querySelector('svg').parentElement.className}})()`);
juger(n.nombre === 1 && n.avant === 'ytMusicMiniPlayerActionBar' && n.apres === 'ytMusicMiniPlayerVolumeWrapper' && n.bouton.includes('modele') && n.icone === 'ytSpecButtonShapeNextIcon', 'nouvelle barre : un seul bouton, entre les pouces et le volume, au style du voisin', n);
await p.ev('window.__cmd.length=0'); await p.clic(b.x, b.y); await pause(300);
juger((await p.ev(`window.__cmd.length+' '+(window.__barre||0)`)) === '1 0', 'clic : une demande, la barre ne le voit pas', await p.ev(`window.__cmd.length+' '+(window.__barre||0)`));
await p.ev(`document.querySelector('.ytMusicMiniPlayerRightSection').append(document.querySelector('#tamia-musique'));window.__m=0;new MutationObserver(m=>{window.__m+=m.length}).observe(document.getElementById('fausse'),{childList:true,subtree:true,attributes:true})`); await pause(1500);
juger((await p.ev(`document.getElementById('tamia-musique').nextElementSibling?.className`)) === 'ytMusicMiniPlayerVolumeWrapper', 'déplacé par la page : remis à sa place');
await p.ev('window.__m=0'); await pause(2500); juger((await p.ev('window.__m')) === 0, 'au repos, plus rien ne bouge', await p.ev('window.__m'));

// ---- vraie panne : aucune place connue, un bandeau doit le dire
const SIGNAL = `document.getElementById('arpt-signal')?.shadowRoot.querySelector('span').textContent??null`;
juger((await p.ev(SIGNAL)) === null, 'pas de bandeau jusque-là', await p.ev(SIGNAL));
await p.ev(`document.getElementById('fausse').remove();document.getElementById('tamia-musique')?.remove();0`);
const bandeau = await attendre(p, SIGNAL, 17000); juger(/YouTube Music/.test(bandeau ?? ''), `VRAIE panne : « ${bandeau} »`);
await p.ev(`document.querySelector('ytmusic-player-bar').style.display='';0`); await pause(1800); juger((await p.ev(SIGNAL)) === null && !!(await p.ev(BOUTON)), 'panne finie : bandeau retiré, bouton revenu');

// ---- désactivation
await r.s('Page.bringToFront'); e = await r.ev(M); await r.clic(e.x, e.y); await pause(1500); e = await r.ev(M);
juger(!(await acces()) && !(await scripts()) && !e.etat && /Activer|Turn on/.test(e.bouton) && !(await p.ev(`!!document.getElementById('tamia-musique')`)), 'désactivé : accès rendu, bouton retiré de la page ouverte', { e, acces: await acces(), scripts: await scripts() });
await p.s('Page.bringToFront'); await pause(2200); juger(!(await p.ev(`!!document.getElementById('tamia-musique')`)), 'il ne revient pas');
for (const pg of [p, r]) if (pg.erreurs.length && pg.erreurs.some((z) => !/introuvable : zoneMusique/.test(z))) { fautes++; console.log('erreurs', pg.erreurs); }
console.log('fautes', fautes, '; captures', CAPTURES); if (fautes) process.exitCode = 1; c.fin();
