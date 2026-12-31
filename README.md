# InCheck

Site d'échecs libre, en français. Partie contre ton double (un adversaire fabriqué avec tes parties), avec un ami ou en ligne, problèmes, ouvertures à réviser, leçons et analyse.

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

### Après une mise à jour

Quand `supabase/base.sql` ou `supabase/functions/partie/index.ts` change, recoller le premier dans **SQL Editor** (il peut être relancé sans rien effacer) et redéployer la fonction `partie`.

### Devenir administrateur

Les photos de profil ne sont visibles qu'après accord d'un administrateur. Dans **SQL Editor**, avec son propre pseudo :

```sql
update public.profiles set admin = true where pseudo = 'MonPseudo';
```

Un lien « Photos à vérifier » apparaît alors sur la page En ligne. Pour lever un bannissement : `update public.profiles set banned = false where pseudo = '…';`

## Mettre en ligne (Vercel)

1. Sur https://vercel.com, se connecter avec GitHub, puis **Add New**, **Project** et importer ce dépôt. Garder les réglages proposés, puis **Deploy**.
2. Pour le jeu en ligne : dans **Settings**, **Environment Variables**, ajouter `VITE_SUPABASE_URL` et `VITE_SUPABASE_KEY` (clé publique), puis relancer le déploiement.
3. Dans Supabase, **Authentication**, configuration des URL : mettre l'adresse donnée par Vercel, sinon les liens envoyés par e-mail ouvriront le mauvais site.
4. Avant d'ouvrir le site à d'autres : réactiver la confirmation par e-mail et configurer un service d'envoi (SMTP) dans Supabase, car l'envoi gratuit est très limité.

Chaque envoi sur `main` met le site à jour. Un projet Supabase gratuit peut être mis en pause après une période sans visite : il se relance depuis son tableau de bord.

## Licence

GPL-3.0 (voir `LICENSE`). Le moteur est Stockfish 19 (GPL-3.0), version stockfish.js 19.0.2 : https://github.com/nmrugg/stockfish.js
Les problèmes viennent de la base de Lichess (CC0) : https://database.lichess.org/#puzzles
Les pièces ont leurs propres licences, listées dans Paramètres, À propos.
