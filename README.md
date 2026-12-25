<img src="extension/icones/128.png" width="96" alt="Icône de Tamia : un gland sur un signet">

# Tamia

**Les boutons « À regarder plus tard » et « Enregistrer dans une playlist », partout où il en manque sur YouTube.** Extension pour Chrome.

*[English below](#english).*

Le tamia est un petit écureuil rayé qui amasse des réserves pour l'hiver ; en grec ancien, *tamias* désigne l'intendant, qui veille sur les biens. Ici, les réserves sont des vidéos.

> Projet indépendant, sans lien avec YouTube ni Google. YouTube est une marque de Google LLC.

**[Installer depuis le Chrome Web Store](https://chromewebstore.google.com/detail/tamia/oknhjpmphoideoeggcbjdajahgcmgmga)** : l'extension se met ensuite à jour toute seule.

![Sur une miniature, l'horloge et le signet en haut à gauche](magasin/images/fr/1-miniatures.png)

| Dans les notifications | Sous la vidéo |
| --- | --- |
| ![Les deux boutons sous la miniature de chaque notification](magasin/images/fr/2-notifications.png) | ![Le bouton à côté de « Enregistrer », devenu une coche](magasin/images/fr/3-video.png) |

## Où sont les boutons

| Endroit | À regarder plus tard | Playlist |
| --- | --- | --- |
| Sous la vidéo | oui | déjà fourni par YouTube ; un signet étoilé s'ajoute pour la playlist par défaut |
| Notifications | oui | oui |
| Miniatures, au survol (accueil, recherche, chaînes, Shorts, playlists, colonne de droite, fin de vidéo) | oui, sauf là où YouTube affiche déjà sa propre horloge | oui |
| Clic droit sur un lien YouTube, sur n'importe quel site | oui | oui |

- L'horloge devient une coche quand la vidéo est dans la liste. Un second clic la retire.
- « Enregistrer dans une playlist » ouvre la fenêtre de YouTube, avec toutes les playlists du compte, sauf si une playlist par défaut est choisie.
- Interface en français et en anglais, selon la langue de YouTube.

## Playlist par défaut

Facultative, elle se choisit en cliquant sur l'icône de Tamia, ou dans « Gérer l'extension », « Options de l'extension ».

- Le signet porte alors une étoile et enregistre directement dans cette playlist. Un second clic en retire la vidéo.
- Au survol du signet, un bouton « … » apparaît à côté : il ouvre la fenêtre de YouTube, pour choisir une autre playlist.
- Le clic droit sur un lien YouTube gagne une entrée pour cette playlist.
- Une vidéo déjà dans la playlist n'y est jamais ajoutée une seconde fois.

![Le choix de la playlist par défaut, et le signet étoilé avec son bouton « … » sur une miniature](magasin/images/fr/4-playlist.png)

## YouTube Music

En option aussi : « Activer sur YouTube Music », dans les réglages de Tamia. Chrome demande alors l'accès à ce site, une seule fois.

- Un bouton « Enregistrer dans une playlist » s'ajoute à la barre du lecteur, pour le morceau en cours.
- Pour le retirer : « Gérer l'extension », « Options de l'extension », « Désactiver ».
- Il lance la commande de YouTube Music : la dernière playlist choisie est reprise pour le morceau suivant, avec « Modifier » pour en changer. La playlist par défaut de Tamia ne s'y applique pas.

## Confidentialité

L'extension n'envoie rien ailleurs que chez YouTube et YouTube Music, et ne lit aucun cookie. La playlist par défaut est retenue par Chrome. Détail : [CONFIDENTIALITE.md](CONFIDENTIALITE.md).

## Un bandeau vert est apparu

L'extension s'appuie sur la construction des pages de YouTube, qui change de temps en temps. Quand un emplacement n'est plus reconnu, un bandeau vert le dit au lieu de laisser un bouton disparaître sans explication. Le signaler dans les [tickets](https://github.com/venaciteam/tamia/issues), avec la page concernée, aide à le réparer.

## Installer à la main

1. [Télécharger la dernière version](https://github.com/venaciteam/tamia/releases/latest/download/tamia.zip) et la décompresser.
2. Ouvrir `chrome://extensions` et activer le **mode développeur**.
3. **Charger l'extension non empaquetée**, puis choisir le dossier décompressé.

Installée ainsi, l'extension ne se met pas à jour toute seule.

## Signaler un problème

Les bugs et les idées sont les bienvenus dans les [tickets](https://github.com/venaciteam/tamia/issues) du dépôt (un compte GitHub est nécessaire, et un ticket est public). Indiquer la version de Tamia et la page concernée.

Sans compte GitHub, ou pour un message privé : contact@vena.city.

## Le code

Aucune étape de compilation : le dossier `extension/` est l'extension, telle quelle.

- `extension/page.js` : les boutons. Tout ce qui dépend des pages de YouTube est dans `YT`, en haut du fichier.
- `extension/arriere-plan.js` : le menu du clic droit.
- `extension/reglages.html` et `reglages.js` : le choix de la playlist par défaut ; `pont.js` le transmet aux pages de YouTube.
- `extension/musique.js` : le bouton de YouTube Music, posé seulement si l'accès est accordé. Ce qui dépend des pages de YouTube Music est dans `YTM`.
- `extension/signal.js` : le bandeau vert, commun aux deux sites.
- `extension/textes.js` et `extension/_locales/` : les textes.
- `assets/logo/` : l'icône et le script qui la fabrique.
- `essais/` : essais dans un Chrome jetable, sans compte (macOS ou Windows, Node 22 ou plus) : `node essais/miniatures.mjs`, etc.
- `scripts/empaqueter.mjs` : vérifie les fichiers et fabrique le `.zip`.

Tamia est un logiciel libre et gratuit, sous licence [GPL v3 ou ultérieure](LICENSE). © 2026 Venacity

Les versions publiées jusqu'à la 1.1.1 l'ont été sous licence MIT et le restent.

Images des captures : films *Spring*, *Sprite Fright*, *Coffee Run* et *WING IT!*, (CC) Blender Foundation | [studio.blender.org](https://studio.blender.org), licence [Creative Commons Attribution](https://creativecommons.org/licenses/by/4.0/deed.fr). La Blender Foundation n'a aucun lien avec ce projet. Les notifications montrées sont des exemples.

---

## English

**“Watch later” and “Save to playlist” buttons, everywhere they are missing on YouTube.** A Chrome extension, named after the chipmunk (*Tamias*), who stores food for the winter.

**[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/tamia/oknhjpmphoideoeggcbjdajahgcmgmga)**: the extension then updates itself.

![The clock and bookmark buttons on a thumbnail](magasin/images/en/1-miniatures.png)

| In notifications | Below the video |
| --- | --- |
| ![Both buttons under each notification thumbnail](magasin/images/en/2-notifications.png) | ![The button next to Save, turned into a check mark](magasin/images/en/3-video.png) |

- **Below the video**, in **notifications**, on **thumbnails** when hovered (home, search, channels, Shorts, playlists, sidebar, end screen), and by **right-clicking any YouTube link**, on any website.
- The clock turns into a check mark once the video is in the list. Click again to remove it. Where YouTube already shows its own clock, on channel pages for instance, only the playlist button is added.
- Optional **default playlist**: click the Tamia icon to choose one. The bookmark then gets a star and saves straight to that playlist, a “…” button appears next to it to pick another one, and right-clicking a link offers it too. A video is never added twice ([screenshot](magasin/images/en/4-playlist.png)).
- Optional **YouTube Music** button: turn it on in Tamia's settings, and Chrome asks once for access to that site. It adds “Save to playlist” to the player bar and runs YouTube Music's own command, which reuses the last playlist chosen. To turn it off: “Manage extension”, “Extension options”.
- The extension sends nothing anywhere but YouTube and YouTube Music, and reads no cookies: requests are sent by the page itself. The default playlist is remembered by Chrome. See [CONFIDENTIALITE.md](CONFIDENTIALITE.md#english).

Bugs and ideas are welcome in the [issues](https://github.com/venaciteam/tamia/issues) (you need a GitHub account, and issues are public). Without a GitHub account, or for a private message: contact@vena.city.

This is an independent project, not affiliated with YouTube or Google. YouTube is a trademark of Google LLC.
