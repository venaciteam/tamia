// Le clic droit sur un lien YouTube, sur n'importe quel site.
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
  chrome.contextMenus.create({ id: 'playlist', title: chrome.i18n.getMessage('menuPlaylist'), ...commun });
});

chrome.contextMenus.onClicked.addListener(async (info, onglet) => {
  const id = idVideo(info.linkUrl);
  if (!id) return;
  if (info.menuItemId === 'plus-tard') {
    if (!surYouTube(onglet)) await annoncer(onglet, chrome.i18n.getMessage('attente'), 'attente');
    const r = await ajouter(onglet, id);
    // Sur YouTube, la page affiche elle-même la confirmation.
    if (!surYouTube(onglet) || !r.dansOnglet) await annoncer(onglet, r.texte, r.ok ? 'ok' : 'echec');
  } else {
    if (surYouTube(onglet) && await demander(onglet.id, 'playlists', id)) return;
    const neuf = await chrome.tabs.create({ url: `https://www.youtube.com/watch?v=${id}`, openerTabId: onglet?.id });
    await insister(neuf.id, 'playlists', id);
  }
});

// Appelle une fonction de page.js dans un onglet YouTube. Rend null si page.js n'y est pas.
async function demander(ongletId, fonction, id, delai = 12000) {
  const appel = chrome.scripting.executeScript({
    target: { tabId: ongletId },
    world: 'MAIN',
    args: [fonction, id],
    func: async (f, v) => {
      const p = window[Symbol.for('a-regarder-plus-tard')];
      return p && p.pret() ? await p[f](v) : null;
    },
  }).then((r) => r?.[0]?.result ?? null, () => null);
  return Promise.race([appel, pause(delai).then(() => null)]);
}

// La même chose dans un onglet qui vient de s'ouvrir : attend que YouTube soit prêt.
async function insister(ongletId, fonction, id) {
  for (let i = 0; i < 40; i++) {
    const r = await demander(ongletId, fonction, id);
    if (r) return r;
    await pause(500);
  }
  return null;
}

async function ajouter(onglet, id) {
  if (surYouTube(onglet)) {
    const r = await demander(onglet.id, 'ajouter', id);
    if (r) return { ...r, dansOnglet: true };
  }
  const ouverts = await chrome.tabs.query({ url: 'https://www.youtube.com/*', status: 'complete', discarded: false });
  for (const o of ouverts.filter((x) => x.id !== onglet?.id).slice(0, 3)) {
    const r = await demander(o.id, 'ajouter', id, 5000);
    if (r) return r;
  }
  // Aucun onglet YouTube utilisable : en ouvrir un derrière, le temps de l'ajout.
  const cache = await chrome.tabs.create({ url: 'https://www.youtube.com/', active: false });
  try {
    return await insister(cache.id, 'ajouter', id) || { ok: false, texte: chrome.i18n.getMessage('silence') };
  } finally {
    chrome.tabs.remove(cache.id).catch(() => {});
  }
}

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
