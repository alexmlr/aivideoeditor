// "Editar o vídeo todo com Zivo IA" (Upload): executa o plano etapa por etapa, com as mesmas funções dos botões do editor e passando pelas telas
// de verdade: a pessoa vê o vídeo sendo feito e, no fim, mexe em tudo à mão. Nada do que ela já tinha feito é refeito. Uma chamada paga só
// começa se couber no valor autorizado (gastoEdicao.ts); o que não couber, falhar ou não for preciso é pulado, com o motivo.
import { create } from 'zustand'
import { diagnosticar } from '../core/audio/agenda'
import { ESTILOS_AUDIO, type EstiloPronto } from '../core/audio/ajustes'
import { ligada, ligar, mudancas, outroTemplate, QUANTOS, TODAS, type Mudanca, type ParteEdicao, type PlanoEdicao } from '../core/edicaoIA'
import { CAMADAS_MAX, insDe } from '../core/inserts'
import { ehCena } from '../core/motionCena'
import { quadroNoTempo, src2ed } from '../core/trechos'
import type { LadoVinheta } from '../core/vinheta'
import { trechosAgora, trechosDaGravacao } from './agora'
import { removerInsert, type Insert } from './buscaInserts'
import { comCarga, useCargaVoz } from './cargaVoz'
import { CLIMA_DO_MODELO, contaDoVideo, detalheDe, jaNoVideo, linhasDoPlano, NOMES, type ItemPlano } from './catalogoIA'
import { useAbaMeio, type AbaMeio } from './abaMeio'
import { contaDosMotions, custoDe, custoMotions, encaixar, impactoDoPlano, jaFeita, minhasNoVideo, motorDoNivel, nomeMidias, SEG_VIDEO_IA, somaCustos, usdMidia, type ContaVideo, type Custo } from './custoEdicao'
import { coresDoVideo, legendaDoVideo } from './escolhasIA'
import { fmtTempo } from './formato'
import { cabe, pagar, resta } from './gastoEdicao'
import { descartarPlano, falasParaPlano, gerarPlano, mudarItemPlano, pararGeracao, planejarComIA, roteiroMantido, useGeracaoIA, useGerar } from './geracaoIA'
import { pedirIdeias, useIntroIA } from './iaIntro'
import { porMidiasDela, useInsIA } from './insercaoIA'
import { criarKitIA, useKitDoModelo } from './kitIA'
import { escolherKit, resolverKit, todosKits, useKits } from './kits'
import { mudarLegendas, useLegendas } from './legendas'
import { falasDeGancho } from './lugarAbertura'
import { capturarQuadro, criarMiniatura, gerarMiniatura, useMiniaturas, type EstiloMini } from './miniatura'
import { gerarAuto, pintarMotions, removerMotion, useMotion, usarKitNosMotions } from './motionEstado'
import { comReserva } from './gerarIA'
import { esperaDoMotor, motorIA } from './motoresIA'
import { souAdmin } from './quemVe'
import { carregarPool, midiaPorId } from './pool'
import { previaAtual } from './previa'
import { enviar, resumoProcesso } from './processar'
import { ate, manterAcordado, pausa } from './relogio'
import { criarTrilha, MAX_TEXTO, trilhaDe, useSonsIA, usarTrilha, type Clima } from './sonsIA'
import { ehVertical, useEditor } from './store'
import { melhorarVoz, temTratamento, usarEstilo } from './tratamento'
import { useVideoModelo } from './videoModelo'
import { MODELOS } from './vinhetaDesenho'
import { BIBLIOTECA } from './vinhetaSintese'
import { escolherSom, inserirVinheta, mudarVinheta, noVideo, removerVinheta, somDeFabrica, textoDeExemplo, textosDe, usarPronta, vinhetaAtual } from './vinhetas'
import { calcularVoz, mudarAudio, useVoz } from './vozEstado'
import { melhorarComIA, useVozIA } from './vozIA'

/** Um passo da edição: uma etapa do plano ou, num ajuste, também a troca do visual dos motions. */
export type ItemPasso = ItemPlano | 'template'
export const NOME_PASSO: Record<ItemPasso, string> = { ...NOMES, template: 'Template dos motions' }
export type EstadoPasso = 'espera' | 'indo' | 'feito' | 'pulou' | 'falhou'
export interface Passo {
  k: ItemPasso
  estado: EstadoPasso
  /** O que ele faz; terminado, o que saiu dele ou por que não saiu. */
  txt: string
}
interface Edicao {
  rodando: boolean
  parando: boolean
  /** A última rodada: o vídeo todo ou só um ajuste. */
  modo: 'tudo' | 'ajuste'
  passos: Passo[]
  /** Os cortes não saíram: sem eles não há o que editar. */
  erro: string
  /** O plano pedido (para completar o que faltou) e como ele ficou no vídeo: o que não saiu está desligado. */
  pedido: PlanoEdicao | null
  feito: PlanoEdicao | null
  /** O que a pessoa já tinha posto no vídeo antes da primeira edição. */
  dela: ParteEdicao[]
}
const VAZIA: Edicao = { rodando: false, parando: false, modo: 'tudo', passos: [], erro: '', pedido: null, feito: null, dela: [] }
export const useEdicao = create<Edicao>(() => VAZIA)
const EU = () => useEdicao.getState()
const ED = () => useEditor.getState()

/** O que a edição criou, para um ajuste refazer só isso (o template, o feito a partir do vídeo de referência). */
let criados = { minhas: [] as string[], midias: [] as string[], motions: [] as string[], template: '' }
/** O que contamos do vídeo às outras IAs. */
let contado = ''
export function esquecerEdicao() {
  criados = { minhas: [], midias: [], motions: [], template: '' }
  contado = ''
  useEdicao.setState(VAZIA)
}

/** Nenhuma chamada paga nova começa; o que já está sendo criado termina e entra no vídeo. */
export function pararEdicao() {
  if (!EU().rodando) return
  useEdicao.setState({ parando: true })
  pararGeracao()
}

let ir: (rota: string) => void = () => undefined
/** Como trocar de etapa (a janela da conversa entrega o do roteador). */
export const definirIr = (f: typeof ir) => {
  ir = f
}

async function irPara(rota: string) {
  if (location.pathname === rota) return
  ir(rota)
  await ate(() => location.pathname === rota, 4000)
  // (a tela da etapa acabou de montar)
  await pausa(200)
}
/** Quanto a tela dos cortes fica à vista (ms). */
const VER_CORTES = 1600

// ---------- o que cada etapa faz ----------

/** Não é erro: a etapa não era preciso, não coube no valor ou a pessoa parou antes dela. */
class Pulou extends Error {}
const NAO_COUBE = 'Não coube no valor autorizado'
const PAROU = 'Você parou antes'
async function paga<T>(c: Custo, f: () => Promise<T>): Promise<T> {
  if (EU().parando) throw new Pulou(PAROU)
  if (!cabe(c)) throw new Pulou(NAO_COUBE)
  return pagar(c, f)
}

/** O plano desta rodada. As etapas anotam nele o que saiu mesmo (o título, quantas mídias, o template novo). */
let p: PlanoEdicao
const anota = <K extends 'abertura' | 'midias' | 'motions' | 'miniatura'>(k: K, x: Partial<PlanoEdicao[K]>) => {
  p = { ...p, [k]: { ...p[k], ...x } }
}
/** As partes que já saíram ou não vão sair: não entram mais na conta. */
let resolvidas = new Set<ParteEdicao>()
/** Cabe pedir à IA um título para a abertura (senão, vai o que a decupagem sugeriu). */
let pedeTitulo = true
const conta = () => contaDoVideo([...new Set([...jaNoVideo(), ...resolvidas])])
const custo = (k: Parameters<typeof custoDe>[0]) => custoDe(k, p, contaDoVideo([]))

async function cortar(): Promise<string> {
  const indo = () => !!ED().proc?.estados.slice(1).includes('run')
  // (a pessoa já tinha mandado decupar: é só esperar)
  if (indo()) await ate(() => !indo(), 60 * 60e3)
  const c = custo('cortes')
  if (!ED().pronto) {
    await irPara('/editor')
    await paga(c, () => enviar())
    // uma segunda chance: o que já foi transcrito não é cobrado de novo
    if (!ED().pronto && !EU().parando && cabe(custo('cortes'))) await pagar(custo('cortes'), () => enviar())
  }
  const { pronto, proc, decupagem } = ED()
  if (!pronto) throw new Error(proc?.msgs[proc.estados.indexOf('err')] || 'Não deu para transcrever e cortar o vídeo.')
  const n = decupagem?.cortes.length ?? 0
  return (n ? n + (n > 1 ? ' cortes · ' : ' corte · ') : '') + 'o vídeo ficou com ' + fmtTempo(trechosDaGravacao().edDur)
}

/** As medidas do som antes deste tratamento (as novas chegam um pouco depois da conta do volume). */
let medidasAntes: unknown = null
async function tratar(): Promise<string> {
  if (temTratamento(ED())) return 'Já estava tratada: ficou como você deixou'
  medidasAntes = useVoz.getState().medidas
  await comCarga(melhorarVoz)
  if (!useVoz.getState().analise) throw new Error(useVoz.getState().erro || 'Não deu para analisar o som.')
  return estilo(p.audio.estilo)
}
async function estilo(k: string): Promise<string> {
  if (!Object.hasOwn(ESTILOS_AUDIO, k)) return 'Ajustada ao que a gravação pedia'
  usarEstilo(k as EstiloPronto)
  await calcularVoz()
  return 'Estilo ' + ESTILOS_AUDIO[k as EstiloPronto].n
}
/** Ainda com muito barulho ou eco depois do tratamento feito no computador. */
async function gravacaoRuim(): Promise<boolean> {
  await ate(() => useVoz.getState().medidas !== medidasAntes, 8000)
  const { medidas, volume } = useVoz.getState()
  if (!medidas || !volume) return false
  return diagnosticar(medidas.depois, volume.depoisLufs, ED().audio.alvo ?? undefined).some((d) => (d.k === 'ruido' || d.k === 'eco') && d.grau === 2)
}
async function separarVoz(coube = true): Promise<string> {
  if (p.audio.voz === 'precisa' && !(await gravacaoRuim())) throw new Pulou('Não precisou: a gravação está boa')
  if (!coube) throw new Pulou(NAO_COUBE)
  const quer = trechosDaGravacao().ranges.map((r): [number, number] => [r.s, r.e])
  if (!(await paga(custo('voz'), () => melhorarComIA(quer)))) throw new Pulou('Cancelada')
  mudarAudio({ ia: true }, true)
  await calcularVoz()
  return 'Separada do barulho'
}

async function musica(): Promise<string> {
  useSonsIA.setState({ clima: p.trilha.clima as Clima, quer: p.trilha.pedido.slice(0, MAX_TEXTO) })
  if (!(await paga(custo('trilha'), () => criarTrilha(false)))) throw new Error(useSonsIA.getState().erro || 'A música não saiu.')
  return trilhaDe(ED().sons)?.nome ?? ''
}

/** O template: um novo, com a cara do vídeo de referência, ou o escolhido. Devolve o que contar dele. */
async function vestir(): Promise<string> {
  const { arq } = useVideoModelo.getState()
  let txt = ''
  if (p.motions.doModelo && todosKits().some((k) => k.id === criados.template)) anota('motions', { template: criados.template })
  else if (p.motions.doModelo && arq) {
    const c = custo('template')
    if (!EU().parando && cabe(c)) {
      const antes = useKits.getState().atual
      await pagar(c, () => criarKitIA(arq.arquivo, p.quadros.map((q) => arq.tempos[q - 1]).filter((t) => t != null)))
      const { atual } = useKits.getState()
      if (atual !== antes) {
        criados.template = atual
        anota('motions', { template: atual, doModelo: false })
        return 'template “' + resolverKit(atual).n + '”, com a cara do modelo'
      }
      txt = 'o template novo não saiu (' + (useKitDoModelo.getState().erro || 'a IA não respondeu') + ')'
    }
  }
  anota('motions', { doModelo: false })
  if (todosKits().some((k) => k.id === p.motions.template)) escolherKit(p.motions.template)
  return txt || 'template ' + resolverKit().n
}

// ---------- a abertura e o encerramento ----------

/** As duas cores do vídeo: as da pessoa ou as do template dos motions. */
const cores = () => coresDoVideo(p.cores, resolverKit(p.motions.template))
const daVinheta = () => ({ c1: cores()[0], c2: cores()[1] })
/** O som de cada clima: o feito para o modelo ou um da biblioteca do editor (nenhum custa). */
const SOM_DO_CLIMA: Record<string, string> = { epica: 'cinema', tecnologia: 'digital', alegre: 'animada', elegante: 'elegante', urbana: 'batida', suspense: 'suspense', retro: 'retro', games: 'games' }
function somDe(lado: LadoVinheta, clima: string) {
  const s = clima !== CLIMA_DO_MODELO && BIBLIOTECA.find((x) => x.id === SOM_DO_CLIMA[clima])
  escolherSom(lado, s ? { id: 'lib:' + s.id, nome: s.n } : somDeFabrica(vinhetaAtual(lado)))
}
/** Só depois de uma fala que já prendeu quem assiste (s). */
const GANCHO_S = 3
function gancho(): number | undefined {
  const { items, fontes, fps, ranges, edDur } = trechosDaGravacao()
  return falasDeGancho(items, fontes, fps).find((f) => src2ed(ranges, edDur, f.b) >= GANCHO_S)?.uid
}
const contar = (modelo: string, titulo: string) => (MODELOS.find((m) => m.id === modelo)?.n ?? '') + (titulo ? ' · “' + titulo + '”' : '')

async function abrir(): Promise<string> {
  const a = p.abertura
  let { titulo, sub } = a
  // sem um título da pessoa: o que já está no vídeo, um escrito pela IA ou o que a decupagem sugeriu
  const dela = noVideo('abre')
  if (!titulo && dela && !textoDeExemplo(dela)) ({ titulo, sub } = dela.modelo)
  if (!titulo && pedeTitulo && !EU().parando && cabe(custo('abertura'))) {
    await pagar(custo('abertura'), () => pedirIdeias('abre'))
    const i = useIntroIA.getState().ideias.abre.lista[0]
    if (i) ({ titulo, sub } = i.modelo)
  }
  titulo ||= ED().titulo.trim()
  if (!titulo) throw new Pulou('Ficou sem um título: crie na aba Aberturas')
  usarPronta('abre', { id: a.modelo, titulo, sub, ...daVinheta() })
  mudarVinheta('abre', { dur: a.seg, depois: a.lugar === 'gancho' ? gancho() : undefined })
  somDe('abre', a.clima)
  if (!noVideo('abre')) inserirVinheta('abre', false)
  anota('abertura', { titulo, sub })
  return contar(a.modelo, titulo)
}
async function fechar(): Promise<string> {
  const e = p.encerramento
  const [t, s] = textosDe(e.modelo)
  // (o "@seucanal" do exemplo não é o canal de ninguém)
  usarPronta('fecha', { id: e.modelo, titulo: e.titulo || t, sub: e.titulo ? e.sub : e.sub || (s.startsWith('@') ? '' : s), ...daVinheta() })
  mudarVinheta('fecha', { dur: e.seg })
  if (!noVideo('fecha')) inserirVinheta('fecha', false)
  return contar(e.modelo, e.titulo || t)
}

// ---------- as mídias, os motions, as legendas e a miniatura ----------

/** Os motivos já contados nesta rodada: nas outras etapas, basta dizer qual motor fez. */
let contados = new Set<string>()
/** O motor `fez` no lugar do pedido (só em `quantas`, se não foi em todas), e por quê. Para o administrador: as outras pessoas não veem motores. */
function comOutro(pedido: string, fez: string, motivo: string, quantas = 0): string {
  if (!souAdmin()) return ''
  const nome = (id: string) => motorIA(id)?.nome ?? id
  const porque = contados.has(motivo) ? '' : '. ' + motivo.replace(/\s*Tente .*$/, '').replace(/\.?$/, '.')
  contados.add(motivo)
  return ', ' + (quantas ? quantas + ' ' : '') + 'com o ' + nome(fez) + ' no lugar do ' + nome(pedido) + porque
}
/** Põe no vídeo as mídias que a pessoa escolheu, sem o som delas. */
async function porMinhas(): Promise<string> {
  const usa = minhasNoVideo(p.minhas, contaDoVideo([]), roteiroMantido())
  const ids = [...usa.longas, ...usa.curtas].map((m) => m.id)
  if (!ids.length) throw new Pulou('Nenhuma mídia sua foi escolhida')
  await ate(() => !useInsIA.getState().enviando, 10 * 60e3)
  const { n, erro } = await paga(custo('minhas'), () => porMidiasDela(usa, p.minhas.cobrir))
  if (!n) throw new Error(erro || 'Não sobrou lugar para as suas mídias')
  criados.minhas = ids
  return n + (n > 1 ? ' mídias suas ' : ' mídia sua ') + (p.minhas.cobrir ? 'por cima da fala' : 'nas falas') + (erro ? ', espalhadas (' + erro.replace(/\.$/, '') + ')' : '')
}
function tirarMinhas() {
  for (const u of usosDe(criados.minhas)) removerInsert(u.uid, u.camada)
  criados.minhas = []
}
/** Cria `n` mídias do jeito do plano e as põe no vídeo. */
async function porMidias(n: number): Promise<string> {
  const m = { ...p.midias, n }
  const v = contaDoVideo([])
  if (!falasParaPlano().length) throw new Pulou('Não sobrou fala sem mídia depois do começo')
  await ate(() => !useGeracaoIA.getState().ocupado && !useGeracaoIA.getState().planejando, 10 * 60e3)
  const total = custoDe('midias', { ...p, midias: { ...m, usar: true } }, v)
  const cada = usdMidia(m, v)
  const plano = { usd: total.usd - n * cada, max: total.max - n * cada }
  await paga(plano, () => planejarComIA({ n, tipo: m.tipo, estilo: m.estilo, sobre: useGerar.getState().sobre }))
  const cenas = useGeracaoIA.getState().plano ?? []
  if (!cenas.length) throw new Error(useGeracaoIA.getState().erro || 'A IA não achou trechos que precisem de mídia.')
  // (o plano gastou mais do que o esperado: saem algumas, espalhadas)
  const cabem = cada > 0 ? Math.floor(resta() / cada + 1e-6) : cenas.length
  const ficam = espalhar(cenas, Math.max(1, cabem))
  for (const c of cenas) if (!ficam.includes(c)) mudarItemPlano(c.uid, { usar: false })
  const valor = ficam.length * cada
  const motor = motorDoNivel(m, v.motores)
  let novas: string[]
  let fez = ''
  let porque = ''
  try {
    novas = await paga({ usd: valor, max: valor }, () =>
      gerarPlano({ tipo: m.tipo, motor, estilo: m.estilo, duracao: SEG_VIDEO_IA, aoTrocar: (...x) => ([fez, porque] = x) }),
    )
  } catch (e) {
    descartarPlano()
    throw e
  }
  criados.midias.push(...novas)
  const { erro } = useGeracaoIA.getState()
  if (!novas.length) throw new Error(erro || PAROU)
  anota('midias', { ...m, n: criados.midias.length })
  const dele = fez ? novas.filter((id) => midiaPorId(id)?.ia?.motor === fez).length : 0
  const outro = dele ? comOutro(motor, fez, porque, dele < novas.length ? dele : 0) : ''
  return maiuscula(nomeMidias({ tipo: m.tipo, n: novas.length })) + ' nas falas' + outro + (erro ? ' · ' + erro : '')
}
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** Os inserts que ainda usam uma destas mídias. */
function usosDe(ids: string[]): { uid: number; camada: number; id: string }[] {
  return ED().items.flatMap((it) => {
    if (it.type !== 'row' || it.uid == null) return []
    return Array.from({ length: CAMADAS_MAX }, (_, c) => ({ v: insDe(it, c) as Insert | undefined | null, c })).flatMap(({ v, c }) => (v?.kind === 'up' && v.pool && ids.includes(v.pool) ? [{ uid: it.uid!, camada: c, id: v.pool }] : []))
  })
}
/** n itens da lista, espalhados do começo ao fim. */
const espalhar = <T,>(xs: T[], n: number): T[] => (xs.length <= n ? xs : Array.from({ length: n }, (_, i) => xs[Math.floor(((i + 0.5) * xs.length) / n)]))
/** Deixa só `n` das mídias que a edição pôs (as outras continuam em Minhas mídias). */
function deixarMidias(n: number) {
  const usos = usosDe(criados.midias)
  const ficam = espalhar(usos, n)
  for (const u of usos) if (!ficam.includes(u)) removerInsert(u.uid, u.camada)
  criados.midias = ficam.map((u) => u.id)
}

/** "9 motions, 3 de impacto" ou, só com eles, "3 momentos de impacto". */
function nomeMotions(n: number, fortes: number): string {
  if (fortes && fortes >= n) return n + (n > 1 ? ' momentos' : ' momento') + ' de impacto'
  return n + (n > 1 ? ' motions' : ' motion') + (fortes ? ', ' + fortes + ' de impacto' : '')
}
/** so = só os momentos de impacto: o vídeo já tem os outros. */
async function porMotions(so = false): Promise<string> {
  await ate(() => !useMotion.getState().ocupado, 5 * 60e3)
  const antes = new Set(ED().motions.map((m) => m.id))
  const v = contaDoVideo([])
  if (!contaDosMotions(p, v, so).alvo) return 'O vídeo já tem os que cabem nele'
  await paga(custoMotions(p, v, so), () => gerarAuto(0.04, '', { quanto: p.motions.quanto, impacto: impactoDoPlano(p, v, so) }))
  const novos = ED().motions.filter((m) => !antes.has(m.id))
  criados.motions.push(...novos.map((m) => m.id))
  if (!novos.length) throw new Error('Nenhum motion novo.')
  if (p.cores) pintar(novos.map((m) => m.id))
  const semIA = /^IA indisponível \((.*?)\)/.exec(useMotion.getState().msg)
  return nomeMotions(novos.length, novos.filter((m) => ehCena(m.tpl)).length) + (semIA ? ' escolhidos sem a IA (' + semIA[1] + ')' : '')
}
/** Nas cores da pessoa, ou de volta às do template. */
const pintar = (ids: string[]) => pintarMotions(ids, p.cores && cores())
const dosCriados = () => ED().motions.filter((m) => criados.motions.includes(m.id))
/** Tira o que o plano não quer mais dos motions que a edição pôs: os momentos de impacto e, com `menos`, os que passam da conta. */
function enxugarMotions(menos: boolean) {
  const dela = dosCriados().sort((a, b) => a.srcT - b.srcT)
  const [cenas, outros] = [dela.filter((m) => ehCena(m.tpl)), dela.filter((m) => !ehCena(m.tpl))]
  const { usar, impacto } = p.motions
  const n = menos ? contaDosMotions({ ...p, motions: { ...p.motions, impacto: false } }, doZero()).alvo : outros.length
  const ficam = new Set(usar ? [...(impacto ? cenas : []), ...espalhar(outros, n)].map((m) => m.id) : [])
  for (const m of dela) if (!ficam.has(m.id)) removerMotion(m.id)
  criados.motions = [...ficam]
}
/** A conta do vídeo como se ele ainda não tivesse motions. */
const doZero = (v = contaDoVideo([])): ContaVideo => ({ ...v, motions: 0, cenas: 0 })

async function legendar(): Promise<string> {
  mudarLegendas(legendaDoVideo(p.legendas, p.cores, resolverKit(p.motions.template), ehVertical(ED().fontes)))
  return detalheDe('legendas', p, contaDoVideo([]))
}

async function capa(): Promise<string> {
  const { fontes, titulo } = ED()
  const { ranges, edDur } = trechosDaGravacao()
  // (um quadro do começo, já com a pessoa falando)
  const { k, t } = quadroNoTempo(fontes, ranges, Math.min(edDur * 0.2, 8))
  const f = fontes[k]
  // (o motor do plano: se ele sair da vez enquanto isto espera, o passo diz qual fez no lugar dele)
  const { miniatura: motor } = contaDoVideo([]).motores
  const quadro = f?.url ? await capturarQuadro(f.url, f.leve ?? f.file, t, 1920).catch(() => null) : null
  const texto = (p.miniatura.titulo || p.abertura.titulo || titulo).trim().slice(0, 60)
  const criar = (com: string) => gerarMiniatura({ titulo: texto, estilo: p.miniatura.estilo as EstiloMini, extra: '', formato: ehVertical(fontes) ? '9:16' : '16:9', quadro, motor: com })
  let outro = ''
  const m = await paga(custo('miniatura'), () =>
    criarMiniatura('ia', esperaDoMotor(motor), () => comReserva(motor, 'miniatura', criar, (fez, motivo) => (outro = comOutro(motor, fez, motivo)))),
  )
  if (!m) throw new Error(useMiniaturas.getState().erro || 'A miniatura não saiu.')
  anota('miniatura', { titulo: texto })
  return 'Pronta na Finalização' + outro
}

// ---------- a edição inteira ----------

const segura = (e: BeforeUnloadEvent) => e.preventDefault()
const muda = (k: ItemPasso, x: Partial<Passo>) => useEdicao.setState((s) => ({ passos: s.passos.map((q) => (q.k === k ? { ...q, ...x } : q)) }))
/** Faz um passo e anota como ele acabou. O que já saiu (continuando uma edição parada) não é refeito. */
async function passo(k: ItemPasso, f: () => Promise<string>) {
  const x = EU().passos.find((q) => q.k === k)
  if (!x || x.estado === 'feito' || EU().parando) return
  muda(k, { estado: 'indo' })
  let fim: Pick<Passo, 'estado' | 'txt'>
  try {
    fim = { estado: 'feito', txt: await f() }
  } catch (e) {
    fim = { estado: e instanceof Pulou ? 'pulou' : 'falhou', txt: (e as Error).message || String(e) }
  }
  muda(k, fim)
  if (k !== 'cortes' && k !== 'audio' && k !== 'template') resolvidas.add(k)
}
/** Começa uma rodada com estes passos; devolve como terminá-la. */
function comecar(modo: Edicao['modo'], plano: PlanoEdicao, passos: Passo[]) {
  p = plano
  contados = new Set()
  addEventListener('beforeunload', segura)
  const dormir = manterAcordado()
  useEdicao.setState({ rodando: true, parando: false, modo, erro: '', passos, pedido: plano })
  // o que a IA entendeu do vídeo orienta as outras (o que a pessoa já tinha escrito vem antes)
  const { sobre } = useGerar.getState()
  const dela = (contado ? sobre.replace(contado, '') : sobre).trim()
  if (plano.sobre && !dela.includes(plano.sobre)) useGerar.setState({ sobre: [dela, (contado = plano.sobre)].filter(Boolean).join('\n').slice(0, 1500) })
  return () => {
    removeEventListener('beforeunload', segura)
    dormir()
    // (parada no meio: o que nem começou, ou só tinha o template, fica para depois)
    useEdicao.setState((s) => ({ rodando: false, parando: false, passos: s.passos.map((x) => (x.estado === 'espera' || x.estado === 'indo' ? { ...x, estado: 'pulou', txt: PAROU } : x)) }))
  }
}
/** Põe o vídeo no começo, para a pessoa assistir. */
function doComeco() {
  const { p: previa } = previaAtual
  const r = trechosAgora().ranges[0]
  if (previa && r) previa.irPara(r.s, true)
}

/** Toca o vídeo do começo, na etapa em que ele aparece inteiro. */
export async function assistirVideo() {
  await irPara('/inserts')
  await ate(() => !!previaAtual.p, 4000)
  doComeco()
  void previaAtual.p?.play()
}

/**
 * Edita o vídeo com o plano (ou continua uma edição que parou: os passos que já saíram ficam). Só os cortes são obrigatórios; o resto que
 * não sair não segura os outros. O resultado fica em `passos` e `feito`.
 */
export async function editarVideo(pedido: PlanoEdicao) {
  const { rodando, passos, feito } = EU()
  if (rodando) return
  const v0 = contaDoVideo()
  if (!feito) useEdicao.setState({ dela: v0.feito })
  const ja = new Map(passos.filter((x) => x.estado === 'feito').map((x) => [x.k, x]))
  resolvidas = new Set([...ja.keys()].filter((k): k is ParteEdicao => (TODAS as readonly string[]).includes(k)))
  const plano = feito ? comoFicou(pedido, feito, new Set(ja.keys())) : pedido
  // (o que cada etapa vai fazer dentro do valor: a sobra das que gastarem menos ainda pode pagar uma que não cabia)
  const cabendo = new Map(linhasDoPlano(encaixar(plano, v0, resta()).plano, v0).map((l) => [l.k, l]))
  const vaiFazer = (k: ItemPlano) => (cabendo.get(k)?.on ? cabendo.get(k)!.d : 'Se sobrar do valor autorizado')
  const terminar = comecar(
    'tudo',
    plano,
    linhasDoPlano(plano, v0)
      .filter((l) => l.on)
      .map((l): Passo => ja.get(l.k) ?? (jaFeita(l.k as ParteEdicao, v0) ? { k: l.k, estado: 'feito', txt: 'Já estava no vídeo' } : { k: l.k, estado: 'espera', txt: vaiFazer(l.k) })),
  )
  /** O que cabe agora: cada chamada costuma gastar menos do que o reservado, e a sobra volta para o que falta. */
  const agora = () => encaixar(p, conta(), resta()).plano
  const parte = (k: ParteEdicao, q: PlanoEdicao, f: () => Promise<string>) =>
    passo(k, async () => {
      if (!ligada(q, k)) throw new Pulou(NAO_COUBE)
      return f()
    })
  try {
    await passo('cortes', cortar)
    if (!ED().pronto) {
      const x = EU().passos.find((q) => q.k === 'cortes')
      return useEdicao.setState({ erro: x?.estado === 'falhou' ? x.txt : x?.estado === 'pulou' ? x.txt + '.' : '' })
    }
    if (EU().parando) return
    if (!ED().cortesOk) {
      await irPara('/cortes')
      await pausa(VER_CORTES)
      ED().set({ cortesOk: true })
    }

    // a voz, a música e o template não dependem um do outro
    let q = agora()
    let visual = ''
    if (['audio', 'voz', 'trilha'].some((k) => EU().passos.some((x) => x.k === k && x.estado === 'espera'))) await irPara('/audio')
    const vestindo = !EU().passos.some((x) => x.k === 'motions' && x.estado === 'feito')
    if (!q.motions.doModelo) anota('motions', { doModelo: false })
    else if (vestindo && q.motions.usar) muda('motions', { estado: 'indo' })
    await Promise.all([
      passo('audio', tratar).then(() => passo('voz', () => separarVoz(ligada(q, 'voz')))),
      parte('trilha', q, musica),
      vestindo &&
        vestir().then(
          (x) => (visual = x),
          (e: Error) => (visual = e.message),
        ),
    ])
    if (EU().parando) return
    ED().set({ audioOk: true })

    useAbaMeio.setState({ aba: 'intro' })
    await irPara('/inserts')
    await carregarPool()
    q = agora()
    pedeTitulo = encaixar(p, conta(), resta()).escreveTitulo
    await parte('abertura', q, abrir)
    await parte('encerramento', q, fechar)

    q = agora()
    // (num motor mais em conta, ou em menos falas, se foi o que coube)
    if (ligada(q, 'midias')) {
      anota('midias', q.midias)
      if (EU().passos.find((x) => x.k === 'midias')?.estado === 'espera') muda('midias', { txt: detalheDe('midias', p, conta()) })
    }
    useAbaMeio.setState(ligada(q, 'midias') || ligada(q, 'minhas') ? { aba: 'midias' } : { aba: 'motion', sub: 'ia' })
    await Promise.all([
      // (as da pessoa primeiro: as criadas vão para as falas que ficaram sem)
      parte('minhas', q, porMinhas).then(() => parte('midias', q, () => porMidias(p.midias.n))),
      parte('motions', q, async () => (await porMotions()) + (visual && ' · ' + visual)),
      parte('miniatura', q, capa),
    ])
    if (p.legendas.usar) await parte('legendas', q, legendar)
    else mudarLegendas({ on: false })
  } finally {
    if (ED().pronto) {
      if (ED().audioOk) ED().set({ insertsOk: true, motionOk: true })
      const saiu = (k: ParteEdicao) => EU().passos.some((x) => x.k === k && x.estado === 'feito')
      useEdicao.setState({ feito: TODAS.reduce((f, k) => (ligada(f, k) && !saiu(k) ? ligar(f, k, false) : f), p) })
    }
    terminar()
    doComeco()
  }
}

/** Não saiu por causa do valor, de uma falha ou porque a pessoa parou. */
const faltou = (x: Passo) => x.estado === 'falhou' || (x.estado === 'pulou' && (x.txt === NAO_COUBE || x.txt === PAROU))
/** Como a última rodada terminou, em palavras. */
export function comoFoi({ passos, erro, modo }: Pick<Edicao, 'passos' | 'erro' | 'modo'> = EU()): { titulo: string; sub: string; certo: boolean } {
  if (erro) return { titulo: 'A edição parou', sub: erro, certo: false }
  const feitos = passos.filter((x) => x.estado === 'feito').length
  const falta = passos.filter(faltou).length
  const parou = passos.some((x) => x.txt === PAROU)
  const partes = [
    feitos > 0 && feitos + (feitos > 1 ? ' etapas feitas' : ' etapa feita'),
    falta > 0 && (parou ? (falta > 1 ? 'faltam ' : 'falta ') + falta : falta + (falta > 1 ? ' não saíram' : ' não saiu')),
  ]
  const titulo = modo === 'ajuste' ? (!feitos ? 'A mudança não saiu' : feitos > 1 ? 'Mudanças feitas' : 'Mudança feita') : parou ? 'A edição parou no meio' : 'O seu vídeo está pronto'
  return { titulo, sub: partes.filter(Boolean).join(' · '), certo: !parou && feitos > 0 }
}

/** O que não saiu da última rodada, e quanto custa fazer. */
export function oQueFaltou(): { ks: ItemPasso[]; custo: Custo } {
  const { passos, pedido, modo } = EU()
  const ks = passos.filter(faltou).map((x) => x.k)
  if (!pedido || !ks.length) return { ks: [], custo: NADA }
  if (modo === 'ajuste') return { ks, custo: somaCustos(...ajustesDe(pedido).map((a) => a.custo)) }
  const v = contaDoVideo([])
  return { ks, custo: somaCustos(...ks.flatMap((k) => (k === 'audio' ? [] : k === 'motions' ? [custoDe(k, pedido, v), custoDe('template', pedido, v)] : [custoDe(k, pedido, v)]))) }
}
/** Faz o que faltou da última rodada. */
export async function completar() {
  const { pedido, modo } = EU()
  if (pedido) await (modo === 'tudo' ? editarVideo : ajustarVideo)(pedido)
}

// ---------- os ajustes, depois de editado ----------

/** A pessoa pode ter mexido no vídeo à mão desde a edição: o plano de como ele está acompanha. */
export function conferirFeito() {
  const { feito, rodando } = EU()
  if (!feito || rodando) return
  const { audio, sons, motions } = ED()
  const usos = usosDe(criados.midias).length
  const tem: Partial<Record<ParteEdicao, boolean>> = {
    voz: !!audio.ia,
    trilha: !!trilhaDe(sons),
    abertura: !!noVideo('abre'),
    encerramento: !!noVideo('fecha'),
    minhas: usosDe(criados.minhas).length > 0,
    midias: usos > 0,
    motions: motions.some((m) => criados.motions.includes(m.id)),
    legendas: useLegendas.getState().on,
  }
  const certo = TODAS.reduce((f, k) => (tem[k] == null || tem[k] === ligada(f, k) ? f : ligar(f, k, tem[k])), feito)
  const n = certo.midias.usar ? usos : certo.midias.n
  const impacto = certo.motions.usar ? dosCriados().some((m) => ehCena(m.tpl)) : certo.motions.impacto
  if (certo !== feito || n !== feito.midias.n || impacto !== feito.motions.impacto) useEdicao.setState({ feito: { ...certo, midias: { ...certo.midias, n }, motions: { ...certo.motions, impacto } } })
}

export interface Ajuste {
  k: Mudanca
  txt: string
  custo: Custo
}
const NADA: Custo = { usd: 0, max: 0 }
const SAI: Partial<Record<Mudanca, string>> = { voz: 'Volta a voz da gravação', miniatura: 'Sem miniatura' }
/** Quantas mídias criar para ir de um plano ao outro (outro jeito: todas de novo). */
function midiasACriar(a: PlanoEdicao['midias'], b: PlanoEdicao['midias']): number {
  if (!b.usar) return 0
  return a.usar && a.tipo === b.tipo && a.estilo === b.estilo && a.nivel === b.nivel ? Math.max(0, b.n - a.n) : b.n
}
/** O que muda nos motions: entram mais dos comuns, entram os momentos de impacto, ficam menos dos comuns. */
function nosMotions({ motions: a }: PlanoEdicao, { motions: b }: PlanoEdicao) {
  const degraus = QUANTOS.indexOf(b.quanto) - QUANTOS.indexOf(a.quanto)
  const mais = b.usar && (!a.usar || degraus > 0)
  const cenas = b.usar && b.impacto && !(a.usar && a.impacto)
  return { cria: mais || cenas, so: !mais, cenas, menos: a.usar && b.usar && degraus < 0 }
}
function mudaMotions(a: PlanoEdicao, b: PlanoEdicao, v: ContaVideo): string {
  const { cria, so, cenas, menos } = nosMotions(a, b)
  const [sai, ficam] = [a.motions.impacto && !b.motions.impacto, contaDosMotions({ ...b, motions: { ...b.motions, impacto: false } }, doZero(v)).alvo]
  if (!cria) return !menos ? 'Saem os momentos de impacto' : 'Ficam cerca de ' + ficam + (sai ? ', sem os de impacto' : '')
  const { alvo, im } = contaDosMotions(b, v, so)
  if (!alvo) return 'O vídeo já tem os que cabem nele'
  if (so) return 'Mais ' + nomeMotions(alvo, alvo) + (menos ? ', e ficam cerca de ' + ficam + ' dos outros' : '')
  return 'Mais ' + alvo + (cenas && im ? ', ' + im.n + ' de impacto' : sai ? ', sem os momentos de impacto' : '')
}
function custoDoAjuste(k: Mudanca, a: PlanoEdicao, b: PlanoEdicao, v: ContaVideo): Custo {
  if (k === 'audio' || k === 'encerramento' || k === 'legendas') return NADA
  if (k === 'template') return b.motions.doModelo && useVideoModelo.getState().arq ? custoDe('template', b, v) : NADA
  if (k === 'abertura' && noVideo('abre')) return NADA
  if (k === 'motions') {
    const { cria, so } = nosMotions(a, b)
    return cria ? custoMotions(b, v, so) : NADA
  }
  if (k !== 'midias') return custoDe(k, b, v)
  const n = midiasACriar(a.midias, b.midias)
  return n ? custoDe('midias', { ...b, midias: { ...b.midias, n } }, v) : NADA
}
const nasCores = (x: PlanoEdicao) => (x.cores ? 'Com as suas cores' : 'Com as cores do template')
/** O que muda no vídeo com o plano novo, e quanto custa cada mudança. */
export function ajustesDe(novo: PlanoEdicao): Ajuste[] {
  const { feito } = EU()
  if (!feito) return []
  const v = contaDoVideo([])
  return mudancas(feito, novo).map((k) => {
    const sai = k !== 'audio' && k !== 'template' && !ligada(novo, k)
    let txt = detalheDe(k === 'template' ? 'motions' : k, novo, v)
    if (sai) txt = SAI[k] ?? 'Sai do vídeo'
    else if (k === 'template' && !outroTemplate(feito, novo)) txt = nasCores(novo)
    else if (k === 'template') txt = novo.motions.doModelo ? 'Um novo, com a cara do vídeo de referência' : resolverKit(novo.motions.template).n
    else if (k === 'motions' && feito.motions.usar) txt = mudaMotions(feito, novo, v)
    return { k, txt, custo: custoDoAjuste(k, feito, novo, v) }
  })
}

/** Aplica no vídeo só o que mudou no plano. */
export async function ajustarVideo(novo: PlanoEdicao) {
  const { feito: antes, rodando } = EU()
  const lista = ajustesDe(novo)
  if (!antes || rodando || !lista.length) return
  resolvidas = new Set()
  const terminar = comecar('ajuste', novo, lista.map(({ k, txt }) => ({ k, estado: 'espera', txt })))
  pedeTitulo = true
  const saiu = 'Saiu do vídeo'
  const fazer: Record<Mudanca, () => Promise<string>> = {
    audio: async () => {
      if (p.audio.estilo === 'auto' || !useVoz.getState().analise) await melhorarVoz()
      return estilo(p.audio.estilo)
    },
    voz: async () => {
      if (p.audio.voz !== 'nunca') return separarVoz()
      mudarAudio({ ia: false }, true)
      return 'Voltou a voz da gravação'
    },
    trilha: async () => {
      if (p.trilha.usar) return musica()
      usarTrilha(null, false)
      return saiu
    },
    template: async () => {
      const outro = outroTemplate(antes, p)
      const txt = outro ? maiuscula(await vestir()) : nasCores(p)
      if (outro) usarKitNosMotions(p.motions.template)
      pintar(criados.motions)
      return txt
    },
    abertura: async () => {
      if (p.abertura.usar) return abrir()
      removerVinheta('abre')
      return saiu
    },
    encerramento: async () => {
      if (p.encerramento.usar) return fechar()
      removerVinheta('fecha')
      return saiu
    },
    minhas: async () => {
      const { items } = ED()
      const eram = criados.minhas
      tirarMinhas()
      if (!p.minhas.usar) return saiu
      try {
        return await porMinhas()
      } catch (e) {
        ED().setItems(items)
        criados.minhas = eram
        throw e
      }
    },
    midias: async () => {
      const n = midiasACriar(antes.midias, p.midias)
      const { items } = ED()
      const eram = criados.midias
      // de outro jeito: as antigas dão lugar às novas (e voltam, se nenhuma nova sair)
      if (!n || n === p.midias.n) deixarMidias(p.midias.usar && !n ? p.midias.n : 0)
      if (!n) return p.midias.usar ? maiuscula(nomeMidias({ tipo: p.midias.tipo, n: criados.midias.length })) + ' no vídeo' : saiu
      try {
        return await porMidias(n)
      } catch (e) {
        ED().setItems(items)
        criados.midias = eram
        throw e
      }
    },
    motions: async () => {
      const { cria, so, menos } = nosMotions(antes, p)
      const { motions } = ED()
      const eram = criados.motions
      enxugarMotions(menos)
      if (!cria) return p.motions.usar ? nomeMotions(criados.motions.length, dosCriados().filter((m) => ehCena(m.tpl)).length) + ' no vídeo' : saiu
      try {
        return await porMotions(so)
      } catch (e) {
        ED().set({ motions })
        criados.motions = eram
        throw e
      }
    },
    legendas: async () => {
      if (p.legendas.usar) return legendar()
      mudarLegendas({ on: false })
      return saiu
    },
    miniatura: async () => (p.miniatura.usar ? capa() : 'Sem miniatura'),
  }
  try {
    await carregarPool()
    for (const { k } of lista) {
      if (EU().parando) break
      await irPara(k === 'audio' || k === 'voz' || k === 'trilha' ? '/audio' : '/inserts')
      const aba = ABA[k]
      if (aba) useAbaMeio.setState(aba)
      await passo(k, fazer[k])
    }
  } finally {
    // o que não saiu continua como estava
    const ficou = new Set(EU().passos.filter((x) => x.estado === 'feito').map((x) => x.k))
    useEdicao.setState({ feito: comoFicou(antes, p, ficou), pedido: p })
    terminar()
    await irPara('/inserts')
    doComeco()
  }
}
const ABA: Partial<Record<Mudanca, { aba: AbaMeio; sub?: 'ia' | 'kits' }>> = {
  abertura: { aba: 'intro' },
  encerramento: { aba: 'intro' },
  minhas: { aba: 'midias' },
  midias: { aba: 'midias' },
  motions: { aba: 'motion', sub: 'ia' },
  template: { aba: 'motion', sub: 'kits' },
  legendas: { aba: 'legendas' },
}
/** O plano `antes` com estas partes de `novo`. */
function comoFicou(antes: PlanoEdicao, novo: PlanoEdicao, ficou: Set<ItemPasso>): PlanoEdicao {
  const f: PlanoEdicao = { ...antes, resumo: novo.resumo, sobre: novo.sobre }
  if (ficou.has('audio')) f.audio = { ...f.audio, estilo: novo.audio.estilo }
  if (ficou.has('voz')) f.audio = { ...f.audio, voz: novo.audio.voz }
  if (ficou.has('trilha')) f.trilha = novo.trilha
  if (ficou.has('abertura')) f.abertura = novo.abertura
  if (ficou.has('encerramento')) f.encerramento = novo.encerramento
  if (ficou.has('minhas')) f.minhas = novo.minhas
  if (ficou.has('midias')) f.midias = novo.midias
  if (ficou.has('motions')) f.motions = { ...f.motions, usar: novo.motions.usar, quanto: novo.motions.quanto, impacto: novo.motions.impacto }
  if (ficou.has('template')) f.motions = { ...f.motions, template: novo.motions.template, doModelo: false }
  if (ficou.has('legendas')) f.legendas = novo.legendas
  if (ficou.has('miniatura')) f.miniatura = novo.miniatura
  if (['template', 'abertura', 'encerramento', 'legendas'].some((k) => ficou.has(k as ItemPasso))) f.cores = novo.cores
  return f
}

// ---------- o andamento ----------

/** Quanto de cada passo já andou (0 a 1), pelo que as telas dele mostram. */
export function pctDoPasso(x: Passo): number {
  if (x.estado !== 'indo') return x.estado === 'espera' ? 0 : 1
  switch (x.k) {
    case 'cortes': {
      const { proc, fontes } = ED()
      const { fase, pct } = resumoProcesso(proc, fontes.length, false)
      // (a leitura do vídeo, que vem antes, já chegou nos 100% dela)
      return fase === 'decupar' ? pct / 100 : 0
    }
    case 'audio':
      return (useCargaVoz.getState().p ?? 0) / 100
    case 'voz':
      return useVozIA.getState().pct
    case 'trilha':
      return useSonsIA.getState().pct
    case 'abertura':
      return useIntroIA.getState().pensando?.pct ?? 0
    case 'minhas':
      return useInsIA.getState().pct
    case 'midias': {
      const { planejando, planPct, barra } = useGeracaoIA.getState()
      return planejando ? planPct * 0.25 : barra ? 0.25 + 0.75 * barra.pct : 0
    }
    case 'motions':
    case 'template':
      return useMotion.getState().barra?.pct ?? 0
    case 'miniatura':
      return useMiniaturas.getState().indo?.pct ?? 0
    default:
      return 0
  }
}
/** Quanto cada passo costuma demorar (s): o peso dele no andamento geral. */
const PESO: Partial<Record<ItemPasso, number>> = { cortes: 50, audio: 8, voz: 25, trilha: 20, abertura: 16, minhas: 18, midias: 60, motions: 25, template: 14, miniatura: 35 }
export function pctGeral(passos: Passo[]): number {
  const peso = (x: Passo) => PESO[x.k] ?? 2
  const total = passos.reduce((a, x) => a + peso(x), 0)
  return total ? passos.reduce((a, x) => a + peso(x) * pctDoPasso(x), 0) / total : 0
}
