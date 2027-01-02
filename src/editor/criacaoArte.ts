// Aba Aberturas → Criar com Zivo IA → "Minha arte": a pessoa envia artes do projeto dela, dá a direção que quiser, e a Zivo IA devolve aberturas (ou
// encerramentos) com as cores, as letras e os elementos gráficos dela. É a mesma chamada de "Crie o template", com as partes da abertura a mais no pedido
// (core/arteAbertura.ts), e as referências são as mesmas (criacaoKit.ts): lidas no computador dela, só imagens pequenas vão para a IA. As criadas ficam
// guardadas na hora (artes.ts); o movimento, o cenário e o ritmo se trocam depois à vontade, sem IA.
import { create } from 'zustand'
import {
  ARTE_, arteDaIA, arteParaIA, comALogo, comDirecaoArte, direcaoArteGuardada, guiaArte, opcoesArte, recadoArte, recadoMudancas, SEM_DIRECAO_ARTE, semRepetirArte,
  type ArteAbertura, type DirecaoArte, type LogoArte, type LogoNoPedido, type MudancaArte,
} from '../core/arteAbertura'
import type { LadoVinheta } from '../core/vinheta'
import { deOnde, imagensDasRefs, MAX_IMAGENS_REF, nomeLivre } from '../core/pedidoKit'
import { comNome, guardarArtes, useArtes } from './artes'
import { MAX_IDEIA, useCriacao, type Quantos } from './criacaoKit'
import { estimarKits, type Parte } from './estimativaIA'
import { IDS_FONTES } from './fontesMo'
import { partesKit } from './kitIA'
import { fotoDaLogo, midiaDaLogo } from './logoArte'
import { imagemNoPedido, logoDaIA, refDaLogo } from './logosDasRefs'
import { soltarDestaque, useFiltroModelos } from './modelosFiltro'
import { carregarKit } from './motionDesenho'
import { barraAndando, chamarMotionIA, terminarBarra, useMotion } from './motionEstado'
import { ehVertical, useEditor } from './store'
import { usarModelo, vinhetaAtual } from './vinhetas'

interface EstCriacaoArte {
  dir: DirecaoArte
  ideia: string
  quantas: Quantos
  /** Quantas a IA está criando agora. */
  pedindo: number
  erro: string
  /** A que está aberta na janela das criadas. */
  vista: string | null
  /** As que acabaram de chegar. */
  novas: string[]
}
const CHAVE = 'edv-abertura-dir'
function inicial(): EstCriacaoArte {
  let d: { dir?: unknown; ideia?: unknown; quantas?: unknown } = {}
  try {
    d = JSON.parse(localStorage.getItem(CHAVE) || '{}') ?? {}
  } catch {
    /* navegação privada, ou estragado: começa limpo */
  }
  return { dir: direcaoArteGuardada(d.dir), ideia: typeof d.ideia === 'string' ? d.ideia.slice(0, MAX_IDEIA) : '', quantas: d.quantas === 1 || d.quantas === 2 ? d.quantas : 3, pedindo: 0, erro: '', vista: null, novas: [] }
}
export const useCriacaoArte = create<EstCriacaoArte>(inicial)
const E = () => useCriacaoArte.getState()
/** Muda a direção, a ideia ou quantas criar; fica lembrado. */
export function pedirArte(p: Partial<Pick<EstCriacaoArte, 'dir' | 'ideia' | 'quantas'>>) {
  useCriacaoArte.setState({ ...p, ...(p.ideia != null && { ideia: p.ideia.slice(0, MAX_IDEIA) }) })
  const { dir, ideia, quantas } = E()
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ dir, ideia, quantas }))
  } catch {
    /* idem */
  }
}
/** Marca uma opção da direção (null, ou a que já estava marcada, devolve à IA). */
export const dirigirArte = <P extends keyof DirecaoArte>(parte: P, v: DirecaoArte[P]) => pedirArte({ dir: { ...E().dir, [parte]: E().dir[parte] === v ? null : v } })
export const verArte = (vista: string | null) => useCriacaoArte.setState({ vista, ...(!vista && { novas: [] }) })

// ---------- o pedido ----------
export interface VariacaoArte {
  de: ArteAbertura
  mudar: MudancaArte[]
  livre: string
  quantas: Quantos
}
const doVideo = (lado: LadoVinheta) => {
  const { titulo, sub } = vinhetaAtual(lado).modelo
  return { lado, titulo: titulo.trim(), sub: sub.trim(), pe: ehVertical(useEditor.getState().fontes) }
}
/** Há de onde partir: uma arte ou, ao menos, a ideia dela. */
export const podeCriarArte = (refs: number, ideia: string) => refs > 0 || !!ideia.trim()
/** Com a logo dela, uma imagem a mais mostra só a logo, ampliada (feita na hora de enviar). `na` = a imagem da arte de onde ela saiu. */
function comAFoto(p: { imagens: string[]; sobre: string }, logo: LogoArte | null | undefined, na: number) {
  const so = logo && p.imagens.length < MAX_IMAGENS_REF ? p.imagens.length + 1 : 0
  return { imagens: p.imagens, sobre: p.sobre + (so ? ' Imagem ' + so + ': só a logo da pessoa, ampliada.' : ''), logo: logo ? ({ logo, na, so } satisfies LogoNoPedido) : null }
}
function pedidoNovo(lado: LadoVinheta) {
  const { refs } = useCriacao.getState()
  const { dir, ideia, quantas } = E()
  const r = refDaLogo(refs)
  const das = imagensDasRefs(refs)
  const x = comAFoto(das, r?.logo?.logo, r ? imagemNoPedido(refs, r) : 0)
  // (a pessoa disse que não quer a logo: a IA também não a procura)
  const procura = !r && refs.length > 0 && !refs.some((y) => y.logo?.usar === false && y.logo.por !== 'talvez')
  return { ...x, cores: das.cores, procura, escolhas: recadoArte({ ...doVideo(lado), dir, quantas, semArte: !refs.length, logo: x.logo, procura }), ideia: ideia.trim(), quantos: quantas }
}
/** Pedindo só uma mudança no visual, o movimento de que ela gostou fica. */
const dirDaVariacao = ({ de, mudar, livre }: VariacaoArte): DirecaoArte =>
  mudar.length && !livre.trim() ? { arranjo: de.arranjo, revela: de.revela ?? null, cenario: de.cenario, ritmo: de.ritmo } : SEM_DIRECAO_ARTE
function pedidoVariar(lado: LadoVinheta, v: VariacaoArte) {
  const { de, mudar, livre, quantas } = v
  const capa = de.kit.capa?.startsWith('data:image/jpeg;base64,') ? de.kit.capa.slice(23) : ''
  const x = comAFoto({ imagens: capa ? [capa] : [], sobre: capa ? 'Imagem 1: a referência que deu origem ao kit de partida, em miniatura.' : '' }, de.logo && midiaDaLogo(de.logo) ? de.logo : null, capa ? 1 : 0)
  return {
    ...x, cores: '', procura: false, base: arteParaIA(de), mudar: recadoMudancas(mudar, livre),
    escolhas: recadoArte({ ...doVideo(lado), dir: dirDaVariacao(v), quantas, semArte: !capa, logo: x.logo }), quantos: quantas,
  }
}
type Pedido = ReturnType<typeof pedidoNovo> | ReturnType<typeof pedidoVariar>
/** A abertura pode ser com a logo dela: a IA diz também como a logo aparece. */
const podeTerLogo = (p: Pedido) => !!p.logo || p.procura
/** O que vai no pedido além das imagens (letras). */
const letras = (p: Pedido) => guiaArte(podeTerLogo(p)).length + p.escolhas.length + ('ideia' in p ? p.ideia.length : JSON.stringify(p.base).length + p.mudar.length)
const parte = (nome: string, p: Pedido, minimo = 0): Parte => ({ nome, usd: estimarKits(Math.max(minimo, p.imagens.length + (p.logo?.so ? 1 : 0)), p.quantos, letras(p)) })
/** (antes de ela enviar a arte, a conta é com uma imagem: o preço já está no botão) */
export const custoArte = (lado: LadoVinheta): Parte =>
  parte(lado === 'abre' ? 'Aberturas da sua arte (Claude)' : 'Encerramentos da sua arte (Claude)', pedidoNovo(lado), podeCriarArte(useCriacao.getState().refs.length, E().ideia) ? 0 : 1)
export const custoVariarArte = (lado: LadoVinheta, v: VariacaoArte): Parte => parte('Variações (Claude)', pedidoVariar(lado, v))

const NOMES: Record<LadoVinheta, [string, string]> = { abre: ['a abertura', 'aberturas'], fecha: ['o encerramento', 'encerramentos'] }
/** Chama a IA, guarda o que ela criou e abre a janela com as novas. */
async function criar(lado: LadoVinheta, p: Pedido, dir: DirecaoArte, vestir: (a: ArteAbertura) => ArteAbertura) {
  if (useMotion.getState().ocupado) return
  const { quantos } = p
  const [uma, varias] = NOMES[lado]
  useCriacaoArte.setState({ erro: '', pedindo: quantos })
  useMotion.setState({ ocupado: true, fazendo: 'arte', msg: '' })
  const parar = barraAndando('A Zivo IA está criando ' + (quantos > 1 ? quantos + ' ' + varias : uma) + '…', 0.04, 0.96, 12 + 8 * quantos)
  try {
    const kit = partesKit()
    const { logo, procura, ...corpo } = p
    const foto = logo?.so ? await fotoDaLogo(logo.logo).catch(() => null) : null
    if (logo?.so && !foto) throw new Error('não deu para ler a sua logo. Mostre de novo onde ela está na arte')
    const j = await chamarMotionIA('kit', {
      ...corpo, ...(foto && { imagens: [...corpo.imagens, foto] }), ...(procura && { logo: true }),
      ...kit, guia: kit.guia + '\n' + guiaArte(podeTerLogo(p)), opcoes: { ...kit.opcoes, ...opcoesArte(podeTerLogo(p)) },
    })
    const dela = logo?.logo ?? (procura && (await logoDaIA(useCriacao.getState().refs, j.logo))?.logo) ?? null
    const base = Date.now()
    const usados = useArtes.getState().lista.map((a) => a.kit.n)
    const lidas = (Array.isArray(j.kits) ? j.kits : [j.kit]).flatMap((x, i) => {
      const a = arteDaIA(x, ARTE_ + (base + i).toString(36), IDS_FONTES)
      if (!a) return []
      const n = nomeLivre(a.kit.n, usados)
      usados.push(n)
      return [vestir(comDirecaoArte(comNome(a, n), dir))]
    })
    if (!lidas.length) throw new Error('a Zivo IA não devolveu nada que dê para usar')
    const novas = semRepetirArte(lidas.map((a, i) => comALogo(a, dela || null, i)), dir)
    await Promise.all(novas.map((a) => carregarKit(a.kit)))
    parar()
    guardarArtes(novas)
    useCriacaoArte.setState({ vista: novas[0].id, novas: novas.map((a) => a.id), pedindo: 0 })
    terminarBarra()
  } catch (e) {
    parar()
    useMotion.setState({ ocupado: false, fazendo: null, barra: null })
    useCriacaoArte.setState({ pedindo: 0, erro: (quantos > 1 ? (lado === 'abre' ? 'As aberturas não foram criadas: ' : 'Os encerramentos não foram criados: ') : lado === 'abre' ? 'A abertura não foi criada: ' : 'O encerramento não foi criado: ') + ((e as Error).message || e) })
  }
}
/** Aberturas novas, a partir da arte e das escolhas dela (gasta crédito). */
export function criarArtes(lado: LadoVinheta) {
  const { refs } = useCriacao.getState()
  const { dir, ideia } = E()
  if (!podeCriarArte(refs.length, ideia)) return
  return criar(lado, pedidoNovo(lado), dir, (a) => ({ ...a, kit: { ...a.kit, ...(refs[0] && { de: deOnde(refs), capa: refs[0].capa }) } }))
}
/** Outras a partir de uma de que ela gostou (gasta crédito). */
export const variarArte = (lado: LadoVinheta, v: VariacaoArte) => {
  const { kit } = v.de
  return criar(lado, pedidoVariar(lado, v), dirDaVariacao(v), (a) => ({ ...a, kit: { ...a.kit, de: kit.de ?? kit.n, ...(kit.capa && { capa: kit.capa }) } }))
}

/** Põe no vídeo uma das criadas; a galeria passa a mostrar as dela. */
export function usarArte(lado: LadoVinheta, id: string) {
  verArte(null)
  soltarDestaque()
  useFiltroModelos.setState({ filtro: 'minhas', filtroFim: 'minhas', busca: '' })
  usarModelo(lado, id)
}
