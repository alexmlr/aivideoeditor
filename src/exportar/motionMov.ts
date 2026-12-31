// Cada motion vira um .mov ProRes 4444 com alfa, no formato do vídeo (1920×1080 ou 1080×1920, 29,97 fps); o título da abertura também
// (vinhetas.ts). Os quadros são desenhados no canvas e montados pelo ffmpeg.wasm.
// O nome do arquivo leva um hash do conteúdo (tipo, textos, a hora de cada palavra, duração, kit e posição): o mesmo motion não é
// renderizado de novo se o arquivo já estiver na pasta do projeto.
// Os quadros vão em lotes, e um quadro parado é montado uma vez só: no ProRes cada quadro se basta, então ele é repetido na emenda
// dos pedaços, que é só uma cópia.
import { MO_FPS, MO_TPL } from '../core/motion'
import { rostoDe } from '../editor/motionCenas'
import { fichaDoMotion, moDesenha, moIgual, moXfEf, prepararFontesMo, type Desenhavel, type Quadro } from '../editor/motionDesenho'
import { criarMontador, montador } from './ffmpeg'

/** Muda quando o desenho dos motions muda (ou a cor em que eles são gravados): os arquivos de antes não servem mais. */
const DESENHO = 5
export function moChave(m: Desenhavel, Q: Quadro): string {
  // (do kit, só o que aparece no desenho; no feito do zero, ele é o desenho inteiro)
  const { n: _n, desc: _d, de: _de, capa: _c, livre, ...resto } = fichaDoMotion(m)
  const kit = m.tpl === 'lv' ? livre : resto
  // (num momento de impacto não há posição a escolher, e os enfeites seguem o rosto)
  const lugar = MO_TPL[m.tpl].cena ? rostoDe(m.rostos, Q) : moXfEf(m, Q)
  return JSON.stringify([DESENHO, m.tpl, m.campos, m.dur, kit, Q.w, Q.h, lugar, m.tx || null, ...(m.dito ? [m.dito] : [])])
}
export function moHash(s: string): string {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(36)
}
/** Nome do arquivo (sem extensão): o tipo + o hash do conteúdo. */
export function moNomeArq(m: Desenhavel, Q: Quadro): string {
  return (
    MO_TPL[m.tpl].n
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_') +
    '_' +
    moHash(moChave(m, Q))
  )
}

let fila: Promise<unknown> = Promise.resolve()

/** Renderiza o motion. `prog` recebe de 0 a 1. */
export async function renderizarMov(m: Desenhavel, Q: Quadro, prog: (p: number) => void, parar?: () => boolean): Promise<Uint8Array> {
  await prepararFontesMo([m])
  return renderizarAlfa(
    {
      w: Q.w, h: Q.h, n: Math.max(1, Math.round(m.dur * MO_FPS)),
      desenhar: (c, t) => moDesenha(c, m, t, Q),
      // quadros parados (entre a entrada e a saída) repetem o anterior, sem desenhar de novo
      igual: (t, antes) => moIgual(m, Q, t, antes),
      parar,
    },
    prog,
  )
}

/** Um vídeo com fundo transparente, desenhado quadro a quadro. */
export interface VideoAlfa {
  w: number
  h: number
  /** Quantos quadros. */
  n: number
  desenhar: (c: CanvasRenderingContext2D, t: number) => void
  /** O quadro em t é igual ao anterior. */
  igual?: (t: number, antes: number) => boolean
  parar?: () => boolean
}
/** Quantos quadros vão para o ffmpeg de cada vez: a barra anda a cada lote, e a memória não enche (cada quadro tem 8 MB). */
const LOTE = 10
/** A partir de quantas vezes um quadro parado vira um pedaço à parte. Menos do que isso (um desenho a 24 por segundo num vídeo de 30) só picotaria os lotes. */
const PARADO = 8
/** Os quadros em lotes: até LOTE seguidos, ou um parado e quantas vezes ele aparece. */
export function lotesDe(n: number, igual?: VideoAlfa['igual']): { f: number; n: number; vezes: number }[] {
  const out: { f: number; n: number; vezes: number }[] = []
  for (let f = 0, vezes = 1; f < n; f += vezes) {
    vezes = 1
    while (f + vezes < n && igual?.((f + vezes) / MO_FPS, (f + vezes - 1) / MO_FPS)) vezes++
    if (vezes >= PARADO) {
      out.push({ f, n: 1, vezes })
      continue
    }
    for (let i = 0; i < vezes; i++) {
      const ult = out[out.length - 1]
      if (ult?.vezes === 1 && ult.n < LOTE) ult.n++
      else out.push({ f: f + i, n: 1, vezes: 1 })
    }
  }
  return out
}
export function renderizarAlfa(q: VideoAlfa, prog: (p: number) => void): Promise<Uint8Array> {
  // um render por vez; se o ffmpeg quebrar no meio, tenta de novo num limpo
  const r = fila.then(() => render(q, prog).catch((e) => (q.parar?.() ? Promise.reject(e) : render(q, prog))))
  fila = r.catch(() => undefined)
  return r
}

/** Num computador com folga, dois lotes são montados ao mesmo tempo. */
export const montadores = globalThis.navigator?.hardwareConcurrency >= 8 ? [montador, criarMontador()] : [montador]
/** Terminou a exportação: o segundo devolve a memória. */
export const descansarMontadores = () => montadores.slice(1).forEach((m) => m.fechar())
/** Deixa a página respirar entre um quadro e outro (sem setTimeout: numa aba escondida, ele só volta uma vez por segundo). */
export const respiro = () =>
  new Promise<void>((ok) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      ok()
    }
    port2.postMessage(0)
  })
const QUIETO = ['-y', '-hide_banner', '-loglevel', 'error']
/** As cores saem na conta do HD (BT.709) e com o nome dela no arquivo: sem isso o ffmpeg usa a da TV antiga, e o Premiere mostra outro tom. */
const COR = 'scale=out_color_matrix=bt709,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709'
/** Os quadros RGBA de q.rgba (w × h) em ProRes 4444 com alfa. */
export const paraProres = (w: number, h: number) => [
  ...QUIETO, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', w + 'x' + h, '-framerate', '30000/1001', '-i', 'q.rgba', '-vf', COR,
  // prores_aw (perfil 4 = 4444 com alfa): no wasm é ~4,5× mais rápido que o prores_ks do protótipo, mesmo formato
  '-c:v', 'prores', '-profile:v', '4', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0',
]

async function render({ w, h, n, desenhar, igual, parar }: VideoAlfa, prog: (p: number) => void): Promise<Uint8Array> {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const c = cv.getContext('2d', { willReadFrequently: true })!
  const tam = w * h * 4
  const lotes = lotesDe(n, igual)
  const total = lotes.reduce((s, x) => s + x.n, 0)
  const pedacos: Uint8Array[] = []
  const montando: Promise<void>[] = []
  let feitos = 0
  try {
    for (const [k, x] of lotes.entries()) {
      // (os pixels vão direto: um PNG por quadro espera a página ficar parada, e com uma animação na tela isso leva segundos)
      const px = new Uint8Array(x.n * tam)
      for (let i = 0; i < x.n; i++) {
        if (parar?.()) throw new Error('Cancelado.')
        const t = (x.f + i) / MO_FPS
        if (i && igual?.(t, (x.f + i - 1) / MO_FPS)) {
          px.copyWithin(i * tam, (i - 1) * tam, i * tam)
          continue
        }
        c.setTransform(1, 0, 0, 1, 0, 0)
        c.clearRect(0, 0, w, h)
        desenhar(c, t)
        px.set(c.getImageData(0, 0, w, h).data, i * tam)
        await respiro()
      }
      // (um lote é desenhado enquanto os de antes são montados)
      await montando[k - montadores.length]
      const mov = montadores[k % montadores.length].fazer({
        entra: [['q.rgba', px]],
        args: paraProres(w, h),
        sai: 'p.mov',
      })
      montando[k] = mov.then((d) => {
        pedacos[k] = d
        feitos += x.n
        prog((0.97 * feitos) / total)
      })
      montando[k].catch(() => undefined)
    }
    await Promise.all(montando)
  } catch (e) {
    await Promise.allSettled(montando)
    throw e
  }
  // a emenda, só copiando. (setts: cada quadro recebe a sua hora exata, porque a soma das durações dos pedaços vai arredondando)
  const mov = await montador.fazer({
    entra: [...pedacos.map((d, k): [string, Uint8Array] => ['p' + k + '.mov', d]), ['lista.txt', lotes.map((x, k) => ("file 'p" + k + ".mov'\n").repeat(x.vezes)).join('')]],
    args: [...QUIETO, '-f', 'concat', '-safe', '0', '-i', 'lista.txt', '-c', 'copy', '-bsf:v', 'setts=ts=N*1001:duration=1001', '-video_track_timescale', '30000'],
    sai: 'saida.mov',
  })
  prog(1)
  return mov
}
