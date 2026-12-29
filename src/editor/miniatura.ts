// Miniatura do vídeo (Finalização): pega um quadro do vídeo editado aqui no navegador e pede a capa ao motor escolhido
// (gerarIA.ts). Só o quadro escolhido sobe, e só se o usuário quiser usá-lo; o vídeo, nunca.
import { create } from 'zustand'
import { nomeExportacao } from '../core/plano'
import { permitir } from '../exportar/pasta'
import { abrirVideo, fecharVideo, quadroDe, SEM_IMAGEM } from '../media/ler'
import { baixarArquivo, jaBaixado } from './downloads'
import { gerarMidia } from './gerarIA'
import { destinoAgora } from './ondeSalvar'
import { useEditor } from './store'

export type FormatoMini = '16:9' | '9:16'
export const ESTILOS_MINI = [
  { id: 'impacto', nome: 'Impacto', d: 'Texto grande com contorno, cores fortes e luz no rosto' },
  { id: 'limpo', nome: 'Limpo', d: 'Profissional e moderno, com bastante respiro' },
  { id: 'dramatico', nome: 'Dramático', d: 'Fundo escuro, luz de cinema e contraste' },
  { id: 'vibrante', nome: 'Vibrante', d: 'Fundo colorido e divertido' },
  { id: 'minimal', nome: 'Minimalista', d: 'Poucos elementos e fundo liso' },
] as const
export type EstiloMini = (typeof ESTILOS_MINI)[number]['id']

export interface Miniatura {
  id: number
  url: string
  blob: Blob
  formato: FormatoMini
  titulo: string
  /** ia = gerada pela IA; local = montada aqui no navegador (grátis). */
  origem: 'ia' | 'local'
}

interface Miniaturas {
  lista: Miniatura[]
  /** A que está sendo criada agora, com o andamento (0 a 1). */
  indo: { como: Miniatura['origem']; pct: number } | null
  erro: string
}

/** As miniaturas deste vídeo. */
export const useMiniaturas = create<Miniaturas>(() => ({ lista: [], indo: null, erro: '' }))
/** O que a pessoa pediu para a próxima (fica ao sair da aba). */
export interface PedidoMini {
  /** null = o do vídeo. */
  formato: FormatoMini | null
  titulo: string
  estilo: EstiloMini
  extra: string
  /** Leva um quadro do vídeo, e qual: o instante dele no vídeo sem a abertura (s; null = um perto do começo). */
  usarQuadro: boolean
  x: number | null
  /** O que está no palco: uma pronta (o id dela), o quadro, ou null = a mais nova. */
  vista: number | 'quadro' | null
}
const PEDIDO: PedidoMini = { formato: null, titulo: '', estilo: 'impacto', extra: '', usarQuadro: true, x: null, vista: null }
export const usePedidoMini = create<PedidoMini>(() => PEDIDO)
let prox = 1
// outro vídeo: as de antes ficam no projeto delas
const semEd = useEditor.subscribe((s, a) => {
  if (s.token === a.token) return
  useMiniaturas.setState({ lista: [], erro: '' })
  usePedidoMini.setState(PEDIDO)
})
import.meta.hot?.dispose(semEd)
/** De volta de um projeto salvo. */
export function porMiniaturas(lista: Miniatura[]) {
  prox = Math.max(prox, ...lista.map((m) => m.id + 1))
  useMiniaturas.setState({ lista })
}

/** Cria uma miniatura mostrando o andamento: ela vem de uma vez, então ele sobe pelo tempo esperado (s) e para perto do fim até
 *  ela chegar. Sair da Finalização no meio não perde nada. */
export async function criarMiniatura(como: Miniatura['origem'], esperado: number, fazer: () => Promise<Miniatura>): Promise<Miniatura | null> {
  if (useMiniaturas.getState().indo) return null
  const t0 = performance.now()
  const anda = () => useMiniaturas.setState({ indo: { como, pct: Math.max(0.02, 0.95 * (1 - Math.exp((-2 * (performance.now() - t0)) / 1000 / esperado))) } })
  useMiniaturas.setState({ erro: '' })
  anda()
  const tique = setInterval(anda, 250)
  try {
    return await fazer()
  } catch (e) {
    useMiniaturas.setState({ erro: String((e as Error).message || e) })
    return null
  } finally {
    clearInterval(tique)
    useMiniaturas.setState({ indo: null })
  }
}

/** Um quadro do vídeo (o endereço e o arquivo dele), em JPEG (lado maior de até `maxLado` px). */
export async function capturarQuadro(url: string, file: Blob, t: number, maxLado = 1280): Promise<Blob> {
  const v = await abrirVideo(url)
  try {
    const esc = Math.min(1, maxLado / Math.max(v.videoWidth, v.videoHeight))
    // (ele pode ir para a IA: sem imagem, é melhor parar aqui do que mandar uma preta)
    const q = await quadroDe(v, file, t, Math.round(v.videoWidth * esc))
    if (!q) throw new Error(SEM_IMAGEM)
    const c = document.createElement('canvas')
    c.width = Math.round(v.videoWidth * esc)
    c.height = Math.round(v.videoHeight * esc)
    c.getContext('2d')!.drawImage(q, 0, 0, c.width, c.height)
    return await new Promise<Blob>((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Não deu para ler o quadro.'))), 'image/jpeg', 0.9))
  } finally {
    fecharVideo(v)
  }
}

/** Pede uma miniatura à IA com o motor escolhido (gasta crédito) e guarda na lista. */
export async function gerarMiniatura(p: { titulo: string; estilo: EstiloMini; extra: string; formato: FormatoMini; quadro: Blob | null; motor: string }): Promise<Miniatura> {
  const blob = await gerarMidia({ tarefa: 'miniatura', motor: p.motor, titulo: p.titulo, estilo: p.estilo, extra: p.extra, formato: p.formato, quadro: p.quadro })
  return guardar(blob, p.formato, p.titulo, 'ia')
}

/** Põe uma miniatura pronta na lista. */
export function guardar(blob: Blob, formato: FormatoMini, titulo: string, origem: Miniatura['origem']): Miniatura {
  const m: Miniatura = { id: prox++, url: URL.createObjectURL(blob), blob, formato, titulo: titulo.replace(/\*/g, ''), origem }
  useMiniaturas.setState((s) => ({ lista: [m, ...s.lista] }))
  return m
}

export const tirarMiniatura = (id: number) => {
  useMiniaturas.setState((s) => ({ lista: s.lista.filter((m) => m.id !== id) }))
  usePedidoMini.setState((s) => (s.vista === id ? { vista: null } : s))
}

/** Nome do arquivo de uma miniatura (meu-video_miniatura_1.png...). */
export const nomeMiniatura = (m: Miniatura) => nomeExportacao(useEditor.getState().fontes) + '_miniatura_' + m.id + (m.blob.type.includes('jpeg') ? '.jpg' : m.blob.type.includes('webp') ? '.webp' : '.png')

/** Grava a miniatura na pasta do projeto, em "miniaturas/". */
export async function salvarNaPasta(pasta: FileSystemDirectoryHandle, m: Miniatura): Promise<string> {
  const dir = await pasta.getDirectoryHandle('miniaturas', { create: true })
  const nome = nomeMiniatura(m)
  const arq = await dir.getFileHandle(nome, { create: true })
  const w = await arq.createWritable()
  await w.write(m.blob)
  await w.close()
  return 'miniaturas/' + nome
}

/** Entrega a miniatura onde a pessoa guarda os arquivos: na pasta do projeto, em "miniaturas/", ou nos Downloads. */
export async function baixarMiniatura(m: Miniatura) {
  const pasta = destinoAgora()
  const nome = nomeMiniatura(m)
  if (!pasta) return baixarArquivo(m.blob, nome)
  if (!(await permitir(pasta, true))) throw new Error('O navegador não deu permissão para gravar na pasta.')
  await salvarNaPasta(pasta, m)
  jaBaixado({ nome, pasta: pasta.name + '/miniaturas', bytes: m.blob.size, ler: async () => m.blob })
}
