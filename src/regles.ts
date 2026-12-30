import { START, type Lesson } from './lessons'

const s = (fen: string, text: string, moves = '') => ({ fen, text, moves: moves ? moves.split(' ') : [] })
/** Les règles, à jouer soi-même. `piece` illustre la leçon. */
export const RULES: (Lesson & { piece: string })[] = [
  { id: 'regles-but', piece: 'wK', title: 'Le but du jeu', steps: [
    s(START, 'Deux armées de 16 pièces. Les Blancs commencent, puis chacun joue un coup à son tour. Une pièce par case, et on prend une pièce adverse en venant sur sa case.'),
    s('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'Le but : attaquer le roi adverse sans qu’il puisse s’échapper. C’est l’échec et mat. On ne prend jamais le roi, la partie s’arrête juste avant.'),
  ] },
  { id: 'regles-pion', piece: 'wP', title: 'Le pion', steps: [
    s('4k3/8/8/8/8/8/4P3/4K3 w - - 0 1', 'Le pion avance tout droit, d’une case. Depuis sa case de départ, il peut avancer de deux. Touche le pion pour voir ses coups, puis avance-le de deux cases.', 'e4'),
    s('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'Il ne prend pas comme il avance : il prend en diagonale, d’une case vers l’avant. Prends le pion noir.', 'exd5'),
    s('4k3/8/8/4p3/4P3/3P4/8/4K3 w - - 0 1', 'Un pion bloqué par une pièce devant lui ne peut plus avancer. Le pion e4 est coincé. Avance l’autre.', 'd4'),
  ] },
  { id: 'regles-tour', piece: 'wR', title: 'La tour', steps: [
    s('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'La tour va tout droit, en ligne ou en colonne, d’autant de cases qu’elle veut. Monte-la tout en haut : tu donnes échec au roi.', 'Ra8+'),
    s('4k3/8/8/p6n/8/8/8/R3K3 w - - 0 1', 'Elle ne saute pas par-dessus les pièces. Prends le pion noir.', 'Rxa5'),
  ] },
  { id: 'regles-fou', piece: 'wB', title: 'Le fou', steps: [
    s('4k3/8/8/7p/8/8/4B3/4K3 w - - 0 1', 'Le fou va en diagonale, d’autant de cases qu’il veut. Il reste donc toujours sur la même couleur. Prends le pion.', 'Bxh5+'),
    s('4k3/1p6/8/8/8/5B2/8/4K3 w - - 0 1', 'Encore une fois, de l’autre côté.', 'Bxb7'),
  ] },
  { id: 'regles-dame', piece: 'wQ', title: 'La dame', steps: [
    s('6k1/8/8/3p4/8/8/8/3QK3 w - - 0 1', 'La dame est la pièce la plus forte : elle bouge comme la tour et comme le fou réunis. Prends le pion.', 'Qxd5+'),
    s('6k1/8/7n/8/8/8/3Q4/4K3 w - - 0 1', 'Maintenant en diagonale : prends le cavalier.', 'Qxh6'),
  ] },
  { id: 'regles-cavalier', piece: 'wN', title: 'Le cavalier', steps: [
    s('4k3/8/8/8/8/8/8/1N2K3 w - - 0 1', 'Le cavalier bouge en L : deux cases tout droit, puis une sur le côté. Amène-le en c3.', 'Nc3'),
    s('4k3/8/8/8/8/2p5/8/1N2K3 w - - 0 1', 'Il prend la pièce qui se trouve sur sa case d’arrivée. Prends le pion.', 'Nxc3'),
    s('4k3/8/8/8/2p5/PPP5/PNP5/4K3 w - - 0 1', 'C’est la seule pièce qui saute par-dessus les autres. Prends le pion avec ton cavalier.', 'Nxc4'),
  ] },
  { id: 'regles-roi', piece: 'bK', title: 'Le roi', steps: [
    s('7k/8/8/8/8/8/3p4/4K3 w - - 0 1', 'Le roi avance d’une seule case, dans toutes les directions. Prends le pion.', 'Kxd2'),
    s('7k/8/8/8/8/3r4/3p4/4K3 w - - 0 1', 'Il n’a jamais le droit d’aller sur une case attaquée. Ici, la tour défend le pion : tu ne peux pas le prendre. Va en e2, d’où tu attaques la tour.', 'Ke2'),
  ] },
  { id: 'regles-defense', piece: 'bP', title: 'Défendre une pièce', steps: [
    s('4k3/8/8/8/4n3/3P4/8/4K3 b - - 0 1', 'Une pièce est défendue quand une autre de son camp pourrait reprendre sur sa case. Tu as les Noirs : le pion d3 attaque ton cavalier, que personne ne défend. Mets-le à l’abri en c5.', 'Nc5'),
    s('4k3/8/8/3b4/4p3/3K4/8/8 w - - 0 1', 'Ton roi touche le pion e4. Peut-il le prendre ? Non : le fou d5 le défend, et ton roi arriverait sur une case attaquée. C’est interdit. Attaque plutôt le défenseur : va en d4.', 'Kd4'),
    s('4k3/8/8/8/4p3/3K4/8/8 w - - 0 1', 'Même position, sans le fou. Plus personne ne défend le pion : cette fois, prends-le.', 'Kxe4'),
    s('6k1/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'C’est aussi ce qui permet de mater de tout près. La dame donne échec, juste à côté du roi noir. Il ne peut pas la prendre : le roi blanc la défend. Le roi file donc en h8.', 'Kh8'),
  ] },
  { id: 'regles-echec', piece: 'wR', title: 'L’échec', steps: [
    s('4r1k1/8/8/8/8/8/3P1P2/R3KB2 w - - 0 1', 'Ton roi est attaqué : c’est l’échec, et tu dois y répondre. Première façon : bloquer la route. Place ton fou devant ton roi.', 'Be2'),
    s('6k1/8/8/8/8/8/4r3/R3KB2 w - - 0 1', 'Deuxième façon : prendre la pièce qui attaque. Fais-le avec ton fou.', 'Bxe2'),
    s('4r1k1/8/8/8/8/8/3P1P2/3RKR2 w - - 0 1', 'Troisième façon : déplacer le roi. Mais ici, tout est occupé ou attaqué autour de lui, et rien ne peut bloquer : c’est échec et mat.'),
  ] },
  { id: 'regles-mat', piece: 'bK', title: 'L’échec et mat', steps: [
    s('6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1', 'Le roi noir est enfermé derrière ses pions. Donne échec sur la dernière rangée : il n’aura aucune issue.', 'Ra8#'),
    s('6k1/8/5KQ1/8/8/8/8/8 b - - 0 1', 'Les Noirs sont en échec. Le roi ne peut pas prendre la dame, car ton roi la protège. Où peut-il aller ?', 'Kh8'),
    s('7k/8/5KQ1/8/8/8/8/8 w - - 0 1', 'À toi de finir. Pose la dame juste devant le roi, protégée par le tien.', 'Qg7#'),
  ] },
  { id: 'regles-pat', piece: 'wK', title: 'Le pat et la nulle', steps: [
    s('7k/8/5KQ1/8/8/8/8/8 b - - 0 1', 'C’est aux Noirs de jouer. Leur roi n’est pas en échec, mais il n’a aucun coup : c’est le pat, et la partie est nulle. Dommage, tu gagnais !'),
    s('7k/8/8/5KQ1/8/8/8/8 w - - 0 1', 'Pour éviter le pat, vérifie toujours qu’il reste un coup à l’adversaire. Approche ton roi en f6 : le roi noir garde la case h7.', 'Kf6 Kh7 Qg7#'),
    s('7k/8/8/8/8/8/8/K7 w - - 0 1', 'La partie est nulle aussi quand il ne reste plus assez de pièces pour mater, quand la même position revient trois fois, ou quand les joueurs se mettent d’accord.'),
  ] },
  { id: 'regles-roque', piece: 'wR', title: 'Le roque', steps: [
    s('4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1', 'Le seul coup où deux pièces bougent. Le roi avance de deux cases vers la tour, et la tour passe de l’autre côté. Il est à l’abri. Roque.', 'O-O'),
    s('4k3/8/8/8/8/8/PPP5/R3K3 w Q - 0 1', 'De l’autre côté, c’est le grand roque. Le roi avance toujours de deux cases.', 'O-O-O'),
    s('4kr2/8/8/8/8/8/6PP/4K2R w K - 0 1', 'Le roque est interdit si le roi ou la tour a déjà bougé, si une pièce les sépare, ou si le roi est en échec, passe ou arrive sur une case attaquée. Ici, la tour noire attaque f1 : pas de petit roque.'),
  ] },
  { id: 'regles-promotion', piece: 'wQ', title: 'La promotion', steps: [
    s('8/4P2k/8/8/8/8/8/4K3 w - - 0 1', 'Un pion qui arrive au bout se transforme en la pièce de ton choix. Presque toujours, on prend une dame. Avance ton pion et choisis la dame.', 'e8=Q'),
  ] },
  { id: 'regles-passant', piece: 'wP', title: 'La prise en passant', steps: [
    s('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', 'La règle la plus étrange. Le pion noir vient d’avancer de deux cases et s’est posé à côté du tien. Tu peux le prendre comme s’il n’avait avancé que d’une. Prends-le en d6.', 'exd6'),
    s('4k3/8/8/3pP3/8/8/8/4K3 w - - 0 3', 'Ce droit ne dure qu’un coup. Si tu attends, la prise n’est plus possible, comme ici.'),
  ] },
]

/** Le défi : une question avec des réponses, ou un coup à trouver sur l'échiquier. */
export type Quiz = { fen: string; ask: string; why: string; move?: string; choices?: string[]; good?: number }
export const QUIZ: Quiz[] = [
  { fen: '4k3/8/8/8/3N4/8/8/4K3 w - - 0 1', ask: 'Combien de cases ce cavalier peut-il atteindre ?', choices: ['4', '6', '8'], good: 2, why: 'Au centre, un cavalier a 8 cases. Dans un coin, il n’en a plus que 2.' },
  { fen: '4k3/8/8/3p1p2/4P3/8/8/4K3 w - - 0 1', ask: 'Combien de coups ton pion peut-il jouer ?', choices: ['1', '2', '3'], good: 2, why: 'Il peut avancer d’une case, ou prendre à gauche ou à droite en diagonale.' },
  { fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', ask: 'Trouve l’échec et mat.', move: 'Rd8#', why: 'Le roi noir est enfermé par ses propres pions, et rien ne peut bloquer la tour.' },
  { fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', ask: 'Aux Noirs de jouer. Que se passe-t-il ?', choices: ['Échec et mat', 'Pat, partie nulle', 'Les Noirs peuvent jouer'], good: 1, why: 'Le roi n’est pas en échec, mais toutes ses cases sont attaquées : c’est pat.' },
  { fen: '4k3/8/8/8/8/8/3PPP2/4K2R w K - 0 1', ask: 'Mets ton roi à l’abri en un seul coup.', move: 'O-O', why: 'Le petit roque : le roi avance de deux cases vers la tour, qui passe de l’autre côté.' },
  { fen: '4k1r1/8/8/8/8/8/5P1P/4K2R w K - 0 1', ask: 'Peux-tu faire le petit roque ?', choices: ['Oui', 'Non'], good: 1, why: 'La tour noire attaque g1, la case d’arrivée du roi. Le roi ne peut jamais finir sur une case attaquée.' },
  { fen: '4k3/8/8/3Pp3/8/8/8/4K3 w - e6 0 2', ask: 'Le pion noir vient d’avancer de deux cases. Prends-le.', move: 'dxe6', why: 'C’est la prise en passant : ton pion arrive en e6, et le pion e5 disparaît.' },
  { fen: '4r1k1/8/8/8/8/8/3PBP2/3RK3 w - - 0 1', ask: 'Ton fou e2 peut-il bouger ?', choices: ['Oui', 'Non'], good: 1, why: 'S’il bouge, la tour attaque ton roi. On n’a pas le droit de mettre son propre roi en échec : le fou est cloué.' },
  { fen: '8/P6k/8/8/8/8/8/4K3 w - - 0 1', ask: 'Fais une dame.', move: 'a8=Q', why: 'Un pion qui arrive au bout se transforme. Tu peux même avoir plusieurs dames.' },
  { fen: '6k1/8/8/8/8/2n5/8/R2QK3 w - - 0 1', ask: 'Quelle pièce le cavalier noir attaque-t-il ?', choices: ['La tour', 'La dame', 'Le roi'], good: 1, why: 'De c3, il touche d1 : deux cases vers le bas, une sur le côté.' },
  { fen: '3r2k1/8/8/8/8/8/3R4/3K4 w - - 0 1', ask: 'Que vaut-il mieux compter avant de prendre une pièce ?', choices: ['Les attaquants et les défenseurs', 'Les pions restants', 'Rien, on prend toujours'], good: 0, why: 'La tour d8 n’est pas défendue : tu peux la prendre. Mais compter d’abord t’évitera bien des mauvaises surprises.' },
  { fen: '6k1/4Q3/6K1/8/8/8/8/8 w - - 0 1', ask: 'Dernière question : trouve le mat.', move: 'Qg7#', why: 'La dame est protégée par ton roi, et le roi noir n’a plus aucune case. Il y avait même d’autres mats, sur la dernière rangée.' },
]
