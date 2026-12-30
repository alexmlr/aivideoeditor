// As mídias com efeitos no projeto do Premiere e do DaVinci. Os da câmera viram quadros-chave de Escala e Posição na própria mídia. Os que mudam ou cobrem a
// imagem não têm um igual que os dois programas abram do mesmo jeito: no lugar da mídia entra um clipe dela já com eles, em efeitos/ (um MP4 ou, se ela
// tem partes transparentes, um .mov com alfa). A transição, a opacidade e a câmera continuam editáveis nele, e o som continua vindo do arquivo dela.
import { efeitoVideo, poseDosEfeitos, temCamera, temPintura } from '../core/efeitosVideo'
import { VERSAO_FX } from '../editor/efeitosDesenho'
import { caixaDaPintura, enqComCamera, INTEIRA, momentoDaMidia, type CaixaFx } from '../editor/efeitosMidia'
import { PintorMidia, temAlfa } from '../editor/pintorMidia'
import { FPS, taxaDoClipe, type Insert, type PassoMidia, type PlanoXml, type PontoCamera } from '../xml/gerarXml'
import { roundEven } from '../xml/numeros'
import { enxugar } from './cenasXml'
import { moHash, renderizarAlfa } from './motionMov'
import { renderizarMp4 } from './mp4'
import { gravar, lerArquivo } from './pasta'
import { naPasta } from './saida'

export const ehImagem = (n: string) => /\.(jpe?g|png|psd|ai|tiff?|bmp|webp|gif)$/i.test(n)
const q = (s: number) => roundEven(s * FPS)

/** Quantos quadros ela tem, quantos mais ela segue por baixo da seguinte, e o instante dos efeitos em cada um. */
function tempoDe(b: Insert) {
  const n = q(b.fim) - q(b.inicio)
  const [de, ate] = b.efeitoEm ?? [0, 1]
  const dur = n / FPS / Math.max(1e-6, ate - de)
  return { n, total: n + Math.round((b.alem ?? 0) * FPS), momento: (i: number) => momentoDaMidia(b.fx, de * dur + i / FPS, dur) }
}

/** Onde os efeitos de câmera põem a mídia, só nos quadros-chave de que a linha precisa. */
export function passosDaMidia(b: Insert, Q: { w: number; h: number }): PassoMidia[] {
  const { total, momento } = tempoDe(b)
  const e = b.enq ?? INTEIRA
  const ps: PontoCamera[] = []
  // (medida em cada quadro do clipe: o de uma imagem parada não anda no passo da sequência)
  const passo = 1 / taxaDoClipe(b.caminho)
  for (let k = 0; k * passo < total + passo; k++) {
    const m = momento(k * passo)
    const n = enqComCamera(e, b.largura, b.altura, Q.w, Q.h, m && poseDosEfeitos(m.fx, m.t, m.dur))
    ps.push({ q: k * passo, s: n.z / e.z, x: n.ox * Q.w, y: n.oy * Q.h })
  }
  return enxugar(ps).map((p) => ({ q: p.q, z: p.s * e.z, ox: p.x / Q.w, oy: p.y / Q.h }))
}

export interface PedidoMidias {
  pasta: FileSystemDirectoryHandle
  abs: (rel: string) => string
  Q: { w: number; h: number }
  arquivoDe: (nome: string) => Promise<Blob | null> | Blob | null
  prog: (p: number) => void
  parar?: () => boolean
  aviso: (texto: string) => void
}
type Midias = Pick<PlanoXml, 'broll' | 'brollCamadas'>

/** Quanto do vídeo sai num clipe já pintado (s). */
export const duracaoPintada = (l: { fx?: Insert['fx']; inicio: number; fim: number }[]) => l.reduce((a, b) => a + (temPintura(b.fx) ? b.fim - b.inicio : 0), 0)

/** As mídias do plano prontas para o projeto. O clipe que já está na pasta não é feito de novo. */
export async function midiasComEfeitos({ broll, brollCamadas }: Midias, o: PedidoMidias): Promise<Midias> {
  const total = duracaoPintada([...broll, ...(brollCamadas ?? []).flat()])
  let feito = 0
  const pronta = async (b: Insert): Promise<Insert> => {
    if (!b.fx?.length) return b
    if (temPintura(b.fx)) {
      const s = b.fim - b.inicio
      const clipe = await clipePintado(b, { ...o, prog: (p) => o.prog((feito + p * s) / total) })
      feito += s
      if (clipe) return clipe
    }
    return temCamera(b.fx) ? { ...b, passos: passosDaMidia(b, o.Q) } : b
  }
  const lista = async (l: Insert[]) => {
    const out: Insert[] = []
    for (const b of l) out.push(await pronta(b))
    return out
  }
  const camadas: Insert[][] = []
  const deBaixo = await lista(broll)
  for (const l of brollCamadas ?? []) camadas.push(await lista(l))
  return { broll: deBaixo, ...(brollCamadas && { brollCamadas: camadas }) }
}

/** O clipe de uma mídia já com os efeitos, no lugar dela (null = não deu para fazer). */
async function clipePintado(b: Insert, { pasta, abs, Q, arquivoDe, prog, parar, aviso }: PedidoMidias): Promise<Insert | null> {
  const semEle = (motivo: string) => {
    aviso('no projeto, a mídia ' + b.nome + ' saiu sem os efeitos (' + motivo + ')')
    return null
  }
  const arquivo = await arquivoDe(b.nome)
  if (!arquivo) return semEle('o arquivo dela não está no computador')
  const imagem = ehImagem(b.nome)
  let bmp: ImageBitmap | null = null
  try {
    if (imagem) bmp = await createImageBitmap(arquivo)
  } catch {
    return semEle('formato não suportado')
  }
  try {
    const alfa = !!bmp && temAlfa(bmp)
    const cx = caixaDaPintura(b.enq ?? INTEIRA, b.largura, b.altura, Q.w, Q.h, { alfa, arquivo: true })
    if (!cx) return null
    const { n, total, momento } = tempoDe(b)
    // (a pintura do quadro inteiro já leva a câmera; numa janela, quem anda é o clipe)
    const fx = cx.cheia ? b.fx! : b.fx!.filter((e) => efeitoVideo(e.id)?.familia !== 'camera')
    const desde = q(b.desde ?? 0) / FPS
    const nome = ['midia', ...fx.map((e) => e.id)].join('_').slice(0, 44) + '_' + moHash(JSON.stringify([VERSAO_FX, cx, fx, n, total, b.efeitoEm, desde, b.nome, arquivo.size])) + (alfa ? '.mov' : '.mp4')
    const rel = 'efeitos/' + nome
    if (!(await lerArquivo(pasta, rel))?.size) {
      if (alfa) {
        const pintor = new PintorMidia()
        const desenhar = (c: CanvasRenderingContext2D, t: number) => {
          pintor.pintar(cx, { ...momento(Math.round(t * FPS))!, fx }, (g, x, y, w, h) => g.drawImage(bmp!, x, y, w, h), true)
          c.drawImage(pintor.cv, 0, 0)
        }
        await gravar(pasta, rel, await renderizarAlfa({ w: cx.W, h: cx.H, n: total, desenhar, parar }, prog))
      } else await gravarMp4(cx)
    }
    async function gravarMp4(caixa: CaixaFx) {
      const g = await naPasta(pasta).abrir(rel)
      try {
        const { avisos } = await renderizarMp4({
          W: caixa.W, H: caixa.H, cortes: [], cameras: [], motions: [], soQuadros: [0, total], destino: g.destino, prog, parar,
          inserts: [{ inicio: 0, fim: total / FPS, fimEfeito: n / FPS, arquivo, imagem, desde, fx, efeitoEm: b.efeitoEm, caixa: { ...caixa, enq: INTEIRA }, transicoes: { entrada: null, saida: null } }],
        })
        if (avisos.length) throw new Error(avisos[0])
      } catch (e) {
        await g.desistir()
        throw e
      }
      await g.pronto()
    }
    const { fx: _fx, efeitoEm: _em, desde: _d, enq: _e, ...resto } = b
    const clipe: Insert = {
      ...resto, nome, caminho: abs(rel), largura: cx.W, altura: cx.H, duracao: total / FPS + 0.001, fps: 29.97, ...(!cx.cheia && { enq: cx.enq }),
      ...(b.audio && { original: { nome: b.nome, caminho: b.caminho, largura: b.largura, altura: b.altura, duracao: b.duracao, fps: b.fps, desde: b.desde } }),
    }
    return cx.cheia || !temCamera(b.fx) ? clipe : { ...clipe, passos: passosDaMidia({ ...clipe, fx: b.fx, efeitoEm: b.efeitoEm }, Q) }
  } catch (e) {
    if (parar?.()) throw e
    return semEle((e as Error).message || String(e))
  } finally {
    bmp?.close()
  }
}
