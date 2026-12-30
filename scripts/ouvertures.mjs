// Fabrique public/openings.txt à partir de la base chess-openings de Lichess (CC0) : node scripts/ouvertures.mjs a.tsv b.tsv ...
// Une ligne par nom : « Nom|empreintes des positions ». La ligne sans nom liste les autres positions connues.
import { readFileSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { print } from '../src/names.ts'

const FAMILY = {
  'Sicilian Defense': 'Défense sicilienne', 'Ruy Lopez': 'Partie espagnole', 'French Defense': 'Défense française', "Queen's Gambit Declined": 'Gambit dame refusé', "Queen's Gambit Accepted": 'Gambit dame accepté', "Queen's Gambit": 'Gambit dame',
  'Italian Game': 'Partie italienne', 'English Opening': 'Ouverture anglaise', "King's Gambit Accepted": 'Gambit du roi accepté', "King's Gambit Declined": 'Gambit du roi refusé', "King's Gambit": 'Gambit du roi', "King's Indian Defense": 'Défense est-indienne',
  'Caro-Kann Defense': 'Défense Caro-Kann', 'Nimzo-Indian Defense': 'Défense nimzo-indienne', "Queen's Pawn Game": 'Ouverture du pion dame', 'Semi-Slav Defense': 'Défense semi-slave', 'Dutch Defense': 'Défense hollandaise', 'Benoni Defense': 'Défense Benoni',
  'Grünfeld Defense': 'Défense Grünfeld', "Queen's Indian Defense": 'Défense ouest-indienne', 'Alekhine Defense': 'Défense Alekhine', 'Scotch Game': 'Partie écossaise', 'Indian Defense': 'Défense indienne', 'Slav Defense': 'Défense slave', "Petrov's Defense": 'Défense russe (Petrov)',
  'Four Knights Game': 'Partie des quatre cavaliers', 'Three Knights Opening': 'Partie des trois cavaliers', 'Zukertort Opening': 'Ouverture Zukertort', 'Scandinavian Defense': 'Défense scandinave', 'Philidor Defense': 'Défense Philidor', 'Réti Opening': 'Ouverture Réti', 'Nimzowitsch Defense': 'Défense Nimzowitsch',
  'Vienna Game': 'Partie viennoise', 'Vienna Gambit, with Max Lange Defense': 'Gambit viennois', "Bishop's Opening": 'Ouverture du fou', 'Modern Defense': 'Défense moderne', "King's Pawn Game": 'Ouverture du pion roi', "King's Pawn Opening": 'Ouverture du pion roi', "King's Knight Opening": 'Ouverture du cavalier roi',
  'Van Geet Opening': 'Ouverture Van Geet', 'Pterodactyl Defense': 'Défense ptérodactyle', 'Catalan Opening': 'Ouverture catalane', 'Pirc Defense': 'Défense Pirc', 'Bird Opening': 'Ouverture Bird', 'Tarrasch Defense': 'Défense Tarrasch', 'Polish Opening': 'Ouverture polonaise', 'Neo-Grünfeld Defense': 'Défense néo-Grünfeld',
  'Blackmar-Diemer Gambit Accepted': 'Gambit Blackmar-Diemer accepté', 'Blackmar-Diemer Gambit Declined': 'Gambit Blackmar-Diemer refusé', 'Bogo-Indian Defense': 'Défense bogo-indienne', "King's Indian Attack": 'Attaque est-indienne', 'Hungarian Opening': 'Ouverture hongroise', 'Center Game': 'Partie du centre', 'Center Game Accepted': 'Partie du centre acceptée',
  'Latvian Gambit': 'Gambit letton', 'Latvian Gambit Accepted': 'Gambit letton accepté', 'Old Indian Defense': 'Défense vieille-indienne', 'Rat Defense': 'Défense du rat', 'Lion Defense': 'Défense du lion', 'Danish Gambit': 'Gambit danois', 'Danish Gambit Accepted': 'Gambit danois accepté', 'Danish Gambit Declined': 'Gambit danois refusé',
  'London System': 'Système de Londres', 'Elephant Gambit': 'Gambit de l’éléphant', 'Portuguese Opening': 'Ouverture portugaise', 'Polish Defense': 'Défense polonaise', 'Mexican Defense': 'Défense mexicaine', 'Kangaroo Defense': 'Défense du kangourou', 'Hippopotamus Defense': 'Défense de l’hippopotame', 'English Defense': 'Défense anglaise',
  'Vulture Defense': 'Défense du vautour', 'Lemming Defense': 'Défense du lemming', 'Czech Defense': 'Défense tchèque', 'Basque Opening': 'Ouverture basque', 'Australian Defense': 'Défense australienne', 'Irish Gambit': 'Gambit irlandais', 'Slav Indian': 'Slave indienne', 'Amazon Attack': 'Attaque amazone', 'East Indian Defense': 'Défense indienne de l’Est',
}
const TERM = {
  Main: 'principale', Exchange: 'd’échange', Advance: 'd’avance', Classical: 'classique', Modern: 'moderne', Open: 'ouverte', Closed: 'fermée', Dragon: 'du Dragon', Normal: 'normale', Orthodox: 'orthodoxe', Symmetrical: 'symétrique', English: 'anglaise', Berlin: 'berlinoise', Spanish: 'espagnole', Scotch: 'écossaise',
  Accelerated: 'accélérée', Yugoslav: 'yougoslave', Fianchetto: 'du fianchetto', 'Four Knights': 'des quatre cavaliers', 'Two Knights': 'des deux cavaliers', 'Three Knights': 'des trois cavaliers', "King's Knight": 'du cavalier roi', "Bishop's": 'du fou', 'Four Pawns': 'des quatre pions', Austrian: 'autrichienne', Czech: 'tchèque', Indian: 'indienne',
  Traditional: 'traditionnelle', Quiet: 'tranquille', Russian: 'russe', Old: 'ancienne', Center: 'du centre', Central: 'centrale', Wing: 'de l’aile', Double: 'double', Delayed: 'différée', Positional: 'positionnelle', Vienna: 'viennoise', Sicilian: 'sicilienne', Scandinavian: 'scandinave', Dutch: 'hollandaise', London: 'de Londres', Knight: 'du cavalier', Bishop: 'du fou',
  'Accelerated Dragon': 'du Dragon accéléré', 'Fried Liver': 'Fegatello', 'Old Sicilian': 'ancienne', 'Hyperaccelerated Dragon': 'du Dragon hyperaccéléré', 'Two Knights Defense': 'des deux cavaliers', Petersburg: 'de Saint-Pétersbourg', "King's English": 'du pion roi', 'Poisoned Pawn': 'du pion empoisonné', Moscow: 'de Moscou', "King's Indian": 'est-indienne', 'Neo-Modern': 'néo-moderne', 'Spanish Exchange': 'd’échange', Scheveningen: 'Scheveningue', Hungarian: 'hongroise', Swiss: 'suisse', Portuguese: 'portugaise', French: 'française', Italian: 'italienne', Catalan: 'catalane', Slav: 'slave', 'Semi-Slav': 'semi-slave', Gothic: 'gothique', Danish: 'danoise', Reversed: 'inversée', Mainline: 'principale',
}
const KIND = { Variation: 'variante', Attack: 'attaque', Defense: 'défense', Gambit: 'gambit', Line: 'ligne', System: 'système', Countergambit: 'contre-gambit', Counterattack: 'contre-attaque', Formation: 'formation', Trap: 'piège', Opening: 'ouverture', Game: 'partie' }
const MALE = { ouverte: 'ouvert', fermée: 'fermé', anglaise: 'anglais', berlinoise: 'berlinois', espagnole: 'espagnol', écossaise: 'écossais', accélérée: 'accéléré', autrichienne: 'autrichien', indienne: 'indien', traditionnelle: 'traditionnel', ancienne: 'ancien', centrale: 'central', différée: 'différé', positionnelle: 'positionnel', viennoise: 'viennois', sicilienne: 'sicilien', hollandaise: 'hollandais', principale: 'principal', normale: 'normal', hongroise: 'hongrois', 'est-indienne': 'est-indien', italienne: 'italien', française: 'français', catalane: 'catalan', danoise: 'danois', portugaise: 'portugais' }
function part(p) {
  let end = ''
  p = p.replace(/ (Accepted|Declined|Deferred|Reversed)$/, (_, x) => { end = { Accepted: ' accepté', Declined: ' refusé', Deferred: ' différé', Reversed: ' inversé' }[x]; return '' })
  if (p === 'Giuoco Pianissimo' || p === 'Giuoco Piano') return p
  const m = /^(.*) (\w+)$/.exec(p), kind = m && KIND[m[2]]
  if (!kind) return (TERM[p] ? 'variante ' + TERM[p] : p) + end
  const male = /gambit|système|piège/.test(kind)
  let t = TERM[m[1]] ?? m[1]
  if (male) t = MALE[t] ?? t
  else end = end.replace(/é$/, 'ée')
  return `${kind} ${t}${end}`
}
function french(name) {
  const [f, rest = ''] = name.replace(/Anderssen's/, 'Anderssen').split(': ')
  let family = FAMILY[f] ?? f.replace(/,.*/, '').replace(/ (Accepted|Declined)$/, (_, x) => (x === 'Accepted' ? ' accepté' : ' refusé')).replace(/^(.*) (Defense|Opening|Attack|Gambit|System|Countergambit)( .*)?$/, (_, a, k, z) => { const n = KIND[k]; return n[0].toUpperCase() + n.slice(1) + ' ' + a + (z ?? '') })
  // Les précisions du type « with Bf5 » n'apportent rien à un débutant.
  const bits = rest.split(', ').filter((x) => x && !/^with |^\d|^[a-hKQRBN][a-h1-8x]*\d|[Ll]ine$/.test(x) || x === 'Main Line').slice(0, 2).map(part)
  return family + (bits.length ? ' : ' + bits.join(', ') : '')
}
const names = new Map(), all = new Map(), sources = new Map()
for (const file of process.argv.slice(2)) for (const row of readFileSync(file, 'utf8').trim().split('\n').slice(1)) {
  const [, name, pgn] = row.split('\t'), g = new Chess()
  for (const m of pgn.replace(/\d+\.\s*/g, '').split(/\s+/)) {
    g.move(m)
    const h = print(g.fen()), k = g.fen().split(' ').slice(0, 3).join(' ')
    if (sources.has(h) && sources.get(h) !== k) throw Error('Deux positions ont la même empreinte')
    sources.set(h, k); all.set(h, true)
  }
  names.set(print(g.fen()), french(name))
}
const by = new Map()
for (const h of all.keys()) { const n = names.get(h) ?? ''; by.set(n, [...(by.get(n) ?? []), h]) }
writeFileSync('public/openings.txt', [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([n, h]) => n + '|' + h.join(' ')).join('\n') + '\n')
console.log(by.size, 'noms,', all.size, 'positions')
