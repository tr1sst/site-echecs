import { load, save } from './settings'

/** Tous les jeux. `time` : secondes au chronomètre, 0 sans limite. */
export const GAMES = {
  sprint: { name: 'Sprint', icon: 'bolt', text: 'Un max de problèmes en 3 minutes', time: 180, how: 'Résous le plus de problèmes possible. Ils durcissent à chaque réussite. Trois erreurs, et c’est fini.' },
  mat: { name: 'Mat en 1', icon: 'target', text: 'Un coup, et c’est mat', time: 90, how: 'À chaque position, un seul coup suffit pour mater. Trouve-le, puis passe au suivant.' },
  echec: { name: 'Échec !', icon: 'bell', text: 'Mets le roi en échec', time: 60, how: 'Joue n’importe quel coup qui met le roi adverse en échec. Même un sacrifice compte.' },
  lynx: { name: 'Œil de lynx', icon: 'eye', text: 'Repère la pièce en prise', time: 60, how: 'Une pièce du camp indiqué peut être gagnée. Touche-la. C’est le réflexe qui évite le plus de gaffes.' },
  balance: { name: 'La balance', icon: 'scale', text: 'Qui a le plus de matériel ?', time: 60, how: 'Pion 1, cavalier et fou 3, tour 5, dame 9. Dis d’un coup d’œil quel camp en a le plus.' },
  memoire: { name: 'Mémoire', icon: 'cards', text: 'Retiens où sont les pièces', time: 90, how: 'Tu vois quelques pièces pendant 3 secondes. Elles disparaissent, et tu dois en retrouver une.' },
  cases: { name: 'Les cases', icon: 'pin', text: 'L’échiquier par cœur', time: 30, how: 'Touche la case demandée, sans les coordonnées pour t’aider.' },
  survie: { name: 'Survie', icon: 'heart', text: 'Trois vies, sans chrono', time: 0, how: 'Des problèmes de plus en plus durs, sans chronomètre. Prends ton temps : tu n’as que trois vies.' },
  pions: { name: 'La guerre des pions', icon: 'flag', text: 'Le premier à la dernière rangée', time: 0, how: 'Rien que des pions et les rois. Le premier qui amène un pion au bout gagne.' },
  cavalerie: { name: 'La cavalerie', icon: 'shoe', text: 'Des cavaliers partout', time: 0, how: 'Quatre cavaliers par camp, et ni fou, ni tour, ni dame. Attention aux fourchettes. Il faut mater.' },
  melange: { name: 'Départ mélangé', icon: 'shuffle', text: 'Les pièces dans le désordre', time: 0, how: 'Les pièces du fond sont tirées au sort, pareil pour les deux camps. Pas de roque, et plus rien à réciter.' },
  sansdame: { name: 'Sans sa dame', icon: 'gift', text: 'Tu pars avec un gros avantage', time: 0, how: 'Je te laisse ma dame. À toi de transformer ce cadeau en échec et mat.' },
  tour: { name: 'Le tour du cavalier', icon: 'route', text: 'Visite les 64 cases', time: 0, how: 'Pose le cavalier où tu veux, puis fais-lui visiter chaque case une seule fois.' },
  dames: { name: 'Les huit dames', icon: 'crown', text: 'Huit dames, aucune attaque', time: 0, how: 'Pose huit dames sur l’échiquier sans qu’aucune n’en attaque une autre. Touche une dame pour la retirer.' },
} as const
export type Kind = keyof typeof GAMES
export const DUELS: Kind[] = ['pions', 'cavalerie', 'melange', 'sansdame'], SOLOS: Kind[] = ['tour', 'dames']
export const QUICK = (Object.keys(GAMES) as Kind[]).filter((k) => GAMES[k].time), LONG = (Object.keys(GAMES) as Kind[]).filter((k) => !GAMES[k].time)
export const record = (k: Kind) => load<Record<string, number>>('jeux', {})[k] ?? 0
export const better = (k: Kind, n: number) => { if (n > record(k)) save('jeux', { ...load('jeux', {}), [k]: n }) }
