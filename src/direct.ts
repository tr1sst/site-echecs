import { Chess, type Square } from 'chess.js'
import { useEffect, useRef, useState } from 'react'

/** Les vrais tournois du moment, par les retransmissions publiques de Lichess. */
const API = 'https://lichess.org/api/broadcast'
type Info = { format?: string; tc?: string; location?: string }
export type Tour = { id: string; name: string; tier?: number; info?: Info }
export type Round = { id: string; name: string; ongoing?: boolean; finished?: boolean; startsAt?: number }
export type Top = { tour: Tour; round: Round; group?: string }
export type Man = { name: string; title?: string; rating?: number; fed?: string; clock?: number }
export type Game = { id: string; fen: string; players: [Man, Man]; lastMove?: string; status?: string; thinkTime?: number }

const get = async (path: string) => { const r = await fetch(API + path); if (!r.ok) throw new Error(String(r.status)); return r.json() }
/** Relit une adresse régulièrement quand la page est visible. Ralentit si Lichess est débordé. */
function useFeed<T>(path: string | undefined, every: number) {
  const [got, setGot] = useState<{ path: string; data: T; at: number }>(), [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!path) return
    let on = true, t = 0, busy = false, wait = every
    const go = async () => {
      if (busy) return
      clearTimeout(t); busy = true
      if (!document.hidden) try { const data = await get(path); wait = every; if (on) { setGot({ path, data, at: Date.now() }); setFailed(false) } } catch { wait = Math.min(120_000, Math.max(wait * 2, 15_000)); if (on) setFailed(true) }
      busy = false
      if (on) t = window.setTimeout(go, wait)
    }
    const see = () => { if (!document.hidden) void go() }
    void go(); document.addEventListener('visibilitychange', see)
    return () => { on = false; clearTimeout(t); document.removeEventListener('visibilitychange', see) }
  }, [path, every])
  return { data: got?.path === path ? got?.data : undefined, at: got?.at ?? 0, failed }
}
/** Pas de tournois d'ordinateurs : on montre des joueurs. En cours d'abord, puis les plus importants. */
export const sortTours = (l: Top[]) => l.filter((x) => !/TCEC|engine|computer/i.test(x.tour.name)).map((x, i) => ({ x, i })).sort((a, b) => Number(!!b.x.round.ongoing) - Number(!!a.x.round.ongoing) || (b.x.tour.tier ?? 0) - (a.x.tour.tier ?? 0) || a.i - b.i).map(({ x }) => x)
export const useTours = () => useFeed<{ active: Top[] }>('/top', 60_000)
export const useTour = (id: string) => useFeed<{ tour: Tour; rounds: Round[]; group?: { name: string }; defaultRoundId?: string }>('/' + id, 60_000)
export const useRound = (id?: string, every = 8000) => useFeed<{ round: Round; games: Game[] }>(id && `/-/-/${id}`, every)

/** Les coups d'une partie. Relus seulement quand la position change. */
export function useMoves(round: string | undefined, game: Game | undefined, at: number) {
  const [sans, setSans] = useState<string[]>(), asked = useRef('')
  useEffect(() => {
    if (!round || !game || asked.current === game.fen) return
    asked.current = game.fen
    fetch(`https://lichess.org/api/study/${round}/${game.id}.pgn`).then((r) => (r.ok ? r.text() : Promise.reject())).then((t) => { const g = new Chess(); g.loadPgn(t); setSans(g.history()) }).catch(() => { asked.current = ''; setSans((s) => s ?? []) })
  }, [round, game?.fen, at]) // eslint-disable-line
  return sans
}
/** « Carlsen, Magnus » devient « Magnus Carlsen ». */
export const nice = (n: string) => n.split(', ').reverse().join(' ')
/** « Round 5 » devient « Ronde 5 ». */
export const ronde = (n: string) => n.replace(/ \| /g, ', ').replace(/\bRound\b/gi, 'Ronde').replace(/\bGroup Phase\b/gi, 'phase de groupes').replace(/\bQuarter-?finals?\b/gi, 'Quarts de finale').replace(/\bSemi-?finals?\b/gi, 'Demi-finales').replace(/\bFinals?\b/g, 'Finale').replace(/\bGame\b/g, 'Partie').replace(/\bTiebreaks?\b/gi, 'Départage')
export const split = (t: Tour, group?: string) => { const p = t.name.split(' | '), title = group ?? p[0]; return { title, sub: p.filter((x) => x !== title).map(ronde).join(', ').replace(/\bOpen\b/, 'Open').replace(/\bWomen\b/, 'Femmes') } }
export const live = (g: Game) => !g.status || g.status === '*'
export const squares = (m?: string) => (m && m.length >= 4 ? { from: m.slice(0, 2) as Square, to: m.slice(2, 4) as Square } : undefined)
/** Temps restant, en millisecondes. Lichess donne des centièmes, et le temps déjà réfléchi sur le coup en cours. */
export const left = (g: Game, i: 0 | 1, at: number, now = Date.now()) => Math.max(0, (g.players[i].clock ?? 0) * 10 - (live(g) && g.fen.split(' ')[1] === 'wb'[i] ? (g.thinkTime ?? 0) * 1000 + now - at : 0))
/** Quand une ronde commence, en mots. */
export function when(r: Round, now = Date.now()) {
  if (r.ongoing) return 'En direct'
  if (r.finished) return 'Terminée'
  if (!r.startsAt) return 'Bientôt'
  const d = new Date(r.startsAt), day = (x: number) => new Date(x).toDateString(), hour = d.toLocaleTimeString('fr', { hour: '2-digit', minute: '2-digit' })
  if (r.startsAt < now) return 'Va commencer'
  return day(r.startsAt) === day(now) ? `Aujourd’hui à ${hour}` : day(r.startsAt) === day(now + 864e5) ? `Demain à ${hour}` : `${d.toLocaleDateString('fr', { weekday: 'long', day: 'numeric', month: 'long' })} à ${hour}`
}
// Les fédérations d'échecs ont leurs propres codes à trois lettres.
const FED = 'AFG af ALB al ALG dz AND ad ANG ao ARG ar ARM am ARU aw AUS au AUT at AZE az BAN bd BAR bb BDI bi BEL be BER bm BHU bt BIH ba BLR by BOL bo BOT bw BRA br BRN bh BRU bn BUL bg BUR bf CAM kh CAN ca CHI cl CHN cn CIV ci CMR cm COL co CPV cv CRC cr CRO hr CUB cu CYP cy CZE cz DEN dk DOM do ECU ec EGY eg ENG gb ESA sv ESP es EST ee ETH et FAI fo FIJ fj FIN fi FRA fr GAB ga GAM gm GEO ge GER de GHA gh GRE gr GUA gt GUY gy HAI ht HKG hk HON hn HUN hu INA id IND in IRI ir IRL ie IRQ iq ISL is ISR il ITA it JAM jm JOR jo JPN jp KAZ kz KEN ke KGZ kg KOR kr KOS xk KSA sa KUW kw LAO la LAT lv LBA ly LBN lb LIE li LTU lt LUX lu MAC mo MAD mg MAR ma MAS my MAW mw MDA md MDV mv MEX mx MGL mn MKD mk MLT mt MNC mc MNE me MOZ mz MRI mu MYA mm NAM na NCA ni NED nl NEP np NGR ng NOR no NZL nz OMA om PAK pk PAN pa PAR py PER pe PHI ph PLE ps POL pl POR pt PUR pr QAT qa ROU ro RSA za RUS ru RWA rw SCO gb SEN sn SGP sg SLO si SMR sm SOM so SRB rs SRI lk SUD sd SUI ch SUR sr SVK sk SWE se SYR sy TAN tz THA th TJK tj TKM tm TOG tg TPE tw TTO tt TUN tn TUR tr UAE ae UGA ug UKR ua URU uy USA us UZB uz VEN ve VIE vn WLS gb YEM ye ZAM zm ZIM zw'.split(' ')
export const FEDS = Object.fromEntries(FED.flatMap((x, i) => (i % 2 ? [] : [[x, FED[i + 1]]])))
