// Transmet les réglages à page.js. Les boutons tournent dans la page de YouTube, où une extension n'a pas
// accès à sa mémoire : ce petit script, à part, la lit et prévient la page à chaque changement.
(() => {
  const envoyer = async () => {
    try {
      const { playlist = null } = await chrome.storage.sync.get('playlist');
      document.dispatchEvent(new CustomEvent('arpt-reglages', { detail: JSON.stringify({ playlist }) }));
    } catch { /* extension mise à jour ou retirée : la page garde ses réglages jusqu'à son rechargement */ }
  };
  document.addEventListener('arpt-demande', envoyer);
  chrome.storage.onChanged.addListener((_, zone) => { if (zone === 'sync') envoyer(); });
  envoyer();
})();
