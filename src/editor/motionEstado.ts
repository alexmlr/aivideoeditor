// Motions: o estado da tela (selecionado, tipo em prévia, gizmo, sons, categoria, posições escolhidas) e as ações do roteiro, da
// faixa e da criação com a IA. Os motions e as falas marcadas ficam no estado do editor (useEditor), junto com o roteiro; o kit
// gráfico em uso, em kits.ts.
import { create } from 'zustand'
import {
  ehTroca, MO_CATS, MO_DUR_MIN, MO_TPL, moAcharTrecho, moAparar, moAplicarAuto, moAplicarPedidos, moCamposDeTexto, moCamposPadrao, moFalaDe,
  moFalasIA, moPedInfo, moPedidosIA, moTextoPedidos, moTextoRoteiro, moTplAuto, type Campos, type InfoPedido, type Motion, type Pedido,
  type RespostaMotion, type TextoMo, type TplId, type Xf,
} from '../core/motion'
import { textoMantido } from '../core/inserts'
import { acertarNovos, acompanha, palavraDita } from '../core/motionFala'
import { ehCena, gostoImpacto, type CenaId, type GostoImpacto } from '../core/motionCena'
import { contaMotions, guiaMotions, quantosMotions, tiposDoPedido, type Impacto, type MotionDela, type Quanto } from '../core/motionIA'
import { inicioFala } from '../core/cortes'
import { donoDoVao, ed2src, ed2srcIni, ehVao, ehVinheta, montados, semGravacao, src2ed, ZONA_VINHETA } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { foraDaVinheta } from '../core/vinheta'
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { abrirControle } from './abaMeio'
import { trechosAgora } from './agora'
import { useSelMidia } from './insercaoPool'
import { projetoAtual, somarCustoIA } from './consumo'
import { KIT_PADRAO, kitComTexto } from '../core/kits'
import { assentado, caixaDoDesenho, camposDoDesenho, camposEm, comOutroDesenho, fichaDoDesenho, mesmoDesenho, porTextos, textoPrincipal, textosDo, type DesenhoLivre } from '../core/motionLivre'
import { nomeLivre } from '../core/pedidoKit'
import { IDS_FONTES } from './fontesMo'
import { useGerar } from './geracaoIA'
import { ajustar, apagarKit, atualizarKit, escolherKit, guardarKit, kitOriginal, resolverKit, todosKits, useKits } from './kits'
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
  const livre = desenhoEm(k, m.kit)
  if (livre) return noDesenho(m, livre)
  const { items } = ED()
  const it = moFalaDe(items, m.srcT)
  if (!it) return { ...MO_TPL[k].demo }
  const texto = m.de || (m.tpl === 'lv' && textoPrincipal(m))
  if (texto) return moAparar(moCamposDeTexto(k, texto, items, it), texto)
  const wi = it.words ? Math.max(0, it.words.findIndex((w) => w.s >= m.srcT - 0.005)) : 0
  return moAparar(moCamposPadrao(k, items, it, wi), textoMantido(it))
}
/** O desenho que a pessoa fez do zero neste template, quando o tipo é o dele. */
const desenhoEm = (tpl: TplId, kit?: string): DesenhoLivre | undefined => (tpl === 'lv' ? fichaDe(kit ?? kitAtual()).livre : undefined)
/** O motion que a pessoa fez do zero e que vem neste template: a IA também o põe no vídeo, se há o que escrever nele. */
export function motionDela(kit = kitAtual()): MotionDela | null {
  const { n, livre } = fichaDe(kit)
  return livre && textosDo(livre).length ? { n, d: livre } : null
}
/** Os textos deste motion num desenho feito do zero. */
function noDesenho(m: Motion, d: DesenhoLivre): Campos {
  if (m.livre) return camposEm(m.livre, d, m.campos)
  const texto = textoPrincipal(m)
  return porTextos(d, texto, MO_TPL[m.tpl].campos.map(([c]) => m.campos[c]?.trim()).filter((s) => s !== texto))
}
/** O motion com o tempo de dizer e ler tudo o que ele mostra, a partir de onde ele está. */
export function comTempo(m: Motion): Motion {
  return acertarNovos([m], ED().motions.filter((x) => x.id !== m.id), trechosAgora(), true)[0]
}
/** Troca o tipo: os textos e o lugar passam a ser os dele (o kit fica). O tempo das palavras marcadas também fica. */
export function trocarTemplate(id: string, k: TplId) {
  const m = acharMotion(id)
  if (!m || m.tpl === k) return
  const n = noTipo(m, k)
  mudarMotion(id, m.de ? noComeco(m, n) : comTempo(n))
}
function noTipo(m: Motion, k: TplId): Motion {
  // (um feito do zero e nunca guardado não é de template nenhum: ao virar outro tipo, veste o que está em uso)
  const kit = m.kit ?? kitAtual()
  const livre = desenhoEm(k, kit)
  return { ...m, kit, tpl: k, campos: camposNoTipo({ ...m, kit }, k), livre, dur: m.de ? m.dur : (livre?.dur ?? MO_TPL[k].dur), chave: null, xf: undefined, lugar: xfDe(k, kit) }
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
  // (o feito do zero já tem as cores e as letras dele)
  if (m.livre) return { ...m, kit }
  const n: Motion = { ...m, kit, lugar: xfDe(m.tpl, kit) }
  if (!m.xf) return n
  const Q = quadroAgora()
  const [a, b] = [moBBox(m, Q), moBBox(n, Q)]
  const { x, y, s } = m.xf
  n.xf = { x: Math.round(x + ((a.x0 + a.x1 - b.x0 - b.x1) * s) / 2), y: Math.round(y + ((a.y0 + a.y1 - b.y0 - b.y1) * s) / 2), s }
  return n
}
export const kitDoMotion = (m: Desenhavel) => fichaDe(m.kit).id
/** Os tipos que são uma frase, com um rótulo ou outro: num template feito do zero, eles viram o motion dele. (Uma lista ou um gráfico perderia o que tem.) */
const FRASES: ReadonlySet<TplId> = new Set<TplId>(['let', 'hl', 'tt', 'cp', 'ma', 'en', 'qt', 'tw', 'cx', 'co', 'qz', 'al', 'ci', 'nc', 'so', 'lo', 'ft', 'nb', 'bt', 'bu', 'no', 'cm', 'de'])
/** O motion no template que a pessoa escolheu para ele. Um feito do zero troca de desenho ou, num template sem desenho, vira o tipo que combina com o texto. */
function noKit(m: Motion, kit: string): Motion {
  const livre = desenhoEm('lv', kit)
  if (livre && (m.livre || FRASES.has(m.tpl))) return { ...m, kit, tpl: 'lv', livre, campos: noDesenho(m, livre), xf: undefined, tx: undefined, lugar: xfDe('lv', kit) }
  if (!m.livre) return comKit(m, kit)
  const texto = textoPrincipal(m)
  return noTipo({ ...m, kit }, moTplAuto({ texto, ix: texto.split(/\s+/).map((_, i) => i) }))
}
/** Troca o kit de um motion. */
export function trocarKit(id: string, kit: string) {
  setMotions((ms) => ms.map((m) => (m.id === id && (m.livre ? m.kit : kitDoMotion(m)) !== kit ? noKit(m, kit) : m)))
}
/** Veste com este kit todos os motions do vídeo. (Os feitos do zero ficam como a pessoa os desenhou.) */
export function usarKitNosMotions(kit: string) {
  setMotions((ms) => ms.map((m) => (!m.livre && kitDoMotion(m) !== kit ? comKit(m, kit) : m)))
}
/** Pinta estes motions com as duas cores da pessoa (null = de volta às do template). */
export function pintarMotions(ids: readonly string[], marca: [string, string] | null) {
  setMotions((ms) =>
    ms.map((m) => {
      if (!ids.includes(m.id) || m.livre) return m
      const { marca: _, ...resto } = m.tx ?? {}
      const tx: TextoMo = marca ? { ...resto, marca } : resto
      return { ...m, tx: Object.keys(tx).length ? tx : undefined }
    }),
  )
}
/** Mudou a letra ou alguma cor dele? (as cores da marca são do vídeo todo: não contam) */
export function temLetraDela({ tx }: Pick<Motion, 'tx'>) {
  const { marca: _, ...resto } = tx ?? {}
  return Object.keys(resto).length > 0
}
/** O lugar em que um feito do zero foi desenhado. */
export function ondeFoiFeito(d: DesenhoLivre): Xf {
  const b = caixaDoDesenho(d)
  return { x: Math.round(b.x0), y: Math.round(b.y0), s: 1 }
}
/** O template de um motion feito do zero, se ele foi guardado como um. */
export const modeloDele = (m: Motion) => (m.livre && m.kit ? desenhoEm('lv', m.kit) : undefined)
/** A pessoa o deixou num lugar ou num tamanho que não é o do template? */
function foraDoLugar(m: Motion) {
  if (!m.xf) return false
  const t = xfDe(m.tpl, kitDoMotion(m)) ?? (m.livre && ondeFoiFeito(m.livre))
  return !t || t.x !== m.xf.x || t.y !== m.xf.y || t.s !== m.xf.s
}
/** O desenho dele já não é o do template. */
const redesenhado = (m: Motion) => {
  const t = modeloDele(m)
  return !!t && !mesmoDesenho(t, m.livre)
}
/** Tem ajuste de letra, de cor, de posição ou nas palavras do template? */
export const temAjustes = (m: Motion) => foraDoLugar(m) || redesenhado(m) || (!m.livre && temLetraDela(m)) || Object.keys(m.campos).some(ehTroca)
/** A letra, as cores, a posição e as palavras do desenho voltam às do template (nas cores da marca, se ele está nelas). O que a pessoa escreveu fica. */
export const restaurarVisual = (id: string) =>
  mudarMotion(id, (m) => {
    const { tx, livre } = m
    if (livre) {
      const t = modeloDele(m)
      return t ? { livre: t, campos: noDesenho(m, t), xf: undefined } : { xf: ondeFoiFeito(livre) }
    }
    return { tx: tx?.marca && { marca: tx.marca }, xf: undefined, campos: Object.fromEntries(Object.entries(m.campos).filter(([k]) => !ehTroca(k))) }
  })

const daChave = (kit: string) => (k: string) => k.startsWith(kit + ':') || k.startsWith('pe:' + kit + ':')
/** Este template tem cores, fontes ou lugares mudados pela pessoa? */
export const kitMudado = (id: string) => !!useKits.getState().ajustes[id] || Object.keys(UI().xfTpl).some(daChave(id))
/** O template volta a ser como foi feito: as cores, as fontes e o lugar de cada tipo. */
export function resetarKit(id: string) {
  if (useKits.getState().ajustes[id]) ajustar(id, null)
  const dele = daChave(id)
  useMotion.setState((s) => ({ xfTpl: Object.fromEntries(Object.entries(s.xfTpl).filter(([k]) => !dele(k))) }))
  salvarXfTpl()
}

const PADRAO = 'Meu padrão'
/** Este motion já tem a cara dos próximos. */
export const ehPadrao = (m: Motion) => (m.livre ? m.kit : kitDoMotion(m)) === kitAtual() && (m.livre ? !!modeloDele(m) && !redesenhado(m) : !temLetraDela(m) && !m.tx?.marca) && !foraDoLugar(m)
/**
 * O visual deste motion passa a ser o dos próximos: a letra e as cores viram um template da pessoa (em "Meus templates"), e o lugar e o tamanho,
 * os deste tipo. Sem letra nem cor mudadas, o padrão é o próprio template dele.
 */
export function salvarComoPadrao(id: string) {
  const m = acharMotion(id)
  if (!m) return
  if (m.livre) {
    // (o padrão é o próprio desenho: ele vira um template, se ainda não é)
    const d = noLugarDele(m)
    const kit = m.kit && mesmoDesenho(modeloDele(m), d) ? m.kit : guardarDesenho(d, PADRAO)
    if (!kit) return
    escolherKit(kit)
    return mudarMotion(id, { kit, livre: d, campos: camposEm(m.livre, d, m.campos), xf: undefined })
  }
  const de = fichaDe(m.kit)
  const k = kitComTexto(de, m.tx)
  const lugar = m.xf ?? m.lugar
  let kit = de.id
  if (k !== de) {
    kit = 'meu:' + novoId()
    const { grupo: _, ...ficha } = k
    guardarKit({ ...ficha, id: kit, n: nomeLivre(PADRAO, todosKits().map((x) => x.n)), desc: 'A partir de ' + de.n })
  }
  escolherKit(kit)
  if (lugar && (m.xf || kit !== de.id)) {
    mudarXfTpl(m.tpl, { x: lugar.x, y: lugar.y, s: lugar.s })
    salvarXfTpl()
  }
  // (no template novo, a letra e as cores já são dele; se ela o pôs num lugar, ele fica onde está, mesmo perto do rosto)
  mudarMotion(id, { kit, tx: undefined, lugar: xfDe(m.tpl, kit) })
}
/** Todos os motions do vídeo com a cara do padrão, sem os ajustes de letra e de cor que tinham. */
export function vestirTodos(kit = kitAtual()) {
  setMotions((ms) => ms.map((m) => (!m.livre && (kitDoMotion(m) !== kit || m.tx) ? { ...comKit(m, kit), tx: undefined } : m)))
}
/** Apaga um kit da pessoa; os motions que o usavam passam para o que fica em uso. (Os feitos do zero levam o desenho com eles.) */
export function removerKit(id: string) {
  const novo = kitAtual() === id ? KIT_PADRAO : kitAtual()
  if (ED().motions.some((m) => kitDoMotion(m) === id)) setMotions((ms) => ms.map((m) => (kitDoMotion(m) !== id ? m : m.livre ? { ...m, kit: undefined } : comKit(m, novo))))
  if (ED().moPeds.some((p) => p.kit === id)) ED().set({ moPeds: ED().moPeds.map((p) => (p.kit === id ? { ...p, kit: novo, tpl: p.tpl === 'lv' ? 'auto' : p.tpl } : p)) })
  apagarKit(id)
}

// ---------- os feitos do zero (estudio.ts) ----------

/** O desenho com as camadas onde elas estão na tela, se a pessoa mudou o motion de lugar ou de tamanho. */
const noLugarDele = (m: Motion): DesenhoLivre => (m.livre && m.xf && foraDoLugar(m) ? assentado(m.livre, m.xf) : m.livre!)
/** Guarda o desenho em "Meus templates" e devolve o id dele. null = não coube no navegador. capa = a imagem dele, para a Zivo IA ver. */
export function guardarDesenho(d: DesenhoLivre, nome: string, capa?: string): string | null {
  const id = 'meu:' + novoId()
  const k = fichaDoDesenho(d, id, nomeLivre(nome.trim() || 'Meu motion', todosKits().map((x) => x.n)), IDS_FONTES)
  if (guardarKit({ ...k, ...(capa && { capa }) })) return id
  apagarKit(id)
  return null
}
/** Muda o desenho de um template. Os motions do vídeo que ainda estão como ele estava mudam junto, com os textos deles. false = não coube. */
export function atualizarDesenho(id: string, d: DesenhoLivre, capa?: string): boolean {
  const [velho, era] = [kitOriginal(id), resolverKit(id)]
  // (as cores e as letras que ela tinha trocado no template já estão no desenho que o estúdio abriu)
  if (!atualizarKit({ ...comOutroDesenho(era, d, IDS_FONTES), ...(capa && { capa }) })) {
    atualizarKit(velho)
    return false
  }
  if (useKits.getState().ajustes[id]) ajustar(id, null)
  const antes = era.livre
  const igual = (m: Motion) => m.kit === id && !!m.livre && !!antes && mesmoDesenho(m.livre, antes)
  if (ED().motions.some(igual)) setMotions((ms) => ms.map((m) => (igual(m) ? { ...m, livre: d, campos: camposEm(m.livre!, d, m.campos) } : m)))
  return true
}
/** Põe um motion no vídeo, já escolhido, com os ajustes dele abertos, a entrada e o som. */
function entrarNoVideo(m: Motion) {
  ED().set({ motions: [...ED().motions, m] })
  useMotion.setState({ sel: m.id, pedFoco: null, marcando: null, prevTpl: null, giz: null, entra: { de: m.id, t0: performance.now() } })
  abrirControle()
  irAte(m)
  moSomTocar('tpl', m, 0, UI().somOn, quadroAgora())
}
/** O motion feito do zero entra onde a agulha está (dentro da abertura ou perto do fim, no lugar mais próximo em que ele cabe), como foi desenhado. */
export function porDesenho(d: DesenhoLivre, kit?: string): string {
  const { ranges, edDur } = trechosAgora()
  const [ini, fim] = [foraDaVinheta(ranges, 0), foraDaVinheta(ranges, edDur)]
  const dur = Math.max(1, Math.min(d.dur, fim - ini))
  const x = Math.max(ini, Math.min(fim - dur, src2ed(ranges, edDur, previaAtual.p?.currentTime ?? 0)))
  const m: Motion = { id: novoId(), tpl: 'lv', ...(kit && { kit }), campos: camposDoDesenho(d), livre: d, srcT: ed2srcIni(ranges, x), dur: mil(dur), xf: ondeFoiFeito(d), naFala: false }
  entrarNoVideo(m)
  return m.id
}
/** O feito do zero no lugar do trecho marcado: o que é dito acompanha a fala. */
export function porDesenhoNaFala(uid: number, d: DesenhoLivre, kit?: string): string | null {
  const [it, p] = [falaPorUid(uid), pedDe(uid)]
  const inf = it && p && infoPedido(it, p)
  if (!inf) return null
  const { ranges, edDur } = trechosAgora()
  const cabe = ateProximo(src2ed(ranges, edDur, inf.s))
  const dur = p.dur || Math.max(inf.durPal, Math.min(cabe, Math.max(d.dur, inf.durPal + LER_ULTIMA)))
  const m: Motion = { id: novoId(), tpl: 'lv', ...(kit && { kit }), campos: camposDoDesenho(d), livre: d, srcT: inf.s, dur: mil(dur), xf: ondeFoiFeito(d), de: inf.texto }
  ED().set({ moPeds: ED().moPeds.filter((x) => x.uid !== uid) })
  entrarNoVideo(m)
  return m.id
}
/** O motion volta do estúdio com o desenho mudado. */
export function redesenharMotion(id: string, d: DesenhoLivre, kit?: string) {
  mudarMotion(id, { livre: d, campos: camposDoDesenho(d), dur: d.dur, xf: ondeFoiFeito(d), ...(kit && { kit }) })
  mostrarMotion(id)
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
  return naHoraDele(it, inf, { tpl, campos: camposDoTexto(it, tpl, inf.texto, p.kit) })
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
/** Terminou de marcar: a coluna do meio pergunta em qual template (com ele já escolhido antes, o rascunho entra de novo no preview). */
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
  const p = pedDe(uid)
  if (!p) return
  mudarPedido(uid, { tpl: k, kit: k === 'lv' ? kitAtual() : (p.kit ?? kitAtual()) })
  verRascunho(uid, true)
}
/**
 * A pessoa escolheu o template do trecho marcado: ele aparece no vídeo, no tipo que combina com o texto. (Num que ela fez do zero, é o motion dela.) O
 * escolhido fica em uso.
 */
export function escolherTemplate(uid: number, kit: string) {
  escolherKit(kit)
  setPeds((ps) => ps.map((p) => (p.uid === uid ? { ...p, kit, tpl: p.tpl !== 'auto' && p.tpl !== 'lv' ? p.tpl : desenhoEm('lv', kit) ? 'lv' : 'auto' } : p)))
  verRascunho(uid, true)
}
/**
 * Um motion do kit num espaço em branco (o de antes do bloco `uid`): não há fala, então ele já entra criado, com o texto de exemplo, e o editor
 * abre para a pessoa escrever o dela. Uma cena de impacto precisa de quem fala: vai para o bloco de depois.
 */
export function criarNoEspaco(uid: number, k: TplId) {
  const r = trechosAgora().ranges.find((x) => x.vazio === 'vao' && x.uid === uid)
  if (!r || ehCena(k)) return soltarTemplate(uid, k)
  const { campos, dur, livre } = exemploDe(k)
  const m: Motion = { id: novoId(), tpl: k, kit: kitAtual(), campos: { ...campos }, srcT: r.s, dur: mil(Math.max(MO_DUR_MIN[k], Math.min(dur, r.e - r.s))), naFala: false, ...(livre && { livre }) }
  const lugar = xfDe(k)
  if (lugar) m.lugar = lugar
  entrarNoVideo(m)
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
  /** O desenho do template, num que a pessoa fez do zero. */
  livre?: DesenhoLivre
  lugar?: Xf
  /** Falta a pessoa escolher o template: ele tem só o lugar na linha do tempo. */
  espera?: boolean
}
const rascCache = new Map<string, Campos>()
const noDesenhoCache = new WeakMap<DesenhoLivre, Map<string, Campos>>()
/** Os textos de um tipo com as palavras marcadas (sempre o mesmo objeto enquanto elas são as mesmas). kit = de que template é o feito do zero. */
export function camposDoTexto(it: Fala, tpl: TplId, texto: string, kit?: string): Campos {
  const livre = desenhoEm(tpl, kit)
  const cache = livre ? (noDesenhoCache.get(livre) ?? new Map<string, Campos>()) : rascCache
  if (livre) noDesenhoCache.set(livre, cache)
  const k = tpl + '|' + it.uid + '|' + texto
  let campos = cache.get(k)
  if (!campos) {
    campos = livre ? camposDoDesenho(livre, texto) : moAparar(moCamposDeTexto(tpl, texto, ED().items, it), texto)
    if (cache.size > 600) cache.clear()
    cache.set(k, campos)
  }
  return campos
}
/** O tipo do rascunho: o que a pessoa escolheu ou o que combina com o texto. */
export const tipoDoPedido = (inf: InfoPedido, p: Pedido): TplId => (p.tpl !== 'auto' && (p.tpl !== 'lv' || desenhoEm('lv', p.kit)) ? p.tpl : moTplAuto(inf))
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
  return Math.max(inf.durPal, Math.min(Math.max(desenhoEm(tpl, p.kit)?.dur ?? MO_DUR_MIN[tpl], acompanha(tpl) ? inf.durPal + LER_ULTIMA : 0), cabe))
}
export function rascunho(it: Fala, p: Pedido): Rascunho | null {
  const inf = infoPedido(it, p)
  if (!inf) return null
  const tpl = tipoDoPedido(inf, p)
  const kit = p.kit ?? kitAtual()
  const livre = desenhoEm(tpl, kit)
  return { uid: it.uid!, tpl, campos: camposDoTexto(it, tpl, inf.texto, kit), srcT: inf.s, dur: mil(durDoPedido(inf, p)), kit, lugar: xfDe(tpl, kit), ...(livre && { livre }), ...(!p.kit && { espera: true }) }
}
/** Os que aparecem no vídeo: os que já têm template. */
export function rascunhos(): Rascunho[] {
  const out: Rascunho[] = []
  for (const p of ED().moPeds) {
    if (!p.kit) continue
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
/** Leva a agulha até o rascunho, já parado depois da entrada. entrando = mostra a entrada dele antes, com o som (se já tem template). */
export function verRascunho(uid: number, entrando = false) {
  const it = falaPorUid(uid)
  const p = pedDe(uid)
  const r = it && p && rascunho(it, p)
  if (r?.espera) entrando = false
  useMotion.setState({ pedFoco: uid, marcando: null, prevTpl: null, giz: null, entra: r && entrando ? { de: uid, t0: performance.now() } : null })
  if (!r) return
  irAte(r, it)
  if (entrando) moSomTocar('tpl', r, 0, UI().somOn, quadroAgora())
}
/** Clique num trecho marcado: a agulha vai até ele, e os ajustes (o template, o tipo e a duração) abrem no Controle de Efeitos. */
export function abrirPedido(uid: number) {
  useMotion.setState({ sel: null })
  verRascunho(uid)
  abrirControle()
}
/** "Criar agora": o rascunho vira motion como está, sem chamar a IA. */
export function criarDoRascunho(uid: number) {
  const it = falaPorUid(uid)
  const p = pedDe(uid)
  const r = it && p && rascunho(it, p)
  if (!r) return
  const m: Motion = { id: novoId(), tpl: r.tpl, kit: r.kit, campos: { ...r.campos }, srcT: r.srcT, dur: r.dur, de: infoPedido(it!, p!)?.texto }
  if (r.lugar) m.lugar = r.lugar
  if (r.livre) m.livre = r.livre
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
  return situar({ tpl: k, ...exemploDe(k), xf: xfDe(k), srcT: previaAtual.p?.currentTime ?? 0, naFala: false })
}
/** Os textos de exemplo e a duração de um tipo do kit em uso (no feito do zero, os do desenho). */
function exemploDe(k: TplId): Pick<Desenhavel, 'campos' | 'dur' | 'livre'> {
  const livre = desenhoEm(k)
  return livre ? { campos: camposDoDesenho(livre), dur: livre.dur, livre } : { campos: MO_TPL[k].demo, dur: MO_TPL[k].dur }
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
export function guiaDaIA(im?: Impacto | null, marcadas?: CenaId[], dela?: MotionDela | null) {
  const sobre = useGerar.getState().sobre.trim()
  return guiaMotions(im, marcadas, dela) + (sobre ? '\n\nSOBRE O VÍDEO, nas palavras de quem o fez. Use para decidir o que merece destaque e o tom; nos motions só entra o que é dito na fala:\n' + sobre : '')
}
async function motionsDaIA(acao: 'pedidos' | 'auto', corpo: Record<string, unknown>, im?: Impacto | null, marcadas?: CenaId[], dela?: MotionDela | null): Promise<RespostaMotion[]> {
  const j = await chamarMotionIA(acao, { ...corpo, tipos: tiposDoPedido(im, marcadas, dela), guia: guiaDaIA(im, marcadas, dela) })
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
  // um motion por pedido, na mesma ordem, no template que a pessoa escolheu para ele (ou no que está em uso)
  const criados = moAplicarPedidos(items, peds, lst, novoId).map((m, i): Motion => {
    const { it, inf, p, digitou } = peds[i]
    const kit = p.kit ?? kitAtual()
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
  // (as que esperam um motion feito do zero continuam marcadas: elas não passam pela IA)
  ED().set({ motions: [...ED().motions, ...novos], moPeds: ED().moPeds.filter((p) => p.tpl === 'lv') })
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

/** Motions novos com este kit (ou o que já têm), no lugar do tipo deles. Cada um começa quando o que ele mostra começa a ser dito e fica até a última palavra. */
function vestirNovos(ms: Motion[], kit: string, onde: Pick<ReturnType<typeof trechosAgora>, 'items' | 'ranges' | 'edDur'>, outros: Motion[]): Motion[] {
  const criados = ms.map((m): Motion => {
    const dele = m.kit ?? kit
    const lugar = xfDe(m.tpl, dele)
    const it = m.ia ? null : moFalaDe(onde.items, m.srcT)
    return { ...m, kit: dele, ...(it && { campos: moAparar(m.campos, textoMantido(it)) }), ...(lugar && { lugar }) }
  })
  return acertarNovos(criados, outros, onde)
}
/** Põe no vídeo os motions escritos pela IA que a pessoa conectou (ferramentasIA.ts). uid = a fala de cada um. */
export function porMotions(lista: (RespostaMotion & { uid: number })[], kit = kitAtual()): Motion[] {
  const onde = trechosAgora()
  const { motions } = ED()
  const falas = moFalasIA(onde.items, onde.ranges)
  const res = lista.map(({ uid, ...r }): RespostaMotion => ({ ...r, fala: falas.findIndex((it) => it.uid === uid) }))
  const novos = vestirNovos(moAplicarAuto(onde.items, motions, res, onde.ranges, onde.edDur, novoId, desenhoEm('lv', kit)), kit, onde, motions)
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
  const kit = kitAtual()
  const dela = motionDela(kit)
  useMotion.setState({ ocupado: true, fazendo: 'plano', msg: '', prevTpl: null })
  const parar = barraAndando(im ? 'A Zivo IA está lendo o roteiro e procurando os momentos de impacto…' : 'A Zivo IA está lendo o roteiro e escolhendo os motions…', ini, 0.95, 14 + alvo)
  let res: RespostaMotion[] | null = null
  let aviso = ''
  try {
    res = await motionsDaIA('auto', { texto: moTextoRoteiro(items, motions, ranges, edDur), alvo }, im, undefined, dela)
  } catch (e) {
    aviso = 'Zivo IA indisponível (' + ((e as Error).message || e) + ')' + (im?.so ? '. ' : ': motions sugeridos por regras. ')
    // (só a IA acha os pontos altos do vídeo: sem ela, nenhum momento de impacto é inventado)
    if (im?.so) res = []
  } finally {
    parar()
  }
  // (se a pessoa trocou de template enquanto a IA trabalhava, o motion que ela fez do zero continua sendo o do template em que foi pedido)
  const escolhidos = moAplicarAuto(items, motions, res, ranges, edDur, novoId, dela?.d).map((m) => (m.livre ? { ...m, kit } : m))
  const novos = vestirNovos(espalhar(escolhidos, res ? 99 : alvo), kitAtual(), { items, ranges, edDur }, motions)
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


