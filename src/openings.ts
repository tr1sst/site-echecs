import { learnedToday, today } from './player'
import { load, save } from './settings'
export { today }

export type Variant = { name: string; moves: string[] }
export type Opening = { id: string; name: string; side: 'w' | 'b'; idea: string; lines: Variant[]; notes: Map<string, string> }

/** Chaque ligne : « Nom : coups », avec un commentaire entre accolades après le coup concerné. */
const opening = (id: string, name: string, side: 'w' | 'b', idea: string, text: string): Opening => {
  const notes = new Map<string, string>()
  const lines = text.trim().split('\n').map((row) => {
    const cut = row.indexOf(' : '), moves: string[] = []
    for (const [, note, move] of row.slice(cut + 3).matchAll(/\{(.*?)\}|(\S+)/g)) if (move) moves.push(move); else notes.set(moves.join(' '), note)
    return { name: row.slice(0, cut).trim(), moves }
  })
  return { id, name, side, idea, lines, notes }
}

export const OPENINGS: Opening[] = [
  opening('italienne', 'Partie italienne', 'w', 'Tu sors vite tes pièces et ton fou vise f7, le point faible des Noirs.', `
Jeu lent : e4 {Tu prends le centre et tu libères la dame et le fou.} e5 Nf3 {Tu développes une pièce en attaquant le pion e5.} Nc6 Bc4 {Le fou vise f7, que seul le roi noir défend.} Bc5 c3 {Tu prépares la poussée d4 pour prendre tout le centre.} Nf6 d3 {Tu protèges e4 tranquillement avant de passer à l’action.} d6 O-O {Ton roi est à l’abri et ta tour entre en jeu.} O-O
Deux cavaliers, version calme : e4 e5 Nf3 Nc6 Bc4 Nf6 {Les Noirs attaquent ton pion e4.} d3 {Tu le défends simplement, sans te lancer dans les complications.} Be7 O-O O-O Re1 {La tour soutient e4 et le centre.} d6
Attaque Fegatello : e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 {Deux pièces attaquent f7 en même temps.} d5 {Les Noirs coupent la diagonale de ton fou.} exd5 Nxd5 {Naturel mais risqué : Na5 est plus sûr pour les Noirs.} Nxf7 {Tu donnes ton cavalier pour sortir le roi noir.} Kxf7 Qf3+ {Échec, et la dame attaque aussi le cavalier d5.} Ke6 Nc3 {Tu ajoutes un attaquant sur le cavalier d5, qui est cloué.}
Gambit Evans : e4 e5 Nf3 Nc6 Bc4 Bc5 b4 {Tu donnes un pion pour gagner du temps.} Bxb4 c3 {Tu chasses le fou et tu prépares d4.} Ba5 d4 {Voilà ce que ton pion a payé : un grand centre.} exd4 O-O {Tu gardes l’initiative au lieu de reprendre tout de suite.}`),
  opening('espagnole', 'Partie espagnole', 'w', 'Ton fou met la pression sur le cavalier qui défend e5. C’est l’une des plus vieilles ouvertures, et toujours l’une des meilleures.', `
Fermée : e4 {Tu prends le centre et tu libères la dame et le fou.} e5 Nf3 {Tu attaques le pion e5.} Nc6 Bb5 {Tu mets la pression sur le défenseur de e5.} a6 Ba4 {Tu gardes ton fou et la pression.} Nf6 O-O {Tu laisses e4 en prise : les Noirs auront du mal à garder ce pion.} Be7 Re1 {Maintenant e4 est vraiment défendu.} b5 Bb3 d6 c3 {Tu prépares d4 et une case de repli pour le fou.} O-O h3 {Tu empêches le fou noir de venir clouer ton cavalier en g4.}
Échange : e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 {Tu abîmes les pions noirs, en échange de ta paire de fous.} dxc6 O-O {Prendre e5 ne gagnerait rien : la dame noire irait en d4.} f6 d4 {Tu ouvres le centre : en finale, ta majorité de pions à l’aile roi comptera.}
Berlinoise : e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 {Tu ouvres le centre pendant que le cavalier noir est exposé.} Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ {Le roi noir devra reprendre et ne pourra plus roquer.} Kxd8`),
  opening('gambit-dame', 'Gambit dame', 'w', 'Tu proposes le pion c4 pour éloigner le pion d5 et dominer le centre.', `
Refusé : d4 {Tu prends le centre, déjà soutenu par la dame.} d5 c4 {Tu attaques d5 par le côté.} e6 Nc3 {Une pièce de plus vise d5.} Nf6 Bg5 {Tu cloues le cavalier, l’un des défenseurs de d5.} Be7 e3 {Tu consolides et tu ouvres la route de ton autre fou.} O-O Nf3
Accepté : d4 d5 c4 dxc4 Nf3 {Rien ne presse : tu récupéreras le pion c4.} Nf6 e3 {Ton fou attaque maintenant c4.} e6 Bxc4 {Le pion est récupéré et le fou est bien placé.} c5 O-O
Échange : d4 d5 c4 e6 Nc3 Nf6 cxd5 {Tu fixes le centre pour obtenir un plan clair.} exd5 Bg5 Be7 e3 {Plus tard, tu pourras avancer b4 puis b5 contre les pions noirs.}
Contre la slave : d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 {Tu empêches b5, qui protégerait le pion c4.} Bf5 e3 e6 Bxc4 {Tu récupères ton pion avec un bon développement.}`),
  opening('londres', 'Système de Londres', 'w', 'Toujours à peu près les mêmes coups, presque quoi que jouent les Noirs. Idéal pour débuter.', `
Classique : d4 {Tu prends le centre.} d5 Bf4 {Tu sors le fou avant de fermer sa diagonale.} Nf6 e3 {Tu protèges d4 et tu libères l’autre fou.} c5 c3 {Tu construis une chaîne de pions solide.} Nc6 Nd2 e6 Ngf3 Bd6 Bg3 {Si les Noirs échangent, le pion h reprend et ouvre ta tour.}
Contre le fianchetto : d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 {Un développement simple et sûr.} d6 O-O`),
  opening('sicilienne', 'Défense sicilienne', 'b', 'Tu réponds à e4 par un pion de côté : la partie devient déséquilibrée et tu joues pour gagner.', `
Najdorf : e4 c5 {Tu contrôles d4 sans copier les Blancs.} Nf3 d6 {Tu empêches e5 et tu prépares Cf6.} d4 cxd4 {Tu échanges un pion de côté contre un pion du centre.} Nxd4 Nf6 {Tu attaques e4.} Nc3 a6 {Tu interdis la case b5 et tu prépares b5.} Be3 e5 {Tu gagnes de l’espace en chassant le cavalier.} Nb3 Be6
Dragon : e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 {Ton fou va dominer la grande diagonale.} Be3 Bg7 {Ne joue pas Cg4 ici : Fb5+ serait gênant.} f3 O-O {Ton roi est à l’abri. L’attaque se jouera sur la colonne c.}
Alapin : e4 c5 c3 {Les Blancs veulent jouer d4 et reprendre avec un pion.} Nf6 {Tu attaques e4 tout de suite.} e5 Nd5 d4 cxd4 Nf3 {Les Blancs se développent avant de reprendre.} Nc6
Fermée : e4 c5 Nc3 Nc6 {Tu surveilles d4.} g3 g6 Bg2 Bg7 {Ton fou contrôle la grande diagonale, comme celui des Blancs.} d3 d6`),
  opening('francaise', 'Défense française', 'b', 'Une position solide : tu laisses les Blancs avancer, puis tu attaques leur centre.', `
Avance : e4 e6 {Tu prépares d5.} d4 d5 {Tu attaques e4.} e5 c5 {Tu frappes la base de la chaîne de pions blanche.} c3 Nc6 {Une pièce de plus contre d4.} Nf3 Qb6 {La dame vise à la fois d4 et b2.}
Winawer : e4 e6 d4 d5 Nc3 Bb4 {Tu cloues le cavalier qui défend e4.} e5 c5 a3 Bxc3+ {Tu donnes ton fou pour abîmer les pions blancs.} bxc3 Ne7 {Le cavalier ira en f5 ou en c6.}
Tarrasch : e4 e6 d4 d5 Nd2 {Les Blancs évitent le clouage.} Nf6 e5 Nfd7 Bd3 c5 {Toujours la même idée : attaquer d4.} c3 Nc6
Échange : e4 e6 d4 d5 exd5 exd5 {Ton fou c8 est libéré, c’est une bonne nouvelle.} Nf3 Nf6 Bd3 Bd6 O-O O-O {Position égale : place tes pièces activement.}`),
  opening('caro-kann', 'Défense Caro-Kann', 'b', 'Aussi solide que la française, mais ton fou c8 peut sortir.', `
Classique : e4 c6 {Tu prépares d5.} d4 d5 {Tu attaques e4.} Nc3 dxe4 Nxe4 Bf5 {Ton fou sort en attaquant le cavalier.} Ng3 Bg6 h4 h6 {Tu gardes une case pour ton fou.} Nf3 Nd7 {Tu empêches le cavalier blanc de venir en e5.}
Avance : e4 c6 d4 d5 e5 Bf5 {Sors ton fou avant de jouer e6.} Nf3 e6 {Maintenant ta structure est solide.} Be2 Nd7
Échange : e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 {Tu attaques d4.} c3 Nf6 Bf4 Bg4 {Ton fou est actif avant que tu joues e6.}`),
  opening('est-indienne', 'Défense est-indienne', 'b', 'Contre d4 : tu laisses le centre aux Blancs, tu mets ton roi à l’abri, puis tu contre-attaques.', `
Classique : d4 Nf6 {Tu empêches e4 pour l’instant.} c4 g6 {Ton fou ira sur la grande diagonale.} Nc3 Bg7 e4 d6 {Tu arrêtes e5.} Nf3 O-O {Ton roi est à l’abri : tu peux contre-attaquer.} Be2 e5 {Tu frappes le centre.} O-O Nc6 d5 Ne7 {Ton cavalier rejoint l’aile roi, où tu avanceras f5.}
Sämisch : d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 {Les Blancs renforcent e4.} O-O Be3 e5 {Tu frappes le centre.} Nge2 c6 {Tu prépares d5.}`),
  opening('ecossaise', 'Partie écossaise', 'w', 'Tu ouvres le centre tout de suite, sans attendre. Des parties claires où tes pièces sortent vite.', `
Classique : e4 e5 Nf3 Nc6 d4 {Tu ouvres le centre dès le troisième coup.} exd4 Nxd4 {Ton cavalier est installé au centre.} Bc5 Be3 {Tu protèges le cavalier en développant une pièce.} Qf6 {La dame ajoute de la pression sur d4.} c3 {Tu soutiens encore le cavalier.} Nge7 Bc4 {Ton fou vise f7.} O-O O-O
Mieses : e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 {Tu échanges pour pouvoir avancer e5.} bxc6 e5 {Tu chasses le cavalier noir.} Qe7 {Les Noirs clouent le pion e5.} Qe2 {Tu le protèges à ton tour.} Nd5 c4 {Tu continues à chasser le cavalier.}
Gambit écossais : e4 e5 Nf3 Nc6 d4 exd4 Bc4 {Au lieu de reprendre, tu sors une pièce en visant f7.} Nf6 e5 {Tu attaques le cavalier.} d5 {La bonne réponse : contre-attaquer le fou.} Bb5 {Tu cloues le cavalier c6.} Ne4 Nxd4 {Tu récupères ton pion.} Bd7 Bxc6 bxc6 O-O`),
  opening('viennoise', 'Partie viennoise', 'w', 'Tu prépares f4 en gardant e4 bien défendu. Peu connue des débutants, donc pleine de surprises.', `
Gambit viennois : e4 e5 Nc3 {Tu protèges e4 avant d’attaquer.} Nf6 f4 {Tu attaques e5 par le côté.} d5 {La meilleure réponse : frapper au centre.} fxe5 Nxe4 Nf3 {Tu protèges e5 et tu prépares le roque.} Be7 d4 {Ton centre est solide.} O-O Bd3 {Ton fou regarde le roi noir.}
Avec le fou : e4 e5 Nc3 Nf6 Bc4 {Le fou vise f7.} Nc6 d3 {Tu protèges e4 et tu ouvres ton autre fou.} Bc5 Nf3 d6 h3 {Tu empêches le clouage en g4.}`),
  opening('gambit-roi', 'Gambit du roi', 'w', 'Tu donnes un pion pour ouvrir la colonne f et attaquer. Très offensif, et très risqué.', `
Accepté : e4 e5 f4 {Tu proposes un pion pour écarter celui du centre.} exf4 Nf3 {Indispensable : tu empêches l’échec de la dame en h4.} g5 {Les Noirs s’accrochent à leur pion.} h4 {Tu casses la chaîne de pions.} g4 Ne5 {Ton cavalier s’installe au centre et vise g4.} Nf6 Bc4 {Encore une pièce vers f7.} d5 exd5 Bd6 d4
Refusé : e4 e5 f4 Bc5 {Ce fou empêche ton petit roque.} Nf3 {Prendre e5 perdrait : la dame noire donnerait échec en h4.} d6 c3 {Tu prépares d4 pour chasser le fou.} Nf6 d4 exd4 cxd4 Bb6`),
  opening('anglaise', 'Ouverture anglaise', 'w', 'Tu contrôles le centre de loin, par le côté. Des parties calmes et stratégiques.', `
Quatre cavaliers : c4 {Tu contrôles d5 sans t’exposer.} e5 Nc3 Nf6 Nf3 Nc6 g3 {Ton fou va viser le centre depuis g2.} d5 cxd5 Nxd5 Bg2 {Ton fou met la pression sur d5.} Nb6 O-O Be7 d3
Symétrique : c4 c5 Nf3 Nf6 Nc3 Nc6 g3 {Même idée : le fou ira en g2.} g6 Bg2 Bg7 O-O O-O d4 {C’est toi qui ouvres le centre en premier.}`),
  opening('catalane', 'Ouverture catalane', 'w', 'Un gambit dame avec le fou en g2. Il surveille toute la grande diagonale.', `
Ouverte : d4 Nf6 c4 e6 g3 {Ton fou va prendre la grande diagonale.} d5 Bg2 dxc4 Nf3 {Tu récupéreras c4 plus tard, rien ne presse.} Be7 O-O O-O Qc2 {Tu attaques c4.} a6 Qxc4 {Voilà ton pion.} b5 Qc2 {Ta dame reste sur la colonne c.}
Fermée : d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O c6 Qc2 {Tu protèges c4 et tu prépares e4.} Nbd7 Nbd2 {Tu veux jouer e4.} b6 e4 {L’objectif est atteint : tu prends tout le centre.}`),
  opening('scandinave', 'Défense scandinave', 'b', 'Tu attaques e4 dès le premier coup. Peu de théorie : parfaite pour commencer avec les Noirs.', `
Dame en a5 : e4 d5 {Tu attaques e4 tout de suite.} exd5 Qxd5 Nc3 Qa5 {Ta dame est à l’abri et cloue presque le cavalier.} d4 Nf6 Nf3 c6 {Tu offres une case de repli à ta dame.} Bc4 Bf5 {Ton fou sort avant e6.} Bd2 e6
Moderne : e4 d5 exd5 Nf6 {Tu reprendras avec le cavalier plutôt qu’avec la dame.} d4 Nxd5 Nf3 g6 {Ton fou ira viser d4.} c4 Nb6 Nc3 Bg7`),
  opening('pirc', 'Défense Pirc', 'b', 'Tu laisses les Blancs prendre le centre, puis tu l’attaques avec tes pièces.', `
Classique : e4 d6 {Tu empêches e5.} d4 Nf6 {Tu attaques e4.} Nc3 g6 {Ton fou va viser d4.} Nf3 Bg7 Be2 O-O {Ton roi est à l’abri.} O-O c6 {Tu prépares b5 ou d5.}
Autrichienne : e4 d6 d4 Nf6 Nc3 g6 f4 {Les Blancs prennent beaucoup de place.} Bg7 Nf3 O-O Bd3 Nc6 {Tu augmentes la pression sur d4.} O-O Bg4 {Tu cloues un défenseur de d4.}`),
  opening('russe', 'Défense russe (Petrov)', 'b', 'Au lieu de défendre e5, tu contre-attaques e4. Très solide.', `
Classique : e4 e5 Nf3 Nf6 {Tu rends la pareille : e4 est attaqué.} Nxe5 d6 {D’abord chasser le cavalier. Prendre e4 tout de suite serait dangereux.} Nf3 Nxe4 {Maintenant tu peux reprendre.} d4 d5 {Tu soutiens ton cavalier.} Bd3 Nc6 O-O Be7
Attaque moderne : e4 e5 Nf3 Nf6 d4 Nxe4 {Tu acceptes l’ouverture du centre.} Bd3 d5 Nxe5 Nd7 {Tu échanges le cavalier blanc bien placé.} Nxd7 Bxd7 O-O Bd6`),
  opening('nimzo', 'Défense nimzo-indienne', 'b', 'Contre d4 : tu cloues le cavalier blanc pour contrôler e4. Une des défenses les plus respectées.', `
Rubinstein : d4 Nf6 {Tu empêches e4.} c4 e6 Nc3 Bb4 {Le cavalier est cloué : il ne contrôle plus vraiment e4.} e3 O-O Bd3 d5 {Tu prends ta part du centre.} Nf3 c5 {Tu attaques d4.} O-O Nc6
Classique : d4 Nf6 c4 e6 Nc3 Bb4 Qc2 {Les Blancs veulent reprendre avec la dame.} O-O a3 Bxc3+ {Tu donnes le fou, mais tu gagnes du temps.} Qxc3 b6 {Ton autre fou ira en b7 surveiller e4.} Bg5 Bb7`),
  opening('slave', 'Défense slave', 'b', 'Contre le gambit dame : tu soutiens d5 avec c6, et ton fou c8 reste libre.', `
Principale : d4 d5 c4 c6 {Tu soutiens d5 sans enfermer ton fou.} Nf3 Nf6 Nc3 dxc4 {Tu prends maintenant que b5 est possible.} a4 Bf5 {Ton fou sort : c’est tout l’intérêt de la slave.} e3 e6 Bxc4 Bb4 {Tu cloues le cavalier.}
Échange : d4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 Bf5 {Position symétrique, mais ton fou est dehors.} Nf3 e6`),
  opening('hollandaise', 'Défense hollandaise', 'b', 'Contre d4 : tu avances f5 pour contrôler e4 et attaquer le roi blanc.', `
Stonewall : d4 f5 {Tu contrôles e4 d’une façon originale.} c4 Nf6 g3 e6 Bg2 d5 {Tu construis un mur de pions.} Nf3 c6 {Le mur est complet : e4 t’appartient.} O-O Bd6 {Ton fou regarde le roi blanc.}
Leningrad : d4 f5 g3 Nf6 Bg2 g6 {Ton fou ira sur la grande diagonale.} Nf3 Bg7 O-O O-O c4 d6 {Tu prépares e5.}`),
]

/** La position qui résume une ouverture : les premiers coups communs à toutes ses variantes. */
export function portrait(o: Opening) {
  const [first, ...rest] = o.lines.map((l) => l.moves)
  let n = 0
  while (n < 6 && n < first.length && rest.every((l) => l[n] === first[n])) n++
  // Le système de Londres se reconnaît à son fou, pas à ses deux premiers pions.
  return first.slice(0, o.side === 'w' && n < 3 ? 3 : Math.max(n, 2))
}
/** Des ouvertures à la portée de chaque niveau : d'abord simples et naturelles, puis plus stratégiques. */
export const TIERS = [
  { name: 'Débutant', upto: 900, why: 'Des coups naturels et peu de pièges à retenir.', ids: ['italienne', 'londres', 'ecossaise', 'scandinave', 'francaise', 'russe'] },
  { name: 'Intermédiaire', upto: 1300, why: 'Un plan clair, et plus d’occasions d’attaquer.', ids: ['italienne', 'viennoise', 'gambit-dame', 'caro-kann', 'francaise', 'slave'] },
  { name: 'Confirmé', upto: 1700, why: 'Plus de théorie, des positions plus riches.', ids: ['espagnole', 'gambit-dame', 'gambit-roi', 'sicilienne', 'caro-kann', 'nimzo'] },
  { name: 'Expert', upto: Infinity, why: 'Des ouvertures stratégiques, jouées au plus haut niveau.', ids: ['espagnole', 'catalane', 'anglaise', 'sicilienne', 'est-indienne', 'nimzo'] },
]
export const tierOf = (elo: number) => TIERS.findIndex((x) => elo < x.upto)

/** Révision espacée : chaque réussite éloigne la suivante, une erreur la ramène à demain. */
export const GAPS = [1, 3, 7, 14, 30, 60]
export type Memory = Record<string, { box: number; due: number }>
export const memory = (): Memory => load('revisions', {})
export function review(m: Memory, key: string, clean: boolean, day: number): Memory {
  const old = m[key]
  // Réciter en avance entraîne, mais ne fait pas avancer le calendrier.
  if (old && clean && old.due > day) return m
  const box = clean ? Math.min(old ? old.box + 1 : 0, GAPS.length - 1) : 0
  return { ...m, [key]: { box, due: day + GAPS[box] } }
}
export const remember = (key: string, clean: boolean) => { if (!key.startsWith('lecon/')) learnedToday(); const m = review(memory(), key, clean, today()); save('revisions', m); return m[key] }
export const ALL = OPENINGS.flatMap((o) => o.lines.map((line, i) => ({ key: `${o.id}/${i}`, o, line })))
/** Leçons à revoir : elles reviennent comme les ouvertures, avec des exercices plus durs. */
export const again = () => { const m = memory(), d = today(); return Object.keys(m).filter((k) => k.startsWith('lecon/') && m[k].due <= d).map((k) => k.slice(6)) }
export const due = () => { const m = memory(), d = today(); return ALL.filter((x) => m[x.key]?.due <= d) }
