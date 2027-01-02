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
Gambit Evans : e4 e5 Nf3 Nc6 Bc4 Bc5 b4 {Tu donnes un pion pour gagner du temps.} Bxb4 c3 {Tu chasses le fou et tu prépares d4.} Ba5 d4 {Voilà ce que ton pion a payé : un grand centre.} exd4 O-O {Tu gardes l’initiative au lieu de reprendre tout de suite.}
Centre rapide : e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 {Tu pousses tout de suite, sans attendre d3.} exd4 cxd4 Bb4+ {Les Noirs gagnent un temps avec cet échec.} Bd2 {Tu pares en développant une pièce.} Bxd2+ Nbxd2 d5 {La bonne réponse : casser ton centre.} exd5 Nxd5 Qb3 {Ta dame et ton fou visent d5 et f7.}
Attaque Max Lange : e4 e5 Nf3 Nc6 Bc4 Nf6 d4 {Tu ouvres le centre à toute vitesse.} exd4 O-O {Le développement passe avant le pion.} Bc5 e5 {Tu chasses le défenseur du roi noir.} d5 exf6 dxc4 Re1+ {La tour entre en jeu avec échec.} Be6 Ng5 {Tu vises e6 et f7.}
Contre la hongroise : e4 e5 Nf3 Nc6 Bc4 Be7 {Les Noirs évitent toutes les complications, mais restent à l’étroit.} d4 {Prends l’espace qu’on te laisse.} d6 dxe5 dxe5 Qxd8+ Bxd8 Nc3 {Ta position est plus facile à jouer.} Nf6 Be3
Cavalier en d4, le piège noir : e4 e5 Nf3 Nc6 Bc4 Nd4 {Un piège : si tu prends e5, la dame noire arrive en g5.} Nxd4 {Échange simplement : tu as une bonne position.} exd4 O-O {Ton roi est à l’abri avant d’ouvrir le centre.} d6 c3 {Tu attaques le pion d4 isolé.}
Italienne moderne : e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 {Un petit centre solide, à la mode au plus haut niveau.} d6 c3 a6 a4 {Tu gagnes de la place et tu gardes une case pour ton fou.} Ba7 Re1 O-O h3 {Tu empêches le clouage en g4.}`),
  opening('espagnole', 'Partie espagnole', 'w', 'Ton fou met la pression sur le cavalier qui défend e5. C’est l’une des plus vieilles ouvertures, et toujours l’une des meilleures.', `
Fermée : e4 {Tu prends le centre et tu libères la dame et le fou.} e5 Nf3 {Tu attaques le pion e5.} Nc6 Bb5 {Tu mets la pression sur le défenseur de e5.} a6 Ba4 {Tu gardes ton fou et la pression.} Nf6 O-O {Tu laisses e4 en prise : les Noirs auront du mal à garder ce pion.} Be7 Re1 {Maintenant e4 est vraiment défendu.} b5 Bb3 d6 c3 {Tu prépares d4 et une case de repli pour le fou.} O-O h3 {Tu empêches le fou noir de venir clouer ton cavalier en g4.}
Échange : e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 {Tu abîmes les pions noirs, en échange de ta paire de fous.} dxc6 O-O {Prendre e5 ne gagnerait rien : la dame noire irait en d4.} f6 d4 {Tu ouvres le centre : en finale, ta majorité de pions à l’aile roi comptera.}
Berlinoise : e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 {Tu ouvres le centre pendant que le cavalier noir est exposé.} Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ {Le roi noir devra reprendre et ne pourra plus roquer.} Kxd8
Gambit Marshall refusé : e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O {Les Noirs préparent d5, un sacrifice de pion dangereux.} a4 {Tu l’évites en attaquant b5 tout de suite.} Bb7 d3 {Tu protèges e4 : le sacrifice n’a plus d’effet.} d6 Nbd2
Ouverte : e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 {Cette fois les Noirs prennent vraiment.} d4 {Tu ouvres le centre au lieu de courir après le pion.} b5 Bb3 d5 dxe5 {Le pion est récupéré.} Be6 c3 {Ton fou pourra reculer en c2 et viser le roi.} Bc5 Nbd2
Steinitz : e4 e5 Nf3 Nc6 Bb5 d6 {Solide, mais les Noirs se privent de place.} d4 {Prends le centre sans attendre.} Bd7 Nc3 Nf6 O-O Be7 Re1 {Ta tour protège e4 et menace de gagner e5.} exd4 Nxd4 O-O
Schliemann : e4 e5 Nf3 Nc6 Bb5 f5 {Un gambit agressif : reste calme.} d3 {La réponse la plus simple et la plus solide.} fxe4 dxe4 Nf6 O-O Bc5 Qd3 {Ta dame protège e4 et peut aller en c4.} d6 Qc4
Moderne avec d3 : e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 d3 {Tu évites des centaines de coups de théorie.} d6 c3 {Une case de repli pour le fou, et d4 en préparation.} g6 O-O Bg7 Re1 O-O Nbd2 {Le cavalier partira vers f1 puis g3.}
Arkhangelsk : e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O b5 Bb3 Bb7 {Le fou noir vise e4 depuis b7.} d3 {Tu fermes sa diagonale.} Be7 Nc3 {Ton cavalier vise b5 et d5.} d6 a4 {Tu attaques les pions avancés.}`),
  opening('gambit-dame', 'Gambit dame', 'w', 'Tu proposes le pion c4 pour éloigner le pion d5 et dominer le centre.', `
Refusé : d4 {Tu prends le centre, déjà soutenu par la dame.} d5 c4 {Tu attaques d5 par le côté.} e6 Nc3 {Une pièce de plus vise d5.} Nf6 Bg5 {Tu cloues le cavalier, l’un des défenseurs de d5.} Be7 e3 {Tu consolides et tu ouvres la route de ton autre fou.} O-O Nf3
Accepté : d4 d5 c4 dxc4 Nf3 {Rien ne presse : tu récupéreras le pion c4.} Nf6 e3 {Ton fou attaque maintenant c4.} e6 Bxc4 {Le pion est récupéré et le fou est bien placé.} c5 O-O
Échange : d4 d5 c4 e6 Nc3 Nf6 cxd5 {Tu fixes le centre pour obtenir un plan clair.} exd5 Bg5 Be7 e3 {Plus tard, tu pourras avancer b4 puis b5 contre les pions noirs.}
Contre la slave : d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 {Tu empêches b5, qui protégerait le pion c4.} Bf5 e3 e6 Bxc4 {Tu récupères ton pion avec un bon développement.}
Attaque de minorité : d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 O-O Bd3 Nbd7 Qc2 {Ta dame vise h7 avec le fou.} Re8 Nf3 Nf8 O-O c6 Rab1 {Tu prépares b4 puis b5, le plan le plus connu de cette structure.}
Contre le gambit Albin : d4 d5 c4 e5 {Les Noirs offrent un pion pour gagner de l’espace.} dxe5 d4 Nf3 {Ne joue pas e3 : Fb4+ te mettrait en difficulté.} Nc6 g3 {Ton fou va viser la grande diagonale.} Be6 Nbd2 Qd7 Bg2 {Tu as un pion de plus et un bon développement.}
Contre la Tarrasch : d4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 g3 {Ton fou va attaquer d5, qui sera isolé.} Nf6 Bg2 Be7 O-O O-O Bg5 {Tu retires un défenseur à d5.} cxd4 Nxd4
Catalane ouverte à la dame : d4 d5 c4 e6 Nf3 Nf6 g3 {Autre façon de jouer, avec le fou en g2.} dxc4 Bg2 {Tu récupéreras c4 plus tard.} a6 O-O Nc6 e3 {Tu protèges d4 avant de reprendre ton pion.}
Accepté, avec e4 : d4 d5 c4 dxc4 e4 {Tu prends tout le centre sans attendre.} e5 {La meilleure réponse noire.} Nf3 {Tu développes au lieu de prendre e5.} exd4 Bxc4 {Tes pièces sortent vite.} Nc6 O-O Be6 Bxe6 fxe6 Qb3 {Tu attaques e6 et b7 à la fois.}
Défense Ragozine : d4 d5 c4 e6 Nc3 Nf6 Nf3 Bb4 {Les Noirs clouent ton cavalier.} cxd5 exd5 Bg5 {Tu cloues à ton tour.} h6 Bh4 g5 Bg3 {Ton fou garde une belle diagonale.} Ne4 Nd2 {Tu proposes d’échanger son meilleur cavalier.}
Semi-slave, calme : d4 d5 c4 e6 Nc3 Nf6 Nf3 c6 e3 {Tu protèges c4 et tu restes solide.} Nbd7 Bd3 {Si les Noirs prennent en c4, ton fou reprend.} dxc4 Bxc4 b5 Bd3 Bb7 O-O {Tu prépares e4, le coup qui libère tout.}`),
  opening('londres', 'Système de Londres', 'w', 'Toujours à peu près les mêmes coups, presque quoi que jouent les Noirs. Idéal pour débuter.', `
Classique : d4 {Tu prends le centre.} d5 Bf4 {Tu sors le fou avant de fermer sa diagonale.} Nf6 e3 {Tu protèges d4 et tu libères l’autre fou.} c5 c3 {Tu construis une chaîne de pions solide.} Nc6 Nd2 e6 Ngf3 Bd6 Bg3 {Si les Noirs échangent, le pion h reprend et ouvre ta tour.}
Contre le fianchetto : d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 {Un développement simple et sûr.} d6 O-O
Contre la dame en b6 : d4 d5 Bf4 c5 e3 Nc6 Nf3 Nf6 Nbd2 {Tu protèges b2 par la tactique.} Qb6 dxc5 {La dame doit choisir entre c5 et b2.} Qxb2 Rb1 {Ta tour gagne un temps sur la dame.} Qc3 Bb5 {Tes pièces sortent très vite.}
Attaque avec h4 : d4 Nf6 Bf4 g6 Nc3 {Une version plus agressive.} d5 e3 Bg7 h4 {Tu vas ouvrir la colonne h contre le fianchetto.} O-O h5 {Un pion pour une attaque.} Nxh5 Rxh5 gxh5 Qxh5
Sans le cavalier en f6 : d4 d5 Bf4 e6 e3 Bd6 Bg3 {Laisse les Noirs échanger : ta colonne h s’ouvrira.} Nf6 Nf3 O-O Bd3 b6 Nbd2 Bb7 Ne5 {Le cavalier idéal du système de Londres.}
Contre c5 immédiat : d4 Nf6 Bf4 c5 e3 {Tu soutiens d4.} Qb6 Nc3 {Tu offres b2 : la dame noire s’y ferait enfermer.} cxd4 exd4 d5 Nf3 Nc6 Nb5 {Tu menaces une fourchette en c7.} e5 Nxe5
Échange des fous : d4 d5 Bf4 Nf6 e3 Bf5 Bd3 {Tu échanges le bon fou noir.} Bxd3 Qxd3 e6 Nd2 Be7 Ngf3 O-O O-O c5 c3 {Ta chaîne de pions est au complet.}
Contre l’est-indienne, plan h3 : d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 {Tu gardes une case pour ton fou en h2.} c5 c3 Nc6 O-O {Solide : tu joueras a4 ou Ca3 ensuite.}`),
  opening('sicilienne', 'Défense sicilienne', 'b', 'Tu réponds à e4 par un pion de côté : la partie devient déséquilibrée et tu joues pour gagner.', `
Najdorf : e4 c5 {Tu contrôles d4 sans copier les Blancs.} Nf3 d6 {Tu empêches e5 et tu prépares Cf6.} d4 cxd4 {Tu échanges un pion de côté contre un pion du centre.} Nxd4 Nf6 {Tu attaques e4.} Nc3 a6 {Tu interdis la case b5 et tu prépares b5.} Be3 e5 {Tu gagnes de l’espace en chassant le cavalier.} Nb3 Be6
Dragon : e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 {Ton fou va dominer la grande diagonale.} Be3 Bg7 {Ne joue pas Cg4 ici : Fb5+ serait gênant.} f3 O-O {Ton roi est à l’abri. L’attaque se jouera sur la colonne c.}
Alapin : e4 c5 c3 {Les Blancs veulent jouer d4 et reprendre avec un pion.} Nf6 {Tu attaques e4 tout de suite.} e5 Nd5 d4 cxd4 Nf3 {Les Blancs se développent avant de reprendre.} Nc6
Fermée : e4 c5 Nc3 Nc6 {Tu surveilles d4.} g3 g6 Bg2 Bg7 {Ton fou contrôle la grande diagonale, comme celui des Blancs.} d3 d6
Dragon accéléré : e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 {Tu gardes d7-d5 en un seul coup.} Nc3 Bg7 Be3 {Les Blancs protègent le cavalier d4.} Nf6 Bc4 O-O Bb3 d6 {Tu sors ton fou c8 ensuite.}
Taimanov : e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 {Ta dame contrôle e5 et la diagonale vers h2.} Be3 a6 {Tu interdis la case b5.} Bd3 Nf6 O-O Ne5 {Ton cavalier s’installe au centre.}
Kan : e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 {Souple : tu n’as encore rien montré.} Bd3 Nf6 O-O Qc7 {Ta dame surveille e5.} Qe2 d6 c4 g6 {Ton fou ira en g7.} Nc3 Bg7
Sveshnikov : e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 {Tu chasses le cavalier, au prix de la case d5.} Ndb5 d6 {Tu empêches Cd6+.} Bg5 a6 Na3 b5 {Tu gagnes de la place sur l’aile dame.} Nd5 Be7
Classique : e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 {Des pièces simples sur de bonnes cases.} Be2 e5 {Tu prends ta part du centre.} Nb3 Be7 O-O O-O Be3 Be6 {Tu prépares d5, le coup libérateur.}
Scheveningue : e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6 {Un petit centre très résistant.} Be2 Be7 O-O O-O f4 Nc6 Be3 a6 {Tu prépares b5 et la dame en c7.}
Contre Fb5 (Rossolimo) : e4 c5 Nf3 Nc6 Bb5 {Les Blancs évitent la grande théorie.} g6 {Ton fou ira sur la grande diagonale.} O-O Bg7 Re1 e5 {Tu empêches e5 et d4.} Bxc6 dxc6 {Reprends vers le centre ouvert : ton fou c8 est libéré.} d3 Qe7
Contre Fb5+ (Moscou) : e4 c5 Nf3 d6 Bb5+ Bd7 {Le plus simple : tu échanges.} Bxd7+ Qxd7 O-O Nc6 c3 Nf6 {Tu attaques e4.} Re1 e6 {Solide, sans faiblesse.} d4 cxd4 cxd4 d5
Contre le gambit Morra : e4 c5 d4 cxd4 c3 {Les Blancs offrent un pion pour attaquer.} dxc3 {Prends-le : bien joué, tu tiens.} Nxc3 Nc6 Nf3 d6 Bc4 e6 {Tu fermes la diagonale vers f7.} O-O Nf6 Qe2 Be7
Attaque Grand Prix : e4 c5 Nc3 Nc6 f4 g6 {Ton fou va répondre à l’attaque.} Nf3 Bg7 Bc4 e6 {Tu bloques le fou blanc.} f5 {Le sacrifice typique.} Nge7 {Ne prends pas : tu développes et tu gardes tout.} fxe6 dxe6`),
  opening('francaise', 'Défense française', 'b', 'Une position solide : tu laisses les Blancs avancer, puis tu attaques leur centre.', `
Avance : e4 e6 {Tu prépares d5.} d4 d5 {Tu attaques e4.} e5 c5 {Tu frappes la base de la chaîne de pions blanche.} c3 Nc6 {Une pièce de plus contre d4.} Nf3 Qb6 {La dame vise à la fois d4 et b2.}
Winawer : e4 e6 d4 d5 Nc3 Bb4 {Tu cloues le cavalier qui défend e4.} e5 c5 a3 Bxc3+ {Tu donnes ton fou pour abîmer les pions blancs.} bxc3 Ne7 {Le cavalier ira en f5 ou en c6.}
Tarrasch : e4 e6 d4 d5 Nd2 {Les Blancs évitent le clouage.} Nf6 e5 Nfd7 Bd3 c5 {Toujours la même idée : attaquer d4.} c3 Nc6
Échange : e4 e6 d4 d5 exd5 exd5 {Ton fou c8 est libéré, c’est une bonne nouvelle.} Nf3 Nf6 Bd3 Bd6 O-O O-O {Position égale : place tes pièces activement.}
Classique : e4 e6 d4 d5 Nc3 Nf6 {Tu attaques e4 une deuxième fois.} Bg5 Be7 {Tu te décloues.} e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5 {Le coup à ne jamais oublier : frapper d4.}
Classique, Steinitz : e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 {Tu attaques la base de la chaîne.} Nf3 Nc6 Be3 cxd4 Nxd4 Bc5 {Tes pièces se retrouvent contre d4.} Qd2 O-O
Rubinstein : e4 e6 d4 d5 Nc3 dxe4 {La version la plus simple à retenir.} Nxe4 Nd7 {Tu prépares Cgf6 sans abîmer tes pions.} Nf3 Ngf6 Nxf6+ Nxf6 Bd3 c5 {Tu libères ton jeu.} dxc5 Bxc5
Avance, le fou en b5 : e4 e6 d4 d5 e5 c5 c3 Qb6 {Tu mets la pression sur d4 et b2.} Nf3 Bd7 {Tu veux échanger ton mauvais fou par b5.} Be2 Bb5 {Mission accomplie : ton fou c8 a trouvé un travail.}
Tarrasch ouverte : e4 e6 d4 d5 Nd2 c5 {Tu frappes le centre sans attendre.} exd5 Qxd5 {La dame ne craint rien : le cavalier est en d2, pas en c3.} Ngf3 cxd4 Bc4 Qd6 O-O Nf6 Nb3 Nc6
Winawer, avec dame en g4 : e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Qg4 {Les Blancs visent g7.} O-O {Ton roi est mieux là qu’il n’y paraît.} Bd3 Nbc6 {Tu développes et tu prépares f5.} Nf3 f5
Attaque est-indienne : e4 e6 d3 {Les Blancs évitent le grand centre.} d5 Nd2 Nf6 Ngf3 Nc6 {Tu empêches e5 facile.} g3 dxe4 {Tu ouvres la colonne d.} dxe4 Bc5 Bg2 e5 {Tu as résolu le problème du fou c8.}`),
  opening('caro-kann', 'Défense Caro-Kann', 'b', 'Aussi solide que la française, mais ton fou c8 peut sortir.', `
Classique : e4 c6 {Tu prépares d5.} d4 d5 {Tu attaques e4.} Nc3 dxe4 Nxe4 Bf5 {Ton fou sort en attaquant le cavalier.} Ng3 Bg6 h4 h6 {Tu gardes une case pour ton fou.} Nf3 Nd7 {Tu empêches le cavalier blanc de venir en e5.}
Avance : e4 c6 d4 d5 e5 Bf5 {Sors ton fou avant de jouer e6.} Nf3 e6 {Maintenant ta structure est solide.} Be2 Nd7
Échange : e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 {Tu attaques d4.} c3 Nf6 Bf4 Bg4 {Ton fou est actif avant que tu joues e6.}
Karpov : e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 {Tu prépares Cgf6 : tes pions resteront sains.} Nf3 Ngf6 Nxf6+ Nxf6 Bc4 Bf5 {Ton fou est dehors avant e6.} O-O e6
Attaque Panov : e4 c6 d4 d5 exd5 cxd5 c4 {Les Blancs acceptent un pion isolé pour de l’activité.} Nf6 Nc3 e6 {Tu soutiens d5.} Nf3 Bb4 {Tu cloues le cavalier.} cxd5 Nxd5 Bd2 Nc6
Deux cavaliers : e4 c6 Nc3 d5 Nf3 Bg4 {Tu cloues le cavalier tout de suite.} h3 Bxf3 {Tu donnes ton fou, mais ta structure devient très solide.} Qxf3 e6 d4 Nf6 Bd3 dxe4 Nxe4 Nxe4 Qxe4 Nd7
Avance avec c5 : e4 c6 d4 d5 e5 c5 {Tu frappes d4 sans attendre.} dxc5 e6 {Tu récupéreras c5 avec le fou.} Nf3 Bxc5 Bd3 Nc6 O-O Nge7 {Ton cavalier ira en g6 ou f5.}
Avance, attaque Short et g4 : e4 c6 d4 d5 e5 Bf5 Nc3 e6 g4 {Les Blancs chassent ton fou.} Bg6 Nge2 c5 {La bonne réponse à une attaque sur le côté : le centre.} h4 h5 {Tu gardes une case pour ton fou.} Nf4 Bh7
Fantaisie : e4 c6 d4 d5 f3 {Un coup rare et piégeux.} e6 {Calme : tu soutiens d5.} Nc3 Bb4 {Tu cloues le défenseur de e4.} Bf4 Ne7 Qd3 b6 {Tu proposeras l’échange des fous en a6.}
Tartakower : e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6+ exf6 {Tes pions sont doublés, mais ton roi est très bien protégé.} c3 Bd6 Bd3 O-O Qc2 Re8+ {Ta tour prend la colonne e avec échec.} Ne2 h5 {Une idée moderne : tu gagnes de la place.}`),
  opening('est-indienne', 'Défense est-indienne', 'b', 'Contre d4 : tu laisses le centre aux Blancs, tu mets ton roi à l’abri, puis tu contre-attaques.', `
Classique : d4 Nf6 {Tu empêches e4 pour l’instant.} c4 g6 {Ton fou ira sur la grande diagonale.} Nc3 Bg7 e4 d6 {Tu arrêtes e5.} Nf3 O-O {Ton roi est à l’abri : tu peux contre-attaquer.} Be2 e5 {Tu frappes le centre.} O-O Nc6 d5 Ne7 {Ton cavalier rejoint l’aile roi, où tu avanceras f5.}
Sämisch : d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 {Les Blancs renforcent e4.} O-O Be3 e5 {Tu frappes le centre.} Nge2 c6 {Tu prépares d5.}
Mar del Plata : d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 {Tu libères le pion f.} Nd3 f5 {Ton attaque démarre.} Bd2 Nf6 f3 f4 {Tu fermes le centre de ce côté, puis g5 et h5 suivront.}
Fianchetto : d4 Nf6 c4 g6 Nf3 Bg7 g3 {Les Blancs défendent leur roi avant tout.} O-O Bg2 d6 O-O Nbd7 {Tu prépares e5.} Nc3 e5 e4 c6 {Tu gardes d5 sous contrôle.} h3 Qb6 {Ta dame met la pression sur d4 et b2.}
Quatre pions : d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 {Un centre énorme, mais fragile.} O-O Nf3 c5 {Tu l’attaques tout de suite.} d5 e6 {Encore un coup de bélier.} Be2 exd5 cxd5 Bg4 {Tu cloues un défenseur de e5.}
Échange des dames : d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 dxe5 dxe5 Qxd8 Rxd8 Bg5 Re8 {Tu protèges e5 et tu te décloues.} Nd5 Nxd5 cxd5 c6 {Tu casses le pion avancé : la position est égale.}
Averbakh : d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Be2 O-O Bg5 {Les Blancs gênent ton e5.} c5 {Tu changes de plan : l’autre côté du centre.} d5 h6 {Tu chasses le fou.} Be3 e6 Nf3 exd5 cxd5 Re8 {Ta tour vise e4.}
Petrosian : d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 d5 {Les Blancs ferment tôt.} a5 {Tu garantis une bonne case à ton cavalier en c5.} Bg5 h6 Bh4 Na6 Nd2 Qe8 {Tu te décloues et tu prépares Ch7 puis f5.}
Makogonov : d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 h3 {Les Blancs préparent g4.} O-O Be3 e5 d5 a5 {Tu réserves c5 à ton cavalier.} g4 Na6 Nge2 Nd7 {Tu surveilles c5 et f6.}
Contre le système de Londres : d4 Nf6 Nf3 g6 Bf4 Bg7 e3 O-O Be2 d6 {Tu prépares e5 malgré le fou f4.} O-O Nfd7 {L’idée : e5 passe enfin.} h3 e5 Bh2 Nc6
Contre le système Colle : d4 Nf6 Nf3 g6 e3 Bg7 Bd3 O-O O-O d6 {Même installation que d’habitude.} c3 Nbd7 {Tu prépares e5.} Nbd2 e5 e4 Re8 {Ta tour vise e4.}`),
  opening('ecossaise', 'Partie écossaise', 'w', 'Tu ouvres le centre tout de suite, sans attendre. Des parties claires où tes pièces sortent vite.', `
Classique : e4 e5 Nf3 Nc6 d4 {Tu ouvres le centre dès le troisième coup.} exd4 Nxd4 {Ton cavalier est installé au centre.} Bc5 Be3 {Tu protèges le cavalier en développant une pièce.} Qf6 {La dame ajoute de la pression sur d4.} c3 {Tu soutiens encore le cavalier.} Nge7 Bc4 {Ton fou vise f7.} O-O O-O
Mieses : e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 {Tu échanges pour pouvoir avancer e5.} bxc6 e5 {Tu chasses le cavalier noir.} Qe7 {Les Noirs clouent le pion e5.} Qe2 {Tu le protèges à ton tour.} Nd5 c4 {Tu continues à chasser le cavalier.}
Gambit écossais : e4 e5 Nf3 Nc6 d4 exd4 Bc4 {Au lieu de reprendre, tu sors une pièce en visant f7.} Nf6 e5 {Tu attaques le cavalier.} d5 {La bonne réponse : contre-attaquer le fou.} Bb5 {Tu cloues le cavalier c6.} Ne4 Nxd4 {Tu récupères ton pion.} Bd7 Bxc6 bxc6 O-O
Quatre cavaliers : e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 {Tu protèges e4 tranquillement.} Bb4 Nxc6 bxc6 Bd3 {Ton fou vise h7.} d5 exd5 cxd5 O-O O-O Bg5 {Tu cloues le cavalier : position claire et active.}
Contre la dame en h4 : e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 {Elle attaque e4, mais elle sort trop tôt.} Nc3 {Développe : le pion e4 est un appât.} Bb4 Be2 {Encore du développement.} Qxe4 Nb5 {Tu menaces c7.} Bxc3+ bxc3 Kd8 O-O
Fou en c5, variante Potter : e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Nb3 {Tu attaques le fou.} Bb6 a4 {Tu menaces d’enfermer le fou avec a5.} a6 Nc3 Nf6 Qe2 {Tu protèges e4 et tu prépares Fe3.}
Échange en c6 : e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Nxc6 {Simple et efficace.} Qf6 {Le coup noir : il menace mat en f2.} Qf3 {Tu protèges f2 et tu proposes d’échanger.} Qxf3 gxf3 bxc6 Be3 {En finale, ta position est saine.}
Gambit Göring : e4 e5 Nf3 Nc6 d4 exd4 c3 {Tu offres un pion pour l’attaque.} dxc3 Nxc3 {Toutes tes pièces vont sortir.} Bb4 Bc4 {Le fou vise f7.} d6 O-O Bxc3 bxc3 Nf6 Ba3 {Ton fou gêne le roque noir.}`),
  opening('viennoise', 'Partie viennoise', 'w', 'Tu prépares f4 en gardant e4 bien défendu. Peu connue des débutants, donc pleine de surprises.', `
Gambit viennois : e4 e5 Nc3 {Tu protèges e4 avant d’attaquer.} Nf6 f4 {Tu attaques e5 par le côté.} d5 {La meilleure réponse : frapper au centre.} fxe5 Nxe4 Nf3 {Tu protèges e5 et tu prépares le roque.} Be7 d4 {Ton centre est solide.} O-O Bd3 {Ton fou regarde le roi noir.}
Avec le fou : e4 e5 Nc3 Nf6 Bc4 {Le fou vise f7.} Nc6 d3 {Tu protèges e4 et tu ouvres ton autre fou.} Bc5 Nf3 d6 h3 {Tu empêches le clouage en g4.}
Copycat, le piège : e4 e5 Nc3 Nc6 Bc4 Bc5 Qg4 {Tu attaques g7, et la réponse naturelle est une erreur.} Qf6 {Perd : tu vas gagner du temps.} Nd5 {Tu menaces la dame et c7.} Qxf2+ Kd1 {Ton roi est à l’abri ici, les Noirs s’écroulent.}
Fianchetto : e4 e5 Nc3 Nf6 g3 {Une version calme.} d5 exd5 Nxd5 Bg2 {Ton fou domine la grande diagonale.} Nxc3 bxc3 Bd6 Nf3 O-O O-O {Tu joueras d4 ou Tb1.}
Gambit accepté : e4 e5 Nc3 Nf6 f4 exf4 {L’erreur la plus fréquente.} e5 {Le cavalier n’a plus de bonne case.} Ng8 Nf3 d6 d4 {Tu as tout le centre.} dxe5 Qe2 {Tu récupères le pion avec de l’avance.}
Contre Cc6, avec Fc4 : e4 e5 Nc3 Nc6 Bc4 Nf6 d3 {Solide : f4 viendra juste après.} Bc5 f4 {Ton plan de la Viennoise, au bon moment.} d6 Nf3 Bg4 Na4 {Tu veux échanger le fou qui t’empêche de roquer.}
Frankenstein-Dracula : e4 e5 Nc3 Nf6 Bc4 Nxe4 {Une ruse : si tu prends, d5 attaque deux pièces.} Qh5 {Tu menaces mat en f7.} Nd6 Bb3 Be7 {Les Noirs rendent le pion.} Nf3 Nc6 Nxe5`),
  opening('gambit-roi', 'Gambit du roi', 'w', 'Tu donnes un pion pour ouvrir la colonne f et attaquer. Très offensif, et très risqué.', `
Accepté : e4 e5 f4 {Tu proposes un pion pour écarter celui du centre.} exf4 Nf3 {Indispensable : tu empêches l’échec de la dame en h4.} g5 {Les Noirs s’accrochent à leur pion.} h4 {Tu casses la chaîne de pions.} g4 Ne5 {Ton cavalier s’installe au centre et vise g4.} Nf6 Bc4 {Encore une pièce vers f7.} d5 exd5 Bd6 d4
Refusé : e4 e5 f4 Bc5 {Ce fou empêche ton petit roque.} Nf3 {Prendre e5 perdrait : la dame noire donnerait échec en h4.} d6 c3 {Tu prépares d4 pour chasser le fou.} Nf6 d4 exd4 cxd4 Bb6
Gambit du fou : e4 e5 f4 exf4 Bc4 {Tu laisses l’échec en h4 : ta dame noire sera chassée.} Qh4+ Kf1 {Ton roi a perdu le roque, mais tu gagnes du temps.} d6 Nc3 Be6 Qe2 {Tu développes encore.} Nc6 Nf3
Défense Falkbeer : e4 e5 f4 d5 {Les Noirs contre-attaquent au lieu de prendre.} exd5 e4 d3 {Tu attaques tout de suite ce pion gênant.} Nf6 dxe4 Nxe4 Nf3 Bc5 Qe2 {Le cavalier e4 est cloué.}
Défense moderne : e4 e5 f4 exf4 Nf3 d5 {La réponse la plus sage.} exd5 Nf6 Bc4 {Tu gardes d5 un moment.} Nxd5 O-O Be7 Bxd5 Qxd5 Nc3 {Tu gagnes un temps sur la dame.}
Défense Fischer : e4 e5 f4 exf4 Nf3 d6 {Les Noirs empêchent Ce5 avant de jouer g5.} d4 g5 h4 {Il faut casser la chaîne tout de suite.} g4 Ng1 {Le cavalier revient : f4 reste faible.} Bh6 Nc3
Défense Cunningham : e4 e5 f4 exf4 Nf3 Be7 {Les Noirs menacent un échec en h4.} Bc4 {Développe : l’échec n’est pas grave.} Nf6 e5 Ng4 O-O {Ton roi est à l’abri.} d5 exd6 Qxd6 d4`),
  opening('anglaise', 'Ouverture anglaise', 'w', 'Tu contrôles le centre de loin, par le côté. Des parties calmes et stratégiques.', `
Quatre cavaliers : c4 {Tu contrôles d5 sans t’exposer.} e5 Nc3 Nf6 Nf3 Nc6 g3 {Ton fou va viser le centre depuis g2.} d5 cxd5 Nxd5 Bg2 {Ton fou met la pression sur d5.} Nb6 O-O Be7 d3
Symétrique : c4 c5 Nf3 Nf6 Nc3 Nc6 g3 {Même idée : le fou ira en g2.} g6 Bg2 Bg7 O-O O-O d4 {C’est toi qui ouvres le centre en premier.}
Attaque Botvinnik : c4 e5 Nc3 Nc6 g3 g6 Bg2 Bg7 e4 {Tu verrouilles d5.} d6 Nge2 Nge7 d3 O-O O-O {Tu joueras Tb1 puis b4, ou f4.} Be6 Nd5
Contre Fb4 : c4 e5 Nc3 Nf6 g3 Bb4 Bg2 O-O Nf3 {Tu attaques e5.} Re8 O-O e4 Nd4 {Ton cavalier s’installe au centre.} Nc6 Nc2 {Tu attaques aussi le fou.}
Hérisson : c4 c5 Nf3 Nf6 g3 b6 Bg2 Bb7 O-O e6 Nc3 Be7 d4 {Tu prends l’espace.} cxd4 Qxd4 {Ta dame est forte au centre.} d6 Rd1 a6 b3
Mikenas : c4 Nf6 Nc3 e6 e4 {Tu occupes le centre malgré tout.} d5 e5 {Tu chasses le cavalier.} d4 exf6 dxc3 bxc3 Qxf6 d4 {Ton centre compense tout.}
Vers le gambit dame : c4 e6 Nf3 d5 g3 Nf6 Bg2 Be7 O-O O-O b3 {Tu développes aussi l’autre fou.} c5 Bb2 {Deux fous sur de longues diagonales.} Nc6 e3 {Solide et souple.}
Sicilienne inversée, Dragon : c4 e5 g3 Nf6 Bg2 d5 cxd5 Nxd5 Nc3 {Tu attaques le cavalier.} Nb6 Nf3 Nc6 O-O Be7 a3 {Tu prépares b4.} O-O b4`),
  opening('catalane', 'Ouverture catalane', 'w', 'Un gambit dame avec le fou en g2. Il surveille toute la grande diagonale.', `
Ouverte : d4 Nf6 c4 e6 g3 {Ton fou va prendre la grande diagonale.} d5 Bg2 dxc4 Nf3 {Tu récupéreras c4 plus tard, rien ne presse.} Be7 O-O O-O Qc2 {Tu attaques c4.} a6 Qxc4 {Voilà ton pion.} b5 Qc2 {Ta dame reste sur la colonne c.}
Fermée : d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O c6 Qc2 {Tu protèges c4 et tu prépares e4.} Nbd7 Nbd2 {Tu veux jouer e4.} b6 e4 {L’objectif est atteint : tu prends tout le centre.}
Ouverte avec a4 : d4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 Be7 O-O O-O Qc2 a6 a4 {Tu empêches b5.} Bd7 Qxc4 Bc6 {Le fou noir s’oppose au tien.} Bg5 {Tu veux échanger le cavalier, puis avancer e4.}
Avec l’échec en b4 : d4 Nf6 c4 e6 g3 Bb4+ Bd2 {Tu développes une pièce.} Be7 {Le fou recule : ton fou d2 est un peu mal placé.} Bg2 d5 Nf3 O-O O-O c6 Qc2 {Tu protèges c4.}
Contre Cc6 : d4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 Nc6 {Les Noirs gardent le pion un moment.} Qa4 {Tu cloues le cavalier et tu attaques c4.} Bb4+ Bd2 Nd5 Bxb4 Nxb4 O-O {Tu reprends c4 au bon moment.}
Contre c5 : d4 Nf6 c4 e6 g3 c5 d5 {Tu prends de l’espace.} exd5 cxd5 d6 Nc3 g6 Bg2 Bg7 Nf3 O-O O-O {Une Benoni où ton roi est très solide.}
Ouverte, c5 rapide : d4 Nf6 c4 e6 g3 d5 Bg2 dxc4 Nf3 c5 O-O {Ton roi d’abord.} Nc6 Qa4 {Tu vises c4 et le cavalier.} cxd4 Nxd4 {Ton fou g2 devient terrible.} Qxd4 Bxc6+ Bd7 Rd1`),
  opening('scandinave', 'Défense scandinave', 'b', 'Tu attaques e4 dès le premier coup. Peu de théorie : parfaite pour commencer avec les Noirs.', `
Dame en a5 : e4 d5 {Tu attaques e4 tout de suite.} exd5 Qxd5 Nc3 Qa5 {Ta dame est à l’abri et cloue presque le cavalier.} d4 Nf6 Nf3 c6 {Tu offres une case de repli à ta dame.} Bc4 Bf5 {Ton fou sort avant e6.} Bd2 e6
Moderne : e4 d5 exd5 Nf6 {Tu reprendras avec le cavalier plutôt qu’avec la dame.} d4 Nxd5 Nf3 g6 {Ton fou ira viser d4.} c4 Nb6 Nc3 Bg7
Dame en d6 : e4 d5 exd5 Qxd5 Nc3 Qd6 {Ta dame surveille le centre.} d4 Nf6 Nf3 c6 {Une case de repli, et b5 sous contrôle.} g3 Bg4 Bg2 e6 O-O Be7
Dame en d8 : e4 d5 exd5 Qxd5 Nc3 Qd8 {Le plus simple : ta dame ne sera plus chassée.} d4 Nf6 Nf3 Bg4 {Ton fou sort avant e6.} Be2 e6 O-O Be7 h3 Bh5
Gambit portugais : e4 d5 exd5 Nf6 d4 Bg4 {Tu laisses le pion pour sortir tes pièces.} f3 Bf5 {Ton fou a fait affaiblir le roi blanc.} c4 e6 {Le vrai sacrifice : tu ouvres les lignes.} dxe6 Nc6 {Un pion de moins, mais deux pièces déjà dehors et d4 attaqué.}
Contre c4 : e4 d5 exd5 Nf6 c4 {Les Blancs s’accrochent au pion.} c6 {Tu le rends gênant : prendre aide ton développement.} d4 cxd5 {Tu arrives dans une bonne Caro-Kann.} Nc3 e6 Nf3 Bb4
Contre l’échec en b5 : e4 d5 exd5 Nf6 Bb5+ Bd7 {Tu développes en parant.} Be2 {Le fou recule : tu as gagné un temps.} Nxd5 d4 Bf5 Nf3 e6 O-O Be7`),
  opening('pirc', 'Défense Pirc', 'b', 'Tu laisses les Blancs prendre le centre, puis tu l’attaques avec tes pièces.', `
Classique : e4 d6 {Tu empêches e5.} d4 Nf6 {Tu attaques e4.} Nc3 g6 {Ton fou va viser d4.} Nf3 Bg7 Be2 O-O {Ton roi est à l’abri.} O-O c6 {Tu prépares b5 ou d5.}
Autrichienne : e4 d6 d4 Nf6 Nc3 g6 f4 {Les Blancs prennent beaucoup de place.} Bg7 Nf3 O-O Bd3 Nc6 {Tu augmentes la pression sur d4.} O-O Bg4 {Tu cloues un défenseur de d4.}
Attaque 150 : e4 d6 d4 Nf6 Nc3 g6 Be3 {Les Blancs préparent Dd2 et Fh6.} c6 {Tu prépares b5 avant de roquer.} Qd2 b5 {Tu contre-attaques tout de suite.} Bd3 Nbd7 Nf3 Bg7 h3
Avec le fou en g5 : e4 d6 d4 Nf6 Nc3 g6 Bg5 Bg7 Qd2 h6 {Tu chasses le fou.} Bh4 g5 {Tu l’empêches de rester.} Bg3 Nh5 {Tu échanges ce fou gênant.} O-O-O Nxg3 hxg3
Fianchetto blanc : e4 d6 d4 Nf6 Nc3 g6 g3 Bg7 Bg2 O-O Nge2 e5 {Tu prends ta part du centre.} O-O exd4 Nxd4 Nc6 {Tu mets la pression sur d4.}
Classique, avec Fg4 : e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O Bg4 {Tu cloues le défenseur de d4.} Be3 Nc6 {Encore un attaquant sur d4.} Qd2 e5 {Tu obliges les Blancs à choisir.} d5 Ne7
Autrichienne, avec c5 : e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 c5 {La réponse la plus active.} dxc5 Qa5 {Tu vises e4 et c5 à la fois.} Bd3 Qxc5 Qe2 O-O Be3 Qa5`),
  opening('russe', 'Défense russe (Petrov)', 'b', 'Au lieu de défendre e5, tu contre-attaques e4. Très solide.', `
Classique : e4 e5 Nf3 Nf6 {Tu rends la pareille : e4 est attaqué.} Nxe5 d6 {D’abord chasser le cavalier. Prendre e4 tout de suite serait dangereux.} Nf3 Nxe4 {Maintenant tu peux reprendre.} d4 d5 {Tu soutiens ton cavalier.} Bd3 Nc6 O-O Be7
Attaque moderne : e4 e5 Nf3 Nf6 d4 Nxe4 {Tu acceptes l’ouverture du centre.} Bd3 d5 Nxe5 Nd7 {Tu échanges le cavalier blanc bien placé.} Nxd7 Bxd7 O-O Bd6
Trois cavaliers : e4 e5 Nf3 Nf6 Nc3 Nc6 {Tu reviens à une partie classique.} Bb5 Bb4 {Tu réponds du même coup.} O-O O-O d3 d6 Bg5 Bxc3 {Tu te prépares à te déclouer.} bxc3 Qe7
Piège du cavalier : e4 e5 Nf3 Nf6 Nxe5 d6 Nc4 {Un recul moins courant.} Nxe4 {Tu reprends ton pion.} d4 d5 {Tu soutiens le cavalier et tu attaques c4.} Ne3 Be6 Bd3 f5
Avec Cc3 et grand roque : e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Nc3 {La version moderne et agressive.} Nxc3 {Échange : tu n’as plus de problème au centre.} dxc3 Be7 Be3 O-O Qd2 Nd7 O-O-O Nf6 {Ton roi est bien défendu.}
Contre Fc4 : e4 e5 Nf3 Nf6 Bc4 {Les Blancs offrent e4.} Nxe4 Nc3 Nxc3 {Tu échanges et tu gardes ton pion.} dxc3 f6 {Tu soutiens e5.} O-O d6 Nh4 g6
Contre De2 : e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Qe2 {Les Blancs cherchent l’égalité.} Qe7 {Tu protèges ton cavalier en proposant l’échange.} d3 Nf6 Bg5 Qxe2+ Bxe2 Be7 {Une finale égale et facile à jouer.}`),
  opening('nimzo', 'Défense nimzo-indienne', 'b', 'Contre d4 : tu cloues le cavalier blanc pour contrôler e4. Une des défenses les plus respectées.', `
Rubinstein : d4 Nf6 {Tu empêches e4.} c4 e6 Nc3 Bb4 {Le cavalier est cloué : il ne contrôle plus vraiment e4.} e3 O-O Bd3 d5 {Tu prends ta part du centre.} Nf3 c5 {Tu attaques d4.} O-O Nc6
Classique : d4 Nf6 c4 e6 Nc3 Bb4 Qc2 {Les Blancs veulent reprendre avec la dame.} O-O a3 Bxc3+ {Tu donnes le fou, mais tu gagnes du temps.} Qxc3 b6 {Ton autre fou ira en b7 surveiller e4.} Bg5 Bb7
Sämisch : d4 Nf6 c4 e6 Nc3 Bb4 a3 {Les Blancs forcent l’échange.} Bxc3+ bxc3 c5 {Tu fixes ses pions doublés.} e3 b6 {Ton fou ira en a6 ou b7.} Bd3 Bb7 Nf3 O-O
Avec le fou en g5 : d4 Nf6 c4 e6 Nc3 Bb4 Bg5 h6 {Tu poses la question au fou.} Bh4 c5 {Tu frappes le centre.} d5 d6 {Tu prépares e5 pour tout fermer.} e3 Bxc3+ bxc3 e5
Avec f3 : d4 Nf6 c4 e6 Nc3 Bb4 f3 {Les Blancs veulent e4 à tout prix.} d5 {Empêche-le.} a3 Bxc3+ bxc3 c5 {Encore un coup au centre.} cxd5 Nxd5 {Ton cavalier vise c3.}
Rubinstein, avec b6 : d4 Nf6 c4 e6 Nc3 Bb4 e3 b6 {Ton fou c8 va surveiller e4.} Bd3 Bb7 Nf3 O-O O-O d5 {Solide partout.} cxd5 exd5
Classique, avec d5 : d4 Nf6 c4 e6 Nc3 Bb4 Qc2 d5 {Tu occupes le centre tout de suite.} a3 Bxc3+ Qxc3 Ne4 {Ton cavalier gagne un temps sur la dame.} Qc2 c5 {Tu ouvres le jeu : tes pièces sont en avance.}
Fianchetto : d4 Nf6 c4 e6 Nc3 Bb4 Nf3 O-O g3 d5 {Tu prends ta part du centre.} Bg2 dxc4 {Ce pion sera difficile à reprendre.} O-O Nc6 {Tu attaques d4.} a3 Be7`),
  opening('slave', 'Défense slave', 'b', 'Contre le gambit dame : tu soutiens d5 avec c6, et ton fou c8 reste libre.', `
Principale : d4 d5 c4 c6 {Tu soutiens d5 sans enfermer ton fou.} Nf3 Nf6 Nc3 dxc4 {Tu prends maintenant que b5 est possible.} a4 Bf5 {Ton fou sort : c’est tout l’intérêt de la slave.} e3 e6 Bxc4 Bb4 {Tu cloues le cavalier.}
Échange : d4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 Bf5 {Position symétrique, mais ton fou est dehors.} Nf3 e6
Tchèque, avec Ce5 : d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 Ne5 {Les Blancs veulent prendre c4 avec le cavalier.} Nbd7 {Tu proposes l’échange.} Nxc4 Qc7 {Tu prépares e5.} g3 e5 {Ton coup libérateur.} dxe5 Nxe5 Bf4
Avec e3, calme : d4 d5 c4 c6 Nf3 Nf6 e3 Bf5 {Ton fou est dehors : tout va bien.} Nc3 e6 Nh4 Bg6 {Laisse-le échanger : la colonne h s’ouvre pour toi.} Nxg6 hxg6 Bd3 Nbd7
Semi-slave, Meran : d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 {Tu prends quand le fou a déjà bougé.} Bxc4 b5 {Tu gagnes un temps sur le fou.} Bd3 Bb7 O-O a6 {Tu prépares c5.}
Avec a6 : d4 d5 c4 c6 Nf3 Nf6 Nc3 a6 {Un petit coup utile : b5 devient possible.} e3 b5 b3 Bg4 {Ton fou est actif.} Be2 e6 O-O Nbd7
Contre le fou en g5 : d4 d5 c4 c6 Nc3 Nf6 Bg5 dxc4 {Tu prends, et b5 suivra.} a4 Qa5 {Tu te décloues et tu menaces Ce4.} Bxf6 exf6 e3 Be6 {Tu gardes ton pion de plus.}
Contre la dame en c2 : d4 d5 c4 c6 Nf3 Nf6 Qc2 dxc4 Qxc4 Bf5 {Ton fou occupe la diagonale laissée par la dame.} Nc3 e6 g3 Nbd7 Bg2 Be7 O-O O-O`),
  opening('hollandaise', 'Défense hollandaise', 'b', 'Contre d4 : tu avances f5 pour contrôler e4 et attaquer le roi blanc.', `
Stonewall : d4 f5 {Tu contrôles e4 d’une façon originale.} c4 Nf6 g3 e6 Bg2 d5 {Tu construis un mur de pions.} Nf3 c6 {Le mur est complet : e4 t’appartient.} O-O Bd6 {Ton fou regarde le roi blanc.}
Leningrad : d4 f5 g3 Nf6 Bg2 g6 {Ton fou ira sur la grande diagonale.} Nf3 Bg7 O-O O-O c4 d6 {Tu prépares e5.}
Classique : d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6 {Plus souple que le mur : tu prépares e5.} Nc3 a5 {Tu empêches b4 et tu gardes b4 pour ton cavalier.} b3 Qe8 {Ta dame rejoint l’attaque par h5.}
Gambit Staunton : d4 f5 e4 {Les Blancs sacrifient un pion pour attaquer.} fxe4 Nc3 Nf6 {Développe d’abord.} Bg5 Nc6 {Tu attaques d4 au lieu de t’accrocher à e4.} d5 Ne5 Qd4 Nf7 {Tu chasses le fou et tu défends ton roi.}
Contre le fou en g5 : d4 f5 Bg5 {Les Blancs gênent Cf6.} g6 {Ton fou ira en g7.} Nc3 Bg7 e3 d6 {Tu surveilles e5.} h4 h6 Bf4 Nf6 {Tes pièces sont en place.}
Leningrad, avec De8 : d4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 Nc3 Qe8 {Tu prépares e5.} d5 a5 {Tu réserves c5 à ton cavalier.} Nd4 Na6 e4 fxe4 Nxe4 Nxe4 Bxe4
Stonewall, le fou en b7 : d4 f5 c4 Nf6 g3 e6 Bg2 d5 Nf3 c6 O-O Bd6 b3 Qe7 {Tu empêches Fa3, qui échangerait ton bon fou.} Bb2 b6 {Ton fou c8 trouve enfin sa place.} Ne5 Bb7
Contre Londres : d4 f5 Nf3 Nf6 Bf4 e6 e3 b6 {Ton fou va doubler le contrôle de e4.} Bd3 Bb7 O-O Be7 Nbd2 O-O {Tu joueras Ch5 pour échanger le fou.}`),
]

/** La position qui résume une ouverture : les premiers coups communs à toutes ses variantes. */
export function portrait(o: Opening) {
  // Les réponses aux systèmes blancs changent d'ordre dès le deuxième coup : elles ne comptent pas.
  const [first, ...rest] = o.lines.filter((l) => !/^Contre (le système|Londres)/.test(l.name)).map((l) => l.moves)
  let n = 0
  while (n < 6 && n < first.length && rest.filter((l) => l[n] === first[n]).length >= rest.length * .85) n++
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
