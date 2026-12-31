let ctx: AudioContext | undefined
/** Sons courts générés par le navigateur : aucun fichier à télécharger. */
export function play(kind: 'move' | 'capture' | 'check' | 'end') {
  try {
    ctx ??= new AudioContext()
    void ctx.resume()
    const notes = { move: [240], capture: [170, 130], check: [440, 560], end: [392, 330, 262] }[kind]
    const gap = kind === 'end' ? 0.16 : 0.06
    notes.forEach((f, i) => {
      const t = ctx!.currentTime + i * gap, o = ctx!.createOscillator(), g = ctx!.createGain()
      o.type = 'triangle'
      o.frequency.setValueAtTime(f, t)
      g.gain.setValueAtTime(0.18, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + (kind === 'end' ? 0.35 : 0.09))
      o.connect(g).connect(ctx!.destination)
      o.start(t)
      o.stop(t + 0.4)
    })
  } catch { /* pas de son disponible */ }
}

/** Petite vibration quand une pièce se pose. L'iPhone ne le permet pas aux sites. */
export const canBuzz = () => 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches
export const buzz = (kind: 'move' | 'capture' | 'win') => { try { if (canBuzz()) navigator.vibrate({ move: 12, capture: 28, win: [30, 60, 30, 60, 90] }[kind]) } catch { /* refusé par le téléphone */ } }
