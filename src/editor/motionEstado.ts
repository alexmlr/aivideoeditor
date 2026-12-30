// Motions: o estado da tela (selecionado, tipo em prévia, gizmo, sons, categoria, posições escolhidas) e as ações do roteiro, da
// faixa e da criação com a IA. Os motions e as falas marcadas ficam no estado do editor (useEditor), junto com o roteiro; o kit
// gráfico em uso, em kits.ts.
import { create } from 'zustand'
import {
  MO_CATS, MO_DUR_MIN, MO_TPL, moAcharTrecho, moAparar, moAplicarAuto, moAplicarPedidos, moCamposDeTexto, moCamposPadrao, moFalaDe,
  moFalasIA, moPedInfo, moPedidosIA, moTextoPedidos, moTextoRoteiro, moTplAuto, type Campos, type InfoPedido, type Motion, type Pedido,
  type RespostaMotion, type TextoMo, type TplId, type Xf,
} from '../core/motion'
import { textoMantido } from '../core/inserts'
import { acertarNovos, acompanha, palavraDita } from '../core/motionFala'
import { ehCena, gostoImpacto, type CenaId, type GostoImpacto } from '../core/motionCena'
import { contaMotions, guiaMotions, quantosMotions, tiposDoPedido, type Impacto, type Quanto } from '../core/motionIA'
import { inicioFala } from '../core/cortes'
import { donoDoVao, ed2src, ed2srcIni, ehVao, ehVinheta, montados, semGravacao, src2ed, ZONA_VINHETA } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { foraDaVinheta } from '../core/vinheta'
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { abrirControle } from './abaMeio'
import { trechosAgora } from './agora'
import { useSelMidia } from './insercaoPool'
import { projetoAtual, somarCustoIA } from './consumo'
import { KIT_PADRAO } from '../core/kits'
import { useGerar } from './geracaoIA'
import { apagarKit, useKits } from './kits'
import { fichaDe, moBBox, moTEstatico, quadroMo, type Desenhavel, type Quadro } from './motionDesenho'
import { situar, type NoTempo } from './motionSituado'
import { moSomParar, moSomTocar } from './motionSom'
import { previaAtual } from './previa'
import { ehVertical, useEditor } from './store'
import { semMarcas } from './papel'
import { SemChave } from './transcricao'

const CH = { som: 'edv-mosom', cat: 'edv-mocat', xf: 'edv-moxf2', quanto: 'edv-moquanto', impacto: 'edv-moimpacto' }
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
function lerObj(k: string): Record<string, unknown> {
  try {
    const o = JSON.parse(ler(k) || '{}')
    return o && typeof o === 'object' ? o : {}
  } catch {
    return {}
  }
}

export type Gizmo = { tipo: 'tpl'; tpl: TplId } | { tipo: 'mo'; id: string }
export { quantosMotions, type Quanto }

interface EstadoMotion {
  /** Motion aberto no editor do roteiro. */
  sel: string | null
  /** Fala marcada por último (uid): o preview pausado mostra o rascunho dela. */
  pedFoco: number | null
  /** Fala (uid) que espera a pessoa passar o marca-texto nas palavras: ela clicou na caixinha "+". */
  marcando: number | null
  /** O que está entrando no preview parado: o rascunho de uma fala (o uid dela) ou um motion (o id) que mudou de tipo ou de visual. */
  entra: { de: number | string; t0: number } | null
  /** O tipo clicado na aba: anima a entrada e fica parado no preview. */
  prevTpl: { tpl: TplId; t0: number } | null
  /** O tipo destacado na grade. */
  tplSel: TplId
  /** O tipo que está sendo arrastado até uma fala. */
  levando: TplId | null
  /** Na parte "Templates": mostra os tipos do que está em uso (senão, a galeria). */
  kitAberto: boolean
  giz: Gizmo | null
  somOn: boolean
  cat: string
  quanto: Quanto
  /** Os momentos de impacto que a IA procura no vídeo. */
  impacto: GostoImpacto
  /** Posição/tamanho ajustados no gizmo para um tipo num kit e num formato de vídeo (padrão dos próximos motions). */
  xfTpl: Record<string, Xf>
  ocupado: boolean
  /** O que a IA está criando: o template, o plano do vídeo todo ou os motions das falas marcadas. */
  fazendo: 'kit' | 'arte' | 'plano' | 'marcadas' | null
  /**
   * O que a aba "Com Zivo IA" mostra enquanto a IA trabalha: tudo como estava na hora do clique. (as falas marcadas viram motions no meio
   * do caminho, e sem isto a tela trocaria de lugar com o pedido andando)
   */
  pedido: { onde: 'plano' | 'marcadas'; motions: Motion[]; moPeds: Pedido[] } | null
  barra: { txt: string; pct: number } | null
  msg: string
}

export const useMotion = create<EstadoMotion>(() => ({
  sel: null,
  pedFoco: null,
  marcando: null,
  entra: null,
  prevTpl: null,
  tplSel: 'tt',
  levando: null,
  kitAberto: false,
  giz: null,
  somOn: ler(CH.som) !== '0',
  cat: ((s) => (s && MO_CATS.some((c) => c[0] === s) ? s : 'todos'))(ler(CH.cat)),
  quanto: ((s) => (s === 'poucos' || s === 'muitos' ? s : 'medida'))(ler(CH.quanto)),
  impacto: gostoImpacto(lerObj(CH.impacto)),
  xfTpl: lerObj(CH.xf) as Record<string, Xf>,
  ocupado: false,
  fazendo: null,
  pedido: null,
  barra: null,
  msg: '',
}))
const UI = () => useMotion.getState()
const ED = () => useEditor.getState()

/** O quadro dos motions, no formato do vídeo. */
export const quadroAgora = (): Quadro => quadroMo(ehVertical(ED().fontes))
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
export function definirQuanto(q: Quanto) {
  gravar(CH.quanto, q)
  useMotion.setState({ quanto: q })
}
export function definirImpacto(x: Partial<GostoImpacto>) {
  const impacto = { ...UI().impacto, ...x }
  gravar(CH.impacto, JSON.stringify(impacto))
  useMotion.setState({ impacto })
}
const kitAtual = () => useKits.getState().atual
// (cada kit tem o seu tamanho em cada tipo, e o vídeo em pé tem outro quadro)
const chaveXf = (tpl: TplId, kit: string) => (ehVertical(ED().fontes) ? 'pe:' : '') + kit + ':' + tpl
export function xfDe(tpl: TplId, kit = kitAtual()): Xf | undefined {
  const x = UI().xfTpl[chaveXf(tpl, kit)]
  return x ? { x: x.x, y: x.y, s: x.s } : undefined
}
/** Muda (null = volta à do tipo) a posição dos próximos motions deste tipo no kit em uso. */
export function mudarXfTpl(tpl: TplId, x: Xf | null) {
  const o = { ...UI().xfTpl }
  if (x) o[chaveXf(tpl, kitAtual())] = x
  else delete o[chaveXf(tpl, kitAtual())]
  useMotion.setState({ xfTpl: o })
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
  p.irPara(semGravacao(srcT) ? srcT : Math.max(0, srcT), true)
  if (tocarDepois) p.tocar()
}
/** O mesmo, num instante do vídeo editado. */
export function moIrEm(x: number, tocarDepois = false) {
  const { ranges, edDur } = trechosAgora()
  moIr(ed2srcIni(ranges, Math.max(0, Math.min(edDur - 0.01, x))), tocarDepois)
}
/** Toca o vídeo desde um pouco antes deste ponto (T), para ver a entrada do motion. */
export function verEntrada(srcT: number) {
  const { ranges, edDur } = trechosAgora()
  moIrEm(src2ed(ranges, edDur, srcT) - 0.4, true)
}

/** Quanto o motion anda no preview parado para mostrar a entrada: já entrou, e ainda não começou a sair. */
export const entradaDe = (m: Desenhavel) => Math.min(moTEstatico({ ...m, dito: null }, quadroAgora()), m.dur / 2)
/**
 * Leva a agulha até onde o motion já está todo na tela (junto com a fala, quando tudo já foi dito) e ainda não começou a sair. Sem passar
 * da fala dele, se ali ele já entrou quase todo: o roteiro não pula para a seguinte.
 */
function irAte(m: NoTempo, fala?: Fala | null) {
  const { ranges, edDur } = trechosAgora()
  const x = src2ed(ranges, edDur, m.srcT)
  const t = moTEstatico(situar(m), quadroAgora())
  const cabe = fala ? src2ed(ranges, edDur, fala.end) - 0.06 - x : t
  moIr(ed2src(ranges, x + (cabe >= t * 0.6 ? Math.min(t, cabe) : t)))
}

// ---------- motions ----------

const setMotions = (fn: (ms: Motion[]) => Motion[]) => ED().set({ motions: fn(ED().motions) })

export function acharMotion(id: string | null) {
  return id ? ED().motions.find((m) => m.id === id) || null : null
}
export function mudarMotion(id: string, p: Partial<Motion> | ((m: Motion) => Partial<Motion>)) {
  setMotions((ms) => ms.map((m) => (m.id === id ? { ...m, ...(typeof p === 'function' ? p(m) : p) } : m)))
}
/** Abre (ou fecha, se já aberto) os controles do motion e leva a agulha até ele, já parado. */
export function selecionarMotion(id: string | null, alternar = false) {
  const sel = alternar && UI().sel === id ? null : id
  useMotion.setState({ sel, prevTpl: null })
  // uma seleção por vez: o motion selecionado tira a seleção da mídia (e a tecla Delete vale para ele)
  if (sel && useSelMidia.getState().sel) useSelMidia.setState({ sel: null })
  if (sel) abrirControle()
  const m = acharMotion(sel)
  if (m) irAte(m)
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
  const n: Motion = { ...m, id: novoId(), srcT: ed2srcIni(ranges, b), chave: null }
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
  irAte(acharMotion(id)!)
}
/** ±0,5 s no começo do motion. */
export function deslocarMotion(id: string, d: number) {
  const { ranges, edDur } = trechosAgora()
  // (na montagem, meio segundo a mais na gravação pode ser a outra ponta do vídeo)
  const noVideo = (t: number) => ed2srcIni(ranges, Math.max(0, Math.min(edDur - 0.1, src2ed(ranges, edDur, t) + d)))
  mudarMotion(id, (m) => ({ srcT: montados(ranges) ? noVideo(m.srcT) : Math.max(0, m.srcT + d) }))
  const m = acharMotion(id)
  if (m) irAte(m)
}
/** Os tipos que pedem os mesmos textos: trocar entre eles não mexe no que a pessoa escreveu. */
const IRMAOS: TplId[][] = [['ls', 'ck', 'et', 'rk'], ['nb', 'pb', 'an'], ['gb', 'gl'], ['cx', 'tw', 'al']]
/** Os textos do motion em outro tipo: os dele, se os dois pedem o mesmo; senão, os das palavras marcadas ou da fala. */
export function camposNoTipo(m: Motion, k: TplId): Campos {
  if (k === m.tpl || IRMAOS.some((g) => g.includes(k) && g.includes(m.tpl))) return m.campos
  const { items } = ED()
  const it = moFalaDe(items, m.srcT)
  if (!it) return { ...MO_TPL[k].demo }
  if (m.de) return moAparar(moCamposDeTexto(k, m.de, items, it), m.de)
  const wi = it.words ? Math.max(0, it.words.findIndex((w) => w.s >= m.srcT - 0.005)) : 0
  return moAparar(moCamposPadrao(k, items, it, wi), textoMantido(it))
}
/** O motion com o tempo de dizer e ler tudo o que ele mostra, a partir de onde ele está. */
export function comTempo(m: Motion): Motion {
  return acertarNovos([m], ED().motions.filter((x) => x.id !== m.id), trechosAgora(), true)[0]
}
/** Troca o tipo: os textos e o lugar passam a ser os dele (o kit fica). O tempo das palavras marcadas também fica. */
export function trocarTemplate(id: string, k: TplId) {
  const m = acharMotion(id)
  if (!m || m.tpl === k) return
  const n: Motion = { ...m, tpl: k, campos: camposNoTipo(m, k), dur: m.de ? m.dur : MO_TPL[k].dur, chave: null, xf: undefined, lugar: xfDe(k, m.kit) }
  mudarMotion(id, m.de ? noComeco(m, n) : comTempo(n))
}
/** O começo (tempo T) do motion das palavras marcadas, no tipo dele. null = elas não estão mais inteiras na fala. */
function comecoMarcado(m: Motion): number | null {
  const { items, ranges, edDur } = trechosAgora()
  const it = moFalaDe(items, m.srcT)
  const inf = it && moPedInfo(it, moAcharTrecho(it, m.de), ranges, edDur)
  return inf && inf.texto === m.de ? naHoraDele(it, inf, m).s : null
}
/** O Lettering espera a palavra dele; os outros começam com o texto marcado. Trocando de um para o outro, o começo muda e o fim fica. */
function noComeco(m: Motion, n: Motion): Motion {
  const antes = comecoMarcado(m)
  const s = comecoMarcado(n)
  // (a pessoa já o levou para outro lugar)
  if (antes == null || s == null || Math.abs(antes - m.srcT) > 0.05 || Math.abs(s - antes) < 0.05) return n
  const { ranges, edDur } = trechosAgora()
  const x = src2ed(ranges, edDur, s)
  const dur = Math.max(src2ed(ranges, edDur, m.srcT) + m.dur - x, Math.min(MO_DUR_MIN[n.tpl], ateProximo(x, m.id)))
  return { ...n, srcT: s, dur: mil(dur) }
}
const mil = (x: number) => Math.round(x * 1000) / 1000
/** Quanto há de `x` (s do vídeo editado) até o próximo motion ou o fim do vídeo. */
function ateProximo(x: number, menos?: string) {
  const { ranges, edDur } = trechosAgora()
  return ED().motions.reduce((t, m) => {
    const y = src2ed(ranges, edDur, m.srcT)
    return m.id !== menos && y > x + 0.01 ? Math.min(t, y - 0.1) : t
  }, edDur) - x
}

// ---------- templates (no código, "kits") ----------

/** O motion com outro kit. Uma posição escolhida pela pessoa continua com o mesmo centro (o tamanho do desenho muda com o kit). */
function comKit(m: Motion, kit: string): Motion {
  const n: Motion = { ...m, kit, lugar: xfDe(m.tpl, kit) }
  if (!m.xf) return n
  const Q = quadroAgora()
  const [a, b] = [moBBox(m, Q), moBBox(n, Q)]
  const { x, y, s } = m.xf
  n.xf = { x: Math.round(x + ((a.x1 - b.x1) * s) / 2), y: Math.round(y + ((a.y1 - b.y1) * s) / 2), s }
  return n
}
export const kitDoMotion = (m: Desenhavel) => fichaDe(m.kit).id
/** Troca o kit de um motion. */
export function trocarKit(id: string, kit: string) {
  setMotions((ms) => ms.map((m) => (m.id === id && kitDoMotion(m) !== kit ? comKit(m, kit) : m)))
}
/** Veste com este kit todos os motions do vídeo. */
export function usarKitNosMotions(kit: string) {
  setMotions((ms) => ms.map((m) => (kitDoMotion(m) !== kit ? comKit(m, kit) : m)))
}
/** Pinta estes motions com as duas cores da pessoa (null = de volta às do template). */
export function pintarMotions(ids: readonly string[], marca: [string, string] | null) {
  setMotions((ms) =>
    ms.map((m) => {
      if (!ids.includes(m.id)) return m
      const { marca: _, ...resto } = m.tx ?? {}
      const tx: TextoMo = marca ? { ...resto, marca } : resto
      return { ...m, tx: Object.keys(tx).length ? tx : undefined }
    }),
  )
}
/** Tem ajuste de letra, cor ou posição? (as cores da marca são do vídeo todo: não contam) */
export function temAjustes({ tx, xf }: Motion) {
  const { marca: _, ...resto } = tx ?? {}
  return !!xf || Object.keys(resto).length > 0
}
/** A letra, as cores e a posição voltam às do template (nas cores da marca, se ele está nelas). */
export const restaurarVisual = (id: string) => mudarMotion(id, ({ tx }) => ({ tx: tx?.marca && { marca: tx.marca }, xf: undefined }))
/** Apaga um kit da pessoa; os motions que o usavam passam para o que fica em uso. */
export function removerKit(id: string) {
  const novo = kitAtual() === id ? KIT_PADRAO : kitAtual()
  if (ED().motions.some((m) => kitDoMotion(m) === id)) setMotions((ms) => ms.map((m) => (kitDoMotion(m) === id ? comKit(m, novo) : m)))
  apagarKit(id)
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
/** As palavras marcadas, com a hora em que o motion delas entra. */
export function infoPedido(it: Fala, p: Pedido): InfoPedido | null {
  const { ranges, edDur } = trechosAgora()
  const inf = moPedInfo(it, p.sel, ranges, edDur)
  if (!inf) return null
  const tpl = tipoDoPedido(inf, p)
  return naHoraDele(it, inf, { tpl, campos: camposDoTexto(it, tpl, inf.texto) })
}
/** O Lettering mostra uma palavra só: com várias marcadas, ele espera a hora em que ela é dita. */
function naHoraDele(it: Fala, inf: InfoPedido, { tpl, campos }: Pick<Motion, 'tpl' | 'campos'>): InfoPedido {
  const i = tpl === 'let' && inf.ix.length > 1 ? palavraDita(campos.texto, it, inf.ix) : null
  const s = i == null ? inf.s : it.words![i].s
  if (s <= inf.s) return inf
  const { ranges, edDur } = trechosAgora()
  return { ...inf, s, durPal: Math.max(0.3, src2ed(ranges, edDur, inf.e) - src2ed(ranges, edDur, s)) }
}

/** Marca exatamente estas palavras da fala (as cortadas não contam; nenhuma = desmarca). O tipo e a duração já escolhidos ficam. */
export function marcarPalavras(uid: number, sel: number[]) {
  const ws = falaPorUid(uid)?.words
  const n = sel.filter((i) => ws?.[i] && !ws[i].cut)
  if (!n.length) return desmarcar(uid)
  setPeds((ps) => {
    const p = ps.find((x) => x.uid === uid)
    if (!p) return [...ps, { uid, sel: n, dur: null, tpl: 'auto' }]
    return p.sel.length === n.length && p.sel.every((i, k) => i === n[k]) ? ps : ps.map((x) => (x === p ? { ...p, sel: n } : x))
  })
}
const todasPalavras = (uid: number) => falaPorUid(uid)?.words?.map((_, i) => i) ?? []
/** Clique na caixinha "+": a fala espera a pessoa passar o marca-texto nas palavras. null = ela desistiu. */
export function esperarMarcacao(uid: number | null) {
  useMotion.setState({ marcando: uid, sel: null, pedFoco: null, prevTpl: null, giz: null })
}
/** Terminou de marcar: o rascunho entra no preview, e a coluna do meio mostra os tipos com as palavras dele. */
export function soltarMarcacao(uid: number) {
  useMotion.setState({ marcando: null, sel: null })
  if (pedDe(uid)) verRascunho(uid, true)
}
export function marcarFalaInteira(uid: number) {
  marcarPalavras(uid, todasPalavras(uid))
  soltarMarcacao(uid)
}
/** Um motion do kit solto numa fala: fixa o tipo (e marca a fala inteira se nada estiver marcado nela). */
export function soltarTemplate(uid: number, k: TplId) {
  if (!pedDe(uid)) marcarPalavras(uid, todasPalavras(uid))
  if (!pedDe(uid)) return
  mudarPedido(uid, { tpl: k })
  verRascunho(uid, true)
}
/**
 * Um motion do kit num espaço em branco (o de antes do bloco `uid`): não há fala, então ele já entra criado, com o texto de exemplo, e o editor
 * abre para a pessoa escrever o dela. Uma cena de impacto precisa de quem fala: vai para o bloco de depois.
 */
export function criarNoEspaco(uid: number, k: TplId) {
  const r = trechosAgora().ranges.find((x) => x.vazio === 'vao' && x.uid === uid)
  if (!r || ehCena(k)) return soltarTemplate(uid, k)
  const m: Motion = { id: novoId(), tpl: k, kit: kitAtual(), campos: { ...MO_TPL[k].demo }, srcT: r.s, dur: mil(Math.max(MO_DUR_MIN[k], Math.min(MO_TPL[k].dur, r.e - r.s))), naFala: false }
  const lugar = xfDe(k)
  if (lugar) m.lugar = lugar
  ED().set({ motions: [...ED().motions, m] })
  useMotion.setState({ sel: m.id, pedFoco: null, marcando: null, prevTpl: null, giz: null, entra: { de: m.id, t0: performance.now() } })
  abrirControle()
  irAte(m)
  moSomTocar('tpl', m, 0, UI().somOn, quadroAgora())
}
/** "Usar" num tipo do kit: ele vai para a fala em que a agulha está (numa pausa, a de antes; no encerramento, a última). */
export function usarNaAgulha(k: TplId) {
  const t = previaAtual.p?.currentTime ?? 0
  if (ehVao(t)) return criarNoEspaco(donoDoVao(t), k)
  const it = moFalaDe(trechosAgora().items, ehVinheta(t) && t >= ZONA_VINHETA.fecha - 0.5 ? Infinity : t)
  if (it?.uid != null) soltarTemplate(it.uid, k)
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
  kit: string
  lugar?: Xf
}
const rascCache = new Map<string, Campos>()
/** Os textos de um tipo com as palavras marcadas (sempre o mesmo objeto enquanto elas são as mesmas). */
export function camposDoTexto(it: Fala, tpl: TplId, texto: string): Campos {
  const k = tpl + '|' + it.uid + '|' + texto
  let campos = rascCache.get(k)
  if (!campos) {
    campos = moAparar(moCamposDeTexto(tpl, texto, ED().items, it), texto)
    if (rascCache.size > 600) rascCache.clear()
    rascCache.set(k, campos)
  }
  return campos
}
/** O tipo do rascunho: o que a pessoa escolheu ou o que combina com o texto. */
export const tipoDoPedido = (inf: InfoPedido, p: Pedido): TplId => (p.tpl !== 'auto' ? p.tpl : moTplAuto(inf))
/** Depois da última palavra marcada, ele ainda fica um pouco: ela só entra quando é dita, e é preciso lê-la (s). */
const LER_ULTIMA = 1.2
/**
 * Quanto o motion fica na tela: o que a pessoa escolheu ou o tempo das palavras, com um respiro no fim. Com poucas palavras, o tempo de
 * ler o tipo. Sem passar do próximo motion nem do fim do vídeo.
 */
export function durDoPedido(inf: InfoPedido, p: Pedido): number {
  if (p.dur && p.dur > 0) return p.dur
  const tpl = tipoDoPedido(inf, p)
  const { ranges, edDur } = trechosAgora()
  const cabe = ateProximo(src2ed(ranges, edDur, inf.s))
  return Math.max(inf.durPal, Math.min(Math.max(MO_DUR_MIN[tpl], acompanha(tpl) ? inf.durPal + LER_ULTIMA : 0), cabe))
}
export function rascunho(it: Fala, p: Pedido): Rascunho | null {
  const inf = infoPedido(it, p)
  if (!inf) return null
  const tpl = tipoDoPedido(inf, p)
  return { uid: it.uid!, tpl, campos: camposDoTexto(it, tpl, inf.texto), srcT: inf.s, dur: mil(durDoPedido(inf, p)), kit: kitAtual(), lugar: xfDe(tpl) }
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
/** Mostra de novo a entrada de um motion que mudou de tipo ou de visual, com o som. */
export function mostrarMotion(id: string) {
  const m = acharMotion(id)
  if (!m) return
  irAte(m)
  useMotion.setState({ prevTpl: null, giz: null, entra: { de: id, t0: performance.now() } })
  moSomTocar('tpl', m, 0, UI().somOn && m.som !== false, quadroAgora())
}
/** Leva a agulha até o rascunho, já parado depois da entrada. entrando = mostra a entrada dele antes, com o som. */
export function verRascunho(uid: number, entrando = false) {
  const it = falaPorUid(uid)
  const p = pedDe(uid)
  const r = it && p && rascunho(it, p)
  useMotion.setState({ pedFoco: uid, marcando: null, prevTpl: null, giz: null, entra: r && entrando ? { de: uid, t0: performance.now() } : null })
  if (!r) return
  irAte(r, it)
  if (entrando) moSomTocar('tpl', r, 0, UI().somOn, quadroAgora())
}
/** "Criar agora": o rascunho vira motion como está, sem chamar a IA. */
export function criarDoRascunho(uid: number) {
  const it = falaPorUid(uid)
  const p = pedDe(uid)
  const r = it && p && rascunho(it, p)
  if (!r) return
  const m: Motion = { id: novoId(), tpl: r.tpl, kit: r.kit, campos: { ...r.campos }, srcT: r.srcT, dur: r.dur, de: infoPedido(it!, p!)?.texto }
  if (r.lugar) m.lugar = r.lugar
  ED().set({ motions: [...ED().motions, m], moPeds: ED().moPeds.filter((x) => x.uid !== uid) })
  useMotion.setState({ sel: m.id, entra: null, pedFoco: UI().pedFoco === uid ? null : UI().pedFoco })
  abrirControle()
  irAte(m, it)
}

// ---------- os tipos do kit em uso ----------

/** Clique num tipo: pausa e mostra a entrada dele no preview (com o som). */
export function verTemplate(k: TplId) {
  previaAtual.p?.pause()
  useMotion.setState({ tplSel: k, prevTpl: { tpl: k, t0: performance.now() }, giz: null })
  moSomTocar('tpl', objTemplate(k), 0, UI().somOn, quadroAgora())
}
/** O exemplo de um tipo, onde a agulha está. */
export function objTemplate(k: TplId): Desenhavel {
  return situar({ tpl: k, campos: MO_TPL[k].demo, dur: MO_TPL[k].dur, xf: xfDe(k), srcT: previaAtual.p?.currentTime ?? 0, naFala: false })
}

// ---------- criação com a IA (função motion-kit) ----------

class Falha extends Error {}
/** Chama a função dos motions. `corpo` leva só texto (e, para criar um kit, as imagens do arquivo que a pessoa enviou). */
export async function chamarMotionIA(acao: 'pedidos' | 'auto' | 'kit', corpo: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { data: sessao } = await supabase.auth.getSession()
  const token = sessao.session?.access_token
  if (!token) throw new Falha('entre na sua conta de novo')
  let r: Response
  try {
    r = await fetch(SUPABASE_URL + '/functions/v1/motion-kit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA },
      body: JSON.stringify({ acao, ...corpo, ...projetoAtual() }),
    })
  } catch {
    throw new Falha('sem resposta do servidor')
  }
  const j = await r.json().catch(() => ({}))
  somarCustoIA(j.custo)
  if (!r.ok) {
    if (j.codigo === 'sem_chave') throw new SemChave(semMarcas('sem a chave da Anthropic'))
    throw new Falha(semMarcas(j.erro || 'a Zivo IA respondeu ' + r.status) + (j.cobrado === false ? ' Não houve cobrança.' : ''))
  }
  return j
}
/** O guia dos motions e, se a pessoa contou algo do vídeo (o mesmo texto de Gerar mídias), isso como contexto. */
export function guiaDaIA(im?: Impacto | null, marcadas?: CenaId[]) {
  const sobre = useGerar.getState().sobre.trim()
  return guiaMotions(im, marcadas) + (sobre ? '\n\nSOBRE O VÍDEO, nas palavras de quem o fez. Use para decidir o que merece destaque e o tom; nos motions só entra o que é dito na fala:\n' + sobre : '')
}
async function motionsDaIA(acao: 'pedidos' | 'auto', corpo: Record<string, unknown>, im?: Impacto | null, marcadas?: CenaId[]): Promise<RespostaMotion[]> {
  const j = await chamarMotionIA(acao, { ...corpo, tipos: tiposDoPedido(im, marcadas), guia: guiaDaIA(im, marcadas) })
  if (!Array.isArray(j.motions)) throw new Falha('resposta sem motions')
  return j.motions as RespostaMotion[]
}

/** Barra que anda sem parar enquanto a IA responde, cada vez mais devagar, sem chegar a `ate`. */
export function barraAndando(txt: string, ini: number, ate: number, segundos: number) {
  useMotion.setState({ barra: { txt, pct: ini } })
  const t0 = performance.now()
  const id = setInterval(() => {
    const k = 1 - Math.exp((-(performance.now() - t0) / 1000 / segundos) * 1.6)
    useMotion.setState({ barra: { txt, pct: ini + (ate - ini) * k } })
  }, 120)
  return () => clearInterval(id)
}
export function terminarBarra() {
  useMotion.setState({ barra: { txt: 'Pronto', pct: 1 }, ocupado: false })
  // só some se outra geração não tiver começado nesse meio tempo
  setTimeout(() => !UI().ocupado && useMotion.setState({ barra: null }), 900)
}

/** Só os momentos de impacto, do jeito que a pessoa os deixou: é o que a IA põe no vídeo todo além das falas marcadas. */
export const soImpactos = (): GostoMotions => ({ quanto: UI().quanto, impacto: { ...UI().impacto, so: true } })
/**
 * Nas falas marcadas: um motion por fala (a IA escolhe o tipo, se não foi fixado, e escreve os textos). Com os momentos de impacto ligados,
 * ela lê também o vídeo todo e monta a cena de cada um.
 */
export const gerarComIA = () =>
  comAbaParada('marcadas', async () => {
    const cenas = UI().impacto.on ? soImpactos() : undefined
    const feito = await gerarMarcadas(!!cenas)
    if (cenas && feito != null) await gerarAuto(feito ? 0.4 : 0.04, feito, cenas)
  })
async function comAbaParada(onde: 'plano' | 'marcadas', criar: () => Promise<void>) {
  if (UI().ocupado) return
  const { motions, moPeds } = ED()
  useMotion.setState({ pedido: { onde, motions, moPeds } })
  try {
    await criar()
  } finally {
    useMotion.setState({ pedido: null })
  }
}
/** Os motions e as falas marcadas que a aba "Com Zivo IA" leva em conta: com a IA trabalhando, os da hora do clique. */
export function useDaAba() {
  const motions = useEditor((s) => s.motions)
  const moPeds = useEditor((s) => s.moPeds)
  return useMotion((s) => s.pedido) ?? { onde: null, motions, moPeds }
}
/** As cenas de impacto que a pessoa já escolheu para as falas marcadas: a IA precisa saber preenchê-las. */
export const cenasMarcadas = (peds = ED().moPeds) => [...new Set(peds.map((p) => p.tpl).filter(ehCena))]
/** segue = a IA ainda vai procurar os momentos de impacto. Devolve o que contar dos criados (null = a IA não respondeu, e nada mais é pedido a ela). */
async function gerarMarcadas(segue: boolean): Promise<string | null> {
  const { items, ranges, edDur } = trechosAgora()
  // (a duração que a pessoa digitou não muda)
  const peds = moPedidosIA(items, ED().moPeds, ranges, edDur).map((x) => ({ ...x, digitou: !!x.p.dur, p: { ...x.p, dur: durDoPedido(x.inf, x.p) } }))
  if (!peds.length) return ''
  useMotion.setState({ ocupado: true, fazendo: 'marcadas', msg: '', prevTpl: null })
  const parar = barraAndando('A Zivo IA está criando ' + peds.length + ' motion' + (peds.length > 1 ? 's' : '') + '…', 0.04, segue ? 0.4 : 0.95, 9 + peds.length)
  let lst: RespostaMotion[] = []
  let aviso = ''
  try {
    lst = await motionsDaIA('pedidos', { texto: moTextoPedidos(items, peds) }, null, cenasMarcadas())
  } catch (e) {
    aviso = 'Zivo IA indisponível (' + ((e as Error).message || e) + '): textos montados com as palavras selecionadas. '
  } finally {
    parar()
  }
  // um motion por pedido, na mesma ordem
  const kit = kitAtual()
  const criados = moAplicarPedidos(items, peds, lst, novoId).map((m, i): Motion => {
    const { it, inf, p, digitou } = peds[i]
    const lugar = xfDe(m.tpl, kit)
    const hora = naHoraDele(it, inf, m)
    return {
      ...m,
      kit,
      de: inf.texto,
      ...(!m.ia && { campos: moAparar(m.campos, inf.texto) }),
      ...(lugar && { lugar }),
      ...(hora !== inf && { srcT: hora.s, ...(!digitou && { dur: mil(durDoPedido(hora, { ...p, tpl: m.tpl, dur: null })) }) }),
    }
  })
  const livres = criados.filter((_, i) => !peds[i].digitou)
  const certos = acertarNovos(livres, [...ED().motions, ...criados.filter((m) => !livres.includes(m))], { items, ranges, edDur }, true)
  const novos = criados.map((m) => certos[livres.indexOf(m)] ?? m)
  ED().set({ motions: [...ED().motions, ...novos], moPeds: [] })
  const feito = novos.length + ' motion' + (novos.length > 1 ? 's criados' : ' criado')
  const continua = segue && !aviso
  useMotion.setState({
    sel: !continua && novos.length === 1 ? novos[0].id : null,
    pedFoco: null,
    msg: aviso + feito + '. ' + (segue && aviso ? 'Os momentos de impacto não entraram: tente de novo em instantes.' : 'Clique na etiqueta ✦ da fala para revisar o texto e a duração.'),
  })
  if (continua) return feito + (novos.length > 1 ? ' nas falas marcadas. ' : ' na fala marcada. ')
  terminarBarra()
  if (novos[0]) irAte(novos[0])
  return null
}

/** O vídeo todo (aba Motion Graphics → Com IA): a IA lê o roteiro inteiro, mesmo com falas marcadas. */
export const gerarPlanoIA = () => comAbaParada('plano', () => gerarAuto())

/** Quantos motions a pessoa quer e os momentos de impacto. */
export type GostoMotions = Pick<EstadoMotion, 'quanto' | 'impacto'>
/** O que a IA vai criar no vídeo todo: quantos ao todo e, deles, os momentos de impacto. (sem `g`, vale o que está escolhido na aba) */
export function planoDeMotions(g: GostoMotions = UI(), motions = ED().motions) {
  const { items, edDur } = trechosAgora()
  const Q = quadroAgora()
  return contaMotions(g.quanto, g.impacto, { dur: edDur, falas: moFalasIA(items).length, emPe: Q.h > Q.w, tem: motions.length, cenas: motions.filter((m) => ehCena(m.tpl)).length })
}

/** n itens da lista, espalhados do começo ao fim. */
const espalhar = <T,>(xs: T[], n: number): T[] => (xs.length <= n ? xs : Array.from({ length: n }, (_, i) => xs[Math.floor(((i + 0.5) * xs.length) / n)]))

/** Motions novos com este kit, no lugar do tipo deles. Cada um começa quando o que ele mostra começa a ser dito e fica até a última palavra. */
function vestirNovos(ms: Motion[], kit: string, onde: Pick<ReturnType<typeof trechosAgora>, 'items' | 'ranges' | 'edDur'>, outros: Motion[]): Motion[] {
  const criados = ms.map((m): Motion => {
    const lugar = xfDe(m.tpl, kit)
    const it = m.ia ? null : moFalaDe(onde.items, m.srcT)
    return { ...m, kit, ...(it && { campos: moAparar(m.campos, textoMantido(it)) }), ...(lugar && { lugar }) }
  })
  return acertarNovos(criados, outros, onde)
}
/** Põe no vídeo os motions escritos pela IA que a pessoa conectou (ferramentasIA.ts). uid = a fala de cada um. */
export function porMotions(lista: (RespostaMotion & { uid: number })[], kit = kitAtual()): Motion[] {
  const onde = trechosAgora()
  const { motions } = ED()
  const falas = moFalasIA(onde.items, onde.ranges)
  const res = lista.map(({ uid, ...r }): RespostaMotion => ({ ...r, fala: falas.findIndex((it) => it.uid === uid) }))
  const novos = vestirNovos(moAplicarAuto(onde.items, motions, res, onde.ranges, onde.edDur, novoId), kit, onde, motions)
  if (novos.length) setMotions((ms) => [...ms, ...novos])
  return novos
}

/**
 * A IA lê o roteiro inteiro, escolhe onde entram motions e eles já entram aplicados, no kit em uso. ini = de onde a barra parte (o
 * kit que acabou de ser criado já andou uma parte), `antes` = o que contar antes do resultado e `g` = quantos e quais, se não for o da aba.
 */
export async function gerarAuto(ini = 0.04, antes = '', g?: GostoMotions) {
  const { items, ranges, edDur } = trechosAgora()
  const { im, alvo } = planoDeMotions(g)
  if (!alvo) {
    // (nada a mais cabe no vídeo: o que já foi criado antes fica contado)
    if (antes) terminarBarra()
    return
  }
  const motions = ED().motions
  useMotion.setState({ ocupado: true, fazendo: 'plano', msg: '', prevTpl: null })
  const parar = barraAndando(im ? 'A Zivo IA está lendo o roteiro e procurando os momentos de impacto…' : 'A Zivo IA está lendo o roteiro e escolhendo os motions…', ini, 0.95, 14 + alvo)
  let res: RespostaMotion[] | null = null
  let aviso = ''
  try {
    res = await motionsDaIA('auto', { texto: moTextoRoteiro(items, motions, ranges, edDur), alvo }, im)
  } catch (e) {
    aviso = 'Zivo IA indisponível (' + ((e as Error).message || e) + ')' + (im?.so ? '. ' : ': motions sugeridos por regras. ')
    // (só a IA acha os pontos altos do vídeo: sem ela, nenhum momento de impacto é inventado)
    if (im?.so) res = []
  } finally {
    parar()
  }
  const novos = vestirNovos(espalhar(moAplicarAuto(items, motions, res, ranges, edDur, novoId), res ? 99 : alvo), kitAtual(), { items, ranges, edDur }, motions)
  const fortes = novos.filter((m) => ehCena(m.tpl)).length
  ED().set({ motions: [...ED().motions, ...novos] })
  useMotion.setState({
    sel: null,
    msg:
      antes +
      aviso +
      (novos.length
        ? (fortes === novos.length
            ? fortes + (fortes > 1 ? ' momentos de impacto aplicados' : ' momento de impacto aplicado')
            : novos.length + ' motion' + (novos.length > 1 ? 's aplicados' : ' aplicado') + (fortes ? ', ' + (fortes > 1 ? fortes + ' deles momentos de impacto,' : 'um deles um momento de impacto,') : '')) + ' no vídeo. Clique num motion (na faixa, na tela ou na etiqueta ✦ da fala) para revisar.'
        : aviso && im?.so
          ? 'Os momentos de impacto não entraram: tente de novo em instantes.'
          : 'Nenhum motion novo sugerido.'),
  })
  terminarBarra()
  if (novos[0]) irAte(novos[0])
}


