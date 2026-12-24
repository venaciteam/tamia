// Le clic droit sur un lien YouTube, sur n'importe quel site, l'accès à YouTube Music et les demandes de
// la page de réglages.
// L'ajout se fait toujours dans une page YouTube déjà connectée : l'extension ne lit aucun cookie.
importScripts('liens.js');
const { idVideo } = globalThis[Symbol.for('arpt-liens')];

const LIENS = [
  '*://*.youtube.com/watch*', '*://*.youtube.com/shorts/*', '*://*.youtube.com/live/*', '*://youtu.be/*',
];
const pause = (ms) => new Promise((f) => setTimeout(f, ms));
const surYouTube = (onglet) => (onglet?.url || '').startsWith('https://www.youtube.com/');

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.contextMenus.removeAll();
  const commun = { contexts: ['link'], targetUrlPatterns: LIENS };
  chrome.contextMenus.create({ id: 'plus-tard', title: chrome.i18n.getMessage('menuPlusTard'), ...commun });
  // Cachée tant qu'aucune playlist par défaut n'est choisie.
  chrome.contextMenus.create({ id: 'defaut', title: 'Tamia', visible: false, ...commun }, nommerDefaut);
  chrome.contextMenus.create({ id: 'playlist', title: chrome.i18n.getMessage('menuPlaylist'), ...commun });
});

const lireDefaut = async () => (await chrome.storage.sync.get('playlist')).playlist ?? null;

async function nommerDefaut() {
  void chrome.runtime.lastError;
  const liste = await lireDefaut();
  // Dans un menu, « & » souligne une lettre et « %s » est remplacé par le texte sélectionné.
  const nom = (liste?.nom ?? '').replaceAll('&', '&&').replaceAll('%s', '% s');
  chrome.contextMenus.update('defaut', liste ? { visible: true, title: chrome.i18n.getMessage('menuDefaut', [nom]) } : { visible: false }, () => void chrome.runtime.lastError);
}
chrome.storage.onChanged.addListener((_, zone) => { if (zone === 'sync') nommerDefaut(); });

chrome.contextMenus.onClicked.addListener(async (info, onglet) => {
  const id = idVideo(info.linkUrl);
  if (!id) return;
  const liste = info.menuItemId === 'defaut' ? await lireDefaut() : null;
  if (info.menuItemId === 'plus-tard' || liste) {
    if (!surYouTube(onglet)) await annoncer(onglet, chrome.i18n.getMessage('attente'), 'attente');
    const r = await (liste ? enregistrer(onglet, id, liste) : ajouter(onglet, id));
    // Sur YouTube, la page affiche elle-même la confirmation.
    if (!surYouTube(onglet) || !r.dansOnglet) await annoncer(onglet, r.texte, r.ok ? 'ok' : 'echec');
  } else {
    if (surYouTube(onglet) && await demander(onglet.id, 'playlists', [id])) return;
    const neuf = await chrome.tabs.create({ url: `https://www.youtube.com/watch?v=${id}`, openerTabId: onglet?.id });
    await insister(neuf.id, 'playlists', [id]);
  }
});

// Appelle une fonction de page.js dans un onglet YouTube. Rend null si page.js n'y est pas.
async function demander(ongletId, fonction, donnees, delai = 12000) {
  const appel = chrome.scripting.executeScript({
    target: { tabId: ongletId },
    world: 'MAIN',
    args: [fonction, donnees],
    func: async (f, d) => {
      const p = window[Symbol.for('a-regarder-plus-tard')];
      return p?.[f] && p.pret() ? await p[f](...d) : null;
    },
  }).then((r) => r?.[0]?.result ?? null, () => null);
  return Promise.race([appel, pause(delai).then(() => null)]);
}

// La même chose dans un onglet qui vient de s'ouvrir : attend que YouTube soit prêt.
async function insister(ongletId, fonction, donnees) {
  for (let i = 0; i < 40; i++) {
    const r = await demander(ongletId, fonction, donnees);
    if (r) return r;
    await pause(500);
  }
  return null;
}

const ajouter = (onglet, id) => dansYouTube(onglet, 'ajouter', [id]);
const enregistrer = (onglet, id, liste) => dansYouTube(onglet, 'enregistrer', [id, liste]);

// Fait faire une action par une page YouTube : l'onglet donné, sinon un autre déjà ouvert, sinon un nouveau.
async function dansYouTube(onglet, fonction, donnees) {
  if (surYouTube(onglet)) {
    const r = await demander(onglet.id, fonction, donnees);
    if (r) return { ...r, dansOnglet: true };
  }
  const ouverts = await chrome.tabs.query({ url: 'https://www.youtube.com/*', status: 'complete', discarded: false });
  for (const o of ouverts.filter((x) => x.id !== onglet?.id).slice(0, 3)) {
    const r = await demander(o.id, fonction, donnees, 5000);
    if (r) return r;
  }
  // Aucun onglet YouTube utilisable : en ouvrir un derrière, le temps de l'action.
  const cache = await chrome.tabs.create({ url: 'https://www.youtube.com/', active: false });
  try {
    return await insister(cache.id, fonction, donnees) || { ok: false, texte: chrome.i18n.getMessage('silence') };
  } finally {
    chrome.tabs.remove(cache.id).catch(() => {});
  }
}

// YouTube Music est facultatif : son bouton n'est posé que si l'accès a été accordé dans les réglages.
const MUSIQUE = { origins: ['https://music.youtube.com/*'] };
const SCRIPTS = ['textes.js', 'signal.js', 'musique.js'];

async function dansMusique(ordre) {
  for (const o of await chrome.tabs.query({ url: MUSIQUE.origins, discarded: false })) {
    await chrome.scripting.executeScript({ target: { tabId: o.id }, world: 'MAIN', ...ordre }).catch(() => {});
  }
}

// Met le bouton en accord avec l'accès du moment. Une demande à la fois : installation, démarrage et accord peuvent se croiser.
let suite = Promise.resolve();
function accorderMusique() {
  suite = suite.then(async () => {
    const acces = await chrome.permissions.contains(MUSIQUE);
    const [enregistre] = await chrome.scripting.getRegisteredContentScripts({ ids: ['musique'] });
    if (acces && !enregistre) {
      await chrome.scripting.registerContentScripts([{ id: 'musique', matches: MUSIQUE.origins, js: SCRIPTS, runAt: 'document_start', world: 'MAIN' }]);
      await dansMusique({ files: SCRIPTS }); // les pages déjà ouvertes, sans les recharger
    }
    if (!acces && enregistre) await chrome.scripting.unregisterContentScripts({ ids: ['musique'] });
  }).catch(() => {});
  return suite;
}
for (const quand of [chrome.runtime.onInstalled, chrome.runtime.onStartup, chrome.permissions.onAdded, chrome.permissions.onRemoved]) quand.addListener(() => { accorderMusique(); });

async function quitterMusique() {
  await dansMusique({ func: () => window[Symbol.for('tamia-musique')]?.retirer() });
  await chrome.permissions.remove(MUSIQUE);
  await accorderMusique();
  return { ok: true };
}

// La page de réglages demande la liste des playlists : ouverte depuis « Gérer l'extension », elle n'a pas
// le droit de parler aux onglets elle-même.
chrome.runtime.onMessage.addListener((message, expediteur, repondre) => {
  const faire = { listes: () => dansYouTube(null, 'listes', []), 'quitter-musique': quitterMusique }[message];
  if (!faire || expediteur.id !== chrome.runtime.id) return false;
  faire().then(repondre, () => repondre({ ok: false }));
  return true; // la réponse vient plus tard
});

// Petit message dans la page où le clic droit a eu lieu.
async function annoncer(onglet, texte, genre) {
  if (!onglet?.id) return;
  await chrome.scripting.executeScript({
    target: { tabId: onglet.id },
    args: [texte, genre],
    func: (t, g) => {
      document.getElementById('arpt-annonce')?.remove();
      const hote = document.createElement('div');
      hote.id = 'arpt-annonce';
      hote.style.cssText = 'all:initial;position:fixed;left:24px;bottom:24px;z-index:2147483647';
      const boite = document.createElement('div');
      boite.setAttribute('role', 'status');
      boite.style.cssText = 'font:500 14px/20px Roboto,Arial,sans-serif;color:#f1f1f1;background:#212121;'
        + 'padding:12px 16px;border-radius:12px;box-shadow:0 4px 24px rgba(0,0,0,.45);border-left:4px solid '
        + (g === 'ok' ? '#3ea6ff' : g === 'echec' ? '#ff4e45' : '#aaa');
      boite.textContent = t;
      hote.attachShadow({ mode: 'open' }).append(boite);
      document.documentElement.append(hote);
      setTimeout(() => hote.remove(), g === 'attente' ? 25000 : 4000);
    },
  }).catch(() => {});
}
