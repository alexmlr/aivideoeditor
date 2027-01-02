// Motion Graphics → "Crie o template": o que a pessoa enviou de referência, a direção que ela escolheu e os templates que a Zivo IA criou a partir
// disso. As referências são lidas no computador dela; para a IA vão só imagens pequenas (de um vídeo, alguns momentos). Os criados ficam aqui
// até ela guardar em "Meus templates" ou tirar. As referências servem também para a abertura feita da arte dela (criacaoArte.ts).
import { create } from 'zustand'
import { comDirecao, direcaoGuardada, SEM_DIRECAO, textoDirecao, textoMudancas, type DirecaoKit, type MudancaKit } from '../core/direcaoKit'
import { kitGuardado, type FichaKit } from '../core/kits'
import { fichaDoDesenho, vestirDesenho, type DesenhoLivre } from '../core/motionLivre'
import { coresDaCara } from '../core/paleta'
import { deOnde, fichaParaIA, imagensDasRefs, MAX_REFS, nomeLivre, SOBRE_DESENHO, textoDoDesenho, type Referencia } from '../core/pedidoKit'
import type { LogoAchada } from '../core/arteAbertura'
import { useAbaMeio } from './abaMeio'
import { estimarKits, type Parte } from './estimativaIA'
import { IDS_FONTES } from './fontesMo'
import { kitsDaResposta, lerReferencia, partesKit } from './kitIA'
import { apagarKit, escolherKit, guardarKit, resolverKit, todosKits, useKits } from './kits'
import { barraAndando, chamarMotionIA, terminarBarra, useMotion } from './motionEstado'

export interface Ref extends Referencia {
  id: number
  /** A logo da pessoa que há nela (logosDasRefs.ts). null = nenhuma; sem isto, ainda não se procurou. */
  logo?: LogoAchada | null
}
export type Quantos = 1 | 2 | 3
export const MAX_IDEIA = 1500
/** Quantos ficam à espera de a pessoa guardar ou tirar. */
const MAX_NOVOS = 24

interface EstCriacao {
  refs: Ref[]
  /** Quantos arquivos ainda estão sendo lidos. */
  lendo: number
  /** Quantos templates a IA está criando agora. */
  pedindo: number
  erro: string
  /** Um arquivo que não deu para ler. */
  erroRef: string
  dir: DirecaoKit
  ideia: string
  quantos: Quantos
  novos: FichaKit[]
  /** O template aberto na janela dos criados. */
  vista: string | null
}
const CH = { novos: 'edv-mokits-novos', dir: 'edv-mokit-dir', refs: 'edv-mokit-refs' }
const ler = (onde: () => Storage, k: string): unknown => {
  try {
    return JSON.parse(onde().getItem(k) || 'null')
  } catch {
    return null
  }
}
const gravar = (onde: () => Storage, k: string, v: unknown) => {
  try {
    onde().setItem(k, JSON.stringify(v))
  } catch {
    /* sem espaço: vale até fechar a aba */
    try {
      onde().removeItem(k)
    } catch {
      /* navegação privada */
    }
  }
}
const [local, daAba] = [() => localStorage, () => sessionStorage]
const quantosDe = (v: unknown): Quantos => (v === 1 || v === 2 ? v : 3)
function inicial(): EstCriacao {
  const d = (ler(local, CH.dir) ?? {}) as { dir?: unknown; ideia?: unknown; quantos?: unknown }
  const novos = ler(local, CH.novos)
  // (as referências só atravessam uma atualização da página)
  const refs = ler(daAba, CH.refs)
  return {
    refs: Array.isArray(refs) ? (refs as Ref[]).filter((r) => r && typeof r.capa === 'string' && Array.isArray(r.imagens) && Array.isArray(r.cores)).slice(0, MAX_REFS) : [],
    lendo: 0,
    pedindo: 0,
    erro: '',
    erroRef: '',
    dir: direcaoGuardada(d.dir),
    ideia: typeof d.ideia === 'string' ? d.ideia.slice(0, MAX_IDEIA) : '',
    quantos: quantosDe(d.quantos),
    novos: Array.isArray(novos) ? novos.map((j) => kitGuardado(j, IDS_FONTES)).filter((k): k is FichaKit => !!k) : [],
    vista: null,
  }
}
export const useCriacao = create<EstCriacao>(inicial)
const E = () => useCriacao.getState()

const salvarDir = () => {
  const { dir, ideia, quantos } = E()
  gravar(local, CH.dir, { dir, ideia, quantos })
}
export function dirigir(x: Partial<DirecaoKit>) {
  useCriacao.setState((s) => ({ dir: { ...s.dir, ...x } }))
  salvarDir()
}
export function contarIdeia(ideia: string) {
  useCriacao.setState({ ideia: ideia.slice(0, MAX_IDEIA) })
  salvarDir()
}
export function pedirQuantos(quantos: Quantos) {
  useCriacao.setState({ quantos })
  salvarDir()
}
export const limparDirecao = () => dirigir(SEM_DIRECAO)

// ---------- as referências ----------

const porRefs = (refs: Ref[]) => {
  useCriacao.setState({ refs })
  gravar(daAba, CH.refs, refs)
}
/** Os arquivos delas, inteiros, enquanto a página está aberta: é deles que a logo sai grande. */
const originais = new Map<number, Blob>()
/** A imagem de uma referência: o arquivo dela ou, depois de atualizar a página, a que ficou guardada. */
export function imagemDaRef({ id, imagens }: Pick<Ref, 'id' | 'imagens'>): Blob {
  const b = originais.get(id) ?? new Blob([Uint8Array.from(atob(imagens[0] ?? ''), (c) => c.charCodeAt(0))], { type: 'image/jpeg' })
  originais.set(id, b)
  return b
}
/** Muda a logo de uma delas; só uma por vez é a da pessoa. */
export const porLogoNaRef = (id: number, logo: LogoAchada | null) =>
  porRefs(E().refs.map((r) => (r.id === id ? { ...r, logo } : logo?.usar && r.logo?.usar ? { ...r, logo: { ...r.logo, usar: false } } : r)))
let seq = Date.now()
/** Lê os arquivos enviados, um por vez (um PSD ou um vídeo ocupam a máquina). */
export async function enviarRefs(arquivos: readonly File[]) {
  const cabem = MAX_REFS - E().refs.length - E().lendo
  const usa = arquivos.slice(0, Math.max(0, cabem))
  useCriacao.setState((s) => ({ lendo: s.lendo + usa.length, erroRef: arquivos.length > usa.length ? 'São até ' + MAX_REFS + ' referências por vez.' : '' }))
  for (const f of usa) {
    try {
      const { arquivo, ...r } = await lerReferencia(f)
      const id = ++seq
      if (!r.video) originais.set(id, arquivo)
      porRefs([...E().refs, { ...r, id }])
    } catch (e) {
      useCriacao.setState({ erroRef: f.name + ': ' + ((e as Error).message || 'não deu para ler este arquivo.') })
    } finally {
      useCriacao.setState((s) => ({ lendo: s.lendo - 1 }))
    }
  }
}
export function tirarRef(id: number) {
  originais.delete(id)
  porRefs(E().refs.filter((r) => r.id !== id))
  useCriacao.setState({ erroRef: '' })
}
/** As cores que mais marcam nas referências, juntas. */
export const coresDasRefs = (refs: readonly Referencia[], n = 6): string[] => coresDaCara(refs.flatMap((r) => r.cores), n)

// ---------- o pedido ----------

/** Há de onde partir: uma referência, uma escolha ou uma ideia. */
export const temDeOnde = ({ refs, dir, ideia }: Pick<EstCriacao, 'refs' | 'dir' | 'ideia'>) => refs.length > 0 || !!ideia.trim() || !!textoDirecao(dir, false)
const pedidoNovo = ({ refs, dir, ideia, quantos }: Pick<EstCriacao, 'refs' | 'dir' | 'ideia' | 'quantos'>) => ({
  ...imagensDasRefs(refs),
  escolhas: textoDirecao(dir, refs.length > 0),
  ideia: ideia.trim(),
  quantos,
})
export interface Variacao {
  de: FichaKit
  mudar: MudancaKit[]
  livre: string
  quantos: Quantos
}
const pedidoVariar = ({ de, mudar, livre, quantos }: Variacao) => {
  // (a referência dele vai junto: a miniatura guardada nele)
  const capa = de.capa?.startsWith('data:image/jpeg;base64,') ? de.capa.slice(23) : ''
  return { imagens: capa ? [capa] : [], sobre: capa ? 'Imagem 1: a referência que deu origem ao kit de partida, em miniatura.' : '', cores: '', base: fichaParaIA(de), mudar: textoMudancas(mudar, livre), quantos }
}
/** O motion que ela fez do zero (Estudio.tsx), para virar um template completo. capa = ele numa imagem (JPEG). */
export interface DoDesenho {
  d: DesenhoLivre
  nome: string
  capa: string
  livre: string
  quantos: Quantos
}
const pedidoDoDesenho = ({ d, nome, capa, livre, quantos }: DoDesenho) => ({
  imagens: [capa.slice(capa.indexOf(',') + 1)], sobre: SOBRE_DESENHO, cores: '', base: fichaParaIA(fichaDoDesenho(d, 'dela', nome || 'Meu motion', IDS_FONTES)), mudar: textoDoDesenho(d, quantos, livre), quantos,
})
type Pedido = ReturnType<typeof pedidoNovo> | ReturnType<typeof pedidoVariar>
const letras = (p: Pedido) => ('escolhas' in p ? p.escolhas.length + p.ideia.length : JSON.stringify(p.base).length + p.mudar.length)
const parte = (nome: string, p: Pedido, minimo = 0): Parte => ({ nome, usd: estimarKits(Math.max(minimo, p.imagens.length), p.quantos, letras(p)) })
/** (antes de ela escolher algo, a conta é com uma imagem: o preço já está no botão) */
export const custoCriar = (s: Pick<EstCriacao, 'refs' | 'dir' | 'ideia' | 'quantos'>): Parte => parte('Templates novos (Claude)', pedidoNovo(s), temDeOnde(s) ? 0 : 1)
export const custoVariar = (v: Variacao): Parte => parte('Variações do template (Claude)', pedidoVariar(v))
export const custoDoDesenho = (v: DoDesenho): Parte => parte('Template a partir do seu motion (Claude)', pedidoDoDesenho(v))

/** Chama a IA e abre a janela com o que ela criou, os novos na frente. */
async function criar(p: Pedido, vestir: (k: FichaKit, i: number) => FichaKit) {
  if (useMotion.getState().ocupado) return
  const { quantos } = p
  useCriacao.setState({ erro: '', erroRef: '', pedindo: quantos })
  useMotion.setState({ ocupado: true, fazendo: 'kit', msg: '' })
  const parar = barraAndando(quantos > 1 ? 'A Zivo IA está criando ' + quantos + ' templates…' : 'A Zivo IA está criando o template…', 0.04, 0.96, 12 + 8 * quantos)
  try {
    const j = await chamarMotionIA('kit', { ...p, ...partesKit() })
    const usados = [...E().novos, ...todosKits()].map((k) => k.n)
    const kits = await kitsDaResposta(j, (k, i) => {
      const n = nomeLivre(k.n, usados)
      usados.push(n)
      return vestir({ ...k, n }, i)
    })
    parar()
    porNovos([...kits, ...E().novos].slice(0, MAX_NOVOS))
    useCriacao.setState({ vista: kits[0].id, pedindo: 0 })
    terminarBarra()
  } catch (e) {
    parar()
    useMotion.setState({ ocupado: false, fazendo: null, barra: null })
    useCriacao.setState({ pedindo: 0, erro: (quantos > 1 ? 'Os templates não foram criados: ' : 'O template não foi criado: ') + ((e as Error).message || e) })
  }
}
export function criarTemplates() {
  const s = E()
  if (!temDeOnde(s)) return
  const { refs, dir } = s
  return criar(pedidoNovo(s), (k, i) => ({ ...comDirecao(k, dir, i), de: deOnde(refs), ...(refs[0] && { capa: refs[0].capa }) }))
}
/** Outros a partir de um que ela gostou. O motion que ela fez do zero vai junto, com as cores e as letras de cada um. */
export const criarVariacoes = ({ de, ...v }: Variacao) =>
  criar(pedidoVariar({ de, ...v }), (k) => ({ ...k, de: de.de ?? de.n, ...(de.capa && { capa: de.capa }), ...(de.livre && { livre: vestirDesenho(de.livre, de, k, true) }) }))
/** O template completo do motion que ela fez: ele continua lá dentro, como o primeiro tipo. */
export const criarDoDesenho = (v: DoDesenho) => criar(pedidoDoDesenho(v), (k) => ({ ...k, de: v.nome || 'seu motion', capa: v.capa, livre: v.d }))

// ---------- os criados ----------

/** Abre a janela dos criados num deles (null = fecha). */
export const verCriado = (vista: string | null) => useCriacao.setState({ vista })

function porNovos(novos: FichaKit[]) {
  useCriacao.setState({ novos })
  gravar(local, CH.novos, novos)
}
/** Tira de "Suas criações" um que ela não quis (os guardados saem por removerKit). */
export const tirarNovo = (id: string) => porNovos(E().novos.filter((k) => k.id !== id))
export const renomearNovo = (id: string, n: string) => porNovos(E().novos.map((k) => (k.id === id ? { ...k, n: n.trim().slice(0, 28) || k.n } : k)))
/** Vai para "Meus templates": fica para os próximos projetos. false = sem espaço no navegador: ele continua entre os novos. */
export function guardarNovo(id: string): boolean {
  const k = E().novos.find((x) => x.id === id)
  if (!k) return true
  if (guardarKit(k)) {
    tirarNovo(id)
    return true
  }
  apagarKit(id)
  useCriacao.setState({ erro: 'Não há espaço no navegador para guardar este template. Exclua um que não usa mais e tente de novo.' })
  return false
}
/** O template passa a ser o dos próximos motions, aberto na aba "Templates". */
export function usarCriado(id: string) {
  if (!guardarNovo(id)) return
  escolherKit(id)
  useCriacao.setState({ vista: null })
  useMotion.setState({ kitAberto: true, prevTpl: null })
  useAbaMeio.setState({ sub: 'kits' })
}
/** Os criados pela IA: os que esperam por ela e os que ela guardou, com os ajustes dela. */
export function useCriados(): { k: FichaKit; novo: boolean }[] {
  const novos = useCriacao((s) => s.novos)
  const meus = useKits((s) => s.meus)
  useKits((s) => s.ajustes)
  return [...novos.map((k) => ({ k, novo: true })), ...meus.filter((k) => !novos.some((n) => n.id === k.id)).map((k) => ({ k: resolverKit(k.id), novo: false }))]
}
