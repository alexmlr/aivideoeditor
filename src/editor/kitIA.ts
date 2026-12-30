// Um template novo a partir de um arquivo gráfico da pessoa (uma arte, um post, um slide, um cartaz, um trecho de vídeo). O arquivo vira
// uma imagem pequena aqui no navegador, as cores são medidas nela e só essa imagem vai para a IA, que devolve a ficha do template (no
// código, um "kit"). A aba "Crie o template" está em criacaoKit.ts; aqui, além da leitura, fica o de "Editar o vídeo todo com Zivo IA".
import { create } from 'zustand'
import { kitDaIA, OPCOES_KIT, type FichaKit } from '../core/kits'
import { guiaKit } from '../core/motionIA'
import { paletaDe } from '../core/paleta'
import { imagensDasRefs, type Referencia } from '../core/pedidoKit'
import { converterMidia } from '../media/converter'
import { abrirVideo, duracaoDe, fecharVideo, quadroDe, SEM_IMAGEM } from '../media/ler'
import { IDS_FONTES, MO_FONTE_CATS, MO_FONTES } from './fontesMo'
import { escolherKit, guardarKit } from './kits'
import { barraAndando, chamarMotionIA, terminarBarra, useMotion } from './motionEstado'
import { carregarKit } from './motionDesenho'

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
      try {
        const dur = await duracaoDe(v)
        const out: HTMLCanvasElement[] = []
        for (const t of !dur ? [0] : tempos?.length ? tempos : [0.2, 0.5, 0.8].map((p) => dur * p)) {
          // (a imagem vai para a IA: sem ela, é melhor parar aqui do que mandar uma preta)
          const q = await quadroDe(v, arquivo, Math.min(t, Math.max(0, dur - 0.05)), LADO)
          if (!q) throw new Error(SEM_IMAGEM)
          out.push(reduzida(q, v.videoWidth, v.videoHeight, LADO))
        }
        return out
      } finally {
        fecharVideo(v)
      }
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

/** Lê um arquivo que serve de referência: nada é enviado ainda. `tempos`: os quadros de um vídeo (s). `arquivo`: ele num formato que o navegador abre. */
export async function lerReferencia(f: File, tempos?: number[]): Promise<Referencia & { arquivo: File }> {
  const { arquivo } = await converterMidia(f)
  const qs = await quadros(arquivo, tempos)
  const maior = qs[0]
  const px = reduzida(maior, maior.width, maior.height, 220)
  return {
    arquivo,
    nome: f.name,
    video: arquivo.type.startsWith('video/'),
    capa: reduzida(maior, maior.width, maior.height, LADO_CAPA).toDataURL('image/jpeg', 0.72),
    imagens: qs.map((q) => semPrefixo(q.toDataURL('image/jpeg', 0.86))),
    cores: paletaDe(px.getContext('2d')!.getImageData(0, 0, px.width, px.height).data),
  }
}

/** As fontes que a IA pode escolher, por categoria. */
const listaFontes = () => MO_FONTE_CATS.map(([c, n]) => n + ': ' + MO_FONTES.filter((f) => f.c === c).map((f) => f.id + (f.n.toLowerCase().replace(/\s/g, '') === f.id ? '' : ' = ' + f.n)).join(', ')).join('\n')
/** O que a IA precisa para montar um template: as partes dele, as opções de cada uma e as fontes. */
export const partesKit = () => ({ guia: guiaKit(), opcoes: OPCOES_KIT, fontes: listaFontes() })
/** Os templates que voltaram, já com as fontes deles prontas para desenhar. Nenhum que sirva: erro. */
export async function kitsDaResposta(j: Record<string, unknown>, vestir: (k: FichaKit, i: number) => FichaKit): Promise<FichaKit[]> {
  const base = Date.now()
  const kits = (Array.isArray(j.kits) ? j.kits : [j.kit]).flatMap((x, i) => {
    const k = kitDaIA(x, 'k' + (base + i).toString(36), IDS_FONTES)
    return k ? [vestir(k, i)] : []
  })
  if (!kits.length) throw new Error('a Zivo IA não devolveu um template')
  await Promise.all(kits.map(carregarKit))
  return kits
}

// ---------- "Editar o vídeo todo com Zivo IA": um template com a cara do vídeo que serve de modelo ----------

export const useKitDoModelo = create<{ erro: string }>(() => ({ erro: '' }))
/** Cria um template a partir do arquivo, guarda em Meus templates e já o põe em uso. */
export async function criarKitIA(f: File, tempos?: number[]) {
  if (useMotion.getState().ocupado) return
  useKitDoModelo.setState({ erro: '' })
  useMotion.setState({ ocupado: true, fazendo: 'kit', msg: '' })
  const parar = barraAndando('A Zivo IA está criando o template a partir de “' + f.name + '”…', 0.04, 0.95, 16)
  try {
    const ref = await lerReferencia(f, tempos)
    const { imagens, sobre, cores } = imagensDasRefs([ref])
    const [kit] = await kitsDaResposta(await chamarMotionIA('kit', { imagens, sobre, cores, quantos: 1, ...partesKit() }), (k) => ({ ...k, de: ref.nome, capa: ref.capa }))
    parar()
    guardarKit(kit)
    escolherKit(kit.id)
    useMotion.setState({ msg: 'Template “' + kit.n + '” criado e guardado em Meus templates. Os próximos motions usam o visual dele.' })
    terminarBarra()
  } catch (e) {
    parar()
    useMotion.setState({ ocupado: false, fazendo: null, barra: null, msg: '' })
    useKitDoModelo.setState({ erro: (e as Error).message || String(e) })
  }
}
