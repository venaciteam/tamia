// La playlist par défaut : signet étoilé, « … », doublons, réglages. Sans compte : les réponses de YouTube
// aux demandes de l'extension sont simulées. « node essais/playlist.mjs miniatures » : une partie seulement.
import { join } from 'node:path';
import { writeFileSync as ecrireFichier } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { lancer, pause, CAPTURES } from './chrome.mjs';

const VOULUE = process.argv[2];
const RECHERCHE = 'https://www.youtube.com/results?search_query=blender+open+movie&sp=EgIQAQ%253D%253D'; // vidéos seulement
const faire = (partie) => !VOULUE || VOULUE === partie;
let fautes = 0;
const juger = (bon, texte, detail) => { if (!bon) fautes++; console.log(bon ? 'bon  ' : 'FAUTE', texte, bon || detail === undefined ? '' : JSON.stringify(detail)); };

const c = await lancer(join(import.meta.dirname, '..', 'extension'), [1280, 1000]);
const sw = await c.arrierePlan();
const MUSIQUE = { id: 'PLmusique0001', nom: 'Musique' };
const regler = async (l) => { await sw(l ? `chrome.storage.sync.set({playlist:${JSON.stringify(l)}})` : `chrome.storage.sync.remove('playlist')`); await pause(500); };

// Le compte simulé : ce que contient chaque playlist, et les demandes reçues.
const compte = { listes: { WL: 'À regarder plus tard', PLmusique0001: 'Musique', PLcuisine0001: 'Cuisine & « fêtes »' }, contenu: { WL: [], PLmusique0001: [], PLcuisine0001: [] }, demandes: [], delai: 0 };
async function simuler(p) {
  await p.s('Fetch.enable', { patterns: ['get_add_to_playlist', 'edit_playlist'].map((u) => ({ urlPattern: `*youtubei/v1/*${u}*` })) });
  const { sessionId } = p;
  c.ecoutes.push(async (m) => {
    if (m.method !== 'Fetch.requestPaused' || (sessionId && m.sessionId !== sessionId)) return;
    const { requestId, request } = m.params;
    const brut = Buffer.concat((request.postDataEntries ?? []).map((e) => Buffer.from(e.bytes, 'base64')));
    let corps = {}; try { corps = JSON.parse(brut[0] === 0x1f ? gunzipSync(brut) : brut); } catch { compte.demandes.push(['illisible']); }
    let reponse;
    if (request.url.includes('edit_playlist')) {
      const l = compte.contenu[corps.playlistId]; const [a] = corps.actions ?? [];
      compte.demandes.push([a?.action === 'ACTION_ADD_VIDEO' ? 'ajout' : 'retrait', corps.playlistId, a?.addedVideoId ?? a?.removedVideoId]);
      if (l && a?.addedVideoId) l.push(a.addedVideoId); else if (l) compte.contenu[corps.playlistId] = l.filter((v) => v !== a?.removedVideoId);
      reponse = { status: l ? 'STATUS_SUCCEEDED' : 'STATUS_FAILED', actions: [] };
    } else {
      compte.demandes.push(['lecture', corps.videoIds?.[0] ?? corps.videoId]);
      const v = corps.videoIds?.[0] ?? corps.videoId;
      reponse = { contents: [{ addToPlaylistRenderer: { playlists: Object.entries(compte.listes).map(([id, nom]) => ({ playlistAddToOptionRenderer: { playlistId: id, title: { simpleText: nom }, containsSelectedVideos: compte.contenu[id].includes(v) ? 'ALL' : 'NONE' } })) } }] };
    }
    if (compte.delai) await pause(compte.delai);
    p.s('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'application/json' }], body: Buffer.from(JSON.stringify(reponse)).toString('base64') }).catch(() => {});
  });
}
const vider = () => { compte.demandes.length = 0; for (const l of Object.keys(compte.contenu)) compte.contenu[l] = []; };
const modifs = () => compte.demandes.filter(([d]) => d !== 'lecture');
const connecter = (p) => p.ev(`ytcfg.set('LOGGED_IN',true);0`);
const PANNEAU = `(()=>{const h=document.getElementById('arpt-panneau');const r=h?.shadowRoot;if(!h||h.style.display==='none')return null;const b=[...r.querySelectorAll('.bouton')].map(e=>{const q=e.getBoundingClientRect();return {vu:q.width>0,x:Math.round(q.x),y:Math.round(q.y),dessin:e.dataset.dessin,vise:e.classList.contains('vise'),echec:e.classList.contains('arpt-echec')}});return {tard:b[0],signet:b[1],autre:b[2],nom:r.querySelector('.nom').textContent}})()`;
const ancre = `(()=>{const b=document.getElementById('arpt-ancre')?.getBoundingClientRect();return b&&{x:Math.round(b.x),y:Math.round(b.y)}})()`;

const p = await c.page(RECHERCHE);
if (await c.refuser(p)) await pause(3000);
await simuler(p);
const ouvrir = async (url, ms = 3500) => {
  await p.aller(url, 2500); await p.prete(); await pause(ms); await connecter(p);
  // une publicité peut occuper le haut de la recherche : descendre jusqu'à voir deux vidéos entières
  for (let i = 0; url === RECHERCHE && i < 12 && (await vignettes(200, 900)).length < 2; i++) { await p.ev('scrollBy(0,150)'); await pause(300); }
};
const vignettes = (min, max) => p.ev(`[...document.querySelectorAll('yt-thumbnail-view-model,ytd-thumbnail')].filter(e=>/watch\\?v=/.test((e.closest('a')??e.querySelector('a'))?.href)&&!e.closest('yt-collections-stack,yt-collection-thumbnail-view-model')&&!e.querySelector('yt-collection-thumbnail-view-model')&&(${min}<130||!(e.closest('a')??e.querySelector('a')).href.includes('list='))).map(e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,id:(e.closest('a')??e.querySelector('a')).href.match(/v=([\\w-]{11})/)[1]}}).filter(b=>b.w>=${min}&&b.w<=${max}&&b.y>120&&b.y+b.h<960)`);
const aller = async (x, y, ms = 250) => { await p.souris('mouseMoved', x, y); await pause(ms); };
const glisser = async (x1, y1, x2, y2) => { const etats = []; for (let i = 1; i <= 12; i++) { await aller(x1 + (x2 - x1) * i / 12, y1 + (y2 - y1) * i / 12, 40); etats.push(await p.ev(PANNEAU)); } return etats; };

if (faire('miniatures')) {
  console.log('\n== Miniatures');
  await regler(null); await ouvrir(RECHERCHE);
  const [v, w] = await vignettes(200, 900);
  await aller(v.x + v.w / 2, v.y + v.h / 2, 700);
  let e = await p.ev(PANNEAU);
  juger(e.signet.dessin === 'signet' && !e.autre.vu, 'sans playlist par défaut : signet simple', e);
  await aller(e.signet.x + 16, e.signet.y + 16); e = await p.ev(PANNEAU);
  juger(!e.autre.vu && /^(Enregistrer dans une playlist|Save to playlist)$/.test(e.nom), 'sans playlist par défaut : pas de « … », texte d’origine', e);

  await regler(MUSIQUE); vider();
  e = await p.ev(PANNEAU);
  juger(e.signet.dessin === 'etoile', 'réglage changé : signet étoilé sans recharger la page', e);
  await aller(v.x + v.w / 2, v.y + v.h / 2, 900); e = await p.ev(PANNEAU);
  juger(!e.autre.vu && e.tard.vu && e.signet.vu, 'miniature survolée : deux boutons', e);
  await aller(e.signet.x + 16, e.signet.y + 16); e = await p.ev(PANNEAU);
  juger(e.autre.vu && e.autre.x === e.signet.x + 38 && /« Musique »|“Musique”/.test(e.nom), `souris sur le signet : « … » à côté, « ${e.nom} »`, e);
  await p.photo('miniature-signet.png');
  const trajet = await glisser(e.signet.x + 16, e.signet.y + 16, e.autre.x + 16, e.autre.y + 16);
  juger(trajet.every((x) => x?.autre.vu), 'du signet à « … » : il ne disparaît jamais en route', trajet.map((x) => x?.autre.vu));
  e = await p.ev(PANNEAU); juger(e.autre.vise && /Autre playlist|Another playlist/.test(e.nom), `souris sur « … » : « ${e.nom} »`, e);
  await p.photo('miniature-autre.png');
  await p.clic(e.autre.x + 16, e.autre.y + 16); await pause(400);
  const a = await p.ev(ancre);
  juger(a?.x === e.autre.x && a?.y === e.autre.y && !modifs().length, 'clic sur « … » : fenêtre de YouTube demandée, rien d’ajouté', { a, d: compte.demandes });
  await aller(v.x + v.w / 2, v.y + v.h / 2, 300); juger(!(await p.ev(PANNEAU))?.autre.vu, 'souris repartie : « … » disparaît');
  // La fenêtre de YouTube, reproduite dans un coin : ce qui y est décoché se voit sur le signet.
  await ouvrir(RECHERCHE); vider();
  const [f] = await vignettes(200, 900); compte.contenu[MUSIQUE.id].push(f.id);
  await p.ev(`(()=>{const a=document.querySelector('ytd-app');for(const o of [a,a.polymerController,a.inst])if(typeof o?.handleCommandWithCommandHandler==='function')o.handleCommandWithCommandHandler=()=>{const f=document.createElement('yt-contextual-sheet-layout');f.id='fausse-fenetre';f.style.cssText='position:fixed;right:0;bottom:0;width:200px;height:100px;z-index:9999;display:block';document.querySelector('ytd-popup-container').append(f)}})()`);
  await aller(f.x + f.w / 2, f.y + f.h / 2, 1100); e = await p.ev(PANNEAU); const su = e?.signet.dessin;
  await aller(e.signet.x + 16, e.signet.y + 16); await p.clic(e.signet.x + 54, e.signet.y + 16); await pause(400); e = await p.ev(PANNEAU);
  juger(su === 'coche' && e?.signet.dessin === 'coche' && await p.ev(`!!document.getElementById('fausse-fenetre')`), 'fenêtre ouverte par « … » : la coche reste une coche', { su, e });
  compte.contenu[MUSIQUE.id] = []; await p.ev(`document.getElementById('fausse-fenetre').click()`); await pause(2300); e = await p.ev(PANNEAU);
  juger(e?.signet.dessin === 'etoile', 'décochée dans la fenêtre : le signet redevient une étoile', e);

  await ouvrir(RECHERCHE); vider();
  const [k, k2] = await vignettes(200, 900);
  await aller(k.x + k.w / 2, k.y + k.h / 2, 900); e = await p.ev(PANNEAU);
  await p.clic(e.signet.x + 16, e.signet.y + 16); await pause(700); e = await p.ev(PANNEAU);
  juger(JSON.stringify(modifs()) === JSON.stringify([['ajout', MUSIQUE.id, k.id]]) && e.signet.dessin === 'coche' && e.tard.dessin === 'horloge', `clic : ajoutée à la bonne playlist, « ${e.nom} », horloge inchangée`, { d: compte.demandes, e });
  await p.photo('miniature-ajoutee.png'); await pause(2200);
  e = await p.ev(PANNEAU); juger(/Retirer|Remove/.test(e.nom), `ensuite : « ${e.nom} »`, e);
  await p.clic(e.signet.x + 16, e.signet.y + 16); await pause(700); e = await p.ev(PANNEAU);
  juger(modifs().length === 2 && modifs()[1][0] === 'retrait' && e.signet.dessin === 'etoile', 'second clic : retirée', { d: compte.demandes, e });

  // clic avant que l'état soit connu : la vidéo est déjà dans la playlist
  vider(); compte.contenu[MUSIQUE.id].push(k2.id); compte.delai = 400;
  await aller(k2.x + 60, k2.y + 24, 60); await p.clic(k2.x + 62, k2.y + 24); await pause(1500); e = await p.ev(PANNEAU); compte.delai = 0;
  juger(!modifs().length && e.signet.dessin === 'coche' && /Déjà|Already/.test(e.nom), `clic immédiat sur une vidéo déjà rangée : pas de doublon, « ${e.nom} »`, { d: compte.demandes, e });

  // playlist d'un autre compte
  await regler({ id: 'PLailleurs001', nom: 'Un nom de playlist vraiment très long, bien trop long 🎧' }); vider();
  await aller(k.x + k.w / 2, k.y + k.h / 2, 900); e = await p.ev(PANNEAU);
  await p.clic(e.signet.x + 16, e.signet.y + 16); await pause(600); e = await p.ev(PANNEAU);
  juger(!modifs().length && e.signet.echec && /introuvable|not found/.test(e.nom), `playlist absente du compte : « ${e.nom} »`, { d: compte.demandes, e });
  await p.photo('miniature-absente.png');
}

if (faire('chaine')) {
  console.log('\n== Page de chaîne (YouTube y montre sa propre horloge)');
  await regler(MUSIQUE); await ouvrir('https://www.youtube.com/@BlenderStudio/videos'); vider();
  const [v] = await vignettes(200, 900);
  await aller(v.x + v.w / 2, v.y + v.h / 2, 400); await aller(v.x + v.w / 2 + 4, v.y + v.h / 2, 900);
  let e = await p.ev(PANNEAU); juger(!e.tard.vu && e.signet.vu, 'signet seul', e);
  compte.contenu[MUSIQUE.id].push(v.id); await aller(e.signet.x + 16, e.signet.y + 16); e = await p.ev(PANNEAU);
  juger(e.autre.vu && e.autre.x === e.signet.x + 38, '« … » juste à côté', e); await p.photo('chaine.png');
}

if (faire('petites')) {
  console.log('\n== Petites miniatures (file de lecture)');
  await regler(MUSIQUE); await ouvrir('https://www.youtube.com/watch?v=WhWc3b3KhnY&list=PLav47HAVZMjnA3P7yQvneyQPiVxZ6erFS', 5000); vider();
  const l = await vignettes(90, 130); console.log('     ', l.length, 'miniatures', l[0] && `${Math.round(l[0].w)} × ${Math.round(l[0].h)}`);
  if (l[0]) {
    const v = l[1] ?? l[0]; await aller(v.x + v.w / 2, v.y + v.h - 4, 900); let e = await p.ev(PANNEAU);
    await aller(e.signet.x + 16, e.signet.y + 16); e = await p.ev(PANNEAU);
    const t = await glisser(e.signet.x + 16, e.signet.y + 16, e.autre.x + 24, e.autre.y + 16);
    juger(t.every((x) => x?.autre.vu) && t.at(-1).autre.vise, `« … » dépasse de la miniature (${e.autre.x + 32} pour ${Math.round(v.x + v.w)}) et reste cliquable`, t.map((x) => x?.autre.vu));
    await p.photo('petite.png'); const avant = await p.ev('location.href');
    await p.clic(e.autre.x + 24, e.autre.y + 16); await pause(500); juger((await p.ev('location.href')) === avant && !modifs().length, 'clic : la vidéo ne s’ouvre pas');
  }
}

if (faire('rangee')) {
  console.log('\n== Sous la vidéo');
  await regler(MUSIQUE); await ouvrir('https://www.youtube.com/watch?v=WhWc3b3KhnY', 5000); vider();
  await p.ev(`scrollTo(0,300)`);
  const RANG = `(()=>{const m=document.querySelector('ytd-watch-metadata #actions ytd-menu-renderer');const l=[...m.querySelectorAll('button')].filter(e=>e.getBoundingClientRect().width>0);const y=l.map(e=>e.getBoundingClientRect().top);const b=document.querySelectorAll('#arpt-rangee button');const r=b[1].getBoundingClientRect();return {lignes:Math.max(...y)-Math.min(...y)<10?1:2,noms:l.map(e=>(e.closest('#arpt-rangee')?'*':'')+(e.getAttribute('aria-label')||'').slice(0,24)),direct:r.width>0&&{x:r.x+r.width/2,y:r.y+r.height/2,dessin:b[1].querySelector('.arpt-dessin').dataset.dessin,presse:b[1].ariaPressed},fenetre:b[0].getBoundingClientRect().width>0,bulle:document.querySelector('.arpt-bulle').textContent,sous:(()=>{const q=document.querySelector('.arpt-bulle').getBoundingClientRect();return q.width>0&&Math.abs(q.top-r.bottom-6)<=1&&Math.abs(q.left+q.width/2-r.left-r.width/2)<=1})()}})()`;
  for (const w of [1624, 1280, 1100, 1020, 900, 760, 640]) {
    await p.s('Emulation.setDeviceMetricsOverride', { width: w, height: 1000, deviceScaleFactor: 1, mobile: false }); await pause(2500);
    let r = await p.ev(RANG);
    // vers 640 px, YouTube hésite un instant entre deux dispositions, avec ou sans Tamia
    for (let i = 0; i < 12 && r.lignes > 1; i++) { await pause(500); r = await p.ev(RANG); }
    juger(r.lignes === 1, `${w} px, une ligne : ${r.noms.join(' | ')}`, r);
  }
  await p.s('Emulation.setDeviceMetricsOverride', { width: 1624, height: 1000, deviceScaleFactor: 1, mobile: false }); await pause(2500);
  let r = await p.ev(RANG); juger(r.direct?.dessin === 'etoile', 'signet étoilé en place', r);
  await p.clic(r.direct.x, r.direct.y); await pause(700); r = await p.ev(RANG);
  juger(JSON.stringify(modifs()) === JSON.stringify([['ajout', MUSIQUE.id, 'WhWc3b3KhnY']]) && r.direct.dessin === 'coche' && r.direct.presse === 'true', `clic : ajoutée, « ${r.bulle} »`, { r, d: compte.demandes });
  juger(r.sous, 'texte de confirmation juste sous le signet', r); await p.photo('rangee-ajoutee.png'); await pause(2300);
  await p.clic(r.direct.x, r.direct.y); await pause(700); r = await p.ev(RANG); juger(modifs()[1]?.[0] === 'retrait' && r.direct.dessin === 'etoile', `second clic : retirée, « ${r.bulle} »`, { r, d: compte.demandes });
  await regler(null); await pause(1500); r = await p.ev(RANG); juger(!r.direct, 'réglage retiré : le signet étoilé s’en va', r);
  await p.ev(`window.__m=0;new MutationObserver(m=>{window.__m+=m.length}).observe(document.getElementById('arpt-rangee'),{attributes:true,subtree:true,childList:true})`); await pause(4000);
  juger((await p.ev('__m')) === 0, 'au repos, plus rien ne bouge', await p.ev('__m'));
  await p.s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 1, mobile: false });
}

if (faire('notifications')) {
  console.log('\n== Notifications');
  await regler(MUSIQUE); await ouvrir(RECHERCHE); vider();
  await p.ev(`(()=>{const items=['WhWc3b3KhnY','_cMxraX_5RE','PVGeM40dABA'].map((id,i)=>({notificationRenderer:{thumbnail:{thumbnails:[{url:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#5b7bd5"/></svg>'),width:48,height:48}]},videoThumbnail:{thumbnails:[{url:'https://i.ytimg.com/vi/'+id+'/mqdefault.jpg',width:320,height:180}]},shortMessage:{simpleText:'Chaîne de démonstration a mis en ligne une vidéo au titre assez long '+i},sentTimeText:{simpleText:'il y a 2 heures'},navigationEndpoint:{commandMetadata:{webCommandMetadata:{url:'/watch?v='+id,webPageType:'WEB_PAGE_TYPE_WATCH'}},watchEndpoint:{videoId:id}},read:true,contextualMenu:{menuRenderer:{items:[{menuServiceItemRenderer:{text:{simpleText:'…'}}}]}}}}));const a=document.querySelector('ytd-app');(a.polymerController||a).handleCommandWithCommandHandler({openPopupAction:{popupType:'DROPDOWN',popup:{multiPageMenuRenderer:{header:{simpleMenuHeaderRenderer:{title:{simpleText:'Notifications'}}},sections:[{multiPageMenuNotificationSectionRenderer:{items}}],style:'MULTI_PAGE_MENU_STYLE_TYPE_NOTIFICATIONS'}}}},document.querySelector('ytd-masthead #end'))})()`); await pause(2500);
  const N = `[...document.querySelectorAll('ytd-notification-renderer')[1].querySelectorAll('.arpt-notif button')].map(b=>{const r=b.getBoundingClientRect();return {x:r.x+14,y:r.y+14,vu:getComputedStyle(b).visibility==='visible',nom:b.title,dessin:b.firstChild.dataset.dessin}})`;
  let n = await p.ev(N); juger(n.length === 3 && !n[2].vu && n[1].dessin === 'etoile', 'deux boutons au repos', n);
  await aller(n[1].x, n[1].y); n = await p.ev(N); juger(n[2].vu && /Musique/.test(n[1].nom), `souris sur le signet : « … » apparaît, « ${n[1].nom} »`, n);
  const teinte = `getComputedStyle(document.querySelector('.arpt-notif button')).color`;
  await p.ev(`document.documentElement.removeAttribute('dark')`); const clair = await p.ev(teinte); await p.photo('notification-clair.png');
  await p.ev(`document.documentElement.setAttribute('dark','')`); const sombre = await p.ev(teinte); await p.photo('notification-sombre.png');
  juger(clair === 'rgb(15, 15, 15)' && sombre === 'rgb(241, 241, 241)', 'boutons lisibles en thème clair et en thème sombre', { clair, sombre });
  const vus = []; for (let i = 1; i <= 12; i++) { await aller(n[1].x + (n[2].x - n[1].x) * i / 12, n[1].y, 40); vus.push((await p.ev(N))[2].vu); }
  juger(vus.every(Boolean), 'du signet à « … » : il ne disparaît jamais en route', vus);
  const trois = await p.ev(`(()=>{const l=document.querySelectorAll('ytd-notification-renderer')[1];const m=[...l.querySelectorAll('button,yt-icon-button')].filter(b=>!b.closest('.arpt-notif')).map(b=>b.getBoundingClientRect()).find(b=>b.width);const a=l.querySelector('.arpt-autre').getBoundingClientRect();const q=l.getBoundingClientRect();return {recouvre:!!m&&!(a.top>=m.bottom||a.bottom<=m.top||a.left>=m.right||a.right<=m.left),dedans:a.right<=q.right&&a.bottom<=q.bottom}})()`);
  juger(!trois.recouvre && trois.dedans, '« … » ne recouvre pas les trois points de YouTube et reste dans la ligne', trois);
  await p.clic(n[1].x, n[1].y); await pause(700); n = await p.ev(N);
  juger(JSON.stringify(modifs()) === JSON.stringify([['ajout', MUSIQUE.id, '_cMxraX_5RE']]) && n[1].dessin === 'coche', 'clic : ajoutée à la bonne playlist', { n, d: compte.demandes });
  await regler(null); await aller(n[1].x, n[1].y); n = await p.ev(N); juger(!n[2].vu && n[1].dessin === 'signet', 'sans playlist par défaut : comme avant', n);
}

if (faire('clic-droit')) {
  console.log('\n== Clic droit, depuis un autre site');
  await regler(MUSIQUE); await ouvrir(RECHERCHE); vider();
  const ailleurs = `{id:-1,url:'https://example.com/'}`;
  let r = await sw(`enregistrer(${ailleurs},'PVGeM40dABA',${JSON.stringify(MUSIQUE)})`);
  juger(r.ok && JSON.stringify(modifs()) === JSON.stringify([['ajout', MUSIQUE.id, 'PVGeM40dABA']]), `« ${r.texte} »`, { r, d: compte.demandes });
  r = await sw(`enregistrer(${ailleurs},'PVGeM40dABA',${JSON.stringify(MUSIQUE)})`);
  juger(r.ok && modifs().length === 1 && /Déjà|Already/.test(r.texte), `une seconde fois : « ${r.texte} », pas de doublon`, { r, d: compte.demandes });
  r = await sw(`ajouter(${ailleurs},'PVGeM40dABA')`);
  juger(r.ok && modifs()[1]?.[1] === 'WL', `« ${r.texte} »`, { r, d: compte.demandes });
}

if (faire('reglages')) {
  console.log('\n== Page de réglages');
  await regler(null); await ouvrir(RECHERCHE); vider();
  const r = await c.page(); await r.s('Emulation.setDeviceMetricsOverride', { width: 372, height: 460, deviceScaleFactor: 2, mobile: false });
  const URL_R = `chrome-extension://${c.ext.id}/reglages.html`;
  const LU = `({titre:document.getElementById('titre').textContent,lignes:[...document.querySelectorAll('label')].map(l=>(l.querySelector('input').checked?'● ':'')+l.querySelector('span').firstChild.textContent),etat:document.getElementById('etat').hidden?'':document.getElementById('etat').firstElementChild.textContent,bouton:document.querySelector('#etat button').hidden?'':document.querySelector('#etat button').textContent,recherche:!document.getElementById('recherche').hidden,note:document.getElementById('confirmation').textContent,deborde:document.documentElement.scrollWidth>innerWidth,version:document.getElementById('version').textContent})`;
  const ouvrirReglages = async () => { // attend que la page ait fini de lire les playlists
    await r.s('Page.bringToFront'); await r.aller(URL_R, 500);
    for (let i = 0; i < 60; i++) { if (await r.ev(`!!document.querySelector('label')&&(document.getElementById('etat').hidden||!/Lecture|Loading/.test(document.getElementById('etat').textContent))`)) break; await pause(200); }
    await pause(200);
  };
  await ouvrirReglages(); let e = await r.ev(LU);
  juger(e.lignes.length === 3 && e.lignes[0].startsWith('● ') && !e.recherche && !e.etat, `${e.titre} : ${e.lignes.join(', ')} ; ${e.version}`, e);
  await r.ev(`document.querySelectorAll('label')[2].click();0`); await pause(500); e = await r.ev(LU);
  const enregistre = await sw(`chrome.storage.sync.get('playlist')`);
  juger(enregistre.playlist?.id === 'PLcuisine0001' && /✓/.test(e.note), `choix enregistré : « ${enregistre.playlist?.nom} », ${e.note}`, { enregistre, e });
  juger((await sw(`new Promise(f=>chrome.contextMenus.update('defaut',{},()=>f(chrome.runtime.lastError?.message??'existe')))`)) === 'existe', 'entrée du clic droit présente');
  const [v] = await vignettes(200, 900); await p.s('Page.bringToFront'); await aller(v.x + v.w / 2, v.y + v.h / 2, 900); let q = await p.ev(PANNEAU); await aller(q.signet.x + 16, q.signet.y + 16); q = await p.ev(PANNEAU);
  juger(/Cuisine/.test(q.nom), `la page YouTube ouverte suit aussitôt : « ${q.nom} »`, q);
  // beaucoup de playlists : recherche, choix en tête, renommage
  const avant = { ...compte.listes }; for (let i = 1; i <= 180; i++) { compte.listes[`PLserie${String(i).padStart(5, '0')}`] = i === 90 ? 'Été à la plage, une playlist au nom interminable pour voir comment la ligne se replie' : `Playlist ${i}`; compte.contenu[`PLserie${String(i).padStart(5, '0')}`] = []; }
  compte.listes.PLcuisine0001 = 'Cuisine renommée';
  await ouvrirReglages(); e = await r.ev(LU);
  juger(e.recherche && e.lignes.length === 183 && e.lignes[1] === '● Cuisine renommée' && !e.deborde, `183 lignes, choix en tête et renommé, recherche affichée`, { ...e, lignes: e.lignes.slice(0, 4) });
  juger((await sw(`chrome.storage.sync.get('playlist')`)).playlist.nom === 'Cuisine renommée', 'nouveau nom repris');
  writeFile('reglages-sombre.png', await r.s('Page.captureScreenshot', { format: 'png' }));
  await r.s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] }); writeFile('reglages-clair.png', await r.s('Page.captureScreenshot', { format: 'png' }));
  await r.ev(`(()=>{const i=document.getElementById('recherche');i.value='ete a';i.dispatchEvent(new Event('input'))})()`); e = await r.ev(LU);
  juger(e.lignes.length === 2 && /Été/.test(e.lignes[1]), 'recherche sans accents : trouvée', e); writeFile('reglages-recherche.png', await r.s('Page.captureScreenshot', { format: 'png' }));
  await r.ev(`(()=>{const i=document.getElementById('recherche');i.value='zzz';i.dispatchEvent(new Event('input'))})()`); e = await r.ev(LU); juger(e.lignes.length === 1 && !!e.etat, `rien à ce nom : « ${e.etat} »`, e);
  // choix disparu du compte, puis compte déconnecté
  compte.listes = { WL: 'WL', PLmusique0001: 'Musique' }; await ouvrirReglages(); e = await r.ev(LU); juger(/introuvable|not found/.test(e.etat), `playlist supprimée : « ${e.etat} »`, e);
  await p.ev(`ytcfg.set('LOGGED_IN',false);0`); await ouvrirReglages(); e = await r.ev(LU); juger(!!e.bouton && /onnexion|Sign in/.test(e.etat), `sans compte : « ${e.etat} » [${e.bouton}]`, e);
  writeFile('reglages-connexion.png', await r.s('Page.captureScreenshot', { format: 'png' }));
  compte.listes = avant; juger(!r.erreurs.length, 'aucune erreur dans la page', r.erreurs);
}
function writeFile(nom, { data }) { ecrireFichier(join(CAPTURES, nom), Buffer.from(data, 'base64')); }

if (p.erreurs.length) { fautes++; console.log('erreurs', p.erreurs); }
console.log('\nfautes', fautes, '; captures', CAPTURES); if (fautes) process.exitCode = 1; c.fin();
