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
  'Vulture Defense': 'Défense du vautour', 'Lemming Defense': 'Défense du lemming', 'Czech Defense': 'Défense tchèque', 'Basque Opening': 'Ouverture basque', 'Australian Defense': 'Défense australienne', 'Irish Gambit': 'Gambit irlandais', 'Slav Indian': 'Slave indienne', 'Amazon Attack': 'Attaque amazone', 'East Indian Defense': 'Défense est-indienne',
}
const TERM = {
  Main: 'principale', Exchange: 'd’échange', Advance: 'd’avance', Classical: 'classique', Modern: 'moderne', Open: 'ouverte', Closed: 'fermée', Dragon: 'du Dragon', Normal: 'normale', Orthodox: 'orthodoxe', Symmetrical: 'symétrique', English: 'anglaise', Berlin: 'berlinoise', Spanish: 'espagnole', Scotch: 'écossaise',
  Accelerated: 'accélérée', Yugoslav: 'yougoslave', Fianchetto: 'du fianchetto', 'Four Knights': 'des quatre cavaliers', 'Two Knights': 'des deux cavaliers', 'Three Knights': 'des trois cavaliers', "King's Knight": 'du cavalier roi', "Bishop's": 'du fou', 'Four Pawns': 'des quatre pions', Austrian: 'autrichienne', Czech: 'tchèque', Indian: 'indienne',
  Traditional: 'traditionnelle', Quiet: 'tranquille', Russian: 'russe', Old: 'ancienne', Center: 'du centre', Central: 'centrale', Wing: 'de l’aile', Double: 'double', Delayed: 'différée', Positional: 'positionnelle', Vienna: 'viennoise', Sicilian: 'sicilienne', Scandinavian: 'scandinave', Dutch: 'hollandaise', London: 'de Londres', Knight: 'du cavalier', Bishop: 'du fou',
  'Accelerated Dragon': 'du Dragon accéléré', 'Fried Liver': 'Fegatello', 'Old Sicilian': 'ancienne', 'Hyperaccelerated Dragon': 'du Dragon hyperaccéléré', 'Two Knights Defense': 'des deux cavaliers', Petersburg: 'de Saint-Pétersbourg', "King's English": 'du pion roi', 'Poisoned Pawn': 'du pion empoisonné', Moscow: 'de Moscou', "King's Indian": 'est-indienne', 'Neo-Modern': 'néo-moderne', 'Spanish Exchange': 'd’échange', Scheveningen: 'Scheveningue', Hungarian: 'hongroise', Swiss: 'suisse', Portuguese: 'portugaise', French: 'française', Italian: 'italienne', Catalan: 'catalane', Slav: 'slave', 'Semi-Slav': 'semi-slave', Gothic: 'gothique', Danish: 'danoise', Reversed: 'inversée', Mainline: 'principale',
  Knights: 'du cavalier roi', 'Modern Variations': 'moderne', "Queen's Knight": 'du cavalier dame', "King's Knight's": 'du cavalier roi', "King's Bishop": 'du fou roi', 'Semi-Classical': 'semi-classique', 'Double Fianchetto': 'du double fianchetto', 'Two Pawns': 'des deux pions', 'Three Pawns': 'des trois pions', 'Three Pawn': 'des trois pions', 'Six Pawns': 'des six pions',
  'Anglo-Indian': 'anglo-indienne', 'Anglo-Slav': 'anglo-slave', 'Anglo-Scandinavian': 'anglo-scandinave', 'Anglo-Dutch': 'anglo-hollandaise', 'Anglo-Grünfeld': 'anglo-Grünfeld', 'Benoni-Indian': 'Benoni-indienne', 'Nimzo-English': 'nimzo-anglaise', 'Nimzo-Dutch': 'nimzo-hollandaise', 'Nimzo-American': 'nimzo-américaine',
  Norwegian: 'norvégienne', Ukrainian: 'ukrainienne', Swedish: 'suédoise', American: 'américaine', Argentine: 'argentine', Argentinian: 'argentine', Romanian: 'roumaine', Bulgarian: 'bulgare', German: 'allemande', Polish: 'polonaise', Endgame: 'de la finale', 'New York': 'de New York', Copenhagen: 'de Copenhague', "Queen's Indian": 'ouest-indienne', 'Old Indian': 'vieille-indienne', 'Old Benoni': 'de l’ancienne Benoni', 'Tartakower-Indian': 'Tartakower indienne',
  'Rare Defenses': 'rare', 'Standard Development': 'classique', Standard: 'classique', Short: 'courte', Long: 'longue', Sharp: 'tranchante', Dynamic: 'dynamique', Fluid: 'fluide', Flexible: 'souple', 'Neo-Classical': 'néo-classique', Kingside: 'de l’aile roi', Queenside: 'de l’aile dame', 'Queenside Fianchetto': 'du fianchetto dame', 'Kingside Fianchetto': 'du fianchetto roi', 'Queen Fianchetto': 'du fianchetto dame', 'Immediate Fianchetto': 'du fianchetto immédiat', 'Delayed Fianchetto': 'du fianchetto différé', 'Deferred Fianchetto': 'du fianchetto différé', 'Classical Fianchetto': 'du fianchetto classique',
  'Pawn Push': 'de la poussée', 'Pawn Storm': 'de l’assaut de pions', 'Pawn Center': 'du centre de pions', 'Small Center': 'du petit centre', 'Big Center': 'du grand centre', "Queen's Pawn": 'du pion dame', 'Bishop Sacrifice': 'du sacrifice de fou', 'Delayed Bishop Sacrifice': 'du sacrifice de fou différé', 'Berlin Wall': 'du mur de Berlin', 'Open Berlin': 'berlinoise ouverte', 'Closed Berlin': 'berlinoise fermée', 'Spanish Wing': 'espagnole de l’aile', 'Modern Bc4': 'moderne avec le fou en c4', 'King Walk': 'de la marche du roi', 'Delayed Exchange': 'd’échange différé', 'Wayward Queen': 'de la dame précoce', 'Italian Four Knights': 'italienne des quatre cavaliers', 'Modern Exchange': 'd’échange moderne', 'Classical Tarrasch': 'Tarrasch classique', 'Modern Steinitz': 'Steinitz moderne', 'Dragon Transfer': 'vers le Dragon',
}
const KIND = { Variation: 'variante', Attack: 'attaque', Defense: 'défense', Gambit: 'gambit', Line: 'ligne', System: 'système', Countergambit: 'contre-gambit', Counterattack: 'contre-attaque', Formation: 'formation', Trap: 'piège', Opening: 'ouverture', Game: 'partie' }
const MALE = { ouverte: 'ouvert', fermée: 'fermé', anglaise: 'anglais', berlinoise: 'berlinois', espagnole: 'espagnol', écossaise: 'écossais', accélérée: 'accéléré', autrichienne: 'autrichien', indienne: 'indien', traditionnelle: 'traditionnel', ancienne: 'ancien', centrale: 'central', différée: 'différé', positionnelle: 'positionnel', viennoise: 'viennois', sicilienne: 'sicilien', hollandaise: 'hollandais', principale: 'principal', normale: 'normal', hongroise: 'hongrois', 'est-indienne': 'est-indien', italienne: 'italien', française: 'français', catalane: 'catalan', danoise: 'danois', portugaise: 'portugais' }
/** Les préfixes anglais les plus courants : « Accelerated X » devient « X accélérée », « Anti-X » reste « anti-X ». */
function term(p) {
  if (TERM[p]) return TERM[p]
  const m = /^(Accelerated|Delayed|Deferred|Reversed|Double|Extended) (.+)$/.exec(p)
  if (m) return `${term(m[2])} ${{ Accelerated: 'accélérée', Delayed: 'différée', Deferred: 'différée', Reversed: 'inversée', Double: 'double', Extended: 'étendue' }[m[1]]}`
  return /^Anti-/.test(p) ? 'anti-' + term(p.slice(5)) : p
}
function part(p) {
  let end = ''
  p = p.replace(/ (Accepted|Declined|Deferred|Reversed)$/, (_, x) => { end = { Accepted: ' accepté', Declined: ' refusé', Deferred: ' différé', Reversed: ' inversé' }[x]; return '' })
  if (p === 'Giuoco Pianissimo' || p === 'Giuoco Piano') return p
  const m = /^(.*) (\w+)$/.exec(p), kind = m && KIND[m[2]]
  if (!kind) { const t = term(p); return (t !== p ? 'variante ' + t : p) + end }
  const male = /gambit|système|piège/.test(kind)
  let t = term(m[1])
  if (male) t = MALE[t] ?? t.replace(/ (accélérée|différée|inversée|étendue)$/, (x) => x.slice(0, -1))
  else end = end.replace(/é$/, 'ée')
  return `${kind} ${t}${end}`
}
function french(name) {
  // Le nom que tout le monde emploie, dès que le fianchetto est annoncé. Avec d5 ensuite, la partie devient une Grünfeld.
  if (name === 'Indian Defense: West Indian Defense') return 'Défense est-indienne'
  const [f, rest = ''] = name.replace(/Anderssen's/, 'Anderssen').split(': ')
  let family = FAMILY[f] ?? FAMILY[f.replace(/,.*/, '')] ?? f.replace(/,.*/, '').replace(/ (Accepted|Declined)$/, (_, x) => (x === 'Accepted' ? ' accepté' : ' refusé')).replace(/^(.*) (Defense|Opening|Attack|Gambit|System|Countergambit)( .*)?$/, (_, a, k, z) => { const n = KIND[k]; return n[0].toUpperCase() + n.slice(1) + ' ' + a + (z ?? '') })
  // Les précisions du type « with Bf5 » n'apportent rien à un débutant.
  const bits = rest.split(', ').filter((x) => x && x !== 'Rare Defenses' && !/^with |^\d|^[a-hKQRBN][a-h1-8x]*\d|[Ll]ine$/.test(x) || x === 'Main Line').slice(0, 2).map(part)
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
