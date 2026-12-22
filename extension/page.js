// À regarder plus tard : les boutons dans les pages de YouTube.
// Tourne dans la page elle-même (monde MAIN) pour passer par les commandes de YouTube :
// c'est YouTube qui signe et envoie la demande, l'extension ne lit aucun cookie.
(() => {
  'use strict';
  const CLE = Symbol.for('a-regarder-plus-tard');
  if (window[CLE]) return;
  const { idVideo } = globalThis[Symbol.for('arpt-liens')];
  const { t, depot } = globalThis[Symbol.for('arpt-textes')];

  // ---------------------------------------------------------------- Sélecteurs de YouTube
  // Tout ce qui dépend de la construction des pages est ici : à revoir quand le signal vert apparaît.
  const YT = {
    appli: 'ytd-app',
    rangee: 'ytd-watch-metadata #actions ytd-menu-renderer',
    modeles: '#top-level-buttons-computed > yt-button-view-model button, #flexible-item-buttons button',
    apresCeci: '#flexible-item-buttons',
    enregistrer: /enregistrer|save/i, // secours : nom du bouton « Enregistrer » de YouTube
    marquePlaylist: /"PLAYLIST_ADD|"BOOKMARK|add_to_playlist|addToPlaylist/i, // son icône ou sa commande, sans langue
    surgissants: 'ytd-popup-container',
    notification: 'ytd-notification-renderer',
    // Ce qui peut recouvrir les miniatures.
    auDessus: 'ytd-popup-container, tp-yt-iron-dropdown, tp-yt-paper-dialog, tp-yt-iron-overlay-backdrop, #masthead-container, ytd-miniplayer',
    lecteur: '#movie_player',
    vignette: 'yt-thumbnail-view-model, ytd-thumbnail, .ytp-modern-videowall-still-image, .ytp-autonav-endscreen-upnext-thumbnail, .ytp-videowall-still-image, yt-image, img',
    lienVignette: '.ytp-ce-covering-overlay, .ytp-modern-videowall-still, .ytp-videowall-still',
    // l'horloge que YouTube montre lui-même au survol, sur les pages de chaîne par exemple
    natifAuSurvol: 'yt-thumbnail-hover-overlay-toggle-actions-view-model toggle-button-view-model', // posé au premier survol
    natifPermanent: 'ytd-thumbnail-overlay-toggle-button-renderer', // toujours là, caché hors survol
    marqueHorloge: /"WATCH_LATER"/,
    // Une playlist ou un mix entier n'est pas une vidéo.
    collection: 'yt-collection-thumbnail-view-model, ytd-playlist-thumbnail',
    fenetrePlaylists: 'yt-contextual-sheet-layout',
  };

  // ---------------------------------------------------------------- Échanges avec YouTube
  const pause = (ms) => new Promise((f) => setTimeout(f, ms));
  const appli = () => document.querySelector(YT.appli);
  const connecte = () => !!window.ytcfg?.get?.('LOGGED_IN');
  const pret = () => !!(appli() && window.ytcfg?.get?.('INNERTUBE_CONTEXT'));

  function requete(apiUrl, corps) {
    const a = appli();
    const retour = [];
    a?.dispatchEvent(new CustomEvent('yt-action', {
      bubbles: true,
      composed: true,
      detail: {
        actionName: 'yt-service-request',
        args: [a, { clickTrackingParams: '', commandMetadata: { webCommandMetadata: { sendPost: true, apiUrl } }, ...corps }],
        optionalAction: false,
        returnValue: retour,
        disableBroadcast: false,
      },
    }));
    const promesse = retour[0]?.ajaxPromise;
    if (!promesse) {
      signaler('zoneEnvoi');
      return Promise.reject(new Error(t('change')));
    }
    return Promise.race([
      promesse,
      pause(10000).then(() => { throw new Error(t('silence')); }),
    ]);
  }

  async function lireEtat(id) {
    const r = await requete('/youtubei/v1/playlist/get_add_to_playlist', { addToPlaylistServiceEndpoint: { videoId: id } });
    const listes = r?.data?.contents?.[0]?.addToPlaylistRenderer?.playlists;
    const wl = listes?.map((p) => p.playlistAddToOptionRenderer).find((p) => p?.playlistId === 'WL');
    return wl ? wl.containsSelectedVideos === 'ALL' : null;
  }

  async function modifier(id, ajouter) {
    const r = await requete('/youtubei/v1/browse/edit_playlist', {
      playlistEditEndpoint: {
        playlistId: 'WL',
        actions: [ajouter
          ? { action: 'ACTION_ADD_VIDEO', addedVideoId: id }
          : { action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: id }],
      },
    });
    if (r?.data?.status !== 'STATUS_SUCCEEDED') throw new Error(t('refus'));
  }

  // ---------------------------------------------------------------- Ce qu'on sait de chaque vidéo
  const connus = new Map();   // id → { dans, quand }
  const enCours = new Set();
  const messages = new Map(); // id → { texte, echec }
  const dans = (id) => connus.get(id)?.dans === true;

  function dire(id, texte, echec = false) {
    const m = { texte, echec };
    messages.set(id, m);
    peindreTout();
    setTimeout(() => { if (messages.get(id) === m) { messages.delete(id); peindreTout(); } }, echec ? 4000 : 2000);
  }

  async function verifier(id) {
    if (!id || !connecte() || enCours.has(id) || Date.now() - (connus.get(id)?.quand ?? 0) < 60000) return;
    const avant = connus.get(id);
    connus.set(id, { dans: avant?.dans ?? null, quand: Date.now() });
    const marque = connus.get(id);
    try {
      const etat = await lireEtat(id);
      if (connus.get(id) !== marque) return; // un clic est passé entre-temps
      connus.set(id, { dans: etat, quand: Date.now() });
      peindreTout();
    } catch { /* l'état reste inconnu : le bouton propose l'ajout */ }
  }

  async function changer(id, ajouter) {
    if (enCours.has(id)) return { ok: false, texte: t('enCours') };
    if (!connecte()) {
      dire(id, t('connexion'), true);
      return { ok: false, texte: t('connexion') };
    }
    enCours.add(id);
    messages.delete(id);
    peindreTout();
    try {
      await modifier(id, ajouter);
      connus.set(id, { dans: ajouter, quand: Date.now() });
      enCours.delete(id);
      dire(id, t(ajouter ? 'ajoutee' : 'retiree'));
      return { ok: true, texte: t(ajouter ? 'ajouteeLong' : 'retireeLong') };
    } catch (e) {
      enCours.delete(id);
      const texte = e?.message && e instanceof Error ? e.message : t('echec');
      dire(id, texte, true);
      return { ok: false, texte };
    }
  }

  // ---------------------------------------------------------------- La fenêtre « Enregistrer dans… » de YouTube
  const ancre = document.createElement('div');
  ancre.id = 'arpt-ancre';

  async function ouvrirPlaylists(id, boite) {
    if (!connecte()) { dire(id, t('connexion'), true); return false; }
    // YouTube place sa fenêtre à côté d'un élément : on lui donne un repère invisible, qui ne bouge plus.
    const b = boite ?? { left: innerWidth / 2 - 200, top: innerHeight / 3, width: 1, height: 1 };
    ancre.style.cssText = `position:fixed;pointer-events:none;visibility:hidden;left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px`;
    document.body.append(ancre);
    const a = appli();
    const porteur = [a, a?.polymerController, a?.inst].find((o) => typeof o?.handleCommandWithCommandHandler === 'function');
    const params = encodeURIComponent(btoa(`\xfa\x06\x0d\x0a\x0b${id}`).replace(/\+/g, '-').replace(/\//g, '_'));
    try {
      porteur.handleCommandWithCommandHandler({
        showSheetCommand: {
          panelLoadingStrategy: { requestTemplate: { panelId: 'PAadd_to_playlist', params }, screenVe: 264491 },
          contextualSheetPresentationConfig: { expandToFullWidth: true },
        },
      }, ancre);
    } catch {
      signaler('zoneFenetre');
      dire(id, t('change'), true);
      return false;
    }
    connus.delete(id); // « À regarder plus tard » peut être cochée dans cette fenêtre
    for (let i = 0; i < 20; i++) {
      await pause(250);
      if ([...document.querySelectorAll(YT.fenetrePlaylists)].some((e) => e.getBoundingClientRect().width > 0)) return true;
    }
    signaler('zoneFenetre');
    dire(id, t('change'), true);
    return false;
  }

  // ---------------------------------------------------------------- Dessins
  const SVG = 'http://www.w3.org/2000/svg';
  const TRACES = {
    horloge: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M12 7v5.2l3.4 2' }]],
    coche: [['path', { d: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm-1.4 14.3-4.1-4.1 1.5-1.5 2.6 2.6 5.4-5.4 1.5 1.5Z', fill: 'currentColor', stroke: 'none', 'fill-rule': 'evenodd' }]],
    signet: [['path', { d: 'M6.5 3h11a1 1 0 0 1 1 1v16.5L12 16.6l-6.5 3.9V4a1 1 0 0 1 1-1Z' }]],
  };
  function dessin(nom) {
    const s = document.createElementNS(SVG, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: 24, height: 24, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
    for (const [balise, attributs] of TRACES[nom]) {
      const e = document.createElementNS(SVG, balise);
      for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, v);
      s.append(e);
    }
    return s;
  }
  function poserDessin(e, nom) {
    if (e.dataset.dessin === nom) return;
    e.dataset.dessin = nom;
    e.replaceChildren(dessin(nom));
  }
  function ecrire(e, texte) { if (e.textContent !== texte) e.textContent = texte; }
  function nommer(e, texte) {
    if (e.title !== texte) { e.title = texte; e.setAttribute('aria-label', texte); }
  }
  const nomPlusTard = (id) => (messages.get(id)?.texte
    ?? t(enCours.has(id) ? (dans(id) ? 'retrait' : 'ajout') : dans(id) ? 'retirer' : 'plusTard'));

  function poserStyle() {
    if (document.getElementById('arpt-style')) return;
    const s = document.createElement('style');
    s.id = 'arpt-style';
    s.textContent = `
      #arpt-rangee { flex: none; display: flex; gap: 8px; margin-left: 8px; }
      #arpt-rangee .arpt-texte { min-width: 62px; text-align: center; }
      #arpt-rangee button.arpt-compact { width: 40px; min-width: 40px; padding: 0; justify-content: center; }
      #arpt-rangee button.arpt-compact > div { margin: 0; }
      #arpt-rangee button.arpt-compact > .arpt-texte { display: none; }
      #arpt-rangee button { flex: none; cursor: pointer; }
      #arpt-rangee button:hover { background-color: var(--yt-sys-color-baseline--additive-background-hover, rgba(128,128,128,.35)); }
      #arpt-rangee .arpt-dessin, .arpt-notif .arpt-dessin { display: block; width: 24px; height: 24px; }
      #arpt-rangee button:focus-visible, .arpt-notif button:focus-visible { outline: 2px solid #3ea6ff; outline-offset: 2px; }
      .arpt-attente { animation: arpt-pouls .8s ease-in-out infinite alternate; }
      .arpt-echec { color: #ff4e45 !important; }
      @keyframes arpt-pouls { to { opacity: .35; } }
      ${YT.notification}:has(> .arpt-notif) { position: relative; min-height: 98px; box-sizing: border-box; }
      .arpt-notif { position: absolute; right: 56px; top: 67px; width: 86px; display: flex; justify-content: center; gap: 10px; }
      .arpt-notif button { all: unset; box-sizing: border-box; width: 28px; height: 28px; padding: 4px; border-radius: 50%; cursor: pointer; color: var(--yt-spec-text-primary, #f1f1f1); }
      .arpt-notif button:hover { background: rgba(128,128,128,.35); }
      .arpt-notif .arpt-dessin, .arpt-notif svg { width: 20px; height: 20px; }
    `;
    (document.head ?? document.documentElement).append(s);
  }

  function peindreTout() {
    peindreRangee();
    for (const b of document.querySelectorAll('.arpt-notif')) peindreNotification(b);
    peindrePanneau();
  }

  // ---------------------------------------------------------------- 1. Sous la vidéo
  let rangee = null; // { hote, bouton, trace, texte, liste, modele, id }

  const visible = (e) => e.getBoundingClientRect().width > 0;
  const idPage = () => (location.pathname === '/watch' ? idVideo(location.href) : null);

  // Mêmes classes que le bouton voisin : même taille, même fond, avec ou sans texte.
  function copierBouton(modele, action) {
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = modele.className;
    const cadre = document.createElement('div');
    cadre.className = modele.querySelector('[class*="NextIcon"]')?.className ?? '';
    const trace = document.createElement('span');
    trace.className = 'arpt-dessin';
    cadre.append(trace);
    bouton.append(cadre);
    const texteModele = modele.querySelector('[class*="ButtonTextContent"]');
    let texte = null;
    if (texteModele) {
      texte = document.createElement('div');
      texte.className = `${texteModele.className} arpt-texte`;
      bouton.append(texte);
    }
    const lumiere = modele.querySelector('yt-light-shape');
    if (lumiere) bouton.append(lumiere.cloneNode(false));
    bouton.addEventListener('click', (e) => {
      e.stopPropagation();
      const v = idPage();
      if (v) action(v, bouton);
    });
    return { bouton, trace, texte };
  }

  function poserRangee() {
    const id = idPage();
    const menu = id && document.querySelector(YT.rangee);
    const modele = menu && [...menu.querySelectorAll(YT.modeles)].find(visible);
    if (!modele) return;
    const classes = modele.className;
    if (!rangee || rangee.modele !== classes || !rangee.hote.isConnected || rangee.hote.parentElement !== menu) {
      rangee?.hote.remove();
      const hote = document.createElement('div');
      hote.id = 'arpt-rangee';
      const tard = copierBouton(modele, (v) => changer(v, !dans(v)));
      const liste = copierBouton(modele, (v, b) => ouvrirPlaylists(v, b.getBoundingClientRect()));
      poserDessin(liste.trace, 'signet');
      nommer(liste.bouton, t('playlist'));
      liste.bouton.classList.add('arpt-compact');
      hote.append(liste.bouton, tard.bouton);
      menu.insertBefore(hote, menu.querySelector(`:scope > ${YT.apresCeci}`)?.nextSibling ?? null);
      rangee = { hote, ...tard, liste: liste.bouton, modele: classes, id: null };
      replier();
      surveilleLargeur.disconnect();
      surveilleLargeur.observe(menu);
    }
    if (rangee.id !== id) { rangee.id = id; verifier(id); }
    peindreRangee();
    ajusterRangee();
  }

  function peindreRangee() {
    if (!rangee?.id) return;
    const { id, bouton, trace, texte } = rangee;
    poserDessin(trace, dans(id) ? 'coche' : 'horloge');
    nommer(bouton, nomPlusTard(id));
    if (bouton.ariaPressed !== String(dans(id))) bouton.ariaPressed = String(dans(id));
    trace.classList.toggle('arpt-attente', enCours.has(id));
    trace.classList.toggle('arpt-echec', !!messages.get(id)?.echec);
    if (texte) ecrire(texte, t(messages.get(id)?.echec ? 'courtEchec' : enCours.has(id) ? (dans(id) ? 'retrait' : 'ajout') : dans(id) ? 'courtAjoutee' : 'courtPlusTard'));
  }

  // YouTube range ses propres boutons dans « … » dès que la place manque. Le texte de notre bouton ne
  // s'affiche donc que s'il reste de la place, et si « Enregistrer » est rangé malgré tout, notre
  // signet prend sa place.
  let rangeeVue = '';
  let largeurMenu = 0;
  let ajustement = 0;
  let reglee = false;
  const surveilleLargeur = new ResizeObserver(() => {
    const l = rangee?.hote.parentElement?.clientWidth ?? 0;
    if (Math.abs(l - largeurMenu) > 1) { largeurMenu = l; replier(); }
  });

  function replier() {
    if (!rangee) return;
    rangee.bouton.classList.add('arpt-compact');
    rangee.liste.style.display = 'none';
    rangeeVue = '';
    reglee = false;
    clearTimeout(ajustement);
    ajustement = setTimeout(ajusterRangee, 150);
  }

  // Reconnaît le bouton « Enregistrer » de YouTube dans toutes les langues : son nom est lu dans les
  // données de la rangée, à partir de son icône ou de la commande qu'il lance.
  function estEnregistrer(menu) {
    const donnees = (menu.polymerController ?? menu).data ?? {};
    const noms = new Set();
    for (const e of [...(donnees.topLevelButtons ?? []), ...(donnees.flexibleItems ?? [])]) {
      let texte = '';
      try { texte = JSON.stringify(e.menuFlexibleItemRenderer?.topLevelButton ?? e); } catch { continue; }
      if (!YT.marquePlaylist.test(texte)) continue;
      for (const [, nom] of texte.matchAll(/"(?:accessibilityText|label)":"((?:[^"\\]|\\.)*)"/g)) noms.add(JSON.parse(`"${nom}"`));
    }
    return (b) => {
      const nom = b.getAttribute('aria-label') ?? '';
      return noms.size ? noms.has(nom) : YT.enregistrer.test(nom);
    };
  }

  function ajusterRangee() {
    if (!rangee?.hote.isConnected) return;
    const { hote, bouton, texte, liste } = rangee;
    const menu = hote.parentElement;
    const tousVisibles = () => [...menu.querySelectorAll('button')].filter(visible);
    const tient = () => {
      const hauts = tousVisibles().map((b) => b.getBoundingClientRect().top);
      return Math.max(...hauts) - Math.min(...hauts) < 10;
    };
    const natifs = tousVisibles().filter((b) => !hote.contains(b));
    const vue = natifs.map((b) => Math.round(b.getBoundingClientRect().width)).join();
    if (!natifs.length) return;
    if (vue !== rangeeVue) { // la rangée bouge encore : attendre qu'elle soit stable
      replier();
      rangeeVue = vue;
      return;
    }
    if (reglee) return; // rien n'a bougé depuis le dernier réglage
    if (!tient()) (menu.polymerController ?? menu).maybeUpdateFlexibleMenu?.();
    if (!natifs.some(estEnregistrer(menu))) {
      liste.style.display = '';
      if (!tient()) liste.style.display = 'none';
    }
    if (texte) {
      bouton.classList.remove('arpt-compact');
      if (!tient()) bouton.classList.add('arpt-compact');
    }
    largeurMenu = menu.clientWidth;
    reglee = true;
  }

  // ---------------------------------------------------------------- 2. Dans les notifications
  function garnirNotifications() {
    for (const ligne of document.querySelectorAll(YT.notification)) {
      const id = idVideo(ligne.querySelector('a[href]')?.getAttribute('href'));
      let boite = ligne.querySelector(':scope > .arpt-notif');
      if (!id) { boite?.remove(); continue; }
      if (!boite) {
        boite = document.createElement('div');
        boite.className = 'arpt-notif';
        for (const role of ['plus-tard', 'playlist']) {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.role = role;
          const trace = document.createElement('span');
          trace.className = 'arpt-dessin';
          b.append(trace);
          boite.append(b);
        }
        boite.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const b = e.target.closest('button');
          const v = boite.dataset.id;
          if (!b || !v) return;
          if (b.dataset.role === 'plus-tard') changer(v, !dans(v));
          else ouvrirPlaylists(v, b.getBoundingClientRect());
        });
        ligne.append(boite);
      }
      if (boite.dataset.id !== id) { boite.dataset.id = id; peindreNotification(boite); }
    }
  }

  function peindreNotification(boite) {
    const id = boite.dataset.id;
    const [tard, liste] = boite.children;
    const trace = tard.firstChild;
    poserDessin(trace, dans(id) ? 'coche' : 'horloge');
    nommer(tard, nomPlusTard(id));
    trace.classList.toggle('arpt-attente', enCours.has(id));
    trace.classList.toggle('arpt-echec', !!messages.get(id)?.echec);
    poserDessin(liste.firstChild, 'signet');
    nommer(liste, t('playlist'));
  }

  let surgissants = null;
  let garnirPrevu = false;
  const veilleur = new MutationObserver(() => {
    if (garnirPrevu) return;
    garnirPrevu = true;
    requestAnimationFrame(() => { garnirPrevu = false; garnirNotifications(); });
  });
  function surveillerNotifications() {
    const e = document.querySelector(YT.surgissants);
    if (!e || e === surgissants) return;
    surgissants = e;
    veilleur.disconnect();
    veilleur.observe(e, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
    garnirNotifications();
  }

  // ---------------------------------------------------------------- 3. Sur les miniatures
  // Un seul panneau pour toute la page, posé au-dessus de la miniature survolée. Il est transparent
  // à la souris : YouTube croit que le curseur est toujours sur la miniature, donc son aperçu vidéo
  // continue et rien ne clignote. Les clics sont reconnus à leur position.
  const TAILLE = 32;
  const ECART = 6;
  const MARGE = 8;
  let panneau = null;
  let cible = null;    // { id, boite }
  let vise = null;     // 'plus-tard' | 'playlist' | null
  let souris = null;
  let minuterie = 0;
  let arrivee = 0;     // quand la souris est arrivée sur cette miniature

  function creerPanneau() {
    const hote = document.createElement('div');
    hote.id = 'arpt-panneau';
    hote.style.cssText = 'all:initial;position:fixed;left:0;top:0;z-index:2019;pointer-events:none;display:none';
    const racine = hote.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      .boutons { display: flex; gap: ${ECART}px; }
      .bouton { width: ${TAILLE}px; height: ${TAILLE}px; box-sizing: border-box; padding: 6px; border-radius: 50%; color: #fff; background: rgba(15,15,15,.78); transition: background .12s, color .12s; }
      .bouton svg { display: block; width: 20px; height: 20px; }
      .bouton.vise { background: #f1f1f1; color: #0f0f0f; }
      .bouton.attente svg { animation: pouls .8s ease-in-out infinite alternate; }
      .bouton.echec { background: #c00; color: #fff; }
      .nom { position: absolute; left: 0; top: ${TAILLE + 6}px; white-space: nowrap; padding: 4px 8px; border-radius: 6px; font: 500 12px/18px Roboto, Arial, sans-serif; color: #fff; background: rgba(15,15,15,.92); }
      .nom:empty { display: none; }
      @keyframes pouls { to { opacity: .35; } }
    `;
    const nom = document.createElement('div');
    nom.className = 'nom';
    const boutons = document.createElement('div');
    boutons.className = 'boutons';
    const tard = document.createElement('div');
    const liste = document.createElement('div');
    tard.className = liste.className = 'bouton';
    poserDessin(liste, 'signet');
    boutons.append(tard, liste);
    racine.append(style, nom, boutons);
    panneau = { hote, nom, tard, liste };
  }

  function boiteVignette(a) {
    if (a.querySelector(YT.collection) || a.closest(YT.collection)) return null;
    const e = a.matches(YT.lienVignette) ? a : a.closest('ytd-thumbnail') ?? a.querySelector(YT.vignette);
    const b = e?.getBoundingClientRect();
    return b && b.width >= 90 && b.height >= 50 ? b : null;
  }

  // Ce que montre la page à un endroit : une miniature ({ id, boite }), ou ce qui la recouvre ({ obstacle }).
  // Est un obstacle toute barre fixe qui ne contient pas la miniature : barre du haut, filtres, menu latéral…
  function sonder(x, y) {
    let lecteur = null;
    const barres = [];
    const vus = new Set();
    for (const e of document.elementsFromPoint(x, y)) {
      const dessus = e.closest(YT.auDessus);
      if (dessus) return { obstacle: dessus };
      lecteur ??= e.closest(YT.lecteur);
      const a = e.closest('a[href]');
      if (a && (!lecteur || lecteur.contains(a))) {
        const id = idVideo(a.getAttribute('href'));
        const b = id && boiteVignette(a);
        if (b && x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) {
          const obstacle = barres.find((f) => !f.contains(a));
          return obstacle ? { obstacle } : { id, boite: b };
        }
      }
      for (let n = e; n && n !== document.body && !vus.has(n); n = n.parentElement) {
        vus.add(n);
        const { position } = getComputedStyle(n);
        if (position === 'fixed' || position === 'sticky') barres.push(n);
      }
    }
    return null;
  }

  // YouTube montre-t-il déjà sa propre horloge sur cette miniature ? La nôtre s'efface alors, le signet reste.
  // null : son bouton vient d'être posé, mais il n'est pas encore rempli.
  function horlogeDeYoutube(b) {
    let reponse = false;
    for (const e of document.querySelectorAll(`${YT.natifAuSurvol}, ${YT.natifPermanent}`)) {
      const r = e.getBoundingClientRect();
      if (!r.width || r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top - 2 || r.bottom > b.bottom + 2) continue;
      if (e.matches(YT.natifPermanent) && !e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const donnees = (e.polymerController ?? e).data;
      if (!donnees) { reponse = null; continue; }
      try { if (YT.marqueHorloge.test(JSON.stringify(donnees))) return true; } catch { /* illisible : la nôtre reste */ }
    }
    return reponse;
  }

  function miniatureSous(x, y) {
    const s = sonder(x, y);
    return s?.id ? s : null;
  }

  // En haut à gauche : le son et les sous-titres de l'aperçu sont à droite, sa barre de lecture en bas.
  // Miniature en partie cachée : les boutons descendent juste sous ce qui la cache, ou disparaissent.
  function placer() {
    const b = cible.boite;
    const bas = Math.min(b.bottom, innerHeight);
    const x = Math.max(b.left, 0) + MARGE;
    const droite = x + (cible.natif ? TAILLE : 2 * TAILLE + ECART);
    let y = Math.max(b.top, 0) + MARGE;
    for (let essai = 0; essai < 6; essai++) {
      if (y + TAILLE > bas) return false;
      const coins = [[x, y], [droite, y], [x, y + TAILLE], [droite, y + TAILLE]];
      const gene = coins.map(([cx, cy]) => sonder(cx, cy)?.obstacle).find(Boolean);
      if (!gene) {
        cible.x = x;
        cible.y = y;
        panneau.hote.style.transform = `translate(${x}px, ${y}px)`;
        return true;
      }
      const dessous = gene.getBoundingClientRect().bottom + MARGE;
      if (dessous <= y) return false;
      y = dessous;
    }
    return false;
  }

  function boutonSous(x, y) {
    if (!cible || x < cible.x || y < cible.y || y > cible.y + TAILLE) return null;
    if (x <= cible.x + TAILLE) return cible.natif ? 'playlist' : 'plus-tard';
    if (cible.natif) return null;
    const x2 = cible.x + TAILLE + ECART;
    return x >= x2 && x <= x2 + TAILLE ? 'playlist' : null;
  }

  function suivre() {
    if (!souris) return;
    if (!panneau) creerPanneau();
    const avant = cible?.id;
    cible = miniatureSous(souris.x, souris.y);
    if (cible && cible.id !== avant) arrivee = performance.now();
    if (cible) cible.natif = horlogeDeYoutube(cible.boite) ?? performance.now() - arrivee < 300; // dans le doute, ne pas clignoter
    if (cible && !placer()) cible = null;
    vise = cible ? boutonSous(souris.x, souris.y) : null;
    if (cible?.id !== avant) {
      clearTimeout(minuterie);
      if (cible) { const { id } = cible; minuterie = setTimeout(() => { suivre(); if (cible?.id === id && !cible.natif) verifier(id); }, 350); }
    }
    peindrePanneau();
  }

  function peindrePanneau() {
    if (!panneau) return;
    const { hote, nom, tard, liste } = panneau;
    if (!cible) { hote.style.display = 'none'; return; }
    const parent = document.fullscreenElement ?? document.documentElement;
    if (hote.parentElement !== parent) parent.append(hote);
    const { id } = cible;
    const m = messages.get(id);
    tard.style.display = cible.natif ? 'none' : '';
    poserDessin(tard, dans(id) ? 'coche' : 'horloge');
    tard.classList.toggle('vise', vise === 'plus-tard');
    tard.classList.toggle('attente', enCours.has(id));
    tard.classList.toggle('echec', !!m?.echec);
    liste.classList.toggle('vise', vise === 'playlist');
    ecrire(nom, m ? m.texte : vise === 'plus-tard' ? nomPlusTard(id) : vise === 'playlist' ? t('playlist') : '');
    hote.style.display = 'block';
  }

  let suiviPrevu = false;
  function prevoirSuivi() {
    if (suiviPrevu) return;
    suiviPrevu = true;
    requestAnimationFrame(() => { suiviPrevu = false; suivre(); });
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    souris = { x: e.clientX, y: e.clientY };
    prevoirSuivi();
    const ligne = e.target.closest?.(YT.notification);
    const id = ligne?.querySelector(':scope > .arpt-notif')?.dataset.id;
    if (id) verifier(id);
  }, { capture: true, passive: true });
  addEventListener('scroll', prevoirSuivi, { capture: true, passive: true });
  document.addEventListener('pointerleave', () => { souris = null; cible = null; peindrePanneau(); });

  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click', 'dblclick']) {
    addEventListener(type, (e) => {
      if (!e.isTrusted || e.button !== 0 || !cible) return;
      souris = { x: e.clientX, y: e.clientY };
      if (type === 'pointerdown') suivre();
      const role = boutonSous(e.clientX, e.clientY);
      if (!role) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (type !== 'click') return;
      const { id, x, y, natif } = cible;
      if (role === 'plus-tard') changer(id, !dans(id));
      else ouvrirPlaylists(id, { left: natif ? x : x + TAILLE + ECART, top: y, width: TAILLE, height: TAILLE });
    }, { capture: true });
  }

  // Un clic dans un menu de YouTube peut modifier la liste : ce qu'on savait est à revérifier.
  document.addEventListener('click', (e) => {
    if (e.target.closest?.(YT.surgissants) && !e.target.closest('.arpt-notif')) {
      for (const v of connus.values()) v.quand = 0;
      if (rangee?.id) setTimeout(() => verifier(rangee.id), 1500);
    }
  }, true);

  // ---------------------------------------------------------------- Signal : YouTube a changé
  const signales = new Set();
  function signaler(quoi) {
    if (signales.has(quoi)) return;
    signales.add(quoi);
    console.warn(`[arpt] introuvable : ${quoi}`);
    afficherSignal();
  }
  function lever(quoi) { if (signales.delete(quoi)) afficherSignal(); }
  function afficherSignal() {
    document.getElementById('arpt-signal')?.remove();
    if (!signales.size || sessionStorage.getItem('arpt-signal-ferme')) return;
    const hote = document.createElement('div');
    hote.id = 'arpt-signal';
    hote.style.cssText = 'all:initial;position:fixed;right:16px;bottom:16px;z-index:2147483000';
    const boite = document.createElement('div');
    boite.style.cssText = 'display:flex;gap:12px;align-items:center;max-width:420px;padding:10px 14px;border-radius:10px;background:#b6ff00;color:#0f0f0f;font:500 13px/18px Roboto,Arial,sans-serif';
    const texte = document.createElement('span');
    texte.textContent = t('signal')([...signales].map(t).join(', '));
    const signalement = document.createElement('a');
    signalement.textContent = t('signaler');
    signalement.href = `${depot}/issues`;
    signalement.target = '_blank';
    signalement.rel = 'noopener noreferrer';
    signalement.style.cssText = 'all:unset;cursor:pointer;font-weight:700;text-decoration:underline';
    const fermer = document.createElement('button');
    fermer.textContent = t('fermer');
    fermer.style.cssText = 'all:unset;cursor:pointer;font-weight:700;text-decoration:underline';
    fermer.addEventListener('click', () => {
      sessionStorage.setItem('arpt-signal-ferme', '1'); // plus de bandeau jusqu'à la fermeture de l'onglet
      hote.remove();
    });
    boite.append(texte, signalement, fermer);
    hote.attachShadow({ mode: 'open' }).append(boite);
    document.documentElement.append(hote);
  }

  // Le signal ne doit partir que pour un vrai changement. Plein écran, publicité, fenêtre ouverte
  // par-dessus ou page lente cachent aussi les boutons : le contrôle attend que la page soit dans son
  // état normal, et il faut trois échecs de suite, à 4 secondes d'écart.
  let adresse = '';
  let prochain = 0;
  let controle = false;
  const echecs = new Map();

  // Rend true (en place), false (introuvable) ou null (rien à vérifier en ce moment).
  function controlerRangee() {
    const titre = idPage() && document.querySelector('ytd-watch-metadata h1');
    if (!titre || !visible(titre)) return null;
    return !!rangee?.hote.isConnected && visible(rangee.hote);
  }
  function controlerMiniatures() {
    const sondes = [...document.querySelectorAll('img[src*="ytimg.com/vi"]')].filter((i) => {
      const b = i.getBoundingClientRect();
      return b.width >= 160 && b.height >= 80 && b.top > 60 && b.bottom < innerHeight && b.left >= 0 && b.right <= innerWidth
        && !i.closest(`${YT.collection}, ${YT.lecteur}, ${YT.auDessus}`);
    }).slice(0, 6).map((i) => {
      const b = i.getBoundingClientRect();
      return sonder(b.left + b.width / 2, b.top + b.height / 2);
    }).filter((x) => !x?.obstacle);
    return sondes.length >= 3 ? sondes.some((x) => x?.id) : null;
  }
  function controler() {
    if (document.fullscreenElement) return;
    prochain = Date.now() + 4000;
    let attente = false;
    for (const [quoi, resultat] of [['zoneRangee', controlerRangee()], ['zoneMiniatures', controlerMiniatures()]]) {
      if (resultat === true) { echecs.delete(quoi); lever(quoi); }
      if (resultat !== false) continue;
      const n = (echecs.get(quoi) ?? 0) + 1;
      echecs.set(quoi, n);
      if (n >= 3) signaler(quoi);
      else attente = true;
    }
    controle = !attente && !signales.size;
  }
  function controlerNotifications() {
    const menu = [...document.querySelectorAll(`${YT.surgissants} ytd-multi-page-menu-renderer`)].find(visible);
    if (!menu || menu.querySelector(YT.notification)) return;
    if (menu.querySelectorAll('a[href*="/watch?v="]').length >= 2) signaler('zoneNotifications');
  }

  // ---------------------------------------------------------------- Battement
  function battre() {
    if (document.visibilityState !== 'visible' || !document.body) return;
    if (location.href !== adresse) { adresse = location.href; prochain = Date.now() + 8000; controle = false; echecs.clear(); }
    poserStyle();
    poserRangee();
    surveillerNotifications();
    if (cible) suivre();
    if (!controle && connecte() && Date.now() > prochain) controler();
    controlerNotifications();
  }
  setInterval(battre, 1000);
  document.addEventListener('yt-navigate-start', replier);
  document.addEventListener('yt-navigate-finish', battre);
  document.addEventListener('yt-page-data-updated', battre);

  // ---------------------------------------------------------------- Pour le clic droit (arriere-plan.js)
  window[CLE] = {
    pret,
    ajouter: (id) => changer(id, true),
    playlists: (id) => ouvrirPlaylists(id),
  };
})();
