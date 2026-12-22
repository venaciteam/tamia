// Reconnaît l'identifiant d'une vidéo dans une adresse YouTube.
// Partagé par la page (page.js) et l'arrière-plan (arriere-plan.js).
globalThis[Symbol.for('arpt-liens')] = {
  idVideo(adresse) {
    if (!adresse) return null;
    let u;
    try { u = new URL(adresse, 'https://www.youtube.com'); } catch { return null; }
    let id = null;
    if (u.hostname === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
    else if (/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else id = (u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/) || [])[1];
    }
    return /^[\w-]{11}$/.test(id || '') ? id : null;
  },
};
