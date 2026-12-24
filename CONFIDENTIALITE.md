# Confidentialité

*Dernière mise à jour : 24 décembre 2026. [English below](#english).*

**Rien n'est transmis à l'auteur de l'extension ni à un tiers : les demandes ne partent que vers YouTube.** Il n'y a ni serveur, ni compte propre à l'extension, ni statistiques, ni publicité.

- **Ce qu'elle voit** : l'identifiant de la vidéo affichée ou survolée sur YouTube, et si cette vidéo est déjà dans « À regarder plus tard » ou dans la playlist par défaut. La réponse de YouTube contient le nom des playlists du compte : ils servent à cette vérification et à la page de réglages, et restent en mémoire le temps que la page est ouverte.
- **Sur YouTube Music**, seulement si l'accès est accordé dans les réglages : l'identifiant du morceau en cours, au moment où le bouton est utilisé, pour demander à YouTube Music de l'enregistrer.
- **Ce qu'elle utilise sur le moment** : la position de la souris et les clics dans la page YouTube, pour poser les boutons sur la miniature survolée. Ni enregistrés, ni envoyés.
- **Ce qu'elle envoie** : seulement des demandes à YouTube et à YouTube Music (ajouter une vidéo, la retirer, savoir si elle est dans la liste, lire le nom des playlists, ouvrir la fenêtre des playlists). C'est la page de YouTube qui les envoie, avec la session déjà ouverte. Rien ne part vers un autre site.
- **Ce qu'elle ne lit pas** : les cookies, les mots de passe, l'historique.
- **Ce qu'elle garde** : le nom et l'identifiant de la playlist par défaut, si une playlist est choisie dans les réglages. Ce choix est enregistré dans Chrome ; si la synchronisation de Chrome est active, Chrome le recopie sur les autres appareils du même compte Google. Choisir « Aucune » ou retirer l'extension l'efface. Une marque est aussi posée dans l'onglet ouvert quand le bandeau vert a été fermé, effacée avec l'onglet.

## Règles du Chrome Web Store

Au sens de ces règles, l'extension traite du contenu de page : les liens et identifiants des vidéos, uniquement pour afficher ses boutons et transmettre les demandes à YouTube. Cette utilisation respecte le règlement du Chrome Web Store sur les données utilisateur, y compris les exigences d'utilisation limitée (*Limited Use*). Rien n'est vendu, ni utilisé à d'autres fins.

## Autorisations demandées

| Autorisation | Utilité |
| --- | --- |
| Accès à `www.youtube.com` | Afficher les boutons et transmettre les demandes à YouTube |
| Accès à `music.youtube.com`, facultatif | Afficher le bouton du lecteur et lancer la commande d'enregistrement de YouTube Music. Demandé seulement par « Activer sur YouTube Music », rendu par « Désactiver », dans les options de l'extension |
| `contextMenus` | Ajouter les entrées au menu du clic droit |
| `scripting` | Transmettre un clic droit à un onglet YouTube et afficher la confirmation, demander à cet onglet le nom des playlists pour les réglages |
| `activeTab` | Afficher la confirmation dans la page où le clic droit a eu lieu, seulement après ce clic |
| `storage` | Retenir la playlist par défaut |

Question ou problème : [tickets du projet](https://github.com/venaciteam/tamia/issues).

---

## English

**Nothing is sent to the author of the extension or to any third party: requests only go to YouTube.** There is no server, no account specific to the extension, no analytics and no advertising.

- **What it sees**: the ID of the video being displayed or hovered on YouTube, and whether it is already in Watch later or in the default playlist. YouTube's answer contains the names of the account's playlists: they are used for this check and for the settings page, and stay in memory only while the page is open.
- **On YouTube Music**, only if access is granted in the settings: the ID of the current track, when the button is used, to ask YouTube Music to save it.
- **What it uses on the spot**: mouse position and clicks in the YouTube page, to place the buttons on the hovered thumbnail. Neither recorded nor sent.
- **What it sends**: only requests to YouTube and YouTube Music (add a video, remove it, check whether it is in the list, read playlist names, open the playlist window). They are sent by the YouTube page itself, using the session already open. Nothing goes to any other site.
- **What it does not read**: cookies, passwords, browsing history.
- **What it keeps**: the name and ID of the default playlist, if one is chosen in the settings. This choice is stored in Chrome; if Chrome sync is on, Chrome copies it to the other devices signed in to the same Google account. Choosing “None” or removing the extension erases it. A flag is also set in the open tab when the green notice has been closed, erased with the tab.

Under the Chrome Web Store policies, the extension handles website content: video links and IDs, only to show its buttons and pass requests to YouTube. This use complies with the Chrome Web Store User Data Policy, including the Limited Use requirements. Nothing is sold or used for any other purpose.

| Permission | Purpose |
| --- | --- |
| Access to `www.youtube.com` | Show the buttons and pass requests to YouTube |
| Access to `music.youtube.com`, optional | Show the player button and run YouTube Music's own save command. Only requested by “Turn on for YouTube Music”, given back by “Turn off”, in the extension options |
| `contextMenus` | Add the right-click menu entries |
| `scripting` | Pass a right-click to a YouTube tab and show the confirmation, ask that tab for the playlist names shown in the settings |
| `activeTab` | Show the confirmation in the page where the right-click happened, only after that click |
| `storage` | Remember the default playlist |

Questions or problems: [project issues](https://github.com/venaciteam/tamia/issues).
