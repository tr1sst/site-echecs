import type { Taste } from './rival'
import { load } from './settings'
import type { Mood } from './Coach'

type Moment = Mood | 'hint' | 'win' | 'lose' | 'draw'
export type Coach = { id: string; name: string; /** Au milieu d'une phrase : « contre ton double ». */ call?: string; title: string; trait: string; hello: string; taste: Taste; words: Record<Moment, string[]> }
/** Chaque coach a son portrait, ses mots, sa voix (voice.ts), et sa façon de jouer. */
export const COACHS: Coach[] = [
  { id: 'ines', name: 'Inès', title: 'L’exigeante', trait: 'Précise et directe, elle ne laisse rien passer', hello: 'On vise juste, coup après coup. Je serai franche, et tu vas progresser.', taste: 'solid',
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
  { id: 'marcel', name: 'Marcel', title: 'Le sage', trait: 'Doux et patient, il prend le temps d’expliquer', hello: 'Installe-toi, mon ami. Aux échecs comme dans la vie, rien ne presse.', taste: 'trade',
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
  { id: 'yuna', name: 'Yuna', title: 'La maligne', trait: 'Joueuse et taquine, elle adore les pièges', hello: 'Hé hé, j’ai caché deux ou trois pièges. Tu les trouves ?', taste: 'attack',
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
  { id: 'octave', name: 'Octave', title: 'Le hibou', trait: 'Savant et un peu théâtral, il voit tout de haut', hello: 'Du haut de ma branche, je vois tout l’échiquier.', taste: 'none',
    words: {
      happy: ['Fort judicieux !', 'Observation exacte, cher élève.', 'Mon monocle approuve.'],
      wow: ['Prodigieux !', 'Mes plumes en frémissent !'],
      calm: ['Une nuance t’a échappé.', 'Intéressant, quoique perfectible.'],
      worry: ['Observons la scène.', 'Ouvrons grand les yeux.'],
      think: ['J’ajuste mon monocle…'],
      hint: ['Premier indice, cher élève.', 'Tourne la tête, comme moi.'],
      win: ['Quel triomphe !'],
      lose: ['La nuit porte conseil.'],
      draw: ['Équilibre parfait.'],
    } },
  { id: 'amara', name: 'Amara', title: 'La motivante', trait: 'Pleine d’énergie, elle te pousse vers le haut', hello: 'Allez, on y va ! Aujourd’hui, tu vas te surprendre !', taste: 'pawns',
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
/** Ton reflet : l'adversaire de départ (double.ts). */
export const DOUBLE: Coach = { id: 'double', name: 'Ton double', call: 'ton double', title: 'Ton reflet', trait: 'Il joue comme toi', hello: 'Je joue comme toi. Trouve la faille.', taste: 'none',
  words: {
    happy: ['Bien vu.', 'Bon coup.', 'Oui, c’est ça.'], wow: ['Superbe.', 'Celui-là, je le retiens.'], calm: ['Il y avait mieux.', 'Presque.'], worry: ['Regardons ce moment.', 'Il y a mieux à trouver.'], think: ['Un instant…'],
    hint: ['Un premier indice.', 'Un indice plus précis.'], win: ['Tu t’es dépassé.'], lose: ['La prochaine sera la bonne.'], draw: ['À égalité avec toi-même.'],
  } }
/** Les choix faits avant l'arrivée de cette équipe mènent au coach le plus proche. */
const BEFORE: Record<string, string> = { gaston: 'marcel', bruno: 'marcel', filou: 'yuna', mina: 'yuna', zip: 'amara', leo: 'amara', hector: 'octave', tao: 'octave' }
export const named = (id?: string) => COACHS.find((c) => c.id === (BEFORE[id!] ?? id)) ?? DOUBLE
/** Son nom au milieu d'une phrase. */
export const call = (c: Coach) => c.call ?? c.name
export const coach = () => named(load<{ guide?: string }>('reglages', {}).guide)
/** Une de ses phrases pour ce moment. */
export const line = (when: Moment, n = 0) => { const w = coach().words[when]; return w[n % w.length] }
/** Un petit mot à lui avant l'explication. Pas à chaque bon coup, pour ne pas lasser. */
export const quip = (mood: Mood, n: number) => (mood !== 'happy' || n % 3 === 1 ? line(mood, Math.floor(n / 2)) + ' ' : '')

