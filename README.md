# Échecs

Site d'échecs libre, en français. Étape 5 : partie contre l’ordinateur, à deux ou en ligne, barre d’évaluation, coach, indices, problèmes et analyse.

## Lancer le site chez soi

1. Installer Node.js (version « LTS ») depuis https://nodejs.org
2. Ouvrir un terminal dans ce dossier.
3. `npm install` télécharge les outils (une seule fois).
4. `npm run dev` démarre le site. Ouvrir l'adresse affichée, en général http://localhost:5173
5. `Ctrl + C` arrête le site.

`npm test` vérifie les règles. `npm run build` prépare la version à mettre en ligne dans `dist`.

## Activer le jeu en ligne

Sans ces réglages, tout le reste marche et l'option « En ligne » n'apparaît pas.

1. Sur https://supabase.com, créer un projet gratuit.
2. **SQL Editor**, nouvelle requête : coller tout `supabase/base.sql`, puis **Run**.
3. **Edge Functions**, créer une fonction dans l'éditeur du site, nommée exactement `partie` : remplacer son contenu par `supabase/functions/partie/index.ts`, puis **Deploy**. Dans ses réglages, désactiver la vérification JWT automatique : la fonction vérifie elle-même le joueur.
4. **Authentication**, configuration des URL : mettre l'adresse du site (`http://localhost:5173` pour les essais).
5. Copier `.env.example` sous le nom `.env` et y mettre l'adresse du projet et la clé **publique**. Relancer `npm run dev`.

Ne jamais mettre la clé secrète (`secret` ou `service_role`) dans ce projet.

## Licence

GPL-3.0 (voir `LICENSE`). Le moteur est Stockfish 19 (GPL-3.0), version stockfish.js 19.0.2 : https://github.com/nmrugg/stockfish.js
Les problèmes viennent de la base de Lichess (CC0) : https://database.lichess.org/#puzzles
Les pièces ont leurs propres licences, listées dans Paramètres, À propos.
