import { useEffect, useState } from 'react'

export const BOARDS: Record<string, [string, string]> = {
  Ardoise: ['#dfe3ee', '#8390b5'], Noyer: ['#eed9b6', '#b08560'], Forêt: ['#ebecd9', '#719367'], Océan: ['#dbe8ee', '#5f93ad'],
  Lavande: ['#e9e3f2', '#9683b8'], Sable: ['#f3ead8', '#cdb088'], Corail: ['#f6e3db', '#cb8573'], Graphite: ['#c9cbd0', '#7a7e88'],
}
export const PIECES = [
  { id: 'lisse', name: 'Lisses', credit: 'Lisses, dessinées pour ce site à partir de RhosGFX (CC0, domaine public)' },
  { id: 'cburnett', name: 'Classique', credit: 'Cburnett, par Colin M.L. Burnett (GPL v2 ou ultérieure)' },
  { id: 'merida', name: 'Merida', credit: 'Merida, par Armando Hernandez Marroquin (GPL v2 ou ultérieure)' },
  { id: 'chessnut', name: 'Chessnut', credit: 'Chessnut, par Alexis Luengas (Apache 2.0)' },
  { id: 'fantasy', name: 'Fantasy', credit: 'Fantasy, par Maurizio Monge (MIT)' },
  { id: 'rhosgfx', name: 'Rondes', credit: 'RhosGFX (CC0, domaine public)' },
]
const DEFAULTS = {
  mode: 'auto' as 'auto' | 'light' | 'dark',
  light: BOARDS.Ardoise[0], dark: BOARDS.Ardoise[1],
  pieces: 'lisse', coords: true, sound: true, speed: 170,
  bar: 'five' as 'five' | 'classic' | 'off', barSide: 'w' as 'w' | 'b',
  coach: true,
  side: 'w' as 'w' | 'b' | 'turn',
}
export type Settings = typeof DEFAULTS

export function load<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? '') } catch { return fallback }
}
export function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* stockage indisponible : le site marche quand même */ }
}

export function useSettings() {
  const [s, set] = useState<Settings>(() => {
    const old = load<Partial<Settings>>('reglages', {})
    // Une seule fois : les anciens réglages par défaut passent aux nouveaux.
    if (!load('version', 0)) {
      if (old.pieces === 'cburnett') delete old.pieces
      if (old.speed) old.speed = { 80: 110, 150: 110, 180: 260, 250: 260 }[old.speed] ?? DEFAULTS.speed
      save('version', 2)
    }
    return { ...DEFAULTS, ...old }
  })
  useEffect(() => {
    save('reglages', s)
    const root = document.documentElement.style
    root.colorScheme = s.mode === 'auto' ? 'light dark' : s.mode
    root.setProperty('--sl', s.light)
    root.setProperty('--sd', s.dark)
  }, [s])
  return [s, (p: Partial<Settings>) => set((o) => ({ ...o, ...p }))] as const
}
