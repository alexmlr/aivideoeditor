// Etapa Motion: o estado da tela (selecionado, template em prévia, gizmo, estilo, sons, categoria, posições por
// template) e as ações do roteiro, da faixa e do "Gerar motions com a IA". Os motions e as falas marcadas ficam no
// estado do editor (useEditor), junto com o roteiro.
import { create } from 'zustand'
import {
  MO_CATS, MO_TPL, moAplicarAuto, moAplicarPedidos, moCamposDeTexto, moCamposPadrao, moFalaDe, moFalasIA, moPedDur, moPedInfo,
  moPedidosIA, moTextoPedidos, moTextoRoteiro, moTplAuto, type Campos, type InfoPedido, type Motion, type Pedido, type RespostaMotion,
  type TplId, type Xf,
} from '../core/motion'
import { inicioFala } from '../core/cortes'
import { ed2src, src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { foraDaVinheta } from '../core/vinheta'
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { trechosAgora } from './agora'
import { useSelMidia } from './insercaoPool'
import { projetoAtual, somarCustoIA } from './consumo'
import { ehEstilo, moEnt, moTEstatico, type EstiloId } from './motionDesenho'
import { moSomParar, moSomTocar } from './motionSom'
import { previaAtual } from './previa'
import { useEditor } from './store'
import { SemChave } from './transcricao'

const CH = { estilo: 'edv-moestilo', som: 'edv-mosom', cat: 'edv-mocat', xf: 'edv-moxf' }
function ler(k: string): string | null {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function gravar(k: string, v: string) {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* sem localStorage: só não lembra a escolha */
  }
}
function lerXf(): Partial<Record<TplId, Xf>> {
  try {
    const o = JSON.parse(ler(CH.xf) || '{}')
    return o && typeof o === 'object' ? o : {}
  } catch {
    return {}
  }
}

export type Gizmo = { tipo: 'tpl'; tpl: TplId } | { tipo: 'mo'; id: string }

interface EstadoMotion {
  /** Motion aberto no editor do roteiro. */
  sel: string | null
  /** Fala marcada por último (uid): o preview pausado mostra o rascunho dela. */
  pedFoco: number | null
  /** Template clicado embaixo: anima a entrada e fica parado no preview. */
  prevTpl: { tpl: TplId; t0: number } | null
  /** Template destacado na grade. */
  tplSel: TplId
  giz: Gizmo | null
  estilo: EstiloId
  somOn: boolean
  cat: string
  /** Posição/tamanho ajustados no gizmo para cada template (padrão dos próximos motions). */
  xfTpl: Partial<Record<TplId, Xf>>
  ocupado: boolean
  /** O que a IA está criando: o plano do vídeo todo ou os motions das falas marcadas. */
  fazendo: 'plano' | 'marcadas' | null
  barra: { txt: string; pct: number } | null
  msg: string
}

export const useMotion = create<EstadoMotion>(() => ({
  sel: null,
  pedFoco: null,
  prevTpl: null,
  tplSel: 'let',
  giz: null,
  estilo: ((s) => (ehEstilo(s) ? s : 'pd'))(ler(CH.estilo)),
  somOn: ler(CH.som) !== '0',
  cat: ((s) => (s && MO_CATS.some((c) => c[0] === s) ? s : 'todos'))(ler(CH.cat)),
  xfTpl: lerXf(),
  ocupado: false,
  fazendo: null,
  barra: null,
  msg: '',
}))
const UI = () => useMotion.getState()
const ED = () => useEditor.getState()

export function definirEstilo(e: EstiloId) {
  gravar(CH.estilo, e)
  useMotion.setState({ estilo: e })
}
export function alternarSom() {
  const on = !UI().somOn
  gravar(CH.som, on ? '1' : '0')
  if (!on) moSomParar()
  useMotion.setState({ somOn: on })
}
export function definirCategoria(c: string) {
  gravar(CH.cat, c)
  useMotion.setState({ cat: c })
}
export function xfDe(tpl: TplId): Xf | undefined {
  const x = UI().xfTpl[tpl]
  return x ? { x: x.x, y: x.y, s: x.s } : undefined
}
export function salvarXfTpl() {
  gravar(CH.xf, JSON.stringify(UI().xfTpl))
}

let seq = 0
const novoId = () => 'm' + Date.now().toString(36) + (++seq).toString(36)

// ---------- agulha ----------

/** Leva a agulha até um ponto do vídeo original (pausado) e, se pedido, toca a partir dali. */
export function moIr(srcT: number, tocarDepois = false) {
  const p = previaAtual.p
  if (!p) return
  p.irPara(Math.max(0, srcT), true)
  if (tocarDepois) p.tocar()
}

// ---------- motions ----------

const setMotions = (fn: (ms: Motion[]) => Motion[]) => ED().set({ motions: fn(ED().motions) })

export function acharMotion(id: string | null) {
  return id ? ED().motions.find((m) => m.id === id) || null : null
}
export function mudarMotion(id: string, p: Partial<Motion> | ((m: Motion) => Partial<Motion>)) {
  setMotions((ms) => ms.map((m) => (m.id === id ? { ...m, ...(typeof p === 'function' ? p(m) : p) } : m)))
}
/** Abre (ou fecha, se já aberto) o editor do motion e leva a agulha até ele, já parado. */
export function selecionarMotion(id: string | null, alternar = false) {
  const sel = alternar && UI().sel === id ? null : id
  useMotion.setState({ sel, prevTpl: null })
  // uma seleção por vez: o motion selecionado tira a seleção da mídia (e a tecla Delete vale para ele)
  if (sel && useSelMidia.getState().sel) useSelMidia.setState({ sel: null })
  const m = acharMotion(sel)
  if (m) moIr(m.srcT + moEnt(m) + 0.05)
}
export function removerMotion(id: string) {
  setMotions((ms) => ms.filter((m) => m.id !== id))
  if (UI().sel === id) useMotion.setState({ sel: null })
  const g = UI().giz
  if (g && g.tipo === 'mo' && g.id === id) useMotion.setState({ giz: null })
}
// e a mídia selecionada tira a seleção do motion
useSelMidia.subscribe((s, a) => {
  if (s.sel && s.sel !== a.sel && (UI().sel || UI().pedFoco != null)) useMotion.setState({ sel: null, pedFoco: null })
})
/** Copia o motion logo depois do fim dele (ou antes, se não couber até o fim do vídeo) e seleciona a cópia. */
export function duplicarMotion(id: string) {
  const m = acharMotion(id)
  if (!m) return
  const { ranges, edDur } = trechosAgora()
  const a = src2ed(ranges, edDur, m.srcT)
  // (nem dentro da abertura e do encerramento)
  const cabe = (x: number) => x + m.dur <= edDur && foraDaVinheta(ranges, x) === x && foraDaVinheta(ranges, x + m.dur) === x + m.dur
  const b = foraDaVinheta(ranges, cabe(a + m.dur) ? a + m.dur : Math.max(0, a - m.dur))
  const n: Motion = { ...m, id: novoId(), srcT: ed2src(ranges, b), chave: null }
  setMotions((ms) => [...ms, n])
  selecionarMotion(n.id)
}
/** Começo da fala onde o motion está (null se já está nele ou sem fala). */
export function inicioDaFalaDoMotion(m: Motion) {
  const { items, fontes, fps, ranges } = trechosAgora()
  const it = moFalaDe(items, m.srcT)
  const s = it ? inicioFala(it, fontes, ranges, fps) : null
  return s == null || Math.abs(s - m.srcT) < 0.02 ? null : s
}
/** Leva o começo do motion para o começo da fala onde ele está. */
export function encaixarNaFala(id: string) {
  const m = acharMotion(id)
  const s = m && inicioDaFalaDoMotion(m)
  if (s == null) return
  mudarMotion(id, { srcT: s })
  moIr(s + moEnt(m!) + 0.05)
}
/** ±0,5 s no começo do motion. */
export function deslocarMotion(id: string, d: number) {
  mudarMotion(id, (m) => ({ srcT: Math.max(0, m.srcT + d) }))
  const m = acharMotion(id)
  if (m) moIr(m.srcT + moEnt(m) + 0.05)
}
/** Troca o template: campos novos a partir da fala, a duração e a posição padrão do template novo. */
export function trocarTemplate(id: string, k: TplId) {
  const m = acharMotion(id)
  if (!m) return
  const { items } = ED()
  const it = moFalaDe(items, m.srcT)
  const wi = it && it.words ? Math.max(0, it.words.findIndex((w) => w.s >= m.srcT - 0.005)) : 0
  mudarMotion(id, { tpl: k, campos: it ? moCamposPadrao(k, items, it, wi) : { ...MO_TPL[k].demo }, dur: MO_TPL[k].dur, chave: null, xf: xfDe(k) })
}

// ---------- falas marcadas ----------

const setPeds = (fn: (ps: Pedido[]) => Pedido[]) => ED().set({ moPeds: fn(ED().moPeds) })
export function pedDe(uid: number) {
  return ED().moPeds.find((p) => p.uid === uid)
}
const falaPorUid = (uid: number) => {
  const it = ED().items.find((x) => x.uid === uid)
  return it && it.type === 'row' ? it : null
}
export function infoPedido(it: Fala, p: Pedido): InfoPedido | null {
  const { ranges, edDur } = trechosAgora()
  return moPedInfo(it, p.sel, ranges, edDur)
}

/** Marca ou desmarca a palavra wi da fala. */
export function marcarPalavraMo(uid: number, wi: number, liga: boolean) {
  const it = falaPorUid(uid)
  if (!it || !it.words || !it.words[wi] || it.words[wi].cut) return
  setPeds((ps) => {
    const p = ps.find((x) => x.uid === uid)
    if (!p) return liga ? [...ps, { uid, sel: [wi], dur: null, tpl: 'auto' }] : ps
    const tem = p.sel.includes(wi)
    if (tem === liga) return ps
    return ps.map((x) => (x === p ? { ...p, sel: liga ? [...p.sel, wi] : p.sel.filter((i) => i !== wi) } : x))
  })
}
/** Fim do arrasto: tira a fala sem palavras marcadas e mostra o rascunho. */
export function soltarMarcacao(uid: number) {
  setPeds((ps) => ps.filter((p) => p.uid !== uid || p.sel.length))
  if (pedDe(uid)) verRascunho(uid)
}
/** Clique no espaço vazio da fala: marca a fala inteira (ou desmarca, se já tinha algo marcado). */
export function alternarFalaMo(uid: number) {
  const it = falaPorUid(uid)
  if (!it || !it.words || !it.words.length) return
  const p = pedDe(uid)
  if (p && p.sel.length) {
    desmarcar(uid)
    return
  }
  const sel = it.words.map((w, i) => (w.cut ? -1 : i)).filter((i) => i >= 0)
  setPeds((ps) => (p ? ps.map((x) => (x === p ? { ...p, sel } : x)) : [...ps, { uid, sel, dur: null, tpl: 'auto' }]))
  verRascunho(uid)
}
/** Template solto numa fala: fixa o template (e marca a fala inteira se nada estiver marcado nela). */
export function soltarTemplate(uid: number, k: TplId) {
  const it = falaPorUid(uid)
  if (!it || !it.words || !it.words.length) return
  const p = pedDe(uid)
  const sel = p && p.sel.length ? p.sel : it.words.map((w, i) => (w.cut ? -1 : i)).filter((i) => i >= 0)
  setPeds((ps) => (p ? ps.map((x) => (x === p ? { ...p, sel, tpl: k } : x)) : [...ps, { uid, sel, dur: null, tpl: k }]))
  verRascunho(uid)
}
export function mudarPedido(uid: number, patch: Partial<Pedido>) {
  setPeds((ps) => ps.map((p) => (p.uid === uid ? { ...p, ...patch } : p)))
}
export function desmarcar(uid: number) {
  setPeds((ps) => ps.filter((p) => p.uid !== uid))
  if (UI().pedFoco === uid) useMotion.setState({ pedFoco: null })
}

/** Rascunho na hora: o motion das palavras marcadas, montado por regras locais (sem API), antes da IA. */
export interface Rascunho {
  uid: number
  tpl: TplId
  campos: Campos
  srcT: number
  dur: number
  xf?: Xf
}
const rascCache = new Map<string, Campos>()
export function rascunho(it: Fala, p: Pedido): Rascunho | null {
  const inf = infoPedido(it, p)
  if (!inf) return null
  const tpl = p.tpl !== 'auto' ? p.tpl : moTplAuto(inf)
  const k = tpl + '|' + inf.texto
  let campos = rascCache.get(k)
  if (!campos) {
    campos = moCamposDeTexto(tpl, inf.texto, ED().items, it)
    if (rascCache.size > 300) rascCache.clear()
    rascCache.set(k, campos)
  }
  return { uid: it.uid!, tpl, campos, srcT: inf.s, dur: Math.round(moPedDur(inf, p.dur) * 1000) / 1000, xf: p.xf || xfDe(tpl) }
}
export function rascunhos(): Rascunho[] {
  const out: Rascunho[] = []
  for (const p of ED().moPeds) {
    const it = falaPorUid(p.uid)
    const r = it && rascunho(it, p)
    if (r) out.push(r)
  }
  return out
}
/** Leva a agulha até o rascunho, já parado depois da entrada. */
export function verRascunho(uid: number) {
  useMotion.setState({ pedFoco: uid, prevTpl: null, giz: null })
  const it = falaPorUid(uid)
  const p = pedDe(uid)
  const r = it && p && rascunho(it, p)
  if (r) moIr(r.srcT + Math.min(moTEstatico(r), r.dur / 2))
}
/** "Criar agora": o rascunho vira motion como está, sem chamar a IA. */
export function criarDoRascunho(uid: number) {
  const it = falaPorUid(uid)
  const p = pedDe(uid)
  const r = it && p && rascunho(it, p)
  if (!r) return
  const m: Motion = { id: novoId(), tpl: r.tpl, campos: { ...r.campos }, srcT: r.srcT, dur: r.dur }
  const xf = p!.xf || xfDe(r.tpl)
  if (xf) m.xf = xf
  ED().set({ motions: [...ED().motions, m], moPeds: ED().moPeds.filter((x) => x.uid !== uid) })
  useMotion.setState({ sel: m.id, pedFoco: UI().pedFoco === uid ? null : UI().pedFoco })
  moIr(m.srcT + moTEstatico(m))
}

// ---------- templates ----------

/** Clique num template: pausa e mostra a entrada dele no preview (com o som). */
export function verTemplate(k: TplId) {
  previaAtual.p?.pause()
  useMotion.setState({ tplSel: k, prevTpl: { tpl: k, t0: performance.now() }, giz: null })
  moSomTocar('tpl', { tpl: k, campos: MO_TPL[k].demo, dur: MO_TPL[k].dur }, 0, UI().somOn)
}
export function objTemplate(k: TplId) {
  return { tpl: k, campos: MO_TPL[k].demo, dur: MO_TPL[k].dur, xf: UI().xfTpl[k] }
}

// ---------- "Gerar motions com a IA" ----------

class Falha extends Error {}
async function chamarIA(acao: 'pedidos' | 'auto', texto: string): Promise<RespostaMotion[]> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Falha('entre na sua conta de novo')
  const r = await fetch(SUPABASE_URL + '/functions/v1/motion', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA },
    body: JSON.stringify({ acao, texto, ...projetoAtual() }),
  })
  const j = await r.json().catch(() => ({}))
  somarCustoIA(j.custo)
  if (!r.ok) {
    if (j.codigo === 'sem_chave') throw new SemChave('sem a chave da Anthropic')
    throw new Falha(j.erro || 'a IA respondeu ' + r.status)
  }
  if (!Array.isArray(j.motions)) throw new Falha('resposta sem motions')
  return j.motions as RespostaMotion[]
}

/** Barra que anda devagar enquanto a IA responde (até 90%). */
function barraAndando(txt: string, ini: number, passo: number, ms: number) {
  useMotion.setState({ barra: { txt, pct: ini } })
  const id = setInterval(() => {
    const b = UI().barra
    if (b && b.pct < 0.9) useMotion.setState({ barra: { ...b, pct: b.pct + passo } })
  }, ms)
  return () => clearInterval(id)
}
function terminarBarra() {
  useMotion.setState({ barra: { txt: 'Pronto', pct: 1 }, ocupado: false })
  // só some se outra geração não tiver começado nesse meio tempo
  setTimeout(() => !UI().ocupado && useMotion.setState({ barra: null }), 900)
}

/** Com falas marcadas: um motion por fala (a IA escolhe o template, se não foi fixado, e escreve os textos). */
export async function gerarComIA() {
  if (UI().ocupado) return
  const { items, ranges, edDur } = trechosAgora()
  const peds = moPedidosIA(items, ED().moPeds, ranges, edDur)
  if (!peds.length) return gerarAuto()
  useMotion.setState({ ocupado: true, fazendo: 'marcadas', msg: '' })
  const parar = barraAndando('A IA está criando ' + peds.length + ' motion' + (peds.length > 1 ? 's' : '') + '…', 0.15, 0.03, 700)
  let lst: RespostaMotion[] = []
  let aviso = ''
  try {
    lst = await chamarIA('pedidos', moTextoPedidos(items, peds))
  } catch (e) {
    aviso = 'IA indisponível (' + ((e as Error).message || e) + '): textos montados com as palavras selecionadas. '
  } finally {
    parar()
  }
  // um motion por pedido, na mesma ordem
  const novos = moAplicarPedidos(items, peds, lst, novoId).map((m, i) => {
    const xf = peds[i].p.xf || xfDe(m.tpl)
    return xf ? { ...m, xf } : m
  })
  ED().set({ motions: [...ED().motions, ...novos], moPeds: [] })
  useMotion.setState({
    sel: novos.length === 1 ? novos[0].id : null,
    pedFoco: null,
    msg: aviso + novos.length + ' motion' + (novos.length > 1 ? 's criados' : ' criado') + '. Clique na etiqueta ✦ da fala para revisar o texto e a duração.',
  })
  terminarBarra()
  if (novos[0]) moIr(novos[0].srcT + Math.min(moEnt(novos[0]) + 0.05, novos[0].dur / 2))
}

/** "Plano de motions do vídeo" (aba Motion com IA): a IA lê o roteiro inteiro, mesmo com falas marcadas. */
export function gerarPlanoIA() {
  if (UI().ocupado) return
  return gerarAuto()
}

/** Sem nada marcado: a IA lê o roteiro inteiro, escolhe onde entram motions e eles já entram aplicados. */
async function gerarAuto() {
  const { items, ranges, edDur } = trechosAgora()
  if (!moFalasIA(items).length) return
  const motions = ED().motions
  useMotion.setState({ ocupado: true, fazendo: 'plano', msg: '' })
  const parar = barraAndando('A IA está lendo o roteiro e escolhendo os motions…', 0.1, 0.02, 800)
  let res: RespostaMotion[] | null = null
  let aviso = ''
  try {
    res = await chamarIA('auto', moTextoRoteiro(items, motions, ranges, edDur))
  } catch (e) {
    aviso = 'IA indisponível (' + ((e as Error).message || e) + '): motions sugeridos por regras. '
  } finally {
    parar()
  }
  const novos = moAplicarAuto(items, motions, res, ranges, edDur, novoId).map((m) => {
    const xf = xfDe(m.tpl)
    return xf ? { ...m, xf } : m
  })
  ED().set({ motions: [...ED().motions, ...novos] })
  useMotion.setState({
    sel: null,
    msg:
      aviso +
      (novos.length
        ? novos.length + ' motion' + (novos.length > 1 ? 's aplicados' : ' aplicado') + ' no vídeo. Clique num motion (na faixa, na tela ou na etiqueta ✦ da fala) para revisar.'
        : 'Nenhum motion novo sugerido.'),
  })
  terminarBarra()
  if (novos[0]) moIr(novos[0].srcT + moTEstatico(novos[0]))
}


