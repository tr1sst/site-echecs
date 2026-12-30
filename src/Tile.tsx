import type { ReactNode } from 'react'

/** Une grande carte : une illustration, un nom, quelques mots. */
export const Tile = ({ href, art, title, sub, note, onClick }: { href: string; art: ReactNode; title: string; sub: ReactNode; note?: string; onClick?: () => void }) => (
  <a className="tile" href={href} onClick={onClick}>{art}<span><strong>{title}</strong><small>{sub}</small>{note && <em>{note}</em>}</span></a>
)
