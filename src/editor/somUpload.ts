// O som do quadro do Upload (o vídeo que toca na etapa Upload) passando por dois medidores, esquerdo e direito, para o
// medidor de pico da linha do tempo. Um vídeo ligado aqui só sai por aqui (é para sempre): o som continua indo para a
// caixa de som do jeito que é, sem tratamento.
interface SomUpload {
  ctx: AudioContext
  canais: [AnalyserNode, AnalyserNode]
  lados: ChannelSplitterNode
  ligados: WeakSet<HTMLVideoElement>
}
let som: SomUpload | null = null

function criar(): SomUpload {
  const ctx = new AudioContext({ latencyHint: 'interactive' })
  const canal = () => {
    const a = ctx.createAnalyser()
    a.fftSize = 1024
    a.smoothingTimeConstant = 0
    return a
  }
  const lados = ctx.createChannelSplitter(2)
  const canais: [AnalyserNode, AnalyserNode] = [canal(), canal()]
  lados.connect(canais[0], 0)
  lados.connect(canais[1], 1)
  return { ctx, canais, lados, ligados: new WeakSet() }
}

/** Liga o vídeo do quadro aos medidores (uma vez por vídeo) e acorda o som, se estiver parado. */
export function ligarSomUpload(v: HTMLVideoElement) {
  try {
    som ??= criar()
    if (!som.ligados.has(v)) {
      const src = som.ctx.createMediaElementSource(v)
      src.connect(som.ctx.destination)
      src.connect(som.lados)
      som.ligados.add(v)
    }
    if (som.ctx.state === 'suspended') void som.ctx.resume()
  } catch (e) {
    // sem medidor o vídeo toca igual
    console.warn('medidor do Upload', e)
  }
}

export const somUpload = () => som
