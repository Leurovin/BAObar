# BAObar

Boîte à outils d'animation pour formations, conçue par Vincent LEFRANT (contact@vincentlefrant.fr).

Application web installable et 100 % hors ligne pour animer une formation : minuteur, chronomètre, multi-timer, multi-chrono, équipes, tirage au sort, roue, compteur, multi-compteur, dé, multi-dés, horloge, feu tricolore, frise de séance.

## Interface

- Une barre d'outils à onglets (Temps, Groupes, Hasard, Comptage, Affichage) ouvre chaque outil dans sa propre fenêtre.
- Les fenêtres se déplacent (glisser la barre de titre), se redimensionnent (coin en bas à droite), se réduisent, s'agrandissent (ou double-clic sur la barre de titre) et se ferment.
- Le bouton « + » à droite de chaque outil ouvre une copie supplémentaire (par exemple 3 minuteurs de durées différentes) : chaque copie a ses propres réglages et son propre état, mémorisés.
- Le minuteur et le multi-timer s'affichent en numérique, en horloge (disque de couleur qui se réduit, comme un Time Timer) ou les deux. Le cadran peut représenter la durée du minuteur ou un cadran de 60 minutes, avec 5 couleurs au choix.
- « Ranger » les met en mosaïque, « Tout fermer » vide le bureau.
- Le bouton ⧉ détache un outil dans une vraie fenêtre, que tu peux poser n'importe où sur ton écran (autre écran, par-dessus d'autres applications). Fermer cette fenêtre la ramène dans BAObar. Si le navigateur la bloque, autorise les fenêtres surgissantes pour le site.
- La disposition (outils ouverts, positions, tailles) est mémorisée.
- Sur petit écran (téléphone), une seule fenêtre est affichée à la fois, en plein écran ; la barre d'outils sert à passer de l'une à l'autre.

Aucune dépendance, aucun outil de compilation : ce sont des fichiers HTML, CSS et JavaScript simples.

## Mise en ligne sur GitHub Pages

1. Crée un dépôt GitHub (par exemple `outils-formation`) et envoie-y tout le contenu de ce dossier, avec `index.html` à la racine.
2. Dans le dépôt : Settings, Pages, Source « Deploy from a branch », branche `main`, dossier `/ (root)`.
3. Au bout d'une minute, l'application est disponible à l'adresse `https://TON-COMPTE.github.io/outils-formation/`.

## Installation sur les appareils

Ouvre l'adresse une première fois avec une connexion, puis :

- Ordinateur (Chrome ou Edge) : icône d'installation dans la barre d'adresse.
- Android (Chrome) : menu, « Installer l'application ».
- iPhone ou iPad (Safari) : bouton Partager, « Sur l'écran d'accueil ».

Ensuite, tout fonctionne sans connexion.

## Mettre à jour l'application

Après une modification, mets à jour `VERSION` et `VERSION_DATE` dans `js/app.js` (format jjmmaa-hhmm, affiché dans « À propos ») et la même valeur dans la ligne `const CACHE = ...` de `sw.js`, pour que les appareils récupèrent les nouveaux fichiers. Si tu ajoutes un fichier, ajoute-le aussi à la liste `ASSETS` de `sw.js`.

## Organisation du code

- `js/core.js` : utilitaires, stockage local, son, notifications.
- `js/clocks.js` : minuteur, chronomètre, multi-timer, multi-chrono.
- `js/groups.js` : équipes, tirage au sort, roue (liste de participants partagée).
- `js/counters.js` : compteur, multi-compteur.
- `js/dice.js` : dé, multi-dés.
- `js/display.js` : horloge, feu tricolore, frise.
- `js/desk.js` : barre d'outils à onglets, gestion des fenêtres, détachement.
- `js/app.js` : son, plein écran, écran allumé, À propos, hors ligne.

Pour créer un outil : appeler `registerTool({ id, name, icon, group, desc, render(root) { ... } })` dans un fichier JS, puis le déclarer dans `index.html` et `sw.js`. Sa taille par défaut se règle dans `DEFAULT_SIZE` de `js/desk.js`.

## Données

Les réglages, listes et états (minuteurs en cours compris) sont enregistrés dans le navigateur de chaque appareil. Rien n'est envoyé sur Internet.
