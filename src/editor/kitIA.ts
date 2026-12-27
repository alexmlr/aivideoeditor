// Um template novo a partir de um arquivo gráfico da pessoa (uma arte, um post, um slide, um cartaz, um trecho de vídeo). O arquivo vira
// uma imagem pequena aqui no navegador, as cores são medidas nela e só essa imagem vai para a IA, que devolve a ficha do template (no
// código, um "kit"); com ela pronta, a mesma tarefa pode seguir para os motions do vídeo.
import { create } from 'zustand'
import { kitDaIA, OPCOES_KIT } from '../core/kits'
import { guiaKit } from '../core/motionIA'
import { paletaDe, type CorMedida } from '../core/paleta'
import { converterMidia } from '../media/converter'
import { abrirVideo, fecharVideo, quadroEm } from '../media/ler'
import { IDS_FONTES, MO_FONTE_CATS, MO_FONTES } from './fontesMo'
import { escolherKit, guardarKit } from './kits'
import { barraAndando, chamarMotionIA, gerarAuto, gerarMarcadas, terminarBarra, useMotion } from './motionEstado'
import { carregarKit } from './motionDesenho'

export interface Modelo {
  nome: string
  /** A miniatura (também a capa do template) e as imagens que vão para a IA (JPEG em base64). */
  capa: string
  imagens: string[]
  cores: CorMedida[]
}
interface EstModelo {
  arq: Modelo | null
  lendo: boolean
  erro: string
}
export const useModelo = create<EstModelo>(() => ({ arq: null, lendo: false, erro: '' }))
export const tirarModelo = () => useModelo.setState({ arq: null, erro: '' })

const LADO = 1024
const LADO_CAPA = 260
function reduzida(f: CanvasImageSource, w: number, h: number, lado: number): HTMLCanvasElement {
  const k = Math.min(1, lado / Math.max(w, h))
  const cv = document.createElement('canvas')
  cv.width = Math.max(1, Math.round(w * k))
  cv.height = Math.max(1, Math.round(h * k))
  const c = cv.getContext('2d', { willReadFrequently: true })!
  c.imageSmoothingQuality = 'high'
  // (o que é transparente aparece sobre branco, como numa página)
  c.fillStyle = '#fff'
  c.fillRect(0, 0, cv.width, cv.height)
  c.drawImage(f, 0, 0, cv.width, cv.height)
  return cv
}
const semPrefixo = (d: string) => d.slice(d.indexOf(',') + 1)

/** As imagens do arquivo: ele mesmo ou, num vídeo, três momentos dele (ou os `tempos` pedidos, em segundos). */
async function quadros(arquivo: File, tempos?: number[]): Promise<HTMLCanvasElement[]> {
  const url = URL.createObjectURL(arquivo)
  try {
    if (arquivo.type.startsWith('video/')) {
      const v = await abrirVideo(url, 'Não deu para ler este vídeo.')
      const out: HTMLCanvasElement[] = []
      for (const t of tempos?.length ? tempos : [0.2, 0.5, 0.8].map((p) => v.duration * p)) {
        await quadroEm(v, Math.min(t, Math.max(0, v.duration - 0.05)))
        out.push(reduzida(v, v.videoWidth, v.videoHeight, LADO))
      }
      fecharVideo(v)
      return out
    }
    const im = new Image()
    im.src = url
    await im.decode().catch(() => {
      throw new Error('Não deu para ler esta imagem.')
    })
    // (um SVG sem tamanho próprio chega com 0 × 0)
    return [reduzida(im, im.naturalWidth || LADO, im.naturalHeight || LADO, LADO)]
  } finally {
    URL.revokeObjectURL(url)
  }
}

let vez = 0
/** Lê o arquivo que vai servir de modelo (nada é enviado ainda). `tempos`: os quadros de um vídeo (s). */
export async function lerModelo(f: File, tempos?: number[]) {
  const v = ++vez
  useModelo.setState({ lendo: true, erro: '' })
  try {
    const { arquivo } = await converterMidia(f)
    const qs = await quadros(arquivo, tempos)
    const maior = qs[0]
    const px = reduzida(maior, maior.width, maior.height, 220)
    const capa = reduzida(maior, maior.width, maior.height, LADO_CAPA)
    if (v !== vez) return
    useModelo.setState({
      lendo: false,
      arq: {
        nome: f.name,
        capa: capa.toDataURL('image/jpeg', 0.72),
        imagens: qs.map((q) => semPrefixo(q.toDataURL('image/jpeg', 0.86))),
        cores: paletaDe(px.getContext('2d')!.getImageData(0, 0, px.width, px.height).data),
      },
    })
  } catch (e) {
    if (v === vez) useModelo.setState({ lendo: false, erro: (e as Error).message || 'Não deu para ler este arquivo.' })
  }
}

/** As fontes que a IA pode escolher, por categoria. */
const listaFontes = () => MO_FONTE_CATS.map(([c, n]) => n + ': ' + MO_FONTES.filter((f) => f.c === c).map((f) => f.id + (f.n.toLowerCase().replace(/\s/g, '') === f.id ? '' : ' = ' + f.n)).join(', ')).join('\n')
/** O que vai para a IA junto com as imagens. */
export const corpoKit = (m: Modelo) => ({
  imagens: m.imagens,
  cores: m.cores.map((c) => c.cor + ' ' + (c.parte * 100).toFixed(c.parte < 0.1 ? 1 : 0) + '%').join(', '),
  guia: guiaKit(),
  opcoes: OPCOES_KIT,
  fontes: listaFontes(),
})

/** O que vem depois do template: os motions do vídeo todo, os das falas marcadas ou nada. */
export type Depois = 'plano' | 'marcadas' | 'nada'
/** A IA cria o template a partir do arquivo enviado e, com ele em uso, já faz os motions. */
export async function criarKitIA(depois: Depois) {
  const { arq } = useModelo.getState()
  if (!arq || useMotion.getState().ocupado) return
  useMotion.setState({ ocupado: true, fazendo: 'kit', msg: '' })
  const meio = depois === 'nada' ? 0.95 : 0.45
  const parar = barraAndando('A IA está criando o template a partir de “' + arq.nome + '”…', 0.04, meio, 11)
  try {
    const j = await chamarMotionIA('kit', corpoKit(arq))
    const k = kitDaIA(j.kit, 'k' + Date.now().toString(36), IDS_FONTES)
    if (!k) throw new Error('a IA não devolveu um template')
    const kit = { ...k, de: arq.nome, capa: arq.capa }
    await carregarKit(kit)
    parar()
    guardarKit(kit)
    escolherKit(kit.id)
    tirarModelo()
    const pronto = 'Template “' + kit.n + '” criado e guardado em Meus templates. '
    if (depois !== 'nada') return await (depois === 'plano' ? gerarAuto : gerarMarcadas)(meio, pronto)
    useMotion.setState({ msg: pronto + 'Os próximos motions usam o visual dele.' })
    terminarBarra()
  } catch (e) {
    parar()
    useMotion.setState({ ocupado: false, fazendo: null, barra: null, msg: '' })
    useModelo.setState({ erro: 'O template não foi criado: ' + ((e as Error).message || e) })
  }
}
