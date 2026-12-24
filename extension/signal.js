// Le bandeau vert : un emplacement n'est plus reconnu, YouTube ou YouTube Music a changé ses pages.
// Partagé par page.js et musique.js, qui décident chacun quand le montrer.
(() => {
  if (globalThis[Symbol.for('arpt-signal')]) return;
  const { t, depot } = globalThis[Symbol.for('arpt-textes')];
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

  globalThis[Symbol.for('arpt-signal')] = { signales, signaler, lever };
})();
