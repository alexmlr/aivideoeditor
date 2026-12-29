// Leitura dos vídeos no navegador (o arquivo nunca sai do computador do usuário).
// Mesma lógica do protótipo: <video> + Canvas para duração, resolução e miniatura; Mediabunny para o áudio
// e para a cópia leve da prévia quando o navegador não toca o formato (ex.: câmera Sony XAVC).
import type * as Mediabunny from 'mediabunny'

export interface Sonda {
  url: string
  ok: boolean
  dur?: number
  w?: number
  h?: number
  thumb?: string
}

/** Duração, resolução e uma miniatura (a 10% do vídeo). `ok` = o navegador consegue tocar o arquivo. */
export async function sondar(file: Blob): Promise<Sonda> {
  const r = await sondarVideo(file)
  // o <video> não soube a duração (ex.: WebM gravado no navegador): lê do arquivo com a Mediabunny
  if (!(r.dur && isFinite(r.dur) && r.dur > 0)) {
    try {
      const M = await import('mediabunny')
      const d = await new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) }).computeDuration()
      if (d > 0) r.dur = d
    } catch {
      /* fica sem duração até a extração do áudio */
    }
  }
  return r
}

/**
 * Os <video> fora da página que estão sendo lidos. Sem uma referência a eles, o navegador pode descartar um no meio da leitura, e os
 * avisos dele nunca chegariam.
 */
const abertos = new Set<HTMLVideoElement>()
/** Quanto esperar o cabeçalho de um arquivo e, depois, um quadro qualquer dele (ms). */
const ESPERA_ABRIR = 20000
const ESPERA_QUADRO = 8000
/** Sem o quadro do <video> depois disto (ms), ele é lido também direto do arquivo. */
const ESPERA_PLACA = 2500
export const SEM_IMAGEM = 'O navegador não entregou a imagem do vídeo agora. Tente de novo em instantes.'

/** Abre um vídeo fora da página, parado e sem som, para ler quadros dele (quadroEm). Quem abre, fecha com fecharVideo. */
export async function abrirVideo(url: string, erro = 'Não deu para abrir o vídeo.'): Promise<HTMLVideoElement> {
  const v = document.createElement('video')
  abertos.add(v)
  v.muted = true
  v.preload = 'auto'
  v.src = url
  let limite = 0
  try {
    await new Promise<void>((ok, ruim) => {
      const falhou = () => ruim(new Error(erro))
      v.onloadedmetadata = () => ok()
      v.onerror = falhou
      limite = window.setTimeout(falhou, ESPERA_ABRIR)
    })
    return v
  } catch (e) {
    fecharVideo(v)
    throw e
  } finally {
    clearTimeout(limite)
  }
}
/** A duração (s). Um vídeo gravado no navegador não a traz no arquivo: indo até o fim, o Chrome descobre (0 = não deu para saber). */
export async function duracaoDe(v: HTMLVideoElement): Promise<number> {
  if (!isFinite(v.duration))
    await new Promise<void>((ok) => {
      const fim = () => {
        clearTimeout(limite)
        v.ondurationchange = null
        ok()
      }
      const limite = window.setTimeout(fim, 6000)
      v.ondurationchange = () => isFinite(v.duration) && fim()
      v.currentTime = 1e9
    })
  return isFinite(v.duration) ? v.duration : 0
}
export function fecharVideo(v: HTMLVideoElement) {
  abertos.delete(v)
  v.onerror = null
  v.removeAttribute('src')
  v.load()
}

/**
 * Leva um <video> parado ao instante t e espera o quadro de lá dar para desenhar. No Chrome, o "seeked" pode chegar um pouco antes do
 * quadro: o canvas sairia vazio (preto no JPEG) ou com o quadro de antes. Devolve se há o que desenhar: às vezes o Chrome para de decodificar
 * por um tempo, e o <video> fica procurando o quadro sem nunca achar.
 */
export function quadroEm(v: HTMLVideoElement, t: number): Promise<boolean> {
  return new Promise((ok) => {
    let aviso = 0
    let fim = 0
    const pronto = (tem: boolean) => {
      clearTimeout(fim)
      clearTimeout(limite)
      v.cancelVideoFrameCallback(aviso)
      v.removeEventListener('seeked', chegou)
      ok(tem)
    }
    // (numa aba escondida o navegador não avisa do quadro: um respiro depois da busca basta)
    const chegou = () => {
      fim = window.setTimeout(() => pronto(true), 400)
    }
    const espera = () => {
      aviso = v.requestVideoFrameCallback((_, q) => (Math.abs(q.mediaTime - t) < 0.1 ? pronto(true) : espera()))
    }
    // (não chegou: não dá para esperar para sempre)
    const limite = window.setTimeout(() => pronto(v.readyState >= 2 && !v.seeking), ESPERA_QUADRO)
    espera()
    v.addEventListener('seeked', chegou, { once: true })
    v.currentTime = t
  })
}

/** Um quadro lido direto do arquivo, pelo processador: não depende do <video> nem da placa de vídeo. null = não deu (há formato que só a placa abre). */
async function quadroDoArquivo(file: Blob, t: number, largura: number): Promise<HTMLCanvasElement | OffscreenCanvas | null> {
  const M = await import('mediabunny')
  const inp = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) })
  try {
    const faixa = await inp.getPrimaryVideoTrack()
    if (!faixa) return null
    const sink = new M.CanvasSink(faixa, { width: largura, decoderOptions: { hardwareAcceleration: 'prefer-software' } })
    return (await sink.getCanvas((await faixa.getFirstTimestamp()) + t))?.canvas ?? null
  } catch {
    return null
  } finally {
    ;(inp as unknown as { dispose?: () => void }).dispose?.()
  }
}

/**
 * O quadro do instante t de um vídeo aberto, para desenhar. É o do <video>; se ele demora, entra também o lido do arquivo, e vale o que chegar
 * antes. null = nenhum dos dois: melhor ficar sem imagem do que com uma preta.
 */
export async function quadroDe(v: HTMLVideoElement, file: Blob, t: number, largura: number): Promise<CanvasImageSource | null> {
  const doVideo = quadroEm(v, t).then((tem) => (tem ? v : null))
  const cedo = await Promise.race([doVideo, new Promise<undefined>((ok) => setTimeout(ok, ESPERA_PLACA))])
  if (cedo) return cedo
  const seVier = <T>(p: Promise<T | null>): Promise<T> => p.then((q) => q ?? Promise.reject(new Error(SEM_IMAGEM)))
  const basta = new Promise<null>((ok) => setTimeout(() => ok(null), ESPERA_QUADRO))
  return Promise.race([basta, Promise.any<CanvasImageSource>([seVier(doVideo), seVier(quadroDoArquivo(file, t, largura))]).catch(() => null)])
}

/** null = não há quadro ali. O canvas é sempre o mesmo. */
type QuadroLido = HTMLCanvasElement | OffscreenCanvas | HTMLVideoElement | null
/** Os quadros nos tempos dados (em ordem), abrindo o arquivo pacote a pacote: o jeito rápido, pela placa de vídeo ou pelo processador. */
async function* quadrosPorPacotes(Mb: typeof Mediabunny, faixa: Mediabunny.InputVideoTrack, tempos: number[], largura: number, semPlaca: boolean): AsyncGenerator<QuadroLido> {
  const inicio = await faixa.getFirstTimestamp()
  const sink = new Mb.CanvasSink(faixa, { width: largura, poolSize: 1, ...(semPlaca && { decoderOptions: { hardwareAcceleration: 'prefer-software' as const } }) })
  for await (const q of sink.canvasesAtTimestamps(tempos.map((t) => inicio + t))) yield q && q.canvas
}
/** Os quadros pelo <video>: para o que o navegador toca mas não abre quadro a quadro (um codec sem WebCodecs). */
export async function* quadrosPeloNavegador(url: string, tempos: number[], erro?: string): AsyncGenerator<HTMLVideoElement> {
  const v = await abrirVideo(url, erro)
  try {
    for (const t of tempos) {
      if (!(await quadroEm(v, t))) throw new Error(SEM_IMAGEM)
      yield v
    }
  } finally {
    fecharVideo(v)
  }
}

/** Sem um quadro novo depois disto (ms), a leitura travou: o decodificador nem sempre avisa. */
const ESPERA_LEITURA = 15000
/** Os quadros de g, com um limite de espera para cada um. */
async function* semTravar<T>(g: AsyncGenerator<T>): AsyncGenerator<T> {
  let limite = 0
  let preso = false
  try {
    for (;;) {
      preso = true
      const r = await Promise.race([g.next(), new Promise<never>((_, ruim) => (limite = window.setTimeout(() => ruim(new Error(SEM_IMAGEM)), ESPERA_LEITURA)))])
      preso = false
      clearTimeout(limite)
      if (r.done) return
      yield r.value
    }
  } finally {
    clearTimeout(limite)
    // (o travado só fecharia quando destravasse)
    const fechou = g.return(undefined).catch(() => undefined)
    if (!preso) await fechou
  }
}
/** Depois de uma falha da placa de vídeo, por quanto tempo a leitura já começa pelo processador (ms). */
const SEM_PLACA = 60000
let semPlacaAte = 0
/**
 * Os quadros de uma faixa que o navegador decodifica. A placa de vídeo às vezes falha ou trava por um tempo: do quadro em que ela parou em
 * diante, eles vêm do processador e, se ele não abre este formato, do <video> (url = o que ele toca).
 */
export async function* quadrosDaFaixa(Mb: typeof Mediabunny, faixa: Mediabunny.InputVideoTrack, tempos: number[], largura: number, url?: string): AsyncGenerator<QuadroLido> {
  const placa = (ts: number[]) => semTravar(quadrosPorPacotes(Mb, faixa, ts, largura, false))
  const processador = (ts: number[]) => semTravar(quadrosPorPacotes(Mb, faixa, ts, largura, true))
  const jeitos: ((ts: number[]) => AsyncGenerator<QuadroLido>)[] = performance.now() < semPlacaAte ? [processador, placa] : [placa, processador]
  if (url) jeitos.push((ts) => quadrosPeloNavegador(url, ts))
  let feitos = 0
  let erro: unknown
  for (const ler of jeitos) {
    try {
      for await (const q of ler(tempos.slice(feitos))) {
        feitos++
        yield q
      }
      return
    } catch (e) {
      erro ??= e
      if (ler === placa) semPlacaAte = performance.now() + SEM_PLACA
    }
  }
  throw erro
}

export interface ArquivoDeVideo {
  file: File
  /** O endereço que o navegador toca: o do arquivo ou o da cópia leve. */
  url?: string
  /** Dá para tocar (o arquivo ou a cópia leve). */
  toca: boolean
}
/** Os quadros de um arquivo nos tempos dados (s, em ordem), pelo jeito mais rápido que ele permitir. */
export async function* quadrosEm({ file, url, toca }: ArquivoDeVideo, tempos: number[], largura: number): AsyncGenerator<QuadroLido> {
  const Mb = await import('mediabunny')
  const inp = new Mb.Input({ formats: Mb.ALL_FORMATS, source: new Mb.BlobSource(file) })
  try {
    const faixa = await inp.getPrimaryVideoTrack().catch(() => null)
    const abre = !!faixa && (await faixa.canDecode().catch(() => false))
    const doNavegador = toca ? url : undefined
    if (!abre && !doNavegador) throw new Error('ainda não dá para ler este vídeo')
    yield* abre ? quadrosDaFaixa(Mb, faixa, tempos, largura, doNavegador) : quadrosPeloNavegador(doNavegador!, tempos)
  } finally {
    ;(inp as unknown as { dispose?: () => void }).dispose?.()
  }
}
/** O tamanho de um destes quadros. */
export const medidasDe = (q: HTMLCanvasElement | OffscreenCanvas | HTMLVideoElement): [number, number] => ('videoWidth' in q ? [q.videoWidth, q.videoHeight] : [q.width, q.height])

/** A largura da miniatura (px). */
const LARG_MINI = 640
function sondarVideo(file: Blob): Promise<Sonda> {
  return new Promise((res) => {
    let feito = false
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    abertos.add(v)
    const fim = (r: Omit<Sonda, 'url'>) => {
      if (!feito) {
        feito = true
        // (solta já o decodificador: com muitos vídeos abertos à toa, falta para a prévia)
        fecharVideo(v)
        res({ url, ...r })
      }
    }
    v.muted = true
    v.preload = 'metadata'
    v.playsInline = true
    v.onerror = () => fim({ ok: false })
    v.onloadedmetadata = async () => {
      // (o navegador abre o arquivo: o que vem agora tem o limite de tempo dele)
      clearTimeout(limite)
      if (!v.videoWidth) {
        fim({ ok: false, dur: v.duration })
        return
      }
      // sem duração no cabeçalho (ex.: WebM gravado no navegador) o <video> diz Infinity: a miniatura sai do 1º segundo
      // e a duração vem depois, da Mediabunny, na extração do áudio
      const d = isFinite(v.duration) && v.duration > 0 ? v.duration : 10
      const [w, h] = [v.videoWidth, v.videoHeight]
      const q = await quadroDe(v, file, Math.min(Math.max(1, d * 0.1), Math.max(0, d - 0.1)), LARG_MINI).catch(() => null)
      const dur = isFinite(v.duration) ? v.duration : undefined
      const base: Omit<Sonda, 'url'> = { ok: true, dur, w, h }
      try {
        const c = document.createElement('canvas')
        c.width = LARG_MINI
        c.height = Math.round((LARG_MINI * h) / w)
        if (q) c.getContext('2d')!.drawImage(q, 0, 0, c.width, c.height)
        if (q) base.thumb = c.toDataURL('image/jpeg', 0.85)
      } catch {
        /* sem miniatura */
      }
      fim(base)
    }
    v.src = url
    const limite = setTimeout(() => fim({ ok: false }), 20000)
  })
}

/** O arquivo tem faixa de áudio? (null = não deu para ler) */
export async function temAudio(file: Blob): Promise<boolean | null> {
  try {
    const M = await import('mediabunny')
    return !!(await new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) }).getPrimaryAudioTrack())
  } catch {
    return null
  }
}

/** Impressão digital: SHA-256 de 3 trechos de 64 KB (a 25%, 50% e 75% do arquivo), 16 primeiros dígitos hex. */
export async function assinaturaArquivo(file: Blob): Promise<string> {
  if (!crypto.subtle) return ''
  const n = file.size
  const L = Math.min(65536, n)
  const partes: Uint8Array[] = []
  for (const p of [0.25, 0.5, 0.75]) {
    const o = Math.min(Math.floor(n * p), Math.max(0, n - L))
    partes.push(new Uint8Array(await file.slice(o, o + L).arrayBuffer()))
  }
  const tudo = new Uint8Array(partes.reduce((a, b) => a + b.length, 0))
  let k = 0
  for (const b of partes) {
    tudo.set(b, k)
    k += b.length
  }
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', tudo))
  return [...h.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * A Mediabunny avisa do andamento a cada pacote (uns 50 por segundo de vídeo), e cada aviso redesenha a tela: passam até dez por segundo, e o
 * do fim.
 */
export function aosPoucos(avisar: (p: number) => void): (p: number) => void {
  let ultimo = -Infinity
  return (p) => {
    const agora = performance.now()
    if (p < 1 && agora - ultimo < 100) return
    ultimo = agora
    avisar(p)
  }
}

export interface Audio {
  buf: ArrayBuffer
  info: { dur?: number; w?: number; h?: number; fps?: number }
}

/** Áudio em WAV pcm-s16 mono de 16 kHz (o que a transcrição precisa), mais duração, resolução e fps. */
export async function extrairAudio(file: Blob, aoProgredir: (p: number) => void): Promise<Audio> {
  const M = await import('mediabunny')
  const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) })
  const info: Audio['info'] = {}
  try {
    info.dur = await input.computeDuration()
  } catch {
    /* segue sem */
  }
  try {
    const v = await input.getPrimaryVideoTrack()
    if (v) {
      info.w = await v.getDisplayWidth()
      info.h = await v.getDisplayHeight()
      try {
        info.fps = (await v.computeFrameRateMetrics()).bestGuessFrameRate
      } catch {
        /* segue sem */
      }
    }
  } catch {
    /* segue sem */
  }
  const a = await input.getPrimaryAudioTrack()
  if (!a) throw new Error('O arquivo não tem faixa de áudio.')
  const output = new M.Output({ format: new M.WavOutputFormat(), target: new M.BufferTarget() })
  const conv = await M.Conversion.init({
    input,
    output,
    video: { discard: true },
    audio: { codec: 'pcm-s16', numberOfChannels: 1, sampleRate: 16000 },
    tracks: 'primary',
  })
  if (!conv.isValid) throw new Error('Não deu para extrair o áudio: ' + conv.discardedTracks.map((d) => d.reason).join(', '))
  conv.onProgress = aosPoucos(aoProgredir)
  await conv.execute()
  if (!output.target.buffer) throw new Error('A extração do áudio não terminou.')
  return { buf: output.target.buffer, info }
}

/** Cópia leve 540p só para a prévia (o XML continua apontando para o original). */
export async function copiaLeve(file: Blob, aoProgredir: (p: number) => void): Promise<File> {
  const M = await import('mediabunny')
  const W = 960
  const H = 540
  let mp4 = true
  try {
    const vOk = await M.canEncodeVideo('avc', { width: W, height: H })
    const aOk = await M.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48000 })
    if (!vOk || !aOk) mp4 = false
  } catch {
    mp4 = false
  }
  const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) })
  const output = new M.Output({
    format: mp4 ? new M.Mp4OutputFormat({ fastStart: 'in-memory' }) : new M.WebMOutputFormat(),
    target: new M.BufferTarget(),
  })
  const conv = await M.Conversion.init({
    input,
    output,
    tracks: 'primary',
    video: { height: H, codec: mp4 ? 'avc' : 'vp9', bitrate: 1.2e6, keyFrameInterval: 1 },
    audio: { codec: mp4 ? 'aac' : 'opus', numberOfChannels: 2, sampleRate: 48000, bitrate: 96e3 },
  })
  if (!conv.isValid) throw new Error(conv.discardedTracks.map((d) => d.reason).join(', '))
  conv.onProgress = aosPoucos(aoProgredir)
  await conv.execute()
  return new File([output.target.buffer!], 'previa.' + (mp4 ? 'mp4' : 'webm'), { type: mp4 ? 'video/mp4' : 'video/webm' })
}
