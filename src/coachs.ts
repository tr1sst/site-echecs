import { OPENINGS } from './openings'
import type { Taste } from './rival'
import { load } from './settings'
import type { Mood } from './Coach'

type Moment = Mood | 'hint' | 'win' | 'lose' | 'draw'
type Coach = { id: string; name: string; title: string; trait: string; hello: string; taste: Taste; plays: string[]; words: Record<Moment, string[]> }
/** Chaque coach a son portrait, ses mots, sa voix (voice.ts), ses ouvertures et sa façon de jouer. */
export const COACHS: Coach[] = [
  { id: 'ines', name: 'Inès', title: 'L’exigeante', trait: 'Précise et directe, elle ne laisse rien passer', hello: 'On vise juste, coup après coup. Je serai franche, et tu vas progresser.', taste: 'solid', plays: ['gambit-dame', 'catalane', 'espagnole', 'nimzo'],
    words: {
      happy: ['Correct. On continue.', 'Précis. C’est ce que j’attends.', 'Bien. Garde ce niveau.'],
      wow: ['Excellent. Et je ne dis pas ça souvent.', 'Voilà du travail de haut niveau.'],
      calm: ['Pas assez précis.', 'Tu peux faire mieux, et tu le sais.'],
      worry: ['Stop. On reprend.', 'Non. Regarde pourquoi.'],
      think: ['Un instant. Je vérifie.'],
      hint: ['Réfléchis avant de jouer.', 'Je précise.'],
      win: ['Mission accomplie.'],
      lose: ['Tu as tenu bon. On corrige, et on revient.'],
      draw: ['Partie sérieuse, partage logique.'],
    } },
  { id: 'marcel', name: 'Marcel', title: 'Le sage', trait: 'Doux et patient, il prend le temps d’expliquer', hello: 'Installe-toi, mon ami. Aux échecs comme dans la vie, rien ne presse.', taste: 'trade', plays: ['italienne', 'espagnole', 'francaise', 'caro-kann'],
    words: {
      happy: ['Voilà qui est bien joué, mon ami.', 'Sage décision.'],
      wow: ['Mon ami, quelle merveille !'],
      calm: ['Hmm, il y avait un chemin plus doux.', 'Ce n’est rien, mon ami.'],
      worry: ['Allons, ce n’est pas grave. Regardons.', 'J’ai fait la même, il y a bien longtemps.'],
      think: ['Laisse-moi chausser mes lunettes…'],
      hint: ['Un petit conseil d’ancien.', 'Allez, entre nous.'],
      win: ['Bravo, mon ami. Tu m’as fait plaisir.'],
      lose: ['Belle bataille, mon ami. On en refait une ?'],
      draw: ['Partage amical.'],
    } },
  { id: 'yuna', name: 'Yuna', title: 'La maligne', trait: 'Joueuse et taquine, elle adore les pièges', hello: 'Hé hé, j’ai caché deux ou trois pièges. Tu les trouves ?', taste: 'attack', plays: ['viennoise', 'gambit-roi', 'sicilienne', 'scandinave'],
    words: {
      happy: ['Hé hé, pas bête !', 'Oh, tu l’avais vu !', 'Malin, ça. J’aime bien.'],
      wow: ['Attends, quoi ? Trop fort !', 'Alors là, tu m’as eue !'],
      calm: ['Mmh, il y avait plus malin.', 'Chaud, tu brûlais !'],
      worry: ['Oups ! C’était un piège.', 'Aïe, tu as mordu à l’hameçon.'],
      think: ['Attends, je mijote quelque chose…'],
      hint: ['Psst, un indice.', 'Je te souffle presque tout.'],
      win: ['Bien joué, petit génie !'],
      lose: ['Je t’ai eu ! Revanche ?'],
      draw: ['Égalité ! Aussi malins l’un que l’autre.'],
    } },
  { id: 'octave', name: 'Octave', title: 'Le hibou', trait: 'Savant et un peu théâtral, il voit tout de haut', hello: 'Hou hou ! Du haut de ma branche, je vois tout l’échiquier.', taste: 'none', plays: ['anglaise', 'londres', 'slave', 'russe'],
    words: {
      happy: ['Hou, fort judicieux !', 'Observation exacte, cher élève.', 'Mon monocle approuve.'],
      wow: ['Hou hou ! Prodigieux !', 'Mes plumes en frémissent !'],
      calm: ['Hou… une nuance t’a échappé.', 'Intéressant, quoique perfectible.'],
      worry: ['Hou là ! Observons la scène.', 'Ouvrons grand les yeux.'],
      think: ['Hou… j’ajuste mon monocle…'],
      hint: ['Premier indice, cher élève.', 'Tourne la tête, comme moi.'],
      win: ['Hou hou ! Quel triomphe !'],
      lose: ['La nuit porte conseil.'],
      draw: ['Équilibre parfait.'],
    } },
  { id: 'amara', name: 'Amara', title: 'La motivante', trait: 'Pleine d’énergie, elle te pousse vers le haut', hello: 'Allez, on y va ! Aujourd’hui, tu vas te surprendre !', taste: 'pawns', plays: ['italienne', 'ecossaise', 'est-indienne', 'pirc'],
    words: {
      happy: ['Oui ! Continue comme ça !', 'Super, tu es dedans !', 'Allez, on ne lâche rien !'],
      wow: ['Waouh, mais quel coup !', 'Incroyable ! Tu es en feu !'],
      calm: ['Pas mal ! On va plus loin ?', 'Tu y es presque, allez !'],
      worry: ['On respire, on se relève !', 'Pas de panique, on apprend ensemble !'],
      think: ['Oh, je regarde ça tout de suite !'],
      hint: ['Tu peux le trouver, j’en suis sûre !', 'Tout près, tout près !'],
      win: ['Tu l’as fait ! Je suis trop fière !'],
      lose: ['Quelle bagarre ! On repart ?'],
      draw: ['Personne n’a lâché. Respect !'],
    } },
]
/** Les choix faits avant l'arrivée de cette équipe mènent au coach le plus proche. */
const BEFORE: Record<string, string> = { gaston: 'marcel', bruno: 'marcel', filou: 'yuna', mina: 'yuna', zip: 'amara', leo: 'amara', hector: 'octave', tao: 'octave' }
export const named = (id?: string) => COACHS.find((c) => c.id === (BEFORE[id!] ?? id)) ?? COACHS[1]
export const coach = () => named(load<{ guide?: string }>('reglages', {}).guide)
/** Une de ses phrases pour ce moment. */
export const line = (when: Moment, n = 0) => { const w = coach().words[when]; return w[n % w.length] }
/** Un petit mot à lui avant l'explication. Pas à chaque bon coup, pour ne pas lasser. */
export const quip = (mood: Mood, n: number) => (mood !== 'happy' || n % 3 === 1 ? line(mood, Math.floor(n / 2)) + ' ' : '')

/** Le prochain coup d'une de ses ouvertures, tant que la partie la suit. */
export function habit(sans: string[], elo: number, random = Math.random) {
  if (sans.length >= (elo < 500 ? 4 : elo < 900 ? 6 : 12)) return
  const side = sans.length % 2 ? 'b' : 'w'
  const lines = OPENINGS.filter((o) => o.side === side && coach().plays.includes(o.id)).flatMap((o) => o.lines).filter((l) => l.moves.length > sans.length && sans.every((m, i) => l.moves[i] === m))
  return lines[Math.floor(random() * lines.length)]?.moves[sans.length]
}
