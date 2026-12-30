# Échecs

Site d'échecs libre, en français. Étape 4 : partie contre l’ordinateur ou à deux, barre d’évaluation, coach, indices et problèmes.

## Lancer le site chez soi

1. Installer Node.js (version « LTS ») depuis https://nodejs.org
2. Ouvrir un terminal dans ce dossier.
3. `npm install` télécharge les outils (une seule fois).
4. `npm run dev` démarre le site. Ouvrir l'adresse affichée, en général http://localhost:5173
5. `Ctrl + C` arrête le site.

`npm test` vérifie les règles. `npm run build` prépare la version à mettre en ligne dans `dist`.

## Licence

GPL-3.0 (voir `LICENSE`). Le moteur est Stockfish 19 (GPL-3.0), version stockfish.js 19.0.2 : https://github.com/nmrugg/stockfish.js
Les problèmes viennent de la base de Lichess (CC0) : https://database.lichess.org/#puzzles
Les pièces ont leurs propres licences, listées dans Paramètres, À propos.
