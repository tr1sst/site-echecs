import type { Lesson } from './lessons'

const s = (fen: string, text: string, moves = '') => ({ fen, text, moves: moves ? moves.split(' ') : [] })

/** Ordre et chapitre de toutes les leçons. */
export const CHAPTERS: { name: string; text: string; ids: string[] }[] = [
  { name: 'Les bases', text: 'Ce qui fait gagner le plus de parties au début.', ids: ['debut', 'regards', 'compter', 'couloir', 'mats'] },
  { name: 'Repérer les tactiques', text: 'Chaque leçon explique un mécanisme, puis te fait chercher dans de vraies parties.', ids: ['fourchette', 'clouage', 'enfilade', 'decouverte', 'double', 'deviation', 'surcharge', 'defenseur'] },
  { name: 'Stratégie', text: 'Quoi faire quand il n’y a rien à prendre.', ids: ['plan', 'avant-poste', 'colonne', 'pions', 'fou', 'echanger'] },
  { name: 'Finales', text: 'Transformer un avantage en victoire.', ids: ['mat-dame', 'mat-tour', 'opposition', 'carre', 'lucena', 'philidor'] },
]
/** Thème des exercices qui suivent chaque leçon. */
export const THEME: Record<string, string> = { regards: '1', compter: 'r', couloir: '1', mats: '2', fourchette: 'f', clouage: 'c', enfilade: 'e', decouverte: 'd', double: 'x', deviation: 'v', surcharge: 's', defenseur: 'r', plan: 'all', 'avant-poste': 'f', colonne: '2', pions: 'all', fou: 'c', echanger: 'r' }

export const COURSES: Lesson[] = [
  { id: 'regards', title: 'Les trois regards avant chaque coup', steps: [
    s('3r2k1/5ppp/8/8/8/8/3Q1PPP/6K1 w - - 0 1', 'Avant chaque coup, regarde dans cet ordre : tes échecs, tes prises, puis tes menaces. Ici, un seul coup fait les deux premiers à la fois.', 'Qxd8#'),
    s('4k3/pp3ppp/8/3n4/8/2N5/PP3PPP/4K3 w - - 0 1', 'Pas d’échec utile ici ? Passe aux prises. Une pièce noire n’est défendue par personne.', 'Nxd5'),
    s('3r2k1/5ppp/8/8/8/P7/1Q3PPP/6K1 w - - 0 1', 'Dernier regard, celui qu’on oublie : que veut l’adversaire ? Sa tour menace de mater en d1. Ouvre une fenêtre à ton roi en avançant ton pion h d’une case.', 'h3'),
    s('3r2k1/5ppp/8/8/8/P6P/1Q3PP1/6K1 b - - 0 1', 'C’est la routine des bons joueurs : échecs, prises, menaces, pour toi puis pour l’adversaire. Dix secondes par coup suffisent à éviter la plupart des gaffes.'),
  ] },
  { id: 'compter', title: 'Compter avant de prendre', steps: [
    s('4k3/2p5/3p4/8/8/8/3R4/3RK3 w - - 0 1', 'Tes deux tours visent le pion d6, défendu une seule fois. Tentant ? Compte : tu prends un pion, il reprend une tour, tu reprends un pion. Une tour vaut 5, deux pions valent 2. On ne prend pas.'),
    s('4k3/2p5/3r4/8/5B2/8/8/3RK3 w - - 0 1', 'Ici, la tour noire est attaquée par ton fou et ta tour. Commence toujours par la pièce la moins chère.', 'Bxd6 cxd6 Rxd6'),
    s('4k3/pp3ppp/2n5/3p4/8/2N2B2/PP3PPP/4K3 w - - 0 1', 'Le pion d5 est attaqué deux fois et n’est défendu par personne : le cavalier c6 ne le touche pas. Prends-le avec le cavalier.', 'Nxd5'),
    s('4k3/pp3ppp/2n5/3p4/8/2N2B2/PP3PPP/4K3 w - - 0 1', 'La règle : compte les attaquants, compte les défenseurs, puis compare la valeur des pièces. Dame 9, tour 5, fou et cavalier 3, pion 1.'),
  ] },
  { id: 'double', title: 'L’échec double', steps: [
    s('4k3/8/8/1q6/4N3/8/8/4R1K1 w - - 0 1', 'Ton cavalier cache ta tour. S’il part en donnant échec, deux pièces attaquent le roi en même temps. Impossible de bloquer les deux : le roi doit bouger, et ta prise suivante est gratuite.', 'Nd6+ Kd7 Nxb5'),
    s('4k3/8/8/1q6/4N3/8/8/4R1K1 w - - 0 1', 'Pourquoi c’est si fort ? Parce que l’adversaire ne peut prendre qu’une pièce à la fois. Même une pièce non défendue peut donner un échec double sans risque.'),
  ] },
  { id: 'deviation', title: 'La déviation', steps: [
    s('3qk3/5p2/8/8/8/1B6/8/3QK3 w - - 0 1', 'La dame noire n’est défendue que par son roi. Attire-le ailleurs avec un échec qu’il a envie de prendre.', 'Bxf7+ Kxf7 Qxd8'),
    s('3qk3/5p2/8/8/8/1B6/8/3QK3 w - - 0 1', 'Pour repérer une déviation, demande-toi : « qui défend cette pièce, et comment l’obliger à partir ? » Un échec ou une grosse prise suffit souvent.'),
  ] },
  { id: 'surcharge', title: 'La pièce surchargée', steps: [
    s('2r3k1/5ppp/8/8/8/2n5/2R2PPP/3R2K1 w - - 0 1', 'La tour c8 a deux missions : défendre le cavalier c3 et garder la dernière rangée. Oblige-la à choisir.', 'Rxc3 Rxc3 Rd8#'),
    s('2r3k1/5ppp/8/8/8/2n5/2R2PPP/3R2K1 w - - 0 1', 'Quand une pièce adverse fait deux choses à la fois, attaque l’une des deux. Elle ne pourra pas être partout.'),
  ] },
  { id: 'defenseur', title: 'Éliminer le défenseur', steps: [
    s('6k1/6pp/5n2/3b2B1/8/8/6PP/3R2K1 w - - 0 1', 'Ta tour vise le fou d5, mais un cavalier le défend. Prends d’abord le défenseur.', 'Bxf6 gxf6 Rxd5'),
    s('6k1/6pp/5n2/3b2B1/8/8/6PP/3R2K1 w - - 0 1', 'Quand une prise ne marche pas à cause d’un défenseur, ne l’abandonne pas trop vite : regarde si tu peux prendre, chasser ou clouer ce défenseur.'),
  ] },
  { id: 'plan', title: 'Trouver un plan', steps: [
    s('r1bq1rk1/pp3ppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 1', 'Rien à prendre, rien à craindre. Que faire ? Cherche ta pièce la moins active. Ici, c’est le fou c1, enfermé par le pion e3. Prépare-lui une sortie : b3.', 'b3 b6 Bb2'),
    s('r1bq1rk1/p4ppp/1pn1pn2/3p4/3P4/1PNBPN2/PB3PPP/R2Q1RK1 b - - 0 2', 'Un bon plan tient en une phrase : « ma pire pièce est là, elle serait mieux ici ». Une pièce améliorée à chaque coup calme, et ta position devient forte toute seule.'),
    s('r2q1rk1/pb3ppp/1pn1pn2/3p4/3P4/1PNBPN2/PB3PPP/R2Q1RK1 w - - 0 3', 'Une fois les cavaliers et les fous en place, occupe-toi des tours. La colonne c est à moitié vide : place ta tour a en c1.', 'Rc1'),
  ] },
  { id: 'avant-poste', title: 'L’avant-poste', steps: [
    s('4k3/pp3ppp/3p4/2p1p3/2P1P3/2N5/PP3PPP/4K3 w - - 0 1', 'Une case au cœur du camp adverse, qu’aucun pion noir ne pourra plus attaquer : c’est un avant-poste. Installe ton cavalier.', 'Nd5'),
    s('4k3/pp3ppp/3p4/2pNp3/2P1P3/8/PP3PPP/4K3 b - - 0 1', 'Ce cavalier est défendu par deux pions, et seule une pièce peut le chasser. Il gêne tout le camp noir. Retiens aussi l’inverse : chaque pion que tu avances abandonne des cases derrière lui.'),
  ] },
  { id: 'colonne', title: 'Les tours et les colonnes ouvertes', steps: [
    s('r5k1/pp3ppp/8/8/8/8/PP3PPP/R5K1 w - - 0 1', 'Une tour derrière ses pions ne sert à rien. Elle aime les colonnes sans pions. Prends la colonne d.', 'Rd1'),
    s('r5k1/pp3ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 1', 'Maintenant, entre dans le camp adverse. Sur la septième rangée, ta tour attaque les pions par le côté.', 'Rd7'),
    s('r5k1/pp1R1ppp/8/8/8/8/PP3PPP/6K1 b - - 0 1', 'La tour attaque b7 et gêne le roi. Le plan complet : une colonne ouverte, la septième rangée, puis les pions.'),
  ] },
  { id: 'pions', title: 'Pions forts, pions faibles', steps: [
    s('r3k3/ppp2ppp/2n5/1B6/8/8/PPP2PPP/R3K3 w - - 0 1', 'Tu peux abîmer les pions noirs : prends le cavalier, et le pion b devra reprendre.', 'Bxc6+ bxc6'),
    s('r3k3/p1p2ppp/2p5/8/8/8/PPP2PPP/R3K3 w - - 0 2', 'Regarde c7 et c6 : ce sont des pions doublés. Ils se gênent, et le pion a7 est isolé, sans voisin pour le défendre. Ces faiblesses durent toute la partie.'),
    s('6k1/5ppp/8/1P6/8/8/5PPP/6K1 w - - 0 1', 'À l’inverse, un pion passé n’a plus aucun pion adverse devant lui ni à côté. C’est une future dame : pousse-le.', 'b6 Kf8 b7 Ke7 b8=Q'),
    s('6k1/5ppp/8/1P6/8/8/5PPP/6K1 w - - 0 1', 'Avant de pousser ou d’échanger un pion, demande-toi à quoi ressemblera ta structure après. Un pion ne recule jamais.'),
  ] },
  { id: 'fou', title: 'Bon fou, mauvais fou', steps: [
    s('4k3/1b3ppp/p3p3/1p1pP3/3P4/2P2N2/PP3PPP/4K3 w - - 0 1', 'Le fou noir est coincé derrière ses propres pions, tous sur des cases de sa couleur. C’est un mauvais fou. Ton cavalier, lui, va où il veut.'),
    s('4k3/1b3ppp/p3p3/1p1pP3/3P4/2P2N2/PP3PPP/4K3 w - - 0 1', 'Dirige ton cavalier vers une case que ce fou ne pourra jamais surveiller. Va d’abord en d2 : de là, il visera b3, puis c5.', 'Nd2'),
    s('4k3/1b3ppp/p3p3/1pNpP3/3P4/2P5/PP3PPP/4K3 b - - 0 1', 'Voilà le but : en c5, il attaque le fou, a6 et e6. Règle simple : place tes pions sur la couleur opposée à celle de ton fou.'),
  ] },
  { id: 'echanger', title: 'Gagner quand on a l’avantage', steps: [
    s('3rr1k1/5pp1/7p/8/8/5N1P/3R1PP1/3R2K1 w - - 0 1', 'Tu as un cavalier de plus. Moins il reste de pièces, plus ce cavalier pèse lourd. Échange les tours.', 'Rxd8 Rxd8 Rxd8+ Kh7'),
    s('3R4/5ppk/7p/8/8/5N1P/5PP1/6K1 w - - 0 1', 'Avec une pièce d’avance, échange les pièces. Avec une pièce de moins, évite les échanges et échange plutôt les pions : sans pions, l’adversaire a plus de mal à gagner.'),
  ] },
  { id: 'mat-dame', title: 'Mater avec la dame', steps: [
    s('8/8/8/4k3/8/8/8/KQ6 w - - 0 1', 'La méthode : pose ta dame à un saut de cavalier du roi noir. Elle l’enferme sans jamais être prise. Joue-la en d3.', 'Qd3 Kf4 Qe2 Kg3 Qf1'),
    s('7k/5Q2/8/4K3/8/8/8/8 w - - 0 1', 'Le roi noir est au bord. Attention au pat : ici, il n’a déjà plus de case, et ton roi est loin. Libère-lui g8 avec ta dame, en e7.', 'Qe7 Kg8 Kf6 Kh8 Qg7#'),
    s('6k1/8/6K1/8/8/8/1Q6/8 w - - 0 1', 'Quand les deux rois sont face à face, un échec sur la dernière rangée suffit.', 'Qb8#'),
  ] },
  { id: 'mat-tour', title: 'Mater avec une tour', steps: [
    s('8/8/8/3k4/8/8/8/R3K3 w - - 0 1', 'La tour construit un mur. Coupe la route du roi noir : en a4, elle l’empêche de descendre.', 'Ra4'),
    s('4k3/8/3K4/8/8/8/8/R7 w - - 0 1', 'Ton roi doit venir l’aider. Ici, prive le roi noir de la case f8 : il n’aura plus qu’un coup, et ce sera le mauvais.', 'Rf1 Kd8 Rf8#'),
    s('3k4/8/3K4/8/8/8/8/7R w - - 0 1', 'Voici l’image à garder en tête : les rois face à face, et la tour qui donne échec par le côté.', 'Rh8#'),
  ] },
  { id: 'carre', title: 'La règle du carré', steps: [
    s('7k/8/8/P7/8/8/8/7K w - - 0 1', 'Le roi noir peut-il rattraper ton pion ? Trace un carré de a5 à d8. S’il n’y entre pas, le pion passe tout seul. Fonce.', 'a6 Kg7 a7 Kf7 a8=Q'),
    s('8/8/8/4k3/P7/8/8/7K b - - 0 1', 'Cette fois, tu défends avec les Noirs. Le carré va de a4 à e8, et ton roi est déjà sur son bord. Reste dedans : va en d6.', 'Kd6 a5 Kc7 a6 Kb8 a7+ Kxa7'),
  ] },
  { id: 'lucena', title: 'Tour et pion : construire le pont', steps: [
    s('1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', 'La finale la plus utile à connaître. Ton pion va passer, mais ton roi le bloque, et la tour noire le harcèlera d’échecs. D’abord, éloigne le roi noir.', 'Rd1+ Ke7 Rd4'),
    s('1K6/1P2k3/8/8/3R4/8/r7/8 b - - 0 2', 'Ta tour attend sur la quatrième rangée. C’est elle, le pont : elle viendra bloquer les échecs.'),
    s('1K6/1P2k3/8/8/3R4/8/8/r7 w - - 0 3', 'Sors ton roi, avance vers ta tour, puis pose-la entre les deux.', 'Kc7 Rc1+ Kb6 Rb1+ Kc6 Rc1+ Kb5 Rb1+ Rb4'),
  ] },
  { id: 'philidor', title: 'Tour et pion : tenir la nulle', steps: [
    s('4k3/7R/8/3KP3/8/r7/8/8 b - - 0 1', 'Tu as les Noirs et un pion de moins. La défense : ta tour garde la sixième rangée, et le roi blanc ne peut plus avancer.', 'Ra6 e6 Ra1'),
    s('4k3/7R/3KP3/8/8/8/8/r7 b - - 0 3', 'Le pion a avancé : le roi blanc n’a plus d’abri devant lui. Donne échec par derrière.', 'Rd1+'),
    s('4k3/7R/3KP3/8/8/8/8/3r4 w - - 0 4', 'Le roi blanc n’échappera pas aux échecs sans abandonner son pion. Partie nulle. À retenir : sixième rangée, puis échecs de loin.'),
  ] },
]

/** Finales à jouer pour de vrai contre Stockfish. */
export type Drill = { id: string; name: string; fen: string; goal: 'mat' | 'nulle'; tip: string; /** Le pourquoi, pour l'IA. */ why: string }
export const DRILLS: Drill[] = [
  { id: 'deux-tours', name: 'Mat avec deux tours', fen: '4k3/8/8/8/8/8/8/R3K2R w - - 0 1', goal: 'mat', tip: 'L’escalier : une tour garde une rangée, l’autre donne échec sur la suivante. Si le roi approche, éloigne la tour de l’autre côté.', why: 'La tour qui garde une rangée empêche le roi de revenir ; l’autre lui donne échec sur la rangée d’à côté, donc il doit reculer d’une rangée. On répète jusqu’au bord, où il n’a plus de rangée pour reculer : c’est mat. Le roi blanc n’a pas besoin d’aider.' },
  { id: 'dame', name: 'Mat avec la dame', fen: '4k3/8/8/8/8/8/8/3QK3 w - - 0 1', goal: 'mat', tip: 'Suis le roi à un saut de cavalier, amène ton roi, et garde-lui toujours une case pour éviter le pat.', why: 'À un saut de cavalier, la dame enferme le roi noir sans pouvoir être prise, et il recule vers le bord. La dame seule ne peut pas mater : elle a besoin du roi blanc, qui la protège quand elle se colle au roi noir. Le pat arrive si le roi noir n’est pas en échec mais n’a plus aucune case.' },
  { id: 'tour', name: 'Mat avec une tour', fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', goal: 'mat', tip: 'Coupe-lui le plateau avec la tour, approche ton roi, et donne échec quand les rois se font face.', why: 'La tour coupe l’échiquier : le roi noir ne peut pas traverser sa ligne. Quand les deux rois se font face avec une case entre eux, le roi blanc garde les trois cases devant lui, donc un échec de la tour sur le côté force le roi noir à reculer. Au bord, ce même échec est mat.' },
  { id: 'pion', name: 'Roi et pion', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: 'mat', tip: 'Ton roi passe devant le pion et prend l’opposition. Le pion n’avance qu’ensuite.', why: 'L’opposition, c’est quand les deux rois se font face avec une seule case entre eux : celui qui doit jouer est obligé de s’écarter. Le roi blanc est devant son pion, il gagne donc les cases qui mènent à la promotion. Si le pion avance trop tôt, le roi noir se met devant lui et la partie est nulle.' },
  { id: 'lucena', name: 'Le pont de Lucena', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', goal: 'mat', tip: 'Échec en d1, tour en d4, puis sors ton roi. La tour bloquera les échecs.', why: 'Le pion veut aller en b8, mais le roi blanc occupe cette case et doit sortir. L’échec en d1 éloigne le roi noir de la colonne c, pour que le roi blanc puisse sortir en c7. Sans préparation, la tour noire lui donnerait alors des échecs sans fin sur les colonnes b et c. La tour en d4 est prête à venir en b4 : quand le roi blanc descend en b5, elle se place entre lui et la tour noire et arrête les échecs. C’est le pont. Ensuite le pion devient dame.' },
  { id: 'fous', name: 'Mat avec deux fous', fen: '4k3/8/8/8/8/8/8/2B1KB2 w - - 0 1', goal: 'mat', tip: 'Deux fous côte à côte font un mur. Pousse le roi vers un coin avec l’aide du tien.', why: 'Un fou ne contrôle que les cases d’une couleur ; à deux, ils contrôlent deux diagonales voisines que le roi noir ne peut pas traverser. Le mat se fait dans un coin, et le roi blanc doit venir garder les dernières cases de fuite. Attention au pat quand le roi noir a peu de cases.' },
  { id: 'philidor', name: 'Tenir la nulle', fen: '4k3/7R/8/3KP3/8/r7/8/8 b - - 0 1', goal: 'nulle', tip: 'Garde la sixième rangée. Dès que le pion avance, donne des échecs par derrière. Tiens 20 coups.', why: 'La tour noire sur la sixième rangée empêche le roi blanc d’y monter pour s’abriter et menacer le mat. Quand le pion arrive sur cette rangée, le roi blanc ne peut plus se cacher devant lui : la tour noire descend alors tout en bas et donne des échecs par derrière, sans fin. La partie est nulle.' },
]

/** Ce que l'on cherche une fois l'ouverture terminée. */
export const PLANS: Record<string, { goal: string; keys: string[] }> = {
  italienne: { goal: 'Prendre le centre avec c3 et d4, tout en gardant la pression sur f7.', keys: ['Prépare d4 avec c3 et la tour en e1.', 'Fais passer ton cavalier b1 par d2 et f1 vers g3 : il rejoint l’attaque.', 'Garde ton fou en vie : s’il est attaqué, recule-le en b3.'] },
  espagnole: { goal: 'Garder la pression sur e5 longtemps, et ouvrir le centre au bon moment.', keys: ['Joue c3 puis d4 pour un grand centre.', 'Ton fou recule en c2 et vise le roi noir par la diagonale b1-h7.', 'Le cavalier b1 voyage : d2, f1, puis g3 ou e3.'] },
  'gambit-dame': { goal: 'Dominer le centre et jouer sur l’aile dame, où les Noirs sont à l’étroit.', keys: ['Place une tour en c1, sur la colonne c.', 'L’attaque de minorité : avance b4 puis b5 pour affaiblir les pions noirs.', 'Si les Noirs échangent en c4, reprends et joue e4.'] },
  londres: { goal: 'Une position solide, puis une attaque sur le roi noir avec tes pièces.', keys: ['Installe ton cavalier en e5, soutenu par le fou et le pion d4.', 'Ta dame rejoint l’attaque par f3 ou h5.', 'Si le centre est fermé, avance le pion h.'] },
  sicilienne: { goal: 'Contre-attaquer sur l’aile dame pendant que les Blancs attaquent ton roi.', keys: ['La colonne c est à toi : mets une tour en c8.', 'Avance a6 et b5 pour chasser le cavalier c3.', 'Le coup libérateur est d5 : quand il passe, tu es souvent mieux.'] },
  francaise: { goal: 'Détruire le centre blanc par les côtés.', keys: ['Attaque d4 avec c5, le cavalier en c6 et la dame en b6.', 'Attaque ensuite la tête de la chaîne avec f6.', 'Trouve une sortie à ton fou c8, par b6 et a6 par exemple.'] },
  'caro-kann': { goal: 'Une structure sans faiblesse, qui devient agréable en finale.', keys: ['Sors ton fou c8 avant de jouer e6.', 'Prépare c5 pour attaquer le centre.', 'N’aie pas peur des échanges : tes pions sont plus sains.'] },
  'est-indienne': { goal: 'Attaquer le roi blanc pendant que les Blancs jouent sur l’aile dame.', keys: ['Joue e5, puis f5 dès que le centre est fermé.', 'Ton cavalier f6 s’écarte pour laisser passer le pion f.', 'Compte les coups : c’est une course, chaque tempo compte.'] },
  ecossaise: { goal: 'Profiter du centre ouvert pour sortir tes pièces plus vite.', keys: ['Roque vite et place une tour en e1.', 'Ton pion e4 te donne de l’espace : pousse-le en e5 si le cavalier f6 est mal placé.', 'Vise la colonne d avec ta dame et une tour.'] },
  viennoise: { goal: 'Ouvrir la colonne f avec f4 et attaquer le roi.', keys: ['Joue f4 quand ton centre tient.', 'Ton fou en c4 et la tour en f1 visent f7 ensemble.', 'Le cavalier c3 saute en d5 dès que c’est possible.'] },
  'gambit-roi': { goal: 'Échanger un pion contre une attaque rapide sur f7.', keys: ['Sors tes pièces à chaque coup, ne cherche pas à reprendre le pion tout de suite.', 'La colonne f et le fou en c4 sont tes armes.', 'Mets ton roi à l’abri dès que tu peux : le tien aussi est exposé.'] },
  anglaise: { goal: 'Contrôler d5 de loin et avancer sur l’aile dame.', keys: ['Ton fou en g2 et le cavalier c3 surveillent d5.', 'Avance b4 puis b5 pour prendre de l’espace.', 'Garde d4 en réserve pour ouvrir le centre.'] },
  catalane: { goal: 'Mettre la pression sur l’aile dame grâce au fou g2.', keys: ['Récupère le pion c4 avec ta dame ou ton cavalier.', 'Joue e4 quand tes pièces sont prêtes.', 'Occupe la colonne c et vise b7.'] },
  scandinave: { goal: 'Sortir tes pièces simplement, avec une structure solide.', keys: ['Mets ta dame à l’abri, puis sors le fou c8.', 'Joue c6 et e6 : tes pions tiennent tout.', 'Attaque d4, le pion que les Blancs doivent défendre.'] },
  pirc: { goal: 'Laisser les Blancs avancer, puis casser leur centre.', keys: ['Prépare e5 ou c5 pour attaquer le centre.', 'Ton fou g7 devient très fort quand le centre s’ouvre.', 'Ne laisse pas les Blancs échanger ce fou facilement.'] },
  russe: { goal: 'Une position égale et claire, avec des pièces actives.', keys: ['Place une tour en e8 sur la colonne ouverte.', 'Soutiens ton cavalier e4 avec d5.', 'Échange quand cela te libère, puis joue la finale.'] },
  nimzo: { goal: 'Contrôler e4 et abîmer les pions blancs.', keys: ['Prends en c3 au bon moment pour doubler les pions.', 'Attaque ensuite c4, le pion faible, avec b6 et a6.', 'Bloque le centre : tes cavaliers y sont meilleurs que ses fous.'] },
  slave: { goal: 'Tenir d5 et libérer ton jeu par e5 ou c5.', keys: ['Sors ton fou en f5 ou en g4.', 'Prépare c5 pour attaquer le centre.', 'Si tu prends en c4, défends ton pion avec b5.'] },
  hollandaise: { goal: 'Contrôler e4 et attaquer sur l’aile roi.', keys: ['Installe un cavalier en e4.', 'Amène ta dame par e8 vers h5.', 'Surveille la diagonale qui mène à ton roi : f5 l’a ouverte.'] },
}
