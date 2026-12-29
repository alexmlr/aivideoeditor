// "Gerar com IA" (aba Minhas mídias): imagens e vídeos curtos criados pelo motor escolhido (gerarIA.ts).
//  - Manual: o usuário descreve a cena (ou puxa a fala onde está a agulha); a mídia entra em Minhas mídias, na pasta
//    "Geradas com IA", para arrastar.
//  - Automático, em duas fases: a IA (Claude) escolhe até n falas sem mídia que valem uma imagem e escreve a cena de
//    cada uma (o plano); o usuário revisa, edita ou desmarca; só então as cenas vão para o gerador, e cada mídia entra
//    em Minhas mídias e já vai para a linha do tempo, no começo da fala.
// Só sobem textos (a cena, as falas); o vídeo do usuário nunca sai daqui.
import { create } from 'zustand'
import { CAMADAS_MAX, insDe, insFaixas, textoMantido } from '../core/inserts'
import { src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { trechosAgora, trechosDaGravacao } from './agora'
import { falasMantidas } from './cobertura'
import { comReserva, ErroGeracao, gerarMidia, noPainel, type PedidoIA } from './gerarIA'
import { soltarDaIA } from './insercaoPool'
import { duracaoDoMotor, esperaDoMotor, guardarMotor, MOTOR_PADRAO, motorGuardado, motorIA } from './motoresIA'
import { planejarCenas } from './planejarMidias'
import { trocarMidiaGerada } from './buscaInserts'
import { carregarPool, criarPasta, enviarParaPool, midiaPorId, usePool, type GeradaIA, type PastaPool } from './pool'
import { ehVertical, useEditor } from './store'
import { trocarNasVinhetas } from './vinhetas'

export const PASTA_IA = 'Geradas com IA'
/** Gerações ao mesmo tempo no modo automático. */
const JUNTAS = 3

export const useGeracaoIA = create<{
  ocupado: boolean
  /** a IA está escolhendo os trechos e escrevendo as cenas (fase 1 do automático) */
  planejando: boolean
  /** andamento estimado do plano (0 a 1): a IA responde de uma vez, então é pelo tempo esperado */
  planPct: number
  /** o plano da IA, para o usuário revisar antes de gerar */
  plano: ItemPlano[] | null
  /** o que a IA entendeu do vídeo ao planejar (mostrado no topo do plano) */
  tema: string
  /** as mídias do plano sendo geradas: cada uma aparece na linha do tempo, com o andamento, até a mídia entrar */
  gerando: ItemGerando[] | null
  barra: { txt: string; pct: number } | null
  msg: string | null
  erro: string | null
}>(() => ({ ocupado: false, planejando: false, planPct: 0, plano: null, tema: '', gerando: null, barra: null, msg: null, erro: null }))

export interface OpcoesGeracao {
  tipo: 'imagem' | 'video'
  motor: string
  estilo: string
  duracao: number
  /** Dado, uma mídia que o motor não atender é feita pelo reserva dele (gerarIA.ts), e isto diz qual foi e por quê. */
  aoTrocar?: (reserva: string, motivo: string) => void
}

/** O painel "Gerar mídias com Zivo IA" (GerarMidias, na coluna do meio) e as escolhas dele, que ficam enquanto o app está aberto. */
export const useGerar = create<{
  aberto: boolean
  tipo: 'imagem' | 'video'
  /** o motor de cada tipo (o último usado fica guardado entre sessões) */
  motores: Record<'imagem' | 'video', string>
  estilo: string
  duracao: number
  /** até quantas mídias a IA planeja */
  n: number
  /** o que o criador contou sobre o vídeo */
  sobre: string
}>(() => ({
  aberto: false,
  tipo: 'imagem',
  motores: { imagem: MOTOR_PADRAO.imagem, video: MOTOR_PADRAO.video },
  estilo: 'realista',
  duracao: 5,
  n: 4,
  sobre: '',
}))
export const abrirGerar = () => useGerar.setState({ aberto: true })
export const fecharGerar = () => useGerar.setState({ aberto: false })
/** Os motores de quem está com o editor aberto: os que o administrador escolheu, ou o padrão. */
export const motoresDaPessoa = () => useGerar.setState({ motores: { imagem: motorGuardado('imagem'), video: motorGuardado('video') } })
export function escolherMotor(id: string, tipo = useGerar.getState().tipo) {
  const { motores } = useGerar.getState()
  useGerar.setState({ motores: { ...motores, [tipo]: id } })
  guardarMotor(tipo, id)
}

/** O formato das mídias: o do vídeo. */
export const formatoDoVideo = (): '16:9' | '9:16' => (ehVertical(useEditor.getState().fontes) ? '9:16' : '16:9')

let criando: Promise<PastaPool | null> | null = null
/** A pasta "Geradas com IA" (cria na raiz se ainda não existe). Várias mídias ficam prontas ao mesmo tempo: ela é criada uma vez só. */
async function pastaIA(): Promise<string | null> {
  await carregarPool()
  const p = usePool.getState().pastas.find((x) => !x.pai && x.nome === PASTA_IA)
  if (p) return p.id
  criando ??= criarPasta(PASTA_IA, null).finally(() => (criando = null))
  return (await criando)?.id ?? null
}

let num = 0
const nomeArquivo = (cena: string, blob: Blob, video: boolean) => {
  const slug = cena
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 36)
  const ext = video ? '.mp4' : blob.type.includes('jpeg') ? '.jpg' : blob.type.includes('webp') ? '.webp' : '.png'
  return 'ia-' + (slug || 'midia') + '-' + Date.now().toString(36) + ++num + ext
}

/** A mídia gerada vai para Minhas mídias › Geradas com IA, com o pedido que a criou (para o Regenerar). */
export async function guardarNoPool(blob: Blob, ia: GeradaIA): Promise<string | null> {
  const video = ia.tipo === 'video'
  const tipo = video ? 'video/mp4' : blob.type || 'image/png'
  const f = new File([blob], nomeArquivo(ia.cena_pt || ia.cena, blob, video), { type: tipo })
  const [m] = await enviarParaPool([f], await pastaIA(), ia)
  return m?.id ?? null
}

/** As falas que não têm mídia na Camada 1 (o começo de cada uma no vídeo editado). */
export function falasSemMidia(): { uid: number; texto: string; ini: number }[] {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const ocupado = insFaixas(items, fontes, ranges, edDur, fps, 0)
  const out: { uid: number; texto: string; ini: number }[] = []
  for (const f of falasMantidas(items, fontes, fps)) {
    const a = src2ed(ranges, edDur, f.a)
    const b = src2ed(ranges, edDur, f.b)
    if (b - a < 1) continue
    // metade da fala (ou mais) já coberta: tem mídia
    const coberto = ocupado.reduce((s, o) => s + Math.max(0, Math.min(b, o.b) - Math.max(a, o.a)), 0)
    if (coberto > (b - a) * 0.5) continue
    const texto = textoMantido(items[f.i] as Fala).trim()
    if (texto.length >= 12) out.push({ uid: f.uid, texto, ini: a })
  }
  return out
}

/** O começo é do apresentador (a cara dele): o plano da IA nunca põe mídia na primeira fala nem nos primeiros segundos de fala. */
export const COMECO_S = 5

/** As falas sem mídia onde o plano da IA pode pôr uma: tudo menos o começo. */
export function falasParaPlano(): { uid: number; texto: string; ini: number }[] {
  const { items, fontes, fps, ranges, edDur } = trechosDaGravacao()
  const doComeco = new Set(falasMantidas(items, fontes, fps).filter((f, i) => !i || src2ed(ranges, edDur, f.a) < COMECO_S).map((f) => f.uid))
  return falasSemMidia().filter((f) => !doComeco.has(f.uid))
}
/** As cenas com a hora de cada fala agora: um corte ou a abertura podem ter mudado depois do plano. */
export function naHora<T extends { uid: number; ini: number }>(cenas: T[]): T[] {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const ini = new Map(falasMantidas(items, fontes, fps).map((f) => [f.uid, src2ed(ranges, edDur, f.a)]))
  return cenas.map((c) => ({ ...c, ini: ini.get(c.uid) ?? c.ini }))
}

/** A transcrição inteira do vídeo editado (só o que ficou), para a IA entender o contexto. */
export function roteiroMantido(): string {
  const { items, fontes, fps } = trechosAgora()
  return falasMantidas(items, fontes, fps)
    .map((f) => textoMantido(items[f.i] as Fala).trim())
    .filter(Boolean)
    .join('\n')
}

const comeca = (txt: string) => useGeracaoIA.setState({ ocupado: true, erro: null, msg: null, barra: { txt, pct: 0.04 } })
const nomeTipo = (o: OpcoesGeracao, n = 1) => (o.tipo === 'video' ? (n === 1 ? 'vídeo' : 'vídeos') : n === 1 ? 'imagem' : 'imagens')

/** Uma mídia do plano sendo gerada (o fantasma dela fica na linha do tempo enquanto isso). */
export interface ItemGerando {
  uid: number
  ini: number
  cena_pt: string
  estado: 'fila' | 'gerando'
  /** andamento estimado (0 a 1): os motores não dizem quanto falta, então vai pelo tempo esperado */
  pct: number
  t0: number
}

/** Um trecho do plano: a fala, a cena que a IA escreveu e se entra na geração. */
export interface ItemPlano {
  uid: number
  /** começo da fala no vídeo editado */
  ini: number
  fala: string
  /** a cena para o gerador (em inglês) */
  cena: string
  /** a mesma cena em português, a que o usuário vê e pode editar */
  cena_pt: string
  usar: boolean
  /** o usuário mudou a cena: vai o texto dele */
  editada: boolean
}

/** Modo automático, fase 1: o Claude (função planejar-midias, direto na Anthropic) escolhe até n falas sem mídia e escreve a cena de cada uma. Nada é gerado. */
/** sobre = o que o criador escreveu sobre o vídeo (público, tom, o que mostrar ou evitar): orienta a escolha e as cenas. */
export async function planejarComIA(o: { n: number; tipo: 'imagem' | 'video'; estilo: string; sobre?: string }) {
  if (useGeracaoIA.getState().ocupado || useGeracaoIA.getState().planejando) return
  const livres = falasParaPlano()
  if (!livres.length) {
    useGeracaoIA.setState({ erro: 'Não há falas sem mídia depois da abertura.', msg: null })
    return
  }
  useGeracaoIA.setState({ planejando: true, planPct: 0.02, erro: null, msg: null })
  // o andamento: a resposta vem de uma vez, então sobe pelo tempo esperado (mais falas e mais cenas, mais tempo) e para
  // em 95% até chegar; chegou, completa e só então o plano aparece
  const t0 = performance.now()
  const esperado = 14 + o.n * 2 + livres.length * 0.15
  const tique = window.setInterval(() => {
    const t = (performance.now() - t0) / 1000
    useGeracaoIA.setState({ planPct: Math.max(0.02, 0.95 * (1 - Math.exp((-2.2 * t) / esperado))) })
  }, 200)
  try {
    const { tema, cenas } = await planejarCenas({
      falas: livres.map((f) => ({ uid: f.uid, texto: f.texto })),
      roteiro: roteiroMantido(),
      n: o.n,
      tipo: o.tipo,
      estilo: o.estilo,
      sobre: (o.sobre ?? '').trim(),
    })
    window.clearInterval(tique)
    useGeracaoIA.setState({ planPct: 1 })
    await new Promise((ok) => setTimeout(ok, 450))
    const porUid = new Map(livres.map((f) => [f.uid, f]))
    const itens: ItemPlano[] = cenas
      .filter((c) => porUid.has(c.uid))
      .map((c) => ({ uid: c.uid, ini: porUid.get(c.uid)!.ini, fala: porUid.get(c.uid)!.texto, cena: c.cena, cena_pt: c.cena_pt || c.cena, usar: true, editada: false }))
      .sort((x, y) => x.ini - y.ini)
    useGeracaoIA.setState({ plano: itens.length ? itens : null, tema, erro: itens.length ? null : 'A IA não achou trechos que precisem de mídia.' })
  } catch (e) {
    useGeracaoIA.setState({ erro: (e as Error).message })
  } finally {
    window.clearInterval(tique)
    useGeracaoIA.setState({ planejando: false, planPct: 0 })
  }
}

export const mudarItemPlano = (uid: number, p: Partial<Pick<ItemPlano, 'usar' | 'cena_pt'>>) =>
  useGeracaoIA.setState((s) => ({
    plano: s.plano?.map((it) => (it.uid === uid ? { ...it, ...p, editada: it.editada || p.cena_pt != null } : it)) ?? null,
  }))
export const descartarPlano = () => useGeracaoIA.setState({ plano: null, erro: null })

/** Pedido extra quando o filtro de segurança barra o resultado: sem rosto nem corpo em destaque. */
const SUAVIZAR =
  ' No close-ups of faces or bodies: show people only from behind, from far away or out of focus, or just their hands; keep the focus on the screen, the object or the setting.'

/** Falhou: tenta de novo igual. Recusou (filtro de conteúdo): tenta uma vez com a cena suavizada (a recusa não é cobrada). */
export async function gerarComNovaTentativa(p: PedidoIA): Promise<Blob> {
  try {
    return await gerarMidia(p)
  } catch (e) {
    if (!(e instanceof ErroGeracao) || (e.codigo !== 'falhou' && e.codigo !== 'recusou')) throw e
    if (e.codigo === 'falhou') return await gerarMidia(p)
    try {
      return await gerarMidia({ ...p, cena: (p.cena || '').slice(0, 1490 - SUAVIZAR.length).replace(/[\s.]*$/, '.') + SUAVIZAR })
    } catch (e2) {
      if (e2 instanceof ErroGeracao && e2.codigo === 'recusou') throw new ErroGeracao(e2.motivo.replace(/\.$/, '') + ', mesmo com a cena suavizada. Tente outra descrição.', 'recusou', !e2.semCobranca, e2.status)
      throw e2
    }
  }
}

let parada = false
/** O que já está sendo criado termina e entra no vídeo; o resto da fila não começa (e não custa). */
export function pararGeracao() {
  parada = true
  useGeracaoIA.setState((s) => ({ gerando: s.gerando?.filter((g) => g.estado === 'gerando') ?? null }))
}

/**
 * Modo automático, fase 2: gera as cenas marcadas do plano e põe cada mídia na linha do tempo, no começo da fala. Devolve as que entraram
 * (os ids em Minhas mídias).
 */
export async function gerarPlano(o: OpcoesGeracao): Promise<string[]> {
  const plano = useGeracaoIA.getState().plano
  if (useGeracaoIA.getState().ocupado || !plano) return []
  const cenas = plano.filter((it) => it.usar && (it.editada ? it.cena_pt.trim() : it.cena))
  if (!cenas.length) return []
  parada = false
  const noVideo: string[] = []
  comeca('Gerando ' + nomeTipo(o, cenas.length) + ' com a IA…')
  const total = cenas.length
  useGeracaoIA.setState({
    plano: null,
    gerando: cenas.map((c) => ({ uid: c.uid, ini: c.ini, cena_pt: c.cena_pt || c.cena, estado: 'fila', pct: 0, t0: 0 })),
  })
  let prontas = 0
  let falhas = 0
  let semCobranca = 0
  let ultimoErro = ''
  const esperado = esperaDoMotor(o.motor, o.duracao)
  const andamento = (t0: number) => 0.95 * (1 - Math.exp((-2 * (performance.now() - t0)) / 1000 / esperado))
  const mudaItem = (uid: number, p: Partial<ItemGerando> | null) =>
    useGeracaoIA.setState((s) => ({ gerando: s.gerando ? (p ? s.gerando.map((g) => (g.uid === uid ? { ...g, ...p } : g)) : s.gerando.filter((g) => g.uid !== uid)) : null }))
  // a barra e os fantasmas andam sem parar: as prontas contam inteiras, as que estão gerando pelo tempo
  const atualiza = () => {
    const ger = (useGeracaoIA.getState().gerando ?? []).map((g) => (g.estado === 'gerando' ? { ...g, pct: andamento(g.t0) } : g))
    const feito = prontas + falhas + ger.reduce((a, g) => a + g.pct, 0)
    useGeracaoIA.setState({
      gerando: ger,
      barra: { txt: 'Gerando ' + nomeTipo(o, total) + ' com a IA: ' + prontas + ' de ' + total + ' prontas…', pct: 0.03 + (0.95 * feito) / total },
    })
  }
  const tique = window.setInterval(atualiza, 250)
  try {
    atualiza()
    // até JUNTAS ao mesmo tempo; cada uma entra na linha do tempo assim que fica pronta
    const fila = [...cenas]
    const trabalhar = async () => {
      for (let c = fila.shift(); c && !parada; c = fila.shift()) {
        mudaItem(c.uid, { estado: 'gerando', t0: performance.now(), pct: 0 })
        try {
          const cena = c.editada ? c.cena_pt.trim() : c.cena
          let motor = o.motor
          const criar = (m: string) => gerarComNovaTentativa({ tarefa: o.tipo, motor: m, cena, estilo: o.estilo, formato: formatoDoVideo(), duracao: o.duracao })
          const blob = await (o.aoTrocar ? comReserva(motor, o.tipo, criar, (m, motivo) => o.aoTrocar!((motor = m), motivo)) : noPainel(motor, o.tipo, criar, (m) => (motor = m)))
          mudaItem(c.uid, { pct: 1 })
          const id = await guardarNoPool(blob, { cena, cena_pt: c.cena_pt || c.cena, tipo: o.tipo, motor, estilo: o.estilo, duracao: o.duracao })
          // a mídia entra no lugar do fantasma
          mudaItem(c.uid, null)
          if (id && (await soltarDaIA(naHora([c])[0].ini, id, 0))) noVideo.push(id)
          prontas++
        } catch (e) {
          mudaItem(c.uid, null)
          falhas++
          if (e instanceof ErroGeracao && e.semCobranca) semCobranca++
          ultimoErro = e instanceof ErroGeracao ? e.motivo : (e as Error).message
        }
        atualiza()
      }
    }
    await Promise.all(Array.from({ length: Math.min(JUNTAS, total) }, trabalhar))
    useGeracaoIA.setState({
      msg: prontas
        ? prontas +
          ' ' +
          nomeTipo(o, prontas) +
          ' ' +
          (o.tipo === 'video' ? (prontas === 1 ? 'gerado e inserido' : 'gerados e inseridos') : prontas === 1 ? 'gerada e inserida' : 'geradas e inseridas') +
          ' pela IA · Ctrl+Z desfaz'
        : null,
      erro: falhas ? falhas + ' não ' + (falhas === 1 ? 'saiu' : 'saíram') + ': ' + ultimoErro + avisoSemCobranca(falhas, semCobranca) : null,
    })
  } finally {
    window.clearInterval(tique)
    useGeracaoIA.setState({ ocupado: false, barra: null, gerando: null })
  }
  return noVideo
}

// ---------- Regenerar com Zivo IA ----------

/** Mídias sendo regeneradas (id da mídia antiga → andamento 0 a 1) e o resultado da última. */
export const useRegenerar = create<{ indo: Record<string, number>; erro: { id: string; txt: string } | null; aberta: string | null }>(() => ({
  indo: {},
  erro: null,
  aberta: null,
}))
export const abrirRegenerar = (id: string) => useRegenerar.setState({ aberta: id, erro: null })
export const fecharRegenerar = () => useRegenerar.setState({ aberta: null })

/** Os inserts que usam a mídia do pool (a fala dona e a camada). */
function usosDaMidia(id: string): { uid: number; camada: number }[] {
  const out: { uid: number; camada: number }[] = []
  for (const it of useEditor.getState().items) {
    if (it.type !== 'row' || it.uid == null) continue
    for (let c = 0; c < CAMADAS_MAX; c++) {
      const v = insDe(it, c)
      if (v && v.kind === 'up' && v.pool === id) out.push({ uid: it.uid, camada: c })
    }
  }
  return out
}

/**
 * Gera outra mídia com o mesmo pedido (ou com o texto mudado pelo usuário). A nova entra em Geradas com IA e toma o lugar
 * da antiga na linha do tempo, com o mesmo trecho, transições e efeito (e na abertura e no encerramento); a antiga continua em
 * Minhas mídias.
 */
export async function regenerarMidia(id: string, textoPt: string) {
  const m = midiaPorId(id)
  const ia = m?.ia
  if (!m || !ia || useRegenerar.getState().indo[id] != null) return
  const txt = textoPt.trim()
  // sem mudar o texto: vai a cena original (em inglês, a que o gerador entende melhor)
  const cena = !txt || txt === ia.cena_pt ? ia.cena : ia.fim ? txt.replace(/[\s.]*$/, '. ') + ia.fim : txt
  const muda = (p: number | null) =>
    useRegenerar.setState((s) => {
      const indo = { ...s.indo }
      if (p == null) delete indo[id]
      else indo[id] = p
      return { indo }
    })
  const esperado = esperaDoMotor(ia.motor, ia.duracao)
  const t0 = performance.now()
  muda(0.02)
  const tique = window.setInterval(() => muda(Math.max(0.02, 0.95 * (1 - Math.exp((-2 * (performance.now() - t0)) / 1000 / esperado)))), 250)
  useRegenerar.setState({ erro: null })
  try {
    let { motor } = ia
    const criar = (m: string) => gerarComNovaTentativa({ tarefa: ia.tipo, motor: m, cena, estilo: ia.estilo, formato: formatoDoVideo(), duracao: ia.duracao })
    const blob = await noPainel(motor, ia.tipo, criar, (m) => (motor = m))
    const novo = await guardarNoPool(blob, { ...ia, motor, cena, cena_pt: txt || ia.cena_pt })
    const n = novo ? midiaPorId(novo) : null
    if (n) {
      for (const u of usosDaMidia(id)) trocarMidiaGerada(u.uid, u.camada, n.arquivo, { pool: n.id, video: n.video, thumb: n.thumb, dur: n.dur, w: n.w, h: n.h })
      trocarNasVinhetas(id, n.id)
    }
  } catch (e) {
    useRegenerar.setState({ erro: { id, txt: (e as Error).message } })
  } finally {
    window.clearInterval(tique)
    muda(null)
  }
}

/** As mídias que a IA recusou ou não conseguiu gerar não são cobradas: a mensagem sempre diz isso. */
function avisoSemCobranca(falhas: number, sem: number): string {
  if (!sem) return ''
  if (sem === falhas) return falhas === 1 ? ' Não houve cobrança por essa mídia.' : ' Não houve cobrança por essas mídias.'
  return sem === 1 ? ' Não houve cobrança pela que a IA recusou.' : ' Não houve cobrança pelas ' + sem + ' que a IA recusou.'
}

/** A duração que vai ser usada (a do motor mais perto da escolhida). */
export const duracaoEfetiva = (o: Pick<OpcoesGeracao, 'motor' | 'duracao'>) => {
  const m = motorIA(o.motor)
  return m ? duracaoDoMotor(m, o.duracao) : o.duracao
}
