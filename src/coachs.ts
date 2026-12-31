import { OPENINGS } from './openings'
import type { Taste } from './rival'
import { load } from './settings'
import type { Mood } from './Coach'

type Coach = { id: string; name: string; trait: string; hello: string; taste: Taste; plays: string[]; words: Partial<Record<Mood, string[]>> }
/** Chaque coach a son dessin, ses mots, ses ouvertures et sa façon de jouer. */
export const COACHS: Coach[] = [
  { id: 'gaston', name: 'Gaston', trait: 'Patient, il explique tout', hello: 'On avance un pas à la fois. Tu verras, tout devient clair.', taste: 'none', plays: ['italienne', 'espagnole', 'francaise', 'russe'],
    words: { happy: ['Bien vu.', 'C’est propre.', 'Ça me plaît.'], wow: ['Ça, c’est du grand jeu !', 'Quel coup !'], calm: ['Pas grave.', 'Presque.'], worry: ['On regarde ça ensemble.', 'Ça arrive à tout le monde.'] } },
  { id: 'filou', name: 'Inès', trait: 'Rusée, elle adore les pièges', hello: 'J’ai deux ou trois pièges en réserve. À toi de les voir venir.', taste: 'attack', plays: ['viennoise', 'gambit-roi', 'sicilienne', 'scandinave'],
    words: { happy: ['Hé, pas bête !', 'Malin, ça.', 'Tu apprends vite.'], wow: ['Même moi, je n’aurais pas osé !', 'Alors là, chapeau.'], calm: ['Mmh, il y avait plus malin.', 'Tu y étais presque.'], worry: ['Attention, ça sentait le piège.', 'Regarde bien, c’est là que je t’attendais.'] } },
  { id: 'hector', name: 'Hector', trait: 'Professeur, il pense aux plans', hello: 'Prends ton temps. Une bonne question vaut mieux qu’un coup rapide.', taste: 'solid', plays: ['gambit-dame', 'catalane', 'nimzo', 'slave'],
    words: { happy: ['Judicieux.', 'Voilà un coup réfléchi.', 'Ta position s’améliore.'], wow: ['Remarquable. Je le garde en mémoire.', 'Lumineux.'], calm: ['Une nuance t’a échappé.', 'L’idée est bonne, le moment un peu moins.'], worry: ['Arrêtons-nous un instant ici.', 'Voici un coup qui a beaucoup à t’apprendre.'] } },
  { id: 'bruno', name: 'Bruno', trait: 'Solide, il protège tout', hello: 'D’abord, on met ton roi à l’abri. Ensuite, on construit.', taste: 'solid', plays: ['londres', 'caro-kann', 'slave'],
    words: { happy: ['Solide.', 'Bien protégé, ça.', 'Voilà du costaud.'], wow: ['Oh là là, que c’est beau !', 'Je me lève pour t’applaudir.'], calm: ['C’est déjà bien.', 'Doucement, on ajuste.'], worry: ['Viens, on répare ça.', 'Pas d’inquiétude, je te montre.'] } },
  { id: 'zip', name: 'Zoé', trait: 'Rapide, elle fonce', hello: 'Prêt ? Partez ! On sort les pièces, vite, vite !', taste: 'pawns', plays: ['ecossaise', 'anglaise', 'pirc', 'hollandaise'],
    words: { happy: ['Hop, bien joué !', 'Ça file !', 'Continue comme ça !'], wow: ['Waouh, quelle accélération !', 'Record battu, ce coup !'], calm: ['Un poil trop vite.', 'Hop, petite correction.'], worry: ['Oups, on freine !', 'Stop, regarde deux secondes.'] } },
  { id: 'mina', name: 'Mina', trait: 'Chatte joueuse, elle taquine', hello: 'Je faisais la sieste, mais pour toi, je veux bien jouer.', taste: 'trade', plays: ['ecossaise', 'londres', 'scandinave', 'russe'],
    words: { happy: ['Pas mal, pour un humain.', 'Mrrr, joli.', 'Élégant.'], wow: ['Bon, j’avoue : je suis impressionnée.', 'Tu m’as réveillée, là !'], calm: ['J’aurais posé la patte ailleurs.', 'Mouais. Tu peux faire mieux, je le sais.'], worry: ['Miam. Enfin, je te montre quand même.', 'Ne laisse pas traîner tes pièces devant un chat.'] } },
  { id: 'leo', name: 'Léo', trait: 'Fonceur, il vise ton roi', hello: 'J’attaque toujours. J’espère que ton roi court vite !', taste: 'attack', plays: ['gambit-roi', 'italienne', 'est-indienne', 'sicilienne'],
    words: { happy: ['Courageux !', 'Ça, c’est du caractère.', 'Belle énergie !'], wow: ['Quel culot, j’adore !', 'Magnifique, rien à dire !'], calm: ['Plus d’audace !', 'Il manquait un peu de mordant.'], worry: ['Ça m’arrive aussi. Regarde.', 'On se relève, voilà ce qui s’est passé.'] } },
  { id: 'tao', name: 'Tao', trait: 'Zen, il gagne en finale', hello: 'Rien ne presse. Le dernier pas compte plus que le premier.', taste: 'trade', plays: ['anglaise', 'espagnole', 'caro-kann', 'francaise'],
    words: { happy: ['Tranquille et juste.', 'Un pas de plus.', 'Harmonieux.'], wow: ['Même le vent s’arrête pour regarder.', 'Très belle patience, très beau coup.'], calm: ['Respire, il y avait plus simple.', 'Le chemin était juste à côté.'], worry: ['Une chute, une leçon.', 'On respire, et on regarde.'] } },
]
export const coach = () => { const id = load<{ guide?: string }>('reglages', {}).guide; return COACHS.find((c) => c.id === id) ?? COACHS[0] }
/** Un petit mot à lui avant l'explication. Pas à chaque bon coup, pour ne pas lasser. */
export const quip = (mood: Mood, n: number) => { const w = coach().words[mood]; return w && (mood !== 'happy' || n % 3 === 1) ? w[Math.floor(n / 2) % w.length] + ' ' : '' }

/** Le prochain coup d'une de ses ouvertures, tant que la partie la suit. */
export function habit(sans: string[], elo: number, random = Math.random) {
  if (sans.length >= (elo < 500 ? 4 : elo < 900 ? 6 : 12)) return
  const side = sans.length % 2 ? 'b' : 'w'
  const lines = OPENINGS.filter((o) => o.side === side && coach().plays.includes(o.id)).flatMap((o) => o.lines).filter((l) => l.moves.length > sans.length && sans.every((m, i) => l.moves[i] === m))
  return lines[Math.floor(random() * lines.length)]?.moves[sans.length]
}
