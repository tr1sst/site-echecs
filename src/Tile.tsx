import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

/** Une grande touche : un dessin, un nom, quelques mots. */
export const Tile = ({ href, icon, art, title, sub, note, onClick, big }: { href: string; icon?: IconName; art?: ReactNode; title: string; sub: ReactNode; note?: string; onClick?: () => void; big?: boolean }) => (
  <a className={'tile' + (big ? ' big' : '')} href={href} onClick={onClick}>{art ?? <span className="glyph"><Icon name={icon!} /></span>}<span><strong>{title}</strong><small>{sub}</small>{note && <em>{note}</em>}</span></a>
)
