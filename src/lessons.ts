import { Chess, validateFen } from 'chess.js'
import { CHAPTERS, COURSES } from './cours'
import { SMALL } from './petites'
import { learnedToday } from './player'
import { load, save } from './settings'

/** Une étape : une position, un texte et, si besoin, les coups à trouver (le premier est celui du joueur). */
export type Step = { fen: string; text: string; moves: string[] }
export type Lesson = { id: string; title: string; steps: Step[] }
export const START = new Chess().fen()
export const LIMITS = { title: 60, text: 600, steps: 20, moves: 20 }

/** Vérifie une leçon venue d'ailleurs. Rien d'invalide n'atteint l'écran. */
export function check(x: unknown): Lesson | undefined {
  const l = x as Lesson
  if (typeof l?.title !== 'string' || typeof l.id !== 'string' || !Array.isArray(l.steps) || !l.steps.length || l.steps.length > LIMITS.steps) return
  try {
    const steps = l.steps.map(({ fen, text, moves }) => {
      if (typeof fen !== 'string' || typeof text !== 'string' || !Array.isArray(moves) || moves.length > LIMITS.moves || !validateFen(fen).ok) throw 0
      const g = new Chess(fen)
      return { fen, text: text.slice(0, LIMITS.text), moves: moves.map((m) => g.move(String(m)).san) }
    })
    return { id: l.id, title: l.title.slice(0, LIMITS.title), steps }
  } catch { return }
}

const s = (fen: string, text: string, moves = '') => ({ fen, text, moves: moves ? moves.split(' ') : [] })
const FIRST: Lesson[] = [
  { id: 'debut', title: 'Bien commencer une partie', steps: [
    s(START, 'Premier principe : prends le centre. Un pion au milieu contrôle des cases importantes et libère tes pièces. Avance ton pion roi de deux cases.', 'e4 e5'),
    s('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Deuxième principe : sors tes pièces. Développe un cavalier vers le centre, en attaquant le pion e5.', 'Nf3 Nc6'),
    s('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 'Troisième principe : mets ton roi à l’abri. Roque du côté du roi : déplace ton roi de deux cases vers la tour.', 'O-O'),
    s('r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4', 'Retiens l’ordre : le centre, les pièces, le roque. Évite de jouer deux fois la même pièce et de sortir ta dame trop tôt.'),
  ] },
  { id: 'fourchette', title: 'La fourchette', steps: [
    s('r3k3/8/8/1N6/8/8/5PPP/6K1 w - - 0 1', 'Une fourchette, c’est une pièce qui en attaque deux à la fois. Trouve le coup de cavalier qui attaque le roi et la tour.', 'Nc7+ Kd7 Nxa8'),
    s('2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', 'Même idée, avec une plus grosse prise. Le roi doit bouger, puis tu prends la dame.', 'Ne7+ Kf8 Nxc8'),
    s('6k1/5ppp/2n1b3/8/3PP3/8/5PPP/6K1 w - - 0 1', 'Un simple pion peut faire une fourchette. Attaque deux pièces d’un coup.', 'd5'),
  ] },
  { id: 'clouage', title: 'Le clouage', steps: [
    s('4k3/4qppp/8/8/8/8/5PPP/R4K2 w - - 0 1', 'Une pièce est clouée quand elle ne peut plus bouger sans exposer le roi derrière elle. Ici, la dame est sur la même colonne que son roi. Cloue-la.', 'Re1 Qxe1+ Kxe1'),
    s('4k3/pp3ppp/2n5/1B6/3P4/8/5PPP/6K1 w - - 0 1', 'Ton fou cloue le cavalier : il n’a pas le droit de bouger. Attaque-le avec ta pièce la moins chère.', 'd5'),
  ] },
  { id: 'enfilade', title: 'L’enfilade', steps: [
    s('4q3/pp4pp/8/4k3/8/8/5PPP/R5K1 w - - 0 1', 'C’est l’inverse du clouage : la pièce la plus précieuse est devant. Elle doit s’écarter, et tu prends celle de derrière.', 'Re1+ Kd6 Rxe8'),
    s('7r/pp6/8/4k3/8/8/5PPP/2B3K1 w - - 0 1', 'Le fou sait le faire aussi, en diagonale. Trouve l’échec qui gagne la tour.', 'Bb2+ Kd6 Bxh8'),
  ] },
  { id: 'decouverte', title: 'L’attaque à la découverte', steps: [
    s('3q2k1/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1', 'Ton fou cache ta tour, qui vise la dame noire. Déplace le fou avec échec : les Noirs n’ont pas le temps de sauver leur dame.', 'Bxh7+ Kxh7 Rxd8'),
    s('6k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1', 'À retenir : quand deux de tes pièces sont alignées, demande-toi ce que celle de devant peut attaquer en s’écartant.'),
  ] },
  { id: 'couloir', title: 'Le mat du couloir', steps: [
    s('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'Le roi noir est enfermé derrière ses propres pions. Mate-le en un coup.', 'Rd8#'),
    s('2r3k1/5ppp/8/8/8/8/2Q2PPP/2R3K1 w - - 0 1', 'La dernière rangée est défendue une seule fois, et tu l’attaques deux fois. Trouve le mat.', 'Qxc8#'),
    s('6k1/5pp1/7p/8/8/7P/5PP1/6K1 w - - 0 1', 'Pour éviter ce mat, avance un pion devant ton roi quand tu as un coup tranquille. Il aura une case de sortie, comme ici.'),
  ] },
  { id: 'mats', title: 'Mater avec peu de pièces', steps: [
    s('4k3/R7/1R6/8/8/8/8/6K1 w - - 0 1', 'Deux tours font l’escalier : l’une garde une rangée, l’autre donne échec sur la suivante. Finis le travail.', 'Rb8#'),
    s('7k/8/5K2/6Q1/8/8/8/8 w - - 0 1', 'Avec la dame, ton roi doit aider. Pose la dame juste devant le roi noir, protégée par le tien.', 'Qg7#'),
    s('7k/5K2/8/6Q1/8/8/8/8 b - - 0 1', 'Attention au pat : si c’est à l’adversaire de jouer, qu’il n’est pas en échec et qu’il n’a aucun coup, la partie est nulle. Laisse-lui toujours une case, comme ici en h7, ou donne échec.'),
  ] },
  { id: 'opposition', title: 'Roi et pion : l’opposition', steps: [
    s('8/4k3/8/3KP3/8/8/8/8 b - - 0 1', 'Tu as les Noirs et un pion de moins, mais tu peux faire nulle. Place ton roi face au roi blanc, avec une case entre les deux : c’est l’opposition.', 'Kd7'),
    s('4k3/8/4PK2/8/8/8/8/8 b - - 0 1', 'Le pion avance encore. Garde ton roi face au roi blanc.', 'Kf8 e7+ Ke8 Ke6'),
    s('4k3/4P3/4K3/8/8/8/8/8 b - - 0 1', 'Pat ! Les Noirs n’ont aucun coup et ne sont pas en échec : partie nulle, avec un pion de moins.'),
  ] },
]

/** Toutes les leçons, dans l'ordre des chapitres. */
export const LESSONS: Lesson[] = [...CHAPTERS.flatMap((c) => c.ids.map((id) => [...FIRST, ...COURSES].find((l) => l.id === id)!)), ...SMALL]

export const done = () => load<string[]>('leconsfinies', [])
export const finish = (id: string) => { learnedToday(); if (!done().includes(id)) save('leconsfinies', [...done(), id].slice(-500)) }
export const mine = () => load<Lesson[]>('lecons', [])
export const store = (l: Lesson) => { const all = mine(), i = all.findIndex((x) => x.id === l.id); save('lecons', i < 0 ? [...all, l] : all.map((x) => (x.id === l.id ? l : x))) }
export const drop = (id: string) => save('lecons', mine().filter((x) => x.id !== id))
