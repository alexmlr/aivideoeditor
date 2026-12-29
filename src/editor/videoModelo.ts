// O vídeo já editado que serve de modelo para "Editar o vídeo todo com Zivo IA". Tudo é medido aqui no navegador (o ritmo, as cores, se tem
// música) e só uma imagem, com 12 quadros pequenos e numerados, vai para a IA. O vídeo nunca sobe.
import { create } from 'zustand'
import type * as Mediabunny from 'mediabunny'
import { paletaDe, type CorMedida } from '../core/paleta'
import { ouvirTrecho, temMusica, temposDoMosaico, trechosDeAmostra, trocasDeImagem, type Ouvido } from '../core/ritmo'
import { quadrosDaFaixa, quadrosPeloNavegador } from '../media/ler'
import { fmtDur, fmtTempo } from './formato'

export interface VideoModelo {
  arquivo: File
  dur: number
  vertical: boolean
  /** Uma miniatura dele, para a tela. */
  capa: string
  /** Quantas vezes a imagem troca por minuto e nos primeiros 10 s (null = não deu para medir). */
  trocas: number | null
  noComeco: number | null
  /** Música por baixo da voz (null = não deu para saber). */
  musica: boolean | null
  cores: CorMedida[]
  /** Os quadros numerados (JPEG em base64) e a hora de cada um (s). */
  mosaico: string
  tempos: number[]
}
interface Estado {
  arq: VideoModelo | null
  /** O que está sendo lido (ou já foi). */
  arquivo: File | null
  nome: string
  /** A miniatura, assim que ela sai (o resto da leitura ainda demora). */
  capa: string
  lendo: boolean
  pct: number
  erro: string
}
const VAZIO: Estado = { arq: null, arquivo: null, nome: '', capa: '', lendo: false, pct: 0, erro: '' }
export const useVideoModelo = create<Estado>(() => VAZIO)
let vez = 0
export function tirarVideoModelo() {
  vez++
  useVideoModelo.setState(VAZIO)
}

type M = typeof Mediabunny
/** Outro vídeo foi escolhido no meio da leitura. */
class Trocou extends Error {}

const LARGURA = 1536
const ALTURA_MAX = 1152
const LARG_CAPA = 320
/** O ritmo é medido em quadros minúsculos, 4 por segundo, por no máximo este tempo de relógio (ms). */
const PASSO = 0.25
const MINI = [32, 18] as const
const PACIENCIA = 14000

function tela(w: number, h: number) {
  const cv = document.createElement('canvas')
  cv.width = Math.max(1, Math.round(w))
  cv.height = Math.max(1, Math.round(h))
  return [cv, cv.getContext('2d', { willReadFrequently: true })!] as const
}

const emJpeg = (cv: HTMLCanvasElement) => cv.toDataURL('image/jpeg', 0.8)

/** Lê e mede o vídeo escolhido (nada é enviado). */
export async function lerVideoModelo(f: File) {
  const v = ++vez
  useVideoModelo.setState({ ...VAZIO, arquivo: f, nome: f.name, lendo: true, pct: 0.02 })
  const anda = (pct: number, capa?: string) => {
    if (v !== vez) throw new Trocou()
    useVideoModelo.setState(capa ? { pct, capa } : { pct })
  }
  try {
    const arq = await medir(f, anda)
    if (v === vez) useVideoModelo.setState({ arq, lendo: false, pct: 1 })
  } catch (e) {
    if (v === vez) useVideoModelo.setState({ lendo: false, pct: 0, erro: (e as Error).message || 'Não deu para ler este vídeo.' })
  }
}

async function medir(f: File, anda: (pct: number, capa?: string) => void): Promise<VideoModelo> {
  const Mb = await import('mediabunny')
  const inp = new Mb.Input({ formats: Mb.ALL_FORMATS, source: new Mb.BlobSource(f) })
  let url = ''
  try {
    const faixa = await inp.getPrimaryVideoTrack().catch(() => null)
    if (!faixa) throw new Error('Não deu para ler este vídeo. Tente em MP4 ou MOV.')
    const dur = await inp.computeDuration()
    if (!(dur > 0.5)) throw new Error('Este vídeo é curto demais para servir de modelo.')
    const [w, h] = [await faixa.getDisplayWidth(), await faixa.getDisplayHeight()]
    const le = await faixa.canDecode()
    if (!le) url = URL.createObjectURL(f)
    anda(0.05)

    // os quadros, lado a lado e numerados
    const tempos = temposDoMosaico(dur)
    const cols = h > w * 1.05 ? 6 : 4
    const lins = Math.ceil(tempos.length / cols)
    const cw = Math.floor(LARGURA / cols)
    const ch = Math.min(Math.round((cw * h) / w), Math.floor(ALTURA_MAX / lins))
    const [mos, c] = tela(cw * cols, ch * lins)
    const [capa, cc] = tela(LARG_CAPA, (LARG_CAPA * h) / w)
    let n = 0
    for await (const q of le ? quadrosDaFaixa(Mb, faixa, tempos, cw * 2) : quadrosPeloNavegador(url, tempos, 'O navegador não consegue abrir este vídeo. Tente em MP4 (H.264).')) {
      const mostra = !!q && n <= 4
      if (q) c.drawImage(q, (n % cols) * cw + 2, Math.floor(n / cols) * ch + 2, cw - 4, ch - 4)
      if (mostra) cc.drawImage(q, 0, 0, capa.width, capa.height)
      anda(0.05 + (0.4 * ++n) / tempos.length, mostra ? emJpeg(capa) : undefined)
    }
    // (as cores saem antes dos números, que são nossos)
    const [mini, cm] = tela(300, (300 * mos.height) / mos.width)
    cm.drawImage(mos, 0, 0, mini.width, mini.height)
    const cores = paletaDe(cm.getImageData(0, 0, mini.width, mini.height).data)
    numerar(c, tempos, cols, cw, ch)

    // (sem o ritmo, o resto dele ainda serve de modelo)
    const semRitmo = (e: unknown) => {
      if (e instanceof Trocou) throw e
      return null
    }
    const ritmo = le ? await medirRitmo(Mb, faixa, dur, (x) => anda(0.45 + 0.4 * x)).catch(semRitmo) : null
    const musica = await ouvir(Mb, inp, dur).catch(() => null)
    anda(0.98)
    return {
      arquivo: f,
      dur,
      vertical: h > w * 1.05,
      capa: emJpeg(capa),
      trocas: ritmo && ritmo.porMinuto,
      noComeco: ritmo && ritmo.noComeco,
      musica,
      cores,
      mosaico: emJpeg(mos).split(',')[1],
      tempos,
    }
  } finally {
    if (url) URL.revokeObjectURL(url)
    ;(inp as unknown as { dispose?: () => void }).dispose?.()
  }
}

function numerar(c: CanvasRenderingContext2D, tempos: number[], cols: number, cw: number, ch: number) {
  c.font = '700 22px system-ui, sans-serif'
  c.textBaseline = 'middle'
  tempos.forEach((t, i) => {
    const txt = i + 1 + ' · ' + (t < 1 ? '0:00' : fmtDur(t))
    const [x, y] = [(i % cols) * cw + 8, Math.floor(i / cols) * ch + 8]
    c.fillStyle = 'rgba(0,0,0,.78)'
    c.fillRect(x, y, c.measureText(txt).width + 18, 32)
    c.fillStyle = '#fff'
    c.fillText(txt, x + 9, y + 17)
  })
}

async function medirRitmo(Mb: M, faixa: Mediabunny.InputVideoTrack, dur: number, anda: (x: number) => void): Promise<{ porMinuto: number; noComeco: number } | null> {
  const inicio = await faixa.getFirstTimestamp()
  const sink = new Mb.CanvasSink(faixa, { width: MINI[0], height: MINI[1], fit: 'fill', poolSize: 1 })
  const [cv, c] = tela(...MINI)
  const partes = trechosDeAmostra(dur)
  const total = partes.reduce((a, [x, y]) => a + (y - x), 0)
  const t0 = performance.now()
  let medidos = 0
  let quantas = 0
  let noComeco = 0
  for (const [a, b] of partes) {
    const ts = Array.from({ length: Math.floor((b - a) / PASSO) }, (_, i) => a + i * PASSO)
    const difs: number[] = []
    let antes: Uint8ClampedArray | null = null
    for await (const q of sink.canvasesAtTimestamps(ts.map((t) => inicio + t))) {
      if (q) {
        c.drawImage(q.canvas, 0, 0)
        const px = c.getImageData(0, 0, cv.width, cv.height).data
        let d = 0
        if (antes) for (let i = 0; i < px.length; i += 4) d += Math.abs(px[i] - antes[i]) + Math.abs(px[i + 1] - antes[i + 1]) + Math.abs(px[i + 2] - antes[i + 2])
        difs.push(d / ((px.length / 4) * 3 * 255))
        antes = px
      }
      medidos += PASSO
      if (difs.length % 8 === 0) anda(medidos / total)
      if (performance.now() - t0 > PACIENCIA) break
    }
    const trocas = trocasDeImagem(difs, PASSO)
    quantas += trocas.length
    if (!a) noComeco = trocas.filter((t) => t < 10).length
    if (performance.now() - t0 > PACIENCIA) break
  }
  return medidos > 4 ? { porMinuto: (quantas / medidos) * 60, noComeco } : null
}

/** Tem música de fundo? Ouve até 32 s do vídeo (o começo, o meio e o fim), com os canais somados. */
async function ouvir(Mb: M, inp: Mediabunny.Input, dur: number): Promise<boolean | null> {
  const faixa = await inp.getPrimaryAudioTrack()
  if (!faixa) return false
  if (!(await faixa.canDecode())) return null
  const sink = new Mb.AudioBufferSink(faixa)
  const ouvidos: Ouvido[] = []
  for (const [a, b] of trechosDeAmostra(dur, 32)) {
    const pedacos: AudioBuffer[] = []
    for await (const { buffer } of sink.buffers(a, b)) pedacos.push(buffer)
    const som = new Float32Array(pedacos.reduce((n, p) => n + p.length, 0))
    let i = 0
    for (const p of pedacos) {
      for (let c = 0; c < p.numberOfChannels; c++) {
        const x = p.getChannelData(c)
        for (let j = 0; j < x.length; j++) som[i + j] += x[j] / p.numberOfChannels
      }
      i += p.length
    }
    if (pedacos.length) ouvidos.push(ouvirTrecho(som, pedacos[0].sampleRate))
  }
  return temMusica(ouvidos)
}

/** O que foi medido, por escrito, para a IA. */
export function textoDoModelo(m: VideoModelo): string {
  const n = (x: number) => (x < 9.5 ? x.toFixed(1).replace(/\.0$/, '') : String(Math.round(x)))
  return [
    'Tem ' + fmtTempo(m.dur) + ' e está ' + (m.vertical ? 'em pé (9:16)' : 'deitado (16:9)') + '.',
    m.trocas != null && 'A imagem troca (corte, mídia ou arte entrando) cerca de ' + n(m.trocas) + ' vezes por minuto, ' + m.noComeco + ' delas nos primeiros 10 s.',
    m.musica == null ? 'Pelo som, não deu para saber se ele tem música de fundo.' : m.musica ? 'Tem música de fundo.' : 'Não tem música de fundo.',
    'Cores que mais aparecem: ' + m.cores.map((c) => c.cor + ' ' + (c.parte * 100).toFixed(c.parte < 0.1 ? 1 : 0) + '%').join(', ') + '.',
    'A imagem anexa tem ' + m.tempos.length + ' quadros dele em ordem, numerados, cada um com o tempo em que aparece.',
  ]
    .filter(Boolean)
    .join('\n')
}
