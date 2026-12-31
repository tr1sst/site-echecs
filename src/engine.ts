import { guarded, locked } from './lock'
import { parseInfo, type Line } from './levels'

type Job = { fen?: string; moves: string[]; go: string; options: string[]; info?: (l: Line) => void; done?: (best: string, lines: Line[]) => void }

/** Un Stockfish dans son propre Web Worker. Une nouvelle demande remplace la précédente. */
export class Engine {
  private w: Worker
  private job?: Job
  private next?: Job
  private lines: Line[] = []

  constructor(onFail: () => void) {
    this.w = new Worker('/engine/stockfish-19-lite-single.js')
    this.w.onerror = onFail
    this.w.onmessage = (e) => this.read(String(e.data))
    this.w.postMessage('uci')
  }
  ask(job: Job) {
    // Anti-triche : jamais de Stockfish pendant une partie en ligne, dans aucun onglet.
    if (locked()) return () => {}
    if (guarded(job.fen, job.moves)) { dispatchEvent(new Event('lente')); return () => {} }
    this.next = job
    if (this.job) this.w.postMessage('stop')
    else this.start()
    return () => {
      if (this.next === job) this.next = undefined
      if (this.job === job) { job.info = job.done = undefined; this.w.postMessage('stop') }
    }
  }
  quit() { this.w.terminate() }

  private start() {
    const j = (this.job = this.next)
    this.next = undefined
    this.lines = []
    if (!j) return
    for (const o of j.options) this.w.postMessage(o)
    this.w.postMessage('position ' + (j.fen ? 'fen ' + j.fen : 'startpos') + (j.moves.length ? ' moves ' + j.moves.join(' ') : ''))
    this.w.postMessage('go ' + j.go)
  }
  private read(l: string) {
    const j = this.job
    if (!j) return
    const i = parseInfo(l)
    if (i) {
      this.lines[i.n - 1] = i.line
      if (i.n === 1 && !this.next) j.info?.(i.line)
    } else if (l.startsWith('bestmove')) {
      const superseded = this.next
      const lines = this.lines
      this.start()
      if (!superseded) j.done?.(l.split(' ')[1], lines.filter(Boolean))
    }
  }
}
