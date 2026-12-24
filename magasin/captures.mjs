// Captures des boutons sur le vrai YouTube, puis images du Store (1280 × 800) et du README.
//   LANGUE=fr-FR node magasin/captures.mjs              les quatre scènes, en français (en-US pour l'anglais)
//   LANGUE=fr-FR node magasin/captures.mjs video        une seule : miniatures, notifications, video ou playlist
// Sans compte : les réponses de YouTube aux demandes de l'extension sont simulées, et les notifications
// sont des exemples affichés dans le vrai menu. Vidéos : films du Blender Studio, réutilisables avec mention
// « (CC) Blender Foundation | studio.blender.org », logos exclus : seules des images des films sont montrées.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { lancer, pause } from '../essais/chrome.mjs';

const RACINE = join(import.meta.dirname, '..');
const fr = (process.env.LANGUE ?? 'fr-FR').startsWith('fr');
const SORTIE = join(import.meta.dirname, 'images', fr ? 'fr' : 'en');
mkdirSync(SORTIE, { recursive: true });
const VOULUE = process.argv[2];
const faire = (scene) => !VOULUE || VOULUE === scene;
const FILMS = [['Spring', 'WhWc3b3KhnY'], ['Sprite Fright', '_cMxraX_5RE'], ['Coffee Run', 'PVGeM40dABA'], ['WING IT!', 'u9lj-c29dxI']];
const TEXTES = fr ? {
  miniatures: ['Sur chaque miniature', 'Un clic, et la vidéo est mise de côté. L’aperçu continue derrière.'],
  notifications: ['Dans les notifications', 'Une nouvelle vidéo au mauvais moment ? Elle attendra dans la liste, ou dans une playlist.'],
  video: ['Juste sous la vidéo', 'Le bouton devient une coche une fois la vidéo ajoutée. Un second clic la retire.'],
  playlist: ['Une playlist par défaut', 'Un clic sur le signet y range la vidéo. « … » donne accès aux autres playlists.'],
  listes: ['Courts métrages', 'Musique', 'Recettes', 'Documentaires', 'À écouter en voiture'],
  notif: (f) => `Chaîne de démonstration a mis en ligne ${f}`, quand: ['il y a 2 heures', 'il y a 5 heures', 'il y a 1 jour', 'il y a 2 jours'],
} : {
  miniatures: ['On every thumbnail', 'One click and the video is set aside. The preview keeps playing.'],
  notifications: ['In your notifications', 'New video, bad timing? Keep it for later, or save it to a playlist.'],
  video: ['Right below the video', 'The button turns into a check mark once the video is added. Click again to remove it.'],
  playlist: ['A default playlist', 'One click on the bookmark saves the video there. “…” opens the other playlists.'],
  listes: ['Short films', 'Music', 'Recipes', 'Documentaries', 'For the drive'],
  notif: (f) => `Demo channel uploaded: ${f}`, quand: ['2 hours ago', '5 hours ago', '1 day ago', '2 days ago'],
};

// Playlists de démonstration ; la première sert de playlist par défaut dans la quatrième scène.
const LISTES = [['WL', 'WL'], ...TEXTES.listes.map((nom, i) => [`PLdemonstration${i}`, nom])];
const c = await lancer(join(RACINE, 'extension'), [1280, 1000]);
const arrierePlan = await c.arrierePlan();
const p = await c.page();
await p.s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 1000, deviceScaleFactor: 2, mobile: false });
await p.s('Network.setCookie', { name: 'PREF', value: 'f6=400', domain: '.youtube.com', path: '/', secure: true }); // thème sombre
await p.s('Fetch.enable', { patterns: ['get_add_to_playlist', 'edit_playlist'].map((u) => ({ urlPattern: `*youtubei/v1/*${u}*` })) });
c.ecoutes.push((m) => {
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params;
  const reponse = request.url.includes('edit_playlist') ? { status: 'STATUS_SUCCEEDED', actions: [] }
    : { contents: [{ addToPlaylistRenderer: { playlists: LISTES.map(([playlistId, nom]) => ({ playlistAddToOptionRenderer: { playlistId, title: { simpleText: nom }, containsSelectedVideos: 'NONE' } })) } }] };
  p.s('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'application/json' }], body: Buffer.from(JSON.stringify(reponse)).toString('base64') });
});
const ouvrir = async (url) => { await p.aller(url, 2500); await p.prete(); await pause(3000); await p.ev(`ytcfg.set('LOGGED_IN',true);0`); };
const boite = (js) => p.ev(`(()=>{const b=(${js}).getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}})()`);
// Le curseur n'apparaît pas dans une capture : il est redessiné à sa place.
const curseur = (x, y) => p.ev(`(()=>{document.getElementById('curseur')?.remove();const d=document.createElement('div');d.id='curseur';d.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;left:${x - 3}px;top:${y - 2}px;width:22px;height:30px';const N='http://www.w3.org/2000/svg';const s=document.createElementNS(N,'svg');s.setAttribute('viewBox','0 0 22 30');const t=document.createElementNS(N,'path');t.setAttribute('d','M3 2v21l5-4.6 3.4 8 3.6-1.6-3.4-7.8H18Z');t.setAttribute('fill','#000');t.setAttribute('stroke','#fff');t.setAttribute('stroke-width','1.6');s.append(t);d.append(s);document.documentElement.append(d)})()`);
const viser = async (x, y, clic) => { await p.souris('mouseMoved', x + 60, y + 60); await pause(250); if (clic) await p.clic(x, y); else await p.souris('mouseMoved', x, y); await curseur(x, y); };
const prendre = async (nom, z) => { const d = await p.ev('({x:scrollX,y:scrollY})'); writeFileSync(join(SORTIE, `${nom}-brut.png`), Buffer.from((await p.s('Page.captureScreenshot', { format: 'png', clip: { x: z.x + d.x, y: z.y + d.y, width: z.w, height: z.h, scale: 1 } })).data, 'base64')); };

const RECHERCHE = 'https://www.youtube.com/results?search_query=coffee+run+blender+open+movie';
await p.aller(RECHERCHE, 3000);
if (await c.refuser(p)) await pause(3000);

// 1. Miniatures, dans la recherche : sur les pages de chaîne, YouTube affiche déjà sa propre horloge.
if (faire('miniatures')) {
  await ouvrir(RECHERCHE);
  const ligne = `[...document.querySelectorAll('ytd-video-renderer')].find(e=>e.querySelector('a[href*="${FILMS[2][1]}"]'))`;
  await p.ev(`(()=>{const e=${ligne};scrollBy(0,e.getBoundingClientRect().top-200)})()`); await pause(700);
  const v = await boite(`${ligne}.querySelector('ytd-thumbnail,yt-thumbnail-view-model')`);
  await viser(v.x + 25, v.y + 26); await pause(10500); // l'aperçu de la vidéo a démarré
  await prendre('1-miniatures', { x: v.x - 12, y: v.y - 12, w: v.w + 24, h: v.h + 24 });
}

// 4. Playlist par défaut : la page de réglages, puis le signet étoilé et « … » sur une miniature
if (faire('playlist')) {
  await ouvrir(RECHERCHE);
  await arrierePlan(`chrome.storage.sync.set({playlist:${JSON.stringify({ id: LISTES[1][0], nom: LISTES[1][1] })}})`);
  const r = await c.page();
  await r.s('Emulation.setDeviceMetricsOverride', { width: 340, height: 420, deviceScaleFactor: 3, mobile: false });
  await r.aller(`chrome-extension://${c.ext.id}/reglages.html`, 2500);
  if ((await r.ev(`document.querySelectorAll('label').length`)) !== LISTES.length) throw new Error('playlists absentes des réglages : relancer');
  const h = await r.ev(`Math.floor(document.querySelector('footer').getBoundingClientRect().top)+4`); // sans la ligne de la version, qui vieillirait
  await r.ev(`document.querySelector('footer').style.visibility='hidden';0`);
  writeFileSync(join(SORTIE, '4-reglages-brut.png'), Buffer.from((await r.s('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 340, height: h, scale: 1 } })).data, 'base64'));
  await p.s('Page.bringToFront');
  const ligne = `[...document.querySelectorAll('ytd-video-renderer')].find(e=>e.querySelector('a[href*="${FILMS[2][1]}"]'))`;
  await p.ev(`(()=>{const e=${ligne};scrollBy(0,e.getBoundingClientRect().top-200)})()`); await pause(700);
  const v = await boite(`${ligne}.querySelector('ytd-thumbnail,yt-thumbnail-view-model')`);
  await viser(v.x + 63, v.y + 26); await pause(10500);
  await prendre('4-playlist', { x: v.x - 12, y: v.y - 12, w: v.w + 24, h: v.h + 24 });
  await arrierePlan(`chrome.storage.sync.remove('playlist')`);
}

// 2. Notifications
if (faire('notifications')) {
await ouvrir(RECHERCHE);
await p.ev(`(()=>{
  const films=${JSON.stringify(FILMS)}, textes=${JSON.stringify(FILMS.map(([f]) => TEXTES.notif(f)))}, quand=${JSON.stringify(TEXTES.quand)}, teintes=['#5b7bd5','#c9784f','#5a9e78','#9a6cc0'];
  const items=films.map(([,id],i)=>({notificationRenderer:{thumbnail:{thumbnails:[{url:'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="'+teintes[i]+'"/><path d="M19 15v18l15-9z" fill="#fff"/></svg>'),width:48,height:48}]},videoThumbnail:{thumbnails:[{url:'https://i.ytimg.com/vi/'+id+'/mq'+[2,2,3,2][i]+'.jpg',width:320,height:180}]},shortMessage:{simpleText:textes[i]},sentTimeText:{simpleText:quand[i]},navigationEndpoint:{commandMetadata:{webCommandMetadata:{url:'/watch?v='+id,webPageType:'WEB_PAGE_TYPE_WATCH'}},watchEndpoint:{videoId:id}},read:true,contextualMenu:{menuRenderer:{items:[{menuServiceItemRenderer:{text:{simpleText:'…'}}}]}}}}));
  const a=document.querySelector('ytd-app');
  (a.polymerController||a).handleCommandWithCommandHandler({openPopupAction:{popupType:'DROPDOWN',popup:{multiPageMenuRenderer:{header:{simpleMenuHeaderRenderer:{title:{simpleText:'Notifications'}}},sections:[{multiPageMenuNotificationSectionRenderer:{items}}],style:'MULTI_PAGE_MENU_STYLE_TYPE_NOTIFICATIONS'}}}},document.querySelector('ytd-masthead #end'));
})()`); await pause(2500);
const bouton = (i, j) => boite(`document.querySelectorAll('ytd-notification-renderer')[${i}].querySelectorAll('.arpt-notif button')[${j}]`);
const coche = await bouton(0, 0); await viser(coche.x + 14, coche.y + 14, true); await pause(900);
const cible = await bouton(1, 0); await viser(cible.x + 14, cible.y + 14); await pause(600);
const premier = await boite(`document.querySelectorAll('ytd-notification-renderer')[0]`); const menu = await boite(`document.querySelector('ytd-notification-renderer').closest('ytd-multi-page-menu-renderer')`); const dernier = await boite(`document.querySelectorAll('ytd-notification-renderer')[3]`);
await prendre('2-notifications', { x: premier.x, y: menu.y, w: premier.w, h: dernier.y + dernier.h - menu.y });
}

// 3. Sous la vidéo, une fois les publicités passées (Coffee Run n'en avait pas au 2026-12-22).
let etat = '';
const INSTANT = 10; // seconde du film montrée au-dessus des boutons ; plus loin, il ne se charge pas sans compte
if (faire('video')) {
  await ouvrir(`https://www.youtube.com/watch?v=PVGeM40dABA`);
  const pub = `document.querySelector('#movie_player').classList.contains('ad-showing')`;
  for (let calme = 0, i = 0; calme < 3; i++) {
    if (i > 90) throw new Error('publicité toujours là après 45 s : relancer');
    calme = (await p.ev(pub)) ? 0 : calme + 1;
    const passer = await p.ev(`(()=>{const b=document.querySelector('.ytp-skip-ad-button,.ytp-ad-skip-button-modern')?.getBoundingClientRect();return b&&b.width?{x:b.x+b.width/2,y:b.y+b.height/2}:null})()`);
    if (passer) await p.clic(passer.x, passer.y);
    await pause(500);
  }
  await p.ev(`scrollTo(0,scrollY+document.querySelector('ytd-watch-metadata').getBoundingClientRect().top-500)`); await pause(1200);
  const BOUTON = `document.querySelector('#arpt-rangee button:last-child')`;
  const r = await boite(BOUTON); await viser(r.x + r.w / 2, r.y + r.h / 2, true); await pause(3500);
  const n = await boite(BOUTON); await curseur(n.x + n.w - 11, n.y + n.h - 17); await pause(200);
  const m = await boite(`document.querySelector('ytd-watch-metadata')`);
  await p.ev(`document.querySelector('#movie_player').seekTo(${INSTANT - 1},true);0`);
  for (let i = 0; !(await p.ev(`(()=>{const v=document.querySelector('#movie_player video');return !v.seeking&&v.readyState>=3&&v.currentTime>=${INSTANT}})()`)); i++) { if (i > 100) throw new Error('le film ne se charge pas : relancer'); await pause(150); }
  if (await p.ev(pub)) throw new Error('une publicité est revenue : relancer');
  await prendre('3-video', { x: m.x - 14, y: m.y - 290, w: m.w + 28, h: n.y + n.h + 14 - m.y + 290 });
  etat = await p.ev(`${BOUTON}.title+' / '+${BOUTON}.textContent.trim()+' / '+Math.round(${BOUTON}.getBoundingClientRect().width)+' px'`);
}

// Images du Store
const image = (n) => `data:image/png;base64,${readFileSync(join(SORTIE, `${n}-brut.png`)).toString('base64')}`;
const cote = (n) => { const d = readFileSync(join(SORTIE, `${n}-brut.png`)); return d.readUInt32BE(16) / d.readUInt32BE(20); };
await p.s('Page.navigate', { url: 'about:blank' }); await pause(500);
await p.s('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
for (const [n, cle, disposition] of [['1-miniatures', 'miniatures', 'cote'], ['2-notifications', 'notifications', 'cote'], ['3-video', 'video', 'haut'], ['4-playlist', 'playlist', 'deux']]) {
  if (!faire(cle)) continue;
  const [titre, sous] = TEXTES[cle]; const k = cote(n); const deux = disposition === 'deux';
  const [l, h] = deux ? [400 * k, 400] : disposition === 'haut' ? (1120 / k <= 540 ? [1120, 1120 / k] : [540 * k, 540]) : [640 * k <= 690 ? 640 * k : 690, 640 * k <= 690 ? 640 : 690 / k];
  await p.ev(`document.documentElement.innerHTML=${JSON.stringify(`<style>body{margin:0;width:1280px;height:800px;overflow:hidden;box-sizing:border-box;background:linear-gradient(#e6b28a,#9e5a38);color:#fff;font-family:-apple-system,'Helvetica Neue',Arial,sans-serif;display:flex;align-items:center;justify-content:center;gap:${disposition === 'cote' ? 56 : 36}px;flex-direction:${disposition === 'cote' ? 'row' : 'column'}}h1{font-size:54px;line-height:1.1;margin:0 0 14px;letter-spacing:-.02em}p{font-size:25px;line-height:1.4;margin:0}.t{${disposition === 'cote' ? 'width:430px' : 'text-align:center;max-width:1100px'}}img{display:block;width:${l}px;height:${h}px;border-radius:18px;box-shadow:0 24px 60px rgba(50,20,5,.45)}.i{display:flex;align-items:center;gap:32px}.i img:first-child:not(:last-child){width:auto}</style><body><div class="t"><h1>${titre}</h1><p>${sous}</p></div><div class="i">${deux ? `<img src="${image('4-reglages')}">` : ''}<img src="${image(n)}"></div></body>`)};0`);
  await pause(400);
  writeFileSync(join(SORTIE, `${n}.png`), Buffer.from((await p.s('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
}
console.log(SORTIE, '|', etat, '|', p.erreurs); c.fin();
