// Le bouton « Enregistrer dans une playlist » dans la barre du lecteur de YouTube Music.
// Il lance la commande de YouTube Music elle-même, pour le morceau en cours : c'est YouTube Music qui
// ouvre sa fenêtre, ou qui reprend la dernière playlist choisie en proposant « Modifier ».
// Posé seulement si l'accès à YouTube Music a été accordé dans les réglages (arriere-plan.js).
(() => {
  'use strict';
  const CLE = Symbol.for('tamia-musique');
  if (window[CLE]) { window[CLE].poser(); return; }
  const { t } = globalThis[Symbol.for('arpt-textes')];
  const { signaler, lever } = globalThis[Symbol.for('arpt-signal')];

  // ---------------------------------------------------------------- Sélecteurs de YouTube Music
  // Tout ce qui dépend de la construction de ses pages est ici : à revoir quand le bandeau vert apparaît.
  const YTM = {
    appli: 'ytmusic-app',
    lecteur: '#movie_player',
    // Deux barres existent, selon les comptes. « devant » : le bouton se pose juste avant ; « modele » : le bouton à imiter.
    barres: [
      { devant: '.ytMusicMiniPlayerRightSection > .ytMusicMiniPlayerVolumeWrapper', modele: '.ytMusicMiniPlayerRightSection > .ytMusicMiniPlayerMenuButton:not(#tamia-musique)' },
      { devant: 'ytmusic-player-bar .middle-controls-buttons > ytmusic-menu-renderer' },
    ],
    icone: '.ytSpecButtonShapeNextIcon',
  };

  const visible = (e) => !!e && e.getBoundingClientRect().width > 0;
  const connecte = () => !!window.ytcfg?.get?.('LOGGED_IN');
  // La réponse du lecteur est celle du morceau, même pendant une publicité.
  function morceau() {
    const l = document.querySelector(YTM.lecteur);
    const id = l?.getPlayerResponse?.()?.videoDetails?.videoId ?? l?.getVideoData?.()?.video_id;
    return /^[\w-]{11}$/.test(id ?? '') ? id : null;
  }

  // ---------------------------------------------------------------- Le bouton
  let hote = null;   // l'élément posé dans la barre
  let modele = null; // les classes imitées, pour refaire le bouton si elles changent
  let bulle = null;
  let occupe = false;
  let minuterie = 0;
  let battement = 0;

  function dessin() {
    const SVG = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(SVG, 'svg');
    for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', 'M4 6h12M4 11h12M4 16h7M18 13v7M14.5 16.5h7'); // une liste et un « + », comme dans les menus de YouTube Music
    s.append(p);
    return s;
  }

  function poserStyle() {
    if (document.getElementById('tamia-musique-style')) return;
    const s = document.createElement('style');
    s.id = 'tamia-musique-style';
    s.textContent = `
      #tamia-musique { flex: none; }
      #tamia-musique button { cursor: pointer; }
      #tamia-musique svg { display: block; width: 100%; height: 100%; }
      #tamia-musique.tamia-ancien { display: inline-flex; align-items: center; }
      #tamia-musique.tamia-ancien button { all: unset; box-sizing: border-box; width: 40px; height: 40px; padding: 8px; border-radius: 50%; cursor: pointer; color: #fff; }
      #tamia-musique.tamia-ancien button:hover { background: rgba(255,255,255,.1); }
      #tamia-musique button:focus-visible { outline: 2px solid #3ea6ff; outline-offset: 2px; }
      #tamia-musique.tamia-attente svg { animation: tamia-pouls .6s ease-in-out infinite alternate; }
      @keyframes tamia-pouls { to { opacity: .35; } }
      #tamia-musique-bulle { position: fixed; z-index: 10000; white-space: nowrap; padding: 4px 8px; border-radius: 6px; font: 500 12px/18px Roboto, Arial, sans-serif; color: #fff; background: rgba(15,15,15,.92); pointer-events: none; }
    `;
    (document.head ?? document.documentElement).append(s);
  }

  function fabriquer(m) {
    const e = document.createElement('div');
    e.id = 'tamia-musique';
    const bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.title = t('playlist');
    bouton.setAttribute('aria-label', t('playlist'));
    if (m) { // mêmes classes que le bouton voisin : même taille, même fond, même survol
      e.className = m.className;
      bouton.className = m.querySelector('button')?.className ?? '';
      const cadre = document.createElement('div');
      cadre.className = m.querySelector(YTM.icone)?.className ?? '';
      cadre.append(dessin());
      bouton.append(cadre);
    } else {
      e.className = 'tamia-ancien';
      bouton.append(dessin());
    }
    e.append(bouton);
    // La barre entière réagit au clic (elle ouvre la page du lecteur) : elle ne doit pas voir les nôtres.
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'touchstart', 'touchend', 'tap']) e.addEventListener(type, (x) => x.stopPropagation());
    e.addEventListener('click', (x) => { x.stopPropagation(); enregistrer(); });
    return e;
  }

  function dire(texte) {
    clearTimeout(minuterie);
    bulle?.remove();
    bulle = document.createElement('div');
    bulle.id = 'tamia-musique-bulle';
    bulle.setAttribute('role', 'status');
    bulle.textContent = texte;
    document.body.append(bulle);
    const b = hote.getBoundingClientRect();
    bulle.style.left = `${Math.round(Math.max(8, Math.min(b.left + b.width / 2 - bulle.offsetWidth / 2, document.documentElement.clientWidth - bulle.offsetWidth - 8)))}px`;
    bulle.style.top = `${Math.round(b.top - bulle.offsetHeight - 8)}px`;
    minuterie = setTimeout(() => bulle?.remove(), 4000);
  }

  function enregistrer() {
    const id = morceau();
    if (occupe || !id) return;
    if (!connecte()) { dire(t('connexionMusique')); return; }
    const a = document.querySelector(YTM.appli);
    const porteur = [a, a?.polymerController, a?.inst].find((o) => typeof o?.handleCommandWithCommandHandler === 'function');
    // Un double clic enverrait deux demandes : le bouton se repose un instant après chacune.
    occupe = true;
    hote.classList.add('tamia-attente');
    setTimeout(() => { occupe = false; hote?.classList.remove('tamia-attente'); }, 1200);
    try {
      porteur.handleCommandWithCommandHandler({ addToPlaylistEndpoint: { videoId: id } }, hote);
    } catch {
      signaler('zoneMusique');
      dire(t('change'));
    }
  }

  function poser() {
    poserStyle();
    const barre = YTM.barres.map((b) => ({ devant: document.querySelector(b.devant), modele: b.modele && document.querySelector(b.modele) })).find((b) => visible(b.devant));
    if (barre) {
      const classes = barre.modele ? `${barre.modele.className} ${barre.modele.querySelector('button')?.className}` : '';
      if (!hote || modele !== classes) { hote?.remove(); hote = fabriquer(barre.modele); modele = classes; }
      if (hote.nextElementSibling !== barre.devant) barre.devant.before(hote);
    }
    controler();
    battement ||= setInterval(battre, 1000);
  }

  function retirer() {
    clearInterval(battement);
    battement = 0;
    hote?.remove();
    bulle?.remove();
    lever('zoneMusique');
  }

  // ---------------------------------------------------------------- Signal : YouTube Music a changé
  // Un morceau est chargé, mais aucune place connue pour le bouton : trois échecs de suite, à 4 secondes d'écart.
  let prochain = Date.now() + 8000;
  let echecs = 0;
  function controler() {
    if (visible(hote)) { echecs = 0; prochain = Date.now() + 4000; lever('zoneMusique'); return; }
    if (document.fullscreenElement || !connecte() || !morceau() || Date.now() < prochain) return;
    prochain = Date.now() + 4000;
    if (++echecs >= 3) signaler('zoneMusique');
  }

  function battre() { if (document.visibilityState === 'visible' && document.body) poser(); }

  window[CLE] = { poser, retirer };
  if (document.body) poser();
  else { battement = setInterval(battre, 1000); addEventListener('DOMContentLoaded', battre, { once: true }); }
})();
