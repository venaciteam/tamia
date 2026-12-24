# Fiche du Chrome Web Store

À copier dans le tableau de bord du Store. Visibilité au départ : **non répertoriée**.

Captures (1280 × 800) : `images/fr/1` à `4` pour la fiche française, `images/en/1` à `4` pour l'anglaise, sans les fichiers `-brut`. Refaites par `LANGUE=fr-FR node magasin/captures.mjs` (ou `en-US`).

## Français

**Résumé** : repris du manifeste (`description` dans `_locales/fr`).

**Description** :

Ajoute les boutons « À regarder plus tard » et « Enregistrer dans une playlist » là où il en manque sur YouTube.

• Sous la vidéo : un bouton « À regarder plus tard » à côté des autres, de la même taille.
• Dans les notifications : les deux boutons, sous la miniature.
• Sur les miniatures, au survol : accueil, recherche, chaînes, Shorts, playlists, colonne de droite, fin de vidéo.
• Au clic droit sur un lien YouTube, sur n'importe quel site.

L'horloge devient une coche quand la vidéo est dans la liste. Un second clic la retire.

En option, une playlist par défaut, à choisir en cliquant sur l'icône de Tamia : le signet y enregistre la vidéo en un clic, et un bouton « … » apparaît à côté pour en choisir une autre.

En option aussi, un bouton « Enregistrer dans une playlist » dans la barre du lecteur de YouTube Music, à activer dans les réglages. Il reprend la dernière playlist choisie.

L'extension n'envoie rien ailleurs que chez YouTube et YouTube Music ; la playlist par défaut est retenue par Chrome. Aucun cookie lu, aucune publicité. Le code est public.

Projet indépendant, sans lien avec YouTube ni Google. YouTube est une marque de Google LLC. Films des captures : (CC) Blender Foundation | studio.blender.org.

## English

**Description**:

Adds “Watch later” and “Save to playlist” buttons where they are missing on YouTube.

• Below the video: a “Watch later” button next to the others, at the same size.
• In notifications: both buttons, under the thumbnail.
• On thumbnails, when hovered: home, search, channels, Shorts, playlists, sidebar, end screen.
• By right-clicking a YouTube link, on any website.

The clock turns into a check mark once the video is in the list. Click again to remove it.

Optionally, choose a default playlist by clicking the Tamia icon: the bookmark then saves the video there in one click, and a “…” button appears next to it to pick another one.

Also optional: a “Save to playlist” button in the YouTube Music player bar, turned on in the settings. It reuses the last playlist chosen.

The extension sends nothing anywhere but YouTube and YouTube Music; the default playlist is remembered by Chrome. No cookies read, no ads. The source code is public.

Independent project, not affiliated with YouTube or Google. YouTube is a trademark of Google LLC. Films in the screenshots: (CC) Blender Foundation | studio.blender.org.

## Onglet « Confidentialité » (réponses en anglais)

- **Single purpose**: Save YouTube videos and YouTube Music tracks to “Watch later” or to a playlist from anywhere they appear.
- **contextMenus**: Adds entries when right-clicking a YouTube link: add to Watch later, add to the default playlist (if one is chosen), save to playlist.
- **scripting**: Passes the right-clicked video to an open YouTube tab, and shows a short confirmation in the page where the click happened. Also asks that YouTube tab for the names of the playlists, to list them in the settings page. Adds the YouTube Music button once the person has granted access to that site.
- **storage**: Remembers the default playlist chosen in the settings page (its name and ID), nothing else.
- **activeTab**: Shows that confirmation in the current page, only after the person used the right-click entry.
- **Host permission**: www.youtube.com: shows the buttons in YouTube pages and passes requests to YouTube. music.youtube.com (optional, requested only when the person turns it on in the settings page): shows a “Save to playlist” button in the YouTube Music player bar.
- **Remote code**: No.
- **Data usage**: « Website content » (liens et identifiants des vidéos), puis les attestations. Google compte aussi ce qui est seulement lu dans la page : ne rien cocher serait inexact.
- **Privacy policy**: adresse de `CONFIDENTIALITE.md` sur GitHub.
