// La page de réglages : la playlist par défaut, et l'accès facultatif à YouTube Music. Elle s'ouvre par
// l'icône de Tamia, ou depuis « Gérer l'extension », « Options de l'extension ».
const m = (cle, ...valeurs) => chrome.i18n.getMessage(cle, valeurs);
const un = (id) => document.getElementById(id);
const [etat, bouton] = un('etat').children;
const simplifier = (texte) => texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

let choisie = null;  // { id, nom }
let listes = [];

document.documentElement.lang = chrome.i18n.getUILanguage();
const petite = chrome.extension.getViews({ type: 'popup' }).includes(window); // ouverte par l'icône
document.body.classList.toggle('fenetre', petite);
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

// ---------------------------------------------------------------- YouTube Music
const MUSIQUE = { origins: ['https://music.youtube.com/*'] };
const [etatMusique, boutonMusique] = un('musique').children;
un('aide-musique').textContent = m('aideMusique');

// La petite fenêtre propose l'activation, puis n'en parle plus : « Désactiver » est dans les options de l'extension.
let vuInactif = false;
async function afficherMusique() {
  const actif = await chrome.permissions.contains(MUSIQUE);
  vuInactif ||= !actif;
  un('bloc-musique').hidden = petite && actif && !vuInactif;
  boutonMusique.hidden = petite && actif;
  un('musique').classList.toggle('actif', actif);
  etatMusique.textContent = actif ? `${m('musiqueActive')} ✓` : '';
  boutonMusique.textContent = m(actif ? 'desactiver' : 'activerMusique');
  boutonMusique.onclick = () => {
    // La demande d'accès doit partir du clic lui-même. Chrome peut fermer cette fenêtre pour la montrer :
    // la suite est donc faite par arriere-plan.js.
    if (actif) chrome.runtime.sendMessage('quitter-musique').then(afficherMusique, afficherMusique);
    else chrome.permissions.request(MUSIQUE).then(afficherMusique, () => { etatMusique.textContent = m('musiqueEchec'); });
  };
}
chrome.permissions.onAdded.addListener(afficherMusique);
chrome.permissions.onRemoved.addListener(afficherMusique);
afficherMusique();

un('recherche').addEventListener('input', () => { afficher(); un('listes').scrollTop = 0; });

(async () => {
  choisie = (await chrome.storage.sync.get('playlist')).playlist ?? null;
  // En attendant YouTube, le choix actuel est déjà là.
  if (choisie) listes = [choisie];
  afficher();
  await charger();
})();
