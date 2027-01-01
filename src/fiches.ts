/** Textes propres aux pages publiques : la question que les gens posent, une réponse courte, puis ce qu'ils demandent ensuite. */
export type Fiche = { slug: string; title: string; lead: string; faq?: [string, string][] }
export const REGLES: Record<string, Fiche> = {
  'regles-but': { slug: 'but-du-jeu', title: 'Quel est le but du jeu d’échecs ?', lead: 'Le but est de faire échec et mat : attaquer le roi adverse sans qu’il puisse s’échapper. Chaque joueur a 16 pièces et joue un coup à son tour, les Blancs en premier.', faq: [
    ['Combien y a-t-il de pièces aux échecs ?', 'Il y a 32 pièces, 16 par joueur : un roi, une dame, deux tours, deux fous, deux cavaliers et huit pions.'],
    ['Qui commence une partie d’échecs ?', 'Les Blancs commencent toujours. On tire les couleurs au sort, puis on les échange à la partie suivante.'],
    ['Comment placer l’échiquier ?', 'Chaque joueur doit avoir une case claire en bas à droite. La dame se place sur la case de sa couleur : la dame blanche sur une case claire, la noire sur une case foncée.']] },
  'regles-pion': { slug: 'pion', title: 'Comment bouge le pion aux échecs ?', lead: 'Le pion avance tout droit d’une case, ou de deux depuis sa case de départ. Il prend en diagonale, d’une case vers l’avant, et ne recule jamais.', faq: [
    ['Un pion peut-il reculer ?', 'Non. C’est la seule pièce qui ne revient jamais en arrière : chaque avance est définitive.'],
    ['Combien vaut un pion ?', 'Un point. C’est l’unité qui sert à compter la valeur des autres pièces.'],
    ['Que se passe-t-il quand un pion arrive au bout ?', 'Il se transforme tout de suite en dame, tour, fou ou cavalier, au choix. C’est la promotion.']] },
  'regles-tour': { slug: 'tour', title: 'Comment bouge la tour aux échecs ?', lead: 'La tour se déplace tout droit, en ligne ou en colonne, d’autant de cases qu’elle veut. Elle ne saute pas par-dessus les pièces.', faq: [
    ['Combien vaut une tour ?', 'Environ cinq points, donc plus qu’un fou ou un cavalier, et moins qu’une dame.'],
    ['Où placer ses tours ?', 'Sur une colonne sans pions, dite ouverte : de là, elles voient tout l’échiquier. C’est aussi pour cela qu’on roque assez tôt.']] },
  'regles-fou': { slug: 'fou', title: 'Comment bouge le fou aux échecs ?', lead: 'Le fou se déplace en diagonale, d’autant de cases qu’il veut. Il reste toute la partie sur les cases de la même couleur.', faq: [
    ['Combien vaut un fou ?', 'Environ trois points, à peu près comme un cavalier.'],
    ['Fou ou cavalier, lequel est le meilleur ?', 'Cela dépend de la position. Le fou aime les diagonales dégagées, le cavalier préfère les positions fermées. Garder ses deux fous est souvent un petit avantage.']] },
  'regles-dame': { slug: 'dame', title: 'Comment bouge la dame aux échecs ?', lead: 'La dame se déplace en ligne, en colonne et en diagonale, d’autant de cases qu’elle veut. C’est la pièce la plus forte du jeu.', faq: [
    ['Dit-on la dame ou la reine ?', 'Le nom officiel en français est la dame, notée D. Beaucoup de gens disent la reine, et tout le monde comprend.'],
    ['Combien vaut la dame ?', 'Environ neuf points, presque autant que deux tours.'],
    ['Faut-il sortir sa dame tôt ?', 'Non, en général. L’adversaire l’attaque en sortant ses pièces, et tu perds du temps à la déplacer.']] },
  'regles-cavalier': { slug: 'cavalier', title: 'Comment bouge le cavalier aux échecs ?', lead: 'Le cavalier bouge en L : deux cases tout droit, puis une sur le côté. C’est la seule pièce qui saute par-dessus les autres.', faq: [
    ['Combien de cases un cavalier peut-il atteindre ?', 'Jusqu’à huit cases au centre de l’échiquier, et seulement deux dans un coin.'],
    ['Le cavalier change-t-il de couleur de case ?', 'Oui, à chaque coup. Depuis une case claire, il arrive toujours sur une case foncée, et inversement.'],
    ['Combien vaut un cavalier ?', 'Environ trois points, à peu près comme un fou.']] },
  'regles-roi': { slug: 'roi', title: 'Comment bouge le roi aux échecs ?', lead: 'Le roi avance d’une seule case, dans toutes les directions. Il n’a jamais le droit d’aller sur une case attaquée.', faq: [
    ['Le roi peut-il prendre une pièce ?', 'Oui, si elle est juste à côté de lui et que personne ne la défend.'],
    ['Deux rois peuvent-ils se toucher ?', 'Non. Il reste toujours au moins une case entre eux, car chacun attaque les cases qui l’entourent.']] },
  'regles-defense': { slug: 'defendre-une-piece', title: 'Comment défendre une pièce aux échecs ?', lead: 'Une pièce est défendue quand une autre de son camp pourrait reprendre sur sa case. C’est ce qui empêche l’adversaire de la prendre gratuitement.', faq: [
    ['Que faire quand une pièce est attaquée ?', 'Quatre solutions : la déplacer, la défendre, prendre l’attaquant, ou bloquer sa route avec une autre pièce.'],
    ['Défendre suffit-il toujours ?', 'Non. Si un pion attaque ta dame, la défendre ne sert à rien : tu perdrais bien plus que lui. Compare toujours la valeur des pièces.']] },
  'regles-echec': { slug: 'echec', title: 'Que faire quand on est en échec ?', lead: 'Un roi en échec est un roi attaqué, et il faut y répondre tout de suite. Trois façons : bloquer la route, prendre la pièce qui attaque, ou déplacer le roi.', faq: [
    ['Faut-il dire « échec » à voix haute ?', 'Ce n’est pas obligatoire. C’est une politesse entre débutants, et en tournoi on ne le dit pas.'],
    ['Peut-on roquer quand on est en échec ?', 'Non. Il faut d’abord répondre à l’échec. Tu pourras roquer plus tard si ni le roi ni la tour n’ont bougé.']] },
  'regles-mat': { slug: 'echec-et-mat', title: 'Qu’est-ce que l’échec et mat ?', lead: 'Il y a échec et mat quand le roi est attaqué et qu’aucun coup ne peut le sauver. La partie s’arrête aussitôt : le joueur maté a perdu.', faq: [
    ['Quelle est la différence entre échec et échec et mat ?', 'En échec, le roi peut encore être sauvé. En échec et mat, plus aucun coup ne le sauve.'],
    ['Quel est le mat le plus rapide ?', 'Le mat du lion, en deux coups, quand les Blancs ouvrent eux-mêmes la route de leur roi en avançant les pions f et g.']] },
  'regles-pat': { slug: 'pat-et-nulle', title: 'Qu’est-ce que le pat aux échecs ?', lead: 'Il y a pat quand un joueur n’est pas en échec mais n’a plus aucun coup possible. La partie est nulle, même si l’autre a beaucoup plus de pièces.', faq: [
    ['Quelle est la différence entre le pat et le mat ?', 'Dans le mat, le roi est attaqué et l’on perd. Dans le pat, il n’est pas attaqué, et la partie est nulle.'],
    ['Quand une partie d’échecs est-elle nulle ?', 'En cas de pat, d’accord entre les joueurs, de triple répétition de la position, quand il ne reste plus assez de pièces pour mater, ou après 50 coups de chaque joueur sans prise ni coup de pion.']] },
  'regles-roque': { slug: 'roque', title: 'Comment faire le roque aux échecs ?', lead: 'Pour roquer, avance ton roi de deux cases vers une tour, puis pose cette tour juste de l’autre côté du roi. C’est le seul coup où deux pièces bougent.', faq: [
    ['Quelles sont les conditions pour roquer ?', 'Ni le roi ni cette tour n’ont bougé, aucune pièce ne les sépare, et le roi n’est pas en échec, ne passe pas et n’arrive pas sur une case attaquée.'],
    ['Quelle est la différence entre petit et grand roque ?', 'Le petit roque se fait du côté du roi et se note O-O. Le grand roque se fait du côté de la dame et se note O-O-O.'],
    ['Peut-on roquer si la tour est attaquée ?', 'Oui. Seules les cases du roi comptent : celle de départ, celle où il passe et celle où il arrive.']] },
  'regles-promotion': { slug: 'promotion', title: 'Comment marche la promotion du pion ?', lead: 'Un pion qui atteint la dernière rangée se transforme aussitôt en dame, tour, fou ou cavalier. Presque toujours, on choisit la dame.', faq: [
    ['Peut-on avoir deux dames ?', 'Oui, et même plus. La promotion ne dépend pas des pièces déjà perdues.'],
    ['Pourquoi choisir autre chose qu’une dame ?', 'Pour donner échec avec un cavalier, ou pour éviter un pat avec une tour. C’est rare, mais cela gagne parfois la partie.']] },
  'regles-passant': { slug: 'prise-en-passant', title: 'Comment marche la prise en passant ?', lead: 'Quand un pion adverse avance de deux cases et se pose juste à côté du tien, tu peux le prendre comme s’il n’avait avancé que d’une. Ce droit ne dure qu’un coup.', faq: [
    ['La prise en passant est-elle obligatoire ?', 'Non, c’est un choix. Mais il faut la jouer tout de suite : au coup suivant, ce n’est plus possible.'],
    ['Toutes les pièces peuvent-elles prendre en passant ?', 'Non. Seul un pion peut le faire, et seulement contre un pion qui vient d’avancer de deux cases.']] },
}
/** Leçons : adresse, titre cherché, et une phrase qui répond. */
const f = (slug: string, title: string, lead: string): Fiche => ({ slug, title, lead })
export const LECONS: Record<string, Fiche> = {
  debut: f('bien-commencer-une-partie', 'Comment bien commencer une partie d’échecs ?', 'Trois principes suffisent : prendre le centre avec un pion, sortir ses pièces, puis mettre son roi à l’abri en roquant.'),
  regards: f('ne-plus-donner-ses-pieces', 'Comment ne plus donner ses pièces ?', 'Avant chaque coup, regarde trois choses dans l’ordre : les échecs, les prises et les menaces. Cette habitude évite la plupart des grosses erreurs.'),
  compter: f('compter-les-prises', 'Comment savoir si une prise est bonne ?', 'Compte les attaquants, les défenseurs et la valeur de chaque pièce avant de prendre. Une prise qui a l’air gratuite peut coûter cher.'),
  couloir: f('mat-du-couloir', 'Le mat du couloir', 'Une tour ou une dame donne échec sur la dernière rangée, et le roi est enfermé par ses propres pions. C’est l’un des mats les plus fréquents.'),
  mats: f('mater-avec-peu-de-pieces', 'Comment mater avec peu de pièces ?', 'Quelques schémas simples permettent de finir une partie gagnée. Apprends à les reconnaître pour ne plus laisser filer la victoire.'),
  fourchette: f('fourchette', 'La fourchette aux échecs', 'Une fourchette, c’est une pièce qui en attaque deux à la fois. L’adversaire ne peut en sauver qu’une.'),
  clouage: f('clouage', 'Le clouage aux échecs', 'Une pièce est clouée quand elle ne peut pas bouger sans exposer une pièce plus importante placée derrière elle.'),
  enfilade: f('enfilade', 'L’enfilade aux échecs', 'L’enfilade est l’inverse du clouage : la pièce importante est devant. Elle doit partir, et l’on prend celle qui se trouvait derrière.'),
  decouverte: f('attaque-a-la-decouverte', 'L’attaque à la découverte', 'Une pièce se déplace et libère l’attaque d’une autre, placée derrière elle. Un seul coup crée alors deux menaces.'),
  double: f('echec-double', 'L’échec double', 'Deux pièces donnent échec en même temps. Bloquer ou prendre ne suffit plus : le roi est obligé de bouger.'),
  deviation: f('deviation', 'La déviation aux échecs', 'On force une pièce à quitter la case d’où elle défendait quelque chose d’important. Le reste tombe aussitôt.'),
  surcharge: f('piece-surchargee', 'La pièce surchargée', 'Une pièce qui défend deux choses à la fois est surchargée. Oblige-la à en protéger une, et l’autre est à toi.'),
  defenseur: f('eliminer-le-defenseur', 'Éliminer le défenseur', 'Une pièce est bien gardée ? Prends ou chasse celle qui la garde, puis sers-toi.'),
  plan: f('trouver-un-plan', 'Comment trouver un plan aux échecs ?', 'Quand il n’y a rien à prendre, cherche ta pièce la moins utile, une faiblesse à attaquer ou un pion à avancer. Un petit plan vaut mieux qu’un coup au hasard.'),
  'avant-poste': f('avant-poste', 'L’avant-poste aux échecs', 'Un avant-poste est une case avancée qu’aucun pion adverse ne peut plus attaquer. Un cavalier y devient redoutable.'),
  colonne: f('colonnes-ouvertes', 'Les tours et les colonnes ouvertes', 'Une colonne ouverte est une colonne sans pions. Place-y une tour, puis cherche à entrer dans le camp adverse.'),
  pions: f('pions-forts-pions-faibles', 'Pions forts et pions faibles', 'Un pion isolé, doublé ou arriéré se défend mal. Un pion passé, lui, peut aller jusqu’à la promotion.'),
  fou: f('bon-fou-mauvais-fou', 'Bon fou, mauvais fou', 'Un fou est mauvais quand ses propres pions lui barrent la route. Place tes pions sur l’autre couleur pour lui ouvrir les diagonales.'),
  echanger: f('gagner-avec-un-avantage', 'Comment gagner quand on a l’avantage ?', 'Avec plus de pièces que l’adversaire, échange les pièces et garde tes pions. Chaque échange rend ton avantage plus lourd.'),
  'mat-dame': f('mat-avec-la-dame', 'Comment mater avec la dame et le roi ?', 'La dame enferme le roi adverse vers un bord, puis ton roi vient l’aider à mater. Attention à toujours lui laisser une case, sinon c’est le pat.'),
  'mat-tour': f('mat-avec-une-tour', 'Comment mater avec une tour et le roi ?', 'La tour coupe l’échiquier en deux, ton roi s’approche, et l’adversaire recule rangée par rangée jusqu’au bord.'),
  opposition: f('opposition', 'L’opposition : gagner une finale de pions', 'Deux rois sont en opposition quand une seule case les sépare. Celui qui n’a pas à jouer prend l’avantage, et c’est souvent ce qui décide une finale de pions.'),
  carre: f('regle-du-carre', 'La règle du carré', 'Trace un carré entre le pion et sa case de promotion. Si le roi adverse peut y entrer, il rattrape le pion. Sinon, le pion passe.'),
  lucena: f('position-de-lucena', 'La position de Lucena : construire le pont', 'Ton pion est à une case de la promotion et ton roi est devant lui. Avec la tour, tu construis un pont qui arrête les échecs, et tu gagnes.'),
  philidor: f('position-de-philidor', 'La position de Philidor : tenir la nulle', 'Avec une tour contre une tour et un pion, garde ta tour sur la sixième rangée, puis donne des échecs par derrière dès que le pion avance.'),
}
export const OUVERTURES: Record<string, string> = { italienne: 'partie-italienne', espagnole: 'partie-espagnole', londres: 'systeme-de-londres', sicilienne: 'defense-sicilienne', francaise: 'defense-francaise', 'caro-kann': 'defense-caro-kann', 'est-indienne': 'defense-est-indienne', ecossaise: 'partie-ecossaise', viennoise: 'partie-viennoise', 'gambit-roi': 'gambit-du-roi', anglaise: 'ouverture-anglaise', catalane: 'ouverture-catalane', scandinave: 'defense-scandinave', pirc: 'defense-pirc', russe: 'defense-russe-petrov', nimzo: 'defense-nimzo-indienne', slave: 'defense-slave', hollandaise: 'defense-hollandaise' }
export const PARTIES: Record<string, string> = { opera: 'partie-de-l-opera', immortelle: 'l-immortelle', 'toujours-jeune': 'la-toujours-jeune', rubinstein: 'immortelle-de-rubinstein', siecle: 'partie-du-siecle', kasparov: 'immortelle-de-kasparov', marshall: 'pluie-d-or-marshall', lasker: 'marche-du-roi-lasker', polonaise: 'immortelle-polonaise', short: 'short-timman', reti: 'mat-de-reti', legal: 'mat-de-legal' }
