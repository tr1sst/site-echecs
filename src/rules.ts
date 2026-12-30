import { Chess } from 'chess.js'

/** Reconstruit une partie à partir de ses coups (nécessaire pour détecter les répétitions). */
export function replay(sans: string[]) {
  const g = new Chess()
  for (const s of sans) g.move(s)
  return g
}

const name = (c: 'w' | 'b') => (c === 'w' ? 'Blancs' : 'Noirs')

export function status(g: Chess): { over: boolean; text: string } {
  const end = (text: string) => ({ over: true, text })
  if (g.isCheckmate()) return end(`Échec et mat. Les ${name(g.turn() === 'w' ? 'b' : 'w')} ont gagné.`)
  if (g.isStalemate()) return end('Pat : aucun coup possible. Partie nulle.')
  if (g.isInsufficientMaterial()) return end('Matériel insuffisant pour mater. Partie nulle.')
  if (g.isThreefoldRepetition()) return end('Même position trois fois. Partie nulle.')
  if (g.isDrawByFiftyMoves()) return end('50 coups sans prise ni coup de pion. Partie nulle.')
  return { over: false, text: `Aux ${name(g.turn())} de jouer${g.isCheck() ? ' : échec au roi' : ''}` }
}

const FR: Record<string, string> = { K: 'R', Q: 'D', R: 'T', B: 'F', N: 'C' }
/** Notation française : Nf3 devient Cf3. */
export const french = (san: string) => san.replace(/[KQRBN]/g, (c) => FR[c])
