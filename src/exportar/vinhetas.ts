// Os arquivos da abertura e do encerramento para o XML, na pasta abertura/ do projeto: o modelo pronto vira um MP4 sem som; a mídia da
// pessoa vai como ela é, com o título por cima num .mov com alfa; e a cor das passagens que fecham a tela, numa imagem. O nome leva
// uma marca do conteúdo: o que já está na pasta não é feito de novo. (No MP4 final, tudo é desenhado direto no vídeo: mp4.ts.)
import type { ArquivoVinheta, VinhetaPronta } from '../core/plano'
import { COR_PASSA, ZOOM_IMAGEM, type LadoVinheta, type MidiaVinheta, type Vinheta } from '../core/vinheta'
import { desenharVinheta, fontesDaVinheta, tituloParado, type ImagensModelo } from '../editor/vinhetaDesenho'
import { imagensDo } from '../editor/vinhetaPrevia'
import { moHash, renderizarAlfa } from './motionMov'
import { gravar, lerArquivo, procurar } from './pasta'

const FPS = 30000 / 1001
/** Muda quando o desenho dos modelos muda: os arquivos de antes não servem mais. */
const VERSAO = 9
export const ARQ_LADO: Record<LadoVinheta, string> = { abre: 'abertura', fecha: 'encerramento' }

/** As fontes e as imagens do desenho, carregadas: o primeiro quadro já sai com elas. */
export async function prepararVinheta(v: Vinheta): Promise<ImagensModelo> {
  await fontesDaVinheta(v)
  const img = imagensDo(v)
  await Promise.all([img.logo, img.foto].map((im) => im?.decode().catch(() => undefined)))
  return img
}

interface Pedido {
  v: Vinheta
  W: number
  H: number
  prog: (p: number) => void
  parar?: () => boolean
}
// (com uma folga no fim: o começo dela pode cair no meio de um quadro)
const quadros = (v: Vinheta) => Math.ceil(v.dur * FPS) + 1

async function modeloEmMp4({ v, W, H, prog, parar }: Pedido): Promise<Uint8Array> {
  const Mb = await import('mediabunny')
  const img = await prepararVinheta(v)
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d', { alpha: false })!
  const alvo = new Mb.BufferTarget()
  const out = new Mb.Output({ format: new Mb.Mp4OutputFormat(), target: alvo })
  const vs = new Mb.CanvasSource(cv, { codec: 'avc', bitrate: Mb.QUALITY_VERY_HIGH })
  out.addVideoTrack(vs, { frameRate: FPS })
  await out.start()
  try {
    const n = quadros(v)
    for (let i = 0; i < n; i++) {
      if (parar?.()) throw new Error('Cancelado.')
      desenharVinheta(c, W, H, Math.min(v.dur, i / FPS), v, img)
      await vs.add(i / FPS, 1 / FPS)
      prog((i + 1) / n)
    }
    await out.finalize()
  } catch (e) {
    await out.cancel().catch(() => undefined)
    throw e
  }
  return new Uint8Array(alvo.buffer!)
}
async function tituloEmMov({ v, W, H, prog, parar }: Pedido): Promise<Uint8Array> {
  const img = await prepararVinheta(v)
  const fim = tituloParado(v)
  return renderizarAlfa(
    { w: W, h: H, n: quadros(v), desenhar: (c, t) => desenharVinheta(c, W, H, Math.min(v.dur, t), v, img), igual: (_, antes) => antes >= fim, parar },
    prog,
  )
}
function pngDaCor(cor: string, W: number, H: number): Promise<Blob> {
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d')!
  c.fillStyle = cor
  c.fillRect(0, 0, W, H)
  return new Promise((ok, erro) => cv.toBlob((b) => (b ? ok(b) : erro(new Error('o navegador não gerou a imagem'))), 'image/png'))
}

const resumo = (m?: MidiaVinheta) => (m ? [m.nome, m.arquivo.size] : 0)
const marca = (v: Vinheta, W: number, H: number) => moHash(JSON.stringify([VERSAO, W, H, v.dur, { ...v.modelo, logo: resumo(v.modelo.logo), foto: resumo(v.modelo.foto) }]))

/** Deixa na pasta tudo o que a vinheta usa. `abs` = o caminho no disco de um arquivo da pasta. */
export async function arquivosDaVinheta(o: Pedido & { pasta: FileSystemDirectoryHandle; abs: (rel: string) => string }): Promise<VinhetaPronta> {
  const { v, W, H, pasta, abs } = o
  const lado = ARQ_LADO[v.lado]
  /** Um arquivo feito aqui, do tamanho do vídeo (a não ser que já esteja na pasta). */
  const feito = async (nome: string, faz: () => Promise<Uint8Array | Blob>, video = true): Promise<ArquivoVinheta> => {
    const rel = 'abertura/' + nome
    const tamanho = (await lerArquivo(pasta, rel))?.size || (await gravar(pasta, rel, await faz()))
    return { nome, tamanho, caminho: abs(rel), largura: W, altura: H, ...(video ? { duracao: quadros(v) / FPS + 0.001 } : {}) }
  }
  const camadas: ArquivoVinheta[] = []
  const m = v.midia
  if (m) {
    let rel = await procurar(pasta, m.nome, m.arquivo.size)
    if (!rel) {
      // (outro arquivo com o mesmo nome já está lá: este ganha o nome da vinheta na frente)
      rel = 'abertura/' + ((await lerArquivo(pasta, 'abertura/' + m.nome)) ? lado + '_' + moHash(m.nome + m.arquivo.size) + '_' : '') + m.nome
      await gravar(pasta, rel, m.arquivo)
    }
    // (o vídeo da pessoa, em quadros inteiros: do ponto em que ele começa até o fim do arquivo cabe a vinheta inteira)
    const tem = Math.floor((m.dur ?? v.dur) * FPS + 0.01)
    const desde = Math.max(0, Math.min(m.mi ?? 0, (tem - Math.ceil(v.dur * FPS - 0.01)) / FPS))
    camadas.push({
      nome: rel.split('/').pop()!, tamanho: m.arquivo.size, caminho: abs(rel), largura: m.w, altura: m.h,
      ...(m.video ? { duracao: tem / FPS + 0.001, desde } : { cresce: m.zoom === false ? 0 : ZOOM_IMAGEM }),
    })
    if (m.titulo) camadas.push(await feito(lado + '_titulo_' + marca(v, W, H) + '.mov', () => tituloEmMov(o)))
  } else camadas.push(await feito(lado + '_' + v.modelo.id + '_' + marca(v, W, H) + '.mp4', () => modeloEmMp4(o)))
  const cor = COR_PASSA[v.passa.tipo]
  return { v, camadas, cor: cor ? await feito(v.passa.tipo + '_' + W + 'x' + H + '.png', () => pngDaCor(cor, W, H), false) : undefined }
}
