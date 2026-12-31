// Voix du coach, calculée dans le navigateur : texte -> phonèmes (eSpeak NG) -> son (modèle Piper). Rien n'est envoyé ailleurs.
let ready
const SIZES = { 'fr.onnx': 21992217, 'ort.wasm': 14848852 }
let got = 0
const total = Object.values(SIZES).reduce((a, b) => a + b)
async function grab(name) {
  const r = await fetch('/voix/' + name)
  if (!r.ok) throw new Error(name + ' ' + r.status)
  if (!SIZES[name] || !r.body) return r.arrayBuffer()
  const parts = [], rd = r.body.getReader()
  for (let n = 0; ;) {
    const { done, value } = await rd.read()
    if (done) break
    parts.push(value); got += value.length
    if (got - n > 4e5) { n = got; postMessage({ progress: Math.min(.99, got / total) }) }
  }
  return new Blob(parts).arrayBuffer()
}
async function boot() {
  const [ort, espeak, ids, model, wasm, say] = await Promise.all([import('/voix/ort.mjs'), import('/voix/espeak.js'), fetch('/voix/sons.json').then((r) => r.json()), grab('fr.onnx'), grab('ort.wasm'), grab('espeak.wasm').then((b) => WebAssembly.compile(b))])
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmBinary = wasm
  const session = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] })
  return { ort, session, ids, espeak: espeak.default, say }
}
async function phonemes({ espeak, say }, text) {
  const m = await espeak({
    arguments: ['--phonout', 'g', '-q', '-b', '1', '--ipa=3', '-v', 'fr', text], print() {}, printErr() {},
    instantiateWasm: (imports, done) => { WebAssembly.instantiate(say, imports).then((i) => done(i, say)); return {} },
  })
  const lines = m.FS.readFile('g', { encoding: 'utf8' }).replace(/\([a-z-]+\)/g, '').split('\n').map((x) => x.trim()).filter(Boolean)
  // eSpeak rend une ligne par morceau de phrase : on remet la ponctuation, qui donne l'intonation.
  const marks = text.match(/[,;:.!?…]+(?=\s|$)/g) ?? []
  return lines.map((l, i) => l + (i === lines.length - 1 ? (marks.at(-1) ?? '.')[0].replace('…', '.') : lines.length === marks.length ? marks[i][0].replace('…', '.') : ',')).join(' ')
}
onmessage = async ({ data: { id, text, sid, slow } }) => {
  try {
    const k = await (ready ??= boot())
    if (!text) return postMessage({ id, ok: true })
    const seq = [k.ids['^'], k.ids._]
    for (const c of (await phonemes(k, text)).normalize('NFD').replace(/[\u200d\u0361]/g, '')) if (k.ids[c] !== undefined) seq.push(k.ids[c], k.ids._)
    seq.push(k.ids.$)
    const T = k.ort.Tensor, big = (a) => new T('int64', BigInt64Array.from(a, BigInt), [a.length])
    const out = await k.session.run({ input: new T('int64', BigInt64Array.from(seq, BigInt), [1, seq.length]), input_lengths: big([seq.length]), scales: new T('float32', Float32Array.of(.6, slow, .75), [3]), sid: big([sid]) })
    const pcm = Float32Array.from(Object.values(out)[0].data)
    postMessage({ id, pcm }, [pcm.buffer])
  } catch (e) { postMessage({ id, error: String(e) }) }
}
