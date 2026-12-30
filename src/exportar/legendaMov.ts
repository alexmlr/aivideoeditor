// As legendas animadas num .mov transparente (ProRes 4444 com alfa, como os motions), do tamanho e da duração do vídeo: no XML ele fica
// numa faixa por cima do vídeo, e também dá para arrastar para qualquer linha do tempo, a partir do começo.
// Um vídeo de 10 minutos tem 18 mil quadros, então nada se acumula na memória: só o pedaço com a legenda passa pelo ffmpeg (prores.ts),
// um quadro repetido não é montado de novo, e o arquivo vai direto para o disco.
import { letrasNaTela, prepararLegenda, VERSAO_LEG, type PlanoLeg } from '../editor/legendaDesenho'
import { fmtTamanho } from '../editor/formato'
import { fontePx, larguraLetra, type EstiloLeg } from '../editor/legendas'
import { montadores, moHash, paraProres, respiro } from './motionMov'
import { abrirParaGravar, apagar, arquivosDe, lerArquivo } from './pasta'
import { abrirQuadro, BLOCO, emFatias, FATIA, montarQuadro, separarQuadros, type Pedaco } from './prores'

const FPS = 30000 / 1001
/** Quantos pixels vão para o ffmpeg de cada vez (uns 40 quadros de uma legenda comum), e no máximo quantos quadros. */
const LOTE_PX = 8e6
const LOTE_QUADROS = 48

/** O nome leva uma marca do conteúdo: a mesma legenda não é feita de novo. */
export const nomeLegenda = ({ cfg, W, H, n, blocos, porLinha, passos, alturas }: PlanoLeg) =>
  'legendas_' + moHash(JSON.stringify([VERSAO_LEG, { ...cfg, on: true }, W, H, n, blocos.map((b) => b.l.map((ln) => ln.map((w) => (w.f ? '*' : '') + w.t))), porLinha, passos.map((p) => [p.q, p.b, p.i, Math.round(p.t0 * 1e4)]), alturas])) + '.mov'

/** Quantos bytes custa cada ponto da área do texto, medido em cada estilo: a sombra borrada pesa, e o brilho do Neon pesa mais. */
const PESO: Record<EstiloLeg, number> = { palavra: 1.3, letra: 1.25, karaoke: 1.8, destaque: 1.75, pop: 1.75, maquina: 1.05, minimal: 1.8, neon: 3.65, classica: 1 }
/** Mais ou menos quanto o arquivo vai ocupar (bytes): o quadro vazio e, por cima, o texto que está na tela. */
export function pesoEstimado(p: PlanoLeg): number {
  const { cfg, W, H, n, passos } = p
  const vazio = Math.ceil(H / BLOCO) * Math.ceil(W / FATIA) * 30
  const letra = larguraLetra(cfg) * fontePx(cfg, W, H) ** 2 * 1.3 * PESO[cfg.estilo]
  return passos.reduce((a, s, k) => a + ((passos[k + 1]?.q ?? n) - s.q) * letrasNaTela(p, s) * letra, n * vazio)
}

const DELA = /^legendas_[a-z0-9]+\.mov$/
/** As versões anteriores da legenda que ficaram na pasta: cada uma pode passar de 1 GB. */
export interface LegendasAntigas {
  nomes: string[]
  bytes: number
}
export async function legendasAntigas(pasta: FileSystemDirectoryHandle, atuais: string[]): Promise<LegendasAntigas | null> {
  const l = (await arquivosDe(pasta, 'legendas')).filter((f) => DELA.test(f.name) && !atuais.includes(f.name))
  return l.length ? { nomes: l.map((f) => f.name), bytes: l.reduce((a, f) => a + f.size, 0) } : null
}
export async function apagarLegendas(pasta: FileSystemDirectoryHandle, nomes: string[]) {
  for (const n of nomes) if (DELA.test(n)) await apagar(pasta, 'legendas/' + n)
}

/** Um desenho (null = o quadro transparente) e por quantos quadros ele fica. */
interface Imagem {
  q: number
  area: Pedaco | null
  vezes: number
}

/** Deixa a legenda na pasta (a não ser que já esteja lá) e devolve o tamanho do arquivo. */
export async function gravarLegenda(o: { pasta: FileSystemDirectoryHandle; rel: string; plano: PlanoLeg; prog: (p: number) => void; parar?: () => boolean }): Promise<number> {
  const { pasta, rel, plano, prog, parar } = o
  const pronto = (await lerArquivo(pasta, rel))?.size
  if (pronto) return pronto
  const arq = await abrirParaGravar(pasta, rel)
  try {
    await montar(plano, arq as WritableStream, prog, parar)
  } catch (e) {
    await arq.abort().catch(() => undefined)
    await apagar(pasta, rel)
    if ((e as Error)?.name !== 'QuotaExceededError') throw e
    throw new Error('Faltou espaço no disco para as legendas animadas (cerca de ' + fmtTamanho(pesoEstimado(plano)) + '). Libere espaço ou exporte as legendas em arquivo de texto.')
  }
  return (await lerArquivo(pasta, rel))!.size
}

async function montar(plano: PlanoLeg, destino: WritableStream, prog: (p: number) => void, parar?: () => boolean) {
  const Mb = await import('mediabunny')
  const { W, H, n } = plano
  const leg = await prepararLegenda(plano)
  const [vazia] = separarQuadros(await emProres(new Uint8Array(W * BLOCO * 4), W, BLOCO, 0)).map(abrirQuadro)
  const transparente = montarQuadro(W, H, vazia)

  const alvo = new Mb.StreamTarget(destino as WritableStream<import('mediabunny').StreamTargetChunk>, { chunked: true })
  const out = new Mb.Output({ format: new Mb.MovOutputFormat({ fastStart: false }), target: alvo })
  const faixa = new Mb.EncodedVideoPacketSource('prores')
  out.addVideoTrack(faixa, { frameRate: FPS })
  await out.start()
  const cor = { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false } as const
  const meta = { decoderConfig: { codec: 'ap4h', codedWidth: W, codedHeight: H, colorSpace: cor } }
  let gravados = 0
  const grava = async (d: Uint8Array, vezes: number) => {
    for (let k = 0; k < vezes; k++) {
      await faixa.add(new Mb.EncodedPacket(d, 'key', gravados / FPS, 1 / FPS), gravados ? undefined : meta)
      gravados++
    }
    prog(gravados / n)
  }

  // o bloco do ffmpeg passa do quadro embaixo (1080 não é múltiplo de 16)
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = Math.ceil(H / BLOCO) * BLOCO
  // (mesmo lendo os pixels de volta, na placa de vídeo é mais de 3 vezes mais rápido: só o pedaço da legenda é lido)
  const c = cv.getContext('2d', { willReadFrequently: false })!
  /** Os lotes que ainda estão sendo montados, na ordem do vídeo. */
  const fila: Promise<() => Promise<void>>[] = []
  let k = 0
  const lote = async (ims: Imagem[], r: Pedaco) => {
    const tam = r.w * r.h * 4
    const px = new Uint8Array(ims.filter((x) => x.area).length * tam)
    let i = 0
    for (const im of ims) {
      if (!im.area) continue
      if (parar?.()) throw new Error('Cancelado.')
      c.clearRect(r.x, r.y, r.w, r.h)
      leg.pintar(c, im.q)
      px.set(c.getImageData(r.x, r.y, r.w, r.h).data, i++ * tam)
      if (i % 8 === 0) await respiro()
    }
    const pronto = i ? emProres(px, r.w, r.h, k++) : Promise.resolve(new Uint8Array())
    const escreve = pronto.then((d) => async () => {
      const qs = separarQuadros(d)
      let j = 0
      for (const im of ims) await grava(im.area ? montarQuadro(W, H, vazia, { q: abrirQuadro(qs[j++]), x: r.x, y: r.y }) : transparente, im.vezes)
    })
    escreve.catch(() => undefined)
    fila.push(escreve)
    // (um lote é desenhado enquanto os de antes são montados)
    while (fila.length > montadores.length) await (await fila.shift()!)()
  }

  try {
    let ims: Imagem[] = []
    let r: Pedaco | null = null
    for (let q = 0; q < n; q++) {
      const ant = ims[ims.length - 1]
      if (ant && leg.igual(q)) {
        ant.vezes++
        continue
      }
      const a = leg.area(q)
      // (fora do quadro inteiro, não há o que montar)
      const area: Pedaco | null = a && a.x1 > 0 && a.y1 > 0 && a.x0 < W && a.y0 < H ? emFatias(W, H, a.x0, a.y0, a.x1, a.y1) : null
      const junto: Pedaco | null = area && r ? unir(r, area) : (area ?? r)
      const cheio = ims.length >= LOTE_QUADROS || (junto && junto.w * junto.h * (ims.length + 1) > LOTE_PX)
      if (ims.length && cheio) {
        await lote(ims, r ?? { x: 0, y: 0, w: FATIA, h: BLOCO })
        ims = []
        r = area
      } else r = junto
      ims.push({ q, area, vezes: 1 })
    }
    if (ims.length) await lote(ims, r ?? { x: 0, y: 0, w: FATIA, h: BLOCO })
    while (fila.length) await (await fila.shift()!)()
    await out.finalize()
  } catch (e) {
    await Promise.allSettled(fila)
    await out.cancel().catch(() => undefined)
    throw e
  }
}

/** O menor pedaço de fatias inteiras com os dois dentro. */
const unir = (a: Pedaco, b: Pedaco): Pedaco => {
  const [x, y] = [Math.min(a.x, b.x), Math.min(a.y, b.y)]
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}
/** Os quadros (RGBA, um atrás do outro) em ProRes 4444, também um atrás do outro. */
const emProres = (px: Uint8Array, w: number, h: number, k: number) => montadores[k % montadores.length].fazer({ entra: [['q.rgba', px]], args: [...paraProres(w, h), '-f', 'rawvideo'], sai: 'q.bin' })
