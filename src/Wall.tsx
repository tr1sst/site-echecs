import type { ReactNode } from 'react'

/** Une limite du jour est atteinte : ce qui reste ouvert d'abord, Plus ensuite. */
export const Wall = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="coach wall"><p className="status" role="status">{title}</p>{children}<a className="soft small" href="#plus">Sans limite avec InCheck Plus</a></section>
)
