import { load, save } from './settings'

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
]

/** Révision espacée : chaque réussite éloigne la suivante, une erreur la ramène à demain. */
export const GAPS = [1, 3, 7, 14, 30, 60]
export type Memory = Record<string, { box: number; due: number }>
export const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)
export const memory = (): Memory => load('revisions', {})
export function review(m: Memory, key: string, clean: boolean, day: number): Memory {
  const old = m[key]
  // Réciter en avance entraîne, mais ne fait pas avancer le calendrier.
  if (old && clean && old.due > day) return m
  const box = clean ? Math.min(old ? old.box + 1 : 0, GAPS.length - 1) : 0
  return { ...m, [key]: { box, due: day + GAPS[box] } }
}
export const remember = (key: string, clean: boolean) => { const m = review(memory(), key, clean, today()); save('revisions', m); return m[key] }
export const ALL = OPENINGS.flatMap((o) => o.lines.map((line, i) => ({ key: `${o.id}/${i}`, o, line })))
export const due = () => { const m = memory(), d = today(); return ALL.filter((x) => m[x.key]?.due <= d) }
