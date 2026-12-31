import { useEffect, useState } from 'react'

/** Installation comme une app, et fonctionnement sans connexion. */
type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let offer: Prompt | undefined
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
export const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export function boot() {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as Prompt; dispatchEvent(new Event('installable')) })
  addEventListener('appinstalled', () => { offer = undefined; dispatchEvent(new Event('installable')) })
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const go = () => void navigator.serviceWorker.register('/sw.js').catch(() => {})
  if (document.readyState === 'complete') go(); else addEventListener('load', go)
  // Un rappel touché ouvre la bonne page dans l'onglet déjà là.
  navigator.serviceWorker.addEventListener('message', (e) => { if (typeof e.data?.url === 'string') location.hash = e.data.url.split('#')[1] ?? '' })
}
export function useInstall() {
  const [, tick] = useState(0)
  useEffect(() => { const f = () => tick((n) => n + 1); addEventListener('installable', f); return () => removeEventListener('installable', f) }, [])
  return { can: !!offer, install: async () => { const o = offer; if (!o) return; await o.prompt(); if ((await o.userChoice).outcome === 'accepted') offer = undefined; tick((n) => n + 1) } }
}
