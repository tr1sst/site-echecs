import { Chess } from 'chess.js'
import { expect, test } from 'vitest'
import { understand, wonders } from './demande'
import { habit, REPERTOIRE, wished } from './repertoire'

test('chaque ouverture du répertoire se joue vraiment', () => {
  for (const o of REPERTOIRE) for (const l of o.lines) { const g = new Chess(); for (const m of l.moves) expect(g.move(m).san, `${o.id} ${m}`).toBe(m) }
})
test('le coach comprend les demandes simples', () => {
  expect(understand('joue la Française contre moi')).toMatchObject({ open: 'francaise', mine: false, color: 'w' })
  expect(understand('je veux jouer la sicilienne')).toMatchObject({ open: 'sicilienne', mine: true, color: 'b' })
  expect(understand('Je veux m’entraîner contre le système de Londres')).toMatchObject({ open: 'londres', mine: false, color: 'b' })
  expect(understand('la Najdorf stp')?.open).toBe('sicilienne/0')
  expect(understand('Joue plus fort')?.by).toBe(200)
  expect(understand('c’est trop dur')?.by).toBe(-200)
  expect(understand('niveau 1400 avec les noirs')).toMatchObject({ level: 1400, color: 'b' })
  expect(understand('attaque-moi')?.taste).toBe('attack')
  expect(understand('qui a l’avantage ?')?.ask).toBe('edge')
  expect(understand('blabla')).toBeUndefined()
})
test('toutes les ouvertures demandées existent', () => {
  for (const t of ['gambit dame accepté', 'gambit dame refusé', 'gambit dame', 'gambit du roi', 'gambit écossais', 'evans', 'fegatello', 'berlinoise', 'dragon', 'winawer', 'stonewall', 'nimzo', 'est-indienne', 'ouest-indienne', 'réti', 'grünfeld', 'benko', 'bird', 'colle', 'partie du fou', 'caro-kann', 'catalane'])
    expect(wished(understand(t)?.open)?.lines[0].moves.length, t).toBeGreaterThan(5)
})
test('il joue ce qu’on demande, sinon il varie', () => {
  expect(habit(['e4'], 400, 'francaise')).toBe('e6')
  expect(habit(['e4', 'e6', 'd4'], 400, 'francaise')).toBe('d5')
  const seen = new Set(Array.from({ length: 300 }, () => habit(['e4'], 1500)))
  expect(seen.size).toBeGreaterThan(6)
  expect(new Set(Array.from({ length: 300 }, () => habit([], 1500))).size).toBeGreaterThan(4)
})
test('les questions vont à l’IA, les ordres restent ici', () => {
  for (const t of ['Donne-moi un conseil', 'Un conseil ?', 'Pourquoi il a joué ça ?', 'Comment attaquer son roi ?', 'Mon cavalier est bien placé ?', 'Que dois-je surveiller ?']) expect(wonders(t), t).toBe(true)
  for (const t of ['Joue la française', 'Attaque-moi', 'Joue plus fort', 'Qui est mieux ?', 'Quel est mon plan ?', 'Je propose nulle', 'Surprends-moi']) expect(wonders(t), t).toBe(false)
})
