// O que se faz com o vídeo gravado na linha do tempo de Mídias: levar um bloco (uma fala mantida) para outro lugar,
// abrir ou fechar um espaço em branco, mudar a velocidade e os efeitos, dividir, juntar e cortar. As contas são de core/montagem.ts. Cada ação
// é um passo só do desfazer e já acerta as mídias, os motions e os sons presos ao vídeo base.
import { create } from 'zustand'
import { MUDO } from '../core/audio/agenda'
import { alternarCorte, juntarComAbaixo, quebrarFala } from '../core/cortes'
import { foraDeOrdem, levarPara, montagem, motionsNaVelocidade, moverBloco, mudarFx, mudarVao, mudarVel, reancorar, semMontagem, temMontagem, trocarLugar, voltarAoLugar, type Bloco } from '../core/montagem'
import { comecoDoVao } from '../core/trechos'
import type { EfeitoFala, Fala, ItemRoteiro } from '../core/tipos'
import { blocosDe, trechosDaMontagem } from './agora'
import { volumeDaFala } from './FalaAudio'
import { definirSelVarias, selecionarMidia, useSelMidia, useSelVarias } from './insercaoPool'
import { irParaFala } from './irFala'
import { useMotion } from './motionEstado'
import { previaAtual } from './previa'
import { useSonsIA } from './sonsIA'
import { comIds, useEditor } from './store'
import { selecionarVinheta, useSelVinheta } from './vinhetas'

/** O bloco escolhido na faixa do vídeo; com `vao`, o espaço em branco antes dele. */
export interface AlvoVideo {
  uid: number
  vao?: boolean
}
export const useSelVideo = create<{ sel: AlvoVideo | null }>(() => ({ sel: null }))
export function selecionarBloco(sel: AlvoVideo | null) {
  if (sel) {
    selecionarMidia(null)
    definirSelVarias([])
    selecionarVinheta(null)
    useMotion.setState({ sel: null, pedFoco: null, marcando: null })
    if (useSonsIA.getState().sel) useSonsIA.setState({ sel: '' })
  }
  const a = useSelVideo.getState().sel
  if (a?.uid !== sel?.uid || !!a?.vao !== !!sel?.vao) useSelVideo.setState({ sel })
}
// escolher outra coisa solta o bloco: o Delete vale para o que foi escolhido por último
const largar = () => useSelVideo.getState().sel && useSelVideo.setState({ sel: null })
const parar = [
  useSelMidia.subscribe((s) => s.sel && largar()),
  useSelVarias.subscribe((s) => s.sel.length && largar()),
  useSelVinheta.subscribe((s) => s.lado && largar()),
  useMotion.subscribe((s, a) => ((s.sel && s.sel !== a.sel) || (s.pedFoco != null && s.pedFoco !== a.pedFoco)) && largar()),
  useSonsIA.subscribe((s) => s.sel && largar()),
]
import.meta.hot?.dispose(() => parar.forEach((p) => p()))

const ED = () => useEditor.getState()
/** O roteiro, as partes e os blocos de agora, no tempo da montagem. */
export function montagemAgora() {
  const { items, fontes, fps } = trechosDaMontagem()
  return { items, fontes, fps, blocos: blocosDe(items, fontes, fps) }
}
export const blocoDe = (uid: number): Bloco | undefined => montagemAgora().blocos.find((b) => b.uid === uid)

/** Troca o roteiro e leva junto o que está preso ao vídeo base. Diz se algo mudou. */
function aplicar(novo: ItemRoteiro[], movido?: number, presos: Partial<Pick<ReturnType<typeof ED>, 'motions' | 'sons'>> = {}): boolean {
  const { items, motions, sons } = { ...ED(), ...presos }
  if (novo.length === items.length && novo.every((it, i) => it === items[i])) return false
  const { fontes, fps } = montagemAgora()
  const r = reancorar({ items, motions, sons }, novo, fontes, fps, movido)
  useEditor.setState({ items: comIds(r.items), motions: r.motions, sons: r.sons })
  return true
}

/** A agulha vai para o começo do bloco (ou do espaço em branco antes dele). Depois de mexer nele, a prévia recebe antes os trechos novos. */
export function irAoBloco(uid: number, vao = false) {
  requestAnimationFrame(() => {
    if (vao) previaAtual.p?.irPara(comecoDoVao(uid), true)
    else irParaFala(ED().items.findIndex((it) => it.uid === uid))
  })
}

/** Leva o bloco para o ponto x (s da montagem, o começo dele). `ponto` = onde está o ponteiro (moverBloco). */
export function levarBloco(uid: number, x: number, ponto: number) {
  const { items, fontes, fps } = montagemAgora()
  aplicar(moverBloco(items, fontes, fps, uid, x, ponto), uid)
  irAoBloco(uid)
}
export function trocarBloco(uid: number, dir: -1 | 1) {
  const { items, fontes, fps } = montagemAgora()
  if (aplicar(trocarLugar(items, fontes, fps, uid, dir), uid)) irAoBloco(uid)
}
export function voltarBloco(uid: number): boolean {
  const { items, fontes, fps } = montagemAgora()
  const mudou = aplicar(voltarAoLugar(items, fontes, fps, uid), uid)
  if (mudou) irAoBloco(uid)
  return mudou
}
/** Leva o bloco para antes de outro (null = para o fim do vídeo), sem deixar um espaço onde ele estava. */
export function porAntesDe(uid: number, outro: number | null): boolean {
  const { items, fontes, fps, blocos } = montagemAgora()
  const k = blocos.findIndex((b) => b.uid === uid)
  const j = outro == null ? blocos.length : blocos.findIndex((b) => b.uid === outro)
  if (k < 0 || j < 0) return false
  // (ele sai de onde está: os de depois dele contam um a menos)
  const mudou = aplicar(levarPara(items, fontes, fps, uid, j > k ? j - 1 : j), uid)
  if (mudou) irAoBloco(uid)
  return mudou
}
/** O espaço em branco antes do bloco (s; 0 = fecha). */
export function mudarEspaco(uid: number, s: number) {
  aplicar(mudarVao(ED().items, uid, s))
  if (s <= 0 && useSelVideo.getState().sel?.vao) largar()
}

/** A velocidade destes blocos (1 = a da gravação). A voz continua no mesmo tom. */
export function velocidadeDosBlocos(uids: number[], v: number) {
  const { items, motions, sons } = ED()
  const novo = mudarVel(items, uids, v)
  if (novo.every((it, i) => it === items[i])) return
  const { fontes, fps } = montagemAgora()
  useEditor.setState({ items: comIds(novo), motions: motionsNaVelocidade({ items, motions, sons }, novo, fontes, fps) })
}
/** Muda os efeitos de cada um destes blocos, a partir dos que ele já tem. */
export function mudarEfeitos(uids: number[], muda: (fx: EfeitoFala[]) => EfeitoFala[]) {
  const novo = mudarFx(ED().items, uids, muda)
  if (novo.some((it, i) => it !== ED().items[i])) ED().setItems(novo)
}
export const todosOsBlocos = () => montagemAgora().blocos.map((b) => b.uid)

/**
 * Põe no lugar do roteiro um com outras falas ou palavras cortadas. O motion e o efeito sonoro que entram numa fala que saiu inteira saem junto.
 * Falso = nada mudou, ou não sobraria vídeo nenhum.
 */
export function porCortes(novo: ItemRoteiro[]): boolean {
  const { blocos, fontes, fps } = montagemAgora()
  const ficam = new Set(montagem(novo, fontes, fps).blocos.map((b) => b.uid))
  if (!ficam.size) return false
  const saem = blocos.filter((b) => !ficam.has(b.uid))
  const dela = (T: number) => saem.some((b) => T >= b.s - 0.001 && T <= b.e)
  const { motions, sons } = ED()
  const off = (id?: number) => fontes.find((f) => f.id === id)?.off ?? 0
  return aplicar(novo, undefined, {
    motions: motions.filter((m) => !dela(m.srcT)),
    sons: sons.filter((s) => s.tipo !== 'efeito' || s.t == null || !dela(off(s.fonte) + s.t)),
  })
}
/** Tira o bloco do vídeo (a fala fica cortada, e dá para devolver na Decupagem). */
export function cortarBloco(uid: number) {
  const { items, blocos } = montagemAgora()
  const i = items.findIndex((it) => it.uid === uid)
  const k = blocos.findIndex((x) => x.uid === uid)
  if (i < 0 || k < 0 || !porCortes(alternarCorte(items, i))) return
  largar()
  irAoBloco((blocos[k + 1] ?? blocos[k - 1]).uid)
}

/** Entre quais palavras do bloco a agulha está (a divisa mais perto dela): é ali que ele se divide. null = não há onde. */
export function divisaNaAgulha(uid: number): { i: number; wi: number } | null {
  const p = previaAtual.p
  const { items } = ED()
  const i = items.findIndex((it) => it.uid === uid)
  const b = p && blocoDe(uid)
  const ws = (items[i] as Fala | undefined)?.words
  if (!p || !b || !ws || p.currentTime < b.s - 0.05 || p.currentTime > b.e + 0.05) return null
  const [ini, fim] = [ws.findIndex((w) => !w.cut), ws.findLastIndex((w) => !w.cut)]
  let m: { wi: number; d: number } | null = null
  for (let wi = ini + 1; wi <= fim; wi++) {
    const d = Math.abs((ws[wi - 1].e + ws[wi].s) / 2 - p.currentTime)
    if (!m || d < m.d) m = { wi, d }
  }
  return m && { i, wi: m.wi }
}
/** Divide o bloco em dois na agulha, entre duas palavras. O segundo fica escolhido. */
export function dividirBloco(uid: number) {
  const x = divisaNaAgulha(uid)
  if (!x) return
  ED().setItems(quebrarFala(ED().items, x.i, x.wi))
  const nova = ED().items[x.i + 1]?.uid
  if (nova == null) return
  selecionarBloco({ uid: nova })
  irAoBloco(nova)
}
/** O roteiro com este bloco e o de depois juntos num só (null = não dá: não são vizinhos na gravação, ou há um espaço entre eles). */
export function comOSeguinte(uid: number): ItemRoteiro[] | null {
  const { items, blocos } = montagemAgora()
  const k = blocos.findIndex((b) => b.uid === uid)
  const i = items.findIndex((it) => it.uid === uid)
  const depois = blocos[k + 1]
  return k < 0 || !depois || depois.vao || items[i + 1]?.uid !== depois.uid ? null : juntarComAbaixo(items, i)
}
export function juntarBloco(uid: number) {
  const novo = comOSeguinte(uid)
  if (novo) aplicar(novo)
}

export const semSom = (it?: ItemRoteiro) => it?.type === 'row' && (it.vol ?? 0) <= MUDO
/** Tira ou devolve o som do bloco (o mesmo volume da fala, no Tratamento da Voz). */
export const alternarSomDoBloco = (uid: number) => volumeDaFala(uid, semSom(ED().items.find((it) => it.uid === uid)) ? 0 : MUDO)

/** O bloco saiu do lugar dele na gravação (ou os de antes e de depois dele mudaram). */
export function foraDoLugar(uid: number): boolean {
  const { items, blocos } = montagemAgora()
  if (!foraDeOrdem(items)) return false
  const k = blocos.findIndex((b) => b.uid === uid)
  if (k < 0) return false
  if (blocos[k].vao || (blocos[k].it.ordem != null)) return true
  return (k > 0 && blocos[k - 1].s > blocos[k].s) || (k + 1 < blocos.length && blocos[k + 1].s < blocos[k].s)
}
export const temAlgoMontado = () => temMontagem(ED().items)
/** Tudo de volta como veio da Decupagem: a ordem da gravação, sem espaços, velocidades nem efeitos. */
export function desfazerMontagem() {
  aplicar(semMontagem(ED().items))
  largar()
}

