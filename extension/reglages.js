// La page de réglages : un seul choix, la playlist par défaut. Elle s'ouvre par l'icône de Tamia, ou
// depuis « Gérer l'extension », « Options de l'extension ».
const m = (cle, ...valeurs) => chrome.i18n.getMessage(cle, valeurs);
const un = (id) => document.getElementById(id);
const [etat, bouton] = un('etat').children;
const simplifier = (texte) => texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

let choisie = null;  // { id, nom }
let listes = [];

document.documentElement.lang = chrome.i18n.getUILanguage();
document.body.classList.toggle('fenetre', chrome.extension.getViews({ type: 'popup' }).includes(window));
un('titre').textContent = m('titreDefaut');
un('aide').textContent = m('aide');
un('recherche').placeholder = m('chercher');
un('recherche').setAttribute('aria-label', m('chercher'));
un('version').textContent = `Tamia ${chrome.runtime.getManifest().version}`;

function ligne(liste, nom, aide) {
  const e = document.createElement('label');
  const radio = Object.assign(document.createElement('input'), { type: 'radio', name: 'playlist', checked: (liste?.id ?? null) === (choisie?.id ?? null) });
  const texte = document.createElement('span');
  texte.textContent = nom;
  if (aide) texte.append(Object.assign(document.createElement('small'), { textContent: aide }));
  radio.addEventListener('change', () => choisir(liste));
  e.append(radio, texte);
  return e;
}

function dire(texte, action, faire, alerte = false) {
  un('etat').hidden = !texte;
  un('etat').classList.toggle('alerte', alerte);
  etat.textContent = texte;
  bouton.hidden = !action;
  bouton.textContent = action ?? '';
  bouton.onclick = faire ?? null;
}

function afficher() {
  const voulu = simplifier(un('recherche').value.trim());
  const visibles = listes.filter((l) => simplifier(l.nom).includes(voulu));
  un('aucune').replaceChildren(ligne(null, m('aucune'), m('aucuneAide')));
  un('listes').replaceChildren(...visibles.map((l) => ligne(l, l.nom)));
  if (listes.length) dire(visibles.length ? '' : m('rien'));
}

let minuterie = 0;
async function choisir(liste) {
  try {
    if (liste) await chrome.storage.sync.set({ playlist: { id: liste.id, nom: liste.nom } });
    else await chrome.storage.sync.remove('playlist');
    choisie = liste;
    un('confirmation').textContent = `${m('enregistre')} ✓`;
  } catch {
    un('confirmation').textContent = m('echecEnregistrement');
    afficher();
  }
  clearTimeout(minuterie);
  minuterie = setTimeout(() => { un('confirmation').textContent = ''; }, 2500);
}

async function charger() {
  dire(m('lecture'));
  const r = await chrome.runtime.sendMessage('listes').catch(() => null);
  if (!r?.ok) {
    if (r?.raison === 'connexion') dire(m('connexion'), m('ouvrirYoutube'), () => open('https://www.youtube.com/', '_blank', 'noopener'), true);
    else dire(m('echecListes'), m('reessayer'), charger, true);
    return;
  }
  listes = r.listes;
  const actuelle = choisie && listes.find((l) => l.id === choisie.id);
  // La playlist choisie passe en tête ; renommée sur YouTube, son nouveau nom est repris.
  if (actuelle) {
    listes = [actuelle, ...listes.filter((l) => l !== actuelle)];
    if (actuelle.nom !== choisie.nom) { choisie = actuelle; chrome.storage.sync.set({ playlist: { id: actuelle.id, nom: actuelle.nom } }).catch(() => {}); }
  }
  un('recherche').hidden = listes.length < 8;
  afficher();
  if (!listes.length) dire(m('vide'));
  else if (choisie && !actuelle) dire(m('perdue', choisie.nom), null, null, true);
}

un('recherche').addEventListener('input', () => { afficher(); un('listes').scrollTop = 0; });

(async () => {
  choisie = (await chrome.storage.sync.get('playlist')).playlist ?? null;
  // En attendant YouTube, le choix actuel est déjà là.
  if (choisie) listes = [choisie];
  afficher();
  await charger();
})();
