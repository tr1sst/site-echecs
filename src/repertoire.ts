import { OPENINGS } from './openings'
import { load, save } from './settings'

/** Toutes les ouvertures connues : les ouvertures des leçons, et celles-ci en plus. « id|nom|camp|coups ; coups » */
const MORE = `
alekhine|la défense Alekhine|b|e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7;e4 Nf6 e5 Nd5 c4 Nb6 d4 d6 exd6 cxd6 Nc3 g6;e4 Nf6 Nc3 d5 e5 Ne4
moderne|la défense moderne|b|e4 g6 d4 Bg7 Nc3 d6 Be3 a6 Nf3 b5;d4 g6 c4 Bg7 Nc3 d6 e4 Nc6
philidor|la défense Philidor|b|e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O;e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7
grunfeld|la défense Grünfeld|b|d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5;d4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 e3 O-O
benoni|la défense Benoni|b|d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7;d4 c5 d5 e5 e4 d6 Nc3 Be7
benko|le gambit Benko|b|d4 Nf6 c4 c5 d5 b5 cxb5 a6 bxa6 g6 Nc3 Bxa6
ouest-indienne|la défense ouest-indienne|b|d4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 O-O O-O;d4 Nf6 c4 e6 Nf3 b6 e3 Bb7 Bd3 d5 O-O Bd6
refuse|le gambit dame refusé|b|d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6;d4 d5 c4 e6 Nf3 Nf6 g3 Be7 Bg2 O-O O-O dxc4
accepte|le gambit dame accepté|b|d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6
bogo|la défense bogo-indienne|b|d4 Nf6 c4 e6 Nf3 Bb4+ Bd2 Qe7 g3 Nc6 Bg2 Bxd2+ Nbxd2 d6
budapest|le gambit de Budapest|b|d4 Nf6 c4 e5 dxe5 Ng4 Nf3 Bc5 e3 Nc6 Be2 Ngxe5
tarrasch-noirs|la défense Tarrasch|b|d4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 g3 Nf6 Bg2 Be7 O-O O-O
e5|le jeu ouvert, avec e5|b|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7;e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6;e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4;e4 e5 Bc4 Nf6 d3 c6 Nf3 d5;e4 e5 Nc3 Nf6 f4 d5;e4 e5 f4 exf4 Nf3 g5;e4 e5 d4 exd4 Qxd4 Nc6 Qe3 Nf6
classique|une défense classique, avec d5|b|d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6;d4 d5 Nf3 Nf6 e3 e6 Bd3 c5;Nf3 d5 g3 Nf6 Bg2 c6 O-O Bf5;Nf3 d5 d4 Nf6 c4 e6;c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5;c4 Nf6 Nc3 e5 g3 Bb4;f4 d5 Nf3 Nf6 e3 g6;b3 e5 Bb2 Nc6 e3 d5
reti|l’ouverture Réti|w|Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O;Nf3 d5 c4 dxc4 e3 Nf6 Bxc4 e6;Nf3 Nf6 g3 g6 Bg2 Bg7 O-O O-O d3 d6
quatre-cavaliers|la partie des quatre cavaliers|w|e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6;e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3
trompowsky|l’attaque Trompowsky|w|d4 Nf6 Bg5 Ne4 Bf4 d5 e3 c5 Bd3;d4 Nf6 Bg5 e6 e4 h6 Bxf6 Qxf6;d4 Nf6 Bg5 d5 Bxf6 exf6 e3 Bd6
colle|le système Colle|w|d4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 Nbd2 Bd6 O-O O-O
bird|l’ouverture Bird|w|f4 d5 Nf3 Nf6 e3 g6 Be2 Bg7 O-O O-O d3 c5
larsen|l’ouverture Larsen|w|b3 e5 Bb2 Nc6 e3 Nf6 Bb5 Bd6;b3 d5 Bb2 Nf6 Nf3 e6 e3 Be7
danois|le gambit danois|w|e4 e5 d4 exd4 c3 dxc3 Bc4 cxb2 Bxb2 d5 Bxd5 Nf6
ponziani|la partie Ponziani|w|e4 e5 Nf3 Nc6 c3 Nf6 d4 Nxe4 d5 Ne7 Nxe5 Ng6
fou|la partie du fou|w|e4 e5 Bc4 Nf6 d3 Nc6 Nf3 Bc5 c3 d6 O-O O-O
contre-sicilienne|une réponse à la sicilienne|w|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7;e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1;e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7;e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4
contre-francaise|une réponse à la française|w|e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4;e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3
contre-caro|une réponse à la Caro-Kann|w|e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O;e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3 e6
contre-scandinave|une réponse à la scandinave|w|e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5
contre-pirc|une réponse à la Pirc|w|e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O Bd3;e4 g6 d4 Bg7 Nc3 d6 Be3 Nf6 Qd2
contre-indienne|une réponse aux défenses indiennes|w|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O;d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3;d4 Nf6 Nf3 e6 c4 b6 g3 Bb7 Bg2;d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4`

export type Known = { id: string; name: string; side: 'w' | 'b'; lines: { name: string; moves: string[] }[] }
const said = (n: string) => ({ P: 'la p', D: 'la d', S: 'le s', G: 'le g', O: 'l’o', A: 'l’a' }[n[0]] ?? n[0]) + n.slice(1)
export const REPERTOIRE: Known[] = [
  ...OPENINGS.map((o) => ({ id: o.id, name: said(o.name), side: o.side, lines: o.lines })),
  ...MORE.trim().split('\n').map((l) => { const [id, name, side, moves] = l.split('|'); return { id, name, side: side as 'w' | 'b', lines: moves.split(';').map((m) => ({ name: '', moves: m.split(' ') })) } }),
]
/** Une demande : « francaise », ou « sicilienne/0 » pour une variante précise. */
export const wished = (key?: string) => {
  const [id, n] = (key ?? '').split('/'), o = REPERTOIRE.find((x) => x.id === id)
  return o && { ...o, lines: n ? [o.lines[+n]] : o.lines, name: o.name + (n ? `, variante ${o.lines[+n].name}` : '') }
}
const fits = (o: Known, sans: string[]) => o.lines.filter((l) => l.moves.length >= sans.length && sans.every((m, i) => l.moves[i] === m))

/** Le prochain coup d'ouverture de l'adversaire. Il connaît tout, et choisit surtout ce que tu as le moins rencontré. */
export function habit(sans: string[], elo: number, want?: string, random = Math.random) {
  const next = (l: { moves: string[] }[]) => l.filter((x) => x.moves.length > sans.length)
  const w = wished(want), asked = w ? next(fits(w, sans)) : []
  if (asked.length) return asked[Math.floor(random() * asked.length)].moves[sans.length]
  if (sans.length >= (elo < 500 ? 4 : elo < 900 ? 6 : 12)) return
  const side = sans.length % 2 ? 'b' : 'w', met = load<Record<string, number>>('croisees', {})
  const pool = REPERTOIRE.filter((o) => o.side === side).map((o) => ({ l: next(fits(o, sans)), k: 1 / (1 + 2 * (met[o.id] ?? 0)) })).filter((x) => x.l.length)
  let at = random() * pool.reduce((n, x) => n + x.k, 0)
  const o = pool.find((x) => (at -= x.k) <= 0) ?? pool.at(-1)
  return o?.l[Math.floor(random() * o.l.length)].moves[sans.length]
}
/** Retient les ouvertures croisées, pour varier la prochaine fois. */
export function meet(sans: string[], side: 'w' | 'b') {
  const met = load<Record<string, number>>('croisees', {})
  REPERTOIRE.filter((o) => o.side === side && fits(o, sans).length).forEach((o) => { met[o.id] = (met[o.id] ?? 0) + 1 })
  save('croisees', met)
}
