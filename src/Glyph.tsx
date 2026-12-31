import type { ReactNode } from 'react'

/* Un dessin par leçon : des pièces et des signes pleins, assemblés sur une grille de 48. */
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const line = (d: string, w = 3) => <path d={d} {...S} strokeWidth={w} />
const PARTS: Record<string, ReactNode> = {
  P: <path d="M12 2.500a3.900 3.900 0 0 1 2.700 6.700h1.300v2h-1.700c.3 3 1.500 4.800 3.200 6.600h-11c1.700-1.800 2.900-3.600 3.200-6.600H8v-2h1.300A3.900 3.900 0 0 1 12 2.500zM5 19h14v3H5z" />,
  R: <path d="M5.500 3h3v2.300h2V3h3v2.300h2V3h3v5.500l-2.200 1.700.7 7.600H7l.7-7.600-2.200-1.700zM4.500 19h15v3h-15z" />,
  B: <path d="M12 1.200a1.600 1.600 0 0 1 1.100 2.800c1.200.8 2.200 1.800 3 3L11.600 11.500l1.300 1.300 4.200-4.300c.4 1 .6 2 .6 3 0 2-1 3.500-2.300 4.500l.7 1.800H7.900L8.600 16c-1.300-1-2.300-2.500-2.300-4.500 0-3 2-5.800 4.600-7.500A1.600 1.600 0 0 1 12 1.200zM5 19h14v3H5z" />,
  N: <path d="M8.200 1.800l2.600 2C16.400 4 19 8.300 19 13.200v4.600H7.300c0-4 3.800-5 4.300-8.200l-3.800 2.200-1.300 1.500-2.700-1.600.2-2.600L7.600 5zM5 19h14.500v3H5z" />,
  Q: <path d="M3.200 5.500a1.500 1.500 0 1 1 1.900 1.400L8 10.500 8.600 5a1.500 1.500 0 1 1 1.500 0L12 9.500 13.900 5a1.500 1.500 0 1 1 1.500 0l.6 5.500 2.900-3.600a1.500 1.500 0 1 1 1.700.4L18 17.800H6L3.400 7.300z M5 19h14v3H5z" />,
  K: <path d="M10.800 1h2.400v1.800H15v2.200h-1.800v2c1-.9 2.300-1.300 3.700-1.100 2.900.4 4.500 3 3.900 5.700-.5 2.300-2.200 4.300-4 6.200H7.200c-1.800-1.900-3.500-3.900-4-6.200C2.600 8.900 4.200 6.300 7.100 5.900c1.400-.2 2.700.2 3.700 1.100V5H9V2.800h1.800zM5 19h14v3H5z" />,
  plus: line('M12 3v18M3 12h18', 5), hash: line('M9 3 7 21M17 3l-2 18M3.500 8.500h17M3 15.500h17', 3.6), x: line('M5 5l14 14M19 5 5 19', 4.5), equal: line('M4 8.500h16M4 15.500h16', 4.500),
  shield: <path d="M12 1.500l9 3.200v6.500c0 5.400-3.600 9.200-9 11.300-5.400-2.100-9-5.900-9-11.300V4.700z" />, wall: <path d="M2 5h9v6H2zM13 5h9v6h-9zM2 13h5v6H2zM9 13h7v6H9zM18 13h4v6h-4z" />,
  right: line('M3 12h16M13 5l7 7-7 7', 4), left: line('M21 12H5M11 5l-7 7 7 7', 4), up: line('M12 21V5M5 11l7-7 7 7', 4), down: line('M12 3v16M5 13l7 7 7-7', 4), swap: line('M3 8h16l-4-5M21 16H5l4 5', 3.4), dash: line('M3 12h18', 4), diag: line('M4 20 19 5M9 4h11v11', 4),
  fork: line('M12 22V13M12 13 4 4M12 13l8-9M4 11V4h7M20 11V4h-7', 3.2), split: line('M12 21V3M12 12 4 5M12 12l8-7', 3.2), ell: line('M6 3v13h13M14 11l5 5-5 5', 3.6), loop: line('M20 12a8 8 0 1 1-2.500-5.800M20 2v5h-5', 3.6),
  speed: line('M8 6h13M2 12h19M10 18h11', 2.8), clock: <><circle cx="12" cy="12" r="9.500" {...S} />{line('M12 6v6l4 3')}</>, eye: <><path d="M1 12c5.500-9 16.500-9 22 0-5.500 9-16.500 9-22 0z" {...S} /><circle cx="12" cy="12" r="3.600" /></>,
  scales: <><path d="M10.700 3h2.600v15H17v3H7v-3h3.700z" />{line('M4 6h16', 2.6)}<path d="M4 6l3.700 8a4 4 0 0 1-7.400 0zM20 6l3.700 8a4 4 0 0 1-7.400 0z" /></>, crown: <path d="M2 6l5 4 5-7 5 7 5-4-2 12H4zM4 19.500h16V22H4z" />,
  lock: <><path d="M4 10.500h16V22H4z" />{line('M7.500 10V7a4.500 4.500 0 0 1 9 0v3')}</>, star: <path d="M12 1.500l3.200 6.800 7.300.9-5.400 5.100 1.400 7.400L12 18l-6.500 3.700 1.400-7.400L1.500 9.200l7.300-.9z" />, target: <><circle cx="12" cy="12" r="9.500" {...S} /><circle cx="12" cy="12" r="4" /></>,
  bolt: <path d="M14 1 4 13.500h6L8.500 23 20 9.500h-6.500z" />, flag: <path d="M4 1.500h3v2c5-2.500 8 2.500 14 0v11c-6 2.500-9-2.500-14 0v8H4z" />, gift: <path d="M2 7h9v5H2zM13 7h9v5h-9zM3.500 13.500H11V22H3.500zM13 13.500h7.500V22H13zM12 6.500C8 6.500 5.500 5 6.500 2.800 7.600.8 11 2 12 5c1-3 4.400-4.200 5.500-2.200 1 2.200-1.500 3.700-5.500 3.700z" />,
  hand: <path d="M1 6.500C5 3 10 2 15 3.500l8 1.500v8l-8 .5c-3 .3-4 2.500-6.500 2.500-1.500 0-1.800-1.700-.6-2.700l3.600-3C8 11 5 12 3 12c-2.300 0-2.600-2.300-.8-3z" />, magnet: <path d="M3 2h6v10a3 3 0 0 0 6 0V2h6v10a9 9 0 0 1-18 0zM3 5h6M15 5h6" />, bomb: <><circle cx="10.500" cy="14" r="8.500" />{line('M16 8l3-3M19 5l2.500-1M19 5l.500 3', 2.4)}</>,
  smoke: <path d="M6 20a5 5 0 0 1-.5-10A6.500 6.500 0 0 1 18 8.500 5.800 5.800 0 0 1 18 20z" />, ship: <path d="M11 1h2v13h8.500l-3.500 7H6l-3.500-7H11zM14.500 3l6 9h-6zM9.500 5v7H4.500z" />, music: <path d="M8 3l13-2v15a3.800 3.800 0 1 1-3-3.700V6.200l-7 1.100v11.200A3.800 3.800 0 1 1 8 14.800z" />, coin: <><circle cx="12" cy="12" r="9.500" {...S} /><path d="M10 7h4v10h-4z" /></>, bear: <path d="M5 3a3.500 3.500 0 0 1 3.300 2.300 10 10 0 0 1 7.400 0A3.500 3.500 0 1 1 20.500 9c1 1.500 1.500 3 1.500 4.700C22 19 17.500 22 12 22S2 19 2 13.700C2 12 2.500 10.500 3.500 9A3.500 3.500 0 0 1 5 3z" />,
  tent: <path d="M12 3l11 18h-7l-4-8-4 8H1z" />, sun: <><circle cx="12" cy="12" r="5" />{line('M12 1.500v2M12 20.500v2M1.500 12h2M20.500 12h2M4.500 4.500 6 6M18 18l1.500 1.500M19.500 4.500 18 6M6 18l-1.500 1.500', 2.6)}</>, map: line('M3 20c4 0 3-7 8-7s3-8 9-8M3 20h.01M16 2l5 3-3 5', 3.2), stairs: line('M2 21h5v-5h5v-5h5V6h5', 3.6), bridge: line('M2 20v-9c5-9 15-9 20 0v9M2 13h20M8 13v7M16 13v7', 3), seven: line('M5 4h14L10 21', 4.6), eight: <><circle cx="12" cy="7" r="4.300" {...S} strokeWidth={3.6} /><circle cx="12" cy="16.500" r="5" {...S} strokeWidth={3.6} /></>,
  egg: line('M3 4v17M9.500 4v17M16 4v17M21 8v9', 3.4), corner: line('M4 3v17h17', 4), zero: <circle cx="12" cy="12" r="8" {...S} strokeWidth={4} />, square: <path d="M3 3h18v18H3z" {...S} strokeDasharray="1 5.500" />,
}
/** « signe@x,y*taille », et ~ devant pour un signe en retrait. */
export const MIX: Record<string, string> = {
  'regles-but': 'K@2,8*1.5 K@24,20*.95 hash@28,2*.75', 'regles-pion': 'P@9,8*1.25 up@30,4*.7', 'regles-tour': 'R@6,6*1.500', 'regles-fou': 'B@6,6*1.500', 'regles-dame': 'Q@6,6*1.500', 'regles-cavalier': 'N@6,6*1.500', 'regles-roi': 'K@6,6*1.500',
  valeur: 'scales@5,5*1.600', gratuit: 'gift@6,6*1.500', 'regles-defense': 'P@2,8*1.35 shield@24,16*1',
  'regles-echec': 'plus@6,6*1.500', parer: 'shield@5,4*1.600', 'regles-mat': 'hash@6,6*1.500', 'regles-pat': 'K@3,10*1.350 equal@28,4*.75', 'regles-roque': 'K@1,8*1.350 R@24,14*1.100', 'regles-promotion': 'P@1,18*1.050 Q@22,5*1.100 up@8,2*.6', 'regles-passant': 'P@1,8*1.300 ~P@27,4*.8 x@27,26*.7',
  debut: 'hand@10,2*1.300 P@4,20*1.050', sortir: 'N@16,8*1.350 speed@0,18*.7', regards: 'eye@5,5*1.600', menace: 'bolt@2,6*1.300 P@25,16*1', compter: 'P@0,4*.85 P@14,4*.85 P@28,4*.85 equal@15,28*.7', temps: 'clock@5,5*1.600', f7: 'target@4,4*1.200 P@25,20*1', couloir: 'K@13,2*.95 wall@8,24*1.300', mats: 'crown@3,3*1.050 hash@24,22*.95', '>deux-tours': 'R@0,8*1.300 R@20,14*1.100',
  fourchette: 'fork@4,2*1.150 N@17,22*1', 'fourchette-dame': 'fork@4,2*1.150 Q@17,22*1', clouage: 'B@0,18*1 P@20,8*.95 lock@29,24*.75', enfilade: 'Q@0,6*.95 K@25,6*.95 right@7,30*.75 dash@22,30*.75', 'double-menace': 'bolt@2,5*1.300 bolt@23,12*1', piegee: 'Q@13,15*.95 square@4,4*1.650',
  soutien: 'Q@4,2*1.150 P@19,23*1', etouffe: 'smoke@2,2*1.500 N@20,20*1.100', arabe: 'N@0,4*1.150 R@21,18*1.150', anastasie: 'N@1,14*1.150 corner@22,4*1', boden: 'B@0,8*1.200 B@20,8*1.200 x@16,32*.6', opera: 'music@5,5*1.600', 'mat-dame': 'Q@0,4*1.150 K@22,18*1.050', '>dame': 'Q@1,8*1.400 star@30,4*.7',
  imbecile: 'bomb@5,5*1.600', legal: 'gift@1,1*1 N@17,14*1.300', foie: 'N@0,2*1.150 target@23,21*1', russe: 'bear@5,5*1.600', caro: 'N@1,4*1.250 smoke@24,24*.9', elephant: 'B@0,6*1.250 lock@24,18*.95', shilling: 'coin@5,5*1.600',
  decouverte: 'tent@0,14*1.300 eye@20,2*1.100', double: 'plus@0,3*1.050 plus@20,18*1.100', deviation: 'ell@2,2*1.050 K@21,20*1.050', attirer: 'magnet@5,5*1.600', surcharge: 'R@12,17*1.200 ~P@0,2*.7 ~P@30,2*.7 split@15,0*.7', defenseur: 'shield@1,3*1.350 x@24,22*.9', perpetuel: 'loop@5,5*1.600', 'promotion-cavalier': 'P@1,18*1.050 N@21,5*1.150 up@8,2*.6',
  plan: 'map@5,5*1.600', 'avant-poste': 'flag@21,1*1 N@2,14*1.300', colonne: 'R@1,10*1.350 up@28,8*.85', septieme: 'R@0,8*1.350 seven@26,8*.9', pions: 'P@0,16*1.050 P@14,4*1.050 P@27,16*1', passe: 'P@2,12*1.350 speed@27,8*.75 up@28,26*.65', fou: 'B@0,2*1.150 sun@22,20*1.050', echanger: 'swap@5,5*1.600',
  'mat-tour': 'R@0,4*1.150 K@22,18*1.050', '>tour': 'R@1,8*1.400 star@30,4*.7', opposition: 'K@0,10*1.050 K@24,10*1.050 dash@17,38*.6', '>pion': 'K@0,4*1.150 P@23,18*1.050', carre: 'square@3,3*1.750 P@14,14*.85', percee: 'wall@2,24*1 P@24,4*1.150 up@6,2*.8', derriere: 'R@0,20*1.050 P@25,4*.95 diag@13,17*.6', 'mauvais-fou': 'B@2,4*1.300 lock@27,22*.85', lucena: 'bridge@4,5*1.650', '>lucena': 'bridge@0,16*1.150 R@24,2*.95', philidor: 'wall@6,2*1.500 R@15,28*.75', '>philidor': 'shield@0,2*1.250 R@23,18*1.050', '>fous': 'B@0,6*1.300 B@20,12*1.200',
}
/** Le dessin d'une étape. Exercices : le dessin de la leçon et un « ? ». Parties : la main qui joue et le nombre. */
export function Glyph({ id }: { id: string }) {
  const k = id[0], set = k === '!', games = k === '*', mix = (games ? 'hand@8,0*1.250 P@3,19*1.050' : MIX[set ? id.slice(1) : id]) ?? 'P@6,6*1.500'
  return (
    <svg className="glyph" viewBox="0 0 48 48" aria-hidden>
      <g fill="currentColor" transform={set ? 'translate(-3 -3) scale(.86)' : undefined}>{mix.split(' ').map((p, i) => { const [, soft, name, x, y, z] = p.match(/^(~?)(\w+)@([\d.]+),([\d.]+)\*([\d.]+)$/)!; return <g key={i} opacity={soft ? .6 : 1} transform={`translate(${x} ${y}) scale(${z})`}>{PARTS[name]}</g> })}</g>
      {(set || games) && <g className="mark"><circle cx="37" cy="36" r="11.500" /><text x="37" y="42" textAnchor="middle">{set ? '?' : id.slice(1)}</text></g>}
    </svg>
  )
}
export const drawn = (id: string) => id[0] === '*' || (id[0] === '!' ? id.slice(1) : id) in MIX
