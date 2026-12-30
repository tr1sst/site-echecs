import { load, save } from './settings'

/** Une partie jouée ici, contre l'ordinateur ou à deux. */
export type Saved = { id: number; sans: string[]; me?: 'w' | 'b'; level?: number; result: string }
export const past = () => load<Saved[]>('historique', [])
export const keep = (g: Saved) => save('historique', [g, ...past().filter((x) => x.id !== g.id)].sort((a, b) => b.id - a.id).slice(0, 50))

/** Précision du joueur dans ses parties déjà analysées. */
export const scores = () => load<Record<string, number>>('precisions', {})
export const keepScore = (id: string | number, n: number) => { const s = scores(); if (s[id] !== n) save('precisions', { ...s, [id]: n }) }
